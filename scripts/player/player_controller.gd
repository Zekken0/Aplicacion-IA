class_name PlayerController
extends CharacterBody3D
## Controlador de jugador en primera persona (sin cuerpo visible).
##
## Estructura esperada de la escena:
## [codeblock]
## Player (CharacterBody3D)  <- este script; gira en YAW (izquierda/derecha)
## ├─ CollisionShape3D       <- CapsuleShape3D, con la base a la altura de los pies
## └─ Head (Node3D)          <- altura de los ojos; gira en PITCH (arriba/abajo)
##    ├─ Camera3D            <- recibe el balanceo (head bob) y el cambio de FOV
##    └─ InteractRay         <- RayCast3D corto para detectar interactuables
## [/codeblock]
##
## Reparto del trabajo por frame:
## - [method _physics_process]: movimiento, gravedad, salto, estamina, agacharse, escalones.
## - [method _process]: rotación suavizada de la cámara, head bob y FOV (a la tasa de refresco).

# ---------------------------------------------------------------------------
# Parámetros exportados (ajustables desde el Inspector)
# ---------------------------------------------------------------------------

@export_group("Movimiento")
## Velocidad al caminar (m/s).
@export var walk_speed: float = 4.0
## Velocidad al correr (m/s).
@export var sprint_speed: float = 6.5
## Velocidad agachado (m/s).
@export var crouch_speed: float = 2.0
## Rapidez con la que se alcanza la velocidad objetivo en el suelo.
@export var ground_acceleration: float = 10.0
## Rapidez con la que se frena en el suelo al soltar las teclas.
@export var ground_friction: float = 12.0
## Control en el aire (bajo = más inercia).
@export var air_acceleration: float = 2.5
## Velocidad vertical inicial del salto (m/s). 4.6 ≈ 1.08 m de altura.
@export var jump_velocity: float = 4.6
## Margen para saltar justo después de abandonar un borde (s).
@export var coyote_time: float = 0.12
## Margen para registrar el salto pulsado justo antes de aterrizar (s).
@export var jump_buffer_time: float = 0.12
## Altura máxima de escalón que se sube automáticamente sin saltar (m).
@export var max_step_height: float = 0.35

@export_group("Estamina")
@export var max_stamina: float = 100.0
## Consumo por segundo al correr.
@export var sprint_stamina_cost: float = 18.0
## Coste por salto (0 = gratis). Si no queda suficiente, no se puede saltar.
@export var jump_stamina_cost: float = 6.0
## Regeneración por segundo.
@export var stamina_regen_rate: float = 15.0
## Espera tras gastar estamina antes de empezar a regenerar (s).
@export var stamina_regen_delay: float = 1.0
## Tras agotarse por completo, estamina mínima necesaria para volver a correr.
@export var exhausted_recover_threshold: float = 25.0

@export_group("Agacharse")
## Si es true, Ctrl alterna; si es false, hay que mantenerlo pulsado.
@export var crouch_toggle: bool = false
@export var stand_height: float = 1.8
@export var crouch_height: float = 1.0
@export var stand_eye_height: float = 1.65
@export var crouch_eye_height: float = 0.9
## Rapidez de la transición de altura al agacharse/levantarse.
@export var crouch_transition_speed: float = 10.0

@export_group("Cámara")
## Grados girados por píxel de movimiento del ratón.
@export_range(0.01, 1.0, 0.01) var mouse_sensitivity: float = 0.12
## Suavizado de la cámara (0 = respuesta cruda, valores altos = menos suavizado).
@export_range(0.0, 60.0, 0.5) var mouse_smoothing: float = 25.0
## Límite vertical de la mirada en grados (evita que la cámara dé la vuelta).
@export_range(1.0, 89.0, 1.0) var pitch_limit_degrees: float = 85.0
@export var invert_y: bool = false
@export var base_fov: float = 75.0
## Grados extra de FOV al correr (0 = desactivado).
@export var sprint_fov_kick: float = 4.0

@export_group("Head Bob")
## Activa/desactiva el balanceo sutil de cámara al moverse.
@export var head_bob_enabled: bool = true
## Distancia recorrida por cada paso (m). Un ciclo vertical de balanceo por paso.
@export var bob_step_length: float = 0.8
## Amplitud vertical del balanceo (m). Mantener muy baja para evitar mareos.
@export var bob_amplitude: float = 0.03
## Multiplicador de amplitud al correr.
@export var bob_sprint_multiplier: float = 1.4

@export_group("Interacción")
## Alcance del rayo de interacción (m).
@export var interact_distance: float = 2.5

# ---------------------------------------------------------------------------
# Estado público (lo lee el HUD de depuración)
# ---------------------------------------------------------------------------

var stamina: float = 100.0
var is_sprinting: bool = false
var is_crouching: bool = false
var is_exhausted: bool = false

# ---------------------------------------------------------------------------
# Referencias y estado interno
# ---------------------------------------------------------------------------

@onready var _collision_shape: CollisionShape3D = $CollisionShape3D
@onready var _head: Node3D = $Head
@onready var _camera: Camera3D = $Head/Camera3D
@onready var _interact_ray: RayCast3D = $Head/InteractRay

var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _capsule: CapsuleShape3D

# Rotación objetivo (la que pide el ratón) y rotación actual suavizada.
var _target_yaw: float = 0.0
var _target_pitch: float = 0.0

# Altura actual de la cápsula (interpolada al agacharse).
var _current_height: float = 1.8
var _crouch_toggled: bool = false
var _stand_query: PhysicsShapeQueryParameters3D
var _step_ray_query: PhysicsRayQueryParameters3D

var _coyote_timer: float = 0.0
var _jump_buffer_timer: float = 0.0
var _regen_delay_timer: float = 0.0

# Head bob y suavizado de escalones.
var _bob_phase: float = 0.0
var _step_offset: float = 0.0

var _current_interactable: Node = null


func _ready() -> void:
	add_to_group("player")
	stamina = max_stamina

	# Duplicamos la forma para no modificar el recurso compartido al agacharnos.
	_capsule = (_collision_shape.shape as CapsuleShape3D).duplicate() as CapsuleShape3D
	_collision_shape.shape = _capsule
	_current_height = stand_height
	_apply_capsule_height(stand_height)

	# Consulta reutilizable para saber si hay techo antes de levantarse.
	var stand_shape := CapsuleShape3D.new()
	stand_shape.radius = _capsule.radius - 0.02
	stand_shape.height = stand_height - 0.03
	_stand_query = PhysicsShapeQueryParameters3D.new()
	_stand_query.shape = stand_shape
	_stand_query.collision_mask = collision_mask
	_stand_query.exclude = [get_rid()]

	# Consulta reutilizable para medir escalones (se evita crear objetos cada frame).
	_step_ray_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.DOWN, collision_mask, [get_rid()])

	_interact_ray.target_position = Vector3(0.0, 0.0, -interact_distance)
	_interact_ray.add_exception(self)

	_target_yaw = rotation.y
	_target_pitch = _head.rotation.x
	_camera.fov = base_fov
	_head.position.y = stand_eye_height

	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


# ---------------------------------------------------------------------------
# Entrada
# ---------------------------------------------------------------------------

func _unhandled_input(event: InputEvent) -> void:
	# Escape: liberar / capturar el ratón.
	if event.is_action_pressed("toggle_mouse"):
		_set_mouse_captured(Input.mouse_mode != Input.MOUSE_MODE_CAPTURED)
		return

	# Con el ratón libre, un clic en la ventana lo vuelve a capturar.
	if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		if event is InputEventMouseButton and event.pressed:
			_set_mouse_captured(true)
		return

	if event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		var sens := deg_to_rad(mouse_sensitivity)
		var y_sign := 1.0 if invert_y else -1.0
		_target_yaw -= motion.relative.x * sens
		_target_pitch += motion.relative.y * sens * y_sign
		var limit := deg_to_rad(pitch_limit_degrees)
		_target_pitch = clampf(_target_pitch, -limit, limit)

	elif event.is_action_pressed("interact"):
		_try_interact()

	elif crouch_toggle and event.is_action_pressed("crouch"):
		_crouch_toggled = not _crouch_toggled


func _set_mouse_captured(captured: bool) -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if captured else Input.MOUSE_MODE_VISIBLE


# ---------------------------------------------------------------------------
# Visual (a la tasa de refresco del monitor)
# ---------------------------------------------------------------------------

func _process(delta: float) -> void:
	_update_camera_rotation(delta)
	_update_head_height(delta)
	_update_head_bob(delta)
	_update_fov(delta)


## Interpola la rotación real hacia la que pide el ratón (independiente de los FPS).
func _update_camera_rotation(delta: float) -> void:
	var t := 1.0 if mouse_smoothing <= 0.0 else 1.0 - exp(-mouse_smoothing * delta)
	rotation.y = lerpf(rotation.y, _target_yaw, t)
	_head.rotation.x = lerpf(_head.rotation.x, _target_pitch, t)


## Coloca la cabeza según la altura de la cápsula y suaviza los saltos de escalón.
func _update_head_height(delta: float) -> void:
	var crouch_ratio := inverse_lerp(crouch_height, stand_height, _current_height)
	var eye_height := lerpf(crouch_eye_height, stand_eye_height, clampf(crouch_ratio, 0.0, 1.0))
	_step_offset = lerpf(_step_offset, 0.0, 1.0 - exp(-14.0 * delta))
	_head.position.y = eye_height + _step_offset


func _update_head_bob(delta: float) -> void:
	var target := Vector3.ZERO
	var speed := get_horizontal_speed()
	if head_bob_enabled and is_on_floor() and speed > 0.3:
		# Avanza la fase según la distancia recorrida: un ciclo completo por paso.
		_bob_phase = fmod(_bob_phase + speed * delta / bob_step_length * TAU, TAU * 2.0)
		var amplitude := bob_amplitude
		if is_sprinting:
			amplitude *= bob_sprint_multiplier
		elif is_crouching:
			amplitude *= 0.6
		target.y = sin(_bob_phase) * amplitude
		target.x = sin(_bob_phase * 0.5) * amplitude * 0.6  # vaivén lateral cada dos pasos
	_camera.position = _camera.position.lerp(target, 1.0 - exp(-10.0 * delta))


func _update_fov(delta: float) -> void:
	var target_fov := base_fov
	if is_sprinting and get_horizontal_speed() > walk_speed:
		target_fov += sprint_fov_kick
	_camera.fov = lerpf(_camera.fov, target_fov, 1.0 - exp(-8.0 * delta))


# ---------------------------------------------------------------------------
# Física
# ---------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	_update_timers(delta)
	_update_crouch(delta)
	_apply_gravity(delta)
	_handle_jump()
	_handle_movement(delta)
	_update_stamina(delta)
	if is_on_floor():
		_try_step_up(delta)
	move_and_slide()
	_update_interaction_target()


func _update_timers(delta: float) -> void:
	_coyote_timer = coyote_time if is_on_floor() else maxf(_coyote_timer - delta, 0.0)
	if Input.is_action_just_pressed("jump"):
		_jump_buffer_timer = jump_buffer_time
	else:
		_jump_buffer_timer = maxf(_jump_buffer_timer - delta, 0.0)


func _apply_gravity(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= _gravity * delta


func _handle_jump() -> void:
	if _jump_buffer_timer <= 0.0 or _coyote_timer <= 0.0:
		return
	if stamina < jump_stamina_cost:
		return
	velocity.y = jump_velocity
	_jump_buffer_timer = 0.0
	_coyote_timer = 0.0
	_spend_stamina(jump_stamina_cost)


func _handle_movement(delta: float) -> void:
	var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_backward")
	# El cuerpo solo gira en Y, así que su base mantiene la dirección horizontal.
	var wish_dir := transform.basis * Vector3(input_dir.x, 0.0, input_dir.y)
	var has_input := input_dir != Vector2.ZERO

	# El estado de sprint solo cambia en el suelo (en el aire se conserva el impulso).
	if is_on_floor():
		is_sprinting = (Input.is_action_pressed("sprint") and has_input and input_dir.y < 0.0
				and not is_crouching and not is_exhausted and stamina > 0.0)

	var target_speed := walk_speed
	if is_crouching:
		target_speed = crouch_speed
	elif is_sprinting:
		target_speed = sprint_speed

	var horizontal := Vector3(velocity.x, 0.0, velocity.z)
	var target_velocity := wish_dir * target_speed
	var rate: float
	if is_on_floor():
		rate = ground_acceleration if has_input else ground_friction
	elif has_input:
		rate = air_acceleration
	else:
		rate = 0.0  # Sin input en el aire se mantiene la inercia.

	# Interpolación exponencial: aceleración/frenado suave e independiente del framerate.
	horizontal = horizontal.lerp(target_velocity, 1.0 - exp(-rate * delta))
	velocity.x = horizontal.x
	velocity.z = horizontal.z


func _update_stamina(delta: float) -> void:
	if is_sprinting and is_on_floor() and get_horizontal_speed() > walk_speed * 0.5:
		_spend_stamina(sprint_stamina_cost * delta)
	elif _regen_delay_timer > 0.0:
		_regen_delay_timer -= delta
	else:
		stamina = minf(stamina + stamina_regen_rate * delta, max_stamina)

	if is_exhausted and stamina >= exhausted_recover_threshold:
		is_exhausted = false


func _spend_stamina(amount: float) -> void:
	if amount <= 0.0:
		return
	stamina = maxf(stamina - amount, 0.0)
	_regen_delay_timer = stamina_regen_delay
	if stamina <= 0.0:
		is_exhausted = true
		is_sprinting = false


# ---------------------------------------------------------------------------
# Agacharse
# ---------------------------------------------------------------------------

func _update_crouch(delta: float) -> void:
	var wants_crouch := _crouch_toggled if crouch_toggle else Input.is_action_pressed("crouch")
	if wants_crouch:
		is_crouching = true
	elif is_crouching and _can_stand_up():
		is_crouching = false
		_crouch_toggled = false

	var target_height := crouch_height if is_crouching else stand_height
	if is_equal_approx(_current_height, target_height):
		return
	_current_height = lerpf(_current_height, target_height, 1.0 - exp(-crouch_transition_speed * delta))
	if absf(_current_height - target_height) < 0.005:
		_current_height = target_height
	# Solo se toca la forma física mientras hay transición (evita reconstruirla cada frame).
	_apply_capsule_height(_current_height)


## Cambia la altura de la cápsula manteniendo la base pegada a los pies.
func _apply_capsule_height(height: float) -> void:
	_capsule.height = height
	_collision_shape.position.y = height * 0.5


## Comprueba si hay espacio libre sobre el jugador para ponerse de pie.
func _can_stand_up() -> bool:
	var query_origin := global_position + Vector3.UP * (0.03 + (stand_height - 0.03) * 0.5)
	_stand_query.transform = Transform3D(Basis.IDENTITY, query_origin)
	return get_world_3d().direct_space_state.intersect_shape(_stand_query, 1).is_empty()


# ---------------------------------------------------------------------------
# Escalones
# ---------------------------------------------------------------------------

## Sube escalones bajos sin saltar.
## 1) Si algo vertical bloquea el avance, 2) lanza un rayo hacia abajo justo detrás
## del punto de contacto para medir la altura y la inclinación de la superficie,
## 3) si es suelo transitable y cabe el jugador, lo eleva hasta ese nivel.
## (El rayo evita falsos negativos: el borde del escalón da normales inclinadas.)
func _try_step_up(delta: float) -> void:
	var motion := Vector3(velocity.x, 0.0, velocity.z) * delta
	if motion.length_squared() < 0.000001:
		return

	var start := global_transform
	var collision := KinematicCollision3D.new()
	# 1) ¿Choca de frente contra algo que no es suelo transitable?
	if not test_move(start, motion, collision):
		return
	if collision.get_normal().angle_to(Vector3.UP) <= floor_max_angle:
		return  # Rampa suave: move_and_slide ya la sube por sí solo.

	# 2) Medir la superficie superior del obstáculo con un rayo descendente.
	var probe := collision.get_position() + motion.normalized() * 0.1
	var ray_from := Vector3(probe.x, global_position.y + max_step_height + 0.05, probe.z)
	var ray_to := Vector3(probe.x, global_position.y - 0.05, probe.z)
	_step_ray_query.from = ray_from
	_step_ray_query.to = ray_to
	var hit := get_world_3d().direct_space_state.intersect_ray(_step_ray_query)
	if hit.is_empty():
		return
	if (hit.normal as Vector3).angle_to(Vector3.UP) > floor_max_angle:
		return  # Pendiente demasiado empinada: no es un escalón.
	var step_height: float = (hit.position as Vector3).y - global_position.y
	if step_height < 0.01 or step_height > max_step_height:
		return

	# 3) ¿Hay espacio para subir y seguir avanzando desde arriba?
	var lift := Vector3.UP * (step_height + 0.01)
	if test_move(start, lift):
		return
	if test_move(start.translated(lift), motion):
		return

	global_position += lift
	# La cámara compensa la subida instantánea y luego se recupera suavemente.
	_step_offset -= lift.y


# ---------------------------------------------------------------------------
# Interacción
# ---------------------------------------------------------------------------

func _update_interaction_target() -> void:
	var target: Node = null
	if _interact_ray.is_colliding():
		var collider := _interact_ray.get_collider() as Node
		if collider and collider.has_method("interact"):
			if not collider.has_method("can_interact") or collider.can_interact():
				target = collider

	if target == _current_interactable:
		return
	_current_interactable = target
	var prompt := ""
	if target:
		prompt = target.get_prompt() if target.has_method("get_prompt") else "Interactuar"
	EventBus.interaction_prompt_changed.emit(prompt)


func _try_interact() -> void:
	if _current_interactable and is_instance_valid(_current_interactable):
		_current_interactable.interact(self)


# ---------------------------------------------------------------------------
# Utilidades públicas
# ---------------------------------------------------------------------------

## Velocidad en el plano horizontal (m/s), útil para HUD y animaciones.
func get_horizontal_speed() -> float:
	return Vector2(velocity.x, velocity.z).length()
