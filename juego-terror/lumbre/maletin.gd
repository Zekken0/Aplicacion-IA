extends Control
## Maletín: cada objeto ocupa varias casillas. Se arrastra con el ratón y se gira con R o clic derecho.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var columnas: int = 10
@export var filas: int = 6
@export var lado: float = 60.0
@export var separacion: float = 2.0
@export var caja: StyleBox
@export var caja_objeto: StyleBox
@export var caja_elegida: StyleBox
@export var fuente: Font
@export var tamano: int = 22
@export var color: Color = Color.WHITE
@export var color_tecla: Color = Color.WHITE

var juego: Node
var pantalla: Control
var _arrastrado := -1
var _girado := false
var _agarre := Vector2.ZERO ## Casilla del objeto por la que se coge, en fracción
var _raton := Vector2.ZERO
var _origen := Vector2.ZERO
var _movido := false
var _imagenes: Dictionary = {} ## Sin guardarlas, Godot las libera antes de pintarlas

func enlazar(nuevo_juego: Node, nueva_pantalla: Control) -> void:
	juego = nuevo_juego
	pantalla = nueva_pantalla
	visibility_changed.connect(func(): _arrastrado = -1)

func actualizar() -> void:
	columnas = juego.maletin_tamano.x
	filas = juego.maletin_tamano.y
	if _arrastrado >= juego.maletin.size():
		_arrastrado = -1
	queue_redraw()

func girar() -> bool:
	if _arrastrado < 0 or not _movido:
		return false
	_girado = not _girado
	_agarre = Vector2(_agarre.y, _agarre.x)
	pantalla.sonar("pasar")
	queue_redraw()
	return true

func _rect(celda: Vector2, medida: Vector2) -> Rect2:
	return Rect2(celda * (lado + separacion), medida * (lado + separacion) - Vector2(separacion, separacion))

func _celda(punto: Vector2) -> Vector2i:
	return Vector2i((punto / (lado + separacion)).floor())

func _medidas_arrastre() -> Vector2i:
	var c: Dictionary = juego.maletin[_arrastrado].duplicate()
	c.girado = _girado
	return juego.medidas(c)

func _destino() -> Vector2i:
	return Vector2i((_raton / (lado + separacion) - _agarre * Vector2(_medidas_arrastre())).round())

func _gui_input(evento: InputEvent) -> void:
	if juego == null:
		return
	if evento is InputEventMouseMotion:
		_raton = evento.position
		if _arrastrado >= 0:
			if not _movido and _raton.distance_to(_origen) > 6.0:
				_movido = true
				pantalla.sonar("coger")
			queue_redraw()
	elif evento is InputEventMouseButton:
		_raton = evento.position
		if evento.button_index == MOUSE_BUTTON_RIGHT and evento.pressed:
			if not girar():
				var i := _bajo(_raton)
				if i >= 0:
					juego.usar("maletin", i)
		elif evento.button_index == MOUSE_BUTTON_LEFT:
			if evento.pressed:
				_pulsar(evento.double_click)
			elif _arrastrado >= 0:
				var i := _arrastrado
				_arrastrado = -1
				if _movido:
					var destino := Vector2i.ZERO
					_arrastrado = i
					destino = _destino()
					_arrastrado = -1
					juego.seleccion = {"contenedor": "maletin", "indice": i}
					juego.mover_en_maletin(i, destino, _girado)
				_movido = false
				queue_redraw()
		accept_event()

func _pulsar(doble: bool) -> void:
	var i := _bajo(_raton)
	if i < 0:
		juego.elegir("maletin", -1)
		return
	if doble:
		juego.usar("maletin", i)
		return
	juego.elegir("maletin", i)
	var c: Dictionary = juego.maletin[i]
	_arrastrado = i
	_movido = false
	_girado = c.girado
	_origen = _raton
	_agarre = (_raton / (lado + separacion) - Vector2(c.x, c.y)) / Vector2(juego.medidas(c))

func _bajo(punto: Vector2) -> int:
	var debajo: Array = juego.en_zona(_celda(punto), Vector2i.ONE)
	return debajo[0] if not debajo.is_empty() else -1

func _draw() -> void:
	for y in filas:
		for x in columnas:
			var r := _rect(Vector2(x, y), Vector2.ONE)
			draw_style_box(caja, r)
			var m := r.get_center()
			var cruz := Color(color, 0.16)
			draw_line(m - Vector2(3, 3), m + Vector2(3, 3), cruz)
			draw_line(m - Vector2(3, -3), m + Vector2(3, -3), cruz)
	if juego == null:
		return
	for i in juego.maletin.size():
		if i != _arrastrado or not _movido:
			var c: Dictionary = juego.maletin[i]
			_ficha(c, _rect(Vector2(c.x, c.y), juego.medidas(c)), c.girado, juego.seleccion == {"contenedor": "maletin", "indice": i})
	if _arrastrado >= 0 and _movido:
		var medida := _medidas_arrastre()
		var destino := _destino()
		var debajo: Array = juego.en_zona(destino, medida, _arrastrado)
		if not debajo.has(-1):
			draw_rect(_rect(destino, medida), Color(0.45, 0.85, 0.5, 0.28) if debajo.is_empty() else Color(0.9, 0.75, 0.3, 0.28) if debajo.size() == 1 else Color(0.9, 0.3, 0.25, 0.3))
		var r := _rect(Vector2.ZERO, medida)
		r.position = _raton - _agarre * r.size
		_ficha(juego.maletin[_arrastrado], r, _girado, true)

func _ficha(c: Dictionary, r: Rect2, girado: bool, elegida: bool) -> void:
	draw_style_box(caja_elegida if elegida else caja_objeto, r)
	var o: Dictionary = BaseLumbre.objeto(c.id)
	if o.icono != "":
		if not _imagenes.has(c.id):
			_imagenes[c.id] = load("res://lumbre/" + o.icono)
		var imagen: Texture2D = _imagenes[c.id]
		var hueco := (Vector2(r.size.y, r.size.x) if girado else r.size) - Vector2(8, 8)
		var escala := minf(hueco.x / imagen.get_width(), hueco.y / imagen.get_height())
		var medida := imagen.get_size() * escala
		draw_set_transform(r.get_center(), PI / 2.0 if girado else 0.0)
		draw_texture_rect(imagen, Rect2(-medida / 2.0, medida), false, Color.WHITE if o.foto else Color(o.colorRareza))
		draw_set_transform(Vector2.ZERO)
	# Esquina doblada en lo elegido, número de atajo y cantidad.
	if elegida:
		var e := r.position + Vector2(r.size.x - 4, 4)
		draw_colored_polygon(PackedVector2Array([e, e - Vector2(16, 0), e + Vector2(0, 16)]), Color(color, 0.8))
	for numero in juego.atajos:
		if juego.atajos[numero] == c.id:
			draw_rect(Rect2(r.position + Vector2(5, 5), Vector2(20, 20)), color_tecla)
			draw_string(fuente, r.position + Vector2(5, 21), numero, HORIZONTAL_ALIGNMENT_CENTER, 20, 17, Color.BLACK if color_tecla.get_luminance() > 0.45 else Color.WHITE)
	if int(o.pila) > 1:
		draw_string(fuente, Vector2(r.position.x, r.end.y - 7), str(c.cantidad), HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 8, tamano, color)
