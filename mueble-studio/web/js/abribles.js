// Lo que se abre en el juego: el guion de Godot 4 que lo hace funcionar y sus instrucciones.

export const GUION_ABRIR = 'abribles.gd';
const v3 = v => v ? `Vector3(${v.join(', ')})` : 'Vector3(0, 0, 0)';
/** Las piezas, escritas como las guarda una escena de Godot. */
export const piezasGodot = L => `[${L.map(q => `{\n"nombre": "${q.nombre}",\n"eje": ${v3(q.eje)},\n"grados": ${(q.grados || 0).toFixed(2)},\n"salto": ${v3(q.salto)},\n"grupo": ${q.grupo},\n"puerta": ${!!q.puerta},\n"abierta": ${!!q.abierta},\n"sonido": "${q.sonido}"\n}`).join(', ')}]`;

export const guionAbrir = `extends Node
## Puertas, cajones y tapas que se abren. Creado con Furniture & Home Studio.
## Acércate, mira lo que quieras abrir y pulsa la tecla. También se puede usar desde tu código:
##   $Abribles.alternar_todo()   $Abribles.abrir(0)   $Abribles.cerrar(0)   $Abribles.alternar(0)

signal cambiado(hueco: int, abierto: bool)

## Tecla que abre y cierra.
@export var tecla: Key = KEY_E
## Hasta qué distancia del jugador se alcanza, en metros.
@export_range(0.5, 6.0, 0.1) var distancia := 2.4
## Segundos que tarda en abrirse.
@export_range(0.1, 4.0, 0.05) var tiempo := 0.7
## Enseña abajo «E · Abrir» cuando hay algo al alcance.
@export var aviso := true
## Quita esto si solo vas a abrir las cosas desde tu código.
@export var con_tecla := true
## El personaje, si hay varios. Vacío: el primer CharacterBody3D cercano a la cámara o, si no hay, la propia cámara.
@export var jugador: Node3D
## Suena al abrir y cerrar.
@export var con_sonido := true
## Volumen, en decibelios.
@export_range(-40.0, 12.0, 0.5) var volumen := 0.0
## Los audios, por si quieres poner los tuyos.
@export var sonidos: Dictionary = {}
@export var piezas: Array = []

const GRUPO := "fhs_abribles"
const VOCES := 6 # sonidos a la vez, entre todos los modelos
const GOLPE := 0.7 # cuándo termina el movimiento en los audios de cerrar
static var _voces := 0
static var _cartel: Label
static var _capa: CanvasLayer
static var _cuerpo: Node3D
static var _buscado := -10000
var _huecos := {} # número -> { piezas, centro, radio, t, abierto, tween }
var _turno := 0.0

func _ready() -> void:
	add_to_group(GRUPO)
	var modelo := get_parent()
	for p: Dictionary in piezas:
		var nudos: Array[Node3D] = []
		for sufijo in ["", "_L1", "_L2"]:
			var n := modelo.find_child(p.nombre + sufijo, true, false) as Node3D
			if n: nudos.append(n)
		if nudos.is_empty(): continue
		var caja := AABB()
		for m in _mallas(nudos[0]):
			var a: AABB = _hasta(m, nudos[0]) * m.get_aabb()
			caja = a if caja.size == Vector3.ZERO else caja.merge(a)
		var q := { "p": p, "nudos": nudos, "quieto": nudos.map(func(n: Node3D) -> Transform3D: return n.transform), "forma": null }
		if p.puerta: q.forma = _choque(nudos[0], caja)
		if not _huecos.has(p.grupo): _huecos[p.grupo] = { "piezas": [], "caja": AABB(), "t": 0.0, "abierto": p.abierta, "tween": null }
		var h: Dictionary = _huecos[p.grupo]
		var dentro: AABB = _hasta(nudos[0], modelo) * caja
		h.caja = dentro if h.piezas.is_empty() else h.caja.merge(dentro)
		h.piezas.append(q)
	for h: Dictionary in _huecos.values(): _choques(h)

## ¿Está abierto?
func abierto(hueco: int) -> bool: return _huecos.has(hueco) and _huecos[hueco].abierto
func huecos() -> Array: return _huecos.keys()
func abrir(hueco: int) -> void: _mover(hueco, true)
func cerrar(hueco: int) -> void: _mover(hueco, false)
func alternar(hueco: int) -> void: _mover(hueco, not abierto(hueco))
## Abre todo o, si algo está abierto, lo cierra.
func alternar_todo() -> void:
	var si := not _huecos.values().any(func(h: Dictionary) -> bool: return h.abierto)
	for k: int in _huecos: _mover(k, si)

func _mover(hueco: int, si: bool) -> void:
	if not _huecos.has(hueco) or _huecos[hueco].abierto == si: return
	var h: Dictionary = _huecos[hueco]
	h.abierto = si
	if h.tween: h.tween.kill()
	# t va de 0, como está dibujado, a 1; lo que se dibuja ya abierto se cierra al llegar a 1
	var meta := 0.0 if si == h.piezas[0].p.abierta else 1.0
	h.tween = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	h.tween.tween_method(_colocar.bind(h), h.t, meta, maxf(0.05, tiempo * absf(meta - h.t)))
	for q: Dictionary in h.piezas: if q.forma: q.forma.disabled = true # mientras se mueve no empuja a nadie
	h.tween.tween_callback(_choques.bind(h))
	_sonar(h, si, maxf(0.05, tiempo * absf(meta - h.t)))
	cambiado.emit(hueco, si)

## Al cerrar, el golpe del audio coincide con el final del movimiento, tarde lo que tarde.
func _sonar(h: Dictionary, abre: bool, dura: float) -> void:
	var audio := sonidos.get("%s_%s" % [h.piezas[0].p.get("sonido", ""), "abrir" if abre else "cerrar"]) as AudioStream
	if not con_sonido or not audio or _voces >= VOCES: return
	var voz := AudioStreamPlayer3D.new()
	voz.stream = audio
	voz.volume_db = volumen
	voz.unit_size = 4.0
	voz.max_distance = 25.0
	voz.pitch_scale = randf_range(0.95, 1.05)
	voz.position = h.caja.get_center()
	get_parent().add_child(voz)
	_voces += 1
	voz.finished.connect(voz.queue_free)
	voz.tree_exited.connect(func() -> void: _voces -= 1)
	if abre: voz.play()
	elif dura <= GOLPE: voz.play(GOLPE - dura)
	else: get_tree().create_timer(dura - GOLPE).timeout.connect(func() -> void: if is_instance_valid(voz): voz.play())

func _colocar(t: float, h: Dictionary) -> void:
	h.t = t
	for q: Dictionary in h.piezas:
		var p: Dictionary = q.p
		var paso := Transform3D(Basis(p.eje, deg_to_rad(p.grados * t)), Vector3.ZERO) if p.eje != Vector3.ZERO else Transform3D(Basis(), p.salto * t)
		for i in q.nudos.size():
			q.nudos[i].transform = q.quieto[i] * paso
			if get_parent().has_method("recolocar"): get_parent().recolocar(q.nudos[i])

func _choques(h: Dictionary) -> void:
	for q: Dictionary in h.piezas: if q.forma: q.forma.disabled = h.abierto

func _choque(n: Node3D, caja: AABB) -> CollisionShape3D:
	var cuerpo := StaticBody3D.new()
	var forma := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = caja.size.max(Vector3.ONE * 0.05)
	forma.shape = b
	forma.position = caja.get_center()
	cuerpo.add_child(forma)
	n.add_child(cuerpo)
	return forma

func _unhandled_key_input(e: InputEvent) -> void:
	if not con_tecla or not e is InputEventKey or not e.pressed or e.echo or tecla not in [e.keycode, e.physical_keycode]: return
	var q := _alcance()
	if q.is_empty(): return
	q.nodo.alternar(q.hueco)
	get_viewport().set_input_as_handled() # así no responden también los demás

func _process(dt: float) -> void: # solo trabaja uno, aunque haya cien modelos
	_turno -= dt
	if _turno > 0.0: return
	_turno = 0.12
	if get_tree().get_first_node_in_group(GRUPO) != self: return
	var q := _alcance()
	var ver: bool = not q.is_empty() and q.nodo.aviso
	if not is_instance_valid(_capa):
		if not ver: return
		_capa = CanvasLayer.new()
		_cartel = Label.new()
		_cartel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
		_cartel.grow_horizontal = Control.GROW_DIRECTION_BOTH
		_cartel.grow_vertical = Control.GROW_DIRECTION_BEGIN
		_cartel.offset_top = -90.0
		_cartel.offset_bottom = -60.0
		_cartel.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_cartel.add_theme_font_size_override("font_size", 24)
		_cartel.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
		_cartel.add_theme_constant_override("outline_size", 8)
		_capa.add_child(_cartel)
		get_tree().root.add_child(_capa)
	_capa.visible = ver
	if ver: _cartel.text = "%s · %s" % [OS.get_keycode_string(q.nodo.tecla), "Cerrar" if q.nodo.abierto(q.hueco) else "Abrir"]

func _exit_tree() -> void:
	if is_instance_valid(_capa) and get_tree().get_nodes_in_group(GRUPO).size() <= 1: _capa.queue_free()

## Lo que se abriría ahora: cerca del jugador y hacia donde mira la cámara.
func _alcance() -> Dictionary:
	var camara := get_viewport().get_camera_3d()
	if not camara: return {}
	var mira := -camara.global_basis.z
	var mejor := {}
	var nota := INF
	for a in get_tree().get_nodes_in_group(GRUPO):
		if not a.con_tecla or not a.get_parent() is Node3D: continue
		var quien: Node3D = a.jugador if a.jugador else _personaje(camara)
		var desde := quien.global_position + Vector3.UP if quien != camara else camara.global_position
		var modelo: Transform3D = a.get_parent().global_transform
		var inv := modelo.affine_inverse()
		var aqui := inv * desde
		for k: int in a._huecos:
			var caja: AABB = a._huecos[k].caja
			var cerca := aqui.clamp(caja.position, caja.end)
			var d: float = (modelo * cerca).distance_to(desde)
			if d > a.distancia: continue
			# el punto del hueco que queda más a la vista: vale para una puerta grande y para un cajón
			var ojo := inv * camara.global_position
			var rumbo := (inv.basis * mira).normalized()
			var punto := (ojo + rumbo * maxf(0.0, (caja.get_center() - ojo).dot(rumbo))).clamp(caja.position, caja.end)
			var giro := rumbo.angle_to(punto - ojo) if punto.distance_to(ojo) > 0.05 else 0.0
			var n := d * 0.5 + giro * 2.0 + rumbo.angle_to(caja.get_center() - ojo) * 0.5
			if giro < 0.9 and n < nota:
				nota = n
				mejor = { "nodo": a, "hueco": k }
	return mejor

func _personaje(camara: Camera3D) -> Node3D:
	if is_instance_valid(_cuerpo) and _cuerpo.is_inside_tree(): return _cuerpo
	if Time.get_ticks_msec() - _buscado < 1500: return camara
	_buscado = Time.get_ticks_msec()
	_cuerpo = null
	for c in get_tree().root.find_children("*", "CharacterBody3D", true, false):
		var d: float = c.global_position.distance_to(camara.global_position)
		if d < 15.0 and (not _cuerpo or d < _cuerpo.global_position.distance_to(camara.global_position)): _cuerpo = c
	return _cuerpo if _cuerpo else camara

func _mallas(n: Node) -> Array[MeshInstance3D]:
	var r: Array[MeshInstance3D] = []
	if n is MeshInstance3D and n.mesh: r.append(n)
	for h in n.get_children(): r.append_array(_mallas(h))
	return r

func _hasta(n: Node3D, tope: Node) -> Transform3D:
	if n == tope: return Transform3D()
	var t := n.transform
	var p := n.get_parent()
	while p != tope and p is Node3D:
		t = p.transform * t
		p = p.get_parent()
	return t
`;
/** Lo que se explica en el LEEME. */
export const GUIA_ABRIR = {
  Godot: 'Puertas, ventanas, cajones y tapas se abren: acércate, mira y pulsa E. Dentro de la escena _juego.tscn, el nodo «Abribles» deja cambiar la tecla, la distancia, la velocidad y el aviso, suena al abrir y cerrar («Con Sonido» y «Volumen»; en «Sonidos» puedes poner los tuyos) y avisa con la señal «cambiado». Las puertas cerradas no se atraviesan. Desde tu código: $Abribles.abrir(n), cerrar(n), alternar(n) o alternar_todo().',
  Unity: 'Lo que se abre va aparte en _LOD0, en objetos llamados Abre_001, Abre_002… con el origen en su bisagra: gíralos o muévelos desde un script. Los GLB traen además una animación «Abrir» por hueco, que al revés cierra.',
  'Unreal Engine': 'Lo que se abre va aparte en _LOD0, en mallas llamadas Abre_001, Abre_002… con el origen en su bisagra, y con una animación «Abrir» por hueco. Impórtalo sin unir las mallas.',
  Otro: 'Lo que se abre va aparte en _LOD0, en objetos llamados Abre_001, Abre_002… con el origen en su bisagra. Los GLB traen una animación «Abrir» por hueco.',
};
