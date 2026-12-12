extends CanvasLayer
## HUD minimalista de depuración.
##
## - Mira central (cambia de color al apuntar a un interactuable).
## - Estadísticas arriba a la izquierda: FPS, ms por frame, draw calls,
##   velocidad, estamina y estado del jugador.
## - Texto contextual "[E] ..." cuando hay algo interactuable delante.
## - Mensajes temporales solicitados mediante EventBus.

## Cada cuántos segundos se refrescan los textos (evita crear strings cada frame).
@export_range(0.02, 1.0, 0.01) var refresh_interval: float = 0.1
@export var crosshair_color: Color = Color(1, 1, 1, 0.85)
@export var crosshair_target_color: Color = Color(1.0, 0.78, 0.35, 1.0)

@onready var _fps_label: Label = %FPSLabel
@onready var _stats_label: Label = %StatsLabel
@onready var _crosshair: Control = %Crosshair
@onready var _prompt_label: Label = %PromptLabel
@onready var _message_label: Label = %MessageLabel

var _player: PlayerController
var _refresh_timer: float = 0.0
var _interact_key: String = "E"
var _message_tween: Tween


func _ready() -> void:
	_prompt_label.hide()
	_message_label.modulate.a = 0.0
	_crosshair.modulate = crosshair_color
	_interact_key = _get_action_key_label(&"interact")
	EventBus.interaction_prompt_changed.connect(_on_interaction_prompt_changed)
	EventBus.notification_requested.connect(_on_notification_requested)


func _process(delta: float) -> void:
	_refresh_timer -= delta
	if _refresh_timer > 0.0:
		return
	_refresh_timer = refresh_interval
	_update_stats()


func _update_stats() -> void:
	var fps := Engine.get_frames_per_second()
	_fps_label.text = "FPS: %d  (%.2f ms)" % [fps, 1000.0 / maxf(fps, 1.0)]
	if fps >= 60.0:
		_fps_label.modulate = Color(0.55, 1.0, 0.55)
	elif fps >= 30.0:
		_fps_label.modulate = Color(1.0, 0.85, 0.4)
	else:
		_fps_label.modulate = Color(1.0, 0.45, 0.4)

	var draw_calls := int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))

	# Búsqueda perezosa del jugador (el HUD puede inicializarse antes que él).
	if not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player") as PlayerController
	if _player == null:
		_stats_label.text = "Draw calls: %d\n(sin jugador)" % draw_calls
		return

	var state := "Aire"
	if _player.is_on_floor():
		if _player.is_crouching:
			state = "Agachado"
		elif _player.is_sprinting:
			state = "Corriendo"
		else:
			state = "Suelo"
	if _player.is_exhausted:
		state += " (agotado)"

	_stats_label.text = "Draw calls: %d\nVelocidad: %.2f m/s\nEstamina: %d / %d\nEstado: %s" % [
		draw_calls,
		_player.get_horizontal_speed(),
		roundi(_player.stamina),
		roundi(_player.max_stamina),
		state,
	]


func _on_interaction_prompt_changed(prompt: String) -> void:
	var has_target := not prompt.is_empty()
	_prompt_label.visible = has_target
	_crosshair.modulate = crosshair_target_color if has_target else crosshair_color
	if has_target:
		_prompt_label.text = "[%s] %s" % [_interact_key, prompt]


func _on_notification_requested(text: String, duration: float) -> void:
	_message_label.text = text
	if _message_tween and _message_tween.is_valid():
		_message_tween.kill()
	_message_tween = create_tween()
	_message_tween.tween_property(_message_label, "modulate:a", 1.0, 0.15)
	_message_tween.tween_interval(duration)
	_message_tween.tween_property(_message_label, "modulate:a", 0.0, 0.5)


## Devuelve el nombre de la tecla asignada a una acción, según la distribución del teclado.
func _get_action_key_label(action: StringName) -> String:
	for event in InputMap.action_get_events(action):
		if event is InputEventKey:
			var key_event := event as InputEventKey
			var code := key_event.keycode
			if code == KEY_NONE and DisplayServer.get_name() != "headless":
				code = DisplayServer.keyboard_get_keycode_from_physical(key_event.physical_keycode)
			if code == KEY_NONE:
				code = key_event.physical_keycode
			return OS.get_keycode_string(code)
	return "?"
