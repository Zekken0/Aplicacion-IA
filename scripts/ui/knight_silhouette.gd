@tool
class_name KnightSilhouette
extends Control
## Silueta de caballero medieval (polígonos) para el panel de equipo.
## Las partes con algo equipado se iluminan con el color de su rareza.

## ItemData.ItemClass -> Color de la rareza de lo equipado (vacío = sin iluminar).
var equipped_colors: Dictionary = {}:
	set(value):
		equipped_colors = value
		queue_redraw()

const BODY := Color(0.11, 0.1, 0.09)
const EDGE := Color(0.38, 0.3, 0.2)

# Partes en coordenadas 0..1 (ancho) x 0..1 (alto).
const HELMET := [Vector2(0.5, 0.02), Vector2(0.58, 0.04), Vector2(0.62, 0.1), Vector2(0.62, 0.17),
		Vector2(0.58, 0.21), Vector2(0.42, 0.21), Vector2(0.38, 0.17), Vector2(0.38, 0.1), Vector2(0.42, 0.04)]
const TORSO := [Vector2(0.3, 0.24), Vector2(0.42, 0.22), Vector2(0.58, 0.22), Vector2(0.7, 0.24),
		Vector2(0.72, 0.34), Vector2(0.66, 0.5), Vector2(0.64, 0.56), Vector2(0.36, 0.56), Vector2(0.34, 0.5),
		Vector2(0.28, 0.34)]
const ARM_L := [Vector2(0.28, 0.25), Vector2(0.22, 0.3), Vector2(0.18, 0.46), Vector2(0.17, 0.56),
		Vector2(0.23, 0.57), Vector2(0.26, 0.46), Vector2(0.3, 0.36)]
const HAND_L := [Vector2(0.15, 0.56), Vector2(0.25, 0.56), Vector2(0.25, 0.63), Vector2(0.15, 0.63)]
const SKIRT := [Vector2(0.36, 0.56), Vector2(0.64, 0.56), Vector2(0.68, 0.66), Vector2(0.32, 0.66)]
const LEG_L := [Vector2(0.37, 0.66), Vector2(0.49, 0.66), Vector2(0.48, 0.86), Vector2(0.38, 0.86)]
const BOOT_L := [Vector2(0.37, 0.86), Vector2(0.48, 0.86), Vector2(0.49, 0.96), Vector2(0.33, 0.96), Vector2(0.34, 0.92)]
const SHIELD := [Vector2(0.03, 0.3), Vector2(0.2, 0.3), Vector2(0.2, 0.46), Vector2(0.115, 0.58),
		Vector2(0.03, 0.46)]


func _draw() -> void:
	var w := minf(size.x, size.y * 0.62)
	var box := Rect2(Vector2((size.x - w) * 0.5, 0), Vector2(w, size.y))
	# Halo tenue detrás.
	draw_circle(box.get_center(), size.y * 0.42, Color(UIStyle.GOLD, 0.03))
	draw_circle(box.get_center(), size.y * 0.3, Color(UIStyle.GOLD, 0.03))
	var C := ItemData.ItemClass
	_part(box, SKIRT, C.NONE)
	_part(box, LEG_L, C.NONE)
	_part(box, _mirror(LEG_L), C.NONE)
	_part(box, BOOT_L, C.BOOTS)
	_part(box, _mirror(BOOT_L), C.BOOTS)
	_part(box, ARM_L, C.NONE)
	_part(box, _mirror(ARM_L), C.NONE)
	_part(box, TORSO, C.CHESTPLATE)
	_part(box, HELMET, C.HELMET)
	_part(box, HAND_L, C.GLOVES)
	_part(box, _mirror(HAND_L), C.GLOVES)
	# Espada a la derecha de la figura (en pantalla), el escudo a la izquierda.
	var sword_color: Color = equipped_colors.get(C.SWORD, EDGE)
	var hilt := box.position + Vector2(0.8, 0.6) * box.size
	var tip := box.position + Vector2(0.94, 0.2) * box.size
	draw_line(hilt, tip, Color(sword_color, 0.9), maxf(2.0, w * 0.025), true)
	draw_line(hilt + Vector2(-w * 0.05, -w * 0.02), hilt + Vector2(w * 0.05, w * 0.02), sword_color, maxf(2.0, w * 0.02), true)
	draw_line(hilt, hilt + (hilt - tip).normalized() * w * 0.08, sword_color.darkened(0.3), maxf(2.0, w * 0.025), true)
	_part(box, SHIELD, C.SHIELD)
	# Visera.
	var visor := PackedVector2Array([box.position + Vector2(0.41, 0.12) * box.size, box.position + Vector2(0.59, 0.12) * box.size])
	draw_polyline(visor, Color(0, 0, 0, 0.9), maxf(2.0, w * 0.02), true)


func _part(box: Rect2, pts: Array, item_class: int) -> void:
	var poly := PackedVector2Array()
	for p: Vector2 in pts:
		poly.append(box.position + p * box.size)
	var lit := equipped_colors.has(item_class)
	var color: Color = equipped_colors.get(item_class, EDGE)
	draw_colored_polygon(poly, BODY.lerp(color, 0.28) if lit else BODY)
	poly.append(poly[0])
	draw_polyline(poly, color if lit else EDGE, 2.0 if lit else 1.2, true)


func _mirror(pts: Array) -> Array:
	var out := []
	for p: Vector2 in pts:
		out.append(Vector2(1.0 - p.x, p.y))
	out.reverse()
	return out
