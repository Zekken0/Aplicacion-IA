// Godot: la casa se parte en niveles y habitaciones que se cargan al acercarse. Aquí, los datos de cada parte y el guion que las carga.
import { rect, base, levels, on, openingAt, voids, ruina } from './house.js';
import { carpinteria } from './huecos.js';
import { openingZ, vistos } from './room.js';

export const GUION_CERCA = 'carga_cerca.gd';
const FUERA = { s: [0, -1], n: [0, 1], e: [1, 0], o: [-1, 0] }, r = v => Math.round(v * 1e3) / 1e3 || 0;
const dentroDe = ([a, b, c, d], x, y) => x > a - .01 && x < c + .01 && y > b - .01 && y < d + .01;
/** De coordenadas de la casa (Z arriba) a las del juego (Y arriba), con el centro en su sitio. */
export const aGodot = shift => (x, y, z) => [r(x - shift[0]), r(z), r(shift[1] - y)];
/** ¿Se puede saber qué habitaciones se ven por los huecos? En una casa rota o sin tejado, no. */
export const cerrada = p => !ruina(p) && p.house.roof.tipo !== 'Sin tejado';
/** ¿La hoja cerrada tapa la vista? */
const tapada = (o, a, b) => { if (o.kind !== 'puerta' || /Verja|Rastrillo|Reja|Granero|Establo|rejilla/i.test(o.style)) return false; const S = carpinteria(o, a, b, .2, false); return S.leaf.some(s => s.mv?.paso) && !S.glass.length; };
/** Huecos por los que se ve: `a` es una habitación (su número en la lista) y `b` la otra, o -1 si da a la calle; `n` va de a hacia b. */
export function vanos(p, L, shift) {
  const G = aGodot(shift), out = []; if (!cerrada(p)) return out;
  for (const q of p.rooms) for (const o of vistos(q.room.openings, q.room)) {
    const [x, y] = openingAt(q, o), [nx, ny] = FUERA[o.wall], z = base(p, q.level), [a, b] = openingZ(o, q.room), t = o.w / 2 + .05, vecina = on(p, q.level).find(v => v !== q && dentroDe(rect(v), x + nx * .3, y + ny * .3));
    out.push({ a: L.indexOf(q), b: vecina ? L.indexOf(vecina) : -1, n: [nx, 0, r(-ny)], tapa: tapada(o, a, b), puntos: [[-t, a - .05], [t, a - .05], [t, b + .05], [-t, b + .05]].map(([u, v]) => G(x + (nx ? 0 : u), y + (nx ? u : 0), z + v)), o, q, x, y, z, za: a, zb: b });
  }
  for (let l = 0; l < levels(p) - 1; l++) for (const { rect: v } of voids(p, l)) { // el hueco de la escalera une plantas
    const toca = R => R[0] < v[2] && R[2] > v[0] && R[1] < v[3] && R[3] > v[1], z = base(p, l + 1); for (const a of on(p, l).filter(q => toca(rect(q)))) for (const b of on(p, l + 1).filter(q => toca(rect(q)))) out.push({ a: L.indexOf(a), b: L.indexOf(b), n: [0, 1, 0], puntos: [[v[0], v[1]], [v[2], v[1]], [v[2], v[3]], [v[0], v[3]]].map(([x, y]) => G(x, y, z)) });
  }
  return out;
}
/** Huecos a la calle con cristal o sin hoja: los que llevan foto. */
export const conFoto = V => V.filter(v => v.o && v.b < 0 && (v.o.kind === 'ventana' || /Cristalera|abierto|Paso|Arco/i.test(v.o.style)));
/** La ventana para la foto y sus cuatro esquinas, justo detrás del cristal. */
export function marco(v, shift) {
  const [nx, ny] = FUERA[v.o.wall], G = aGodot(shift), f = .02, w = v.o.w - 2 * f, h = v.zb - v.za - 2 * f, c = G(v.x + nx * .01, v.y + ny * .01, v.z + (v.za + v.zb) / 2), n = [nx, 0, r(-ny)], u = [n[2], 0, r(-n[0])];
  return { c, n, u, w, h, sala: v.a, esquinas: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [r(c[0] + u[0] * a * w / 2), r(c[1] + b * h / 2), r(c[2] + u[2] * a * w / 2)]) };
}
const V3 = v => `Vector3(${v.join(', ')})`, AB = b => `AABB(${b.map(r).join(', ')})`;
/** Las propiedades del nudo «Carga» en la escena. */
export const datosGodot = c => `niveles = PackedStringArray(${c.niveles.map(f => `"${f}"`).join(', ')})\nsalas = [${c.salas.map(s => `{ "escena": "${s.escena}", "sitio": ${V3(s.sitio)}, "caja": ${AB(s.caja)}, "luz": ${s.luz} }`).join(', ')}]\nvanos = [${c.vanos.map(v => `{ "a": ${v.a}, "b": ${v.b}, "tapa": ${!!v.tapa}, "n": ${V3(v.n)}, "puntos": PackedVector3Array(${v.puntos.flat().join(', ')}) }`).join(', ')}]\n${c.fotos ? `fotos = ExtResource("fotos")\nventanas = [${c.fotos.marcos.map((m, i) => { const x = i % c.fotos.cols / c.fotos.cols, y = Math.floor(i / c.fotos.cols) / c.fotos.filas; return `{ "sala": ${m.sala}, "puntos": PackedVector3Array(${m.esquinas.flat().join(', ')}), "uv": Rect2(${[x, y, 1 / c.fotos.cols, 1 / c.fotos.filas].map(v => +v.toFixed(5)).join(', ')}) }`; }).join(', ')}]\n` : ''}${c.abierta ? 'distancia_interior = 30.0\n' : ''}`;
export const GUIA_CERCA = 'Lo de dentro se carga solo al acercarse. De lejos solo está en memoria _LOD2, con una foto de cada habitación en su ventana; la carpeta «interior» y los niveles detallados entran y salen solos. En el nodo «Carga» de la escena, «Distancia interior» dice a cuántos metros aparecen los muebles y «Siempre cargada» lo deja todo puesto, por si hay personajes viviendo dentro mientras el jugador está lejos. Las paredes, los suelos y las escaleras chocan siempre, también de lejos (_colision); los muebles, al acercarse la cámara o el personaje. Si al publicar el juego eliges a mano qué escenas exportar, incluye la carpeta entera.';
export const guionCerca = `@tool
extends Node
## Carga la casa detallada y sus muebles solo cuando hacen falta, y dibuja solo las habitaciones que se ven.
## Creado con Furniture & Home Studio.

## A cuántos metros de la casa aparece lo de dentro. Más lejos se ve una foto en cada ventana.
@export_range(4.0, 100.0, 1.0) var distancia_interior := 16.0
## Dibuja solo las habitaciones que se ven por las puertas y ventanas.
@export var solo_lo_visible := true
## Cuánto brillan de noche las ventanas de las habitaciones con luz.
@export_range(0.0, 4.0, 0.05) var brillo_ventanas := 0.55
## Todo cargado siempre: para casas con personajes dentro mientras el jugador está lejos.
@export var siempre_cargada := false
@export_group("Partes")
@export var niveles: PackedStringArray
@export var salas: Array = []
@export var vanos: Array = []
@export var fotos: Texture2D
@export var ventanas: Array = []

const VENTANAS := """
shader_type spatial;
render_mode cull_back;
uniform sampler2D foto : source_color, filter_linear_mipmap;
uniform float queda = 1.0;
uniform float brillo = 0.55;
uniform float luces[64];
varying flat float si;
void vertex() { si = luces[int(UV2.x + 0.5)]; }
void fragment() {
	float punto = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
	if (punto >= queda) discard;
	vec3 c = texture(foto, UV).rgb;
	ALBEDO = c * 0.8;
	ROUGHNESS = 0.35;
	EMISSION = c * vec3(1.0, 0.82, 0.58) * brillo * si;
}
"""
static var _sombra: Shader
static var _cuadro := -1 # solo se monta una parte por fotograma, entre todas las casas
var _partes: Array[Dictionary] = [] # { ruta, nudo, pide, sala, mallas, estado }
var _modelo: Node3D
var _caja := AABB()
var _dentro := 0.0 # 0: fotos, 1: muebles
var _espera := 0.0
var _cristales: MeshInstance3D
var _vistas := {}
var _por_sala := {}
var _hojas := {}

func _ready() -> void:
	_modelo = get_parent() as Node3D
	var aqui: String = get_script().resource_path.get_base_dir() + "/"
	for i in niveles.size(): _partes.append({ "ruta": aqui + niveles[i], "nudo": null, "pide": false, "nivel": i, "sala": -1 })
	for i in salas.size():
		_caja = salas[i].caja if i == 0 else _caja.merge(salas[i].caja)
		if salas[i].escena != "": _partes.append({ "ruta": aqui + salas[i].escena, "nudo": null, "pide": false, "nivel": -1, "sala": i, "mallas": [], "estado": {}, "luz": salas[i].luz })
	for i in vanos.size():
		for s in [vanos[i].a, vanos[i].b]:
			if not _por_sala.has(s): _por_sala[s] = []
			_por_sala[s].append(i)
	_poner_fotos()
	_empezar.call_deferred()

## Al empezar cerca o dentro, la casa tiene que estar desde el primer momento: se carga sin esperar.
func _empezar() -> void:
	if not is_inside_tree(): return
	_decidir(true)

func _process(dt: float) -> void:
	_espera -= dt
	if _espera <= 0.0:
		_espera = 0.15
		_decidir(false)
	_recoger()
	_mostrar(dt)

func _camara() -> Camera3D:
	if Engine.is_editor_hint(): return Engine.get_singleton("EditorInterface").get_editor_viewport_3d(0).get_camera_3d()
	return get_viewport().get_camera_3d()

func _lejos(caja: AABB, ojo: Vector3) -> float:
	return (_modelo.global_transform * ojo.clamp(caja.position, caja.end)).distance_to(_modelo.global_transform * ojo)

func _ojo() -> Variant:
	var c := _camara()
	return _modelo.global_transform.affine_inverse() * c.global_position if c else null

func _decidir(ya: bool) -> void:
	var ojo: Variant = _ojo()
	if ojo == null:
		if siempre_cargada: for q in _partes: _pedir(q, ya)
		return
	var centro: float = (_modelo.global_transform * _modelo.medio()).distance_to(_modelo.global_transform * (ojo as Vector3))
	var cambios: Array = _modelo.cambios()
	var encima: bool = _modelo.caja.grow(2.0).has_point(ojo)
	# con la cámara lejos o en alto manda el personaje: lo que tiene cerca tiene que estar
	var pies: Variant = null
	for c: Node3D in _modelo.personas():
		var aqui: Vector3 = _modelo.global_transform.affine_inverse() * c.global_position
		if pies == null or aqui.distance_squared_to(ojo) < (pies as Vector3).distance_squared_to(ojo): pies = aqui
	if pies != null: encima = encima or _modelo.caja.grow(2.0).has_point(pies)
	for q in _partes:
		var d := centro
		var entra: float
		var sale: float
		if q.sala < 0:
			if pies != null: d = minf(d, _lejos(_modelo.caja, pies) + cambios[0])
			entra = cambios[q.nivel] * 1.15 + 5.0
			sale = cambios[q.nivel] * 1.35 + 12.0
		else:
			d = _lejos(_caja if fotos else salas[q.sala].caja, ojo)
			if pies != null: d = minf(d, _lejos(salas[q.sala].caja, pies))
			entra = distancia_interior * 1.3 + 4.0
			sale = distancia_interior * 1.6 + 10.0
		if siempre_cargada or d < entra: _pedir(q, ya or encima)
		elif d > sale: _soltar(q)

func _pedir(q: Dictionary, ya: bool) -> void:
	if q.nudo: return
	if ya:
		_montar(q, load(q.ruta) as PackedScene)
		q.pide = false
	elif not q.pide:
		q.pide = ResourceLoader.load_threaded_request(q.ruta) == OK

func _recoger() -> void:
	for q in _partes:
		if not q.pide: continue
		var va := ResourceLoader.load_threaded_get_status(q.ruta)
		if va == ResourceLoader.THREAD_LOAD_IN_PROGRESS: continue
		if va != ResourceLoader.THREAD_LOAD_LOADED:
			q.pide = false # otra casa igual ya la recogió: se vuelve a pedir
			continue
		if _cuadro == Engine.get_process_frames(): return
		_cuadro = Engine.get_process_frames()
		q.pide = false
		_montar(q, ResourceLoader.load_threaded_get(q.ruta) as PackedScene)
		return

func _montar(q: Dictionary, e: PackedScene) -> void:
	if not e or q.nudo: return
	var n := e.instantiate() as Node3D
	q.nudo = n
	if q.sala < 0:
		n.name = "LOD%d" % q.nivel
		if _modelo.has_node("Colision"): # ya están puestas, y siempre
			for c in n.find_children("*", "StaticBody3D", true, false): c.free()
		_modelo.add_child(n)
		_modelo.rehacer()
		_hojas.clear()
		return
	n.name = "Sala_%d" % (q.sala + 1)
	n.position = salas[q.sala].sitio
	var a := n.get_node_or_null("Abribles")
	if a and not Engine.is_editor_hint():
		a.guardado = q.estado
		a.cambiado.connect(func(_h: int, _s: bool) -> void: _luz(q))
	_modelo.add_child(n)
	q.mallas = n.find_children("*", "GeometryInstance3D", true, false)
	n.visible = _dentro > 0.0
	_vistas.erase(q.sala)
	for m: GeometryInstance3D in q.mallas: m.set_meta("capas", m.layers)
	_luz(q)

func _soltar(q: Dictionary) -> void:
	if not q.nudo: return
	if q.sala >= 0:
		_luz(q)
		q.mallas = []
	var n: Node3D = q.nudo
	q.nudo = null
	_modelo.remove_child(n)
	n.queue_free()
	if q.sala < 0:
		_modelo.rehacer()
		_hojas.clear()

## Recuerda cómo queda lo de la habitación y si hay luz en su ventana.
func _luz(q: Dictionary) -> void:
	var a: Node = q.nudo.get_node_or_null("Abribles") if q.nudo else null
	if a and not Engine.is_editor_hint():
		q.estado = a.estado()
		q.luz = a.hay_luz()
	_pintar_luces()

func _pintar_luces() -> void:
	if not _cristales: return
	var l := PackedFloat32Array()
	l.resize(64)
	for q in _partes: if q.sala >= 0 and q.sala < 64: l[q.sala] = 1.0 if q.luz else 0.0
	_cristales.material_override.set_shader_parameter("luces", l)

## Enciende o apaga las luces de todas las habitaciones, estén cargadas o no.
func encender_todo(si: bool) -> void:
	for q in _partes:
		if q.sala < 0: continue
		var a: Node = q.nudo.get_node_or_null("Abribles") if q.nudo else null
		if a: a.encender_todo(si)
		else:
			q.estado["luces"] = si
			q.luz = si
	_pintar_luces()

func _poner_fotos() -> void:
	if not fotos or ventanas.is_empty(): return
	var t := SurfaceTool.new()
	t.begin(Mesh.PRIMITIVE_TRIANGLES)
	for v: Dictionary in ventanas:
		var p: PackedVector3Array = v.puntos
		var u: Rect2 = v.uv
		var uv := [u.position, u.position + Vector2(u.size.x, 0), u.end, u.position + Vector2(0, u.size.y)]
		var n := (p[2] - p[0]).cross(p[1] - p[0]).normalized()
		for i in [0, 1, 2, 0, 2, 3]:
			t.set_normal(n)
			t.set_uv(uv[i])
			t.set_uv2(Vector2(v.sala, 0))
			t.add_vertex(p[i])
	if not _sombra:
		_sombra = Shader.new()
		_sombra.code = VENTANAS
	var m := ShaderMaterial.new()
	m.shader = _sombra
	m.set_shader_parameter("foto", fotos)
	m.set_shader_parameter("brillo", brillo_ventanas)
	_cristales = MeshInstance3D.new()
	_cristales.name = "Fotos"
	_cristales.mesh = t.commit()
	_cristales.material_override = m
	_cristales.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_modelo.add_child.call_deferred(_cristales)
	_pintar_luces()

func _mostrar(dt: float) -> void:
	var ojo: Variant = _ojo()
	if ojo == null or salas.is_empty(): return
	if not fotos: # sin fotos, cada sala va por su cuenta
		_dentro = 1.0
		for q in _partes: if q.sala >= 0 and q.nudo: q.nudo.visible = siempre_cargada or _lejos(salas[q.sala].caja, ojo) < distancia_interior * 1.15
		return
	var listas := _partes.all(func(q: Dictionary) -> bool: return q.sala < 0 or q.nudo != null)
	var meta := 1.0 if listas and _lejos(_caja, ojo) < distancia_interior * (1.15 if _dentro > 0.5 else 1.0) else 0.0
	if _dentro != meta:
		_dentro = 1.0 if _caja.has_point(ojo) and meta == 1.0 else move_toward(_dentro, meta, dt * 2.5)
		_cristales.visible = _dentro < 1.0
		_cristales.material_override.set_shader_parameter("queda", 1.0 - _dentro)
	for q in _partes: if q.nudo and q.sala >= 0 and q.nudo.visible != (_dentro > 0.0): q.nudo.visible = _dentro > 0.0
	if _dentro > 0.0: _elegir(ojo)

## Qué habitaciones se ven ahora: se sigue la mirada de hueco en hueco.
func _elegir(ojo: Vector3) -> void:
	var ve := {}
	var s := _sala_de(ojo)
	if not solo_lo_visible or vanos.is_empty() or s == -2:
		for i in salas.size(): ve[i] = true
	else:
		var inv := _modelo.global_transform.affine_inverse()
		var planos: Array[Plane] = []
		for q: Plane in _camara().get_frustum(): planos.append(inv * q)
		_seguir(s, ojo, planos, ve, [])
	for q in _partes:
		if q.sala < 0 or not q.nudo: continue
		var si: bool = ve.has(q.sala)
		if _vistas.has(q.sala) and _vistas[q.sala] == si: continue
		_vistas[q.sala] = si
		for m: GeometryInstance3D in q.mallas: if is_instance_valid(m): m.layers = m.get_meta("capas") if si else 0 # así las luces siguen alumbrando

## La habitación donde está el ojo; -1, la calle; -2, dentro de una pared: ante la duda se dibuja todo.
func _sala_de(ojo: Vector3) -> int:
	for i in salas.size(): if (salas[i].caja as AABB).has_point(ojo): return i
	for i in salas.size(): if (salas[i].caja as AABB).grow(0.4).has_point(ojo): return -2
	return -1

func _seguir(s: int, ojo: Vector3, planos: Array[Plane], ve: Dictionary, camino: Array) -> void:
	if s >= 0: ve[s] = true
	if camino.size() >= 6: return
	for i: int in _por_sala.get(s, []):
		if i in camino: continue
		var v: Dictionary = vanos[i]
		var p: PackedVector3Array = v.puntos
		var lado: float = (ojo - p[0]).dot(v.n) # negativo: del lado de a
		if (lado if v.a == s else -lado) > 0.05: continue
		if planos.any(func(q: Plane) -> bool: return q.is_point_over(p[0]) and q.is_point_over(p[1]) and q.is_point_over(p[2]) and q.is_point_over(p[3])): continue
		if v.tapa and _cerrada(i): continue
		var sigue := planos
		if absf(lado) > 0.3:
			sigue = []
			var medio := (p[0] + p[2]) / 2.0
			for k in 4:
				var q := Plane(ojo, p[k], p[(k + 1) % 4])
				sigue.append(-q if q.is_point_over(medio) else q)
		_seguir(v.b if v.a == s else v.a, ojo, sigue, ve, camino + [i])

## ¿La puerta de este hueco está cerrada del todo?
func _cerrada(i: int) -> bool:
	var a := _modelo.get_node_or_null("Abribles")
	if not a or Engine.is_editor_hint(): return false
	if not _hojas.has(i): _hojas[i] = a.puertas_en(vanos[i].puntos)
	return not _hojas[i].is_empty() and _hojas[i].all(func(k: int) -> bool: return a.quieta(k))

## Para tus pruebas: qué está cargado y qué se dibuja.
func resumen() -> Dictionary:
	return { "niveles": _partes.filter(func(q: Dictionary) -> bool: return q.sala < 0 and q.nudo != null).map(func(q: Dictionary) -> int: return q.nivel), "salas": _partes.filter(func(q: Dictionary) -> bool: return q.sala >= 0 and q.nudo != null).size(), "de": salas.size(), "dentro": _dentro, "vistas": _vistas.keys().filter(func(k: int) -> bool: return _vistas[k]) }
`;
