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
## Tamaño y opacidad se cambian en Ajustes.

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


func _ready() -> void:
	layer = 8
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
	for b in _buttons:
		b.r = b.radius * _scale
		var corner := Vector2(size.x * b.anchor.x, size.y * b.anchor.y)
		b.center = corner + b.offset * _scale
	_pad.queue_redraw()


# ---------------------------------------------------------------------------
# Entrada
# ---------------------------------------------------------------------------

func _process(_delta: float) -> void:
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
	# 2) ¿Joystick? (mitad izquierda, si no hay otro dedo moviéndolo)
	if _joy_finger < 0 and pos.x < _pad.size.x * JOY_ZONE and pos.y > _pad.size.y * 0.25:
		_joy_finger = index
		var rr := JOY_RADIUS * _scale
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
	var base := _joy_origin if _joy_finger >= 0 else Vector2(rr + 70.0, _pad.size.y - rr - 60.0)
	var base_alpha := a * (0.9 if _joy_finger >= 0 else 0.45)
	_pad.draw_circle(base, rr, Color(COLOR_FILL, 0.45 * base_alpha))
	_pad.draw_arc(base, rr, 0.0, TAU, 48, Color(COLOR_RING, base_alpha), 3.0, true)
	var knob := base + _joy_vector * rr
	_pad.draw_circle(knob, rr * 0.42, Color(COLOR_RING, 0.85 * base_alpha))
	_pad.draw_arc(knob, rr * 0.42, 0.0, TAU, 32, Color(COLOR_ACTIVE, base_alpha), 2.0, true)

	var font := ThemeDB.fallback_font
	for b in _buttons:
		if not b.visible:
			continue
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
