extends Node3D
## Cámara orbital en 3ª persona con zoom suave y choque contra paredes.

@export var sensibilidad := 0.003
@export var sensibilidad_mando := 2.5
@export_group("Zoom")
@export var distancia := 3.2
@export var distancia_minima := 0.55
@export var distancia_maxima := 12.0
@export var paso_zoom := 0.12
@export_group("Encuadre")
## Altura a la que mira la cámara de lejos (pecho) y de cerca (cara).
@export var altura_lejos := 1.05
@export var altura_cerca := 1.52

@onready var _jugador: CharacterBody3D = get_parent()
@onready var _camara: Camera3D = $Camera3D

var _inclinacion := -0.2
var _distancia_suave := 3.2
var _distancia_libre := INF
var _ajuste_altura := 0.0
var _altura := 1.05
var _esfera := SphereShape3D.new()


func _ready() -> void:
	top_level = true
	rotation = Vector3.ZERO
	_distancia_suave = distancia
	_esfera.radius = 0.12
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		# De cerca el giro es más fino.
		var fino := clampf(_distancia_suave / 2.0, 0.45, 1.0)
		_girar(-event.relative.x * sensibilidad * fino, -event.relative.y * sensibilidad * fino)
	elif event is InputEventMagnifyGesture:
		hacer_zoom(1.0 / event.factor)
	elif event.is_action_pressed(&"zoom_acercar", true):
		hacer_zoom(1.0 - paso_zoom)
	elif event.is_action_pressed(&"zoom_alejar", true):
		hacer_zoom(1.0 / (1.0 - paso_zoom))
	elif event.is_action_pressed(&"soltar_raton"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func hacer_zoom(factor: float) -> void:
	distancia = clampf(distancia * factor, distancia_minima, distancia_maxima)


func _girar(horizontal: float, vertical: float) -> void:
	rotation.y = wrapf(rotation.y + horizontal, -PI, PI)
	_inclinacion = clampf(_inclinacion + vertical, deg_to_rad(-80), deg_to_rad(35))


func _process(delta: float) -> void:
	var mirar := Input.get_vector(&"camara_izquierda", &"camara_derecha", &"camara_arriba", &"camara_abajo")
	_girar(-mirar.x * sensibilidad_mando * delta, -mirar.y * sensibilidad_mando * delta)
	_ajuste_altura = clampf(_ajuste_altura + Input.get_axis(&"camara_bajar", &"camara_subir") * delta, -1.4, 0.8)

	var suave := 1.0 - exp(-10.0 * delta)
	_distancia_suave = lerpf(_distancia_suave, distancia, suave)
	var cercania := 1.0 - smoothstep(0.8, 3.0, _distancia_suave)
	var objetivo := maxf(lerpf(altura_lejos, altura_cerca, cercania) + _ajuste_altura, 0.1)
	_altura = lerpf(_altura, objetivo, suave)

	global_position = _jugador.get_global_transform_interpolated().origin + Vector3.UP * _altura
	rotation.x = _inclinacion
	_camara.position.z = minf(_distancia_suave, _distancia_libre)


func _physics_process(_delta: float) -> void:
	# Busca paredes entre el personaje y la cámara.
	var consulta := PhysicsShapeQueryParameters3D.new()
	consulta.shape = _esfera
	consulta.transform = Transform3D(Basis.IDENTITY, global_position)
	consulta.motion = global_basis.z * distancia_maxima
	consulta.exclude = [_jugador.get_rid()]
	var avance := get_world_3d().direct_space_state.cast_motion(consulta)
	_distancia_libre = maxf(avance[0] * distancia_maxima, 0.3) if avance[0] < 1.0 else INF
