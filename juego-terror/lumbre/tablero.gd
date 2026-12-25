extends Control
## Tablero de casos: tarjetas clavadas y unidas con hilo. Se arrastra, se acerca con la rueda y se pulsa para leer.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
const TARJETAS := {"carpeta": Vector2(250, 320), "nota": Vector2(220, 240), "foto": Vector2(200, 236)}
const PASO := Vector2(330, 270)
const EN_FILA := 4

@export var categoria: String = ""
@export var carpeta: Texture2D
@export var nota: Texture2D
@export var foto: Texture2D
@export var fuente: Font
@export var tamano: int = 24
@export var color: Color = Color.WHITE ## Letra del texto que se lee abajo
@export var fondo: Color = Color(0, 0, 0, 0.8)
@export var hilo: Color = Color(0.75, 0.15, 0.12)

var juego: Node
var pantalla: Control
var _tarjetas: Array = []
var _imagenes: Dictionary = {}
var _escala := 1.0
var _desplaza := Vector2.ZERO
var _elegida := ""
var _arrastra := false
var _movido := 0.0
var _aparece: Dictionary = {}

func enlazar(nuevo_juego: Node, nueva_pantalla: Control) -> void:
	juego = nuevo_juego
	pantalla = nueva_pantalla

func actualizar() -> void:
	var fichas := BaseLumbre.todas_las_fichas().filter(func(f): return f.categoria == categoria and juego.fichas.has(f.id))
	var antes := _tarjetas.size()
	_tarjetas = _tender(fichas)
	for t in _tarjetas:
		if not _aparece.has(t.id):
			_aparece[t.id] = Time.get_ticks_msec() if antes > 0 else 0
	if antes != _tarjetas.size():
		_encajar()
	queue_redraw()

func _tender(fichas: Array) -> Array:
	var ids := fichas.map(func(f): return f.id)
	var puestas: Array = []
	var vistas: Dictionary = {}
	var fila := [0]
	for f in fichas:
		if f.enlace == "" or f.enlace == f.id or not ids.has(f.enlace):
			_colgar(f, 0, fichas, puestas, vistas, fila)
	for f in fichas:
		_colgar(f, 0, fichas, puestas, vistas, fila)
	return puestas

func _colgar(f: Dictionary, nivel: int, fichas: Array, puestas: Array, vistas: Dictionary, fila: Array) -> float:
	if vistas.has(f.id):
		return NAN
	vistas[f.id] = true
	var alturas: Array = []
	var sueltas: Array = []
	for h in fichas:
		if h.enlace != f.id or vistas.has(h.id):
			continue
		if not fichas.any(func(x): return x.enlace == h.id):
			sueltas.append(h)
			continue
		var y := _colgar(h, nivel + 1, fichas, puestas, vistas, fila)
		if not is_nan(y):
			alturas.append(y)
	# Las que no tienen nada debajo van en fila, enhebradas una tras otra.
	for i in sueltas.size():
		vistas[sueltas[i].id] = true
		if i % EN_FILA == 0:
			alturas.append(fila[0] * PASO.y)
			fila[0] += 1
		puestas.append({"id": sueltas[i].id, "desde": sueltas[i - 1].id if i % EN_FILA else f.id, "clase": "foto" if sueltas[i].icono != "" else "nota", "sitio": Vector2((nivel + 1 + i % EN_FILA) * PASO.x, alturas[-1])})
	var altura: float
	if alturas.is_empty():
		altura = fila[0] * PASO.y
		fila[0] += 1
	else:
		altura = (alturas.min() + alturas.max()) / 2.0
	puestas.append({"id": f.id, "desde": f.enlace, "clase": "carpeta" if nivel == 0 else "foto" if f.icono != "" else "nota", "sitio": Vector2(nivel * PASO.x, altura)})
	return altura

func _encajar() -> void:
	if _tarjetas.is_empty():
		return
	var caja := Rect2(_tarjetas[0].sitio, Vector2.ZERO)
	for t in _tarjetas:
		var m: Vector2 = TARJETAS[t.clase]
		caja = caja.merge(Rect2(t.sitio - m / 2.0, m))
	caja = caja.grow(40)
	_escala = clampf(minf(size.x / caja.size.x, size.y / caja.size.y), 0.3, 1.15)
	_desplaza = size / 2.0 - caja.get_center() * _escala

func _process(_delta: float) -> void:
	# Solo mientras alguna tarjeta nueva esté cayendo sobre el tablero.
	if is_visible_in_tree() and _aparece.values().any(func(t): return Time.get_ticks_msec() - t < 700):
		queue_redraw()

func _alfiler(t: Dictionary) -> Vector2:
	return t.sitio - Vector2(0, TARJETAS[t.clase].y * 0.44)

func _draw() -> void:
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		_tarjeta(t)
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		for otra in _tarjetas:
			if otra.id == t.desde and otra.id != t.id:
				_hilo(_alfiler(otra), _alfiler(t))
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		var p := _alfiler(t)
		draw_circle(p + Vector2(3, 4), 7.0, Color(0, 0, 0, 0.45))
		draw_circle(p, 7.0, hilo)
		draw_circle(p - Vector2(2, 2), 2.5, Color(1, 1, 1, 0.6))
	draw_set_transform(Vector2.ZERO)
	if _elegida != "":
		_lectura()

func _hilo(a: Vector2, b: Vector2) -> void:
	var puntos := PackedVector2Array()
	var sombra := PackedVector2Array()
	for i in 17:
		var k := i / 16.0
		var p := a.lerp(b, k) + Vector2(0, sin(k * PI) * a.distance_to(b) * 0.05)
		puntos.append(p)
		sombra.append(p + Vector2(4, 6))
	draw_polyline(sombra, Color(0, 0, 0, 0.35), 3.0, true)
	draw_polyline(puntos, hilo, 3.0, true)

func _tarjeta(t: Dictionary) -> void:
	var f: Dictionary = BaseLumbre.ficha(t.id)
	var m: Vector2 = TARJETAS[t.clase]
	var nueva := clampf((Time.get_ticks_msec() - _aparece.get(t.id, 0)) / 450.0, 0.0, 1.0)
	var salto := 1.0 + 0.5 * pow(1.0 - nueva, 3.0)
	var giro := deg_to_rad((t.id.hash() % 9) - 4)
	draw_set_transform(_desplaza + t.sitio * _escala, giro, Vector2.ONE * _escala * salto)
	var caja := Rect2(-m / 2.0, m)
	if t.id == _elegida:
		draw_rect(caja.grow(7), Color(hilo, 0.9), false, 4.0)
	draw_texture_rect({"carpeta": carpeta, "nota": nota, "foto": foto}[t.clase], caja, false, Color(1, 1, 1, nueva))
	var tinta := Color(0.13, 0.11, 0.09, nueva)
	if t.clase == "foto":
		if not _imagenes.has(t.id):
			_imagenes[t.id] = load("res://lumbre/" + f.icono)
		draw_texture_rect(_imagenes[t.id], Rect2(-m.x * 0.27, -m.y * 0.39, m.x * 0.52, m.x * 0.52), false, Color(1, 1, 1, 0.85 * nueva) if f.foto else Color(0.82, 0.88, 0.84, 0.85 * nueva))
		_escribir(f.titulo, Rect2(caja.position + Vector2(12, m.y * 0.76), Vector2(m.x - 30, m.y * 0.2)), 19, tinta, 2)
	elif t.clase == "nota":
		_escribir(f.titulo, Rect2(caja.position + Vector2(14, 12), Vector2(m.x - 34, 50)), 25, tinta, 2)
		_escribir(f.texto, Rect2(caja.position + Vector2(14, m.y * 0.31), Vector2(m.x - 34, m.y * 0.62)), 17, tinta, 7)
	else:
		_escribir(f.titulo, Rect2(caja.position + Vector2(24, m.y * 0.4), Vector2(m.x - 60, m.y * 0.4)), 32, tinta, 4)

func _escribir(texto: String, caja: Rect2, cuerpo: int, tinta: Color, lineas: int) -> void:
	draw_multiline_string(fuente, caja.position + Vector2(0, fuente.get_ascent(cuerpo)), texto, HORIZONTAL_ALIGNMENT_CENTER if lineas <= 4 else HORIZONTAL_ALIGNMENT_LEFT, caja.size.x, cuerpo, lineas, tinta)

func _lectura() -> void:
	var f: Dictionary = BaseLumbre.ficha(_elegida)
	var ancho := minf(size.x * 0.72, 1000.0)
	var alto := fuente.get_multiline_string_size(f.texto, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, tamano).y + tamano * 2.9
	var caja := Rect2(Vector2((size.x - ancho) / 2.0, size.y - alto - 10), Vector2(ancho, alto))
	draw_rect(caja, fondo)
	draw_rect(Rect2(caja.position, Vector2(4, alto)), hilo)
	draw_string(fuente, caja.position + Vector2(24, tamano * 1.6), f.titulo, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, int(tamano * 1.25), color)
	draw_multiline_string(fuente, caja.position + Vector2(24, tamano * 3.0), f.texto, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, tamano, -1, Color(color, 0.85))

func en_pantalla(id: String) -> Vector2:
	for t in _tarjetas:
		if t.id == id:
			return global_position + _desplaza + t.sitio * _escala
	return Vector2(-1, -1)

func _gui_input(evento: InputEvent) -> void:
	if evento is InputEventMouseMotion and _arrastra:
		_desplaza += evento.relative
		_movido += evento.relative.length()
		queue_redraw()
	elif evento is InputEventMouseButton:
		if evento.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN] and evento.pressed:
			var nueva := clampf(_escala * (1.12 if evento.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.12), 0.3, 2.5)
			_desplaza = evento.position - (evento.position - _desplaza) * nueva / _escala
			_escala = nueva
			queue_redraw()
		elif evento.button_index == MOUSE_BUTTON_LEFT:
			_arrastra = evento.pressed
			if evento.pressed:
				_movido = 0.0
			elif _movido < 6.0:
				_pulsar((evento.position - _desplaza) / _escala)
	accept_event()

func _pulsar(punto: Vector2) -> void:
	var antes := _elegida
	_elegida = ""
	for t in _tarjetas:
		var m: Vector2 = TARJETAS[t.clase]
		if Rect2(t.sitio - m / 2.0, m).has_point(punto):
			_elegida = t.id
	if _elegida != "" and _elegida != antes:
		pantalla.sonar("tocar")
	queue_redraw()
