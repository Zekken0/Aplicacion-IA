@tool
class_name OrnamentDivider
extends Control
## Línea separadora con un rombo en el centro, que se desvanece hacia los extremos.

@export var color: Color = UIStyle.BRONZE:
	set(value):
		color = value
		queue_redraw()
@export var accent: Color = UIStyle.GOLD:
	set(value):
		accent = value
		queue_redraw()


func _init() -> void:
	custom_minimum_size = Vector2(40, 14)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _draw() -> void:
	var y := size.y * 0.5
	var cx := size.x * 0.5
	var steps := 24
	for i in steps:
		var t0 := float(i) / steps
		var t1 := float(i + 1) / steps
		var a := 1.0 - absf((t0 + t1) - 1.0)  # 0 en los extremos, 1 en el centro
		draw_line(Vector2(size.x * t0, y), Vector2(size.x * t1, y), Color(color, a), 1.0)
	var r := 5.0
	var diamond := PackedVector2Array([Vector2(cx, y - r), Vector2(cx + r, y), Vector2(cx, y + r), Vector2(cx - r, y)])
	draw_colored_polygon(diamond, accent)
	for side: float in [-1.0, 1.0]:
		draw_circle(Vector2(cx + side * 14.0, y), 1.6, accent)
