@tool
class_name MapLegendIcon
extends Control
## Icono de la leyenda del mapa (mismo dibujo que en el mapa).

@export_enum("Jugador", "Aldea", "Peligro", "Interés", "Camino", "Bosque", "Edificio", "Roca")
var icon: int = 0:
	set(value):
		icon = value
		queue_redraw()


func _init() -> void:
	custom_minimum_size = Vector2(34, 28)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _draw() -> void:
	var p := size * 0.5
	draw_circle(p, 13.0, Color(UIStyle.PAPER, 0.85))
	match icon:
		0: MapIcons.player(self, p, -PI * 0.5, 9.0)
		1: MapIcons.settlement(self, p + Vector2(0, 2), 16.0)
		2: MapIcons.danger(self, p, 16.0)
		3: MapIcons.interest(self, p, 13.0)
		4: MapIcons.road(self, p, 20.0)
		5: MapIcons.pine(self, p + Vector2(0, 1), 15.0)
		6: MapIcons.building(self, p, 15.0)
		7: MapIcons.rock(self, p, 14.0)
