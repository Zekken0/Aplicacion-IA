class_name WorldMapView
extends Control
## Vista del mapa con zoom y desplazamiento.
##
## - Rueda del ratón: acercar/alejar hacia el cursor. Doble clic: acercar ahí.
## - Arrastrar con cualquier botón: mover el mapa. WASD o flechas también.
## - [method center_on_player]: vuelve a centrar en el jugador.
##
## El fondo es una textura horneada ([WorldMapBaker]); encima se dibujan en cada
## frame, siempre nítidos, los nombres ([MapMarker]), el jugador, la brújula y la
## escala. Cada tipo de nombre aparece o se desvanece según el zoom, como en un
## mapa de verdad: de lejos las comarcas, de cerca los edificios.


## Lugar sobre el que está el ratón (o null). Útil para mostrar su descripción.
signal hovered_marker_changed(marker: MapMarker)

## Zoom mínimo y máximo, relativos a "todo el mapa cabe en pantalla".
@export var min_zoom: float = 0.9
@export var max_zoom: float = 5.0
## Zoom al abrir el mapa por primera vez.
@export var start_zoom: float = 2.4
## Velocidad de desplazamiento con teclado (pantallas por segundo).
@export var key_pan_speed: float = 0.6

var map_texture: Texture2D:
	set(value):
		map_texture = value
		queue_redraw()
## Zona del mundo que cubre la textura (x, z mínimos y tamaño).
var map_rect := Rect2(-100, -100, 200, 200)
## La textura ya trae rotulados algunos nombres (mapa dibujado): esos no se repiten.
var labels_in_texture := false
## Cuando la textura horneada se amplía más de esto, la vegetación se dibuja en vivo.
@export var live_vegetation_threshold: float = 1.15

var _vegetation_texture: Texture2D
var _vegetation_symbols: Array[Vector4] = []
var _bake_pixels_per_meter := 10.0

var _center := Vector2.ZERO
var _scale := 1.0
var _target_center := Vector2.ZERO
var _target_scale := 1.0
var _initialized := false
var _dragging := false
var _drag_moved := false
var _player: Node3D
var _markers: Array[MapMarker] = []
var _hovered: MapMarker
var _time := 0.0
var _spaced_fonts: Dictionary = {}


func _ready() -> void:
	clip_contents = true
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_ALL
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	resized.connect(_clamp_view)


## Capa de vegetación horneada y los símbolos para dibujarla en vivo de cerca.
func set_vegetation(texture: Texture2D, symbols: Array[Vector4], pixels_per_meter: float) -> void:
	_vegetation_texture = texture
	_vegetation_symbols = symbols
	_bake_pixels_per_meter = pixels_per_meter
	queue_redraw()


## Llamar al mostrar el mapa: busca al jugador y los marcadores.
func open() -> void:
	_player = get_tree().get_first_node_in_group("player") as Node3D
	_markers.clear()
	for node in get_tree().get_nodes_in_group(MapMarker.GROUP):
		_markers.append(node as MapMarker)
	grab_focus()


## Primera vez: espera a que el contenedor tenga su tamaño real para encuadrar.
func _initialize_view() -> void:
	_initialized = true
	_target_scale = _fit_scale() * start_zoom
	_scale = _target_scale
	center_on_player(true)


func center_on_player(instant := false) -> void:
	if _player:
		_target_center = Vector2(_player.global_position.x, _player.global_position.z)
	_clamp_view()
	if instant:
		_center = _target_center
		_scale = _target_scale


## Acerca (factor > 1) o aleja (factor < 1) manteniendo fijo el punto de pantalla.
func zoom_at(screen_pos: Vector2, factor: float) -> void:
	var anchor := _to_world(screen_pos, _target_center, _target_scale)
	_target_scale = clampf(_target_scale * factor, _fit_scale() * min_zoom, _fit_scale() * max_zoom)
	_target_center = anchor - (screen_pos - size * 0.5) / _target_scale
	_clamp_view()


## Zoom actual relativo a "todo el mapa en pantalla".
func get_zoom() -> float:
	return _scale / _fit_scale()


func _fit_scale() -> float:
	return minf(size.x, size.y) / map_rect.size.x


func _to_world(screen: Vector2, center: Vector2, scale: float) -> Vector2:
	return center + (screen - size * 0.5) / scale


func _to_screen(world: Vector2) -> Vector2:
	return size * 0.5 + (world - _center) * _scale


func _clamp_view() -> void:
	# El centro no puede alejarse tanto que se vea más allá del borde del papel.
	var half_view := size * 0.5 / maxf(_target_scale, 0.0001)
	var lo := map_rect.position + half_view
	var hi := map_rect.end - half_view
	_target_center.x = clampf(_target_center.x, minf(lo.x, map_rect.get_center().x), maxf(hi.x, map_rect.get_center().x))
	_target_center.y = clampf(_target_center.y, minf(lo.y, map_rect.get_center().y), maxf(hi.y, map_rect.get_center().y))


## Pellizcar con dos dedos para acercar o alejar (pantallas táctiles).
var _pinch_fingers := {}


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		_pinch_fingers.clear()
		return
	var touch := event as InputEventScreenTouch
	if touch:
		if touch.pressed and get_global_rect().has_point(touch.position):
			_pinch_fingers[touch.index] = touch.position
		else:
			_pinch_fingers.erase(touch.index)
		return
	var drag := event as InputEventScreenDrag
	if drag and _pinch_fingers.has(drag.index):
		if _pinch_fingers.size() == 2:
			var other_pos: Vector2 = Vector2.ZERO
			for k: int in _pinch_fingers:
				if k != drag.index:
					other_pos = _pinch_fingers[k]
			var before := other_pos.distance_to(_pinch_fingers[drag.index])
			var after := other_pos.distance_to(drag.position)
			if before > 10.0 and after > 10.0:
				_dragging = false
				zoom_at((other_pos + drag.position) * 0.5 - get_global_rect().position, after / before)
		_pinch_fingers[drag.index] = drag.position


func _gui_input(event: InputEvent) -> void:
	var mb := event as InputEventMouseButton
	if mb:
		if mb.pressed and mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom_at(mb.position, 1.2)
		elif mb.pressed and mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom_at(mb.position, 1.0 / 1.2)
		elif mb.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE]:
			if mb.double_click and mb.button_index == MOUSE_BUTTON_LEFT:
				zoom_at(mb.position, 2.0)
			_dragging = mb.pressed
			_drag_moved = false
		accept_event()
		return
	var motion := event as InputEventMouseMotion
	if motion:
		if _dragging:
			_target_center -= motion.relative / _scale
			_clamp_view()
			_center = _target_center  # arrastrar sin retraso
			_drag_moved = true
		_update_hover(motion.position)
		accept_event()
	var pan := event as InputEventPanGesture
	if pan:
		_target_center += pan.delta * 20.0 / _scale
		_clamp_view()
	var magnify := event as InputEventMagnifyGesture
	if magnify:
		zoom_at(magnify.position, magnify.factor)


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_time += delta
	if not _initialized:
		if size.x < 64.0 or size.y < 64.0:
			return
		_initialize_view()
	# Desplazamiento con teclado.
	var dir := Vector2.ZERO
	if Input.is_action_pressed("move_left") or Input.is_key_pressed(KEY_LEFT):
		dir.x -= 1
	if Input.is_action_pressed("move_right") or Input.is_key_pressed(KEY_RIGHT):
		dir.x += 1
	if Input.is_action_pressed("move_forward") or Input.is_key_pressed(KEY_UP):
		dir.y -= 1
	if Input.is_action_pressed("move_backward") or Input.is_key_pressed(KEY_DOWN):
		dir.y += 1
	if dir != Vector2.ZERO:
		_target_center += dir.normalized() * size.y * key_pan_speed * delta / _scale
		_clamp_view()
	# Zoom y desplazamiento suaves.
	var t := 1.0 - exp(-delta * 14.0)
	_scale = lerpf(_scale, _target_scale, t)
	_center = _center.lerp(_target_center, t)
	queue_redraw()


func _update_hover(mouse: Vector2) -> void:
	var best: MapMarker = null
	var best_d := 22.0
	var zoom := get_zoom()
	for m in _markers:
		if _marker_alpha(m, zoom) < 0.3:
			continue
		var d := mouse.distance_to(_to_screen(m.get_map_position()))
		if d < best_d:
			best_d = d
			best = m
	if best != _hovered:
		_hovered = best
		hovered_marker_changed.emit(best)


## Cuánto se ve cada tipo de marcador según el zoom (0-1).
func _marker_alpha(m: MapMarker, zoom: float) -> float:
	match m.kind:
		MapMarker.Kind.REGION:
			return 1.0 - smoothstep(1.6, 2.6, zoom)
		MapMarker.Kind.EDIFICIO:
			return smoothstep(2.6, 3.4, zoom)
		MapMarker.Kind.INTERES:
			return smoothstep(1.4, 2.0, zoom)
	return 1.0


# ---------------------------------------------------------------------------
# Dibujo
# ---------------------------------------------------------------------------

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.1, 0.085, 0.07))
	if map_texture:
		draw_texture_rect(map_texture, Rect2(_to_screen(map_rect.position), map_rect.size * _scale), false)
		_draw_vegetation()
	else:
		_text(UIStyle.FONT_ITALIC, "Dibujando el mapa...", size * 0.5, 22, UIStyle.PARCHMENT_DIM, 0)
		return
	var zoom := get_zoom()
	for pass_kind in [MapMarker.Kind.REGION, MapMarker.Kind.EDIFICIO, MapMarker.Kind.INTERES,
			MapMarker.Kind.ASENTAMIENTO, MapMarker.Kind.PELIGRO]:
		for m in _markers:
			if m.kind == pass_kind:
				_draw_marker(m, zoom)
	_draw_player()
	_draw_compass(Vector2(size.x - 62, 66), 40.0)
	_draw_scale_bar(Vector2(24, size.y - 30))
	# Sombra interior para que el papel parezca dentro del marco.
	for i in 6:
		draw_rect(Rect2(Vector2.ZERO, size).grow(-i * 2.0), Color(0, 0, 0, 0.09 - i * 0.014), false, 2.0)


## De lejos, la capa horneada; de cerca, cada árbol visible a plumilla (siempre nítido).
func _draw_vegetation() -> void:
	if _scale <= _bake_pixels_per_meter * live_vegetation_threshold or _vegetation_symbols.is_empty():
		if _vegetation_texture:
			draw_texture_rect(_vegetation_texture, Rect2(_to_screen(map_rect.position), map_rect.size * _scale), false)
		return
	var margin := 3.0
	var lo := _to_world(Vector2.ZERO, _center, _scale) - Vector2(margin, margin)
	var hi := _to_world(size, _center, _scale) + Vector2(margin, margin)
	for s in _vegetation_symbols:
		if s.y < lo.x or s.y > hi.x or s.z < lo.y or s.z > hi.y:
			continue
		MapIcons.vegetation(self, int(s.x), _to_screen(Vector2(s.y, s.z)), s.w * _scale, Vector2(s.y, s.z))


func _draw_marker(m: MapMarker, zoom: float) -> void:
	var alpha := _marker_alpha(m, zoom)
	if alpha <= 0.01:
		return
	var p := _to_screen(m.get_map_position())
	if not Rect2(Vector2.ZERO, size).grow(200).has_point(p):
		return
	var hovered := m == _hovered
	if hovered:
		draw_circle(p, 20.0, Color(UIStyle.GOLD, 0.25))
		draw_arc(p, 20.0, 0, TAU, 32, Color(UIStyle.GOLD, 0.8), 1.5, true)
	if labels_in_texture and m.drawn_on_map:
		# Ya está dibujado en el mapa: solo se mantiene el icono de peligro/interés.
		if m.kind == MapMarker.Kind.PELIGRO:
			MapIcons.danger(self, p, 26.0, alpha)
		elif m.kind == MapMarker.Kind.INTERES:
			MapIcons.interest(self, p, 16.0, alpha)
		return
	match m.kind:
		MapMarker.Kind.REGION:
			_text(UIStyle.FONT_TITLE, m.title.to_upper(), p, 30, Color(UIStyle.INK, 0.5 * alpha), 0, 4)
		MapMarker.Kind.ASENTAMIENTO:
			# De cerca, el icono se aparta y el nombre sube al borde del pueblo.
			var near := smoothstep(2.2, 3.2, zoom)
			MapIcons.settlement(self, p, 26.0, alpha * (1.0 - near))
			var label_y := lerpf(p.y - 30.0, _to_screen(m.get_map_position() - Vector2(0, m.radius * 0.85)).y, near)
			_text(UIStyle.FONT_TITLE, m.title, Vector2(p.x, label_y), 26, Color(UIStyle.INK, alpha), 5)
		MapMarker.Kind.PELIGRO:
			MapIcons.danger(self, p, 26.0, alpha)
			_text(UIStyle.FONT_SMALLCAPS_BOLD, m.title, p + Vector2(0, 30), 20, Color(UIStyle.BLOOD.darkened(0.2), alpha), 5)
		MapMarker.Kind.EDIFICIO:
			_text(UIStyle.FONT_ITALIC, m.title, p, 18, Color(UIStyle.INK, alpha), 4)
		MapMarker.Kind.INTERES:
			MapIcons.interest(self, p, 16.0, alpha)
			_text(UIStyle.FONT_ITALIC, m.title, p + Vector2(0, 22), 17, Color(UIStyle.INK, alpha), 4)


## Texto centrado en [param pos] con un halo de papel alrededor para que se lea.
func _text(font: Font, text: String, pos: Vector2, font_size: int, color: Color, halo := 0, extra_spacing := 0) -> void:
	var f := font
	if extra_spacing > 0:
		var key := "%d|%d" % [font.get_instance_id(), extra_spacing]
		if not _spaced_fonts.has(key):
			var v := FontVariation.new()
			v.base_font = font
			v.spacing_glyph = extra_spacing
			_spaced_fonts[key] = v
		f = _spaced_fonts[key]
	var w := f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x
	var baseline := pos + Vector2(-w * 0.5, f.get_ascent(font_size) * 0.5 - f.get_descent(font_size) * 0.3)
	if halo > 0:
		draw_string_outline(f, baseline, text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, halo,
				Color(UIStyle.PAPER.lightened(0.1), color.a * 0.75))
	draw_string(f, baseline, text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, color)


func _draw_player() -> void:
	if _player == null or not is_instance_valid(_player):
		return
	var p := _to_screen(Vector2(_player.global_position.x, _player.global_position.z))
	var forward := -_player.global_basis.z
	var angle := Vector2(forward.x, forward.z).angle()
	var pulse := 0.5 + 0.5 * sin(_time * 3.0)
	draw_circle(p, 16.0 + pulse * 6.0, Color(UIStyle.GOLD, 0.12 + 0.1 * (1.0 - pulse)))
	draw_arc(p, 16.0 + pulse * 6.0, 0, TAU, 32, Color(UIStyle.GOLD, 0.5 * (1.0 - pulse)), 1.5, true)
	MapIcons.player(self, p, angle, 14.0)


## Rosa de los vientos (el norte del mapa es -Z del mundo, hacia arriba).
func _draw_compass(c: Vector2, r: float) -> void:
	draw_circle(c, r + 4.0, Color(UIStyle.PAPER, 0.55))
	draw_arc(c, r + 4.0, 0, TAU, 48, Color(UIStyle.INK, 0.7), 1.5, true)
	draw_arc(c, r - 6.0, 0, TAU, 48, Color(UIStyle.INK, 0.35), 1.0, true)
	for i in 4:
		var a := i * PI * 0.5 - PI * 0.5
		var tip := c + Vector2.from_angle(a) * (r - 2.0)
		var left := c + Vector2.from_angle(a - PI * 0.25) * r * 0.22
		var right := c + Vector2.from_angle(a + PI * 0.25) * r * 0.22
		draw_colored_polygon(PackedVector2Array([c, left, tip]), Color(UIStyle.INK, 0.85))
		draw_colored_polygon(PackedVector2Array([c, tip, right]), Color(UIStyle.PAPER.lightened(0.15), 0.95))
		draw_polyline(PackedVector2Array([left, tip, right]), Color(UIStyle.INK, 0.85), 1.0, true)
	for i in 4:
		var a := i * PI * 0.5 + PI * 0.25 - PI * 0.5
		draw_line(c, c + Vector2.from_angle(a) * r * 0.55, Color(UIStyle.INK, 0.5), 1.5, true)
	draw_circle(c, 3.0, UIStyle.GOLD)
	var letters := ["N", "E", "S", "O"]
	for i in 4:
		var a := i * PI * 0.5 - PI * 0.5
		var col := UIStyle.BLOOD if i == 0 else UIStyle.INK
		_text(UIStyle.FONT_TITLE, letters[i], c + Vector2.from_angle(a) * (r + 15.0), 16, col, 3)


## Barra de escala con un largo "redondo" (5, 10, 25, 50... metros).
func _draw_scale_bar(origin: Vector2) -> void:
	var meters := 5.0
	for candidate: float in [5.0, 10.0, 20.0, 25.0, 50.0, 100.0]:
		meters = candidate
		if candidate * _scale >= 90.0:
			break
	var length := meters * _scale
	var h := 7.0
	draw_rect(Rect2(origin - Vector2(8, 26), Vector2(length + 52, 40)), Color(UIStyle.PAPER, 0.5))
	for i in 4:
		var seg := Rect2(origin + Vector2(length * i / 4.0, -h), Vector2(length / 4.0, h))
		draw_rect(seg, UIStyle.INK if i % 2 == 0 else UIStyle.PAPER.lightened(0.15))
	draw_rect(Rect2(origin + Vector2(0, -h), Vector2(length, h)), UIStyle.INK, false, 1.2)
	_text(UIStyle.FONT_SMALLCAPS, "0", origin + Vector2(0, -h - 10), 15, UIStyle.INK)
	_text(UIStyle.FONT_SMALLCAPS, "%d m" % meters, origin + Vector2(length + 4, -h - 10), 15, UIStyle.INK)
