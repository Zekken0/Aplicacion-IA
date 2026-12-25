extends Control
## Anillo, orbe, fila de corazones o barra por segmentos. «value» va de 0 a 1, como en una ProgressBar.

@export var valor: float = 1.0
@export_enum("barra", "anillo", "orbe", "corazones") var forma: String = "barra"
@export var imagen: Texture2D ## Corazones
@export var columnas: int = 10 ## Corazones por fila
@export var segmentos: int = 1
@export var grosor: float = 14.0
@export var arco: float = 360.0
@export var inicio: float = 0.0
@export var hueco: float = 6.0
@export var desde_centro: bool = false ## Barra que crece desde el medio y acaba en punta
@export var imagen_borde: Color = Color.WHITE ## Orbe: su aro
@export var color: Color = Color.WHITE
@export var fondo: Color = Color.BLACK
@export var caja_vacia: StyleBox
@export var caja_llena: StyleBox

var value: float:
	get:
		return valor
	set(nuevo):
		valor = clampf(nuevo, 0.0, 1.0)
		queue_redraw()

var _filas: int = 1

func _ready() -> void:
	_filas = ceili(float(segmentos) / columnas)

func _process(_delta: float) -> void:
	if forma == "orbe" and is_visible_in_tree():
		queue_redraw()

func _draw() -> void:
	if forma == "orbe":
		_orbe()
		return
	for i in segmentos:
		var lleno := clampf(valor * segmentos - i, 0.0, 1.0)
		if forma == "corazones":
			_corazon(i, lleno)
		elif forma == "anillo":
			var radio := (minf(size.x, size.y) - grosor) / 2.0
			var paso := deg_to_rad(arco) / segmentos
			var corte := hueco / maxf(radio, 1.0) if segmentos > 1 else 0.0
			var desde := -PI / 2.0 + deg_to_rad(inicio) + paso * i + corte / 2.0
			var tramo := paso - corte
			draw_arc(size / 2.0, radio, desde, desde + tramo, 64, fondo, grosor, true)
			if lleno > 0.0:
				draw_arc(size / 2.0, radio, desde, desde + tramo * lleno, 64, color, grosor, true)
		else:
			if desde_centro:
				_postura()
				return
			var ancho := (size.x - hueco * (segmentos - 1)) / segmentos
			var caja := Rect2((ancho + hueco) * i, 0, ancho, size.y)
			draw_style_box(caja_vacia, caja)
			if lleno > 0.0:
				caja.size.x *= lleno
				draw_style_box(caja_llena, caja)

## Se vacían por cuartos.
func _corazon(i: int, lleno: float) -> void:
	# El tamaño lo fija el diseño: si ganas corazones, crecen hacia abajo sin encogerse.
	var lado := minf((size.x - hueco * (columnas - 1)) / columnas, (size.y - hueco * (_filas - 1)) / _filas)
	var caja := Rect2(Vector2(i % columnas, i / columnas) * (lado + hueco), Vector2(lado, lado))
	draw_texture_rect(imagen, caja.grow(lado * 0.09), false, Color(0, 0, 0, 0.55))
	draw_texture_rect(imagen, caja, false, fondo)
	lleno = ceilf(lleno * 4.0 - 0.001) / 4.0
	if lleno > 0.0:
		var t := imagen.get_size()
		draw_texture_rect_region(imagen, Rect2(caja.position, Vector2(lado * lleno, lado)), Rect2(Vector2.ZERO, Vector2(t.x * lleno, t.y)), color)

func _orbe() -> void:
	var radio := minf(size.x, size.y) / 2.0 - grosor
	var centro := size / 2.0
	draw_circle(centro, radio, fondo)
	if valor > 0.0:
		var t := Time.get_ticks_msec() / 1000.0
		var nivel := centro.y + radio - radio * 2.0 * valor
		var puntos := PackedVector2Array()
		for k in 33:
			var x := lerpf(-radio, radio, k / 32.0)
			var alto := sqrt(maxf(radio * radio - x * x, 0.0))
			var ola := sin(x * 0.09 + t * 2.2) * radio * 0.035 * (1.0 if valor < 1.0 else 0.0)
			puntos.append(centro + Vector2(x, clampf(nivel + ola - centro.y, -alto, alto)))
		for k in 33:
			var x := lerpf(radio, -radio, k / 32.0)
			puntos.append(centro + Vector2(x, sqrt(maxf(radio * radio - x * x, 0.0)) + 0.01))
		if not Geometry2D.triangulate_polygon(puntos).is_empty():
			draw_colored_polygon(puntos, color)
	draw_arc(centro, radio + grosor / 2.0, 0.0, TAU, 72, imagen_borde, grosor, true)

func _postura() -> void:
	var c := size / 2.0
	var alto := size.y / 2.0
	var huso := func(medio: float, h: float) -> PackedVector2Array:
		var punta := minf(medio, size.x * 0.06)
		return PackedVector2Array([c + Vector2(-medio, 0), c + Vector2(-medio + punta, -h), c + Vector2(medio - punta, -h), c + Vector2(medio, 0), c + Vector2(medio - punta, h), c + Vector2(-medio + punta, h)])
	draw_colored_polygon(huso.call(size.x / 2.0, alto), fondo)
	if valor > 0.01:
		draw_colored_polygon(huso.call(size.x / 2.0 * valor, alto * 0.72), color)
	draw_rect(Rect2(c - Vector2(1.5, alto * 1.5), Vector2(3, alto * 3.0)), imagen_borde)
