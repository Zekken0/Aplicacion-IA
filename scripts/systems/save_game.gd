extends Node
## Partida guardada (Autoload "Partida").
##
## - Guarda sola cada [constant AUTOSAVE_INTERVAL] segundos mientras juegas, al
##   subir de nivel, al superar las oleadas, al vencer al jefe, al salir al título,
##   al cerrar el juego y cuando el móvil manda la app a segundo plano.
## - En la pantalla de título, "Continuar" carga el archivo: primero el inventario y
##   el progreso (antes de construir el nivel) y, cuando el nivel está listo, la
##   posición, la vida y la estamina del jugador ([method apply_to_level]).
##
## Se guarda en JSON en user://partida.json (en Windows:
## %APPDATA%\Godot\app_userdata\<proyecto>\partida.json). Primero se escribe un archivo
## temporal y luego se renombra, para que un cierre a mitad no deje la partida rota.

signal saved

const SAVE_PATH := "user://partida.json"
const TMP_PATH := "user://partida.json.tmp"
const VERSION := 1
## Segundos entre guardados automáticos.
const AUTOSAVE_INTERVAL := 300.0

## Datos leídos al pulsar "Continuar", pendientes de aplicar al jugador.
var _pending: Dictionary = {}
var _timer: Timer
var _last_save_msec: int = -100000


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_timer = Timer.new()
	_timer.wait_time = AUTOSAVE_INTERVAL
	_timer.autostart = true
	# Con el juego en pausa (menú abierto) el reloj no corre.
	_timer.process_mode = Node.PROCESS_MODE_PAUSABLE
	_timer.timeout.connect(func() -> void: save_game("automático", true))
	add_child(_timer)
	var progreso := get_node_or_null(^"/root/Progreso")
	if progreso:
		progreso.leveled_up.connect(func(_l: int, _p: int) -> void: save_game.call_deferred("nivel"))
	EventBus.boss_defeated.connect(func(_n: String) -> void: save_game.call_deferred("jefe vencido"))
	var ajustes := get_node_or_null(^"/root/Ajustes")
	if ajustes and ajustes.has_signal("app_paused"):
		ajustes.app_paused.connect(func() -> void: save_game("segundo plano"))


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		save_game("cierre")


func has_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)


## Resumen para la pantalla de título: "Nivel 4 · 12/12 18:30" ("" si no hay).
func describe_save() -> String:
	var d := _read()
	if d.is_empty():
		return ""
	var lvl := int((d.get("progreso", {}) as Dictionary).get("level", 1))
	return "Nivel %d · %s" % [lvl, str(d.get("fecha", ""))]


func delete_save() -> void:
	if has_save():
		DirAccess.remove_absolute(ProjectSettings.globalize_path(SAVE_PATH))
	_pending = {}


## El jugador en la escena (o null si no hay partida en curso).
func _player() -> Node3D:
	var tree := get_tree()
	return tree.get_first_node_in_group("player") as Node3D if tree else null


## Guarda la partida. No hace nada si no hay jugador o está muerto.
func save_game(reason: String = "", announce: bool = false) -> bool:
	var player := _player()
	if player == null or not player.is_inside_tree() or bool(player.get("is_dead")):
		return false
	# Varios avisos casi a la vez (por ejemplo, cerrar y pausar): basta con uno.
	if Time.get_ticks_msec() - _last_save_msec < 1500 and reason != "salir al título":
		return true
	var health := player.get("health") as HealthComponent
	var head := player.get_node_or_null(^"Head") as Node3D
	var p := player.global_position
	# Los jefes apuntan en Progreso.world_flags si están muertos y cuánto les falta.
	get_tree().call_group("jefe", "store_save_state")
	var data := {
		"version": VERSION,
		"fecha": _now_text(),
		"jugador": {
			"pos": [p.x, p.y, p.z],
			"yaw": player.rotation.y,
			"pitch": head.rotation.x if head else 0.0,
			"vida": health.current_health if health else 100.0,
			"estamina": float(player.get("stamina")),
		},
		"progreso": Progreso.to_dict(),
		"inventario": InventoryManager.to_dict(),
	}
	var f := FileAccess.open(TMP_PATH, FileAccess.WRITE)
	if f == null:
		push_warning("[Partida] No se pudo escribir %s (%s)" % [TMP_PATH, FileAccess.get_open_error()])
		return false
	f.store_string(JSON.stringify(data, "\t"))
	f.close()
	var err := DirAccess.rename_absolute(ProjectSettings.globalize_path(TMP_PATH), ProjectSettings.globalize_path(SAVE_PATH))
	if err != OK:
		push_warning("[Partida] No se pudo renombrar el guardado (%s)" % error_string(err))
		return false
	_last_save_msec = Time.get_ticks_msec()
	_timer.start()
	Registro.note("Partida guardada (%s)" % reason)
	if announce:
		EventBus.notification_requested.emit("Partida guardada", 1.4)
	saved.emit()
	return true


## "Continuar": carga inventario y progreso ya, y deja pendiente lo del jugador.
func load_game() -> bool:
	var d := _read()
	if d.is_empty():
		return false
	Progreso.from_dict(d.get("progreso", {}))
	InventoryManager.from_dict(d.get("inventario", {}))
	_pending = d.get("jugador", {})
	Registro.note("Partida cargada (nivel %d)" % Progreso.level)
	return true


## Partida nueva: borra el progreso en memoria (el archivo se sobrescribe al guardar).
func new_game() -> void:
	_pending = {}
	Progreso.reset()
	InventoryManager.new_game()


## Lo llama la pantalla de carga con el nivel ya construido.
func apply_to_level(_level: Node) -> void:
	if _pending.is_empty():
		_timer.start()
		return
	var player := _player()
	if player == null:
		return
	var pos: Array = _pending.get("pos", [])
	if pos.size() == 3:
		player.global_position = Vector3(float(pos[0]), float(pos[1]) + 0.05, float(pos[2]))
	var yaw := float(_pending.get("yaw", player.rotation.y))
	player.rotation.y = yaw
	for prop in ["_yaw", "_target_yaw"]:
		if prop in player:
			player.set(prop, yaw)
	var pitch := float(_pending.get("pitch", 0.0))
	var head := player.get_node_or_null(^"Head") as Node3D
	if head:
		head.rotation.x = pitch
	if "_target_pitch" in player:
		player.set("_target_pitch", pitch)
	var health := player.get("health") as HealthComponent
	if health:
		health.current_health = clampf(float(_pending.get("vida", health.max_health)), 1.0, health.max_health)
		health.health_changed.emit(health.current_health, health.max_health)
	if "stamina" in player:
		player.set("stamina", clampf(float(_pending.get("estamina", 100.0)), 0.0, float(player.get("max_stamina"))))
	_pending = {}
	_timer.start()


## Fecha corta para la pantalla de título: "14/12 18:30".
func _now_text() -> String:
	var t := Time.get_datetime_dict_from_system()
	return "%02d/%02d %02d:%02d" % [t.day, t.month, t.hour, t.minute]


func _read() -> Dictionary:
	if not has_save():
		return {}
	var text := FileAccess.get_file_as_string(SAVE_PATH)
	var parsed: Variant = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		push_warning("[Partida] El archivo de guardado está dañado.")
		return {}
	return parsed
