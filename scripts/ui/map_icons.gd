class_name MapIcons
extends RefCounted
## Dibujos del mapa (tinta sobre pergamino), compartidos por el mapa y su leyenda.
## Todos reciben el CanvasItem donde dibujar, el centro y un tamaño en píxeles.



static func player(ci: CanvasItem, p: Vector2, angle: float, s: float, alpha := 1.0) -> void:
	var dir := Vector2.from_angle(angle)
	var side := dir.orthogonal()
	var pts := PackedVector2Array([
		p + dir * s, p - dir * s * 0.6 + side * s * 0.7, p - dir * s * 0.25, p - dir * s * 0.6 - side * s * 0.7])
	ci.draw_colored_polygon(pts, Color(UIStyle.GOLD, alpha))
	pts.append(pts[0])
	ci.draw_polyline(pts, Color(UIStyle.INK, alpha), maxf(1.5, s * 0.16), true)


static func settlement(ci: CanvasItem, p: Vector2, s: float, alpha := 1.0) -> void:
	var w := s * 0.8
	var body := Rect2(p + Vector2(-w * 0.5, -s * 0.1), Vector2(w, s * 0.55))
	var roof := PackedVector2Array([p + Vector2(-w * 0.62, -s * 0.08), p + Vector2(0, -s * 0.62), p + Vector2(w * 0.62, -s * 0.08)])
	ci.draw_rect(body.grow(1.5), Color(UIStyle.PAPER, alpha * 0.9))
	ci.draw_rect(body, Color(UIStyle.INK, alpha))
	ci.draw_colored_polygon(roof, Color(UIStyle.ROOF, alpha))
	var outline := roof.duplicate()
	outline.append(roof[0])
	ci.draw_polyline(outline, Color(UIStyle.INK, alpha), maxf(1.2, s * 0.09), true)
	ci.draw_rect(Rect2(p + Vector2(-s * 0.08, s * 0.15), Vector2(s * 0.16, s * 0.3)), Color(UIStyle.GOLD, alpha))


static func danger(ci: CanvasItem, p: Vector2, s: float, alpha := 1.0) -> void:
	var col := Color(UIStyle.BLOOD, alpha)
	var outline := Color(UIStyle.PAPER, alpha * 0.85)
	var h := s * 0.55
	for sgn: float in [-1.0, 1.0]:
		var a := p + Vector2(-h * sgn, h)
		var b := p + Vector2(h * sgn, -h)
		ci.draw_line(a, b, outline, s * 0.24, true)
	for sgn: float in [-1.0, 1.0]:
		var a := p + Vector2(-h * sgn, h)
		var b := p + Vector2(h * sgn, -h)
		ci.draw_line(a, b, col, s * 0.12, true)
		# Guarda de la espada.
		var g := a.lerp(b, 0.25)
		var perp := (b - a).normalized().orthogonal() * s * 0.22
		ci.draw_line(g - perp, g + perp, col, s * 0.1, true)


static func interest(ci: CanvasItem, p: Vector2, s: float, alpha := 1.0) -> void:
	var r := s * 0.5
	var pts := PackedVector2Array([p + Vector2(0, -r), p + Vector2(r * 0.75, 0), p + Vector2(0, r), p + Vector2(-r * 0.75, 0)])
	ci.draw_colored_polygon(pts, Color(UIStyle.GOLD.darkened(0.15), alpha))
	pts.append(pts[0])
	ci.draw_polyline(pts, Color(UIStyle.INK, alpha), maxf(1.2, s * 0.1), true)


static func building(ci: CanvasItem, p: Vector2, s: float, alpha := 1.0) -> void:
	var rect := Rect2(p - Vector2(s * 0.5, s * 0.32), Vector2(s, s * 0.64))
	ci.draw_rect(rect, Color(UIStyle.ROOF, alpha))
	ci.draw_rect(rect, Color(UIStyle.INK, alpha), false, maxf(1.0, s * 0.08))
	ci.draw_line(Vector2(rect.position.x, p.y), Vector2(rect.end.x, p.y), Color(UIStyle.INK, alpha * 0.8), maxf(1.0, s * 0.06))


static func road(ci: CanvasItem, p: Vector2, s: float, alpha := 1.0) -> void:
	var pts := PackedVector2Array()
	for i in 9:
		var t := i / 8.0
		pts.append(p + Vector2((t - 0.5) * s, sin(t * TAU) * s * 0.15))
	ci.draw_polyline(pts, Color(UIStyle.INK, alpha * 0.8), s * 0.3, true)
	ci.draw_polyline(pts, Color(UIStyle.ROAD, alpha), s * 0.18, true)


# --- Vegetación (estilo dibujado a mano) -----------------------------------------
# Plumilla sobre pergamino: trazos de tinta algo irregulares, una aguada de acuarela
# que no llena del todo el contorno, sombreado con rayas en el lado de la sombra
# (la luz viene de arriba a la izquierda) y una sombra rayada en el suelo.
# Cada dibujo usa un azar fijo según su posición: siempre sale igual.


## Azar fijo para un dibujo en [param p].
static func _rng_at(p: Vector2, salt: int = 0) -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(Vector3i(roundi(p.x * 4.0), roundi(p.y * 4.0), salt))
	return rng


## Trazo de pluma: subdivide la línea y la hace temblar un poco.
static func _ink(ci: CanvasItem, pts: PackedVector2Array, width: float, rng: RandomNumberGenerator,
		amp: float, color: Color = UIStyle.INK, closed := false) -> void:
	if pts.size() < 2:
		return
	var src := pts.duplicate()
	if closed:
		src.append(src[0])
	# Temblor con su propio azar: la forma no cambia según cuántos puntos tenga el trazo.
	var jitter := RandomNumberGenerator.new()
	jitter.seed = rng.randi()
	var out := PackedVector2Array()
	for i in src.size() - 1:
		var a := src[i]
		var b := src[i + 1]
		var steps := maxi(1, int(a.distance_to(b) / maxf(2.5, amp * 4.0)))
		for k in steps:
			out.append(a.lerp(b, float(k) / steps) + Vector2(jitter.randf_range(-amp, amp), jitter.randf_range(-amp, amp)))
	out.append(src[-1] if not closed else out[0])
	ci.draw_polyline(out, color, maxf(0.8, width), true)


## Aguada de acuarela: el relleno, algo desplazado y con dos capas transparentes.
static func _wash(ci: CanvasItem, pts: PackedVector2Array, color: Color, offset: Vector2) -> void:
	if pts.size() < 3:
		return
	var a := PackedVector2Array()
	var center := Vector2.ZERO
	for q in pts:
		center += q
	center /= pts.size()
	for q in pts:
		a.append(center + (q - center) * 0.9 + offset)
	ci.draw_colored_polygon(pts, Color(color, color.a * 0.55))
	ci.draw_colored_polygon(a, Color(color, color.a * 0.45))


## Rayado paralelo dentro de un círculo aproximado (lado de la sombra).
static func _hatch(ci: CanvasItem, c: Vector2, r: float, from_angle: float, to_angle: float, count: int,
		length: float, width: float, rng: RandomNumberGenerator, color: Color = UIStyle.INK) -> void:
	var dir := Vector2(-0.55, 1.0).normalized() * length
	for i in count:
		var a := lerpf(from_angle, to_angle, (i + 0.5) / count) + rng.randf_range(-0.08, 0.08)
		var q := c + Vector2.from_angle(a) * r * rng.randf_range(0.72, 0.92)
		ci.draw_line(q - dir * 0.5, q + dir * 0.5, color, maxf(0.7, width), true)


## Sombra en el suelo: unas rayas cortas horizontales a la derecha de la base.
static func _ground_shadow(ci: CanvasItem, base: Vector2, s: float, rng: RandomNumberGenerator) -> void:
	var col := Color(UIStyle.INK, 0.55)
	for i in 3:
		var y := base.y + (i - 0.6) * s * 0.07
		var x0 := base.x + s * (0.05 + i * 0.06) + rng.randf_range(-0.03, 0.03) * s
		ci.draw_line(Vector2(x0, y), Vector2(x0 + s * (0.42 - i * 0.1), y + s * 0.02), col, maxf(0.7, s * 0.035), true)


## Contorno festoneado (copas, arbustos): radio que se "abomba" [param bumps] veces.
static func _scallop(c: Vector2, rx: float, ry: float, bumps: int, rng: RandomNumberGenerator) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var phase := rng.randf() * TAU
	var n := bumps * 6
	for i in n:
		var a := TAU * i / n
		var k := 0.84 + 0.16 * absf(sin(a * bumps * 0.5 + phase))
		k *= rng.randf_range(0.97, 1.03)
		pts.append(c + Vector2(cos(a) * rx, sin(a) * ry) * k)
	return pts


static func pine(ci: CanvasItem, p: Vector2, s: float, key := Vector2.INF) -> void:
	var rng := _rng_at(p if key == Vector2.INF else key, 1)
	var w := maxf(0.9, s * 0.055)
	var top := p + Vector2(rng.randf_range(-0.03, 0.03) * s, -s * 0.82)
	var base_y := p.y + s * 0.32
	_ground_shadow(ci, Vector2(p.x, base_y + s * 0.06), s, rng)
	# Silueta: pisos de ramas caídas, más anchos abajo, con muescas entre pisos.
	var tiers := 4
	var right := PackedVector2Array()
	var left := PackedVector2Array()
	for i in tiers:
		var t := float(i + 1) / tiers
		var y := lerpf(top.y, base_y, t)
		var half := s * (0.1 + 0.27 * t) * rng.randf_range(0.9, 1.1)
		var notch_y := y - (base_y - top.y) / tiers * 0.35
		if i < tiers - 1:
			right.append_array([Vector2(p.x + half, y), Vector2(p.x + half * 0.42, notch_y + s * 0.07)])
			left.append_array([Vector2(p.x - half * rng.randf_range(0.92, 1.05), y + s * 0.02),
					Vector2(p.x - half * 0.42, notch_y + s * 0.08)])
		else:
			right.append(Vector2(p.x + half, y))
			left.append(Vector2(p.x - half, y + s * 0.02))
	var outline := PackedVector2Array([top])
	outline.append_array(right)
	outline.append(Vector2(p.x + s * 0.05, base_y - s * 0.02))
	outline.append(Vector2(p.x - s * 0.05, base_y - s * 0.02))
	left.reverse()
	outline.append_array(left)
	_wash(ci, outline, Color(UIStyle.FOREST_DARK, 0.75), Vector2(s * 0.03, s * 0.02))
	# Tronco.
	_ink(ci, PackedVector2Array([Vector2(p.x, base_y - s * 0.04), Vector2(p.x + s * 0.01, base_y + s * 0.12)]),
			w * 1.4, rng, s * 0.01)
	_ink(ci, outline, w, rng, s * 0.012, UIStyle.INK, true)
	# Rayado de sombra en la mitad derecha de cada piso.
	var hatch := Color(UIStyle.INK, 0.7)
	for i in tiers:
		var t := float(i + 1) / tiers
		var y := lerpf(top.y, base_y, t)
		var half := s * (0.1 + 0.27 * t)
		for k in 2 + i:
			var x := p.x + half * (0.15 + 0.7 * (k + 0.5) / (2 + i))
			var len := s * 0.09
			ci.draw_line(Vector2(x, y - len * 1.2), Vector2(x - len * 0.35, y - len * 0.1), hatch, maxf(0.6, w * 0.7), true)


static func dead_tree(ci: CanvasItem, p: Vector2, s: float, key := Vector2.INF) -> void:
	var rng := _rng_at(p if key == Vector2.INF else key, 2)
	var col := Color(UIStyle.INK, 0.9)
	var w := maxf(0.9, s * 0.06)
	var base := p + Vector2(0, s * 0.42)
	_ground_shadow(ci, base + Vector2(0, s * 0.03), s * 0.8, rng)
	_branch(ci, base, -PI * 0.5 + rng.randf_range(-0.12, 0.12), s * 0.62, w * 1.6, 3, rng, col)
	# Raíces.
	for sgn: float in [-1.0, 1.0]:
		_ink(ci, PackedVector2Array([base, base + Vector2(sgn * s * 0.13, s * 0.05)]), w, rng, s * 0.008, col)


## Rama que se bifurca (árbol muerto): cada nivel más corto y fino.
static func _branch(ci: CanvasItem, from: Vector2, angle: float, length: float, width: float, depth: int,
		rng: RandomNumberGenerator, col: Color) -> void:
	var mid := from + Vector2.from_angle(angle + rng.randf_range(-0.15, 0.15)) * length * 0.5
	var to := from + Vector2.from_angle(angle) * length
	_ink(ci, PackedVector2Array([from, mid, to]), width, rng, length * 0.02, col)
	if depth <= 0:
		return
	var forks := 2 if depth > 1 else rng.randi_range(1, 2)
	for i in forks:
		var start := from.lerp(to, rng.randf_range(0.45, 0.85))
		var spread := rng.randf_range(0.45, 0.85) * (1.0 if i % 2 == 0 else -1.0)
		_branch(ci, start, angle + spread, length * rng.randf_range(0.42, 0.58), width * 0.62, depth - 1, rng, col)


static func tree(ci: CanvasItem, p: Vector2, s: float, key := Vector2.INF) -> void:
	var rng := _rng_at(p if key == Vector2.INF else key, 3)
	var w := maxf(0.9, s * 0.055)
	var c := p + Vector2(0, -s * 0.22)
	var r := s * 0.44
	var base := p + Vector2(0, s * 0.42)
	_ground_shadow(ci, base + Vector2(0, s * 0.03), s, rng)
	# Tronco: dos líneas que se abren en la base.
	for sgn: float in [-1.0, 1.0]:
		_ink(ci, PackedVector2Array([c + Vector2(sgn * s * 0.04, r * 0.6), base + Vector2(sgn * s * 0.07, 0)]),
				w, rng, s * 0.008)
	# Copa festoneada con aguada.
	var crown := _scallop(c, r, r * 0.9, 8, rng)
	_wash(ci, crown, Color(UIStyle.FOREST, 0.85), Vector2(s * 0.03, s * 0.025))
	_ink(ci, crown, w, rng, s * 0.01, UIStyle.INK, true)
	# Matas de hojas: pequeñas "c" dentro de la copa, más en el lado de la sombra.
	var leaf := Color(UIStyle.INK, 0.6)
	for i in 5:
		var a := rng.randf_range(-0.6, 2.4)
		var q := c + Vector2.from_angle(a) * r * rng.randf_range(0.3, 0.62)
		ci.draw_arc(q, r * 0.18, a - 0.4, a + 1.9, 6, leaf, maxf(0.6, w * 0.75), true)
	_hatch(ci, c, r, -0.2, 1.9, 7, r * 0.32, w * 0.7, rng, Color(UIStyle.INK, 0.55))


static func rock(ci: CanvasItem, p: Vector2, s: float, key := Vector2.INF) -> void:
	var rng := _rng_at(p if key == Vector2.INF else key, 4)
	var w := maxf(0.9, s * 0.07)
	var pts := PackedVector2Array()
	var n := 7
	for i in n:
		var a := TAU * i / n + rng.randf_range(-0.2, 0.2)
		var rr := s * rng.randf_range(0.34, 0.48)
		pts.append(p + Vector2(cos(a) * rr, sin(a) * rr * 0.72))
	_ground_shadow(ci, p + Vector2(s * 0.05, s * 0.3), s * 0.9, rng)
	_wash(ci, pts, Color(UIStyle.STONE.darkened(0.1), 0.9), Vector2(s * 0.03, s * 0.03))
	_ink(ci, pts, w, rng, s * 0.015, UIStyle.INK, true)
	# Arista y rayado en la cara de la sombra.
	_ink(ci, PackedVector2Array([p + Vector2(-s * 0.08, -s * 0.28), p + Vector2(s * 0.04, s * 0.05),
			p + Vector2(s * 0.3, s * 0.12)]), w * 0.7, rng, s * 0.01, Color(UIStyle.INK, 0.7))
	_hatch(ci, p + Vector2(s * 0.1, s * 0.05), s * 0.3, -0.3, 1.6, 4, s * 0.16, w * 0.6, rng, Color(UIStyle.INK, 0.6))


static func bush(ci: CanvasItem, p: Vector2, s: float, key := Vector2.INF) -> void:
	var rng := _rng_at(p if key == Vector2.INF else key, 5)
	var w := maxf(0.8, s * 0.06)
	var blob := _scallop(p, s * 0.42, s * 0.3, 5, rng)
	_wash(ci, blob, Color(UIStyle.FOREST.lightened(0.05), 0.8), Vector2(s * 0.03, s * 0.03))
	_ink(ci, blob, w, rng, s * 0.012, UIStyle.INK, true)
	_hatch(ci, p, s * 0.32, 0.0, 1.6, 3, s * 0.14, w * 0.7, rng, Color(UIStyle.INK, 0.5))


## Dibuja el símbolo de una capa de vegetación (ver [member ScatterLayer.map_symbol]).
## [param key]: posición en el mundo, para que cada árbol salga siempre igual
## (en la textura horneada y al dibujarlo en vivo de cerca).
static func vegetation(ci: CanvasItem, symbol: int, p: Vector2, s: float, key := Vector2.INF) -> void:
	match symbol:
		1: pine(ci, p, s, key)
		2: dead_tree(ci, p, s, key)
		3: tree(ci, p, s, key)
		4: rock(ci, p, s * 0.7, key)
		5: bush(ci, p, s * 0.6, key)
