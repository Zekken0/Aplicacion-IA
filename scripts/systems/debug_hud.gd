extends CanvasLayer
## HUD minimalista de pruebas.
##
## - Mira central (dorada al apuntar a un interactuable, destello rojo al acertar un golpe).
## - Estadísticas arriba a la izquierda: FPS, ms por frame, draw calls, velocidad y estado.
## - Barras de vida y estamina del jugador (abajo a la izquierda).
## - Barra del jefe (arriba, centrada) solo durante el combate.
## - Texto "[E] ..." al mirar un interactuable y mensajes temporales vía EventBus.

## Cada cuántos segundos se refrescan los textos (evita crear strings cada frame).
@export_range(0.02, 1.0, 0.01) var refresh_interval: float = 0.1
@export var crosshair_color: Color = Color(1, 1, 1, 0.85)
@export var crosshair_target_color: Color = Color(1.0, 0.78, 0.35, 1.0)
@export var crosshair_hit_color: Color = Color(1.0, 0.25, 0.2, 1.0)

@onready var _fps_label: Label = %FPSLabel
@onready var _stats_label: Label = %StatsLabel
@onready var _crosshair: Control = %Crosshair
@onready var _prompt_label: Label = %PromptLabel
@onready var _message_label: Label = %MessageLabel
var _potion_label: Label
var _potion_box: Control
@onready var _health_bar: ProgressBar = %HealthBar
@onready var _stamina_bar: ProgressBar = %StaminaBar
@onready var _boss_panel: Control = %BossPanel
@onready var _boss_name_label: Label = %BossName
@onready var _boss_bar: ProgressBar = %BossBar
@onready var _damage_flash: ColorRect = %DamageFlash
@onready var _death_label: Label = %DeathLabel

var _player: PlayerController
var _refresh_timer: float = 0.0
var _interact_key: String = "E"
var _has_interact_target: bool = false
var _message_tween: Tween
var _flash_tween: Tween
var _hit_tween: Tween
var _level_label: Label
var _points_label: Label
var _xp_bar: ProgressBar
var _xp_popup: Label
var _xp_popup_tween: Tween
var _xp_popup_total: float = 0.0


func _ready() -> void:
	_prompt_label.hide()
	_boss_panel.hide()
	_death_label.hide()
	_message_label.modulate.a = 0.0
	_damage_flash.color.a = 0.0
	_crosshair.modulate = crosshair_color
	_interact_key = _get_action_key_label(&"interact")

	EventBus.interaction_prompt_changed.connect(_on_interaction_prompt_changed)
	EventBus.notification_requested.connect(_on_notification_requested)
	EventBus.player_health_changed.connect(_on_player_health_changed)
	EventBus.player_damaged.connect(_on_player_damaged)
	EventBus.player_died.connect(_on_player_died)
	EventBus.player_respawned.connect(_on_player_respawned)
	EventBus.hit_confirmed.connect(_on_hit_confirmed)
	EventBus.boss_engaged.connect(_on_boss_engaged)
	EventBus.boss_health_changed.connect(_on_boss_health_changed)
	EventBus.boss_disengaged.connect(_boss_panel.hide)
	EventBus.boss_defeated.connect(_on_boss_defeated)
	_build_potion_counter()
	_build_xp_bar()
	_apply_touch_layout()
	Ajustes.changed.connect(_apply_settings)
	_apply_settings()


## En táctil las barras suben arriba a la izquierda (abajo está el joystick), el
## contador de pociones va en su botón y el texto de interactuar en el botón de la mano.
func _apply_touch_layout() -> void:
	if not Ajustes.is_touch():
		return
	var bars := get_node_or_null(^"Root/PlayerBars") as Control
	if bars:
		bars.set_anchors_preset(Control.PRESET_TOP_LEFT)
		bars.offset_left = 24.0
		bars.offset_top = 24.0
		bars.offset_right = 344.0
		bars.offset_bottom = 70.0
		bars.grow_vertical = Control.GROW_DIRECTION_END
		var stats := get_node_or_null(^"Root/Stats") as Control
		if stats:
			stats.offset_top = 110.0
			stats.offset_bottom = 230.0
			stats.offset_left = 24.0
	if _potion_box:
		_potion_box.hide()


func _apply_settings() -> void:
	var stats := get_node_or_null(^"Root/Stats") as Control
	if stats:
		stats.visible = bool(Ajustes.get_value("mostrar_fps"))


## Contador de pociones sobre las barras: icono, cantidad y tecla para beber.
func _build_potion_counter() -> void:
	var bars := get_node_or_null(^"Root/PlayerBars") as Control
	if bars == null:
		return
	var box := HBoxContainer.new()
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_theme_constant_override("separation", 6)
	box.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	box.offset_left = bars.offset_left
	box.offset_top = bars.offset_top - 40.0
	box.offset_bottom = bars.offset_top - 6.0
	box.offset_right = bars.offset_left + 160.0
	bars.get_parent().add_child(box)
	var icon := TextureRect.new()
	icon.texture = load("res://assets/ui/items/pocion_sangre.png")
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.custom_minimum_size = Vector2(32, 32)
	box.add_child(icon)
	_potion_label = Label.new()
	_potion_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	_potion_label.add_theme_font_size_override("font_size", 18)
	_potion_label.add_theme_color_override("font_color", UIStyle.PARCHMENT)
	_potion_label.add_theme_constant_override("outline_size", 4)
	_potion_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	box.add_child(_potion_label)
	_potion_box = box
	InventoryManager.inventory_changed.connect(_update_potion_counter)
	_update_potion_counter()


## Nivel y barra de experiencia encima de la vida, y "+X exp" bajo la mira.
func _build_xp_bar() -> void:
	var bars := get_node_or_null(^"Root/PlayerBars") as Container
	if bars == null:
		return
	var row := HBoxContainer.new()
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_theme_constant_override("separation", 8)
	_level_label = Label.new()
	_level_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	_level_label.add_theme_font_size_override("font_size", 17)
	_level_label.add_theme_color_override("font_color", UIStyle.GOLD)
	_level_label.add_theme_constant_override("outline_size", 4)
	_level_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	row.add_child(_level_label)
	_xp_bar = ProgressBar.new()
	_xp_bar.show_percentage = false
	_xp_bar.custom_minimum_size = Vector2(0, 5)
	_xp_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_xp_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_xp_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.05, 0.04, 0.03, 0.75)
	bg.border_color = Color(0.45, 0.35, 0.2, 0.8)
	bg.set_border_width_all(1)
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color(0.85, 0.66, 0.28)
	_xp_bar.add_theme_stylebox_override("background", bg)
	_xp_bar.add_theme_stylebox_override("fill", fill)
	row.add_child(_xp_bar)
	_points_label = Label.new()
	_points_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	_points_label.add_theme_font_size_override("font_size", 15)
	_points_label.add_theme_color_override("font_color", Color(0.75, 0.55, 1.0))
	_points_label.add_theme_constant_override("outline_size", 4)
	_points_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	row.add_child(_points_label)
	bars.add_child(row)
	bars.move_child(row, 0)

	_xp_popup = Label.new()
	_xp_popup.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_xp_popup.set_anchors_preset(Control.PRESET_CENTER)
	_xp_popup.position = Vector2(-120, 34)
	_xp_popup.size = Vector2(240, 30)
	_xp_popup.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	_xp_popup.add_theme_font_size_override("font_size", 20)
	_xp_popup.add_theme_color_override("font_color", UIStyle.GOLD)
	_xp_popup.add_theme_constant_override("outline_size", 5)
	_xp_popup.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
	_xp_popup.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_xp_popup.modulate.a = 0.0
	$Root.add_child(_xp_popup)

	Progreso.xp_changed.connect(_on_xp_changed)
	Progreso.points_changed.connect(_on_points_changed)
	Progreso.leveled_up.connect(_on_leveled_up)
	EventBus.xp_gained.connect(_on_xp_gained)
	_on_xp_changed(Progreso.level, Progreso.xp, Progreso.xp_needed())
	_on_points_changed(Progreso.points)


func _on_xp_changed(level: int, xp: float, needed: float) -> void:
	if _level_label == null:
		return
	_level_label.text = "Nv. %d" % level
	_xp_bar.max_value = maxf(needed, 1.0)
	_xp_bar.value = xp if level < Progreso.MAX_LEVEL else needed


func _on_points_changed(points: int) -> void:
	if _points_label:
		_points_label.text = "+%d" % points if points > 0 else ""
		_points_label.tooltip_text = "Puntos de competencia sin gastar"


func _on_xp_gained(amount: float, _at: Vector3) -> void:
	if _xp_popup == null:
		return
	# Varias muertes seguidas se suman en el mismo texto.
	_xp_popup_total = (_xp_popup_total if _xp_popup.modulate.a > 0.05 else 0.0) + amount
	_xp_popup.text = "+%d exp" % roundi(_xp_popup_total)
	if _xp_popup_tween and _xp_popup_tween.is_valid():
		_xp_popup_tween.kill()
	_xp_popup_tween = create_tween()
	_xp_popup_tween.tween_property(_xp_popup, "modulate:a", 1.0, 0.12)
	_xp_popup_tween.tween_interval(1.4)
	_xp_popup_tween.tween_property(_xp_popup, "modulate:a", 0.0, 0.6)


func _on_leveled_up(level: int, points: int) -> void:
	_on_notification_requested("¡Nivel %d!  Tienes %d punto%s de competencia: gástalos en el pedestal de la aldea."
			% [level, points, "" if points == 1 else "s"], 4.0)
	Sfx.play(&"magic_chime")
	if _player and is_instance_valid(_player):
		Vfx.spawn(&"magic", _player.global_position + Vector3.UP * 1.0, Vector3.UP)


func _update_potion_counter() -> void:
	if _potion_label == null:
		return
	var n: int = InventoryManager.count_item()
	_potion_label.text = "×%d  [%s]" % [n, _get_action_key_label(&"use_potion")]
	_potion_box.modulate.a = 1.0 if n > 0 else 0.45


func _process(delta: float) -> void:
	# La estamina cambia continuamente: asignar un float a la barra es barato.
	if is_instance_valid(_player):
		_stamina_bar.max_value = _player.max_stamina
		_stamina_bar.value = _player.stamina
		_stamina_bar.modulate = Color(1, 0.6, 0.5) if _player.is_exhausted else Color.WHITE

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
	if _player.is_dead:
		state = "Muerto"
	elif _player.is_on_floor():
		if _player.is_crouching:
			state = "Agachado"
		elif _player.is_sprinting:
			state = "Corriendo"
		else:
			state = "Suelo"
	if _player.is_blocking:
		state += " · Bloqueando"
	elif _player.is_attacking:
		state += " · Atacando"
	if _player.is_exhausted:
		state += " (agotado)"

	_stats_label.text = "Draw calls: %d\nVelocidad: %.2f m/s\nEstado: %s" % [
		draw_calls,
		_player.get_horizontal_speed(),
		state,
	]


# --- Interacción y mensajes ------------------------------------------------------

func _on_interaction_prompt_changed(prompt: String) -> void:
	_has_interact_target = not prompt.is_empty()
	_prompt_label.visible = _has_interact_target and not Ajustes.is_touch()
	_crosshair.modulate = crosshair_target_color if _has_interact_target else crosshair_color
	if _has_interact_target:
		_prompt_label.text = "[%s] %s" % [_interact_key, prompt]


func _on_notification_requested(text: String, duration: float) -> void:
	_message_label.text = text
	if _message_tween and _message_tween.is_valid():
		_message_tween.kill()
	_message_tween = create_tween()
	_message_tween.tween_property(_message_label, "modulate:a", 1.0, 0.15)
	_message_tween.tween_interval(duration)
	_message_tween.tween_property(_message_label, "modulate:a", 0.0, 0.5)


# --- Jugador -----------------------------------------------------------------------

func _on_player_health_changed(current: float, maximum: float) -> void:
	_health_bar.max_value = maximum
	_health_bar.value = current


func _on_player_damaged(amount: float) -> void:
	if _flash_tween and _flash_tween.is_valid():
		_flash_tween.kill()
	_damage_flash.color.a = clampf(0.15 + amount * 0.008, 0.0, 0.5)
	_flash_tween = create_tween()
	_flash_tween.tween_property(_damage_flash, "color:a", 0.0, 0.45)


func _on_player_died() -> void:
	_death_label.show()
	if _flash_tween and _flash_tween.is_valid():
		_flash_tween.kill()
	_damage_flash.color.a = 0.45


func _on_player_respawned() -> void:
	_death_label.hide()
	_damage_flash.color.a = 0.0


## Marcador de impacto: la mira se agranda y se tiñe de rojo un instante.
func _on_hit_confirmed(_damage: float, killed: bool) -> void:
	if _hit_tween and _hit_tween.is_valid():
		_hit_tween.kill()
	_crosshair.modulate = crosshair_hit_color
	_crosshair.scale = Vector2.ONE * (3.0 if killed else 2.0)
	_hit_tween = create_tween().set_parallel(true)
	_hit_tween.tween_property(_crosshair, "scale", Vector2.ONE, 0.2)
	var back := crosshair_target_color if _has_interact_target else crosshair_color
	_hit_tween.tween_property(_crosshair, "modulate", back, 0.2)


# --- Jefe ------------------------------------------------------------------------------

func _on_boss_engaged(boss_name: String, current: float, maximum: float) -> void:
	_boss_name_label.text = boss_name
	_on_boss_health_changed(current, maximum)
	_boss_panel.show()


func _on_boss_health_changed(current: float, maximum: float) -> void:
	_boss_bar.max_value = maximum
	_boss_bar.value = current


func _on_boss_defeated(_boss_name: String) -> void:
	_boss_bar.value = 0.0
	await get_tree().create_timer(1.5).timeout
	_boss_panel.hide()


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
