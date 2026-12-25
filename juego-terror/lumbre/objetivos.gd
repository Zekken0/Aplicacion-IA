extends Control
## Lista corta de lo que queda por hacer en una categoría de fichas.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var categoria: String = ""
@export var titulo: String = "Objetivos"
@export var maximo: int = 3
@export var caja: StyleBox
@export var fuente: Font
@export var tamano: int = 24
@export var color: Color = Color.WHITE
@export var acento: Color = Color.WHITE

var juego: Node

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func actualizar() -> void:
	queue_redraw()

func pendientes() -> Array:
	var lista: Array = []
	for f in BaseLumbre.todas_las_fichas():
		if f.categoria == categoria and juego.fichas.has(f.id) and not f.objetivos.is_empty() and not juego.ficha_completa(f.id):
			for i in f.objetivos.size():
				if not juego.fichas[f.id].has(i):
					lista.append([f.titulo, f.objetivos[i]])
					break
	return lista

func _draw() -> void:
	var lista := pendientes() if juego else []
	if lista.is_empty():
		return
	var x := 18.0
	var y := 14.0 + tamano
	var lineas := mini(lista.size(), maximo)
	var ancho := size.x - x * 2.0
	draw_style_box(caja, Rect2(0, 0, size.x, y + tamano * 0.7 + lineas * tamano * 3.0))
	draw_string(fuente, Vector2(x, y), "%s  %d" % [titulo, lista.size()], HORIZONTAL_ALIGNMENT_LEFT, ancho, tamano, acento)
	y += tamano * 0.45
	draw_line(Vector2(x, y), Vector2(size.x - x, y), Color(color, 0.3), 1.0)
	for i in lineas:
		y += tamano * 1.45
		for nivel in 2:
			var sangria := x + nivel * tamano * 0.9
			draw_rect(Rect2(sangria, y - tamano * 0.68, tamano * 0.66, tamano * 0.66), Color(color, 0.8), false, 1.5)
			draw_string(fuente, Vector2(sangria + tamano, y), lista[i][nivel], HORIZONTAL_ALIGNMENT_LEFT, size.x - sangria - tamano - x, int(tamano * (1.0 if nivel == 0 else 0.92)), color)
			if nivel == 0:
				y += tamano * 1.35
