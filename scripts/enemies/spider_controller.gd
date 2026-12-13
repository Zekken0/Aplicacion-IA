class_name SpiderEnemy
extends CharacterBody3D
## Enemigo estándar: araña cazadora.
##
## Estructura de la escena:
## [codeblock]
## Spider (CharacterBody3D)   <- este script; su -Z es "delante"
## ├─ CollisionShape3D
## ├─ Health (HealthComponent)
## └─ Model (Node3D)          <- huntsman_spider.fbx (sin esqueleto)
## [/codeblock]
##
## El modelo no tiene rig: las patas se animan con el shader spider_legs.gdshader
## (paso alterno, patas delanteras arriba al atacar y encogidas al morir) y el cuerpo
## con pequeños balanceos desde aquí.
##
## Estados: IDLE (merodea cerca de casa) -> CHASE -> ATTACK -> CHASE ... -> RETURN,
## STAGGER (al recibir un golpe) y DEAD (reaparece al rato si el jugador está lejos).

enum State { IDLE, CHASE, ATTACK, RETURN, STAGGER, DEAD }

const LEG_SHADER := preload("res://assets/shaders/spider_legs.gdshader")

@export var display_name: String = "Araña cazadora"

@export_group("Combate")
@export var attack_damage: float = 12.0
## Distancia a la que empieza a atacar.
@export var attack_range: float = 2.0
## Distancia máxima a la que el mordisco alcanza al jugador.
@export var bite_reach: float = 2.6
@export var attack_windup: float = 0.45
@export var attack_recovery: float = 0.55
@export var attack_cooldown: float = 1.4
@export var lunge_speed: float = 7.5

@export_group("Movimiento")
@export var chase_speed: float = 4.2
@export var wander_speed: float = 1.3
@export var turn_speed: float = 8.0
@export var wander_radius: float = 6.0
## Ve al jugador a esta distancia (si no hay nada en medio).
@export var detect_radius: float = 14.0
## Lo nota aunque no lo vea si está así de cerca.
@export var sense_radius: float = 4.0
## Deja de perseguir si el jugador se aleja tanto.
@export var lose_radius: float = 24.0
## No se aleja más de esto de su sitio.
@export var leash_radius: float = 30.0

@export_group("Muerte")
@export var respawn_time: float = 30.0
## Solo reaparece si el jugador está al menos a esta distancia.
@export var respawn_min_player_distance: float = 30.0

var state: State = State.IDLE

@onready var health: HealthComponent = $Health
@onready var _model: Node3D = $Model
@onready var _collision: CollisionShape3D = $CollisionShape3D

var _player: Node3D
var _home: Vector3
var _home_yaw: float = 0.0
var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _state_time: float = 0.0
var _cooldown: float = 0.0
var _wander_target: Vector3
var _wander_wait: float = 0.0
var _attack_hit_done: bool = false
var _knockback: Vector3 = Vector3.ZERO
var _chill_timer: float = 0.0
const CHILL_SPEED_MULT := 0.6

# Animación procedural.
var _leg_material: ShaderMaterial
var _gait_phase: float = 0.0
var _gait_amount: float = 0.0
var _rear: float = 0.0
var _curl: float = 0.0
var _flash: float = 0.0
var _model_base_y: float = 0.0
var _step_distance: float = 0.0

# Visión.
var _sight_query: PhysicsRayQueryParameters3D
var _sight_timer: float = 0.0
var _sees_player: bool = false

# Barra de vida flotante.
var _bar_layer: CanvasLayer
var _bar: Control
var _bar_fill: ColorRect
var _bar_timer: float = 0.0
const BAR_VISIBLE_TIME := 5.0
const BAR_MAX_DISTANCE := 28.0


func _ready() -> void:
	add_to_group("enemy")
	_home = global_position
	_home_yaw = rotation.y
	_model_base_y = _model.position.y
	_setup_materials()
	_build_health_bar()
	_sight_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.FORWARD, 1, [get_rid()])
	health.damaged.connect(_on_damaged)
	health.died.connect(_on_died)
	health.health_changed.connect(_on_health_changed)
	EventBus.player_died.connect(_on_player_died)
	_snap_to_ground.call_deferred()
	_enter_state(State.IDLE)


## Cambia los materiales del modelo por el shader de patas y unos ojos que brillan.
func _setup_materials() -> void:
	var body := _model.find_child("HuntsmanSpider", true, false) as MeshInstance3D
	if body:
		_leg_material = ShaderMaterial.new()
		_leg_material.shader = LEG_SHADER
		var original := body.mesh.surface_get_material(0) as BaseMaterial3D
		if original and original.albedo_texture:
			_leg_material.set_shader_parameter("albedo_tex", original.albedo_texture)
		body.material_override = _leg_material
	var eyes := _model.find_child("Eyes", true, false) as MeshInstance3D
	if eyes:
		var m := StandardMaterial3D.new()
		m.albedo_color = Color(0.1, 0.0, 0.0)
		m.emission_enabled = true
		m.emission = Color(0.9, 0.08, 0.04)
		m.emission_energy_multiplier = 1.6
		eyes.material_override = m
	for mi in _model.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON


## Al empezar, se apoya en el terreno (por si se colocó un poco alta o baja).
func _snap_to_ground() -> void:
	var space := get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(global_position + Vector3.UP * 30.0, global_position + Vector3.DOWN * 30.0, 1)
	var hit := space.intersect_ray(q)
	if not hit.is_empty():
		global_position = hit.position + Vector3.UP * 0.05
		_home = global_position


# ---------------------------------------------------------------------------
# Bucle principal
# ---------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	if _player == null or not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player") as Node3D
	_state_time += delta
	_cooldown = maxf(_cooldown - delta, 0.0)
	_chill_timer = maxf(_chill_timer - delta, 0.0)
	_update_sight(delta)

	var desired := Vector3.ZERO  # velocidad horizontal deseada
	match state:
		State.IDLE:
			desired = _process_idle(delta)
		State.CHASE:
			desired = _process_chase()
		State.ATTACK:
			desired = _process_attack()
		State.RETURN:
			desired = _process_return()
		State.STAGGER:
			if _state_time > 0.3:
				_enter_state(State.CHASE)
		State.DEAD:
			_process_dead(delta)

	if _chill_timer > 0.0:
		desired *= CHILL_SPEED_MULT
	var horizontal := Vector3(velocity.x, 0.0, velocity.z)
	var accel := 18.0 if desired.length_squared() > 0.01 else 12.0
	horizontal = horizontal.move_toward(desired, accel * delta)
	horizontal += _knockback
	_knockback = _knockback.move_toward(Vector3.ZERO, 20.0 * delta)
	velocity.x = horizontal.x
	velocity.z = horizontal.z
	if is_on_floor():
		velocity.y = -0.5
	else:
		velocity.y -= _gravity * delta
	if state != State.DEAD:
		move_and_slide()
	_animate(delta)


func _process_idle(delta: float) -> Vector3:
	if _wants_to_hunt():
		_alert()
		return Vector3.ZERO
	# Merodea: anda hasta un punto cercano a casa, espera y elige otro.
	var to_target := _wander_target - global_position
	to_target.y = 0.0
	if to_target.length() < 0.6:
		_wander_wait -= delta
		if _wander_wait <= 0.0:
			_pick_wander_target()
		return Vector3.ZERO
	_face(to_target, delta)
	return to_target.normalized() * wander_speed


func _process_chase() -> Vector3:
	if not _player_alive():
		_enter_state(State.RETURN)
		return Vector3.ZERO
	var to_player := _player.global_position - global_position
	to_player.y = 0.0
	var dist := to_player.length()
	if dist > lose_radius or global_position.distance_to(_home) > leash_radius:
		_enter_state(State.RETURN)
		return Vector3.ZERO
	_face(to_player, get_physics_process_delta_time())
	if dist <= attack_range and _cooldown <= 0.0 and _facing(to_player) > 0.7:
		_enter_state(State.ATTACK)
		return Vector3.ZERO
	if dist <= attack_range * 0.8:
		return Vector3.ZERO  # ya está encima: espera al siguiente ataque
	return to_player.normalized() * chase_speed


func _process_attack() -> Vector3:
	var delta := get_physics_process_delta_time()
	var t := _state_time
	if t < attack_windup:
		# Preparación: se encara, retrocede un poco y levanta las patas delanteras.
		if _player_alive():
			var to_player := _player.global_position - global_position
			to_player.y = 0.0
			_face(to_player, delta)
		return _forward() * -0.6
	if t < attack_windup + 0.2:
		# Embestida.
		if not _attack_hit_done and t >= attack_windup + 0.1:
			_attack_hit_done = true
			_try_bite()
		return _forward() * lunge_speed
	if t < attack_windup + 0.2 + attack_recovery:
		return Vector3.ZERO
	_cooldown = attack_cooldown * randf_range(0.8, 1.3)
	_enter_state(State.CHASE)
	return Vector3.ZERO


func _process_return() -> Vector3:
	if _wants_to_hunt() and global_position.distance_to(_home) < leash_radius * 0.6:
		_alert()
		return Vector3.ZERO
	var to_home := _home - global_position
	to_home.y = 0.0
	if to_home.length() < 1.0:
		health.reset()
		_enter_state(State.IDLE)
		return Vector3.ZERO
	_face(to_home, get_physics_process_delta_time())
	return to_home.normalized() * chase_speed * 0.8


func _process_dead(delta: float) -> void:
	# Encoge las patas, espera y se hunde; luego desaparece hasta reaparecer.
	if _state_time > 4.0:
		_model.position.y -= delta * 0.25
	if _state_time > 7.0 and _model.visible:
		_model.visible = false
	if _state_time > respawn_time:
		var far := not _player_alive() or _player.global_position.distance_to(_home) > respawn_min_player_distance
		if far:
			_respawn()


# ---------------------------------------------------------------------------
# Estados
# ---------------------------------------------------------------------------

func _enter_state(new_state: State) -> void:
	state = new_state
	_state_time = 0.0
	match new_state:
		State.IDLE:
			_pick_wander_target()
		State.ATTACK:
			_attack_hit_done = false
			Sfx.play_at(&"boss_swing", global_position + Vector3.UP * 0.6, -8.0, 1.5)


func _alert() -> void:
	Sfx.play_at(&"boss_enrage", global_position + Vector3.UP * 0.6, -14.0, 1.9)
	_rear = 0.5
	_enter_state(State.CHASE)


func _pick_wander_target() -> void:
	var a := randf() * TAU
	var r := randf_range(1.5, wander_radius)
	_wander_target = _home + Vector3(cos(a) * r, 0.0, sin(a) * r)
	_wander_wait = randf_range(2.0, 5.0)


func _try_bite() -> void:
	if not _player_alive():
		return
	var to_player := _player.global_position - global_position
	to_player.y = 0.0
	if to_player.length() <= bite_reach and _facing(to_player) > 0.4:
		_player.call("take_damage", attack_damage, self)


func _respawn() -> void:
	global_position = _home
	rotation.y = _home_yaw
	velocity = Vector3.ZERO
	_model.position.y = _model_base_y
	_model.visible = true
	_curl = 0.0
	_collision.set_deferred("disabled", false)
	health.reset()
	_enter_state(State.IDLE)


# ---------------------------------------------------------------------------
# Daño (misma interfaz que el jefe: la usa el ataque del jugador)
# ---------------------------------------------------------------------------

func take_damage(amount: float, source: Node = null) -> bool:
	if state == State.DEAD:
		return false
	health.take_damage(amount, source)
	return health.is_dead()


## Escarcha del encantamiento del jugador.
func apply_chill(duration: float) -> void:
	_chill_timer = maxf(_chill_timer, duration)


func _on_damaged(_amount: float, source: Node) -> void:
	_flash = 1.0
	_bar_timer = BAR_VISIBLE_TIME
	Sfx.play_at(&"flesh", global_position + Vector3.UP * 0.5, -4.0, 1.3)
	var src := source as Node3D
	if src:
		var away := global_position - src.global_position
		away.y = 0.0
		_knockback = away.normalized() * 3.0
	# Un golpe la saca de merodear; durante la embestida no se interrumpe.
	if state in [State.IDLE, State.RETURN, State.CHASE] or (state == State.ATTACK and _state_time < attack_windup * 0.5):
		_enter_state(State.STAGGER)


func _on_died() -> void:
	_enter_state(State.DEAD)
	velocity = Vector3.ZERO
	_collision.set_deferred("disabled", true)
	_bar_timer = 0.0
	Sfx.play_at(&"bone", global_position + Vector3.UP * 0.4, -2.0, 1.3)
	Sfx.play_at(&"boss_death", global_position + Vector3.UP * 0.4, -12.0, 1.8)
	Registro.note("%s muerta" % display_name)


func _on_health_changed(_current: float, _maximum: float) -> void:
	if _bar_fill:
		_bar_fill.anchor_right = health.get_ratio()


func _on_player_died() -> void:
	if state in [State.CHASE, State.ATTACK, State.STAGGER]:
		_enter_state(State.RETURN)


# ---------------------------------------------------------------------------
# Percepción y orientación
# ---------------------------------------------------------------------------

func _player_alive() -> bool:
	return _player != null and is_instance_valid(_player) and not bool(_player.get("is_dead"))


func _wants_to_hunt() -> bool:
	if not _player_alive():
		return false
	var d := global_position.distance_to(_player.global_position)
	return d <= sense_radius or (d <= detect_radius and _sees_player)


func _update_sight(delta: float) -> void:
	_sight_timer -= delta
	if _sight_timer > 0.0 or not _player_alive():
		return
	_sight_timer = 0.25
	if global_position.distance_to(_player.global_position) > detect_radius:
		_sees_player = false
		return
	_sight_query.from = global_position + Vector3.UP * 0.6
	_sight_query.to = _player.global_position + Vector3.UP * 1.2
	_sees_player = get_world_3d().direct_space_state.intersect_ray(_sight_query).is_empty()


func _forward() -> Vector3:
	return -global_basis.z


func _facing(dir: Vector3) -> float:
	return _forward().dot(dir.normalized())


func _face(dir: Vector3, delta: float) -> void:
	if dir.length_squared() < 0.0001:
		return
	var target_yaw := atan2(-dir.x, -dir.z)
	rotation.y = lerp_angle(rotation.y, target_yaw, 1.0 - exp(-turn_speed * delta))


# ---------------------------------------------------------------------------
# Animación procedural y barra de vida
# ---------------------------------------------------------------------------

func _animate(delta: float) -> void:
	var speed := Vector2(velocity.x, velocity.z).length()
	if state == State.DEAD:
		speed = 0.0
	# Las patas dan un ciclo cada ~0.9 m; más rápido si va deprisa.
	_gait_phase = fmod(_gait_phase + speed * delta * 7.0, TAU)
	_gait_amount = lerpf(_gait_amount, clampf(speed / 2.0, 0.0, 1.0), 1.0 - exp(-10.0 * delta))
	var rear_target := 0.0
	if state == State.ATTACK:
		rear_target = 1.0 if _state_time < attack_windup else 0.2
	_rear = lerpf(_rear, rear_target, 1.0 - exp(-12.0 * delta))
	_curl = lerpf(_curl, 1.0 if state == State.DEAD else 0.0, 1.0 - exp(-6.0 * delta))
	_flash = maxf(_flash - delta * 5.0, 0.0)
	if _leg_material:
		_leg_material.set_shader_parameter("gait_phase", _gait_phase)
		_leg_material.set_shader_parameter("gait_amount", _gait_amount)
		_leg_material.set_shader_parameter("rear", _rear)
		_leg_material.set_shader_parameter("curl", _curl)
		_leg_material.set_shader_parameter("flash", _flash)
	if state != State.DEAD:
		# Cuerpo: rebote al andar y se inclina hacia atrás al preparar el mordisco.
		_model.position.y = _model_base_y + absf(sin(_gait_phase)) * 0.04 * _gait_amount
		_model.rotation.x = -_rear * 0.25
		_model.rotation.z = sin(_gait_phase) * 0.03 * _gait_amount
		_step_distance += speed * delta
		if _step_distance > 1.1:
			_step_distance = 0.0
			Sfx.play_at(&"step_grass", global_position, -10.0, 1.7)
	_update_bar(delta)


func _build_health_bar() -> void:
	_bar_layer = CanvasLayer.new()
	_bar_layer.layer = 0
	add_child(_bar_layer)
	_bar = Control.new()
	_bar.size = Vector2(110, 22)
	_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bar.visible = false
	_bar_layer.add_child(_bar)
	var name_label := Label.new()
	name_label.text = display_name
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.size = Vector2(110, 14)
	name_label.position = Vector2(0, -2)
	name_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS)
	name_label.add_theme_font_size_override("font_size", 12)
	name_label.add_theme_color_override("font_color", UIStyle.PARCHMENT)
	name_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	name_label.add_theme_constant_override("outline_size", 4)
	_bar.add_child(name_label)
	var back := ColorRect.new()
	back.color = Color(0.05, 0.03, 0.03, 0.85)
	back.position = Vector2(5, 15)
	back.size = Vector2(100, 6)
	_bar.add_child(back)
	_bar_fill = ColorRect.new()
	_bar_fill.color = Color(0.62, 0.08, 0.06)
	_bar_fill.set_anchors_preset(Control.PRESET_FULL_RECT)
	_bar_fill.offset_left = 1
	_bar_fill.offset_top = 1
	_bar_fill.offset_right = -1
	_bar_fill.offset_bottom = -1
	back.add_child(_bar_fill)


func _update_bar(delta: float) -> void:
	_bar_timer = maxf(_bar_timer - delta, 0.0)
	var bar_on := _bar_timer > 0.0 or state in [State.CHASE, State.ATTACK, State.STAGGER]
	bar_on = bar_on and state != State.DEAD
	var cam := get_viewport().get_camera_3d()
	if bar_on and cam:
		var head := global_position + Vector3.UP * 1.1
		bar_on = not cam.is_position_behind(head) and cam.global_position.distance_to(head) < BAR_MAX_DISTANCE
		if bar_on:
			_bar.position = cam.unproject_position(head) - Vector2(_bar.size.x * 0.5, _bar.size.y)
	_bar.visible = bar_on
