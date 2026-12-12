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
## Mixamo, "sin skin") y se añaden al AnimationPlayer del modelo en una
## biblioteca "boss": idle, walk y attack.
##
## Máquina de estados: IDLE -> CHASE -> ATTACK -> CHASE ... -> RETURN / DEAD.

enum State { IDLE, CHASE, ATTACK, RETURN, DEAD }

const ANIM_LIBRARY := &"boss"
const ANIM_IDLE := &"boss/idle"
const ANIM_WALK := &"boss/walk"
const ANIM_ATTACK := &"boss/attack"

# ---------------------------------------------------------------------------
# Parámetros exportados
# ---------------------------------------------------------------------------

@export var boss_name: String = "Maw, el Devorador"

@export_group("Animaciones")
## Escena con la animación de caminar (p. ej. FBX de Mixamo sin skin).
@export var walk_animation_source: PackedScene
## Escena con la animación de ataque.
@export var attack_animation_source: PackedScene
## Nombre de la animación dentro de esas escenas (Mixamo usa "mixamo_com").
## Si no existe, se usa la primera que haya.
@export var source_animation_name: StringName = &"mixamo_com"
## Velocidad (m/s) a la que la animación de caminar no "patina" con speed_scale = 1.
@export var walk_anim_reference_speed: float = 1.2
## Elimina el desplazamiento horizontal de la cadera (root motion) para animar en el sitio.
@export var strip_root_motion: bool = true
## Hueso raíz cuyo desplazamiento se elimina.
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

@export_group("Ataque")
## Distancia a la que empieza el ataque.
@export var attack_range: float = 2.6
## Alcance real del golpe en el momento del impacto (algo mayor: el brazo barre).
@export var attack_hit_range: float = 3.3
## Semiángulo del barrido frontal en grados.
@export_range(10.0, 180.0, 1.0) var attack_hit_angle: float = 75.0
@export var attack_damage: float = 25.0
## Momento del impacto dentro de la animación (s, a velocidad 1).
@export var attack_hit_time: float = 0.9
## Pausa entre ataques (s).
@export var attack_cooldown: float = 1.5
## Fracción de la velocidad de giro mantenida durante la preparación del golpe.
@export_range(0.0, 1.0, 0.05) var attack_windup_tracking: float = 0.35

@export_group("Fase 2 (furia)")
## Porcentaje de vida por debajo del cual se enfurece (0 = sin fase 2).
@export_range(0.0, 1.0, 0.05) var enrage_threshold: float = 0.5
@export var enrage_speed_multiplier: float = 1.3
@export var enrage_anim_multiplier: float = 1.2
@export var enrage_cooldown_multiplier: float = 0.6

@export_group("Muerte")
## Para pruebas: el jefe vuelve a aparecer tras morir.
@export var respawn_after_death: bool = true
@export var respawn_delay: float = 8.0

@export_group("Efectos")
@export var hit_flash_color: Color = Color(1.0, 0.25, 0.15, 0.45)

# ---------------------------------------------------------------------------
# Referencias y estado
# ---------------------------------------------------------------------------

@onready var health: HealthComponent = $Health
@onready var _model: Node3D = $Model

var state: State = State.IDLE
var is_enraged: bool = false

var _anim_player: AnimationPlayer
var _meshes: Array[MeshInstance3D] = []
var _flash_material: StandardMaterial3D
var _flash_tween: Tween

var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _player: Node3D
var _spawn_transform: Transform3D
var _default_layer: int
var _engaged: bool = false

var _attack_elapsed: float = 0.0
var _attack_hit_done: bool = false
var _attack_duration: float = 0.0
var _cooldown_timer: float = 0.0
var _anim_speed_mult: float = 1.0
var _speed_mult: float = 1.0

var _sight_query: PhysicsRayQueryParameters3D
var _sight_timer: float = 0.0
var _has_line_of_sight: bool = false
var _time_without_sight: float = 0.0

## Caché compartida de animaciones ya extraídas (por ruta de recurso).
static var _animation_cache: Dictionary = {}


func _ready() -> void:
	add_to_group("enemy")
	_spawn_transform = global_transform
	_default_layer = collision_layer

	_anim_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if _anim_player == null:
		push_error("[Boss] El modelo no tiene AnimationPlayer.")
	else:
		_setup_animations()

	for node in _model.find_children("*", "MeshInstance3D", true, false):
		_meshes.append(node as MeshInstance3D)
	_bind_meshes_to_skeleton()
	_flash_material = StandardMaterial3D.new()
	_flash_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_flash_material.albedo_color = Color(hit_flash_color, 0.0)

	# Rayo de visión: solo la capa Mundo bloquea.
	_sight_query = PhysicsRayQueryParameters3D.create(Vector3.ZERO, Vector3.FORWARD, 1, [get_rid()])

	health.damaged.connect(_on_damaged)
	health.died.connect(_on_died)
	EventBus.player_respawned.connect(_on_player_respawned)

	_enter_state(State.IDLE)


# ---------------------------------------------------------------------------
# Animaciones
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
	var walk := _get_source_animation(walk_animation_source)
	var attack := _get_source_animation(attack_animation_source)
	if walk:
		walk.loop_mode = Animation.LOOP_LINEAR
		library.add_animation(&"walk", walk)
	if attack:
		attack.loop_mode = Animation.LOOP_NONE
		library.add_animation(&"attack", attack)
		_attack_duration = attack.length
		# Sin animación de reposo: usamos la pose inicial del ataque (guardia).
		library.add_animation(&"idle", _make_pose_animation(attack))
	if _anim_player.has_animation_library(ANIM_LIBRARY):
		_anim_player.remove_animation_library(ANIM_LIBRARY)
	_anim_player.add_animation_library(ANIM_LIBRARY, library)


## Extrae (y cachea) la animación de una escena importada.
func _get_source_animation(scene: PackedScene) -> Animation:
	if scene == null:
		return null
	var key := scene.resource_path
	if _animation_cache.has(key):
		return _animation_cache[key]

	var instance := scene.instantiate()
	var player := instance.find_child("AnimationPlayer", true, false) as AnimationPlayer
	var anim: Animation = null
	if player:
		if player.has_animation(source_animation_name):
			anim = player.get_animation(source_animation_name)
		elif not player.get_animation_list().is_empty():
			anim = player.get_animation(player.get_animation_list()[0])
	instance.free()
	if anim == null:
		push_warning("[Boss] No se encontró animación en %s" % key)
		return null

	anim = anim.duplicate(true) as Animation
	if strip_root_motion:
		_strip_horizontal_root_motion(anim)
	_animation_cache[key] = anim
	return anim


## Fija la X/Z de la cadera en su valor inicial para que el modelo no se desplace.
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
	pose.loop_mode = Animation.LOOP_LINEAR
	return pose


func _play(anim_name: StringName, speed: float = 1.0) -> void:
	if _anim_player == null or not _anim_player.has_animation(anim_name):
		return
	if _anim_player.current_animation == anim_name and anim_name != ANIM_ATTACK:
		_anim_player.speed_scale = speed
		return
	_anim_player.speed_scale = speed
	_anim_player.play(anim_name, blend_time)
	if anim_name == ANIM_ATTACK:
		_anim_player.seek(0.0, true)


# ---------------------------------------------------------------------------
# Bucle principal
# ---------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= _gravity * delta
	else:
		velocity.y = 0.0

	if state == State.DEAD:
		velocity.x = 0.0
		velocity.z = 0.0
		move_and_slide()
		return

	_cooldown_timer = maxf(_cooldown_timer - delta, 0.0)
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

	move_and_slide()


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

	var facing := _forward().angle_to(to_player.normalized()) if distance > 0.01 else 0.0
	if distance <= attack_range and _cooldown_timer <= 0.0 and facing < deg_to_rad(30.0):
		_enter_state(State.ATTACK)
		return

	if distance > attack_range * 0.85:
		_move_forward(walk_speed * _speed_mult)
	else:
		_stop_horizontal()
		_play(ANIM_IDLE)


func _state_attack(delta: float) -> void:
	_stop_horizontal()
	var anim_speed := _anim_speed_mult
	_attack_elapsed += delta * anim_speed

	# Durante la preparación sigue un poco al jugador; tras el golpe queda comprometido.
	if not _attack_hit_done and _player_is_valid():
		var to_player := _flat(_player.global_position - global_position)
		_turn_towards(to_player, turn_speed * attack_windup_tracking, delta)

	if not _attack_hit_done and _attack_elapsed >= attack_hit_time:
		_attack_hit_done = true
		_resolve_attack_hit()

	if _attack_elapsed >= _attack_duration:
		_cooldown_timer = attack_cooldown * (enrage_cooldown_multiplier if is_enraged else 1.0)
		_enter_state(State.CHASE)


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


func _enter_state(new_state: State) -> void:
	state = new_state
	match new_state:
		State.IDLE:
			_play(ANIM_IDLE)
		State.CHASE:
			_play(ANIM_WALK, _walk_anim_speed())
		State.ATTACK:
			_attack_elapsed = 0.0
			_attack_hit_done = false
			_play(ANIM_ATTACK, _anim_speed_mult)
		State.RETURN:
			_play(ANIM_WALK, walk_speed / walk_anim_reference_speed)
		State.DEAD:
			if _anim_player:
				_anim_player.pause()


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

## Barrido frontal: daña al jugador si está dentro del alcance y del ángulo.
func _resolve_attack_hit() -> void:
	if not _player_is_valid():
		return
	var offset := _player.global_position - global_position
	if absf(offset.y) > 2.5:
		return
	var flat := _flat(offset)
	if flat.length() > attack_hit_range:
		return
	if flat.length() > 0.01 and _forward().angle_to(flat.normalized()) > deg_to_rad(attack_hit_angle):
		return
	if _player.has_method("take_damage"):
		_player.take_damage(attack_damage, self)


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


func _enrage() -> void:
	is_enraged = true
	_speed_mult = enrage_speed_multiplier
	_anim_speed_mult = enrage_anim_multiplier
	EventBus.notification_requested.emit("¡%s se enfurece!" % boss_name, 2.5)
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
	_reset_enrage()
	EventBus.boss_disengaged.emit()


func _reset_enrage() -> void:
	is_enraged = false
	_speed_mult = 1.0
	_anim_speed_mult = 1.0


func _on_died() -> void:
	_enter_state(State.DEAD)
	collision_layer = 0
	_engaged = false
	EventBus.boss_defeated.emit(boss_name)
	EventBus.notification_requested.emit("%s ha caído" % boss_name, 3.5)
	print("[Boss] %s derrotado" % boss_name)

	# Sin animación de muerte: el modelo se desploma y se hunde en el suelo.
	var tween := create_tween()
	tween.tween_property(_model, "rotation:x", deg_to_rad(-85.0), 0.9).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tween.tween_interval(1.5)
	tween.tween_property(_model, "position:y", -2.5, 2.5)
	tween.tween_callback(_model.hide)

	if respawn_after_death:
		await get_tree().create_timer(respawn_delay).timeout
		_respawn()


func _respawn() -> void:
	global_transform = _spawn_transform
	velocity = Vector3.ZERO
	_model.rotation.x = 0.0
	_model.position.y = 0.0
	_model.show()
	collision_layer = _default_layer
	_cooldown_timer = 0.0
	_reset_enrage()
	health.reset()
	if _anim_player:
		_anim_player.play()
	_enter_state(State.IDLE)
	print("[Boss] %s ha vuelto a aparecer" % boss_name)


## Cuando el jugador reaparece, el jefe vuelve a su sitio y recupera la vida.
func _on_player_respawned() -> void:
	if state == State.DEAD:
		return
	global_transform = _spawn_transform
	velocity = Vector3.ZERO
	_cooldown_timer = 0.0
	_disengage()
	_reset_enrage()
	health.reset()
	_enter_state(State.IDLE)
