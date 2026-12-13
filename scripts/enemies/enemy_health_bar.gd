class_name EnemyHealthBar
extends CanvasLayer
## Barra de vida flotante con el nombre del enemigo, compartida por todos los
## enemigos normales (los jefes usan la barra grande del HUD).
##
## Uso: añadirla como hija, llamar a setup(nombre) y cada fotograma a
## follow(posición_cabeza, mostrar). set_ratio() cuando cambie la vida.

const MAX_DISTANCE := 28.0
const WIDTH := 110.0

var _bar: Control
var _fill: ColorRect


func setup(display_name: String) -> void:
	layer = 0
	_bar = Control.new()
	_bar.size = Vector2(WIDTH, 22)
	_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bar.visible = false
	add_child(_bar)
	var name_label := Label.new()
	name_label.text = display_name
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.size = Vector2(WIDTH, 14)
	name_label.position = Vector2(0, -2)
	name_label.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS)
	name_label.add_theme_font_size_override("font_size", 12)
	name_label.add_theme_color_override("font_color", UIStyle.PARCHMENT)
	name_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	name_label.add_theme_constant_override("outline_size", 4)
	_bar.add_child(name_label)
	var back := ColorRect.new()
	back.color = Color(0.05, 0.03, 0.03, 0.85)
	back.position = Vector2(5, 15)
	back.size = Vector2(WIDTH - 10.0, 6)
	_bar.add_child(back)
	_fill = ColorRect.new()
	_fill.color = Color(0.62, 0.08, 0.06)
	_fill.set_anchors_preset(Control.PRESET_FULL_RECT)
	_fill.offset_left = 1
	_fill.offset_top = 1
	_fill.offset_right = -1
	_fill.offset_bottom = -1
	back.add_child(_fill)


func set_ratio(ratio: float) -> void:
	if _fill:
		_fill.anchor_right = clampf(ratio, 0.0, 1.0)


## Coloca la barra sobre head_position (en el mundo) si debe verse.
func follow(head_position: Vector3, wanted: bool) -> void:
	if _bar == null:
		return
	var cam := get_viewport().get_camera_3d()
	var on := wanted and cam != null
	if on:
		on = not cam.is_position_behind(head_position) and cam.global_position.distance_to(head_position) < MAX_DISTANCE
		if on:
			_bar.position = cam.unproject_position(head_position) - Vector2(_bar.size.x * 0.5, _bar.size.y)
	_bar.visible = on
