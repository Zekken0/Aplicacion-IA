class_name ItemIcons
extends RefCounted
## Siluetas de los objetos, dibujadas con polígonos (sin texturas).
## Se usan cuando un [ItemData] no tiene icono, y para las ranuras de equipo vacías.
## Todas reciben el rectángulo donde dibujar y el color (el de la rareza).


## Dibuja la silueta de [param item_class] (y su categoría si es espada) en [param r].
## [param filled]: false = solo contorno tenue (ranura vacía).
static func draw(ci: CanvasItem, item_class: ItemData.ItemClass, category: ItemData.SwordCategory,
		r: Rect2, color: Color, filled := true) -> void:
	match item_class:
		ItemData.ItemClass.SWORD:
			_sword(ci, r, category, color, filled)
		ItemData.ItemClass.HELMET:
			_shape(ci, r, HELMET, color, filled)
			_line(ci, r, [Vector2(0.3, 0.52), Vector2(0.7, 0.52)], color, filled, 0.05)
			_line(ci, r, [Vector2(0.5, 0.56), Vector2(0.5, 0.86)], color, filled, 0.03)
		ItemData.ItemClass.CHESTPLATE:
			_shape(ci, r, CHEST, color, filled)
			_line(ci, r, [Vector2(0.5, 0.3), Vector2(0.5, 0.82)], color, filled, 0.025)
			_line(ci, r, [Vector2(0.3, 0.55), Vector2(0.5, 0.62), Vector2(0.7, 0.55)], color, filled, 0.025)
		ItemData.ItemClass.GLOVES:
			_shape(ci, r, GLOVE, color, filled)
			_line(ci, r, [Vector2(0.3, 0.66), Vector2(0.68, 0.66)], color, filled, 0.03)
		ItemData.ItemClass.BOOTS:
			_shape(ci, r, BOOT, color, filled)
			_line(ci, r, [Vector2(0.34, 0.3), Vector2(0.58, 0.3)], color, filled, 0.03)
		ItemData.ItemClass.SHIELD:
			_shape(ci, r, SHIELD, color, filled)
			_line(ci, r, [Vector2(0.5, 0.16), Vector2(0.5, 0.86)], color, filled, 0.03)
			_line(ci, r, [Vector2(0.24, 0.42), Vector2(0.76, 0.42)], color, filled, 0.03)


const HELMET := [Vector2(0.5, 0.1), Vector2(0.7, 0.16), Vector2(0.8, 0.34), Vector2(0.8, 0.72),
		Vector2(0.66, 0.9), Vector2(0.34, 0.9), Vector2(0.2, 0.72), Vector2(0.2, 0.34), Vector2(0.3, 0.16)]
const CHEST := [Vector2(0.3, 0.14), Vector2(0.42, 0.2), Vector2(0.58, 0.2), Vector2(0.7, 0.14),
		Vector2(0.9, 0.24), Vector2(0.86, 0.44), Vector2(0.74, 0.46), Vector2(0.72, 0.86),
		Vector2(0.28, 0.86), Vector2(0.26, 0.46), Vector2(0.14, 0.44), Vector2(0.1, 0.24)]
const GLOVE := [Vector2(0.3, 0.9), Vector2(0.3, 0.6), Vector2(0.22, 0.5), Vector2(0.24, 0.42),
		Vector2(0.32, 0.46), Vector2(0.34, 0.18), Vector2(0.42, 0.18), Vector2(0.44, 0.38),
		Vector2(0.46, 0.12), Vector2(0.54, 0.12), Vector2(0.55, 0.38), Vector2(0.58, 0.16),
		Vector2(0.66, 0.16), Vector2(0.66, 0.4), Vector2(0.7, 0.24), Vector2(0.77, 0.26),
		Vector2(0.74, 0.6), Vector2(0.7, 0.9)]
const BOOT := [Vector2(0.32, 0.12), Vector2(0.6, 0.12), Vector2(0.6, 0.62), Vector2(0.84, 0.7),
		Vector2(0.88, 0.86), Vector2(0.28, 0.86), Vector2(0.3, 0.62)]
const SHIELD := [Vector2(0.18, 0.14), Vector2(0.82, 0.14), Vector2(0.82, 0.48), Vector2(0.72, 0.7),
		Vector2(0.5, 0.9), Vector2(0.28, 0.7), Vector2(0.18, 0.48)]


static func _map(r: Rect2, pts: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p: Vector2 in pts:
		out.append(r.position + p * r.size)
	return out


static func _shape(ci: CanvasItem, r: Rect2, pts: Array, color: Color, filled: bool) -> void:
	var poly := _map(r, pts)
	var width := maxf(1.2, r.size.x * 0.035)
	if filled:
		ci.draw_colored_polygon(poly, color.darkened(0.45))
		# Brillo en la mitad superior.
		var top := PackedVector2Array()
		var center := r.position + r.size * Vector2(0.5, 0.5)
		for p in poly:
			top.append(center + (p - center) * 0.78 + Vector2(0, -r.size.y * 0.04))
		ci.draw_colored_polygon(top, Color(color.darkened(0.2), 0.55))
	poly.append(poly[0])
	ci.draw_polyline(poly, color if filled else Color(color, 0.35), width, true)


static func _line(ci: CanvasItem, r: Rect2, pts: Array, color: Color, filled: bool, w: float) -> void:
	ci.draw_polyline(_map(r, pts), Color(color.lightened(0.2), 0.8) if filled else Color(color, 0.25),
			maxf(1.0, r.size.x * w), true)


## Espada en diagonal (empuñadura abajo a la izquierda). La forma cambia según la categoría.
static func _sword(ci: CanvasItem, r: Rect2, category: ItemData.SwordCategory, color: Color, filled: bool) -> void:
	var s := r.size.x
	var dir := Vector2(1, -1).normalized()
	var n := Vector2(1, 1).normalized()  # perpendicular
	var base := r.position + Vector2(0.24, 0.76) * r.size  # centro de la guarda
	var blade := 0.6
	var half := 0.055
	var guard := 0.17
	var grip := 0.14
	match category:
		ItemData.SwordCategory.SHORT_SWORD:
			blade = 0.44; half = 0.07; guard = 0.14; grip = 0.11
		ItemData.SwordCategory.GREATSWORD:
			blade = 0.66; half = 0.075; guard = 0.22; grip = 0.2
			base = r.position + Vector2(0.27, 0.73) * r.size
		ItemData.SwordCategory.RAPIER:
			blade = 0.68; half = 0.022; guard = 0.1; grip = 0.12
	var tip := base + dir * blade * s
	var outline := color if filled else Color(color, 0.35)
	var width := maxf(1.2, s * 0.03)
	# Hoja.
	var pts := PackedVector2Array()
	if category == ItemData.SwordCategory.CURSED_BLADE:
		# Hoja dentada, algo curva.
		var teeth := 5
		for i in teeth + 1:
			var t := float(i) / teeth
			var w := half * s * (1.0 - t * 0.5) * (1.25 if i % 2 == 1 else 0.9)
			pts.append(base + dir * blade * s * t * 0.92 + n * w)
		pts.append(tip + n * half * s * 0.3)
		for i in range(teeth, -1, -1):
			var t := float(i) / teeth
			pts.append(base + dir * blade * s * t * 0.92 - n * half * s * (1.0 - t * 0.6))
	else:
		pts.append_array([base + n * half * s, tip - dir * half * s * 1.6 + n * half * s * 0.8, tip,
				tip - dir * half * s * 1.6 - n * half * s * 0.8, base - n * half * s])
	if filled:
		ci.draw_colored_polygon(pts, color.darkened(0.35))
		ci.draw_line(base + dir * s * 0.04, tip - dir * half * s * 2.0, Color(color.lightened(0.35), 0.7),
				maxf(1.0, s * 0.015), true)
	var closed := pts.duplicate()
	closed.append(pts[0])
	ci.draw_polyline(closed, outline, width, true)
	# Guarda.
	if category == ItemData.SwordCategory.RAPIER:
		ci.draw_arc(base - dir * s * 0.05, s * 0.09, dir.angle() + PI * 0.5, dir.angle() + PI * 1.5, 10, outline, width * 1.3, true)
	ci.draw_line(base + n * guard * s, base - n * guard * s, outline, width * 2.2, true)
	# Empuñadura y pomo.
	var pommel := base - dir * grip * s
	ci.draw_line(base, pommel, Color(color.darkened(0.2), 0.9) if filled else outline, width * 2.0, true)
	ci.draw_circle(pommel, s * 0.035, outline)
	if category == ItemData.SwordCategory.CURSED_BLADE and filled:
		# Gema carmesí en la guarda.
		ci.draw_circle(base, s * 0.03, ItemData.ULTRA_RARE_ACCENT.lightened(0.2))
