class_name BossController
extends CharacterBody3D
## Controlador de jefe cuerpo a cuerpo (pensado para modelos con rig de Mixamo).
##
## Estructura esperada de la escena:
## [codeblock]
## Boss (CharacterBody3D)   <- este script; su -Z es "delante"
## ├─ CollisionShape3D
## ├─ Health (HealthComponent)
## └─ Model                 <- escena importada (FBX/GLB) con Skeleton3D + AnimationPlayer
## [/codeblock]
##
## Las animaciones se extraen de escenas FBX/GLB separadas (como las que exporta
## Mixamo, "sin skin") y se añaden al AnimationPlayer del modelo en la biblioteca
## "boss". Los ataques se definen como recursos [BossAttack] (.tres) en [member attacks].
##
## Máquina de estados: IDLE -> CHASE -> ATTACK -> CHASE ... -> RETURN / STAGGER / DEAD.

enum State { IDLE, CHASE, ATTACK, RETURN, STAGGER, DEAD }

const ANIM_LIBRARY := &"boss"
const ANIM_IDLE := &"boss/idle"
const ANIM_WALK := &"boss/walk"
const ANIM_HIT := &"boss/hit"
const ANIM_DEATH := &"boss/death"

# ---------------------------------------------------------------------------
# Parámetros exportados
# ---------------------------------------------------------------------------

@export var boss_name: String = "Maw, el Devorador"

@export_group("Ataques")
## Repertorio de ataques del jefe (recursos BossAttack).
@export var attacks: Array[BossAttack] = []
## Pausa mínima entre dos ataques cualesquiera (s).
@export var attack_cooldown: float = 1.2
## Distancia a la que deja de acercarse para atacar cuerpo a cuerpo.
@export var approach_distance: float = 2.2

@export_group("Animaciones")
## Escena con la animación de caminar (p. ej. FBX de Mixamo sin skin).
@export var walk_animation_source: PackedScene
## Reposo. Si está vacío, se usa la pose inicial del primer ataque.
@export var idle_animation_source: PackedScene
## Si es true, del reposo solo se usa el primer fotograma (pose estática).
@export var idle_use_first_frame_only: bool = false
## Opcional: reacción al recibir un golpe.
@export var hit_animation_source: PackedScene
## Probabilidad de interrumpirse al recibir daño (solo si hay animación de golpe).
@export_range(0.0, 1.0, 0.05) var hit_react_chance: float = 0.25
## Opcional: muerte. Si está vacío, el modelo se desploma con una animación procedural.
@export var death_animation_source: PackedScene
## Nombre de la animación dentro de esas escenas (Mixamo usa "mixamo_com").
## Si no existe, se usa la primera que haya.
@export var source_animation_name: StringName = &"mixamo_com"
## Velocidad (m/s) a la que la animación de caminar no "patina" con speed_scale = 1.
@export var walk_anim_reference_speed: float = 1.2
## Hueso raíz: su desplazamiento horizontal se elimina de las animaciones
## (y se reaplica al cuerpo en ataques con root motion).
@export var root_bone_track: NodePath = ^"Skeleton3D:mixamorig_Hips"
## Duración de las transiciones entre animaciones (s).
@export var blend_time: float = 0.25

@export_group("Movimiento")
@export var walk_speed: float = 2.0
## Velocidad de giro (rad/s).
@export var turn_speed: float = 3.0
## Distancia a la que detecta al jugador (requiere línea de visión).
@export var aggro_range: float = 16.0
## Distancia máxima desde su punto de aparición antes de rendirse y volver.
@export var leash_radius: float = 22.0
## Segundos sin ver al jugador antes de abandonar el combate.
@export var lose_sight_time: float = 4.0

@export_group("Fase 2 (furia)")
## Porcentaje de vida por debajo del cual se enfurece (0 = sin fase 2).
@export_range(0.0, 1.0, 0.05) var enrage_threshold: float = 0.5
@export var enrage_speed_multiplier: float = 1.3
@export var enrage_anim_multiplier: float = 1.2
@export var enrage_cooldown_multiplier: float = 0.6

@export_group("Botín")
## Experiencia que da al morir.
@export var xp_reward: float = 250.0
## Probabilidad de soltar una poción de curación al morir (0.25 = 25 %).
@export_range(0.0, 1.0, 0.01) var potion_drop_chance: float = 1.0
## Probabilidad de soltar una pieza de equipo (espada, armadura o escudo).
@export_range(0.0, 1.0, 0.01) var gear_drop_chance: float = 0.6
## Favorece rarezas altas en la pieza de equipo (0 = normal).
@export_range(0.0, 5.0, 0.1) var loot_rarity_boost: float = 2.0

@export_group("Muerte")
## Para pruebas: el jefe vuelve a aparecer tras morir.
@export var respawn_after_death: bool = true
@export var respawn_delay: float = 8.0
## Clave en Progreso.world_flags donde la partida guardada recuerda si está muerto
## y cuánto le falta para reaparecer (vacía = no se guarda).
@export var save_flag: String = "jefe_maw"

@export_group("Efectos")
@export var hit_flash_color: Color = Color(1.0, 0.25, 0.15, 0.45)

# ---------------------------------------------------------------------------
# Referencias y estado
# ---------------------------------------------------------------------------

@onready var health: HealthComponent = $Health
@onready var _model: Node3D = $Model

var state: State = State.IDLE
var is_enraged: bool = false
## Ataque en curso (null si no está atacando).
var current_attack: BossAttack

var _anim_player: AnimationPlayer
var _meshes: Array[MeshInstance3D] = []
var _flash_material: StandardMaterial3D
var _flash_tween: Tween

var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _player: Node3D
var _spawn_transform: Transform3D
var _default_layer: int
var _engaged: bool = false

# Ataque en curso.
var _attack_anim_name: StringName
var _attack_elapsed: float = 0.0  # en segundos de animación (velocidad 1)
var _attack_duration: float = 0.0
var _attack_hits_done: int = 0
var _attack_whooshes_done: int = 0
var _step_distance: float = 0.0
var _enrage_aura: CPUParticles3D
## Segundos antes de cada golpe en que suena el silbido del arma.
const SWING_SOUND_LEAD := 0.28
## Metros entre pisadas del jefe.
const BOSS_STRIDE := 1.9
var _attack_rate: float = 1.0
var _root_motion_scale: float = 1.0
var _root_motion_locked: bool = false
var _global_cooldown: float = 0.0
var _attack_cooldowns: Dictionary = {}  # BossAttack -> segundos restantes

var _stagger_timer: float = 0.0
## Segundos que faltan para reaparecer estando muerto (< 0 = no hay reaparición pendiente).
## Se descuenta en _physics_process, así que se detiene con el juego en pausa.
var _respawn_left: float = -1.0
var _anim_speed_mult: float = 1.0
var _speed_mult: float = 1.0
## Escarcha (encantamiento del jugador): segundos que le quedan ralentizado.
var _chill_timer: float = 0.0
## Velocidad mientras está helado (0.6 = un 40 % más lento).
const CHILL_SPEED_MULT := 0.6

var _sight_query: PhysicsRayQueryParameters3D
var _sight_timer: float = 0.0
var _has_line_of_sight: bool = false
var _time_without_sight: float = 0.0

## Caché compartida de animaciones procesadas (por ruta de recurso):
## { ruta: { "anim": Animation sin root motion, "source": Animation original } }
static var _animation_cache: Dictionary = {}


func _ready() -> void:
	add_to_group("enemy")
	_spawn_transform = global_transform
	_default_layer = collision_layer

	for node in _model.find_children("*", "MeshInstance3D", true, false):
		_meshes.append(node as MeshInstance3D)
	_bind_meshes_to_skeleton()

	_anim_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if _anim_player == null:
		push_error("[Boss] El modelo no tiene AnimationPlayer.")
	else:
		_setup_animations()

	_flash_material = StandardMaterial3D.new()
	_flash_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_flash_material.albedo_color = Color(hit_flash_color, 0.0)

	# Rayo de visión: solo la capa Mundo bloquea.
	_sight_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.FORWARD, 1, [get_rid()])

	health.damaged.connect(_on_damaged)
	health.died.connect(_on_died)
	EventBus.player_respawned.connect(_on_player_respawned)
	add_to_group("jefe")

	_enter_state(State.IDLE)
	_restore_saved_state()


# ---------------------------------------------------------------------------
# Preparación del modelo y las animaciones
# ---------------------------------------------------------------------------

## Algunos FBX se importan con la propiedad "skeleton" de la malla vacía: la malla
## tiene pesos y Skin, pero no se deforma (se queda en pose T). La enlazamos al
## Skeleton3D más cercano hacia arriba en la jerarquía.
func _bind_meshes_to_skeleton() -> void:
	for mesh in _meshes:
		if mesh.skin == null or mesh.get_node_or_null(mesh.skeleton) is Skeleton3D:
			continue
		var parent := mesh.get_parent()
		while parent and not parent is Skeleton3D and parent != self:
			parent = parent.get_parent()
		if parent is Skeleton3D:
			mesh.skeleton = mesh.get_path_to(parent)


func _setup_animations() -> void:
	var library := AnimationLibrary.new()

	var walk := _get_animation(walk_animation_source)
	if walk:
		walk.loop_mode = Animation.LOOP_LINEAR
		library.add_animation(&"walk", walk)

	for i in attacks.size():
		var attack := attacks[i]
		if attack == null:
			continue
		var anim := _get_animation(attack.animation_source)
		if anim == null:
			push_warning("[Boss] El ataque '%s' no tiene animación." % attack.attack_name)
			continue
		anim.loop_mode = Animation.LOOP_NONE
		library.add_animation(_attack_anim_key(attack), anim)

	# Reposo: animación propia o, en su defecto, primer fotograma del primer ataque.
	var idle_source := idle_animation_source
	var idle_pose_only := idle_use_first_frame_only
	if idle_source == null and not attacks.is_empty() and attacks[0]:
		idle_source = attacks[0].animation_source
		idle_pose_only = true
	var idle := _get_animation(idle_source)
	if idle:
		idle = _make_pose_animation(idle) if idle_pose_only else idle.duplicate() as Animation
		idle.loop_mode = Animation.LOOP_LINEAR
		library.add_animation(&"idle", idle)

	var hit := _get_animation(hit_animation_source)
	if hit:
		hit.loop_mode = Animation.LOOP_NONE
		library.add_animation(&"hit", hit)

	var death := _get_animation(death_animation_source)
	if death:
		death.loop_mode = Animation.LOOP_NONE
		library.add_animation(&"death", death)

	if _anim_player.has_animation_library(ANIM_LIBRARY):
		_anim_player.remove_animation_library(ANIM_LIBRARY)
	_anim_player.add_animation_library(ANIM_LIBRARY, library)


func _attack_anim_key(attack: BossAttack) -> StringName:
	return StringName("attack_%s" % attack.attack_name)


## Devuelve la animación (sin root motion horizontal) de una escena importada.
func _get_animation(scene: PackedScene) -> Animation:
	var entry := _get_cache_entry(scene)
	return entry.get("anim") as Animation


## Animación original, con el desplazamiento de la cadera intacto (para root motion).
func _get_source_animation(scene: PackedScene) -> Animation:
	var entry := _get_cache_entry(scene)
	return entry.get("source") as Animation


func _get_cache_entry(scene: PackedScene) -> Dictionary:
	if scene == null:
		return {}
	var key := scene.resource_path
	if _animation_cache.has(key):
		return _animation_cache[key]

	var instance := scene.instantiate()
	var player := instance.find_child("AnimationPlayer", true, false) as AnimationPlayer
	var source: Animation = null
	if player:
		if player.has_animation(source_animation_name):
			source = player.get_animation(source_animation_name)
		elif not player.get_animation_list().is_empty():
			source = player.get_animation(player.get_animation_list()[0])
	instance.free()
	if source == null:
		push_warning("[Boss] No se encontró animación en %s" % key)
		_animation_cache[key] = {}
		return {}

	var stripped := source.duplicate(true) as Animation
	_strip_horizontal_root_motion(stripped)
	var entry := {"anim": stripped, "source": source}
	_animation_cache[key] = entry
	return entry


## Fija la X/Z de la cadera en su valor inicial para que el modelo anime "en el sitio".
func _strip_horizontal_root_motion(anim: Animation) -> void:
	var track := anim.find_track(root_bone_track, Animation.TYPE_POSITION_3D)
	if track < 0 or anim.track_get_key_count(track) == 0:
		return
	var first: Vector3 = anim.track_get_key_value(track, 0)
	for k in anim.track_get_key_count(track):
		var value: Vector3 = anim.track_get_key_value(track, k)
		anim.track_set_key_value(track, k, Vector3(first.x, value.y, first.z))


## Crea una animación estática con el primer fotograma de [param source].
func _make_pose_animation(source: Animation) -> Animation:
	var pose := source.duplicate(true) as Animation
	for t in pose.get_track_count():
		while pose.track_get_key_count(t) > 1:
			pose.track_remove_key(t, pose.track_get_key_count(t) - 1)
	pose.length = 1.0
	return pose


func _play(anim_name: StringName, speed: float = 1.0, restart: bool = false) -> void:
	if _anim_player == null or not _anim_player.has_animation(anim_name):
		return
	_anim_player.speed_scale = speed
	if _anim_player.current_animation == anim_name and not restart:
		return
	_anim_player.play(anim_name, blend_time)
	if restart:
		_anim_player.seek(0.0, true)


# ---------------------------------------------------------------------------
# Bucle principal
# ---------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	if _chill_timer > 0.0:
		_chill_timer -= delta
	if not is_on_floor():
		velocity.y -= _gravity * delta
	else:
		velocity.y = 0.0

	if state == State.DEAD:
		_stop_horizontal()
		move_and_slide()
		if _respawn_left >= 0.0:
			_respawn_left -= delta
			if _respawn_left <= 0.0:
				_respawn_left = -1.0
				_respawn()
		return

	_update_cooldowns(delta)
	_update_player_reference()
	_update_line_of_sight(delta)

	match state:
		State.IDLE:
			_state_idle()
		State.CHASE:
			_state_chase(delta)
		State.ATTACK:
			_state_attack(delta)
		State.RETURN:
			_state_return(delta)
		State.STAGGER:
			_state_stagger(delta)

	move_and_slide()


func _update_cooldowns(delta: float) -> void:
	_global_cooldown = maxf(_global_cooldown - delta, 0.0)
	for attack in _attack_cooldowns.keys():
		_attack_cooldowns[attack] = maxf(_attack_cooldowns[attack] - delta, 0.0)


func _state_idle() -> void:
	_stop_horizontal()
	if _can_engage_player():
		_engage()
		_enter_state(State.CHASE)


func _state_chase(delta: float) -> void:
	if not _player_is_valid() or _player_out_of_leash() or _time_without_sight > lose_sight_time:
		_enter_state(State.RETURN)
		return

	var to_player := _flat(_player.global_position - global_position)
	var distance := to_player.length()
	_turn_towards(to_player, turn_speed, delta)

	if _global_cooldown <= 0.0:
		var attack := _choose_attack(distance, to_player)
		if attack:
			_start_attack(attack)
			return

	if distance > approach_distance:
		var speed := walk_speed * _speed_mult * (CHILL_SPEED_MULT if _chill_timer > 0.0 else 1.0)
		_move_forward(speed)
		_step_distance += speed * delta
		if _step_distance >= BOSS_STRIDE:
			_step_distance = 0.0
			Sfx.play_at(&"boss_step", global_position)
	else:
		_stop_horizontal()
		_play(ANIM_IDLE)


## Elige al azar (ponderado por "weight") entre los ataques posibles ahora mismo.
func _choose_attack(distance: float, to_player: Vector3) -> BossAttack:
	var facing := _forward().angle_to(to_player.normalized()) if distance > 0.01 else 0.0
	var candidates: Array[BossAttack] = []
	var total_weight := 0.0
	for attack in attacks:
		if attack == null or attack.weight <= 0.0:
			continue
		if distance < attack.min_range or distance > attack.max_range:
			continue
		if _attack_cooldowns.get(attack, 0.0) > 0.0:
			continue
		if facing > deg_to_rad(attack.max_start_angle):
			continue
		if not _anim_player or not _anim_player.has_animation(_full_attack_anim(attack)):
			continue
		candidates.append(attack)
		total_weight += attack.weight
	if candidates.is_empty():
		return null
	var roll := randf() * total_weight
	for attack in candidates:
		roll -= attack.weight
		if roll <= 0.0:
			return attack
	return candidates.back()


func _full_attack_anim(attack: BossAttack) -> StringName:
	return StringName("%s/%s" % [ANIM_LIBRARY, _attack_anim_key(attack)])


func _start_attack(attack: BossAttack) -> void:
	Registro.note("Jefe: ataque %s" % (attack.resource_path.get_file() if attack else "?"))
	current_attack = attack
	_attack_anim_name = _full_attack_anim(attack)
	_attack_duration = _anim_player.get_animation(_attack_anim_name).length
	_enter_state(State.ATTACK)


func _state_attack(delta: float) -> void:
	var attack := current_attack
	var previous_time := _attack_elapsed
	_attack_elapsed += delta * _attack_rate
	_stop_horizontal()

	var first_hit: float = attack.hit_times[0] if not attack.hit_times.is_empty() else 0.0
	var before_first_hit := _attack_hits_done == 0 and _attack_elapsed < first_hit

	# Durante la preparación sigue al jugador; después queda comprometido con el golpe.
	var tracking_window := before_first_hit
	if attack.use_root_motion and attack.root_motion_fit_target:
		tracking_window = _attack_elapsed < attack.root_motion_lock_time
	if tracking_window and attack.windup_tracking > 0.0 and _player_is_valid():
		var to_player := _flat(_player.global_position - global_position)
		_turn_towards(to_player, turn_speed * attack.windup_tracking, delta)

	if attack.use_root_motion:
		_apply_attack_root_motion(attack, previous_time, _attack_elapsed, delta)

	while _attack_whooshes_done < attack.hit_times.size() \
			and _attack_elapsed >= attack.hit_times[_attack_whooshes_done] - SWING_SOUND_LEAD:
		_attack_whooshes_done += 1
		Sfx.play_at(&"boss_swing", global_position + Vector3.UP * 1.5)

	while _attack_hits_done < attack.hit_times.size() and _attack_elapsed >= attack.hit_times[_attack_hits_done]:
		_attack_hits_done += 1
		_play_attack_impact(attack)
		_resolve_attack_hit(attack)

	if _attack_elapsed >= _attack_duration:
		var cooldown_mult := enrage_cooldown_multiplier if is_enraged else 1.0
		_global_cooldown = attack_cooldown * cooldown_mult
		_attack_cooldowns[attack] = attack.cooldown * cooldown_mult
		current_attack = null
		_enter_state(State.CHASE)


## Mueve el cuerpo según el desplazamiento horizontal de la cadera en la animación original.
func _apply_attack_root_motion(attack: BossAttack, from_time: float, to_time: float, delta: float) -> void:
	var source := _get_source_animation(attack.animation_source)
	if source == null:
		return
	var track := source.find_track(root_bone_track, Animation.TYPE_POSITION_3D)
	if track < 0:
		return

	# Al llegar al momento de fijar el objetivo, calcula la escala para caer junto al jugador.
	if attack.root_motion_fit_target and not _root_motion_locked and to_time >= attack.root_motion_lock_time:
		_root_motion_locked = true
		_root_motion_scale = 1.0
		if _player_is_valid():
			var start := source.position_track_interpolate(track, attack.root_motion_lock_time)
			var end := source.position_track_interpolate(track, attack.root_motion_fit_until)
			var anim_distance := Vector2(end.x - start.x, end.z - start.z).length()
			var desired := _flat(_player.global_position - global_position).length() - attack.root_motion_stop_distance
			if anim_distance > 0.01:
				_root_motion_scale = clampf(desired / anim_distance, attack.root_motion_min_scale, attack.root_motion_max_scale)

	var a := source.position_track_interpolate(track, minf(from_time, _attack_duration))
	var b := source.position_track_interpolate(track, minf(to_time, _attack_duration))
	var motion_scale := 1.0
	if attack.root_motion_fit_target and _root_motion_locked and to_time <= attack.root_motion_fit_until:
		motion_scale = _root_motion_scale
	# El modelo está girado 180° respecto al cuerpo: su +Z es el -Z del jefe.
	var local_delta := Vector3(-(b.x - a.x), 0.0, -(b.z - a.z)) * motion_scale
	var world_delta := global_basis * local_delta
	velocity.x = world_delta.x / delta
	velocity.z = world_delta.z / delta


func _state_return(delta: float) -> void:
	var to_home := _flat(_spawn_transform.origin - global_position)
	if to_home.length() < 0.6:
		global_transform.basis = _spawn_transform.basis
		_disengage()
		_enter_state(State.IDLE)
		return
	_turn_towards(to_home, turn_speed, delta)
	_move_forward(walk_speed)
	# Si el jugador vuelve mientras regresa, reanuda el combate.
	if _can_engage_player():
		_enter_state(State.CHASE)


func _state_stagger(delta: float) -> void:
	_stop_horizontal()
	_stagger_timer -= delta
	if _stagger_timer <= 0.0:
		_enter_state(State.CHASE)


func _enter_state(new_state: State) -> void:
	state = new_state
	match new_state:
		State.IDLE:
			_play(ANIM_IDLE)
		State.CHASE:
			_play(ANIM_WALK, _walk_anim_speed())
		State.ATTACK:
			_attack_elapsed = 0.0
			_attack_hits_done = 0
			_attack_whooshes_done = 0
			_root_motion_locked = false
			_root_motion_scale = 1.0
			_attack_rate = current_attack.speed * _anim_speed_mult
			_play(_attack_anim_name, _attack_rate, true)
		State.RETURN:
			_play(ANIM_WALK, walk_speed / walk_anim_reference_speed)
		State.STAGGER:
			_play(ANIM_HIT, 1.0, true)
			_stagger_timer = _anim_player.get_animation(ANIM_HIT).length if _anim_player.has_animation(ANIM_HIT) else 0.0
		State.DEAD:
			pass


# ---------------------------------------------------------------------------
# Movimiento y percepción
# ---------------------------------------------------------------------------

func _forward() -> Vector3:
	return -global_basis.z


func _flat(v: Vector3) -> Vector3:
	return Vector3(v.x, 0.0, v.z)


func _turn_towards(direction: Vector3, speed: float, delta: float) -> void:
	if direction.length_squared() < 0.0001:
		return
	var target_yaw := atan2(-direction.x, -direction.z)
	rotation.y = rotate_toward(rotation.y, target_yaw, speed * delta)


func _move_forward(speed: float) -> void:
	var dir := _forward()
	velocity.x = dir.x * speed
	velocity.z = dir.z * speed
	# La animación se acelera con la velocidad real para que los pies no patinen.
	_play(ANIM_WALK, speed / walk_anim_reference_speed)


func _stop_horizontal() -> void:
	velocity.x = 0.0
	velocity.z = 0.0


func _walk_anim_speed() -> float:
	return walk_speed * _speed_mult / walk_anim_reference_speed


func _update_player_reference() -> void:
	if _player == null or not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player") as Node3D


func _player_is_valid() -> bool:
	if _player == null or not is_instance_valid(_player):
		return false
	return not bool(_player.get("is_dead"))


func _player_out_of_leash() -> bool:
	return _player.global_position.distance_to(_spawn_transform.origin) > leash_radius


func _can_engage_player() -> bool:
	if not _player_is_valid() or _player_out_of_leash():
		return false
	return global_position.distance_to(_player.global_position) <= aggro_range and _has_line_of_sight


## Comprueba la visión 5 veces por segundo (un único rayo: coste despreciable).
func _update_line_of_sight(delta: float) -> void:
	if _has_line_of_sight:
		_time_without_sight = 0.0
	else:
		_time_without_sight += delta
	_sight_timer -= delta
	if _sight_timer > 0.0:
		return
	_sight_timer = 0.2
	if not _player_is_valid():
		_has_line_of_sight = false
		return
	_sight_query.from = global_position + Vector3.UP * 2.0
	_sight_query.to = _player.global_position + Vector3.UP * 1.5
	_has_line_of_sight = get_world_3d().direct_space_state.intersect_ray(_sight_query).is_empty()


# ---------------------------------------------------------------------------
# Combate
# ---------------------------------------------------------------------------

## Comprueba si el jugador está dentro de la zona del golpe y le aplica el daño.
func _resolve_attack_hit(attack: BossAttack) -> void:
	if not _player_is_valid():
		return
	var offset := _player.global_position - global_position
	if absf(offset.y) > 2.5:
		return
	var flat := _flat(offset)
	if flat.length() > attack.hit_range:
		return
	if attack.hit_angle < 180.0 and flat.length() > 0.01:
		if _forward().angle_to(flat.normalized()) > deg_to_rad(attack.hit_angle):
			return
	# Golpe bajo: si el jugador está en el aire por encima del barrido, lo esquiva.
	if attack.avoidable_by_jumping and offset.y > 0.35:
		var airborne: bool = _player.has_method("is_on_floor") and not _player.is_on_floor()
		if airborne:
			EventBus.notification_requested.emit("¡Esquivado!", 1.0)
			return
	if _player.has_method("take_damage"):
		_player.take_damage(attack.damage, self)


## Efecto y sonido del impacto de un ataque (aunque falle).
func _play_attack_impact(attack: BossAttack) -> void:
	var point := global_position + _forward() * attack.impact_forward + Vector3.UP * 0.03
	if attack.impact_effect != &"":
		Vfx.spawn(attack.impact_effect, point, Vector3.ZERO)
	if attack.impact_sound != &"":
		Sfx.play_at(attack.impact_sound, point)
		if attack.impact_effect == &"slam":
			Sfx.play_at(&"boss_slam_rocks", point)
	if attack.impact_shake > 0.0 and _player_is_valid() and _player.has_method("add_shake"):
		var d := _player.global_position.distance_to(point)
		var falloff := clampf(1.0 - d / 10.0, 0.0, 1.0)
		if falloff > 0.0:
			_player.add_shake(attack.impact_shake * falloff)


## Escarcha: le ralentiza [param duration] segundos.
func apply_chill(duration: float) -> void:
	_chill_timer = maxf(_chill_timer, duration)


## Punto de entrada común para recibir daño. Devuelve true si el golpe lo mata.
func take_damage(amount: float, source: Node = null) -> bool:
	if state == State.DEAD:
		return false
	health.take_damage(amount, source)
	return state == State.DEAD


func _on_damaged(_amount: float, _source: Node) -> void:
	_flash()
	if not _engaged:
		# Si le atacan por sorpresa, entra en combate.
		_engage()
		if state == State.IDLE or state == State.RETURN:
			_enter_state(State.CHASE)
	EventBus.boss_health_changed.emit(health.current_health, health.max_health)

	if not is_enraged and enrage_threshold > 0.0 and health.get_ratio() <= enrage_threshold and not health.is_dead():
		_enrage()

	# Reacción al golpe (solo si existe la animación y no está atacando).
	if state == State.CHASE and not health.is_dead() and _anim_player and _anim_player.has_animation(ANIM_HIT):
		if randf() < hit_react_chance:
			_enter_state(State.STAGGER)


func _enrage() -> void:
	is_enraged = true
	_speed_mult = enrage_speed_multiplier
	_anim_speed_mult = enrage_anim_multiplier
	EventBus.notification_requested.emit("¡%s se enfurece!" % boss_name, 2.5)
	Vfx.spawn(&"enrage", global_position, Vector3.ZERO)
	Sfx.play_at(&"boss_enrage", global_position + Vector3.UP * 1.5)
	if _enrage_aura == null or not is_instance_valid(_enrage_aura):
		_enrage_aura = Vfx.make_enrage_aura(self)
	_enrage_aura.emitting = true
	for child in _enrage_aura.get_children():
		if child is CPUParticles3D:
			child.emitting = true
	if state == State.CHASE:
		_play(ANIM_WALK, _walk_anim_speed())


func _flash() -> void:
	if _meshes.is_empty():
		return
	for mesh in _meshes:
		mesh.material_overlay = _flash_material
	if _flash_tween and _flash_tween.is_valid():
		_flash_tween.kill()
	_flash_material.albedo_color = hit_flash_color
	_flash_tween = create_tween()
	_flash_tween.tween_property(_flash_material, "albedo_color:a", 0.0, 0.18)
	_flash_tween.tween_callback(_clear_flash)


func _clear_flash() -> void:
	for mesh in _meshes:
		mesh.material_overlay = null


func _engage() -> void:
	if _engaged:
		return
	_engaged = true
	EventBus.boss_engaged.emit(boss_name, health.current_health, health.max_health)


func _disengage() -> void:
	if not _engaged:
		return
	_engaged = false
	# Al perder al jugador se recupera por completo (comportamiento clásico de jefe).
	health.reset()
	_reset_combat_state()
	EventBus.boss_disengaged.emit()


func _reset_combat_state() -> void:
	_stop_enrage_aura()
	is_enraged = false
	_speed_mult = 1.0
	_anim_speed_mult = 1.0
	_global_cooldown = 0.0
	_attack_cooldowns.clear()
	current_attack = null


func _stop_enrage_aura() -> void:
	if _enrage_aura and is_instance_valid(_enrage_aura):
		_enrage_aura.emitting = false
		for child in _enrage_aura.get_children():
			if child is CPUParticles3D:
				child.emitting = false


func _on_died() -> void:
	_stop_enrage_aura()
	Sfx.play_at(&"bone", global_position + Vector3.UP * 1.5)
	Sfx.play_at(&"boss_death", global_position + Vector3.UP * 1.5)
	# El humo sale cuando el cuerpo cae.
	get_tree().create_timer(0.7, false).timeout.connect(func() -> void:
		if is_instance_valid(self):
			Vfx.spawn(&"boss_death", global_position, Vector3.ZERO)
			LootTable.roll(self, potion_drop_chance, gear_drop_chance, loot_rarity_boost))
	state = State.DEAD
	current_attack = null
	collision_layer = 0
	_engaged = false
	Progreso.add_xp(xp_reward, global_position + Vector3.UP * 3.0)
	EventBus.boss_defeated.emit(boss_name)
	EventBus.notification_requested.emit("%s ha caído" % boss_name, 3.5)
	print("[Boss] %s derrotado" % boss_name)

	var tween := create_tween()
	if _anim_player and _anim_player.has_animation(ANIM_DEATH):
		_play(ANIM_DEATH, 1.0, true)
		tween.tween_interval(_anim_player.get_animation(ANIM_DEATH).length + 1.0)
	else:
		# Sin animación de muerte: el modelo se desploma.
		if _anim_player:
			_anim_player.pause()
		tween.tween_property(_model, "rotation:x", deg_to_rad(-85.0), 0.9).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		tween.tween_interval(1.5)
	tween.tween_property(_model, "position:y", -2.5, 2.5)
	tween.tween_callback(_model.hide)

	if respawn_after_death:
		_respawn_left = respawn_delay


# ---------------------------------------------------------------------------
# Partida guardada
# ---------------------------------------------------------------------------

## Lo llama Partida justo antes de guardar: apunta en Progreso.world_flags si el
## jefe está muerto y los segundos que le faltan para reaparecer (-1 = nunca).
func store_save_state() -> void:
	if save_flag.is_empty():
		return
	if state == State.DEAD:
		Progreso.world_flags[save_flag] = {
			"muerto": true,
			"reaparece_en": _respawn_left if respawn_after_death else -1.0,
		}
	else:
		Progreso.world_flags.erase(save_flag)


## Al construir el nivel tras "Continuar": si se guardó muerto, aparece ya muerto
## (sin cuerpo ni colisión) y reaparece cuando pase el tiempo que le quedaba.
## No emite boss_defeated, así que ni la barra ni la música se activan.
func _restore_saved_state() -> void:
	if save_flag.is_empty():
		return
	var saved: Variant = Progreso.world_flags.get(save_flag)
	if typeof(saved) != TYPE_DICTIONARY or not bool((saved as Dictionary).get("muerto", false)):
		return
	var left := float((saved as Dictionary).get("reaparece_en", -1.0))
	if respawn_after_death and left <= 0.0:
		return  # Ya le tocaba reaparecer: empieza vivo.
	state = State.DEAD
	current_attack = null
	_engaged = false
	collision_layer = 0
	velocity = Vector3.ZERO
	# Vida a cero sin emitir "died" (no da experiencia ni botín otra vez).
	health.current_health = 0.0
	if _anim_player:
		_anim_player.pause()
	_model.hide()
	_respawn_left = minf(left, respawn_delay) if respawn_after_death else -1.0
	print("[Boss] %s sigue derrotado (reaparece en %.0f s)" % [boss_name, maxf(_respawn_left, 0.0)])


func _respawn() -> void:
	global_transform = _spawn_transform
	velocity = Vector3.ZERO
	_model.rotation.x = 0.0
	_model.position.y = 0.0
	_model.show()
	collision_layer = _default_layer
	_reset_combat_state()
	health.reset()
	if _anim_player:
		_anim_player.play()
	_enter_state(State.IDLE)
	print("[Boss] %s ha vuelto a aparecer" % boss_name)
	EventBus.boss_respawned.emit(boss_name)


## Cuando el jugador reaparece, el jefe vuelve a su sitio y recupera la vida.
func _on_player_respawned() -> void:
	if state == State.DEAD:
		return
	global_transform = _spawn_transform
	velocity = Vector3.ZERO
	_disengage()
	_reset_combat_state()
	health.reset()
	_enter_state(State.IDLE)
