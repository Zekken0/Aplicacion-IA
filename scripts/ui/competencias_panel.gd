class_name CompetenciasPanel
extends CanvasLayer
## Altar de las Competencias: se abre al usar el pedestal de la aldea.
##
## Muestra las ocho competencias con su rango y su bonificación. Con [+] y [−] se
## reparten los puntos de competencia disponibles; nada cambia hasta pulsar
## "Confirmar". El juego queda en pausa mientras está abierto.
##
## Uso: [code]CompetenciasPanel.open_panel(get_tree())[/code].

const GROUP := "modal_overlay"

## Rangos añadidos sin confirmar: id -> cantidad.
var _pending: Dictionary = {}
var _rows: Dictionary = {}
var _points_label: Label
var _confirm: Button
var _previous_mouse_mode: Input.MouseMode = Input.MOUSE_MODE_VISIBLE
var _was_paused := false


## Abre el altar (si ya está abierto no hace nada).
static func open_panel(tree: SceneTree) -> CompetenciasPanel:
	if tree == null or tree.get_first_node_in_group(GROUP) != null:
		return null
	var panel := CompetenciasPanel.new()
	tree.root.add_child(panel)
	return panel


func _ready() -> void:
	add_to_group(GROUP)
	layer = 60
	process_mode = Node.PROCESS_MODE_ALWAYS
	_was_paused = get_tree().paused
	get_tree().paused = true
	_previous_mouse_mode = Input.mouse_mode
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	for id in Progreso.ORDER:
		_pending[id] = 0
	_build()
	_refresh()
	Ajustes.back_requested.connect(_close)
	Sfx.play(&"menu_open")
	Registro.note("Altar de competencias abierto (puntos: %d)" % Progreso.points)


func _input(event: InputEvent) -> void:
	# Mientras el altar está abierto, ni el menú ni el jugador reciben teclas.
	if event.is_action_pressed("toggle_mouse") or event.is_action_pressed("ui_cancel") \
			or event.is_action_pressed("interact"):
		_close()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("toggle_menu") or event.is_action_pressed("toggle_inventory") \
			or event.is_action_pressed("open_map") or event.is_action_pressed("use_potion"):
		get_viewport().set_input_as_handled()


func _build() -> void:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.6)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var frame := PanelContainer.new()
	frame.theme_type_variation = &"FramePanel"
	frame.custom_minimum_size = Vector2(980, 0)
	center.add_child(frame)

	var margin := MarginContainer.new()
	for side in ["left", "right"]:
		margin.add_theme_constant_override("margin_" + side, 36)
	for side in ["top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 24)
	frame.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	margin.add_child(box)

	var title := Label.new()
	title.text = "Altar de las Competencias"
	title.theme_type_variation = &"TitleLabel"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	_points_label = Label.new()
	_points_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_points_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	_points_label.add_theme_font_size_override("font_size", 22)
	box.add_child(_points_label)

	box.add_child(HSeparator.new())

	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 28)
	grid.add_theme_constant_override("v_separation", 8)
	box.add_child(grid)
	for id in Progreso.ORDER:
		grid.add_child(_build_row(id))

	box.add_child(HSeparator.new())

	var hint := Label.new()
	hint.theme_type_variation = &"HintLabel"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.text = "Cada nivel da %d puntos; los que no gastes se guardan. Rango máximo: %d." \
			% [Progreso.POINTS_PER_LEVEL, Progreso.MAX_RANK]
	box.add_child(hint)

	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 24)
	box.add_child(buttons)
	var reset := _button("Deshacer", _undo, Vector2(200, 60))
	buttons.add_child(reset)
	_confirm = _button("Confirmar", _apply, Vector2(240, 60))
	buttons.add_child(_confirm)
	buttons.add_child(_button("Cerrar", _close, Vector2(200, 60)))


func _build_row(id: String) -> Control:
	var def: Dictionary = Progreso.COMPETENCIAS[id]
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.custom_minimum_size = Vector2(440, 0)

	var text := VBoxContainer.new()
	text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	text.add_theme_constant_override("separation", 0)
	row.add_child(text)
	var name_label := Label.new()
	name_label.text = def.name
	name_label.add_theme_font_override("font", UIStyle.FONT_HEADING)
	name_label.add_theme_font_size_override("font_size", 20)
	name_label.add_theme_color_override("font_color", UIStyle.GOLD)
	text.add_child(name_label)
	var value := Label.new()
	value.add_theme_font_override("font", UIStyle.FONT_BODY)
	value.add_theme_font_size_override("font_size", 16)
	value.add_theme_color_override("font_color", UIStyle.PARCHMENT_DIM)
	value.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	value.custom_minimum_size = Vector2(250, 0)
	text.add_child(value)

	var minus := _button("−", _change.bind(id, -1), Vector2(54, 54))
	row.add_child(minus)
	var rank := Label.new()
	rank.custom_minimum_size = Vector2(70, 0)
	rank.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rank.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS_BOLD)
	rank.add_theme_font_size_override("font_size", 22)
	row.add_child(rank)
	var plus := _button("+", _change.bind(id, 1), Vector2(54, 54))
	row.add_child(plus)
	_rows[id] = {"value": value, "rank": rank, "minus": minus, "plus": plus}
	return row


func _button(text: String, action: Callable, min_size: Vector2) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = min_size
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(action)
	return b


func _spent() -> int:
	var n := 0
	for id in _pending:
		n += int(_pending[id])
	return n


func _change(id: String, delta: int) -> void:
	var next := int(_pending[id]) + delta
	if next < 0 or Progreso.get_rank(id) + next > Progreso.MAX_RANK:
		return
	if delta > 0 and _spent() >= Progreso.points:
		return
	_pending[id] = next
	Sfx.play(&"ui_select" if delta > 0 else &"ui_cancel")
	_refresh()


func _undo() -> void:
	for id in _pending:
		_pending[id] = 0
	_refresh()


func _apply() -> void:
	if _spent() == 0:
		return
	if Progreso.apply_ranks(_pending):
		Sfx.play(&"magic_chime")
		EventBus.notification_requested.emit("Las competencias arden en tu sangre.", 2.5)
		Partida.save_game.call_deferred("competencias")
	_undo()


func _refresh() -> void:
	var left := Progreso.points - _spent()
	_points_label.text = "Nivel %d  ·  Puntos de competencia: %d" % [Progreso.level, left]
	_points_label.add_theme_color_override("font_color", Color(0.78, 0.6, 1.0) if left > 0 else UIStyle.PARCHMENT_DIM)
	for id in _rows:
		var r: Dictionary = _rows[id]
		var def: Dictionary = Progreso.COMPETENCIAS[id]
		var current := Progreso.get_rank(id)
		var add := int(_pending[id])
		var per := float(def.per_rank)
		var now_text := Progreso.format_bonus(id, current * per)
		var line := "%s: %s" % [def.desc, now_text]
		if add > 0:
			line += "  →  %s" % Progreso.format_bonus(id, (current + add) * per)
		(r.value as Label).text = line
		var rank := r.rank as Label
		rank.text = "%d" % (current + add) if add == 0 else "%d+%d" % [current, add]
		rank.add_theme_color_override("font_color", Color(0.78, 0.6, 1.0) if add > 0 else UIStyle.PARCHMENT)
		(r.minus as Button).disabled = add <= 0
		(r.plus as Button).disabled = left <= 0 or current + add >= Progreso.MAX_RANK
	_confirm.disabled = _spent() == 0


func _close() -> void:
	if is_queued_for_deletion():
		return
	if _spent() > 0:
		# Cerrar sin confirmar no gasta nada.
		_undo()
	Sfx.play(&"menu_close")
	get_tree().paused = _was_paused
	Input.mouse_mode = _previous_mouse_mode
	queue_free()
