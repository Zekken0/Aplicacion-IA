class_name SettingsPanel
extends VBoxContainer
## Panel de ajustes (se usa en la pantalla de título y en el menú de pausa).
## Cada control guarda su valor al momento en el Autoload Ajustes.
##
## Si [member show_exit_buttons] es true añade "Salir al título" y "Salir del juego"
## (con confirmación: hay que tocarlos dos veces).

signal exit_to_title_requested
## El jugador quiere colocar los botones táctiles a su gusto.
signal edit_touch_layout_requested

@export var show_exit_buttons := false

var _built := false


func _ready() -> void:
	add_theme_constant_override("separation", 10)
	_build()


func _build() -> void:
	if _built:
		return
	_built = true
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)
	# Columna centrada de ancho fijo: en pantallas anchas no se estira de lado a lado.
	var center := CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(center)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.custom_minimum_size = Vector2(880, 0)
	grid.add_theme_constant_override("h_separation", 28)
	grid.add_theme_constant_override("v_separation", 14)
	center.add_child(grid)

	_section(grid, "Gráficos")
	_option(grid, "Calidad", "calidad", ["Automática", "Baja", "Media", "Alta"], -1)
	_check(grid, "Mostrar FPS", "mostrar_fps")
	_section(grid, "Controles")
	_option(grid, "Controles táctiles", "modo_tactil", Ajustes.TOUCH_MODE_NAMES, 0)
	_option(grid, "Auto-apuntado", "auto_apuntado", Ajustes.TOUCH_MODE_NAMES, 0)
	_slider(grid, "Sensibilidad táctil", "sensibilidad_tactil", 0.05, 0.6, 0.01)
	_slider(grid, "Sensibilidad del ratón", "sensibilidad_raton", 0.02, 0.5, 0.01)
	_check(grid, "Invertir eje vertical", "invertir_y")
	_slider(grid, "Tamaño de los botones", "tamano_botones", 0.7, 1.5, 0.05)
	_slider(grid, "Opacidad de los botones", "opacidad_botones", 0.25, 1.0, 0.05)
	_touch_layout_row(grid)
	_section(grid, "Sonido")
	_slider(grid, "Música", "volumen_musica", 0.0, 1.0, 0.05)
	_slider(grid, "Efectos", "volumen_efectos", 0.0, 1.0, 0.05)

	var note := Label.new()
	note.theme_type_variation = &"HintLabel"
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	note.text = ("La cantidad de hierba y plantas cambia al empezar una partida. "
			+ "Los controles táctiles cambian al volver a cargar el nivel.")
	add_child(note)

	if show_exit_buttons:
		var row := HBoxContainer.new()
		row.alignment = BoxContainer.ALIGNMENT_CENTER
		row.add_theme_constant_override("separation", 24)
		add_child(row)
		row.add_child(_confirm_button("Salir al título", func() -> void: exit_to_title_requested.emit()))
		row.add_child(_confirm_button("Salir del juego", func() -> void:
			Partida.save_game("salir del juego")
			get_tree().quit()))


## "Posición de los botones": abre el editor (solo durante la partida y con táctil).
func _touch_layout_row(grid: GridContainer) -> void:
	_label(grid, "Posición de los botones")
	var b := Button.new()
	b.custom_minimum_size = Vector2(260, 48)
	b.focus_mode = Control.FOCUS_NONE
	if not show_exit_buttons:
		b.text = "Durante la partida"
		b.disabled = true
	elif not Ajustes.is_touch():
		b.text = "Solo con controles táctiles"
		b.disabled = true
	else:
		b.text = "Colocar botones…"
		b.pressed.connect(func() -> void: edit_touch_layout_requested.emit())
	grid.add_child(b)


func _section(grid: GridContainer, text: String) -> void:
	var l := Label.new()
	l.theme_type_variation = &"SectionLabel"
	l.text = text
	grid.add_child(l)
	grid.add_child(Control.new())


func _label(grid: GridContainer, text: String) -> void:
	var l := Label.new()
	l.theme_type_variation = &"BodyLabel"
	l.text = text
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_child(l)


func _option(grid: GridContainer, text: String, key: String, names: Array, first_value: int) -> void:
	_label(grid, text)
	var ob := OptionButton.new()
	ob.custom_minimum_size = Vector2(260, 48)
	ob.focus_mode = Control.FOCUS_NONE
	for n: String in names:
		ob.add_item(n)
	ob.selected = int(Ajustes.get_value(key)) - first_value
	ob.item_selected.connect(func(i: int) -> void: Ajustes.set_value(key, i + first_value))
	grid.add_child(ob)


func _check(grid: GridContainer, text: String, key: String) -> void:
	_label(grid, text)
	var cb := CheckButton.new()
	cb.focus_mode = Control.FOCUS_NONE
	cb.custom_minimum_size = Vector2(80, 48)
	cb.button_pressed = bool(Ajustes.get_value(key))
	cb.toggled.connect(func(on: bool) -> void: Ajustes.set_value(key, on))
	grid.add_child(cb)


func _slider(grid: GridContainer, text: String, key: String, lo: float, hi: float, step: float) -> void:
	_label(grid, text)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var s := HSlider.new()
	s.custom_minimum_size = Vector2(260, 48)
	s.focus_mode = Control.FOCUS_NONE
	s.min_value = lo
	s.max_value = hi
	s.step = step
	s.value = float(Ajustes.get_value(key))
	var val := Label.new()
	val.theme_type_variation = &"HintLabel"
	val.custom_minimum_size = Vector2(56, 0)
	val.text = _fmt(s.value, key)
	s.value_changed.connect(func(v: float) -> void:
		val.text = _fmt(v, key)
		Ajustes.set_value(key, v))
	row.add_child(s)
	row.add_child(val)
	grid.add_child(row)


func _fmt(v: float, key: String) -> String:
	if key.begins_with("volumen") or key.begins_with("opacidad"):
		return "%d %%" % roundi(v * 100.0)
	return "%.2f" % v


## Botón que pide un segundo toque para confirmar.
func _confirm_button(text: String, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(240, 56)
	b.focus_mode = Control.FOCUS_NONE
	var armed := [false]
	b.pressed.connect(func() -> void:
		if armed[0]:
			action.call()
			return
		armed[0] = true
		b.text = "¿Seguro? Toca otra vez"
		get_tree().create_timer(3.0, true).timeout.connect(func() -> void:
			if is_instance_valid(b):
				armed[0] = false
				b.text = text))
	return b
