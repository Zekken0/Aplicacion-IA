extends Node
## Autoload "Registro": diario de la partida para averiguar de dónde vienen los cierres.
##
## Escribe en `user://registro/partida_actual.txt` (en Windows:
## %APPDATA%\Godot\app_userdata\RPG Medieval\registro\) y vacía el búfer en cada línea,
## así lo último que pasó queda guardado aunque el juego se cierre de golpe.
##
## - Cada 3 s apunta FPS, memoria, memoria de vídeo, nodos y objetos.
## - Apunta los sucesos del juego (menú, combate, efectos, muerte...).
## - Captura los errores y avisos de GDScript y del motor, con su traza.
## - Al arrancar, si la partida anterior no terminó con "FIN LIMPIO", la guarda como
##   `cierre_inesperado_<fecha>.txt` y avisa en pantalla.
## - F9 abre la carpeta de registros.

const DIR := "user://registro/"
const CURRENT := DIR + "partida_actual.txt"
const CLEAN_END := "=== FIN LIMPIO ==="
const HEARTBEAT := 3.0
const MAX_LINES := 6000
const KEEP_CRASH_FILES := 5
const ENGINE_LOG_LINES := 120

var _file: FileAccess
var _mutex := Mutex.new()
var _lines := 0
var _timer := 0.0
var _logger: _ErrorLogger
var _start_ms := 0
var _previous_crash := ""


## Recoge errores y avisos del motor y de los scripts (Godot 4.5+).
class _ErrorLogger extends Logger:
	var owner_log: WeakRef

	func _log_error(function: String, file: String, line: int, code: String, rationale: String,
			_editor_notify: bool, error_type: int, script_backtraces: Array[ScriptBacktrace]) -> void:
		var reg = owner_log.get_ref()
		if reg == null:
			return
		var kind := "ERROR"
		match error_type:
			Logger.ERROR_TYPE_WARNING: kind = "AVISO"
			Logger.ERROR_TYPE_SCRIPT: kind = "ERROR DE SCRIPT"
			Logger.ERROR_TYPE_SHADER: kind = "ERROR DE SHADER"
		var text := "%s: %s %s (%s:%d en %s)" % [kind, rationale, code, file, line, function]
		for bt in script_backtraces:
			if bt != null and not bt.is_empty():
				text += "\n" + bt.format(4)
		reg.write(text)

	func _log_message(_message: String, _error: bool) -> void:
		pass


func _enter_tree() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_start_ms = Time.get_ticks_msec()
	DirAccess.make_dir_recursive_absolute(DIR)
	_rescue_previous_session()
	_file = FileAccess.open(CURRENT, FileAccess.WRITE)
	_write_header()
	if ClassDB.class_exists(&"Logger"):
		_logger = _ErrorLogger.new()
		_logger.owner_log = weakref(self)
		OS.add_logger(_logger)


func _ready() -> void:
	var bus := get_node_or_null(^"/root/EventBus")
	if bus:
		bus.player_died.connect(func() -> void: note("Jugador muerto"))
		bus.player_respawned.connect(func() -> void: note("Jugador reaparece"))
		bus.boss_engaged.connect(func(n: String, _c: float, _m: float) -> void: note("Combate con jefe: " + n))
		bus.boss_disengaged.connect(func() -> void: note("Jefe se retira"))
		bus.boss_defeated.connect(func(n: String) -> void: note("Jefe derrotado: " + n))
	if not _previous_crash.is_empty():
		note("La partida anterior no terminó bien: guardada como " + _previous_crash)
		# Desde el editor, parar con F8 también cuenta como cierre brusco: no avisar ahí.
		if not OS.has_feature("editor"):
			_notify_previous_crash.call_deferred()


func _process(_delta: float) -> void:
	# Tiempo real (no le afectan la pausa ni Engine.time_scale).
	var now := Time.get_ticks_msec() / 1000.0
	if now - _timer >= HEARTBEAT:
		_timer = now
		write("estado | %d FPS | %.1f ms | RAM %.0f MB | VRAM %.0f MB | nodos %d | objetos %d | dibujos %d" % [
			Engine.get_frames_per_second(),
			Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0,
			OS.get_static_memory_usage() / 1048576.0,
			Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0,
			Performance.get_monitor(Performance.OBJECT_NODE_COUNT),
			Performance.get_monitor(Performance.OBJECT_COUNT),
			Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		])


func _unhandled_key_input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key and key.pressed and not key.echo and key.keycode == KEY_F9:
		OS.shell_open(ProjectSettings.globalize_path(DIR))


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_PREDELETE:
		_close_clean()


func _exit_tree() -> void:
	_close_clean()


## Apunta un suceso del juego. Llamar como `Registro.note("texto")`.
func note(text: String) -> void:
	write(text)


## Escribe una línea con la hora y la vacía al disco al momento.
func write(text: String) -> void:
	_mutex.lock()
	if _file != null:
		var secs := (Time.get_ticks_msec() - _start_ms) / 1000.0
		_file.store_line("[%8.2f s] %s" % [secs, text])
		_file.flush()
		_lines += 1
		if _lines >= MAX_LINES:
			_rotate()
	_mutex.unlock()


func _write_header() -> void:
	if _file == null:
		return
	var info := Engine.get_version_info()
	_file.store_line("=== Partida iniciada %s ===" % Time.get_datetime_string_from_system(false, true))
	_file.store_line("Godot %s | %s %s | %s" % [info.get("string", "?"), OS.get_name(), OS.get_version(), OS.get_processor_name()])
	_file.store_line("GPU: %s (%s) | Driver: %s | Renderizador: %s" % [
		RenderingServer.get_video_adapter_name(), RenderingServer.get_video_adapter_vendor(),
		RenderingServer.get_video_adapter_api_version(),
		ProjectSettings.get_setting("rendering/renderer/rendering_method", "?")])
	_file.store_line("Pantalla: %s | Núcleos: %d | RAM total: %.0f MB" % [
		str(DisplayServer.screen_get_size()), OS.get_processor_count(),
		float(OS.get_memory_info().get("physical", 0)) / 1048576.0])
	_file.flush()


## Si la partida anterior no cerró bien, la guarda aparte para no pisarla.
func _rescue_previous_session() -> void:
	if not FileAccess.file_exists(CURRENT):
		return
	var text := FileAccess.get_file_as_string(CURRENT)
	if text.is_empty() or text.contains(CLEAN_END):
		return
	var stamp := Time.get_datetime_string_from_system(false, true).replace(":", "-").replace(" ", "_")
	_previous_crash = "cierre_inesperado_%s.txt" % stamp
	DirAccess.rename_absolute(CURRENT, DIR + _previous_crash)
	_append_engine_log(DIR + _previous_crash)
	_trim_old_crash_files()


## Añade al registro del cierre el final del log del propio motor de esa partida.
## Si Godot se cae por dentro (fallo nativo, la GPU se pierde...), el motivo y la traza
## del motor solo quedan ahí. Al arrancar, Godot renombra el log anterior a
## godot<fecha>.log, así que el más reciente de esos es el de la partida que se cayó.
func _append_engine_log(target: String) -> void:
	var log_path := String(ProjectSettings.get_setting("debug/file_logging/log_path", "user://logs/godot.log"))
	var log_dir := log_path.get_base_dir() + "/"
	var base := log_path.get_file().get_basename()
	var rotated: Array[String] = []
	for f in DirAccess.get_files_at(log_dir):
		if f.begins_with(base) and f != log_path.get_file() and f.ends_with(".log"):
			rotated.append(f)
	if rotated.is_empty():
		return
	rotated.sort()
	var lines := FileAccess.get_file_as_string(log_dir + rotated[-1]).split("\n")
	var out := FileAccess.open(target, FileAccess.READ_WRITE)
	if out == null:
		return
	out.seek_end()
	out.store_line("")
	out.store_line("=== Final del log del motor (%s) ===" % rotated[-1])
	for i in range(maxi(0, lines.size() - ENGINE_LOG_LINES), lines.size()):
		out.store_line(lines[i])
	out.close()


func _trim_old_crash_files() -> void:
	var files: Array[String] = []
	for f in DirAccess.get_files_at(DIR):
		if f.begins_with("cierre_inesperado_"):
			files.append(f)
	files.sort()
	while files.size() > KEEP_CRASH_FILES:
		DirAccess.remove_absolute(DIR + files.pop_front())


func _rotate() -> void:
	# Ya bajo el mutex. Guarda la parte anterior y sigue en un archivo nuevo.
	_file.store_line("--- continúa en un archivo nuevo ---")
	_file.close()
	DirAccess.rename_absolute(CURRENT, DIR + "partida_actual_anterior.txt")
	_file = FileAccess.open(CURRENT, FileAccess.WRITE)
	_lines = 0
	_write_header()


func _close_clean() -> void:
	_mutex.lock()
	if _file != null:
		_file.store_line(CLEAN_END)
		_file.close()
		_file = null
	_mutex.unlock()


func _notify_previous_crash() -> void:
	var bus := get_node_or_null(^"/root/EventBus")
	if bus:
		bus.notification_requested.emit("La última partida se cerró de golpe. Registro guardado (F9 abre la carpeta).", 6.0)
