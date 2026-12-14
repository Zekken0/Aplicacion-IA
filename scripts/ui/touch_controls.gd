class_name TouchControls
extends CanvasLayer
## Controles táctiles para Android (multitáctil).
##
## - Mitad izquierda: joystick flotante para moverse (aparece donde pones el dedo).
## - Resto de la pantalla: arrastrar para mirar.
## - Botones: atacar, bloquear (mantener), saltar, correr y agacharse (alternan),
##   poción, interactuar (solo cuando hay algo delante) y, arriba a la derecha,
##   menú, inventario y mapa.
##
## Los botones pulsan las mismas acciones del InputMap que el teclado, así que el
## jugador y los menús no necesitan saber si se juega con dedos o con teclado.
## Tamaño y opacidad se cambian en Ajustes, y en Ajustes > "Colocar botones…" se
## puede arrastrar cada botón (y el joystick) a donde se quiera ([method start_edit]).
## Las posiciones se guardan en Ajustes ("posiciones_botones") como fracción de la
## pantalla, así sirven para cualquier resolución.

## Jugador al que se envía el giro de cámara.
var player: Node

const ICON_DIR := "res://assets/ui/touch/"
const COLOR_FILL := Color(0.07, 0.055, 0.045)
const COLOR_RING := Color(0.55, 0.43, 0.27)
const COLOR_ACTIVE := Color(0.86, 0.68, 0.38)
const JOY_RADIUS := 105.0
const JOY_DEADZONE := 0.12
## Zona del joystick: fracción del ancho de pantalla desde la izquierda.
const JOY_ZONE := 0.42
## Si el joystick se ha colocado a mano, se activa tocando a esta distancia
## (en radios del joystick) de su sitio.
const JOY_CUSTOM_REACH := 2.0
const GROUP := "touch_controls"
const SETTINGS_KEY := "posiciones_botones"

## Botón: acción, icono, centro relativo a una esquina, radio, modo.
## modo: "tap" (pulsar/soltar con el dedo), "hold" (mantener), "toggle" (alternar),
##       "release" (se activa al levantar el dedo: botones que abren menús).
class TouchButton:
	var id: StringName
	var action: StringName
	var icon: Texture2D
	var anchor: Vector2      # (0 o 1, 0 o 1): esquina de referencia
	var offset: Vector2      # desde la esquina, en píxeles base
	var radius: float
	var mode: String
	var center := Vector2.ZERO
	var r := 0.0
	var finger := -1
	var toggled := false
	var visible := true

var _buttons: Array[TouchButton] = []
var _pad: Control
var _joy_finger := -1
var _joy_origin := Vector2.ZERO
var _joy_vector := Vector2.ZERO
var _look_fingers := {}   # índice -> última posición
var _scale := 1.0
var _opacity := 0.75
var _interact_prompt := ""
var _was_paused := false
## Posición del joystick en reposo (centro de su círculo).
var _joy_rest := Vector2.ZERO
var _joy_custom := false

# --- Editor de posiciones ---
var _editing := false
var _edit_layout: Dictionary = {}
var _edit_backup: Dictionary = {}
var _drag_id: StringName = &""
var _drag_finger := -1
var _drag_offset := Vector2.ZERO
var _edit_ui: Control
var _edit_bar: Control


func _ready() -> void:
	layer = 8
	add_to_group(GROUP)
	_pad = Control.new()
	_pad.name = "Pad"
	_pad.set_anchors_preset(Control.PRESET_FULL_RECT)
	_pad.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pad.draw.connect(_draw_pad)
	_pad.resized.connect(_layout)
	add_child(_pad)

	_add(&"attack", &"attack", "atacar", Vector2(1, 1), Vector2(-150, -165), 82, "tap")
	_add(&"block", &"block", "bloquear", Vector2(1, 1), Vector2(-325, -100), 60, "hold")
	_add(&"jump", &"jump", "saltar", Vector2(1, 1), Vector2(-112, -340), 54, "tap")
	_add(&"sprint", &"sprint", "correr", Vector2(1, 1), Vector2(-282, -262), 46, "toggle")
	_add(&"potion", &"use_potion", "pocion", Vector2(1, 1), Vector2(-430, -215), 44, "tap")
	_add(&"crouch", &"crouch", "agacharse", Vector2(1, 1), Vector2(-470, -82), 42, "tap")
	_add(&"interact", &"interact", "interactuar", Vector2(1, 1), Vector2(-300, -430), 58, "tap")
	_add(&"menu", &"toggle_menu", "menu", Vector2(1, 0), Vector2(-62, 62), 36, "release")
	_add(&"inventory", &"toggle_inventory", "inventario", Vector2(1, 0), Vector2(-152, 62), 36, "release")
	_add(&"map", &"open_map", "mapa", Vector2(1, 0), Vector2(-242, 62), 36, "release")

	EventBus.interaction_prompt_changed.connect(_on_prompt_changed)
	Ajustes.changed.connect(_on_settings_changed)
	_on_settings_changed()
	_on_prompt_changed("")


func _add(id: StringName, action: StringName, icon: String, anchor: Vector2, offset: Vector2,
		radius: float, mode: String) -> void:
	var b := TouchButton.new()
	b.id = id
	b.action = action
	b.icon = load(ICON_DIR + icon + ".png")
	b.anchor = anchor
	b.offset = offset
	b.radius = radius
	b.mode = mode
	_buttons.append(b)


func _on_settings_changed() -> void:
	_scale = float(Ajustes.get_value("tamano_botones"))
	_opacity = float(Ajustes.get_value("opacidad_botones"))
	_layout()


func _on_prompt_changed(prompt: String) -> void:
	_interact_prompt = prompt
	var b := _button(&"interact")
	if b:
		b.visible = prompt != ""
		if not b.visible and b.finger >= 0:
			_release(b)
	_pad.queue_redraw()


func _button(id: StringName) -> TouchButton:
	for b in _buttons:
		if b.id == id:
			return b
	return null


func _layout() -> void:
	if _pad == null:
		return
	var size := _pad.size
	var custom: Dictionary = _edit_layout if _editing else Ajustes.get_value(SETTINGS_KEY)
	for b in _buttons:
		b.r = b.radius * _scale
		var corner := Vector2(size.x * b.anchor.x, size.y * b.anchor.y)
		b.center = corner + b.offset * _scale
		if custom.has(String(b.id)):
			b.center = _clamp_center(_from_fraction(custom[String(b.id)]), b.r)
	var rr := JOY_RADIUS * _scale
	_joy_custom = custom.has("joystick")
	_joy_rest = Vector2(rr + 70.0, size.y - rr - 60.0)
	if _joy_custom:
		_joy_rest = _clamp_center(_from_fraction(custom["joystick"]), rr)
	_pad.queue_redraw()


func _from_fraction(v: Variant) -> Vector2:
	if v is Array and (v as Array).size() == 2:
		return Vector2(float(v[0]) * _pad.size.x, float(v[1]) * _pad.size.y)
	return Vector2.ZERO


func _to_fraction(p: Vector2) -> Array:
	var size := _pad.size
	return [snappedf(p.x / maxf(size.x, 1.0), 0.0001), snappedf(p.y / maxf(size.y, 1.0), 0.0001)]


## Que el botón quede entero dentro de la pantalla.
func _clamp_center(p: Vector2, radius: float) -> Vector2:
	var size := _pad.size
	return Vector2(clampf(p.x, radius, maxf(size.x - radius, radius)),
			clampf(p.y, radius, maxf(size.y - radius, radius)))


# ---------------------------------------------------------------------------
# Entrada
# ---------------------------------------------------------------------------

func _process(_delta: float) -> void:
	if _editing:
		return
	# Con el menú abierto (juego en pausa) los controles se esconden y se sueltan.
	var paused := get_tree().paused
	if paused != _was_paused:
		_was_paused = paused
		visible = not paused
		if paused:
			release_all()
	# La poción muestra cuántas quedan.
	_pad.queue_redraw()


func _input(event: InputEvent) -> void:
	if _editing:
		_edit_input(event)
		return
	if get_tree().paused:
		return
	if event is InputEventScreenTouch:
		var t := event as InputEventScreenTouch
		if t.pressed:
			_on_touch_down(t.index, t.position)
		else:
			_on_touch_up(t.index, t.position)
	elif event is InputEventScreenDrag:
		var d := event as InputEventScreenDrag
		_on_drag(d.index, d.position, d.relative)


func _on_touch_down(index: int, pos: Vector2) -> void:
	# 1) ¿Botón?
	for b in _buttons:
		if b.visible and b.finger < 0 and pos.distance_to(b.center) <= b.r * 1.15:
			b.finger = index
			match b.mode:
				"tap", "hold":
					_send(b.action, true)
				"toggle":
					b.toggled = not b.toggled
					_send(b.action, b.toggled)
			_pad.queue_redraw()
			return
	# 2) ¿Joystick? (mitad izquierda, o cerca de donde se colocó, si no hay otro dedo)
	var rr := JOY_RADIUS * _scale
	var in_zone := pos.distance_to(_joy_rest) <= rr * JOY_CUSTOM_REACH if _joy_custom \
			else (pos.x < _pad.size.x * JOY_ZONE and pos.y > _pad.size.y * 0.25)
	if _joy_finger < 0 and in_zone:
		_joy_finger = index
		if _joy_custom:
			# Colocado a mano: nace donde se toca, pero sin alejarse de su sitio.
			_joy_origin = _clamp_center(_joy_rest + (pos - _joy_rest).limit_length(rr * 0.8), rr)
		else:
			_joy_origin = Vector2(clampf(pos.x, rr + 10.0, _pad.size.x * JOY_ZONE),
					clampf(pos.y, rr + 10.0, _pad.size.y - rr - 10.0))
		_update_joystick(pos)
		return
	# 3) Mirar.
	_look_fingers[index] = pos


func _on_touch_up(index: int, _pos: Vector2) -> void:
	for b in _buttons:
		if b.finger == index:
			_release(b)
			return
	if index == _joy_finger:
		_joy_finger = -1
		_set_move(Vector2.ZERO)
		return
	_look_fingers.erase(index)


func _on_drag(index: int, pos: Vector2, relative: Vector2) -> void:
	if index == _joy_finger:
		_update_joystick(pos)
	elif _look_fingers.has(index):
		_look_fingers[index] = pos
		if player and player.has_method("add_touch_look"):
			player.add_touch_look(relative)


func _release(b: TouchButton) -> void:
	b.finger = -1
	match b.mode:
		"tap", "hold":
			_send(b.action, false)
		"release":
			_send(b.action, true)
			_send(b.action, false)
	_pad.queue_redraw()


## Suelta todo (al pausar o si la app pasa a segundo plano).
func release_all() -> void:
	for b in _buttons:
		if b.finger >= 0 and b.mode != "release":
			_send(b.action, false)
		b.finger = -1
		if b.mode == "toggle" and b.toggled and b.id == &"sprint":
			b.toggled = false
			_send(b.action, false)
	_joy_finger = -1
	_set_move(Vector2.ZERO)
	_look_fingers.clear()
	_pad.queue_redraw()


func _update_joystick(pos: Vector2) -> void:
	var rr := JOY_RADIUS * _scale
	var v := (pos - _joy_origin) / rr
	if v.length() > 1.0:
		v = v.normalized()
	_set_move(v)


func _set_move(v: Vector2) -> void:
	if v.length() < JOY_DEADZONE:
		v = Vector2.ZERO
	_joy_vector = v
	_axis("move_right", maxf(v.x, 0.0))
	_axis("move_left", maxf(-v.x, 0.0))
	_axis("move_backward", maxf(v.y, 0.0))
	_axis("move_forward", maxf(-v.y, 0.0))
	# Correr se apaga solo al soltar el joystick.
	if v == Vector2.ZERO:
		var sprint := _button(&"sprint")
		if sprint and sprint.toggled:
			sprint.toggled = false
			_send(sprint.action, false)
	_pad.queue_redraw()


func _axis(action: StringName, strength: float) -> void:
	if strength > 0.0:
		Input.action_press(action, strength)
	else:
		Input.action_release(action)


## Envía la acción como si se hubiera pulsado su tecla (llega a _input/_unhandled_input).
func _send(action: StringName, pressed: bool) -> void:
	var e := InputEventAction.new()
	e.action = action
	e.pressed = pressed
	e.strength = 1.0 if pressed else 0.0
	Input.parse_input_event(e)


# ---------------------------------------------------------------------------
# Dibujo
# ---------------------------------------------------------------------------

func _draw_pad() -> void:
	var a := _opacity
	# Joystick: base tenue en reposo, o donde está el dedo.
	var rr := JOY_RADIUS * _scale
	if _editing:
		# Fondo oscuro para que se vea que estamos colocando botones.
		_pad.draw_rect(Rect2(Vector2.ZERO, _pad.size), Color(0, 0, 0, 0.55))
		a = maxf(a, 0.9)
	var base := _joy_origin if _joy_finger >= 0 else _joy_rest
	var base_alpha := a * (0.9 if _joy_finger >= 0 or _editing else 0.45)
	if _editing:
		_draw_edit_ring(base, rr, &"joystick")
	_pad.draw_circle(base, rr, Color(COLOR_FILL, 0.45 * base_alpha))
	_pad.draw_arc(base, rr, 0.0, TAU, 48, Color(COLOR_RING, base_alpha), 3.0, true)
	var knob := base + _joy_vector * rr
	_pad.draw_circle(knob, rr * 0.42, Color(COLOR_RING, 0.85 * base_alpha))
	_pad.draw_arc(knob, rr * 0.42, 0.0, TAU, 32, Color(COLOR_ACTIVE, base_alpha), 2.0, true)

	var font := ThemeDB.fallback_font
	for b in _buttons:
		if not b.visible:
			continue
		if _editing:
			_draw_edit_ring(b.center, b.r, b.id)
		var active := b.finger >= 0 or b.toggled
		if b.id == &"crouch" and player and player.get(&"is_crouching"):
			active = true
		_pad.draw_circle(b.center, b.r, Color(COLOR_ACTIVE if active else COLOR_FILL, (0.55 if active else 0.5) * a))
		_pad.draw_arc(b.center, b.r, 0.0, TAU, 40, Color(COLOR_ACTIVE if active else COLOR_RING, a), 3.0, true)
		if b.icon:
			var s := b.r * 1.15
			_pad.draw_texture_rect(b.icon, Rect2(b.center - Vector2(s, s) * 0.5, Vector2(s, s)), false,
					Color(1, 1, 1, a))
		if b.id == &"potion":
			var n: int = InventoryManager.count_item()
			var txt := str(n)
			var fs := int(20 * _scale)
			var tp := b.center + Vector2(b.r * 0.55, b.r * 0.85)
			_pad.draw_circle(tp + Vector2(0, -fs * 0.35), fs * 0.75, Color(COLOR_FILL, 0.9 * a))
			_pad.draw_string(font, tp + Vector2(-fs * 0.3 * txt.length(), 0), txt, HORIZONTAL_ALIGNMENT_LEFT,
					-1, fs, Color(1, 0.92, 0.8, a))
		if b.id == &"interact" and _interact_prompt != "":
			var fs2 := int(19 * _scale)
			var w := font.get_string_size(_interact_prompt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs2).x
			_pad.draw_string(font, b.center + Vector2(-w * 0.5, b.r + fs2 + 4), _interact_prompt,
					HORIZONTAL_ALIGNMENT_LEFT, -1, fs2, Color(1, 0.92, 0.8, a))


func _draw_edit_ring(center: Vector2, radius: float, id: StringName) -> void:
	var grabbed := id == _drag_id
	var col := COLOR_ACTIVE if grabbed else Color(1, 1, 1, 0.55)
	_pad.draw_arc(center, radius + 8.0, 0.0, TAU, 48, col, 2.0 if not grabbed else 4.0, true)


# ---------------------------------------------------------------------------
# Editor de posiciones (Ajustes > Posición de los botones)
# ---------------------------------------------------------------------------

## Pausa el juego y deja arrastrar cada botón y el joystick con el dedo.
func start_edit() -> void:
	if _editing:
		return
	release_all()
	_editing = true
	_edit_backup = (Ajustes.get_value(SETTINGS_KEY) as Dictionary).duplicate()
	_edit_layout = _edit_backup.duplicate()
	add_to_group(CompetenciasPanel.GROUP)  # el botón Atrás no abre el menú
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().paused = true
	visible = true
	for b in _buttons:
		b.visible = true
	_build_edit_ui()
	if not Ajustes.back_requested.is_connected(_edit_cancel):
		Ajustes.back_requested.connect(_edit_cancel)
	_layout()
	Registro.note("Editor de botones táctiles abierto")


func _build_edit_ui() -> void:
	_edit_ui = Control.new()
	_edit_ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	_edit_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_edit_ui)
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	box.position = Vector2(-330, 120)
	box.custom_minimum_size = Vector2(660, 0)
	box.add_theme_constant_override("separation", 12)
	_edit_ui.add_child(box)
	var title := Label.new()
	title.text = "Arrastra los botones y el joystick a donde quieras"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_override("font", UIStyle.FONT_HEADING)
	title.add_theme_font_size_override("font_size", 26)
	title.add_theme_color_override("font_color", UIStyle.GOLD)
	title.add_theme_constant_override("outline_size", 6)
	title.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
	box.add_child(title)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 18)
	box.add_child(row)
	for entry in [["Guardar", _edit_save], ["Restablecer", _edit_reset], ["Cancelar", _edit_cancel]]:
		var b := Button.new()
		b.text = entry[0]
		b.custom_minimum_size = Vector2(190, 64)
		b.focus_mode = Control.FOCUS_NONE
		b.pressed.connect(entry[1])
		row.add_child(b)
	_edit_bar = box


func _edit_input(event: InputEvent) -> void:
	var pos := Vector2.ZERO
	var finger := -1
	var pressed := false
	var is_press_event := false
	if event is InputEventScreenTouch:
		var t := event as InputEventScreenTouch
		pos = t.position
		finger = t.index
		pressed = t.pressed
		is_press_event = true
	elif event is InputEventScreenDrag:
		var d := event as InputEventScreenDrag
		pos = d.position
		finger = d.index
	elif event is InputEventMouseButton and not OS.has_feature("mobile"):
		# En el PC (pruebas) también se puede con el ratón.
		var m := event as InputEventMouseButton
		if m.button_index != MOUSE_BUTTON_LEFT:
			return
		pos = m.position
		finger = 100
		pressed = m.pressed
		is_press_event = true
	elif event is InputEventMouseMotion and not OS.has_feature("mobile"):
		pos = (event as InputEventMouseMotion).position
		finger = 100
	else:
		return
	if is_press_event:
		if pressed:
			# Los botones Guardar/Restablecer/Cancelar los gestiona la interfaz.
			if _edit_bar and _edit_bar.get_global_rect().has_point(pos):
				return
			var id := _pick(pos)
			if id != &"":
				_drag_id = id
				_drag_finger = finger
				_drag_offset = _center_of(id) - pos
				get_viewport().set_input_as_handled()
				_pad.queue_redraw()
		elif finger == _drag_finger:
			_drag_id = &""
			_drag_finger = -1
			_pad.queue_redraw()
	elif finger == _drag_finger and _drag_id != &"":
		var radius := JOY_RADIUS * _scale if _drag_id == &"joystick" else _button(_drag_id).r
		var p := _clamp_center(pos + _drag_offset, radius)
		_edit_layout[String(_drag_id)] = _to_fraction(p)
		_layout()
		get_viewport().set_input_as_handled()


## El control más cercano bajo el dedo (los botones tienen prioridad sobre el joystick).
func _pick(pos: Vector2) -> StringName:
	var best: StringName = &""
	var best_d := INF
	for b in _buttons:
		var d := pos.distance_to(b.center)
		if d <= b.r * 1.3 and d < best_d:
			best = b.id
			best_d = d
	if best == &"" and pos.distance_to(_joy_rest) <= JOY_RADIUS * _scale:
		best = &"joystick"
	return best


func _center_of(id: StringName) -> Vector2:
	if id == &"joystick":
		return _joy_rest
	var b := _button(id)
	return b.center if b else Vector2.ZERO


func _edit_save() -> void:
	Ajustes.set_value(SETTINGS_KEY, _edit_layout.duplicate())
	EventBus.notification_requested.emit("Posición de los botones guardada", 1.6)
	_end_edit()


func _edit_reset() -> void:
	_edit_layout = {}
	_layout()


func _edit_cancel() -> void:
	if not _editing:
		return
	_edit_layout = _edit_backup
	_end_edit()


func _end_edit() -> void:
	_editing = false
	_drag_id = &""
	_drag_finger = -1
	if Ajustes.back_requested.is_connected(_edit_cancel):
		Ajustes.back_requested.disconnect(_edit_cancel)
	remove_from_group(CompetenciasPanel.GROUP)
	if _edit_ui:
		_edit_ui.queue_free()
		_edit_ui = null
		_edit_bar = null
	process_mode = Node.PROCESS_MODE_INHERIT
	get_tree().paused = false
	_was_paused = false
	visible = true
	_on_prompt_changed(_interact_prompt)
	_layout()
	Registro.note("Editor de botones táctiles cerrado")
