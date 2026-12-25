class_name Visor
extends Control
## Dibuja la captura con sus objetos importantes y el objeto elegido.

signal raton_movido(texto: String)

const COLOR_IMPORTANTE := Color(1.0, 0.8, 0.2)
const COLOR_ELEGIDO := Color(0.3, 1.0, 0.9)

var captura: Captura:
	set(valor):
		captura = valor
		elegido = {}
var elegido: Dictionary:
	set(valor):
		elegido = valor
		queue_redraw()


func _draw() -> void:
	var fuente := get_theme_default_font()
	if captura == null:
		draw_string(fuente, Vector2(0, size.y / 2), "Aquí aparecerá el mapa capturado",
				HORIZONTAL_ALIGNMENT_CENTER, size.x, 18, Color(1, 1, 1, 0.45))
		return
	var zona := _zona()
	var escala := zona.size.x / captura.textura.get_width()
	draw_texture_rect(captura.textura, zona, false)
	for objeto: Dictionary in captura.datos.objetos:
		if not objeto.importante:
			continue
		var centro := zona.position + Vector2(objeto.pixel[0], objeto.pixel[1]) * escala
		draw_circle(centro, 6, Color.BLACK)
		draw_circle(centro, 4.5, COLOR_IMPORTANTE)
		var texto := centro + Vector2(10, 5)
		draw_string_outline(fuente, texto, objeto.nombre, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, 5, Color.BLACK)
		draw_string(fuente, texto, objeto.nombre, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, COLOR_IMPORTANTE)
	if elegido.has("rect"):
		var r: Array = elegido.rect
		draw_rect(Rect2(zona.position + Vector2(r[0], r[1]) * escala, Vector2(r[2], r[3]) * escala),
				COLOR_ELEGIDO, false, 3.0)
	elif not elegido.is_empty():
		draw_arc(zona.position + Vector2(elegido.pixel[0], elegido.pixel[1]) * escala,
				12, 0, TAU, 32, COLOR_ELEGIDO, 3.0)


func _gui_input(evento: InputEvent) -> void:
	if captura == null or not evento is InputEventMouseMotion:
		return
	var zona := _zona()
	if zona.has_point(evento.position):
		var pixel: Vector2 = (evento.position - zona.position) / zona.size * captura.textura.get_size()
		var mundo := captura.a_mundo(pixel)
		raton_movido.emit("X %.1f   Z %.1f" % [mundo.x, mundo.y])
	else:
		raton_movido.emit("")


func _zona() -> Rect2:
	var tamano := captura.textura.get_size()
	tamano *= minf(size.x / tamano.x, size.y / tamano.y)
	return Rect2((size - tamano) / 2, tamano)
