extends Control
## Barras con los atributos del objeto elegido, de 0 a 100.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var columnas: int = 2
@export var separacion: float = 24.0
@export var caja: StyleBox
@export var fuente: Font
@export var tamano: int = 22
@export var color: Color = Color.WHITE

var juego: Node

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func actualizar() -> void:
	queue_redraw()

func _draw() -> void:
	draw_style_box(caja, Rect2(Vector2.ZERO, size))
	if juego == null or juego.casilla_elegida().is_empty():
		return
	var margen := 18.0
	var ancho := (size.x - margen * 2.0 - separacion * (columnas - 1)) / columnas
	var alto := tamano * 1.95
	var i := 0
	for a in BaseLumbre.objeto(juego.casilla_elegida().id).atributos:
		var p := Vector2(margen + (i % columnas) * (ancho + separacion), margen + (i / columnas) * alto)
		if p.y + alto > size.y + 4.0:
			return
		draw_string(fuente, p + Vector2(0, tamano), String(a.clave).capitalize(), HORIZONTAL_ALIGNMENT_LEFT, ancho * 0.75, tamano, color)
		draw_string(fuente, p + Vector2(0, tamano), str(a.valor).trim_suffix(".0"), HORIZONTAL_ALIGNMENT_RIGHT, ancho, tamano, Color(color, 0.7))
		var y := p.y + tamano * 1.4
		draw_line(Vector2(p.x, y), Vector2(p.x + ancho, y), Color(color, 0.25), 3.0)
		draw_line(Vector2(p.x, y), Vector2(p.x + ancho * clampf(a.valor / 100.0, 0.0, 1.0), y), color, 3.0)
		for x in [p.x, p.x + ancho]:
			draw_line(Vector2(x, y - 5), Vector2(x, y + 5), Color(color, 0.8), 2.0)
		i += 1
