# Creado por Aureus Fauna. El comportamiento del animal: mira a su alrededor y decide que hacer segun su especie.
#
# Pasea, come, bebe, duerme, descansa, sigue a su manada, huye de sus depredadores y del jugador, o caza.
# Rodea las paredes, no se tira por los barrancos y no se mete en el agua si no sabe estar en ella.
# Los peces se quedan dentro del agua y las aves vuelan por encima de las cosas.
#
# Que necesita tu escena:
#   Casas, arboles, suelo...  con colision (StaticBody3D). Sin colision, para el animal no existen.
#   Agua       cualquier nodo cuyo nombre lleve agua, lago, rio, mar, water, lake... o que este en el grupo "agua".
#   Sol        una DirectionalLight3D: cuando baja del horizonte es de noche, y cada especie duerme o se activa.
#              Tambien puedes decidirlo tu: preload("cerebro.gd").noche = 1 (de noche), 0 (de dia) o -1 (segun el sol).
#   Jugador    en el grupo "jugador" o "player".
#   Otras cosas que asusten (un coche, una hoguera), en el grupo "asusta".
#
#   $Lobo/Cerebro.activo = false                 lo mueves tu
#   $Lobo/Cerebro.ir_a(Vector3(10, 0, 4))        que vaya a un sitio
#   $Lobo/Cerebro.asustar(granada.global_position)
#
# Vida y dano:
#   $Lobo/Cerebro.herir(20, $Jugador)            le quita 20 de vida: se queja, y huye o se defiende. A 0, muere
#   $Lobo/Cerebro.curar(10)                      $Lobo/Cerebro.vida     lo que le queda
#   preload("cerebro.gd").herir_cerca(sitio, 3.0, 50.0)          a todos los que haya a 3 m (una explosion, un espadazo)
#   preload("cerebro.gd").apuntado(desde, direccion, 60.0)       el animal al que apunta una flecha o un disparo (o null)
#   $Lobo/Cerebro.murio.connect(func(de_quien): ...)             para dar carne, puntos, experiencia...
#   $Lobo/Cerebro.ataco.connect(func(a_quien): ...)
#   Si tu jugador tiene una funcion herir(cuanto, de_quien), los animales que se defienden se la llamaran al golpearle.
extends Node3D

signal estado_cambiado(estado: String)
signal ataco(a_quien: Node3D)
signal asustado(de_donde: Vector3)
signal herido(cuanto: float, de_quien: Node3D)
signal murio(de_quien: Node3D)

enum Tipo { TIERRA, SALTA, SUELO, VUELA, NADA }
enum Agua { EVITA, VADEA, FLOTA, VIVE }
enum Jugador { HUIR, IGNORAR, DEFENDERSE }

@export var activo := true
@export var especie := ""
@export var tipo := Tipo.TIERRA
## Lo que hace si se acerca el jugador.
@export var con_jugador := Jugador.HUIR
## A esta distancia se asusta. Si te acercas despacio se pone alerta antes.
@export_range(0.0, 100.0, 0.5, "suffix:m") var miedo := 10.0
## Cuanto se aleja de donde lo pusiste. 0 = sin limite.
@export_range(0.0, 1000.0, 1.0, "or_greater", "suffix:m") var territorio := 35.0
## Persigue a sus presas de vez en cuando.
@export var cazar := true
## Cada uno sale un poco distinto: tamano, tono y caracter. 0 = todos iguales.
@export_range(0.0, 2.0, 0.05) var variacion := 1.0
## Duerme y se activa segun la hora.
@export var dia_y_noche := true
## Tiene cuerpo: ni el jugador ni otros animales lo atraviesan.
@export var solido := true
@export_flags_3d_physics var capas_obstaculos := 1
@export_range(5.0, 80.0, 1.0, "degrees") var cuesta_maxima := 38.0
@export_group("Vida")
## La vida que tiene. 0 = no se le puede hacer dano.
@export_range(0.0, 2000.0, 1.0, "or_greater") var vida_maxima := 0.0
## Lo que quita cada golpe suyo.
@export_range(0.0, 500.0, 0.5, "or_greater") var dano := 0.0
## Los cazadores hieren de verdad a sus presas. Si lo quitas, solo las persiguen.
@export var peleas := true
## Segundos que queda el cuerpo antes de desaparecer. 0 = para siempre.
@export_range(0.0, 600.0, 1.0, "or_greater", "suffix:s") var cuerpo_dura := 25.0
## Muestra una barra encima cuando esta herido.
@export var barra_de_vida := false
@export_group("De su especie")
@export var agua := Agua.EVITA
@export var andar := 1.0
@export var trotar := 0.0
@export var correr := 5.0
## A que velocidad estan hechos los movimientos de andar, trotar y correr.
@export var pasos := Vector3(1, 1, 5)
@export var radio := 0.3
@export var alto := 1.0
@export var largo := 1.5
@export var manada := 0.0
@export var crucero := 8.0
@export var planea := false
@export var fondo := false
@export var saltitos := false
## Velocidad nadando por encima del agua, y cuanto se hunde.
@export var nado := 0.0
@export var calado := 0.0
## Aves que se posan: cuantos segundos vuelan seguidos, donde les gusta parar (0 suelo, 1 da igual, 2 en alto) y el ancho del cuerpo sin contar las alas.
@export var ratos_de_vuelo := Vector2.ZERO
@export_range(0, 2) var percha := 0
@export var radio_suelo := 0.0
## 0 = de dia, 1 = de noche, 2 = a cualquier hora.
@export_range(0, 2) var actividad := 0
## Movimientos con los que bebe y duerme.
@export var bebe := ""
@export var duerme := ""
## Las crias siguen a estas especies.
@export var sigue_a := PackedStringArray()
@export var ganas_de_andar := 0.5
@export var presas := PackedStringArray()
@export var teme := PackedStringArray()
## movimiento -> Vector3(cuanto le gusta, segundos minimos, segundos maximos)
@export var calma := {}
@export var una_vez := PackedStringArray()

const RUMBOS := 16
const AGUAS := ["agua", "lago", "laguna", "rio", "río", "mar", "oceano", "océano", "estanque", "charca", "piscina", "water", "lake", "river", "sea", "ocean", "pond", "pool"]
static var _todos: Array = []
static var _aguas: Array = []  # [caja, nodo]
static var _aguas_en := -100000
static var _cuerpos: Array[RID] = []  # los de todos los animales: nadie se sube encima de otro
static var noche := -1  # -1 = lo dice el sol
static var _es_noche := false
static var _sol: DirectionalLight3D
static var _tapas := {}  # obstaculos en los que posarse: id -> [caja, capa]
static var _vistas := {}  # los ya mirados, para no volver a medirlos
static var _tenidos := {}
static var _sustos: Array = []
static var _sustos_en := -100000

var estado := "quieto"
var vida := 0.0
var muerto := false
var velocidad_actual := 0.0

var _yo: Node3D
var _jug: AnimationPlayer
var _hogar := Vector3.ZERO
var _rumbo := Vector3.FORWARD
var _arriba := Vector3.UP
var _destino := Vector3.INF
var _objetivo: Node3D
var _quiere := 0.0  # velocidad que quiere llevar
var _hacia := Vector3.ZERO  # direccion elegida al pensar
var _cola: Array = []  # [movimiento, segundos] que hara parado
var _resta := 0.0
var _piensa := 0.0
var _junta := 0.0
var _hambre := 0.0
var _aliento := 0.0
var _lado := 0.0  # por que lado esta rodeando algo
var _lado_resta := 0.0
var _antes := Vector3.ZERO
var _atasco := 0.0
var _cuantos_atascos := 0
var _clip := ""
var _mio := true  # hasta que empieza, los movimientos no son ordenes del juego
var _pausa := 0.0
var _peligro_de := Vector3.INF
var _fuera: Array[RID] = []
var _esfera := SphereShape3D.new()
var _hay_suelo := false
var _fase := 0.0
var _vuelo := 0  # aves de suelo: 0 en tierra, 1 despega, 2 vuela, 3 aterriza
var _ladeo := 0.0
var _sube := 0.0
var _escala := 1.0
var _plano_cuesta := 0.7
var _charco: Array = []
var _cuerpo := RID()
var _flota := false
var _ruta: Array = []  # puntos por los que rodea un obstaculo
var _ruta_meta := Vector3.ZERO
var _ruta_corta := false
var _plan := {}  # la busqueda en marcha
var _fin_y := 0.0
var _listo := false
var _caida := 0.0
var _cada := 0.0
var _dp := 0.016
var _inercia := Vector3.ZERO
var _ultimo_techo := -INF
var _sed := 0.0
var _al_llegar: Array = []  # [movimiento, segundos, hacia donde mira] cuando llegue a su destino
var _encara := Vector3.ZERO
var _en_alto := false  # posado en una rama o un poste: no puede andar
var _vuela_resta := 0.0
var _curioso := false
var _tono := Color.WHITE
var _p0 := Vector3.ZERO  # aterrizaje: de donde sale y a que velocidad
var _v0 := Vector3.ZERO
var _golpe := 0.0  # segundos que le queda de encajar o dar un golpe, sin moverse
var _sin_golpes := 99.0
var _acecha := 0.0  # segundos que puede seguir acercandose despacio, sin que le note la presa
var _enfado: Node3D  # quien le ha herido
var _muerto_hace := 0.0
var _barra: MeshInstance3D
var _solido: Node3D


func _ready() -> void:
	_yo = get_parent()
	_todos.append(self)
	_jug = _yo.get_node_or_null("AnimationPlayer")
	if _jug != null:
		_jug.animation_started.connect(_otro_movimiento)
	elif _yo.has_signal("movimiento_iniciado"):
		_yo.movimiento_iniciado.connect(_otro_movimiento)
	_empezar.call_deferred()


func _empezar() -> void:
	_ser_uno_mismo()
	vida = vida_maxima
	_escala = maxf(_yo.global_basis.get_scale().x, 0.001)
	_hogar = _yo.global_position
	_antes = _hogar
	_rumbo = _plano(_yo.global_basis.z, Vector3.BACK)
	_hacia = _rumbo
	_hambre = randf_range(15.0, 50.0)
	_sed = randf_range(20.0, 120.0)
	_aliento = 1.0
	_piensa = randf() * 0.3
	_plano_cuesta = cos(deg_to_rad(cuesta_maxima))
	_mio = false
	_listo = true
	_hay_suelo = not _rayo(_hogar, 300.0, 1.0).is_empty()
	_caida = 0.01  # empieza por poner los pies en el suelo
	if solido and radio * _escala > 0.12 and tipo == Tipo.TIERRA:
		var c := AnimatableBody3D.new()
		c.sync_to_physics = false
		var f := CollisionShape3D.new()
		var capsula := CapsuleShape3D.new()
		capsula.radius = minf(radio, alto * 0.4)
		capsula.height = maxf(largo * 0.8, capsula.radius * 2.0)
		f.shape = capsula
		f.rotation.x = PI / 2.0
		f.position.y = maxf(alto * 0.5, capsula.radius)
		c.add_child(f)
		_yo.add_child(c)
		_solido = c
		_fuera.append(c.get_rid())
		_cuerpos.append(c.get_rid())
		_cuerpo = c.get_rid()
	if ratos_de_vuelo.y > 0.0:
		var bajo := _rayo(_hogar, 300.0, 1.0)
		if bajo.is_empty() or _hogar.y - bajo.position.y > maxf(alto * _escala * 2.0, 2.0) and not (agua == Agua.FLOTA and _agua_en(_hogar) > _hogar.y - 2.0):
			_vuelo = 4  # lo pusiste en el aire: empieza volando
			_vuela_resta = randf_range(ratos_de_vuelo.x, ratos_de_vuelo.y)
			velocidad_actual = correr * _escala
			estado = "volar"
			return
	if tipo == Tipo.VUELA or tipo == Tipo.NADA:
		estado = "volar" if tipo == Tipo.VUELA else "nadar"
		_quiere = andar
	else:
		_pararse()


func _exit_tree() -> void:
	_todos.erase(self)
	_cuerpos.erase(_cuerpo)


# Tamano, tono y caracter propios.
func _ser_uno_mismo() -> void:
	if variacion <= 0.0:
		return
	_yo.scale *= 1.0 + clampf(randfn(0.0, 0.05), -0.11, 0.11) * variacion
	miedo *= pow(randf_range(0.7, 1.35), variacion)
	ganas_de_andar = clampf(ganas_de_andar * pow(randf_range(0.75, 1.3), variacion), 0.0, 1.0)
	var brio := pow(randf_range(0.93, 1.07), variacion)
	andar *= brio
	trotar *= brio
	correr *= brio
	_curioso = randf() < 0.25 * variacion
	# Pocos tonos distintos, para que los materiales se compartan.
	var luz := 1.0 - 0.045 * float(randi_range(-1, 3)) * variacion
	var calor := 0.035 * float(randi_range(-1, 1)) * variacion
	_tono = Color(clampf(luz * (1.0 + calor), 0.0, 1.2), clampf(luz, 0.0, 1.2), clampf(luz * (1.0 - calor), 0.0, 1.2))
	if _jug != null:
		_tenir(_yo)
	else:
		for n in ["Lejos", "_cerca"]:
			var modelo: Node3D = _yo.get_node_or_null("Lejos") if n == "Lejos" else _yo.get(n)
			if modelo != null:
				_tenir(modelo)
		if _yo.has_signal("modelo_puesto"):
			_yo.modelo_puesto.connect(_tenir)


func _tenir(modelo: Node3D) -> void:
	if _tono.is_equal_approx(Color.WHITE):
		return
	for m: MeshInstance3D in modelo.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var original := m.mesh.surface_get_material(i)
			if not original is BaseMaterial3D or m.get_surface_override_material(i) != null or original.resource_name.begins_with("linea") or original.resource_name.begins_with("ojo"):
				continue
			var clave := "%d %s" % [original.get_instance_id(), _tono.to_html()]
			var copia: BaseMaterial3D = _tenidos[clave].get_ref() if _tenidos.has(clave) else null
			if copia == null:
				copia = original.duplicate()
				copia.albedo_color = Color(original.albedo_color * _tono, original.albedo_color.a)
				_tenidos[clave] = weakref(copia)
			m.set_surface_override_material(i, copia)


# ---------------------------------------------------------------- ordenes

func ir_a(sitio: Vector3, corriendo := false) -> void:
	_ruta.clear()
	_plan = {}
	_destino = sitio
	_cola.clear()
	if tipo == Tipo.SUELO and ratos_de_vuelo.y > 0.0:
		if _vuelo in [2, 4]:
			_vuelo = 2
			_fase = 0.0
			return
		if _vuelo == 0 and (corriendo or _en_alto or andar <= 0.0 or _llano(sitio - _yo.global_position).length() > 20.0 or sitio.y - _yo.global_position.y > maxf(alto * _escala * 1.5, 0.3)):
			_despegar(Vector3.INF, sitio)
			return
	_quiere = correr if corriendo else andar
	_cambiar("ir")


func asustar(de_donde: Vector3) -> void:
	if not activo:
		return
	_peligro_de = de_donde
	_objetivo = null
	_resta = randf_range(4.0, 7.0)
	if estado != "huir":
		_cola.clear()
		_cuantos_atascos = 0
		asustado.emit(de_donde)
		_cambiar("huir")


## Le quita vida. de_quien: el que golpea (puede faltar); desde: de donde viene, si no es un nodo.
func herir(cuanto: float, de_quien: Node3D = null, desde := Vector3.INF) -> void:
	if muerto or vida_maxima <= 0.0 or cuanto <= 0.0 or not _listo:
		return
	vida -= cuanto
	_sin_golpes = 0.0
	herido.emit(cuanto, de_quien)
	if vida <= 0.0:
		morir(de_quien)
		return
	_pintar_barra()
	if not activo:
		return
	var de := de_quien.global_position if is_instance_valid(de_quien) else desde
	if _golpe <= 0.0 and _vuelo == 0 and tipo != Tipo.VUELA and _tiene("herido"):
		_golpe = _dura("herido") * 0.75
		_cola.clear()
		_poner("herido", 1.0, true)
	if is_instance_valid(de_quien) and _planta_cara(de_quien):
		_enfado = de_quien
		_objetivo = de_quien
		_acecha = 0.0
		_resta = randf_range(8.0, 14.0)
		_aliento = maxf(_aliento, 0.7)
		_cambiar("cazar")
	elif de != Vector3.INF:
		asustar(de)
		_resta = maxf(_resta, 7.0)
	else:
		asustar(_yo.global_position - _rumbo)


func curar(cuanto: float) -> void:
	if not muerto:
		vida = minf(vida + cuanto, vida_maxima)
		_pintar_barra()


func morir(de_quien: Node3D = null) -> void:
	if muerto:
		return
	muerto = true
	activo = false
	vida = 0.0
	_objetivo = null
	_muerto_hace = 0.0
	_cola.clear()
	if is_instance_valid(_solido):  # se puede pasar por encima
		_cuerpos.erase(_cuerpo)
		_solido.queue_free()
	if is_instance_valid(_barra):
		_barra.visible = false
	_cambiar("muerto")
	if _clip != "morir" and _tiene("morir"):
		_poner("morir", 1.0)
	murio.emit(de_quien)


## Hiere a todos los animales que haya cerca de un sitio. Devuelve a cuantos.
static func herir_cerca(sitio: Vector3, a_menos_de: float, cuanto: float, de_quien: Node3D = null) -> int:
	var n := 0
	for o in _todos.duplicate():
		if is_instance_valid(o) and not o.muerto and o._yo != de_quien and o._centro().distance_to(sitio) < a_menos_de + o._radio():
			o.herir(cuanto, de_quien, sitio)
			n += 1
	return n


## El cerebro del primer animal que hay en una direccion, o null. No mira si hay paredes en medio: eso, con tu RayCast.
static func apuntado(desde: Vector3, direccion: Vector3, alcance := 50.0, margen := 0.1) -> Node3D:
	var hasta := desde + direccion.normalized() * alcance
	var mejor: Node3D = null
	var cerca := INF
	for o in _todos:
		if not is_instance_valid(o) or o.muerto or not o._listo:
			continue
		var c: Vector3 = o._centro()
		var medio: Vector3 = o._rumbo * o.largo * o._escala * 0.32
		for p: Vector3 in [c, c + medio, c - medio]:
			var q := Geometry3D.get_closest_point_to_segment(p, desde, hasta)
			if q.distance_to(p) < maxf(minf(o.radio, o.alto * 0.5) * o._escala, 0.05) * 1.15 + margen and desde.distance_to(q) < cerca:
				cerca = desde.distance_to(q)
				mejor = o
	return mejor


func _centro() -> Vector3:
	return _yo.global_position + Vector3.UP * (alto * _escala * 0.55 if tipo != Tipo.NADA else 0.0)


# Se revuelve si es de los que se defienden, o si puede con el que le ataca y no esta en las ultimas.
func _planta_cara(quien: Node3D) -> bool:
	if dano <= 0.0 or tipo == Tipo.SALTA or tipo == Tipo.SUELO or tipo == Tipo.VUELA or vida < vida_maxima * 0.3:
		return false
	var otro := _cerebro_de(quien)
	if otro == null:
		return con_jugador == Jugador.DEFENDERSE
	if especie in otro.presas:
		return vida_maxima > otro.vida_maxima * 1.5  # un caballo cocea a un lobo; una oveja, no
	return otro.vida_maxima < vida_maxima * 1.3 or especie in otro.teme


static func _cerebro_de(n: Node3D) -> Node3D:
	return n.get_node_or_null("Cerebro") if is_instance_valid(n) else null


# Muerde. Si el otro es un animal, le quita vida; si es tu jugador y sabe recibir golpes, tambien.
func _pegar(a_quien: Node3D) -> bool:
	ataco.emit(a_quien)
	if not peleas or dano <= 0.0 or not is_instance_valid(a_quien):
		return false
	var otro := _cerebro_de(a_quien)
	var cuanto := dano * randf_range(0.8, 1.2)
	if otro != null:
		if otro.especie in presas:  # a su presa la muerde donde mas dano hace, y la deja sin aliento
			cuanto *= 1.7
			otro._aliento *= 0.5
		otro.herir(cuanto, _yo)
		return not otro.muerto and otro.vida_maxima > 0.0
	for f in ["herir", "recibir_dano", "take_damage"]:
		if a_quien.has_method(f):
			if a_quien.get_method_argument_count(f) >= 2:
				a_quien.call(f, cuanto, _yo)
			else:
				a_quien.call(f, cuanto)
			break
	return false


# Malherido, cojea.
func _fuerzas() -> float:
	return 1.0 if vida_maxima <= 0.0 else lerpf(0.55, 1.0, clampf(vida / (vida_maxima * 0.4), 0.0, 1.0))


# El cuerpo cae si estaba en el aire, los peces suben despacio, y al cabo de un rato se hunde en el suelo.
func _sin_vida(delta: float) -> void:
	_muerto_hace += delta
	var p := _yo.global_position
	if cuerpo_dura > 0.0 and _muerto_hace > cuerpo_dura:
		p.y -= maxf(alto * _escala, 0.1) * 0.5 * delta
		_yo.global_position = p
		if _muerto_hace > cuerpo_dura + 2.5:
			_yo.queue_free()
		return
	if tipo == Tipo.NADA:
		var w := _agua_en(p)
		if w > -INF:
			p.y = move_toward(p.y, w - alto * _escala * 0.35, delta * 0.35 * minf(_muerto_hace, 1.0))
			_yo.global_position = p
			return
	if _muerto_hace > 1.0 and _caida <= 0.0:
		return
	var s := _rayo(p, 300.0, 0.5)
	var y: float = s.position.y if not s.is_empty() else -INF
	var agua_y := _agua_en(p)
	if agua_y > -INF and agua_y - alto * _escala * 0.3 > y:
		y = agua_y - alto * _escala * 0.3  # flota
		s = {}
	if y == -INF and not _hay_suelo:
		return
	if p.y - y > 0.03:
		_caida = minf(_caida + 9.8 * delta, 30.0)
		p += _inercia * delta * Vector3(1, 0, 1)
		_inercia *= 1.0 - delta * 0.5
		p.y = maxf(y, p.y - _caida * delta)
	else:
		_caida = 0.0
		p.y = y
		_inercia = Vector3.ZERO
	var normal: Vector3 = s.normal if not s.is_empty() and s.normal.y > 0.6 else Vector3.UP
	_arriba = _arriba.lerp(normal, 1.0 - exp(-8.0 * delta)).normalized()
	_colocar(p, _rumbo, _arriba)


func _pintar_barra() -> void:
	if not barra_de_vida or vida_maxima <= 0.0:
		return
	if _barra == null:
		_barra = MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(1.0, 0.12) * clampf(largo * 0.7, 0.25, 1.6)
		_barra.mesh = q
		_barra.position.y = alto * 1.12 + q.size.y * 2.0
		_barra.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var m := ShaderMaterial.new()
		m.shader = Shader.new()
		m.shader.code = """shader_type spatial;
render_mode unshaded, depth_draw_never, shadows_disabled;
uniform float v = 1.0;
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment() {
	vec2 b = step(vec2(0.02, 0.16), UV) * step(UV, vec2(0.98, 0.84));
	float dentro = b.x * b.y;
	vec3 color = mix(vec3(0.85, 0.16, 0.12), vec3(0.35, 0.78, 0.25), smoothstep(0.2, 0.7, v));
	ALBEDO = mix(vec3(0.05), color, dentro * step(UV.x, 0.02 + 0.96 * v));
	ALPHA = 0.9;
}"""
		_barra.material_override = m
		_yo.add_child(_barra)
	_barra.visible = vida < vida_maxima
	_barra.material_override.set_shader_parameter("v", clampf(vida / vida_maxima, 0.0, 1.0))


# Si el juego pone un movimiento por su cuenta, el cerebro espera a que termine.
func _otro_movimiento(nombre: String) -> void:
	if _mio or not activo:
		return
	if nombre == "morir":
		_clip = "morir"
		morir()
		return
	_clip = nombre
	_pausa = _dura(nombre) if nombre in una_vez else 6.0
	velocidad_actual = 0.0


# ---------------------------------------------------------------- cada cuadro

func _physics_process(delta: float) -> void:
	if muerto:
		_sin_vida(delta)
		return
	if not activo or not _listo:
		return
	# De lejos comprueba el terreno menos veces por segundo; entre medias sigue con la misma velocidad.
	_junta += delta
	if _junta < _cada:
		if _pausa <= 0.0:
			_yo.global_position += _inercia * delta
		return
	var lejos := _lejania()
	var dt := minf(_junta, 0.25)
	_junta = 0.0
	_cada = 0.0 if lejos < 1.0 else 0.066 if lejos < 3.0 else 0.15
	if estado == "quieto" and velocidad_actual <= 0.0 and _fase <= 0.0 and _vuelo == 0 and _caida <= 0.0 and tipo != Tipo.VUELA and tipo != Tipo.NADA:
		_cada = 0.15  # parado no hace falta comprobar nada
	_dp = delta
	var de := _yo.global_position
	if _pausa > 0.0:
		_pausa -= dt
		return
	if _caida > 0.0 and _vuelo == 0 and tipo != Tipo.VUELA and tipo != Tipo.NADA:
		velocidad_actual = 0.0
		_inercia = Vector3.ZERO
		_cada = 0.0
		_dp = delta
		_asentar(dt)  # hasta tocar suelo no hace nada mas
		return
	if _golpe > 0.0:  # encajando un golpe, o dandolo
		_golpe -= dt
		_cada = 0.0
		velocidad_actual = move_toward(velocidad_actual, 0.0, dt * maxf(correr, 1.0) * _escala * 3.0)
		_inercia = Vector3.ZERO
		if tipo != Tipo.NADA:
			_asentar(dt)
		return
	_sin_golpes += dt
	if vida < vida_maxima and _sin_golpes > 10.0 and estado not in ["huir", "cazar"]:
		vida = minf(vida + vida_maxima * 0.006 * dt, vida_maxima)
		_pintar_barra()
	_hambre -= dt
	_sed -= dt
	_piensa -= dt
	if _piensa <= 0.0:
		_piensa = (0.2 if lejos < 1.0 else 0.45) if estado in ["huir", "cazar"] or tipo == Tipo.VUELA or _vuelo > 0 else 0.3 if lejos < 1.0 else 0.8
		_mirar()
	if not _plan.is_empty():
		_seguir_plan()
	match tipo:
		Tipo.VUELA: _volar(dt)
		Tipo.NADA: _nadar(dt)
		Tipo.SALTA: _saltar(dt)
		Tipo.SUELO:
			if _vuelo == 4: _volar(dt)
			elif _vuelo > 0: _vuelo_corto(dt)
			elif saltitos: _saltar(dt)
			else: _caminar(dt)
		_: _caminar(dt)
	_inercia = (_yo.global_position - de) / delta
	if velocidad_actual < 0.01 or _inercia.length() > velocidad_actual * 1.6 + absf(_sube) + 0.2:
		_inercia = Vector3.ZERO
	elif _cada > 0.0 and _vuelo == 0 and tipo in [Tipo.TIERRA, Tipo.SUELO, Tipo.SALTA]:
		# Mientras no vuelva a mirar, sube o baja con la cuesta que tiene delante.
		var a := _yo.global_position
		_inercia.y = 0.0
		var b := _a_ras(a + _inercia * _cada)
		_inercia.y = (b - a.y) / _cada if absf(b - a.y) < alto * _escala * 2.0 + 0.5 else 0.0


func _lejania() -> float:
	var cam := get_viewport().get_camera_3d()
	return 0.0 if cam == null else cam.global_position.distance_to(_yo.global_position) / maxf(largo * _escala * 18.0, 6.0)


# ---------------------------------------------------------------- mirar y decidir

func _mirar() -> void:
	_buscar_aguas()
	if noche >= 0:
		_es_noche = noche == 1
	elif is_instance_valid(_sol):
		_es_noche = _sol.global_basis.z.y < (0.02 if _es_noche else -0.02) or not _sol.visible or _sol.light_energy < 0.05
	else:
		_es_noche = false
	var aqui := _yo.global_position
	var amenaza := Vector3.INF
	var cerca := INF
	var presa: Node3D = null
	var d_presa := INF
	var centro := Vector3.ZERO
	var amigos := 0
	var asusta_amigo := Vector3.INF
	var temor := miedo * (0.45 if dormido() else 1.0)
	for o in _todos:
		if o == self or not is_instance_valid(o) or not o.activo or not o._listo:
			continue
		var p: Vector3 = o._yo.global_position
		var d := aqui.distance_to(p)
		if d > 45.0:
			continue
		if o.especie in teme:
			# Un cazador que corre asusta de mas lejos que uno tumbado.
			var alcance := (maxf(temor, 3.0 * largo) * _escala + 3.0) * (1.3 if o.estado == "cazar" and o._acecha <= 0.0 else 0.6 if o.velocidad_actual < 0.1 or o._acecha > 0.0 else 0.9)
			if d < alcance and d < cerca:
				cerca = d
				amenaza = p
		elif cazar and _hambre <= 0.0 and o.especie in presas and d < d_presa and d < 30.0:
			if o._vuelo == 0 and (tipo == Tipo.NADA or absf(p.y - aqui.y) < 6.0) and not _hondo(p):
				d_presa = d
				presa = o._yo
		if manada > 0.0 and (o.especie == especie and sigue_a.is_empty() or o.especie in sigue_a) and d < maxf(manada * 4.0, 12.0):
			centro += p
			amigos += 1
			if o.estado == "huir" and d < maxf(manada * 1.5, 6.0):
				asusta_amigo = o._peligro_de
	# El jugador y lo que asusta
	var alerta := Vector3.INF
	for s in _cosas_que_asustan():
		if not is_instance_valid(s[0]):
			continue
		var p: Vector3 = s[0].global_position
		var d := aqui.distance_to(p)
		if s[0] == _enfado and estado == "cazar":
			continue
		if s[1] and con_jugador == Jugador.IGNORAR:
			continue
		if s[1] and con_jugador == Jugador.DEFENDERSE:
			if d < miedo * 0.7 and _hambre < 1000.0 and estado != "cazar" and _aliento > 0.6:
				presa = s[0]
				d_presa = 0.0
			elif d < miedo * 1.6:
				alerta = p
			continue
		if d < temor and d < cerca:
			cerca = d
			amenaza = p
		elif d < temor * 1.8:
			alerta = p
	if amenaza != Vector3.INF and not is_instance_valid(_enfado):
		if estado != "huir" or _lado_resta <= 0.0:
			asustar(amenaza)
	elif asusta_amigo != Vector3.INF and estado != "huir":
		asustar(asusta_amigo)
	elif presa != null and estado not in ["huir", "cazar"] and _vuelo == 0:
		_objetivo = presa
		_resta = randf_range(7.0, 12.0)
		_acecha = 25.0 if _cerebro_de(presa) != null and tipo == Tipo.TIERRA else 0.0
		_cola.clear()
		_cambiar("cazar")
	elif alerta != Vector3.INF and estado in ["quieto", "pasear"] and tipo != Tipo.VUELA and tipo != Tipo.NADA:
		_destino = alerta
		_resta = 1.5
		_cambiar("alerta")
	if not sigue_a.is_empty() and amigos > 0 and estado in ["quieto", "pasear"] and _vuelo == 0:
		centro /= amigos
		if aqui.distance_to(centro) > maxf(manada * 1.3, largo * _escala * 3.0):
			_destino = centro + Vector3(randf_range(-0.4, 0.4), 0, randf_range(-0.4, 0.4)) * manada
			_quiere = andar * (1.8 if aqui.distance_to(centro) > manada * 3.0 else 1.2)
			_cola.clear()
			_cambiar("pasear")
	elif estado == "pasear" and amigos > 0 and manada > 0.0 and tipo != Tipo.NADA:
		centro /= amigos
		if aqui.distance_to(centro) > manada and _destino.distance_to(centro) > manada:
			_destino = _sitio_cerca(centro, manada * 0.7)
	if tipo == Tipo.TIERRA or (tipo == Tipo.SUELO and _vuelo == 0) or tipo == Tipo.SALTA:
		if _hondo(aqui):
			_salir_del_agua()
		else:
			_decidir_rumbo()


# Una madre con sus crias cerca no se va volando si nadie la asusta.
func _con_crias() -> bool:
	for o in _todos:
		if is_instance_valid(o) and especie in o.sigue_a and o.activo and o._listo and o._yo.global_position.distance_to(_yo.global_position) < 12.0:
			return true
	return false


func _cambiar(nuevo: String) -> void:
	if estado == nuevo:
		return
	estado = nuevo
	if nuevo not in ["quieto", "pasear", "volar"]:
		_al_llegar = []
	_encara = Vector3.ZERO
	_lado_resta = 0.0
	_ruta.clear()
	_plan = {}
	estado_cambiado.emit(nuevo)


func _pararse() -> void:
	var ahi := _al_llegar if not _al_llegar.is_empty() and _destino != Vector3.INF and _llano(_destino - _yo.global_position).length() < largo * _escala * 1.5 + 0.8 else []
	_al_llegar = []
	_quiere = 0.0
	_destino = Vector3.INF
	_objetivo = null
	_cambiar("quieto")
	if not ahi.is_empty():
		_cola = [[ahi[0], ahi[1]]]
		_encara = ahi[2]
	elif _cola.is_empty():
		_que_hago_quieto()


# Elige a que dedicar un rato, segun lo que le gusta a su especie.
func _que_hago_quieto() -> void:
	if toca_dormir() and (actividad == 0 or randf() < 0.6):
		var t := randf_range(15.0, 40.0)
		_cola = [[duerme, t]]
		if duerme in ["descansar", "echarse"] and "levantarse" in una_vez:
			_cola.append(["levantarse", _dura("levantarse")])
			if "echarse" in una_vez:
				_cola.push_front(["echarse", _dura("echarse")])
		return
	var total := 0.0
	for c in calma:
		total += calma[c].x
	var r := randf() * total
	for c in calma:
		r -= calma[c].x
		if r <= 0.0:
			if _en_alto and c == bebe:
				continue  # en una rama no hay nada que picotear
			var t := randf_range(calma[c].y, calma[c].z)
			if t <= 0.0:
				t = _dura(c)
			if c == "descansar" and "echarse" in una_vez:
				_cola = [["echarse", _dura("echarse")], [c, t], ["levantarse", _dura("levantarse")]]
			elif c == "descansar" and "levantarse" in una_vez:
				_cola = [[c, t], ["levantarse", _dura("levantarse")]]
			else:
				_cola = [[c, t]]
			return
	_cola = [["reposo", 4.0]]


## Es su hora de dormir.
func toca_dormir() -> bool:
	return dia_y_noche and duerme != "" and actividad != 2 and _es_noche == (actividad == 0)


func dormido() -> bool:
	return estado == "quieto" and not _cola.is_empty() and _cola[0][0] == duerme and toca_dormir()


# Lo que no puede esperar: ir a beber. Devuelve si ha encontrado que hacer.
func _necesidad() -> bool:
	if _sed > 0.0 or bebe == "" or toca_dormir():
		return false
	_sed = randf_range(25.0, 50.0)  # si no encuentra agua, lo intenta mas tarde
	var orilla := _buscar_orilla()
	if orilla.is_empty():
		return false
	_sed = randf_range(90.0, 240.0)
	var llegada := [bebe, maxf(_dura(bebe) * 2.0, 5.0), orilla[1]]
	if tipo == Tipo.SUELO and (_en_alto or andar <= 0.0 or _llano(orilla[0] - _yo.global_position).length() > (4.0 if saltitos else 14.0)):
		_despegar(Vector3.INF, orilla[0])
	else:
		_destino = orilla[0]
		_quiere = andar
		_cambiar("pasear")
	_al_llegar = llegada
	return true


# El ultimo sitio seco antes del agua mas cercana: [sitio, hacia donde esta el agua].
func _buscar_orilla() -> Array:
	var aqui := _yo.global_position
	var lejos := maxf(territorio * 1.3, 12.0) if territorio > 0.0 else 60.0
	var mejor: AABB
	var cerca := lejos
	for w in _aguas:
		var c: AABB = w[0]
		var d := _llano(aqui.clamp(c.position, c.end) - aqui).length()
		if d < cerca:
			cerca = d
			mejor = c
	if cerca >= lejos:
		return []
	for intento in 3:
		var dentro := mejor.position + mejor.size * Vector3(randf_range(0.25, 0.75), 1.0, randf_range(0.25, 0.75))
		var dir := _llano(dentro - aqui).normalized()
		var paso := clampf(largo * _escala * 0.4, 0.25, 1.0)
		var seco := Vector3.INF
		var hasta := minf(_llano(dentro - aqui).length(), lejos + 10.0)
		var d := 0.0
		while d < hasta:
			var p := aqui + dir * d
			var s := _rayo(p + Vector3.UP * 25.0, 80.0)
			if s.is_empty():
				break
			if _agua_en(p) > s.position.y - 0.02:
				if seco != Vector3.INF:
					return [seco, dir]
				break
			if s.normal.y > _plano_cuesta and not _hondo(s.position):
				seco = s.position
			d += paso
	return []


# Busca un sitio al que ir: en su territorio, con suelo, seco y sin cuesta.
func _pasear() -> void:
	var aqui := _yo.global_position
	for i in 10:
		var a := randf_range(-1.0, 1.0) * (1.2 if i < 5 else PI)
		var d := randf_range(0.15, 0.6) * (territorio if territorio > 0.0 else 40.0)
		if ratos_de_vuelo.y > 0.0:
			d = minf(d, maxf(andar, nado) * _escala * 22.0)  # para ir lejos, vuela
		var p := aqui + _rumbo.rotated(Vector3.UP, a) * d
		if territorio > 0.0 and _llano(p - _hogar).length() > territorio:
			p = _hogar + _llano(p - _hogar).normalized() * territorio * randf_range(0.2, 0.8)
		if _se_puede(p):
			_destino = p
			_quiere = 0.35 if andar <= 0.0 else andar if trotar <= 0.0 or randf() < 0.85 else trotar
			if andar <= 0.0:
				_fase = 0.0
			_cambiar("pasear")
			return
	_que_hago_quieto()


# Ha acabado en agua honda: a la orilla mas cercana.
func _salir_del_agua() -> void:
	var aqui := _yo.global_position
	for k in [1.0, 2.0, 4.0, 8.0, 14.0, 22.0, 32.0]:
		for i in RUMBOS:
			var p: Vector3 = aqui + Vector3.FORWARD.rotated(Vector3.UP, TAU * i / RUMBOS) * k
			var s := _suelo(p + Vector3.UP * (alto * _escala + 2.0), 40.0)
			if not s.is_empty() and not _hondo(s.position):
				_destino = p + (p - aqui).normalized() * largo * _escala
				_cola.clear()
				_quiere = trotar if trotar > 0.0 else maxf(andar, 0.3)
				_hacia = _llano(p - aqui).normalized()
				_cambiar("ir")
				return


func _sitio_cerca(centro: Vector3, r: float) -> Vector3:
	for i in 6:
		var p := centro + Vector3(randf_range(-r, r), 0, randf_range(-r, r))
		if _se_puede(p):
			return p
	return centro


# Hacia donde quiere ir, segun lo que esta haciendo.
func _decidir_rumbo() -> void:
	var aqui := _yo.global_position
	var quiero := Vector3.ZERO
	match estado:
		"huir":
			quiero = _llano(aqui - _peligro_de)
			_quiere = correr
			# Lejos de casa, la huida se va curvando de vuelta.
			if territorio > 0.0 and _llano(aqui - _hogar).length() > territorio:
				quiero = quiero.normalized() + _llano(_hogar - aqui).normalized() * 0.8
		"cazar":
			if is_instance_valid(_objetivo):
				quiero = _llano(_objetivo.global_position - aqui)
				_quiere = correr
				# Un arranque para alcanzarla: al principio gana terreno; si se le acaba el aliento, se le escapa.
				var otro := _cerebro_de(_objetivo)
				if _acecha > 0.0:
					_quiere = trotar if trotar > 0.0 and quiero.length() > 18.0 else andar * 1.6
				elif otro != null and otro.correr * otro._escala > correr * _escala:
					_quiere = minf(correr * 2.2, otro.correr * otro._escala / _escala * (0.95 + 0.42 * _aliento))
		"alerta", "quieto":
			return
		_:
			if _destino != Vector3.INF:
				quiero = _llano(_destino - aqui)
	if quiero.length() < 0.01:
		return
	quiero = quiero.normalized()
	var r := _radio()
	var alcance := r * 3.0 + largo * _escala * 0.6 + _quiere * 1.1
	if estado != "huir":
		alcance = minf(alcance, maxf(_llano((_objetivo.global_position if is_instance_valid(_objetivo) else _destino) - aqui).length(), r * 2.0))
	if estado != "huir":
		_rodear(aqui, quiero, alcance)
		return
	_hacia = quiero if _lado_resta <= 0.0 and _libre(aqui, quiero, alcance) > 0.98 else _mejor_rumbo(aqui, quiero, alcance)


# Puntua 16 direcciones: lo que le interesa cada una por lo despejada que esta.
func _mejor_rumbo(aqui: Vector3, quiero: Vector3, alcance: float) -> Vector3:
	var mejor := -INF
	var elegida := -_rumbo
	for i in RUMBOS:
		var a := TAU * i / RUMBOS
		var dir := quiero.rotated(Vector3.UP, a)
		var interes := dir.dot(quiero) * 0.5 + 0.5
		var lado := signf(sin(a))
		if _lado_resta > 0.0 and lado != 0.0 and lado != _lado and i != RUMBOS / 2:
			interes *= 0.35  # sigue rodeando por el mismo lado
		var libre := _libre(aqui, dir, alcance)
		var nota := interes * libre * libre + dir.dot(_rumbo) * 0.12
		if libre < 0.15:
			nota -= 2.0
		if nota > mejor:
			mejor = nota
			elegida = dir
			if i != 0:
				_lado = lado if lado != 0.0 else _lado
	if _lado_resta <= 0.0 and elegida.dot(quiero) < 0.9:
		_lado_resta = 2.5
	return elegida


# Va recto a su meta. Si algo se lo impide, piensa una ruta que lo rodee y la sigue.
func _rodear(aqui: Vector3, quiero: Vector3, alcance: float) -> void:
	var meta: Vector3 = _objetivo.global_position if is_instance_valid(_objetivo) and estado == "cazar" else _destino
	var falta := _llano(meta - aqui).length()
	if not _ruta.is_empty() and _llano(meta - _ruta_meta).length() > maxf(3.0, falta * 0.3):
		_ruta.clear()  # la presa se ha movido
	if _ruta.is_empty():
		if _libre(aqui, quiero, alcance) > 0.98:
			_hacia = quiero
			_plan = {}
			return
		if _plan.is_empty():
			_empezar_plan(aqui, meta)
		_hacia = _mejor_rumbo(aqui, quiero, alcance)  # mientras lo piensa, tantea
		return
	# Salta a la parte mas lejana de la ruta que ya tenga a la vista.
	while _ruta.size() > 1 and _llano(_ruta[0] - aqui).length() < maxf(_radio() * 1.5, largo * _escala * 0.4):
		_ruta.pop_front()
	for k in range(mini(_ruta.size() - 1, 4), 0, -1):
		var v := _llano(_ruta[k] - aqui)
		if _libre(aqui, v.normalized(), v.length()) > 0.98:
			_ruta = _ruta.slice(k)
			break
	var paso := _llano(_ruta[0] - aqui)
	if paso.length() < maxf(_radio() * 1.5, largo * _escala * 0.4):
		_ruta.clear()
		if _ruta_corta:  # hasta aqui se podia llegar
			_ruta_corta = false
			_hambre = maxf(_hambre, 20.0)
			_pararse()
		return
	var dir := paso.normalized()
	_hacia = dir if _libre(aqui, dir, minf(paso.length(), alcance)) > 0.98 else _mejor_rumbo(aqui, dir, minf(alcance, maxf(paso.length(), _radio() * 3.0)))


# Busca un camino (A*) por una cuadricula que va mirando solo por donde pasa.
func _empezar_plan(aqui: Vector3, meta: Vector3) -> void:
	var c := clampf(_llano(meta - aqui).length() / 16.0, maxf(_radio() * 1.8, largo * _escala * 0.35), maxf(_radio() * 4.0, 2.5))
	_plan = {origen = aqui, meta = meta, c = c, g = {Vector2i.ZERO: 0.0}, de = {}, y = {Vector2i.ZERO: aqui.y}, hechas = {}, abiertas = [[_llano(meta - aqui).length(), Vector2i.ZERO]], mejor = Vector2i.ZERO, mejor_d = _llano(meta - aqui).length(), vistas = 0}


func _seguir_plan() -> void:
	var c: float = _plan.c
	var en := func(k: Vector2i) -> Vector3: return Vector3(_plan.origen.x + k.x * c, _plan.y.get(k, _plan.origen.y), _plan.origen.z + k.y * c)
	for vez in 14:  # unas pocas casillas por cuadro
		if _plan.abiertas.is_empty() or _plan.vistas > 900:
			_acabar_plan(_plan.mejor, true, en)
			return
		var k: Vector2i = _plan.abiertas.pop_back()[1]
		if _plan.hechas.has(k):
			continue
		_plan.hechas[k] = true
		_plan.vistas += 1
		var p: Vector3 = en.call(k)
		var d := _llano(_plan.meta - p).length()
		if d < _plan.mejor_d:
			_plan.mejor_d = d
			_plan.mejor = k
		if d < c * 1.5 and (d < 0.05 or _libre(p, _llano(_plan.meta - p).normalized(), d) > 0.98):
			_acabar_plan(k, false, en)
			return
		for dx in [-1, 0, 1]:
			for dz in [-1, 0, 1]:
				var v := k + Vector2i(dx, dz)
				if v == k or _plan.hechas.has(v):
					continue
				var tramo := c * (1.414 if dx != 0 and dz != 0 else 1.0)
				var g: float = _plan.g[k] + tramo
				if _plan.g.has(v) and _plan.g[v] <= g:
					continue
				if _libre(p, Vector3(dx, 0, dz).normalized(), tramo) < 0.98:
					continue
				_plan.g[v] = g
				_plan.de[v] = k
				_plan.y[v] = _fin_y
				var nota := g + _llano(_plan.meta - en.call(v)).length() * 1.1
				var i: int = _plan.abiertas.bsearch_custom([nota, v], func(a, b): return a[0] > b[0])
				_plan.abiertas.insert(i, [nota, v])


func _acabar_plan(k: Vector2i, corta: bool, en: Callable) -> void:
	_ruta = [] if corta else [_plan.meta]
	while k != Vector2i.ZERO:
		_ruta.push_front(en.call(k))
		k = _plan.de[k]
	_ruta_meta = _plan.meta
	_ruta_corta = corta
	_plan = {}
	if _ruta.is_empty():  # encerrado: por ahi no hay nada que hacer
		_hambre = maxf(_hambre, 20.0)
		_pararse()


# De 0 (tapado) a 1 (libre): cuanto se puede avanzar en esa direccion.
func _libre(desde: Vector3, dir: Vector3, d: float) -> float:
	var r := _radio()
	var en_agua := _hondo(desde)
	var n := clampi(ceili(d / maxf(largo * _escala * 0.8, 0.8)), 1, 12)
	var tramo := d / n
	var a := desde
	_fin_y = desde.y
	for k in n:
		var hecho := float(k) / n
		var b := Vector3(desde.x + dir.x * tramo * (k + 1), a.y, desde.z + dir.z * tramo * (k + 1))
		var s := _suelo(b)
		if s.is_empty():
			if _hay_suelo:
				return hecho
			if not en_agua and _hondo(b):
				return hecho
		else:
			b.y = s.position.y
			if absf(b.y - a.y) > maxf(tramo * tan(deg_to_rad(cuesta_maxima)), _escalon()) or s.normal.y < _plano_cuesta:
				return hecho
			if not en_agua and _hondo(b):
				return hecho
		var golpe := _barrer(a, b - a, r)
		if golpe < 1.0:
			return hecho + golpe / n
		a = b
	_fin_y = a.y
	return 1.0


# ---------------------------------------------------------------- moverse por el suelo

func _caminar(dt: float) -> void:
	_resta -= dt
	_lado_resta -= dt
	var aqui := _yo.global_position
	match estado:
		"quieto":
			_quiere = 0.0
			if _encara != Vector3.ZERO:
				_girar(_encara, dt, 1.8)
			if _cola.is_empty():
				if _necesidad():
					pass
				elif toca_dormir() and (actividad == 0 or randf() < 0.6):
					_que_hago_quieto()
				elif _en_alto:
					if randf() < 0.45:
						_despegar(Vector3.INF)
					else:
						_que_hago_quieto()
				elif randf() < (ganas_de_andar if andar > 0.0 else 0.7 if _flota else 0.0):
					_pasear()
				elif tipo == Tipo.SUELO and randf() < (0.14 if ratos_de_vuelo.y <= 0.0 else 0.4) and not _con_crias():
					_despegar(Vector3.INF)
				else:
					_que_hago_quieto()
			elif velocidad_actual < 0.05:
				var c: Array = _cola[0]
				if _flota and _tiene("nadar"):
					_poner("nadar", 0.45)  # quieto en el agua: patalea despacio para mantenerse
				else:
					_poner(c[0], 1.0)
				c[1] -= dt
				if c[1] <= 0.0:
					_cola.pop_front()
		"alerta":
			_quiere = 0.0
			_girar(_llano(_destino - aqui), dt, 1.5)
			_poner("alerta" if _tiene("alerta") and "alerta" not in una_vez else "mirar" if _tiene("mirar") else "acechar" if _tiene("acechar") else "reposo", 1.0)
			if _resta <= 0.0:
				if _curioso and con_jugador == Jugador.HUIR and andar > 0.0 and not _en_alto and randf() < 0.4:
					_destino += _llano(aqui - _destino).normalized() * miedo * 1.3  # le puede la curiosidad: se acerca un poco
					_quiere = andar
					_cambiar("pasear")
				else:
					_pararse()
		"huir":
			if tipo == Tipo.SUELO:
				_despegar(_peligro_de)
				return
			if _resta <= 0.0 or _cansado(dt, 0.045):
				_pararse()
		"cazar":
			_cazar(dt)
		_:
			if _destino == Vector3.INF or _llano(_destino - aqui).length() < maxf(largo * _escala * 0.5, 0.15):
				_pararse()
	if estado not in ["huir", "cazar"]:
		_aliento = minf(_aliento + dt * 0.05, 1.0)
	_avanzar(dt)


func _cansado(dt: float, gasto: float) -> bool:
	_aliento -= dt * gasto
	return _aliento <= 0.0


func _cazar(dt: float) -> void:
	var otro := _cerebro_de(_objetivo)
	if not is_instance_valid(_objetivo) or (otro != null and otro.muerto):
		_enfado = null
		_pararse()
		return
	var hacia := _llano(_objetivo.global_position - _yo.global_position)
	if _acecha > 0.0:
		_acecha -= dt
		_resta += dt
		_aliento = minf(_aliento + dt * 0.06, 1.0)
		if otro == null or otro.estado in ["huir", "alerta"] or hacia.length() < largo * _escala * 2.2 + 1.5:
			_acecha = 0.0  # ahora, a por ella
			_piensa = 0.0
	var suyo: float = otro.largo * otro._escala * 0.3 if otro != null else 0.0
	if hacia.length() < largo * _escala * 0.75 + 0.35 + suyo:
		var golpe := ""
		for c in ["morder", "atacar", "zarpazo", "embestir"]:
			if _tiene(c) and (golpe == "" or randf() < 0.4):
				golpe = c
		var a_quien := _objetivo
		velocidad_actual = 0.0
		_rumbo = hacia.normalized() if hacia.length() > 0.01 else _rumbo
		if _pegar(a_quien):  # sigue vivo: la pelea continua
			_aliento = maxf(_aliento - 0.05, 0.05)
			_resta = maxf(_resta, 4.0)
			_golpe = 1.0
			if golpe != "":
				_golpe = minf(_dura(golpe), 0.75 if otro != null and otro.especie in presas else 1.3)
				_poner(golpe, clampf(_dura(golpe) / _golpe, 1.0, 1.8), true)
			return
		var comida: bool = otro != null and otro.muerto
		_enfado = null
		_hambre = randf_range(240.0, 480.0) if comida else randf_range(50.0, 110.0)
		_aliento = minf(_aliento, 0.55)
		_pararse()
		if golpe != "":
			_cola = [[golpe, _dura(golpe)], ["reposo", 3.0]]
		if comida:
			for c in ["pastar", "olfatear"]:
				if _tiene(c):
					_cola = ([[golpe, _dura(golpe)]] if golpe != "" else []) + [[c, randf_range(8.0, 16.0)]]
					break
	elif _resta <= 0.0 or _cansado(dt, 0.06):
		_enfado = null
		_hambre = randf_range(25.0, 60.0)  # se le ha escapado
		_pararse()


func _avanzar(dt: float) -> void:
	var aqui := _yo.global_position
	var meta := _quiere * _escala * _fuerzas()
	if _flota and nado > 0.0 and meta > 0.0:
		meta = nado * _escala * (1.7 if estado == "huir" else maxf(_quiere / maxf(andar, 0.01), 1.0) if not sigue_a.is_empty() else 1.0)
	if meta > 0.0:
		_girar(_hacia, dt, 1.6 + 2.2 / maxf(largo * _escala, 0.4))
		meta *= clampf(_rumbo.dot(_hacia) * 1.2, 0.12, 1.0)  # frena para girar
	velocidad_actual = move_toward(velocidad_actual, meta, dt * maxf(correr * _escala * 0.9, 1.0))
	if velocidad_actual > 0.01:
		var paso := _rumbo * velocidad_actual * _dp
		var nuevo := _paso_seguro(aqui, paso)
		_vigilar_atasco(dt)
		_yo.global_position = nuevo
	_asentar(dt)
	if velocidad_actual > 0.02 * maxf(andar, 0.05):
		_poner_marcha()


# Ultima comprobacion antes de dar el paso: nunca entra en una pared ni en el agua.
func _paso_seguro(aqui: Vector3, paso: Vector3) -> Vector3:
	var r := _radio()
	for intento in 2:
		var libre := _barrer(aqui, paso.normalized() * (paso.length() + r * 0.25 + velocidad_actual * _cada * 1.2), r)
		if libre >= 1.0:
			break
		if intento == 1:
			velocidad_actual *= 0.5
			return aqui
		var n := _choque_normal
		n.y = 0.0
		if n.length() < 0.05:
			return aqui
		paso = paso.slide(n.normalized())  # se desliza a lo largo de la pared
		if paso.length() < 0.0005:
			return aqui
	var p := aqui + paso + _rumbo * velocidad_actual * _cada * 1.2
	if _hondo(p) and not _hondo(aqui):
		velocidad_actual *= 0.5
		return aqui
	if andar <= 0.0 and _flota and not _flotaria(p):  # nada, pero no sabe andar: no sale del agua a pie
		velocidad_actual *= 0.5
		_destino = Vector3.INF
		return aqui
	var s := _suelo(p)
	if s.is_empty() and _hay_suelo or not s.is_empty() and aqui.y - s.position.y > maxf(alto * _escala * 1.2, 0.3) + _llano(p - aqui).length() * 1.5:
		velocidad_actual *= 0.5  # un barranco, o el borde de un tejado
		return aqui
	return aqui + paso


# Si lleva un rato sin avanzar, cambia de idea.
func _vigilar_atasco(dt: float) -> void:
	_atasco += dt
	if _atasco < 1.6:
		return
	var avance := _llano(_yo.global_position - _antes).length()
	if avance < maxf(velocidad_actual, andar * _escala) * _atasco * 0.2:
		_cuantos_atascos += 1
		_lado = -_lado if _lado != 0.0 else 1.0
		_lado_resta = 3.0
		_ruta.clear()  # vuelve a pensar el camino
		_plan = {}
		if _cuantos_atascos >= 4 or estado == "huir":
			_cuantos_atascos = 0
			_rumbo_libre()
	else:
		_cuantos_atascos = 0
	_antes = _yo.global_position
	_atasco = 0.0


# Da la vuelta hacia donde haya mas sitio.
func _rumbo_libre() -> void:
	var aqui := _yo.global_position
	var mejor := -1.0
	var d := maxf(largo * _escala * 4.0, 1.0)
	for i in RUMBOS:
		var dir := _rumbo.rotated(Vector3.UP, TAU * i / RUMBOS)
		var l := _libre(aqui, dir, d) + randf() * 0.15 - dir.dot(_rumbo) * 0.1
		if l > mejor:
			mejor = l
			_destino = aqui + dir * d * clampf(l, 0.3, 1.0)
	_lado_resta = 0.0
	if estado == "huir":  # arrinconado: escapa por donde haya hueco
		_peligro_de = aqui - (_destino - aqui).normalized() * 8.0
		return
	if estado == "cazar":
		_hambre = 20.0
	_quiere = andar
	_cambiar("pasear")


func _girar(hacia: Vector3, dt: float, rapidez: float) -> void:
	if hacia.length() < 0.001:
		return
	var a := _rumbo.signed_angle_to(hacia.normalized(), Vector3.UP)
	_rumbo = _rumbo.rotated(Vector3.UP, clampf(a, -rapidez * dt, rapidez * dt)).normalized()


# Altura a la que van los pies en ese sitio.
func _a_ras(p: Vector3) -> float:
	var flotar := -INF
	if agua == Agua.FLOTA:
		flotar = _agua_en(p) - _calado()
	var s := _suelo(p, 60.0 if flotar > -INF else 0.0, 1.0)
	return maxf(flotar, s.position.y if not s.is_empty() else (p.y if flotar == -INF else -INF))


# Pone los pies en el suelo y el cuerpo segun la cuesta.
func _asentar(dt: float) -> void:
	var p := _yo.global_position
	var s := _rayo(p, 60.0, 1.0) if agua == Agua.FLOTA and _agua_en(p) > -INF else _rayo(p)
	if s.is_empty() and _hay_suelo:
		s = _rayo(p, 300.0, 1.0)  # esta en el aire: cae
	var normal := Vector3.UP
	_flota = false
	if not s.is_empty():
		_hay_suelo = true
		var y: float = s.position.y
		if agua == Agua.FLOTA:
			var w := _agua_en(p)
			if w > -INF and w - _calado() > y:
				y = w - _calado()
				_flota = true
			else:
				normal = s.normal
		else:
			normal = s.normal
		if p.y - y > alto * _escala * 0.8 + 0.3:
			_caida = minf(_caida + 9.8 * dt, 30.0)
			p.y = maxf(y, p.y - _caida * dt)
		else:
			_caida = 0.0
			p.y = lerpf(p.y, y, clampf(maxf(1.0 - exp(-14.0 * dt), 1.0 if _cada > 0.0 else velocidad_actual * dt * 1.5), 0.0, 1.0))
	else:
		_caida = 0.0
	if s.is_empty() and agua == Agua.FLOTA:
		var w := _agua_en(p)
		if w > -INF:
			p.y = w - _calado()
			_flota = true
	if normal.y < 0.7 or _en_alto:
		normal = Vector3.UP
	_arriba = _arriba.lerp(normal, 1.0 - exp(-6.0 * dt)).normalized()
	_colocar(p, _rumbo, _arriba)


func _colocar(p: Vector3, frente: Vector3, arriba: Vector3) -> void:
	var z := (frente - arriba * frente.dot(arriba)).normalized()
	var x := arriba.cross(z).normalized()
	_yo.global_transform = Transform3D(Basis(x, arriba, z).scaled(Vector3.ONE * _escala), p)


# ---------------------------------------------------------------- ranas y pajaritos: a saltos

func _saltar(dt: float) -> void:
	_resta -= dt
	var dura := maxf(_dura("saltar"), 0.3)
	if _fase > 0.0:
		_fase += dt
		var t := _fase / dura
		if t > 0.22 and t < 0.68:  # en el aire
			var v := (_quiere if _quiere > 0.0 else andar) * _escala / 0.46
			velocidad_actual = v
			_yo.global_position = _paso_seguro(_yo.global_position, _rumbo * v * _dp)
		else:
			velocidad_actual = 0.0
		if t >= 1.0:
			_fase = 0.0
			_resta_salto = 0.02 if estado == "huir" else randf_range(0.1, 0.7) if saltitos else randf_range(0.4, 2.2)
	elif estado == "quieto" or estado == "alerta":
		velocidad_actual = 0.0
		if estado == "alerta":
			_poner("mirar" if _tiene("mirar") else "reposo", 1.0)
			if _resta <= 0.0:
				_pararse()
		elif _cola.is_empty():
			if _necesidad():
				return
			if toca_dormir():
				_que_hago_quieto()
				return
			if tipo == Tipo.SUELO and randf() < (0.18 if not _en_alto else 0.5):
				_despegar(Vector3.INF)
				return
			if randf() < ganas_de_andar and not _en_alto:
				_pasear()
				if _destino != Vector3.INF:
					_destino = _yo.global_position + (_destino - _yo.global_position).limit_length(alto * _escala * 22.0)
			else:
				_que_hago_quieto()
		else:
			if _encara != Vector3.ZERO:
				_girar(_encara, dt, 3.0)
			_poner(_cola[0][0], 1.0)
			_cola[0][1] -= dt
			if _cola[0][1] <= 0.0:
				_cola.pop_front()
	else:
		if estado == "huir" and tipo == Tipo.SUELO:
			_despegar(_peligro_de)
			return
		_resta_salto -= dt
		_girar(_hacia, dt, 9.0)
		if (estado == "huir" and _resta <= 0.0) or (estado != "huir" and (_destino == Vector3.INF or _llano(_destino - _yo.global_position).length() < andar * _escala * 0.6)):
			_pararse()
		elif _resta_salto <= 0.0 and _rumbo.dot(_hacia) > 0.7:
			_fase = 0.001
			_quiere = correr if estado == "huir" and tipo == Tipo.SALTA else andar
			_vigilar_atasco(dura)
			_poner("saltar", 1.0, true)
		else:
			_poner("reposo", 1.0)
	_asentar(dt)

var _resta_salto := 0.0


# ---------------------------------------------------------------- aves que viven en el suelo: vuelos cortos

func _despegar(de: Vector3, a := Vector3.INF) -> void:
	var largo_rato := ratos_de_vuelo.y > 0.0 and a == Vector3.INF
	if a == Vector3.INF:
		a = _buscar_percha(de)
	if a == Vector3.INF:
		if not largo_rato:
			_pararse()
			return
		a = _hogar
	var llegada := _al_llegar
	_cambiar("volar")
	_al_llegar = llegada
	_destino = a
	_vuelo = 1
	_fase = 0.0
	_vuela_resta = randf_range(ratos_de_vuelo.x, ratos_de_vuelo.y) if largo_rato else 0.0
	_cola.clear()
	_poner("despegar" if _tiene("despegar") else "volar", 1.0, true)


# Un sitio donde posarse: una copa, un tejado, un poste, el suelo o, si flota, el agua.
func _buscar_percha(de: Vector3) -> Vector3:
	var aqui := _yo.global_position
	var lejos := minf(territorio if territorio > 0.0 else 40.0, 45.0)
	var sitios := []
	if percha > 0:
		for x in _tapas.values():
			var caja: AABB = x[0]
			var medio := caja.get_center()
			if not (x[1] & capas_obstaculos) or _llano(medio - _hogar).length() > lejos:
				continue
			var fuera := 0.0 if maxf(caja.size.x, caja.size.z) < 5.0 else 0.42
			sitios.append(Vector3(medio.x + caja.size.x * randf_range(-fuera, fuera), caja.end.y, medio.z + caja.size.z * randf_range(-fuera, fuera)))
		sitios.shuffle()
		sitios.resize(mini(sitios.size(), 14))
	var de_suelo := 12 if percha == 0 or sitios.is_empty() else 5
	for i in de_suelo:
		sitios.append(_hogar + Vector3(randf_range(-0.8, 0.8) * lejos, 0.0, randf_range(-0.8, 0.8) * lejos))
	var mejor := Vector3.INF
	var nota := -INF
	var buenos := []
	for i in sitios.size():
		var p: Vector3 = sitios[i]
		var alta := i < sitios.size() - de_suelo
		var s := _rayo(p + Vector3.UP * (3.0 if alta else 40.0), 100.0)
		if s.is_empty():
			if _hay_suelo:
				continue
		else:
			p.y = s.position.y
			if s.normal.y < (0.6 if alta else 0.85):
				continue
		if agua == Agua.FLOTA:
			p.y = maxf(p.y, _agua_en(p) - _calado())
		elif _agua_en(p) > p.y - 0.05:
			continue
		if p.distance_to(aqui) < maxf(largo * _escala * 6.0, 1.5):
			continue
		var n := minf(p.distance_to(aqui), 25.0) * 0.4 + randf() * 10.0
		if percha == 2:
			n += 25.0 if alta else 0.0
		if de != Vector3.INF:
			n += p.distance_to(de) * 2.0
		for x in _cosas_que_asustan():
			if is_instance_valid(x[0]) and p.distance_to(x[0].global_position) < miedo * 2.5:
				n -= 60.0
		buenos.append([n, p])
	# Solo se mira quien hay cerca en los mejores.
	buenos.sort_custom(func(a, b): return a[0] > b[0])
	for x in buenos.slice(0, 5):
		var n: float = x[0]
		var p: Vector3 = x[1]
		var ocupado := false
		for o in _todos:
			if o == self or not is_instance_valid(o) or not o._listo:
				continue
			var d: float = p.distance_to(o._yo.global_position)
			ocupado = ocupado or d < (largo + o.largo) * _escala * 0.6 or o._vuelo in [2, 3] and p.distance_to(o._destino) < (largo + o.largo) * _escala * 0.6
			if manada > 0.0 and o.especie == especie and o._vuelo == 0 and d < manada * 1.5:
				n += 5.0
			elif o.especie in teme and d < 15.0:
				n -= 40.0
		if n > nota and not ocupado:
			nota = n
			mejor = p
	return mejor


# Posado en algo estrecho no se puede andar.
func _mirar_percha() -> void:
	_en_alto = false
	if ratos_de_vuelo.y <= 0.0:
		return
	var aqui := _yo.global_position
	var r := maxf(largo * _escala * 0.7, 0.35)
	var firme := 0
	for v in [Vector3(r, 0, 0), Vector3(0, 0, r)]:  # en una cuesta, lo que baja por un lado sube por el otro
		var a := _suelo(aqui + v)
		var b := _suelo(aqui - v)
		if not a.is_empty() and not b.is_empty() and absf((a.position.y + b.position.y) * 0.5 - aqui.y) < maxf(r * 0.12, 0.05):
			firme += 1
	_en_alto = firme < 2


func _vuelo_corto(dt: float) -> void:
	_fase += dt
	var aqui := _yo.global_position
	var falta := _llano(_destino - aqui)
	var v := velocidad_actual
	match _vuelo:
		1:
			v = move_toward(v, correr * _escala * 0.6, dt * correr * _escala)
			_girar(falta, dt, 3.0)
			_sube = move_toward(_sube, correr * _escala * 0.35, dt * correr * _escala * 0.6)
			if _fase > (_dura("despegar") if _tiene("despegar") else 0.8):
				_fase = 0.0
				if _vuela_resta > 0.0:
					_vuelo = 4  # un buen rato en el aire antes de volver a posarse
					_destino = Vector3.INF
					_aletea = 1.5
				else:
					_vuelo = 2
				_poner("volar", 1.0)
		2:
			v = move_toward(v, correr * _escala * clampf(falta.length() / (correr * _escala * 1.2), 0.35, 1.0), dt * correr * _escala)
			var techo := _techo(aqui, _rumbo, correr * _escala * 1.6)
			var meta := maxf(techo + crucero * 0.35, maxf(aqui.y, _destino.y) if falta.length() < correr * _escala else techo + crucero)
			if falta.length() < correr * _escala * 1.6:
				meta = maxf(_destino.y + falta.length() * 0.45, _techo(aqui, _rumbo, falta.length() * 0.7) + alto * _escala)
			var quiero := _esquivar_en_el_aire(falta.normalized(), correr * _escala * 1.2)
			_girar(_llano(quiero), dt, 2.6)
			_sube = move_toward(_sube, clampf((meta - aqui.y) * 1.2, -v * 0.6, v * 0.6), dt * correr * _escala)
			var frena := maxf(_dura("aterrizar") if _tiene("aterrizar") else 0.8, 0.5)
			var cerca := falta.length() < maxf(v * frena * 0.62, 0.4) and aqui.y - _destino.y < maxf(v * frena, 1.0) and aqui.y > _destino.y - 0.3
			# Si hay una valla o una esquina en medio de la bajada, no aterriza por ahi.
			var tapado := cerca and not _despejado(aqui, _destino + Vector3.UP * (_radio() * 1.3 + 0.1) - aqui)
			if cerca and not tapado:
				_vuelo = 3
				_fase = 0.0
				_p0 = aqui
				_v0 = _rumbo * v + Vector3.UP * _sube
				_destino.y = _pies(_destino, _destino.y)
				if _tiene("aterrizar"):
					_poner("aterrizar", 1.0, true)
			elif _fase > 25.0 or tapado and _fase > 8.0:
				_al_llegar = []
				_destino = _buscar_percha(Vector3.INF) if ratos_de_vuelo.y > 0.0 else _hogar
				if _destino == Vector3.INF:
					_destino = _hogar
				_fase = 0.0
		3:
			# Frena en el aire y acaba justo con los pies en su sitio.
			var dura := maxf(_dura("aterrizar") if _tiene("aterrizar") else 0.8, 0.5)
			var t := minf(_fase / (dura * 0.62), 1.0)
			var a := t * t * (3.0 - 2.0 * t)
			var p := _p0.lerp(_destino, a) + _v0 * (dura * 0.62) * t * (1.0 - t) * (1.0 - t)
			p.y = maxf(p.y, _destino.y)
			velocidad_actual = (p - aqui).length() / maxf(dt, 0.001) if t < 1.0 else 0.0
			_sube = 0.0
			_girar(_llano(_v0), dt, 3.0)
			_colocar(p, _rumbo, Vector3.UP)
			if _fase >= dura:
				_vuelo = 0
				_fase = 0.0
				velocidad_actual = 0.0
				if _hondo(p) and agua != Agua.FLOTA:
					_despegar(Vector3.INF)
					return
				_mirar_percha()
				_pararse()
			return
	velocidad_actual = v
	var paso := (_rumbo * v + Vector3.UP * _sube) * _dp
	var r := _radio()
	if _barrer(aqui, paso.normalized() * (paso.length() + r + v * _cada * 1.2), r, true) < 1.0:
		paso = Vector3.UP * maxf(v, 1.0) * _dp * 0.7  # algo delante: sube
		if _barrer(aqui, paso.normalized() * (paso.length() + r + v * _cada * 1.2), r, true) < 1.0:
			_atasco += dt
			paso = Vector3.UP * maxf(v, 1.0) * _dp * 0.5 if _atasco > 0.8 else Vector3.ZERO
			_rumbo = _rumbo.rotated(Vector3.UP, 2.5 * dt)
	else:
		_atasco = 0.0
	var inclina := clampf(_sube / maxf(v, 0.5), -0.5, 0.5) * 0.6
	var arriba := (Vector3.UP - _rumbo * inclina).normalized()
	_colocar(aqui + paso, _rumbo, arriba)


# Altura a la que pone los pies en ese sitio.
func _pies(p: Vector3, si_no: float) -> float:
	var s := _suelo(p, 60.0)
	var y: float = s.position.y if not s.is_empty() else si_no
	if agua == Agua.FLOTA:
		var w := _agua_en(p)
		if w > -INF:
			y = maxf(y, w - _calado()) if not s.is_empty() else w - _calado()
	return y


# ---------------------------------------------------------------- volar

func _volar(dt: float) -> void:
	var aqui := _yo.global_position
	_resta -= dt
	if estado == "huir" and _resta <= 0.0:
		_cambiar("volar")
	if estado == "cazar" or estado == "alerta":
		_cambiar("volar")
	var normal := correr if tipo == Tipo.SUELO else andar
	var deprisa := correr * 1.35 if tipo == Tipo.SUELO else correr
	if tipo == Tipo.SUELO:
		_vuela_resta -= dt * (4.0 if toca_dormir() else 1.0)
		if _vuela_resta <= 0.0 and estado != "huir":
			var a := _buscar_orilla() if _sed <= 0.0 and bebe != "" and not toca_dormir() else []
			var sitio: Vector3 = a[0] if not a.is_empty() else _buscar_percha(Vector3.INF)
			if sitio == Vector3.INF:
				_vuela_resta = 4.0
			else:
				if not a.is_empty():
					_sed = randf_range(90.0, 240.0)
					_al_llegar = [bebe, maxf(_dura(bebe) * 2.0, 5.0), a[1]]
				_destino = sitio
				_vuelo = 2
				_fase = 0.0
				_poner("volar", 1.0)
				return
	if _destino == Vector3.INF or _llano(_destino - aqui).length() < maxf(normal * _escala * 1.2, 1.0) or (_fase <= 0.0):
		var r := (territorio if territorio > 0.0 else 60.0)
		_destino = _hogar + Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)) * r
		_fase = randf_range(6.0, 16.0)
		_ladeo_meta = 0.0
		if planea and randf() < 0.55:
			_ladeo_meta = [-1.0, 1.0].pick_random() * randf_range(0.18, 0.34)  # planea en circulos
	_fase -= dt
	var quiero := _llano(_destino - aqui).normalized()
	if estado == "huir":
		quiero = _llano(aqui - _peligro_de).normalized()
	elif _ladeo_meta != 0.0 and _llano(aqui - _hogar).length() < (territorio if territorio > 0.0 else 60.0):
		quiero = _rumbo.rotated(Vector3.UP, _ladeo_meta * 2.0)
	if manada > 0.0:
		quiero = (quiero + _grupo() * 0.8).normalized()
	var v := (deprisa if estado == "huir" else normal) * _escala
	velocidad_actual = move_toward(velocidad_actual, v, dt * v)
	var libre := _esquivar_en_el_aire(quiero, velocidad_actual * 2.0 + _radio() * 4.0)
	var antes := _rumbo
	_girar(_llano(libre), dt, 0.55 + 5.0 / maxf(velocidad_actual, 2.0) if libre.dot(quiero) > 0.95 else 2.4)
	var gira := antes.signed_angle_to(_rumbo, Vector3.UP) / maxf(dt, 0.001)
	_ladeo = lerpf(_ladeo, clampf(-gira * velocidad_actual * 0.09, -0.85, 0.85), 1.0 - exp(-3.0 * dt))
	var techo := _techo(aqui, _rumbo, velocidad_actual * 2.2)
	var meta := techo + crucero * (0.75 + 0.35 * sin(float(get_instance_id() % 97) + Time.get_ticks_msec() * 0.00009))
	_sube = move_toward(_sube, clampf((meta - aqui.y) * 0.5, -velocidad_actual * 0.35, velocidad_actual * 0.45), dt * velocidad_actual * 0.5)
	if aqui.y < techo + _radio() * 2.0:
		_sube = maxf(_sube, velocidad_actual * 0.45)
	var paso := (_rumbo * velocidad_actual + Vector3.UP * _sube) * _dp
	if _barrer(aqui, paso.normalized() * (paso.length() + _radio() + velocidad_actual * _cada * 1.2), _radio(), true) < 1.0:
		paso = Vector3.UP * velocidad_actual * 0.5 * _dp
		_rumbo = _rumbo.rotated(Vector3.UP, (2.0 if _lado >= 0.0 else -2.0) * dt)
		if _barrer(aqui, paso.normalized() * (paso.length() + _radio() + velocidad_actual * _cada * 1.2), _radio(), true) < 1.0:
			paso = Vector3.ZERO
			_atasco += dt
			if _atasco > 0.8:  # enredada en un arbol: sale hacia arriba
				paso = Vector3.UP * velocidad_actual * 0.5 * _dp
	else:
		_atasco = 0.0
	var cuesta := clampf(_sube / maxf(velocidad_actual, 1.0), -0.5, 0.5)
	var frente := (_rumbo + Vector3.UP * cuesta).normalized()
	_colocar(aqui + paso, frente, Vector3.UP.rotated(_rumbo, _ladeo))
	# Aletea para subir o ir deprisa; si no, planea.
	_aletea -= dt
	if _aletea <= 0.0:
		var esfuerzo := _sube > velocidad_actual * 0.06 or estado == "huir" or (not planea and randf() < 0.75) or randf() < 0.25
		_aletea = randf_range(1.2, 3.0) if esfuerzo else randf_range(2.0, 7.0) if planea else randf_range(0.6, 1.4)
		_poner("aletear" if esfuerzo else "planear", 1.25 if estado == "huir" else 1.0)

var _aletea := 0.0
var _ladeo_meta := 0.0


func _esquivar_en_el_aire(quiero: Vector3, d: float) -> Vector3:
	var aqui := _yo.global_position
	if quiero.length() < 0.01:
		return _rumbo
	if _piensa > 0.12 and _desvio_resta <= 0.0 and Engine.get_physics_frames() % 3 != get_instance_id() % 3:
		return _desvio if _desvio != Vector3.ZERO and _desvio_resta > 0.0 else quiero
	_desvio_resta -= 0.05
	if _despejado(aqui, _rumbo * d):
		return _desvio if _desvio_resta > 0.0 else quiero
	for a in [0.4, 0.8, 1.2, 1.7, 2.3]:
		for s in ([1.0, -1.0] if _lado >= 0.0 else [-1.0, 1.0]):
			var dir := _rumbo.rotated(Vector3.UP, a * s)
			if _despejado(aqui, dir * d):
				_lado = s
				_desvio = dir
				_desvio_resta = 0.5
				return dir
	return -_rumbo

# Tres rayos (centro y puntas de las alas): mucho mas barato que barrer una bola tan lejos.
func _despejado(desde: Vector3, recorrido: Vector3) -> bool:
	var lado := recorrido.normalized().cross(Vector3.UP).normalized() * _radio() * 1.3
	var espacio := get_world_3d().direct_space_state
	for v: Vector3 in [Vector3.ZERO, lado, -lado]:
		if not espacio.intersect_ray(PhysicsRayQueryParameters3D.create(desde + v, desde + v + recorrido, capas_obstaculos, _fuera)).is_empty():
			return false
	return true


var _desvio := Vector3.ZERO
var _desvio_resta := 0.0


# Lo mas alto que hay debajo y un poco por delante.
func _techo(p: Vector3, dir: Vector3, d: float) -> float:
	var y := -INF
	for k: float in [0.0, 0.5, 1.0]:
		var q := p + dir * d * k
		var s := _suelo(q + Vector3.UP * (crucero + 4.0) * k, 120.0)
		if not s.is_empty():
			y = maxf(y, s.position.y)
		var w := _agua_en(q)
		if w > -INF:
			y = maxf(y, w)
	if y > -INF:
		_ultimo_techo = y
	return _ultimo_techo if _ultimo_techo > -INF else _hogar.y - crucero


# Hacia donde va su grupo: juntos, pero sin pegarse.
func _grupo() -> Vector3:
	var aqui := _yo.global_position
	var junto := Vector3.ZERO
	var igual := Vector3.ZERO
	var aparte := Vector3.ZERO
	var n := 0
	for o in _todos:
		if o == self or o.especie != especie or not is_instance_valid(o._yo):
			continue
		var hacia: Vector3 = o._yo.global_position - aqui
		var d := hacia.length()
		if d > manada * _escala * 3.0 or d < 0.0001:
			continue
		n += 1
		junto += hacia
		igual += o._rumbo
		var minimo := maxf(largo, radio * 2.0) * _escala * 1.6
		if d < minimo:
			aparte -= hacia / d * (minimo - d) / minimo
	if n == 0:
		return Vector3.ZERO
	return (junto / n / maxf(manada * _escala, 0.1)).limit_length(1.0) * 0.6 + igual / n * 0.7 + aparte * 2.5


# ---------------------------------------------------------------- nadar

func _nadar(dt: float) -> void:
	var aqui := _yo.global_position
	_resta -= dt
	_fase -= dt
	if estado == "huir" and (_resta <= 0.0 or _cansado(dt, 0.08)):
		_cambiar("nadar")
	elif estado == "cazar":
		if not is_instance_valid(_objetivo) or _resta <= 0.0 or _cansado(dt, 0.07):
			_hambre = randf_range(25.0, 60.0)
			_objetivo = null
			_cambiar("nadar")
		elif aqui.distance_to(_objetivo.global_position) < largo * _escala * 0.6 + 0.15:
			if _pegar(_objetivo):
				_golpe = 0.5  # coge impulso y vuelve a por el
				_aliento -= 0.05
			else:
				_hambre = randf_range(60.0, 130.0)
				_objetivo = null
				_cambiar("nadar")
	elif estado != "nadar":
		_cambiar("nadar")
	if estado == "nadar":
		_aliento = minf(_aliento + dt * 0.05, 1.0)
	var caja := _mi_agua()
	var margen := minf(maxf(largo * _escala * 0.6, radio * _escala), minf(caja.size.x, caja.size.z) * 0.3)
	var sup := caja.end.y - alto * _escala * 0.65 - 0.02
	var suelo := caja.position.y
	var s := _suelo(Vector3(aqui.x, maxf(caja.end.y, aqui.y), aqui.z), 200.0)
	if not s.is_empty():
		suelo = maxf(suelo, s.position.y)
	suelo += alto * _escala * 0.6
	if sup < suelo:
		sup = (sup + suelo) * 0.5
		suelo = sup
	if _destino == Vector3.INF or _fase <= 0.0 or aqui.distance_to(_destino) < largo * _escala * 0.8:
		_fase = randf_range(5.0, 14.0)
		var r := territorio if territorio > 0.0 else 40.0
		var p := _hogar + Vector3(randf_range(-r, r), 0, randf_range(-r, r))
		p.x = clampf(p.x, caja.position.x + margen, caja.end.x - margen)
		p.z = clampf(p.z, caja.position.z + margen, caja.end.z - margen)
		p.y = lerpf(suelo, sup, randf() * (0.18 if fondo else 1.0))
		_destino = p
	var quiero := (_destino - aqui).normalized()
	if estado == "huir":
		quiero = (aqui - _peligro_de).normalized()
	elif estado == "cazar" and is_instance_valid(_objetivo):
		quiero = (_objetivo.global_position - aqui).normalized()
	if manada > 0.0:
		quiero = (quiero * 0.7 + _grupo()).normalized()
	quiero.y = clampf(quiero.y, -0.45, 0.45)
	# Se aparta de las orillas, de la superficie y del fondo.
	var freno := maxf(velocidad_actual * 1.3, margen) + margen
	quiero.x += maxf(0.0, caja.position.x + freno - aqui.x) / freno * 2.0 - maxf(0.0, aqui.x - caja.end.x + freno) / freno * 2.0
	quiero.z += maxf(0.0, caja.position.z + freno - aqui.z) / freno * 2.0 - maxf(0.0, aqui.z - caja.end.z + freno) / freno * 2.0
	quiero.y += 0.8 if aqui.y < suelo else -0.8 if aqui.y > sup else 0.0
	quiero = quiero.normalized()
	# Rocas, orillas en cuesta, paredes.
	var d := velocidad_actual * 1.2 + largo * _escala
	if _barrer(aqui, _rumbo * d, _radio(), true) < 1.0:
		var mejor := -INF
		var elegida := -_rumbo
		for a in [0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4, PI]:
			var dir := _rumbo.rotated(Vector3.UP, a)
			dir.y *= 0.3
			var nota := _barrer(aqui, dir * d, _radio(), true) * 2.0 + dir.dot(quiero) * 0.6 + (0.3 if signf(a) == _lado else 0.0)
			if nota > mejor:
				mejor = nota
				elegida = dir
				_lado = signf(a)
		quiero = elegida.normalized()
	var v := (correr if estado in ["huir", "cazar"] else andar) * _escala
	velocidad_actual = move_toward(velocidad_actual, v, dt * maxf(correr * _escala, 0.2))
	_rumbo = _rumbo.slerp(quiero, 1.0 - exp(-dt * (1.4 + 1.2 / maxf(largo * _escala, 0.15)))).normalized() if _rumbo.dot(quiero) > -0.98 else _rumbo.rotated(Vector3.UP, dt * 2.0)
	var paso := _rumbo * velocidad_actual * _dp
	if _barrer(aqui, paso.normalized() * (paso.length() + _radio() * 0.5 + velocidad_actual * _cada * 1.2), _radio(), true) < 1.0:
		paso = paso.slide(_choque_normal) if _choque_normal.length() > 0.1 else Vector3.ZERO
		if paso.length() > 0.0 and _barrer(aqui, paso.normalized() * (paso.length() + _radio() * 0.3), _radio(), true) < 1.0:
			paso = Vector3.ZERO
	if paso.length() < velocidad_actual * _dp * 0.15:
		_atasco += dt
		if _atasco > 0.6:  # encajado en la orilla: vuelve hacia lo hondo
			var centro := Vector3(caja.get_center().x, sup, caja.get_center().z)
			_destino = centro
			_fase = 6.0
			_rumbo = _rumbo.slerp((centro - aqui).normalized(), minf(dt * 2.5, 1.0)).normalized()
			paso = (centro - aqui).normalized() * andar * _escala * _dp * 0.8
	else:
		_atasco = 0.0
	var p := aqui + paso
	p.x = clampf(p.x, caja.position.x, caja.end.x)
	p.z = clampf(p.z, caja.position.z, caja.end.z)
	p.y = move_toward(p.y, clampf(p.y, suelo, sup), dt * maxf(andar * _escala, 0.3))
	_colocar(p, _rumbo, Vector3.UP)
	_poner("nadar", clampf(velocidad_actual / maxf(pasos.x * _escala, 0.01), 0.6, 2.2))


# El agua en la que vive: la que lo rodea o la mas cercana. Sin agua en la escena, un espacio alrededor de donde lo pusiste.
func _mi_agua() -> AABB:
	if _charco.is_empty() or not is_instance_valid(_charco[1]):
		_charco = []
		var cerca := INF
		for w in _aguas:
			var c: AABB = w[0]
			var p := _hogar.clamp(c.position, c.end)
			var d := Vector2(p.x - _hogar.x, p.z - _hogar.z).length()
			if d < cerca and d < 30.0:
				cerca = d
				_charco = w
	var r := territorio if territorio > 0.0 else 40.0
	if _charco.is_empty():
		return AABB(_hogar - Vector3(r, r * 0.35, r), Vector3(r * 2.0, r * 0.7, r * 2.0))
	var caja: AABB = _charco[0]
	if caja.size.y < alto * _escala * 1.5:  # es solo la superficie: hacia abajo, hasta el fondo
		var honda := maxf(alto * _escala * 4.0, 3.0)
		caja = AABB(caja.position - Vector3(0, honda, 0), caja.size + Vector3(0, honda, 0))
	return caja


# ---------------------------------------------------------------- sentidos

func _radio() -> float:
	return maxf((radio if _vuelo > 0 or radio_suelo <= 0.0 else radio_suelo) * _escala, 0.02)


func _escalon() -> float:
	return maxf(alto * _escala * 0.28, 0.02)


func _calado() -> float:
	if calado > 0.0:
		return calado * _escala
	return alto * _escala * (0.62 if tipo == Tipo.TIERRA else 0.36)


var _choque_normal := Vector3.ZERO

# Pasa una bola del ancho del animal por delante. Devuelve hasta donde llega (1 = libre).
func _barrer(desde: Vector3, recorrido: Vector3, r: float, en_el_aire := false) -> float:
	_choque_normal = Vector3.ZERO
	if recorrido.length() < 0.00001:
		return 1.0
	var q := PhysicsShapeQueryParameters3D.new()
	_esfera.radius = r
	q.shape = _esfera
	q.collision_mask = capas_obstaculos
	q.exclude = _fuera
	q.margin = 0.0
	var alza := 0.0 if en_el_aire else r + _escalon()
	q.transform.origin = desde + Vector3.UP * alza
	q.motion = recorrido
	var espacio := get_world_3d().direct_space_state
	var res := espacio.cast_motion(q)
	if res.is_empty() or res[1] >= 1.0:
		return 1.0
	q.transform.origin += recorrido * res[1]
	q.motion = Vector3.ZERO
	var info := espacio.get_rest_info(q)
	if not info.is_empty():
		_choque_normal = info.normal
		if not en_el_aire and info.normal.y > _plano_cuesta:
			return 1.0  # no es una pared: es una cuesta por la que puede subir
	return res[0]


# Donde pisa. Para el que flota, la superficie del agua tambien vale.
func _suelo(p: Vector3, hondo := 0.0, alza := 0.0) -> Dictionary:
	var s := _rayo(p, hondo, alza)
	if agua == Agua.FLOTA and _vuelo == 0:
		var w := _agua_en(p)
		if w > -INF and (s.is_empty() or s.position.y < w - _calado()):
			return {position = Vector3(p.x, w - _calado(), p.z), normal = Vector3.UP}
	return s


func _rayo(p: Vector3, hondo := 0.0, alza := 0.0) -> Dictionary:
	var arriba := maxf(alto * _escala * 0.9, 0.1) if hondo == 0.0 else 0.05 + alza * (alto * _escala + 0.5)
	var abajo := maxf(alto * _escala * 3.0, 3.0) if hondo == 0.0 else hondo
	var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * arriba, p + Vector3.DOWN * abajo, capas_obstaculos, _cuerpos)
	return get_world_3d().direct_space_state.intersect_ray(q)


# Altura del agua en ese punto, o -INF si no hay.
static func _agua_en(p: Vector3) -> float:
	var y := -INF
	for w in _aguas:
		var c: AABB = w[0]
		if p.x > c.position.x and p.x < c.end.x and p.z > c.position.z and p.z < c.end.z and p.y > c.position.y - 60.0 and p.y < c.end.y + 60.0:
			y = maxf(y, c.end.y)
	return y


# Hay mas agua de la que este animal quiere pisar.
func _hondo(p: Vector3) -> bool:
	if agua == Agua.FLOTA or agua == Agua.VIVE or _aguas.is_empty():
		return false
	var margen := _radio() * 0.8 if agua == Agua.EVITA else 0.0
	var w := _agua_en(p)
	if w == -INF and margen > 0.0:
		for d in [Vector3(margen, 0, 0), Vector3(-margen, 0, 0), Vector3(0, 0, margen), Vector3(0, 0, -margen)]:
			w = maxf(w, _agua_en(p + d))
	if w == -INF:
		return false
	var s := _suelo(p)
	var y: float = s.position.y if not s.is_empty() else p.y
	return w - y > (alto * _escala * 0.35 if agua == Agua.VADEA else -0.01)


func _flotaria(p: Vector3) -> bool:
	var w := _agua_en(p)
	if w == -INF:
		return false
	var s := _rayo(p + Vector3.UP * alto * _escala, 60.0)
	return s.is_empty() or w - _calado() > s.position.y


func _se_puede(p: Vector3) -> bool:
	if andar <= 0.0 and _flota:
		return _flotaria(p)
	var s := _suelo(p + Vector3.UP * alto * _escala * 2.0, maxf(alto * _escala * 8.0, 8.0))
	if s.is_empty():
		return not _hay_suelo and not _hondo(p)
	if s.normal.y < _plano_cuesta or absf(s.position.y - _yo.global_position.y) > maxf(_llano(p - _yo.global_position).length() * 0.6, 0.5):
		return false
	return not _hondo(s.position)


func _buscar_aguas() -> void:
	mirar_aguas(get_tree())


## Repasa donde hay agua. Lo hace solo cada pocos segundos.
static func mirar_aguas(arbol: SceneTree) -> void:
	var ahora := Time.get_ticks_msec()
	if ahora - _aguas_en < 4000:
		return
	_aguas_en = ahora
	_aguas.clear()
	_tapas.clear()
	var raiz := arbol.current_scene if arbol.current_scene != null else arbol.root
	_rebuscar(raiz)
	if not is_instance_valid(_sol) or not _sol.is_inside_tree():
		_sol = null
		var luces: Array[Node] = raiz.find_children("*", "DirectionalLight3D", true, false)
		for l: DirectionalLight3D in luces:
			if _sol == null or l.light_energy > _sol.light_energy:
				_sol = l


static func _rebuscar(n: Node) -> void:
	if n.has_node("Cerebro"):
		return  # un animal, aunque se llame "caballito de mar"
	if n is Node3D and (n.is_in_group("agua") or n.is_in_group("water") or ((n is VisualInstance3D or n is Area3D or n is PhysicsBody3D) and _suena_a_agua(n.name))):
		var c := _caja(n)
		if c.size.x > 0.0 and c.size.z > 0.0:
			_aguas.append([c, n])
			return
	if n is StaticBody3D:
		var id := n.get_instance_id()
		if not _vistas.has(id):
			_vistas[id] = _caja(n)
		var caja: AABB = _vistas[id]
		if caja.size.x > 0.0 and maxf(caja.size.x, caja.size.z) < 30.0 and caja.size.y > 0.4:
			_tapas[id] = [caja, n.collision_layer]
		return
	for h in n.get_children():
		_rebuscar(h)


static func _suena_a_agua(nombre: String) -> bool:
	for trozo in nombre.to_snake_case().replace("-", "_").replace(" ", "_").split("_"):
		if trozo.rstrip("0123456789") in AGUAS:
			return true
	return false


static func _caja(n: Node) -> AABB:
	var c := AABB()
	if n is VisualInstance3D:
		c = n.global_transform * n.get_aabb()
	elif n is CollisionShape3D and n.shape != null:
		c = n.global_transform * n.shape.get_debug_mesh().get_aabb()
	for h in n.get_children():
		var o := _caja(h)
		if o.size.x > 0.0:
			c = o if c.size.x <= 0.0 else c.merge(o)
	return c


# [nodo, es el jugador]
func _cosas_que_asustan() -> Array:
	var ahora := Time.get_ticks_msec()
	if ahora - _sustos_en > 1000:
		_sustos_en = ahora
		_sustos = []
		for g in ["jugador", "player"]:
			for n in get_tree().get_nodes_in_group(g):
				if n is Node3D:
					_sustos.append([n, true])
					if n is CollisionObject3D and not _cuerpos.has(n.get_rid()):
						_cuerpos.append(n.get_rid())
		for n in get_tree().get_nodes_in_group("asusta"):
			if n is Node3D:
				_sustos.append([n, false])
	return _sustos


# ---------------------------------------------------------------- movimientos

func _poner_marcha() -> void:
	var v := velocidad_actual / _escala
	if _flota and _tiene("nadar"):
		_poner("nadar", clampf(v / maxf(nado, 0.05), 0.55, 1.8))
		return
	var c := "caminar"
	var ref := pasos.x
	if _tiene("trotar") and trotar > 0.0 and v > (andar + trotar) * 0.5:
		c = "trotar"
		ref = pasos.y
	if _tiene("correr") and v > ((trotar if trotar > 0.0 else andar) + correr) * 0.5:
		c = "correr"
		ref = pasos.z
	if not _tiene(c):
		_poner("reposo", 1.0)  # un ganso deslizandose por el agua
		return
	_poner(c, clampf(v / maxf(ref, 0.001), 0.35, 2.3))


func _tiene(c: String) -> bool:
	var j := _jugador_anim()
	return j != null and j.has_animation(c)


func _dura(c: String) -> float:
	var j := _jugador_anim()
	return j.get_animation(c).length if j != null and j.has_animation(c) else 1.0


func _jugador_anim() -> AnimationPlayer:
	return _jug if _jug != null else _yo.get_node_or_null("Lejos/AnimationPlayer")


func _poner(c: String, ritmo: float, de_nuevo := false) -> void:
	if not _tiene(c):
		c = "volar" if c in ["aletear", "planear"] and _tiene("volar") else "reposo" if _tiene("reposo") else "aletear" if c == "volar" else "posado" if _tiene("posado") else _clip
		if c == "":
			return
	if _jug != null:
		_jug.speed_scale = ritmo
	else:
		_yo.velocidad = ritmo
	if c == _clip and not de_nuevo:
		return
	_clip = c
	_mio = true
	if _jug != null:
		if de_nuevo:
			_jug.stop(true)
		_jug.play(c, 0.25)
	else:
		_yo.reproducir(c)
	_mio = false


static func _llano(v: Vector3) -> Vector3:
	return Vector3(v.x, 0, v.z)


static func _plano(v: Vector3, si_no: Vector3) -> Vector3:
	var p := _llano(v)
	return p.normalized() if p.length() > 0.01 else si_no
