class_name MonsterEnemy
extends CharacterBody3D
## Enemigo humanoide con arma (Imp, Puglin...). Los modelos no traen animaciones:
## se mueven con HumanoidRigAnimator + MonsterMoves (reposo, paso, ataque, golpe
## recibido y muerte, todo hecho por código y mezclado suavemente).
##
## Estructura de la escena:
## [codeblock]
## Monster (CharacterBody3D)   <- este script; su -Z es "delante"
## ├─ CollisionShape3D
## ├─ Health (HealthComponent)
## └─ Model (Node3D)           <- .glb con Skeleton3D (mira a +Z, por eso va girado 180°)
## [/codeblock]
##
## Estados: IDLE (merodea) -> CHASE -> ATTACK -> CHASE ... -> RETURN,
## STAGGER (al recibir un golpe) y DEAD (reaparece al rato si el jugador está lejos).

enum State { IDLE, CHASE, ATTACK, RETURN, STAGGER, DEAD }

@export var display_name: String = "Monstruo"
## Textura de color alternativa (variantes del pack). Vacía = la original.
@export var color_variant: Texture2D

@export_group("Combate")
@export var attack_damage: float = 15.0
## Distancia a la que empieza a atacar.
@export var attack_range: float = 1.9
## Distancia máxima a la que el golpe alcanza al jugador.
@export var attack_reach: float = 2.5
## Duración total del ataque; el golpe cae en MonsterMoves.IMPACT de este tiempo.
@export var attack_time: float = 1.1
@export var attack_cooldown: float = 1.6
## Pequeño paso adelante al descargar el golpe.
@export var lunge_speed: float = 3.0

@export_group("Movimiento")
@export var chase_speed: float = 3.6
@export var wander_speed: float = 1.1
@export var turn_speed: float = 7.0
@export var wander_radius: float = 6.0
@export var detect_radius: float = 15.0
@export var sense_radius: float = 4.0
@export var lose_radius: float = 26.0
@export var leash_radius: float = 32.0

@export_group("Animación")
## Cuánto se encorva (1 = normal).
@export var hunch: float = 1.0
## Metros que avanza por zancada completa (ajusta el paso a la velocidad).
@export var stride_length: float = 1.6
## Cuánto se balancea de lado al andar.
@export var sway: float = 1.0
## Tono de sus gruñidos (>1 = más agudo).
@export var voice_pitch: float = 1.4
## Altura de la barra de vida sobre los pies.
@export var bar_height: float = 2.0

@export_group("Aparición")
## Al empezar se apoya en el suelo lanzando un rayo desde esta altura. En cuevas
## hay que usar poca altura para no acabar encima del techo.
@export var snap_from_height: float = 30.0
## false = no reaparece tras morir (enemigos de oleadas).
@export var respawn_enabled: bool = true

@export_group("Botín")
## Experiencia que da al morir.
@export var xp_reward: float = 15.0
## Probabilidad de soltar una poción de curación al morir (0.25 = 25 %).
@export_range(0.0, 1.0, 0.01) var potion_drop_chance: float = 0.25
## Probabilidad de soltar una pieza de equipo (espada, armadura o escudo).
@export_range(0.0, 1.0, 0.01) var gear_drop_chance: float = 0.04
## Favorece rarezas altas en la pieza de equipo (0 = normal).
@export_range(0.0, 5.0, 0.1) var loot_rarity_boost: float = 0.0

@export_group("Muerte")
@export var respawn_time: float = 30.0
@export var respawn_min_player_distance: float = 30.0

## Más allá de esta distancia a la cámara no se recalcula el esqueleto.
const ANIM_MAX_DISTANCE := 55.0
const CHILL_SPEED_MULT := 0.6
const BAR_VISIBLE_TIME := 5.0
const DEATH_TIME := 1.3
## Altura a la que queda el cuerpo tendido (grosor del torso).
const DEATH_LIFT := 0.16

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

# Animación.
var _rig: HumanoidRigAnimator
var _attack_keys: Array = []
var _death_keys: Array = []
var _stance: Dictionary = {}
var _flinch: Dictionary = {}
var _time: float = 0.0
var _gait_phase: float = 0.0
var _gait_amount: float = 0.0
var _flinch_weight: float = 0.0
var _model_basis: Basis
var _model_base_pos: Vector3
var _step_side: int = 0
var _flash_material: StandardMaterial3D
var _flash: float = 0.0
var _sink: float = 0.0

# Visión.
var _sight_query: PhysicsRayQueryParameters3D
var _sight_timer: float = 0.0
var _sees_player: bool = false

var _bar: EnemyHealthBar
var _bar_timer: float = 0.0


func _ready() -> void:
	add_to_group("enemy")
	_home = global_position
	_home_yaw = rotation.y
	_model_basis = _model.transform.basis
	_model_base_pos = _model.position
	var skeleton := _model.find_children("*", "Skeleton3D", true, false)
	if not skeleton.is_empty():
		_rig = HumanoidRigAnimator.new(skeleton[0] as Skeleton3D)
	_stance = MonsterMoves.stance(hunch)
	_flinch = MonsterMoves.flinch()
	_attack_keys = MonsterMoves.attack_keys(hunch)
	_death_keys = MonsterMoves.death_keys(hunch)
	_setup_materials()
	_bar = EnemyHealthBar.new()
	add_child(_bar)
	_bar.setup(display_name)
	_sight_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.FORWARD, 1, [get_rid()])
	health.damaged.connect(_on_damaged)
	health.died.connect(_on_died)
	health.health_changed.connect(_on_health_changed)
	EventBus.player_died.connect(_on_player_died)
	_time = randf() * 10.0  # para que no respiren todos a la vez
	_snap_to_ground.call_deferred()
	_enter_state(State.IDLE)


## Variante de color y una capa roja para el destello al recibir golpes.
func _setup_materials() -> void:
	_flash_material = StandardMaterial3D.new()
	_flash_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_flash_material.albedo_color = Color(0.9, 0.1, 0.05, 0.0)
	for node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if color_variant and mi.mesh:
			var original := mi.mesh.surface_get_material(0) as BaseMaterial3D
			if original:
				var m := original.duplicate() as BaseMaterial3D
				m.albedo_texture = color_variant
				mi.material_override = m
		mi.material_overlay = _flash_material


func _snap_to_ground() -> void:
	var space := get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(global_position + Vector3.UP * snap_from_height, global_position + Vector3.DOWN * 30.0, 1)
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

	var desired := Vector3.ZERO
	match state:
		State.IDLE:
			desired = _process_idle(delta)
		State.CHASE:
			desired = _process_chase(delta)
		State.ATTACK:
			desired = _process_attack(delta)
		State.RETURN:
			desired = _process_return(delta)
		State.STAGGER:
			if _state_time > 0.35:
				_enter_state(State.CHASE)
		State.DEAD:
			_process_dead(delta)

	if _chill_timer > 0.0:
		desired *= CHILL_SPEED_MULT
	var horizontal := Vector3(velocity.x, 0.0, velocity.z)
	var accel := 14.0 if desired.length_squared() > 0.01 else 10.0
	horizontal = horizontal.move_toward(desired, accel * delta)
	horizontal += _knockback
	_knockback = _knockback.move_toward(Vector3.ZERO, 18.0 * delta)
	velocity.x = horizontal.x
	velocity.z = horizontal.z
	if is_on_floor():
		velocity.y = -0.5
	else:
		velocity.y -= _gravity * delta
	if state != State.DEAD:
		move_and_slide()
	_animate(delta)
	_bar_timer = maxf(_bar_timer - delta, 0.0)
	var bar_wanted := _bar_timer > 0.0 or state in [State.CHASE, State.ATTACK, State.STAGGER]
	_bar.follow(global_position + Vector3.UP * bar_height, bar_wanted and state != State.DEAD)


func _process_idle(delta: float) -> Vector3:
	if _wants_to_hunt():
		_alert()
		return Vector3.ZERO
	var to_target := _wander_target - global_position
	to_target.y = 0.0
	if to_target.length() < 0.6:
		_wander_wait -= delta
		if _wander_wait <= 0.0:
			_pick_wander_target()
		return Vector3.ZERO
	_face(to_target, delta)
	return to_target.normalized() * wander_speed


func _process_chase(delta: float) -> Vector3:
	if not _player_alive():
		_enter_state(State.RETURN)
		return Vector3.ZERO
	var to_player := _player.global_position - global_position
	to_player.y = 0.0
	var dist := to_player.length()
	if dist > lose_radius or global_position.distance_to(_home) > leash_radius:
		_enter_state(State.RETURN)
		return Vector3.ZERO
	_face(to_player, delta)
	if dist <= attack_range and _cooldown <= 0.0 and _facing(to_player) > 0.75:
		_enter_state(State.ATTACK)
		return Vector3.ZERO
	if dist <= attack_range * 0.8:
		return Vector3.ZERO
	return to_player.normalized() * chase_speed


func _process_attack(delta: float) -> Vector3:
	var u := _state_time / attack_time  # tiempo normalizado del ataque
	var impact := MonsterMoves.IMPACT
	if u < impact - 0.1 and _player_alive():
		# Mientras prepara el golpe sigue encarando al jugador.
		var to_player := _player.global_position - global_position
		to_player.y = 0.0
		_face(to_player, delta)
	if not _attack_hit_done and u >= impact:
		_attack_hit_done = true
		_try_hit()
	if u >= 1.0:
		_cooldown = attack_cooldown * randf_range(0.8, 1.25)
		_enter_state(State.CHASE)
		return Vector3.ZERO
	if u > impact - 0.08 and u < impact + 0.05:
		return _forward() * lunge_speed
	return Vector3.ZERO


func _process_return(delta: float) -> Vector3:
	if _wants_to_hunt() and global_position.distance_to(_home) < leash_radius * 0.6:
		_alert()
		return Vector3.ZERO
	var to_home := _home - global_position
	to_home.y = 0.0
	if to_home.length() < 1.0:
		health.reset()
		_enter_state(State.IDLE)
		return Vector3.ZERO
	_face(to_home, delta)
	return to_home.normalized() * chase_speed * 0.75


func _process_dead(delta: float) -> void:
	# Cae, se queda tendido, se hunde en el suelo y desaparece hasta reaparecer.
	if _state_time > 5.0:
		_sink += delta * 0.25
	if _state_time > 8.0 and _model.visible:
		_model.visible = false
	if not respawn_enabled:
		return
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


func _alert() -> void:
	Sfx.play_at(&"boss_enrage", global_position + Vector3.UP, -12.0, voice_pitch)
	_enter_state(State.CHASE)


func _pick_wander_target() -> void:
	var a := randf() * TAU
	var r := randf_range(1.5, wander_radius)
	_wander_target = _home + Vector3(cos(a) * r, 0.0, sin(a) * r)
	_wander_wait = randf_range(2.5, 6.0)


func _try_hit() -> void:
	Sfx.play_at(&"boss_swing", global_position + Vector3.UP, -6.0, voice_pitch * 0.9)
	if not _player_alive():
		return
	var to_player := _player.global_position - global_position
	to_player.y = 0.0
	if to_player.length() <= attack_reach and _facing(to_player) > 0.35:
		_player.call("take_damage", attack_damage, self)


func _respawn() -> void:
	global_position = _home
	rotation.y = _home_yaw
	velocity = Vector3.ZERO
	_sink = 0.0
	_model.transform = Transform3D(_model_basis, _model_base_pos)
	_model.visible = true
	_collision.set_deferred("disabled", false)
	health.reset()
	_enter_state(State.IDLE)


# ---------------------------------------------------------------------------
# Daño (misma interfaz que el jefe y la araña)
# ---------------------------------------------------------------------------

func take_damage(amount: float, source: Node = null) -> bool:
	if state == State.DEAD:
		return false
	health.take_damage(amount, source)
	return health.is_dead()


## El jugador ha parado su golpe: se tambalea un momento.
func on_parried() -> void:
	if state != State.DEAD:
		_enter_state(State.STAGGER)


## Escarcha del encantamiento del jugador.
func apply_chill(duration: float) -> void:
	_chill_timer = maxf(_chill_timer, duration)


func _on_damaged(_amount: float, source: Node) -> void:
	_flash = 1.0
	_flinch_weight = 1.0
	_bar_timer = BAR_VISIBLE_TIME
	Sfx.play_at(&"flesh", global_position + Vector3.UP, -4.0, 1.1)
	var src := source as Node3D
	if src:
		var away := global_position - src.global_position
		away.y = 0.0
		_knockback = away.normalized() * 2.5
	# Un golpe interrumpe la preparación del ataque, pero no el golpe ya lanzado.
	if state in [State.IDLE, State.RETURN, State.CHASE] or (state == State.ATTACK and _state_time < attack_time * 0.3):
		_enter_state(State.STAGGER)


func _on_died() -> void:
	_enter_state(State.DEAD)
	velocity = Vector3.ZERO
	_collision.set_deferred("disabled", true)
	_bar_timer = 0.0
	Sfx.play_at(&"bone", global_position + Vector3.UP, -2.0, 1.1)
	Sfx.play_at(&"boss_death", global_position + Vector3.UP, -10.0, voice_pitch)
	Registro.note("%s muerto" % display_name)
	LootTable.roll(self, potion_drop_chance, gear_drop_chance, loot_rarity_boost)
	Progreso.add_xp(xp_reward, global_position + Vector3.UP * 1.6)


func _on_health_changed(_current: float, _maximum: float) -> void:
	_bar.set_ratio(health.get_ratio())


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
	_sight_query.from = global_position + Vector3.UP * bar_height * 0.7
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
# Animación
# ---------------------------------------------------------------------------

func _animate(delta: float) -> void:
	_time += delta
	_flash = maxf(_flash - delta * 4.0, 0.0)
	_flash_material.albedo_color.a = _flash * 0.45
	_flinch_weight = maxf(_flinch_weight - delta * 3.5, 0.0)

	var speed := Vector2(velocity.x, velocity.z).length() if state != State.DEAD else 0.0
	_gait_amount = lerpf(_gait_amount, clampf(speed / maxf(wander_speed, 0.1), 0.0, 1.0), 1.0 - exp(-8.0 * delta))
	var prev_phase := _gait_phase
	_gait_phase = fmod(_gait_phase + speed / stride_length * TAU * delta, TAU)
	# Un paso cada media zancada (cuando la fase cruza 0 o π).
	if speed > 0.3 and int(_gait_phase / PI) != int(prev_phase / PI):
		Sfx.play_at(&"step_grass", global_position, -12.0, 1.2 + voice_pitch * 0.2)

	if state == State.DEAD:
		var u := clampf(_state_time / DEATH_TIME, 0.0, 1.0)
		var fall := MonsterMoves.fall_angle(u)
		# Tendido, el cuerpo se levanta un poco para no atravesar el suelo.
		var lift := DEATH_LIFT * _model_basis.get_scale().y * fall - _sink
		_model.transform = Transform3D(_model_basis * Basis(Vector3.RIGHT, -deg_to_rad(88.0) * fall), _model_base_pos + Vector3.UP * lift)
		_apply_pose(HumanoidRigAnimator.sample_keys(_death_keys, u))
		return

	if not _rig_visible():
		return
	# Base: reposo que respira, con el paso encima según la velocidad.
	var pose := HumanoidRigAnimator.add(_stance, MonsterMoves.breathe(_time), 1.0 - _gait_amount * 0.7)
	if _gait_amount > 0.01:
		pose = HumanoidRigAnimator.add(pose, MonsterMoves.gait(_gait_phase, sway), _gait_amount)
	if state == State.ATTACK:
		var u := clampf(_state_time / attack_time, 0.0, 1.0)
		# Entra y sale del ataque mezclando 0.1 s para que no dé saltos.
		var w := clampf(minf(_state_time, attack_time - _state_time) / 0.1, 0.0, 1.0)
		pose = HumanoidRigAnimator.blend(pose, HumanoidRigAnimator.sample_keys(_attack_keys, u), w)
	if _flinch_weight > 0.0:
		pose = HumanoidRigAnimator.add(pose, _flinch, sin(_flinch_weight * PI * 0.5))
	_apply_pose(pose)


func _apply_pose(pose: Dictionary) -> void:
	if _rig:
		_rig.apply(pose)


## Evita recalcular el esqueleto de los que están lejos de la cámara.
func _rig_visible() -> bool:
	var cam := get_viewport().get_camera_3d()
	return cam == null or cam.global_position.distance_squared_to(global_position) < ANIM_MAX_DISTANCE * ANIM_MAX_DISTANCE
