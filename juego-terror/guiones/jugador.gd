class_name Jugador
extends CharacterBody3D
## Primera persona: camina con peso, tambalea la cabeza, respira, se cansa y lleva la linterna en la mano.

const ANDAR := 2.0
const CORRER := 4.1
const AGACHADO := 1.05
const ALTURA := 1.72
const ALTURA_AGACHADO := 0.98
const ESCALON := 0.38
const DURA_PILA := 330.0 ## Segundos de luz con una pila

## Suelo cuando el nivel no dice otra cosa.
@export var superficie := "tierra"
@export var bus_pasos := &"Efectos"

var resistencia := 1.0
var agotado := false
var agachado := false
var corriendo := false
var quieto := false ## Sin control: escenas, muerte, lectura
var escondite: Interactuable
var linterna_encendida := false
var tension := 0.0 ## 0 a 1: la sube la criatura al acercarse
var ruido := 0.0 ## Metros a los que se me oye ahora mismo

var _fase := 0.0
var _fuerza_paso := 0.0
var _respira := 0.0
var _altura := ALTURA
var _caida := 0.0
var _golpe := 0.0
var _ladeo := 0.0
var _giro := Vector2.ZERO
var _parpadeo := 0.0
var _apunta: Interactuable
var _sacudida := 0.0
var _pasos := {}
var _salida_escondite: Transform3D
var _escalon_visual := 0.0
var _deslumbra := 1.0 ## Baja la luz con algo muy cerca, como hace el ojo

@onready var cuello: Node3D = $Cuello
@onready var camara: Camera3D = $Cuello/Camara
@onready var mano: Node3D = $Mano
@onready var foco: SpotLight3D = $Mano/Foco
@onready var halo: OmniLight3D = $Mano/Halo
@onready var forma: CollisionShape3D = $Forma
@onready var voz_pasos: AudioStreamPlayer3D = $Pasos
@onready var aliento: AudioStreamPlayer = $Aliento
@onready var latido: AudioStreamPlayer = $Latido


func _ready() -> void:
	add_to_group("jugador")
	forma.shape = forma.shape.duplicate()
	voz_pasos.bus = bus_pasos
	linterna_encendida = Lumbre.contar("linterna") > 0 and Juego.bandera("linterna_encendida")
	Lumbre.objeto_usado.connect(_objeto_usado)
	Lumbre.seguir(self)
	mano.top_level = true
	mano.global_transform = camara.global_transform


func _unhandled_input(e: InputEvent) -> void:
	if quieto or Juego.cargando:
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var s: float = 0.0021 * Juego.ajustes.sensibilidad
		mirar(-e.relative * s)
	elif e.is_action_pressed("usar"):
		if escondite:
			salir_del_escondite()
			get_viewport().set_input_as_handled()
		elif _apunta:
			_apunta.usar(self)
			get_viewport().set_input_as_handled()
	elif e.is_action_pressed("linterna"):
		alternar_linterna()
	elif e.is_action_pressed("recargar"):
		poner_pilas()
	elif e.is_action_pressed("agacharse") and not escondite:
		agachado = not agachado if not (agachado and _techo_encima()) else true


func mirar(d: Vector2) -> void:
	_giro += d
	if escondite:
		cuello.rotation.y = clampf(cuello.rotation.y + d.x, -0.6, 0.6)
	else:
		rotation.y += d.x
	cuello.rotation.x = clampf(cuello.rotation.x + d.y, -1.45, 1.45)


func _physics_process(dt: float) -> void:
	if escondite:
		velocity = Vector3.ZERO
		ruido = 0.0
		_cansancio(dt, false)
		return
	var libre := not quieto and not Juego.cargando
	var eje := Input.get_vector("izquierda", "derecha", "avanzar", "retroceder") if libre else Vector2.ZERO
	var palanca := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if libre and Input.get_connected_joypads().size() > 0:
		palanca = Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
		if palanca.length() > 0.15:
			mirar(-palanca * dt * 2.6 * Juego.ajustes.sensibilidad)
	var dir := (global_basis * Vector3(eje.x, 0, eje.y)).limit_length(1.0)
	corriendo = libre and Input.is_action_pressed("correr") and eje.y < -0.3 and not agotado and (not agachado or not _techo_encima())
	if corriendo:
		agachado = false
	_cansancio(dt, corriendo and velocity.length() > 2.0)
	var meta := (AGACHADO if agachado else CORRER if corriendo else ANDAR) * (0.8 if agotado else 1.0)
	if eje.y > 0.1:
		meta *= 0.75
	var plano := Vector3(velocity.x, 0, velocity.z)
	plano = plano.lerp(dir * meta, 1.0 - exp(-dt * (7.0 if dir != Vector3.ZERO else 10.0)))
	var en_suelo := is_on_floor()
	if en_suelo:
		if _caida > 2.5:
			_golpe = minf(_caida * 0.022, 0.24)
			_pisar(1.4)
		_caida = 0.0
		velocity = Vector3(plano.x, -0.5, plano.z)
	else:
		velocity = Vector3(plano.x, velocity.y - 13.0 * dt, plano.z)
		_caida = maxf(_caida, -velocity.y)
	if en_suelo:
		_subir_escalon(dt)
	move_and_slide()
	var rapidez := Vector2(get_real_velocity().x, get_real_velocity().z).length()
	_dar_pasos(rapidez if en_suelo else 0.0, dt)
	ruido = move_toward(ruido, 0.0 if rapidez < 0.4 else 2.5 if agachado else 13.0 if corriendo else 6.0, dt * 20.0)
	# altura al agacharse
	_altura = lerpf(_altura, ALTURA_AGACHADO if agachado else ALTURA, 1.0 - exp(-dt * 8.0))
	(forma.shape as CapsuleShape3D).height = _altura + 0.06
	forma.position.y = (_altura + 0.06) * 0.5


## Sube bordillos y escaleras sin atascarse.
func _subir_escalon(dt: float) -> void:
	var mov := Vector3(velocity.x, 0, velocity.z) * dt
	if mov.length() < 0.004:
		return
	var choque := KinematicCollision3D.new()
	if not test_move(global_transform, mov, choque) or choque.get_normal().y > 0.7:
		return
	var arriba := global_transform.translated(Vector3.UP * ESCALON)
	if test_move(global_transform, Vector3.UP * ESCALON):
		return
	var avance := mov.normalized() * maxf(mov.length(), 0.09)
	if test_move(arriba, avance):
		return
	var baja := KinematicCollision3D.new()
	if test_move(arriba.translated(avance), Vector3.DOWN * ESCALON, baja) and baja.get_normal().y > 0.7:
		var sube := ESCALON + baja.get_travel().y
		if sube > 0.02:
			global_position.y += sube
			_escalon_visual -= sube


func _techo_encima() -> bool:
	return test_move(global_transform, Vector3.UP * (ALTURA - ALTURA_AGACHADO))


func _cansancio(dt: float, gasta: bool) -> void:
	resistencia = clampf(resistencia + dt * (-0.17 if gasta else 0.13), 0.0, 1.0)
	if resistencia <= 0.0 and not agotado:
		agotado = true
	elif resistencia > 0.4:
		agotado = false
	Lumbre.poner("jugador.resistencia", snappedf(resistencia, 0.02))


## La fase avanza con la distancia: el tambaleo y el sonido del paso van siempre juntos.
func _dar_pasos(rapidez: float, dt: float) -> void:
	_fuerza_paso = lerpf(_fuerza_paso, clampf(rapidez / ANDAR, 0.0, 1.7) if rapidez > 0.25 else 0.0, 1.0 - exp(-dt * 6.0))
	if rapidez < 0.25:
		return
	var zancada := 0.62 if agachado else 1.18 if corriendo else 0.76
	var antes := floori(_fase / PI)
	_fase += rapidez * dt / zancada * PI
	if floori(_fase / PI) != antes:
		_pisar(0.35 if agachado else 1.25 if corriendo else 0.8)


func _pisar(fuerza: float) -> void:
	var s := superficie
	var nivel := get_tree().current_scene
	if nivel and nivel.has_method("superficie_en"):
		s = nivel.superficie_en(self)
	if not _pasos.has(s):
		_pasos[s] = range(1, 6).map(func(i: int) -> AudioStream: return load("res://sonidos/paso_%s_%d.ogg" % [s, i]))
	voz_pasos.stream = _pasos[s].pick_random()
	voz_pasos.pitch_scale = randf_range(0.88, 1.08)
	voz_pasos.volume_db = linear_to_db(fuerza) - 7.0
	voz_pasos.play()


func _process(dt: float) -> void:
	var t: float = Juego.ajustes.tambaleo
	_respira += dt * (1.2 + 2.6 * (1.0 - resistencia) + 1.5 * tension)
	_golpe = lerpf(_golpe, 0.0, 1.0 - exp(-dt * 7.0))
	_escalon_visual = lerpf(_escalon_visual, 0.0, 1.0 - exp(-dt * 11.0))
	_sacudida = move_toward(_sacudida, 0.0, dt * 0.9)
	# tambaleo: baja en cada paso, se mece a los lados una vez cada dos
	var k := _fuerza_paso * t
	var lado := sin(_fase) * 0.034 * k
	var baja := -absf(cos(_fase)) * 0.050 * k
	var miedo := (tension * 0.35 + _sacudida) * t
	cuello.position = Vector3(0, _altura - 0.1 - _golpe + _escalon_visual, 0)
	camara.position = Vector3(lado, baja + sin(_respira) * (0.006 + 0.012 * (1.0 - resistencia)) * t, 0)
	var de_lado := global_basis.x.dot(velocity) / CORRER
	_ladeo = lerpf(_ladeo, -de_lado * 0.035 - clampf(_giro.x * 0.5, -0.03, 0.03), 1.0 - exp(-dt * 6.0))
	var r := Time.get_ticks_msec() * 0.001
	var tiembla := Vector3(sin(r * 23.0) + sin(r * 31.7), sin(r * 19.3) + sin(r * 37.1), sin(r * 27.9)) * 0.0035 * miedo
	camara.rotation = Vector3(
		absf(cos(_fase)) * -0.011 * k + sin(_respira * 0.9) * 0.004 * t - _golpe * 0.35,
		sin(_fase) * 0.007 * k + sin(_respira * 0.43) * 0.003 * t,
		sin(_fase) * -0.0125 * k + _ladeo * t) + tiembla
	camara.fov = lerpf(camara.fov, 74.0 + (5.0 if corriendo else 0.0) - tension * 5.0, 1.0 - exp(-dt * 4.0))
	_giro = Vector2.ZERO
	_mover_linterna(dt)
	_apuntar()
	_sonidos(dt)


## La linterna sigue a la cámara con retraso, como un objeto que pesa.
func _mover_linterna(dt: float) -> void:
	var destino := camara.global_transform
	destino.basis = destino.basis * Basis.from_euler(Vector3(-0.02 + cos(_fase * 2.0) * 0.012 * _fuerza_paso, sin(_fase) * 0.018 * _fuerza_paso, 0))
	mano.global_basis = mano.global_basis.orthonormalized().slerp(destino.basis.orthonormalized(), 1.0 - exp(-dt * 13.0))
	mano.global_position = destino.origin + destino.basis * Vector3(0.24, -0.22, -0.12)
	var enciende := linterna_encendida and not escondite
	if enciende:
		Juego.bateria = maxf(0.0, Juego.bateria - dt / DURA_PILA)
		Lumbre.poner("linterna.bateria", snappedf(Juego.bateria, 0.02))
		if Juego.bateria <= 0.0:
			linterna_encendida = false
			Interfaz.sonar("clic", -8.0)
			Interfaz.decir("Se ha agotado. Necesito pilas." if Lumbre.contar("pilas") == 0 else "Se ha agotado. Pulsa R para cambiar las pilas.")
	_parpadeo -= dt
	var inestable := maxf(tension * 1.1 - 0.25, 1.0 - Juego.bateria / 0.14 if Juego.bateria < 0.14 else 0.0)
	if _parpadeo < -0.05 and randf() < inestable * dt * 7.0:
		_parpadeo = randf_range(0.03, 0.16)
	var luz := 0.0 if not enciende else 0.12 if _parpadeo > 0.0 else lerpf(0.45, 1.0, smoothstep(0.0, 0.3, Juego.bateria))
	var q := PhysicsRayQueryParameters3D.create(mano.global_position, mano.global_position - mano.global_basis.z * 9.0, 5, [get_rid()])
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	var lejos: float = mano.global_position.distance_to(r.position) if r else 9.0
	for e: Node3D in get_tree().get_nodes_in_group("enlutada"):
		var hacia := e.global_position + Vector3.UP * 1.4 - mano.global_position
		if e.visible and hacia.normalized().dot(-mano.global_basis.z) > 0.8:
			lejos = minf(lejos, hacia.length() * 1.5)
	_deslumbra = lerpf(_deslumbra, clampf(pow(lejos / 7.0, 1.5), 0.10, 1.0), 1.0 - exp(-dt * 6.0))
	foco.light_energy = lerpf(foco.light_energy, luz * _deslumbra * 38.0, 1.0 - exp(-dt * 40.0))
	halo.light_energy = luz * 0.55
	foco.visible = foco.light_energy > 0.02
	halo.visible = foco.visible


func alternar_linterna() -> void:
	if Lumbre.contar("linterna") == 0:
		return
	if not linterna_encendida and Juego.bateria <= 0.0:
		poner_pilas()
		return
	linterna_encendida = not linterna_encendida
	Juego.banderas["linterna_encendida"] = linterna_encendida
	Interfaz.sonar("clic", -6.0)


func poner_pilas() -> void:
	if Lumbre.contar("linterna") == 0:
		return
	if Juego.bateria > 0.9:
		Interfaz.decir("Todavía tiene carga.")
	elif Lumbre.quitar("pilas", 1):
		_cargar()
	else:
		Interfaz.decir("No me quedan pilas.")


func _cargar() -> void:
	Juego.bateria = 1.0
	Lumbre.poner("linterna.bateria", 1.0)
	linterna_encendida = true
	Interfaz.sonar("cerradura", -10.0)


func _objeto_usado(id: String) -> void:
	match id:
		"pilas":
			_cargar()
		"calmante":
			resistencia = 1.0
			agotado = false
			_sacudida = 0.0
			Interfaz.decir("El pulso baja. Por ahora.")


func _apuntar() -> void:
	_apunta = null
	if quieto or escondite:
		Interfaz.apuntar("Salir" if escondite and not quieto else "")
		return
	var desde := camara.global_position
	var q := PhysicsRayQueryParameters3D.create(desde, desde - camara.global_basis.z * 2.3, 9, [get_rid()])
	q.collide_with_areas = true
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	if r and r.collider is Interactuable and r.collider.activo:
		_apunta = r.collider
	Interfaz.apuntar(_apunta.texto if _apunta else "")


func _sonidos(dt: float) -> void:
	var jadeo := clampf((0.75 - resistencia) * 1.5, 0.0, 1.0)
	aliento.volume_db = lerpf(aliento.volume_db, linear_to_db(maxf(jadeo * 0.5, 0.0005)), 1.0 - exp(-dt * 3.0))
	latido.volume_db = lerpf(latido.volume_db, linear_to_db(maxf(tension * 0.9, 0.0005)), 1.0 - exp(-dt * 3.0))
	latido.pitch_scale = 0.9 + tension * 0.35
	Interfaz.miedo(tension, 1.0 - resistencia)


func sacudir(fuerza: float) -> void:
	_sacudida = maxf(_sacudida, fuerza)


# ---------- Escondites ----------

func esconderse(donde: Interactuable) -> void:
	escondite = donde
	_salida_escondite = global_transform
	var sitio: Node3D = donde.get_node("Dentro")
	velocity = Vector3.ZERO
	agachado = false
	cuello.rotation = Vector3.ZERO
	global_transform = Transform3D(Basis(Vector3.UP, sitio.global_rotation.y), sitio.global_position)
	reset_physics_interpolation()
	forma.disabled = true
	Interfaz.rendija(true)
	Interfaz.sonar("puerta", -10.0)


func salir_del_escondite() -> void:
	escondite = null
	forma.disabled = false
	global_transform = _salida_escondite
	cuello.rotation = Vector3.ZERO
	Interfaz.rendija(false)
	Interfaz.sonar("puerta", -10.0)


## La criatura me ha cogido: miro su cara y se acaba.
func morir(cara: Node3D) -> void:
	if quieto:
		return
	quieto = true
	if escondite:
		Interfaz.rendija(false)
	Interfaz.sonar("grito", 2.0)
	sacudir(3.0)
	velocity = Vector3.ZERO
	var t := create_tween()
	var desde := cuello.global_basis.get_rotation_quaternion()
	t.tween_method(func(x: float) -> void:
		var hacia := Basis.looking_at((cara.global_position - cuello.global_position).normalized()).get_rotation_quaternion()
		cuello.global_basis = Basis(desde.slerp(hacia, x)), 0.0, 1.0, 0.16)
	await get_tree().create_timer(1.15).timeout
	Interfaz.muerte()
