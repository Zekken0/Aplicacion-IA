class_name WaveArena
extends Node3D
## Sala de oleadas: al entrar el jugador se cierra el rastrillo de la entrada y salen
## monstruos en oleadas. Al acabar con todas se abren la entrada y el paso al jefe.
##
## - Si el jugador muere a mitad, los monstruos desaparecen y todo vuelve a empezar.
## - Se superan una sola vez: después los rastrillos quedan abiertos para siempre
##   (también al continuar una partida guardada, con Progreso.world_flags).
## - Los monstruos de las oleadas sueltan pociones más a menudo.
##
## Los puntos de aparición son los hijos [Marker3D]. Las oleadas son [EnemyWave].

enum Phase { READY, FIGHTING, CLEARED }

@export var waves: Array[EnemyWave] = []
@export var entrance_gate: Portcullis
@export var boss_gate: Portcullis
## Radio de la zona que inicia las oleadas al pisarla.
@export var trigger_radius: float = 5.0
@export var time_between_waves: float = 3.5
## Probabilidad de poción de los monstruos de las oleadas.
@export_range(0.0, 1.0, 0.01) var wave_potion_chance: float = 0.5
## Clave en Progreso.world_flags que recuerda que ya se superaron.
const CLEARED_FLAG := "oleadas_cueva"

var phase: Phase = Phase.READY
var current_wave: int = -1
var _alive: Array[Node] = []
var _spawn_points: Array[Marker3D] = []
var _busy: bool = false


func _ready() -> void:
	for c in get_children():
		if c is Marker3D:
			_spawn_points.append(c)
	var area := Area3D.new()
	area.name = "Activador"
	area.collision_layer = 0
	area.collision_mask = 2  # jugador
	area.monitorable = false
	var shape := SphereShape3D.new()
	shape.radius = trigger_radius
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position = Vector3.UP * 1.5
	area.add_child(col)
	add_child(area)
	area.body_entered.connect(_on_body_entered)
	EventBus.player_died.connect(_on_player_died)
	if bool(Progreso.world_flags.get(CLEARED_FLAG, false)):
		phase = Phase.CLEARED
		_set_gates(true, true)
	else:
		_set_gates(true, false)


func _on_body_entered(body: Node3D) -> void:
	if phase == Phase.READY and body.is_in_group("player"):
		_start()


func _start() -> void:
	phase = Phase.FIGHTING
	current_wave = -1
	_set_gates(false, false)
	EventBus.notification_requested.emit("¡El rastrillo se cierra a tu espalda!", 2.5)
	Registro.note("Oleadas: empiezan")
	_next_wave()


func _next_wave() -> void:
	if phase != Phase.FIGHTING:
		return
	current_wave += 1
	if current_wave >= waves.size():
		_finish()
		return
	_busy = true
	await get_tree().create_timer(time_between_waves if current_wave > 0 else 1.5, false).timeout
	_busy = false
	if phase != Phase.FIGHTING:
		return
	var wave := waves[current_wave]
	var title := wave.title if wave and not wave.title.is_empty() else "Oleada %d de %d" % [current_wave + 1, waves.size()]
	EventBus.notification_requested.emit(title, 2.5)
	Registro.note("Oleadas: %s" % title)
	if wave == null or wave.enemies.is_empty():
		_next_wave()
		return
	for i in wave.enemies.size():
		_spawn(wave.enemies[i], _spawn_points[i % _spawn_points.size()] if not _spawn_points.is_empty() else null, i)


func _spawn(scene: PackedScene, point: Marker3D, index: int) -> void:
	if scene == null:
		return
	var enemy := scene.instantiate() as Node3D
	if enemy == null:
		return
	# Dentro de la cueva: se apoyan en el suelo sin mirar al techo, cazan al momento
	# y no reaparecen.
	_set_if(enemy, "snap_from_height", 1.5)
	_set_if(enemy, "respawn_enabled", false)
	_set_if(enemy, "sense_radius", 40.0)
	_set_if(enemy, "detect_radius", 40.0)
	_set_if(enemy, "lose_radius", 60.0)
	_set_if(enemy, "leash_radius", 60.0)
	_set_if(enemy, "wander_radius", 1.0)
	_set_if(enemy, "potion_drop_chance", wave_potion_chance)
	var at := point.global_position if point else global_position
	at += Vector3(randf_range(-0.6, 0.6), 0.0, randf_range(-0.6, 0.6)) * float(index / maxi(_spawn_points.size(), 1))
	var yaw := (point.global_rotation.y if point else 0.0)
	enemy.transform = global_transform.affine_inverse() * Transform3D(Basis(Vector3.UP, yaw), at)
	add_child(enemy)
	_alive.append(enemy)
	var health := enemy.get_node_or_null("Health") as HealthComponent
	if health:
		health.died.connect(_on_enemy_died.bind(enemy), CONNECT_ONE_SHOT)
	Vfx.spawn(&"magic", at + Vector3.UP, Vector3.UP)
	Sfx.play_at(&"magic_chime", at + Vector3.UP, -4.0, 0.55)


func _set_if(obj: Object, prop: String, value: Variant) -> void:
	if prop in obj:
		obj.set(prop, value)


func _on_enemy_died(enemy: Node) -> void:
	_alive.erase(enemy)
	# El cuerpo se queda un rato y luego se libera.
	get_tree().create_timer(10.0, false).timeout.connect(func() -> void:
		if is_instance_valid(enemy):
			enemy.queue_free())
	if _alive.is_empty() and phase == Phase.FIGHTING and not _busy:
		if current_wave < waves.size() - 1:
			EventBus.notification_requested.emit("Oleada superada", 2.0)
		_next_wave()


func _finish() -> void:
	phase = Phase.CLEARED
	Progreso.world_flags[CLEARED_FLAG] = true
	_set_gates(true, true)
	Partida.save_game.call_deferred("oleadas superadas")
	EventBus.notification_requested.emit("Los rastrillos se alzan... el Devorador te espera.", 3.5)
	Registro.note("Oleadas: superadas")


func _on_player_died() -> void:
	if phase != Phase.FIGHTING:
		return
	_reset()


## Vuelve al estado inicial: sin monstruos, entrada abierta y paso al jefe cerrado.
func _reset() -> void:
	phase = Phase.READY
	current_wave = -1
	for e in _alive:
		if is_instance_valid(e):
			e.queue_free()
	_alive.clear()
	_set_gates(true, false)
	Registro.note("Oleadas: reiniciadas")


func _set_gates(entrance_open: bool, boss_open: bool) -> void:
	if entrance_gate:
		if entrance_open:
			entrance_gate.open()
		else:
			entrance_gate.close()
	if boss_gate:
		if boss_open:
			boss_gate.open()
		else:
			boss_gate.close()
