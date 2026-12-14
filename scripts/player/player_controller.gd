class_name PlayerController
extends CharacterBody3D
## Controlador de jugador en primera persona (sin cuerpo visible).
##
## Estructura esperada de la escena:
## [codeblock]
## Player (CharacterBody3D)  <- este script; gira en YAW (izquierda/derecha)
## ├─ CollisionShape3D       <- CapsuleShape3D, con la base a la altura de los pies
## ├─ Health (HealthComponent)
## └─ Head (Node3D)          <- altura de los ojos; gira en PITCH (arriba/abajo)
##    ├─ Camera3D            <- recibe el balanceo (head bob), el FOV y las sacudidas
##    │  └─ Arms (FirstPersonArms, opcional) <- brazos visibles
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

@export_group("Combate")
## Daño de cada golpe del jugador.
@export var attack_damage: float = 20.0
## Alcance del golpe desde la cámara (m).
@export var attack_range: float = 3.0
## Tiempo mínimo entre golpes (s).
@export var attack_cooldown: float = 0.6
## Estamina necesaria y consumida por golpe.
@export var attack_stamina_cost: float = 12.0
## Capas que el golpe puede alcanzar (Mundo + Enemigo). El mundo bloquea golpes a través de muros.
@export_flags_3d_physics var attack_mask: int = 1 | 8
## Retraso del impacto si los brazos no tienen animación con evento de golpe (s).
@export var attack_hit_delay: float = 0.1
## Fracción de la animación de ataque que debe pasar antes de poder volver a atacar.
@export_range(0.3, 1.0, 0.05) var attack_chain_ratio: float = 0.8

## Multiplicador de daño de los golpes críticos.
@export var crit_multiplier: float = 1.75

@export_group("Auto-apuntado")
## Distancia máxima a la que se busca una criatura al atacar o bloquear.
@export var auto_aim_range: float = 7.0
## Ángulo máximo (a cada lado) respecto a donde miras para elegir objetivo.
@export_range(10.0, 180.0, 1.0) var auto_aim_angle: float = 110.0
## Velocidad de giro de la cámara hacia el objetivo (grados por segundo).
@export var auto_aim_turn_speed: float = 420.0
## Segundos que la cámara sigue al objetivo tras pulsar atacar.
@export var auto_aim_hold: float = 0.5

@export_group("Bloqueo")
## Fracción del daño que absorbe el bloqueo (0.75 = recibes el 25 %).
@export_range(0.0, 1.0, 0.05) var block_damage_reduction: float = 0.75
## Estamina gastada por cada golpe bloqueado. Sin estamina suficiente, la guardia se rompe.
@export var block_stamina_cost: float = 15.0
## Semiángulo frontal (grados) que cubre el escudo.
@export_range(10.0, 180.0, 1.0) var block_angle: float = 75.0
## Multiplicador de velocidad al moverse bloqueando.
@export_range(0.1, 1.0, 0.05) var block_move_multiplier: float = 0.5
## Probabilidad de que un bloqueo sea una PARADA (parry): no recibes daño, no gastas
## estamina y el golpe se devuelve al atacante.
@export_range(0.0, 1.0, 0.05) var parry_chance: float = 0.2
## Si levantas el escudo justo antes del golpe (dentro de esta ventana, en segundos),
## la probabilidad de parada sube a parry_timed_chance.
@export_range(0.0, 1.0, 0.05) var parry_window: float = 0.3
@export_range(0.0, 1.0, 0.05) var parry_timed_chance: float = 0.6
## Fracción del daño del golpe que se refleja al atacante en una parada.
@export_range(0.0, 3.0, 0.05) var parry_reflect_ratio: float = 1.0

@export_group("Muerte")
## Segundos tumbado antes de reaparecer tras morir.
@export var respawn_delay: float = 3.0

# ---------------------------------------------------------------------------
# Estado público (lo lee el HUD de depuración)
# ---------------------------------------------------------------------------

var stamina: float = 100.0
var is_sprinting: bool = false
var is_crouching: bool = false
var is_exhausted: bool = false
var is_dead: bool = false
var is_blocking: bool = false
## Momento (ms) en que se levantó el escudo por última vez, para las paradas a tiempo.
var _block_started_ms: int = -100000
var is_attacking: bool = false

## Estadísticas del equipo (las fija el InventoryManager con apply_equipment_stats).
var attack_speed: float = 1.0
var crit_chance: float = 0.0
var stamina_cost_mult: float = 1.0
var damage_reduction: float = 0.0
var active_effects: PackedStringArray = PackedStringArray()

# ---------------------------------------------------------------------------
# Referencias y estado interno
# ---------------------------------------------------------------------------

@onready var _collision_shape: CollisionShape3D = $CollisionShape3D
@onready var _head: Node3D = $Head
@onready var _camera: Camera3D = $Head/Camera3D
@onready var _interact_ray: RayCast3D = $Head/InteractRay
@onready var health: HealthComponent = $Health
@onready var _arms: FirstPersonArms = get_node_or_null(^"Head/Camera3D/Arms") as FirstPersonArms

var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _capsule: CapsuleShape3D

# Rotación objetivo (la que pide el ratón) y rotación actual suavizada.
var _target_yaw: float = 0.0
## Giro actual acumulado. No se lee de rotation.y porque Godot lo devuelve
## envuelto en ±180° y el suavizado daría una vuelta entera al cruzar ese punto.
var _yaw: float = 0.0
var _target_pitch: float = 0.0

# Auto-apuntado: criatura elegida y tiempo que queda siguiéndola.
var _aim_target: Node3D
var _aim_timer: float = 0.0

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

# Combate y efectos de cámara.
var _attack_timer: float = 0.0
var _attack_anim_timer: float = 0.0  # tiempo hasta que termina la animación de ataque
var _pending_hit_timer: float = -1.0  # cuenta atrás hasta aplicar el impacto
var _attack_query: PhysicsRayQueryParameters3D
var _attack_punch: float = 0.0
var _shake_strength: float = 0.0
# Sonido: pasos, aterrizaje y silbido del tajo.
var _step_distance: float = 0.0
var _air_fall_speed: float = 0.0
var _swing_sound_pending := false
var _spawn_transform: Transform3D
## Valores del Inspector antes de sumar competencias.
var _base_stats: Dictionary = {}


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
	# Solo la capa Mundo: así no se "sube" encima de enemigos.
	_step_ray_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.DOWN, 1, [get_rid()])

	_attack_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.FORWARD, attack_mask, [get_rid()])

	_interact_ray.target_position = Vector3(0.0, 0.0, -interact_distance)
	_interact_ray.add_exception(self)

	_yaw = rotation.y
	_target_yaw = _yaw
	_target_pitch = _head.rotation.x
	_camera.fov = base_fov
	_head.position.y = stand_eye_height
	_spawn_transform = global_transform

	health.damaged.connect(_on_damaged)
	health.died.connect(_on_died)
	# Cualquier cambio de vida (daño, poción, pedestal, robo de vida) llega a la barra.
	health.health_changed.connect(func(c: float, m: float) -> void: EventBus.player_health_changed.emit(c, m))
	EventBus.player_health_changed.emit.call_deferred(health.current_health, health.max_health)
	# Equipo: el inventario (Autoload) nos pasa sus estadísticas ahora y cada vez que cambian.
	var inventory := get_node_or_null(^"/root/InventoryManager")
	if inventory:
		apply_equipment_stats(inventory.get_total_stats())

	# Ajustes (sensibilidad, inversión) y controles táctiles en Android.
	_apply_settings()
	Ajustes.changed.connect(_apply_settings)
	Ajustes.apply_to_level.call_deferred(get_tree().root)
	if Ajustes.is_touch():
		crouch_toggle = true
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		var touch := TouchControls.new()
		touch.player = self
		add_child(touch)
	else:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _apply_settings() -> void:
	mouse_sensitivity = float(Ajustes.get_value("sensibilidad_raton"))
	invert_y = bool(Ajustes.get_value("invertir_y"))


## ¿Puede el jugador mover la cámara, atacar, etc.? (Ratón capturado o modo táctil.)
func controls_active() -> bool:
	return not is_dead and (Ajustes.is_touch() or Input.mouse_mode == Input.MOUSE_MODE_CAPTURED)


## Giro de cámara desde la pantalla táctil (píxeles arrastrados).
func add_touch_look(relative: Vector2) -> void:
	if not controls_active():
		return
	var sens := deg_to_rad(float(Ajustes.get_value("sensibilidad_tactil")))
	_add_look(relative, sens)


func _add_look(relative: Vector2, sens: float) -> void:
	var y_sign := 1.0 if invert_y else -1.0
	_target_yaw -= relative.x * sens
	_target_pitch += relative.y * sens * y_sign
	var limit := deg_to_rad(pitch_limit_degrees)
	_target_pitch = clampf(_target_pitch, -limit, limit)


# ---------------------------------------------------------------------------
# Entrada
# ---------------------------------------------------------------------------

func _unhandled_input(event: InputEvent) -> void:
	# En táctil el ratón "emulado" por los dedos no gira la cámara ni ataca:
	# de eso se encargan los controles táctiles.
	var touch := Ajustes.is_touch()
	if touch and (event is InputEventMouse or event is InputEventScreenTouch or event is InputEventScreenDrag):
		return
	# Escape: liberar / capturar el ratón.
	if not touch and event.is_action_pressed("toggle_mouse"):
		_set_mouse_captured(Input.mouse_mode != Input.MOUSE_MODE_CAPTURED)
		return

	# Beber una poción (también con el ratón libre).
	if event.is_action_pressed("use_potion"):
		if not is_dead:
			InventoryManager.use_first_potion()
		return

	# Con el ratón libre, un clic en la ventana lo vuelve a capturar.
	if not touch and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		if event is InputEventMouseButton and event.pressed:
			_set_mouse_captured(true)
		return

	if is_dead:
		return

	if event is InputEventMouseMotion:
		_add_look((event as InputEventMouseMotion).relative, deg_to_rad(mouse_sensitivity))

	elif event.is_action_pressed("attack"):
		_try_attack()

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
	_update_auto_aim(delta)
	_update_camera_rotation(delta)
	_update_head_height(delta)
	_update_head_bob(delta)
	_update_fov(delta)
	if _arms:
		_arms.set_motion(get_horizontal_speed(), is_on_floor())


## Interpola la rotación real hacia la que pide el ratón (independiente de los FPS).
func _update_camera_rotation(delta: float) -> void:
	var t := 1.0 if mouse_smoothing <= 0.0 else 1.0 - exp(-mouse_smoothing * delta)
	_yaw = lerpf(_yaw, _target_yaw, t)
	# Mantiene ambos valores cerca de 0 sin cambiar su diferencia (evita perder precisión).
	if absf(_yaw) > TAU:
		var wrap := floorf(_yaw / TAU) * TAU
		_yaw -= wrap
		_target_yaw -= wrap
	rotation.y = _yaw
	_head.rotation.x = lerpf(_head.rotation.x, _target_pitch, t)


## Coloca la cabeza según la altura de la cápsula y suaviza los saltos de escalón.
func _update_head_height(delta: float) -> void:
	var crouch_ratio := inverse_lerp(crouch_height, stand_height, _current_height)
	var eye_height := lerpf(crouch_eye_height, stand_eye_height, clampf(crouch_ratio, 0.0, 1.0))
	_step_offset = lerpf(_step_offset, 0.0, 1.0 - exp(-14.0 * delta))
	# Al morir la cámara cae al suelo y se inclina.
	var dead_t := 1.0 - exp(-4.0 * delta)
	if is_dead:
		eye_height = 0.3
		_head.rotation.z = lerpf(_head.rotation.z, 0.6, dead_t)
	elif _head.rotation.z != 0.0:
		_head.rotation.z = 0.0
	_head.position.y = lerpf(_head.position.y, eye_height + _step_offset, dead_t) if is_dead else eye_height + _step_offset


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

	# Empuje hacia delante al golpear y sacudida al recibir daño (se suman tras el bob).
	_attack_punch = lerpf(_attack_punch, 0.0, 1.0 - exp(-12.0 * delta))
	_shake_strength = lerpf(_shake_strength, 0.0, 1.0 - exp(-8.0 * delta))
	_camera.position.z -= _attack_punch
	if _shake_strength > 0.002:
		_camera.position += Vector3(randf_range(-1.0, 1.0), randf_range(-1.0, 1.0), 0.0) * _shake_strength


func _update_fov(delta: float) -> void:
	var target_fov := base_fov
	if is_sprinting and get_horizontal_speed() > walk_speed:
		target_fov += sprint_fov_kick
	_camera.fov = lerpf(_camera.fov, target_fov, 1.0 - exp(-8.0 * delta))


# ---------------------------------------------------------------------------
# Física
# ---------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	_attack_timer = maxf(_attack_timer - delta, 0.0)
	_update_attack(delta)
	if is_dead:
		# Muerto: solo gravedad y frenado, sin control.
		_apply_gravity(delta)
		velocity.x = move_toward(velocity.x, 0.0, 10.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 10.0 * delta)
		move_and_slide()
		return

	_update_timers(delta)
	_update_crouch(delta)
	_update_block()
	_apply_gravity(delta)
	_handle_jump()
	_handle_movement(delta)
	_update_stamina(delta)
	if is_on_floor():
		_try_step_up(delta)
	var was_on_floor := is_on_floor()
	var vertical_speed := velocity.y
	move_and_slide()
	_update_footsteps(delta, was_on_floor, vertical_speed)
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
	# La animación de salto no interrumpe un ataque ni un bloqueo.
	if _arms and not is_attacking and not is_blocking:
		_arms.play_action(&"jump")


func _handle_movement(delta: float) -> void:
	var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_backward")
	# El cuerpo solo gira en Y, así que su base mantiene la dirección horizontal.
	var wish_dir := transform.basis * Vector3(input_dir.x, 0.0, input_dir.y)
	var has_input := input_dir != Vector2.ZERO

	# El estado de sprint solo cambia en el suelo (en el aire se conserva el impulso).
	if is_on_floor():
		is_sprinting = (Input.is_action_pressed("sprint") and has_input and input_dir.y < 0.0
				and not is_crouching and not is_exhausted and stamina > 0.0 and not is_blocking)

	var target_speed := walk_speed
	if is_crouching:
		target_speed = crouch_speed
	elif is_sprinting:
		target_speed = sprint_speed
	if is_blocking:
		target_speed *= block_move_multiplier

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
# Combate
# ---------------------------------------------------------------------------

## Inicia un ataque. El daño se aplica en el momento del impacto de la animación.
func _try_attack() -> void:
	var cost := attack_stamina_cost * stamina_cost_mult
	if _attack_timer > 0.0 or stamina < cost or is_blocking:
		return
	_spend_stamina(cost)
	is_attacking = true
	_engage_auto_aim()

	var duration := 0.0
	var hit_delay := attack_hit_delay / attack_speed
	if _arms:
		duration = _arms.play_attack(attack_speed)
		var event_delay := _arms.get_event_delay(&"attack")
		if event_delay >= 0.0:
			hit_delay = event_delay
	_attack_anim_timer = duration
	_attack_timer = maxf(attack_cooldown / attack_speed, duration * attack_chain_ratio)
	_pending_hit_timer = hit_delay
	_swing_sound_pending = true


func _update_attack(delta: float) -> void:
	if _attack_anim_timer > 0.0:
		_attack_anim_timer -= delta
		if _attack_anim_timer <= 0.0:
			is_attacking = false
	elif is_attacking and _pending_hit_timer < 0.0:
		is_attacking = false
	if _pending_hit_timer >= 0.0:
		_pending_hit_timer -= delta
		# El silbido suena justo antes del impacto, cuando la hoja barre.
		if _swing_sound_pending and _pending_hit_timer <= SWING_SOUND_LEAD:
			_swing_sound_pending = false
			Sfx.play(&"sword_swing", 0.0, 1.0 / clampf(attack_speed, 0.7, 1.4))
		if _pending_hit_timer < 0.0:
			_resolve_attack_hit()


## Golpe cuerpo a cuerpo: rayo desde la cámara hacia donde apunta la mira.
func _resolve_attack_hit() -> void:
	if is_dead:
		return
	_attack_punch = 0.06
	var origin := _camera.global_position
	_attack_query.from = origin
	_attack_query.to = origin - _camera.global_basis.z * attack_range
	var hit := get_world_3d().direct_space_state.intersect_ray(_attack_query)
	# Auto-apuntado: si la mira no acaba justo encima pero el objetivo está a tiro
	# y casi delante, el golpe le alcanza igualmente.
	if (hit.is_empty() or not (hit.collider as Node).has_method("take_damage")) and _aim_target_valid():
		var center := _aim_point(_aim_target)
		var to_target := center - origin
		if (to_target.length() <= attack_range + 0.6
				and rad_to_deg((-_camera.global_basis.z).angle_to(to_target)) <= 40.0):
			hit = {"collider": _aim_target, "position": center - to_target.normalized() * 0.3,
					"normal": -to_target.normalized()}
	if hit.is_empty():
		return
	var target := hit.collider as Node
	var point: Vector3 = hit.position
	var normal: Vector3 = hit.normal
	if target and target.has_method("take_damage"):
		var damage := attack_damage
		var critical := crit_chance > 0.0 and randf() < crit_chance
		if critical:
			damage *= crit_multiplier
		var killed: bool = target.take_damage(damage, self)
		EventBus.hit_confirmed.emit(damage, killed)
		# La sangre sale hacia el jugador (contra la dirección del tajo).
		var out := (origin - point).normalized()
		Vfx.spawn(&"crit" if critical else &"hit", point, out)
		Sfx.play_at(&"sword_crit" if critical else &"sword_hit_flesh", point)
		Sfx.play_at(&"flesh", point)
		if critical:
			EventBus.notification_requested.emit("¡Crítico!", 0.6)
			_shake_strength = maxf(_shake_strength, 0.05)
		_apply_hit_effects(target, damage, killed, point)
	else:
		# Golpe contra el escenario (muro, árbol, roca): chispas y polvo.
		Vfx.spawn(&"hit_world", point, normal)
		Sfx.play_at(&"sword_hit_world", point)


## Punto de entrada común para recibir daño (lo usan jefes, trampas, etc.).
## Devuelve true si el golpe ha matado al jugador.
func take_damage(amount: float, source: Node = null) -> bool:
	if is_dead:
		return false
	if is_blocking and _is_in_front(source) and _roll_parry():
		_parry(amount, source)
		return false
	# Armadura: reduce todo el daño recibido.
	amount *= 1.0 - damage_reduction
	if active_effects.has("thorns") and source and source != self and source.has_method("take_damage"):
		source.take_damage(amount * THORNS_RATIO, self)
	var block_cost := block_stamina_cost * (FORTITUDE_BLOCK_MULT if active_effects.has("fortitude") else 1.0)
	var blocked := false
	if is_blocking and _is_in_front(source):
		var shield_point := _shield_point()
		var towards := _direction_to(source)
		if stamina >= block_cost:
			_spend_stamina(block_cost)
			amount *= 1.0 - block_damage_reduction
			blocked = true
			EventBus.notification_requested.emit("¡Bloqueado!", 0.8)
			Vfx.spawn(&"block", shield_point, towards)
			Sfx.play(&"block")
			Sfx.play(&"block_clang")
		else:
			# Sin estamina: la guardia se rompe y el golpe entra completo.
			_spend_stamina(stamina)
			_set_blocking(false)
			EventBus.notification_requested.emit("¡Guardia rota!", 1.2)
			Vfx.spawn(&"guard_break", shield_point, towards)
			Sfx.play(&"guard_break")
			Sfx.play(&"block_clang", 2.0, 0.8)
	if not blocked and amount > 0.0:
		Sfx.play(&"player_hurt")
		if randf() < 0.6:
			Sfx.play(&"player_voice")
	health.take_damage(amount, source)
	return is_dead


# ---------------------------------------------------------------------------
# Equipo y efectos de encantamientos
# ---------------------------------------------------------------------------

## Robo de vida: fracción del daño causado que se recupera.
const LIFESTEAL_RATIO := 0.12
## Sangrado: golpes extra (fracción del daño) y cada cuánto.
const BLEED_TICKS := 3
const BLEED_RATIO := 0.08
const BLEED_INTERVAL := 1.0
## Escarcha: segundos que ralentiza al enemigo.
const CHILL_DURATION := 2.5
## Espinas: fracción del daño recibido que se devuelve al atacante.
const THORNS_RATIO := 0.15
## Entereza: bloquear cuesta menos estamina.
const FORTITUDE_BLOCK_MULT := 0.7


## Lo llama el InventoryManager cuando cambia el equipo.
func apply_equipment_stats(stats: Dictionary) -> void:
	if stats.is_empty():
		return
	attack_damage = float(stats.get("total_damage", attack_damage))
	attack_speed = maxf(float(stats.get("total_attack_speed", 1.0)), 0.1)
	crit_chance = float(stats.get("total_crit_chance", 0.0))
	stamina_cost_mult = maxf(float(stats.get("stamina_cost_mult", 1.0)), 0.1)
	damage_reduction = clampf(float(stats.get("damage_reduction", 0.0)), 0.0, 0.9)
	active_effects = stats.get("active_effects", PackedStringArray())
	_apply_progression_stats(stats)


## Competencias del pedestal: vida y estamina máximas, parada y velocidad al moverse.
## Los valores del Inspector se guardan la primera vez como base.
func _apply_progression_stats(stats: Dictionary) -> void:
	if _base_stats.is_empty():
		_base_stats = {"stamina": max_stamina, "parry": parry_chance, "parry_timed": parry_timed_chance,
				"walk": walk_speed, "sprint": sprint_speed, "health": -1.0}
	var hp := get_node_or_null(^"Health") as HealthComponent
	if hp and float(_base_stats.health) < 0.0:
		_base_stats.health = hp.max_health
	var bonus_parry := float(stats.get("bonus_parry", 0.0))
	parry_chance = minf(float(_base_stats.parry) + bonus_parry, 0.9)
	parry_timed_chance = minf(float(_base_stats.parry_timed) + bonus_parry, 0.95)
	var move := float(stats.get("move_speed_mult", 1.0))
	walk_speed = float(_base_stats.walk) * move
	sprint_speed = float(_base_stats.sprint) * move
	var new_stamina := float(_base_stats.stamina) + float(stats.get("bonus_max_stamina", 0.0))
	if new_stamina > max_stamina:
		stamina += new_stamina - max_stamina
	max_stamina = new_stamina
	stamina = minf(stamina, max_stamina)
	if hp and float(_base_stats.health) > 0.0:
		var new_max := float(_base_stats.health) + float(stats.get("bonus_max_health", 0.0))
		if not is_equal_approx(new_max, hp.max_health):
			# Al subir la vida máxima, la vida actual sube lo mismo (sin revivir).
			var diff := new_max - hp.max_health
			hp.max_health = new_max
			if not hp.is_dead():
				hp.current_health = clampf(hp.current_health + maxf(diff, 0.0), 0.0, new_max)
			hp.health_changed.emit(hp.current_health, hp.max_health)


func _apply_hit_effects(target: Node, damage: float, killed: bool, point: Vector3) -> void:
	if active_effects.has("lifesteal"):
		health.heal(damage * LIFESTEAL_RATIO)
		Vfx.lifesteal_orb(point, self)
		Sfx.play(&"lifesteal")
	if killed:
		return
	if active_effects.has("frost_chill") and target.has_method("apply_chill"):
		target.apply_chill(CHILL_DURATION)
		Vfx.spawn(&"frost", point, Vector3.ZERO)
		Sfx.play_at(&"frost", point)
	if active_effects.has("bleed"):
		_bleed(target, damage * BLEED_RATIO)


## Sangrado: unos golpes pequeños tras el impacto (sin bloquear el juego).
func _bleed(target: Node, tick_damage: float) -> void:
	for i in BLEED_TICKS:
		await get_tree().create_timer(BLEED_INTERVAL, false).timeout
		if not is_instance_valid(target) or not target.has_method("take_damage"):
			return
		var target_3d := target as Node3D
		if target_3d:
			var p := target_3d.global_position + Vector3.UP * randf_range(1.2, 2.0)
			Vfx.spawn(&"bleed", p, Vector3.DOWN)
			Sfx.play_at(&"bleed", p)
		if target.take_damage(tick_damage, self):
			return


# ---------------------------------------------------------------------------
# Sonido y efectos
# ---------------------------------------------------------------------------

## Segundos antes del impacto en que suena el silbido de la espada.
const SWING_SOUND_LEAD := 0.14
## Metros entre pasos al andar / correr / agachado.
const STRIDE_WALK := 1.7
const STRIDE_SPRINT := 2.3
const STRIDE_CROUCH := 1.2
## Velocidad de caída a partir de la que el aterrizaje suena fuerte.
const HARD_LANDING_SPEED := 5.0


## Pasos según la distancia recorrida y el suelo que se pisa; golpe al aterrizar.
func _update_footsteps(delta: float, was_on_floor: bool, vertical_speed: float) -> void:
	if not is_on_floor():
		_air_fall_speed = maxf(_air_fall_speed, -vertical_speed)
		return
	if not was_on_floor:
		# Aterrizaje: dos pasos juntos, más fuertes si la caída fue larga.
		var hard := _air_fall_speed >= HARD_LANDING_SPEED
		var bank := _surface_bank()
		Sfx.play(bank, 6.0 if hard else 2.0, 0.85)
		if hard:
			Sfx.play(bank, 4.0, 0.75)
		_air_fall_speed = 0.0
		_step_distance = 0.0
		return
	var speed := get_horizontal_speed()
	if speed < 0.5:
		_step_distance = STRIDE_WALK * 0.6  # el primer paso llega pronto al arrancar
		return
	_step_distance += speed * delta
	var stride := STRIDE_CROUCH if is_crouching else (STRIDE_SPRINT if is_sprinting else STRIDE_WALK)
	if _step_distance >= stride:
		_step_distance = 0.0
		var volume := -6.0 if is_crouching else (3.0 if is_sprinting else 0.0)
		var bank := _surface_bank()
		Sfx.play(bank, volume)
		if bank == &"step_wood" and randf() < 0.12:
			Sfx.play(&"wood_creak")


## Banco de pasos según lo que hay bajo los pies: el suelo puede llevar el meta
## "surface" (grass, gravel, stone, wood); el terreno dentro de la aldea es tierra.
func _surface_bank() -> StringName:
	var surface := "stone"
	for i in get_slide_collision_count():
		var c := get_slide_collision(i)
		if c.get_normal().y < 0.6:
			continue
		var body := c.get_collider() as Node
		while body and not body.has_meta("surface") and body.get_parent() is CollisionObject3D:
			body = body.get_parent()
		if body and body.has_meta("surface"):
			surface = String(body.get_meta("surface"))
		break
	if surface == "grass" and _in_settlement():
		# Dentro de una casa (hay tejado encima) el suelo es de tablas; en la calle, tierra.
		surface = "wood" if _under_roof() else "gravel"
	return StringName("step_" + surface)


func _under_roof() -> bool:
	var from := global_position + Vector3.UP * 1.0
	var query := PhysicsRayQueryParameters3D.create(from, from + Vector3.UP * 8.0)
	query.exclude = [get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty():
		return false
	var body := hit.collider as Node
	return body != null and String(body.get_meta("surface", "")) == "wood"


func _in_settlement() -> bool:
	for node in get_tree().get_nodes_in_group(MapMarker.GROUP):
		var marker := node as MapMarker
		if marker and marker.kind == MapMarker.Kind.ASENTAMIENTO:
			var d := Vector2(global_position.x, global_position.z).distance_to(marker.get_map_position())
			if d <= marker.radius * 0.75:
				return true
	return false


## Sacudida de cámara pedida desde fuera (golpes fuertes cercanos).
func add_shake(amount: float) -> void:
	_shake_strength = clampf(maxf(_shake_strength, amount), 0.0, 0.2)


## Punto del escudo en el mundo (delante y a la izquierda de la cámara).
func _shield_point() -> Vector3:
	var b := _camera.global_basis
	return _camera.global_position - b.z * 0.55 - b.x * 0.12 - b.y * 0.12


func _direction_to(source: Node) -> Vector3:
	var s := source as Node3D
	if s == null:
		return -_camera.global_basis.z
	var d := s.global_position + Vector3.UP * 1.2 - _camera.global_position
	return d.normalized() if d.length_squared() > 0.0001 else -_camera.global_basis.z


## ¿El atacante está dentro del arco frontal que cubre el escudo?
func _is_in_front(source: Node) -> bool:
	var source_3d := source as Node3D
	if source_3d == null:
		return true
	var to_source := source_3d.global_position - global_position
	to_source.y = 0.0
	if to_source.length_squared() < 0.0001:
		return true
	var forward := -global_basis.z
	forward.y = 0.0
	return forward.angle_to(to_source) <= deg_to_rad(block_angle)


## Mantener el botón de bloqueo levanta el escudo (no durante un ataque ni sin estamina).
func _update_block() -> void:
	var wants := (Input.is_action_pressed("block") and not is_attacking and not is_exhausted
			and controls_active())
	if wants != is_blocking:
		_set_blocking(wants)
		if wants:
			_engage_auto_aim()
	# Con el escudo alzado se sigue encarando al objetivo.
	if is_blocking and _aim_target_valid():
		_aim_timer = maxf(_aim_timer, 0.15)


# ---------------------------------------------------------------------------
# Auto-apuntado
# ---------------------------------------------------------------------------

func _engage_auto_aim() -> void:
	if not Ajustes.auto_aim_enabled():
		return
	if not _aim_target_valid() or _aim_timer <= 0.0:
		_aim_target = _find_aim_target()
	if _aim_target:
		_aim_timer = auto_aim_hold


## La criatura viva más conveniente: cerca, delante y sin muros en medio.
func _find_aim_target() -> Node3D:
	var forward := -global_basis.z
	forward.y = 0.0
	forward = forward.normalized()
	var space := get_world_3d().direct_space_state
	var best: Node3D = null
	var best_score := INF
	for node in get_tree().get_nodes_in_group("enemy"):
		var enemy := node as Node3D
		if not _enemy_alive(enemy):
			continue
		var to_enemy := enemy.global_position - global_position
		var dist := to_enemy.length()
		if dist > auto_aim_range:
			continue
		var flat := Vector3(to_enemy.x, 0.0, to_enemy.z)
		var angle := 0.0 if flat.length() < 0.01 else rad_to_deg(forward.angle_to(flat.normalized()))
		if angle > auto_aim_angle:
			continue
		# Línea de visión (solo el mundo: ignora a las criaturas).
		var los := PhysicsRayQueryParameters3D.create(_camera.global_position, _aim_point(enemy), 1, [get_rid()])
		if not space.intersect_ray(los).is_empty():
			continue
		var score := dist + angle * 0.05
		if score < best_score:
			best_score = score
			best = enemy
	return best


func _enemy_alive(enemy: Node3D) -> bool:
	if enemy == null or not is_instance_valid(enemy) or not enemy.is_visible_in_tree():
		return false
	var st: Variant = enemy.get(&"state")
	if st != null and int(st) == 5:  # State.DEAD en todas las criaturas
		return false
	var h: Variant = enemy.get(&"health")
	if h is HealthComponent and (h as HealthComponent).is_dead():
		return false
	return true


func _aim_target_valid() -> bool:
	return _aim_target != null and _enemy_alive(_aim_target)


## Centro del cuerpo de la criatura (su forma de colisión), no sus pies.
func _aim_point(enemy: Node3D) -> Vector3:
	for child in enemy.get_children():
		if child is CollisionShape3D:
			return (child as CollisionShape3D).global_position
	return enemy.global_position + Vector3.UP * 0.9


func _update_auto_aim(delta: float) -> void:
	if _aim_timer <= 0.0:
		return
	_aim_timer -= delta
	if not _aim_target_valid() or is_dead:
		_aim_target = null
		_aim_timer = 0.0
		return
	var to_target := _aim_point(_aim_target) - _camera.global_position
	var flat := Vector2(to_target.x, to_target.z)
	if flat.length() < 0.3:
		return
	var step := deg_to_rad(auto_aim_turn_speed) * delta
	var want_yaw := atan2(-to_target.x, -to_target.z)
	_target_yaw += clampf(angle_difference(_target_yaw, want_yaw), -step, step)
	var limit := deg_to_rad(pitch_limit_degrees)
	var want_pitch := clampf(atan2(to_target.y, flat.length()), -limit, limit)
	_target_pitch = move_toward(_target_pitch, want_pitch, step)


## ¿Este bloqueo es una parada? Más probable si el escudo se acaba de levantar.
func _roll_parry() -> bool:
	var since := (Time.get_ticks_msec() - _block_started_ms) / 1000.0
	var chance := parry_timed_chance if since <= parry_window else parry_chance
	return randf() < chance


## Parada: el golpe no entra y se devuelve al atacante.
func _parry(amount: float, source: Node) -> void:
	var shield_point := _shield_point()
	var towards := _direction_to(source)
	Vfx.spawn(&"parry", shield_point, towards)
	Sfx.play(&"block_clang", 0.0, 1.25)
	Sfx.play(&"sword_crit")
	var reflected := amount * parry_reflect_ratio
	var killed := false
	if reflected > 0.0 and source and source != self and is_instance_valid(source) and source.has_method("take_damage"):
		var target := source as Node3D
		if target:
			Vfx.spawn(&"hit", target.global_position + Vector3.UP * 1.0, -towards)
		killed = bool(source.take_damage(reflected, self))
		if not killed and source.has_method("on_parried"):
			source.call("on_parried")
		EventBus.hit_confirmed.emit(reflected, killed)
	EventBus.notification_requested.emit("¡Parada! Daño devuelto: %d" % roundi(reflected), 1.0)
	Registro.note("Parada: %.1f de daño devuelto" % reflected)


func _set_blocking(value: bool) -> void:
	is_blocking = value
	if value:
		is_sprinting = false
		_block_started_ms = Time.get_ticks_msec()
	if _arms:
		if value:
			_arms.play_action(&"block")
		else:
			_arms.stop_action(&"block")


func _on_damaged(amount: float, _source: Node) -> void:
	_shake_strength = clampf(0.04 + amount * 0.003, 0.0, 0.15)
	EventBus.player_damaged.emit(amount)


func _on_died() -> void:
	Sfx.play(&"player_death")
	is_dead = true
	is_sprinting = false
	is_blocking = false
	is_attacking = false
	_pending_hit_timer = -1.0
	if _arms:
		_arms.hide()
	if _current_interactable:
		_current_interactable = null
		EventBus.interaction_prompt_changed.emit("")
	EventBus.player_died.emit()
	print("[Player] Has muerto. Reapareciendo en %.1f s" % respawn_delay)
	await get_tree().create_timer(respawn_delay).timeout
	respawn()


## Devuelve al jugador al punto de inicio con vida y estamina completas.
func respawn() -> void:
	global_transform = _spawn_transform
	velocity = Vector3.ZERO
	_yaw = rotation.y
	_target_yaw = _yaw
	_target_pitch = 0.0
	_head.rotation = Vector3.ZERO
	is_dead = false
	is_exhausted = false
	if _arms:
		_arms.show()
	is_crouching = false
	_crouch_toggled = false
	stamina = max_stamina
	health.reset()
	EventBus.player_respawned.emit()


# ---------------------------------------------------------------------------
# Utilidades públicas
# ---------------------------------------------------------------------------

## Velocidad en el plano horizontal (m/s), útil para HUD y animaciones.
func get_horizontal_speed() -> float:
	return Vector2(velocity.x, velocity.z).length()
