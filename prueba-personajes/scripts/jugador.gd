extends CharacterBody3D
## Movimiento en 3ª persona: el personaje siempre camina hacia adelante,
## girando hacia la dirección pulsada (relativa a la cámara).

signal personaje_cambiado(nombre: String)

## Arrastra aquí tus modelos (importados con el esqueleto como Humanoid).
@export var personajes: Array[PackedScene] = []
@export var animacion_caminar: AnimationLibrary
@export var animacion_correr: AnimationLibrary
@export var animacion_reposo: Animation

@export_group("Movimiento")
@export var velocidad_caminar := 1.25
@export var velocidad_correr := 2.9
## A partir de esta velocidad (m/s) se pasa de caminar a correr.
@export var umbral_correr := 1.9
@export var aceleracion := 6.0
@export var velocidad_giro := 9.0
## Velocidad (m/s) a la que avanza cada animación sin acelerar. Evita que patinen los pies.
@export var velocidad_animacion_caminar := 1.04
@export var velocidad_animacion_correr := 2.86
## Sube el modelo para que la suela de las botas apoye justo en el suelo.
@export var altura_suela := 0.033

@onready var modelo: Node3D = $Modelo
@onready var camara: Node3D = $CamaraOrbital

var actual := -1
var _nombres: Array[String] = []
var _instancias: Array[Node3D] = []
var _animadores: Array[AnimationPlayer] = []


func _ready() -> void:
	for escena in personajes:
		if escena:
			_agregar_personaje(escena)
	cambiar_personaje(0)


func _agregar_personaje(escena: PackedScene) -> void:
	var instancia: Node3D = escena.instantiate()
	instancia.position.y = altura_suela
	modelo.add_child(instancia)

	var esqueletos := instancia.find_children("*", "Skeleton3D", true, false)
	if esqueletos.is_empty() or esqueletos[0].find_bone("Hips") < 0:
		push_warning("%s no tiene el esqueleto configurado como Humanoid: no se animará." % escena.resource_path)

	var animador := AnimationPlayer.new()
	instancia.add_child(animador)
	animador.root_node = animador.get_path_to(instancia)
	var base := AnimationLibrary.new()
	base.add_animation(&"reposo", animacion_reposo)
	base.add_animation(&"caminar", animacion_caminar.get_animation(animacion_caminar.get_animation_list()[0]))
	base.add_animation(&"correr", animacion_correr.get_animation(animacion_correr.get_animation_list()[0]))
	animador.add_animation_library(&"", base)
	animador.playback_default_blend_time = 0.3
	animador.play(&"reposo")

	# "YOONG-2-game rubia.glb" -> "YOONG-2 rubia"
	_nombres.append(escena.resource_path.get_file().get_basename().replace("-game", ""))
	_instancias.append(instancia)
	_animadores.append(animador)


func cambiar_personaje(indice: int) -> void:
	if _instancias.is_empty():
		return
	actual = wrapi(indice, 0, _instancias.size())
	for i in _instancias.size():
		_instancias[i].visible = i == actual
		_animadores[i].active = i == actual
	personaje_cambiado.emit(nombre_actual())


func nombre_actual() -> String:
	return "" if actual < 0 else _nombres[actual]


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(&"cambiar_personaje"):
		cambiar_personaje(actual + 1)


func _physics_process(delta: float) -> void:
	var entrada := Input.get_vector(&"mover_izquierda", &"mover_derecha", &"mover_adelante", &"mover_atras")
	var direccion := Vector3(entrada.x, 0, entrada.y).rotated(Vector3.UP, camara.rotation.y)
	var rapidez := velocidad_correr if Input.is_action_pressed(&"correr") else velocidad_caminar

	var horizontal := Vector3(velocity.x, 0, velocity.z).move_toward(direccion * rapidez, aceleracion * delta)
	velocity.x = horizontal.x
	velocity.z = horizontal.z
	if not is_on_floor():
		velocity += get_gravity() * delta
	move_and_slide()

	if direccion.length() > 0.05:
		# Los modelos miran hacia +Z.
		var objetivo := atan2(direccion.x, direccion.z)
		modelo.rotation.y = lerp_angle(modelo.rotation.y, objetivo, 1.0 - exp(-velocidad_giro * delta))

	_animar(get_real_velocity().slide(get_floor_normal() if is_on_floor() else Vector3.UP).length())


func _animar(rapidez_real: float) -> void:
	if actual < 0:
		return
	var animador := _animadores[actual]
	if rapidez_real > umbral_correr:
		_reproducir_paso(animador, &"correr")
		animador.speed_scale = rapidez_real / velocidad_animacion_correr
	elif rapidez_real > 0.15:
		_reproducir_paso(animador, &"caminar")
		animador.speed_scale = maxf(rapidez_real / velocidad_animacion_caminar, 0.4)
	else:
		animador.play(&"reposo")
		animador.speed_scale = 1.0


## Al pasar de caminar a correr (o al revés) sigue en el mismo punto de la zancada.
func _reproducir_paso(animador: AnimationPlayer, nombre: StringName) -> void:
	var anterior := animador.current_animation
	if anterior == nombre:
		return
	var fase := 0.0
	if anterior == &"caminar" or anterior == &"correr":
		fase = animador.current_animation_position / animador.current_animation_length
	animador.play(nombre)
	animador.seek(fase * animador.get_animation(nombre).length)
