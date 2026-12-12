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


# --- Vegetación -------------------------------------------------------------------

static func pine(ci: CanvasItem, p: Vector2, s: float) -> void:
	ci.draw_circle(p + Vector2(s * 0.18, s * 0.12), s * 0.42, Color(UIStyle.INK, 0.18))
	for tier in 2:
		var top := p + Vector2(0, -s * (0.75 - tier * 0.35))
		var base := s * (0.35 + tier * 0.12)
		var y := p.y + s * (0.05 + tier * 0.25)
		var tri := PackedVector2Array([top, Vector2(p.x + base, y), Vector2(p.x - base, y)])
		ci.draw_colored_polygon(tri, UIStyle.FOREST_DARK if tier == 0 else UIStyle.FOREST)
		tri.append(top)
		ci.draw_polyline(tri, UIStyle.INK, maxf(1.0, s * 0.07), true)
	ci.draw_line(p + Vector2(0, s * 0.3), p + Vector2(0, s * 0.5), UIStyle.INK, maxf(1.0, s * 0.08))


static func dead_tree(ci: CanvasItem, p: Vector2, s: float) -> void:
	var col := Color(UIStyle.INK, 0.85)
	var w := maxf(1.0, s * 0.08)
	var base := p + Vector2(0, s * 0.45)
	var top := p + Vector2(0, -s * 0.55)
	ci.draw_line(base, top, col, w * 1.3, true)
	ci.draw_line(p + Vector2(0, -s * 0.05), p + Vector2(s * 0.38, -s * 0.42), col, w, true)
	ci.draw_line(p + Vector2(0, s * 0.12), p + Vector2(-s * 0.36, -s * 0.22), col, w, true)
	ci.draw_line(p + Vector2(0, -s * 0.3), p + Vector2(-s * 0.2, -s * 0.55), col, w * 0.8, true)


static func tree(ci: CanvasItem, p: Vector2, s: float) -> void:
	ci.draw_circle(p + Vector2(s * 0.15, s * 0.15), s * 0.45, Color(UIStyle.INK, 0.18))
	ci.draw_line(p, p + Vector2(0, s * 0.5), UIStyle.INK, maxf(1.0, s * 0.1))
	ci.draw_circle(p + Vector2(0, -s * 0.12), s * 0.42, UIStyle.FOREST)
	ci.draw_arc(p + Vector2(0, -s * 0.12), s * 0.42, 0, TAU, 14, UIStyle.INK, maxf(1.0, s * 0.07), true)
	ci.draw_arc(p + Vector2(-s * 0.1, -s * 0.2), s * 0.2, PI * 1.1, PI * 1.7, 5, Color(UIStyle.PAPER, 0.35), maxf(1.0, s * 0.05), true)


static func rock(ci: CanvasItem, p: Vector2, s: float) -> void:
	var pts := PackedVector2Array([
		p + Vector2(-s * 0.45, s * 0.2), p + Vector2(-s * 0.3, -s * 0.2), p + Vector2(s * 0.05, -s * 0.32),
		p + Vector2(s * 0.42, -s * 0.05), p + Vector2(s * 0.35, s * 0.25)])
	ci.draw_colored_polygon(pts, UIStyle.STONE.darkened(0.15))
	pts.append(pts[0])
	ci.draw_polyline(pts, UIStyle.INK, maxf(1.0, s * 0.08), true)
	ci.draw_line(p + Vector2(-s * 0.05, -s * 0.28), p + Vector2(0.05 * s, s * 0.1), Color(UIStyle.INK, 0.5), maxf(1.0, s * 0.05))


static func bush(ci: CanvasItem, p: Vector2, s: float) -> void:
	for o: Vector2 in [Vector2(-0.18, 0.05), Vector2(0.18, 0.05), Vector2(0, -0.12)]:
		ci.draw_circle(p + o * s, s * 0.25, UIStyle.FOREST.lightened(0.05))
		ci.draw_arc(p + o * s, s * 0.25, 0, TAU, 10, Color(UIStyle.INK, 0.8), maxf(1.0, s * 0.06), true)


## Dibuja el símbolo de una capa de vegetación (ver [member ScatterLayer.map_symbol]).
static func vegetation(ci: CanvasItem, symbol: int, p: Vector2, s: float) -> void:
	match symbol:
		1: pine(ci, p, s)
		2: dead_tree(ci, p, s)
		3: tree(ci, p, s)
		4: rock(ci, p, s * 0.7)
		5: bush(ci, p, s * 0.6)
