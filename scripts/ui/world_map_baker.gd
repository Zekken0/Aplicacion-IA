class_name WorldMapBaker
extends Node
## Dibuja el mapa del mundo en una textura, una sola vez, a partir de los datos
## reales de la escena: relieve del terreno, camino, árboles y rocas del bosque,
## casas y plazas del pueblo. Si cambias el mundo, el mapa cambia solo.
##
## El resultado es una textura con mipmaps que [WorldMapView] amplía y desplaza.
## Los nombres y los iconos NO van horneados: se dibujan encima, siempre nítidos.


## Zona del mundo que cubre el mapa (x, z mínimos y tamaño, en metros).
var map_rect := Rect2(-100, -100, 200, 200)
## Lado de la textura en píxeles (~10 px por metro).
var resolution := 2048

var _forest: ForestGenerator
var _scale := 1.0


## Genera la textura. Es una corrutina: usa "await baker.bake()".
func bake() -> Texture2D:
	_forest = get_tree().get_first_node_in_group("forest") as ForestGenerator
	_scale = resolution / map_rect.size.x

	var viewport := SubViewport.new()
	viewport.size = Vector2i(resolution, resolution)
	viewport.disable_3d = true
	viewport.transparent_bg = false
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	viewport.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_LINEAR

	var paper := TextureRect.new()
	paper.texture = _terrain_data()
	paper.size = Vector2(resolution, resolution)
	paper.stretch_mode = TextureRect.STRETCH_SCALE
	paper.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	var material := ShaderMaterial.new()
	material.shader = preload("res://assets/shaders/map_paper.gdshader")
	material.set_shader_parameter("world_rect", Vector4(map_rect.position.x, map_rect.position.y, map_rect.size.x, map_rect.size.y))
	if _forest:
		material.set_shader_parameter("boundary_radius", _forest.boundary_radius)
	material.set_shader_parameter("data_tex", paper.texture)
	paper.material = material
	viewport.add_child(paper)

	var ink := Node2D.new()
	ink.draw.connect(_draw_ink.bind(ink))
	viewport.add_child(ink)

	add_child(viewport)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var image := viewport.get_texture().get_image()
	viewport.queue_free()
	if image == null or image.is_empty():
		return null
	image.generate_mipmaps()
	return ImageTexture.create_from_image(image)


## Mundo (x, z) -> píxel de la textura.
func _px(world: Vector2) -> Vector2:
	return (world - map_rect.position) * _scale


## Textura pequeña con la altura (R) y los claros (G) para el shader del papel.
func _terrain_data() -> Texture2D:
	var n := 256
	var image := Image.create_empty(n, n, false, Image.FORMAT_RGF)
	for iy in n:
		for ix in n:
			var w := map_rect.position + (Vector2(ix, iy) + Vector2(0.5, 0.5)) / n * map_rect.size
			var h := 0.0
			var clear := 0.0
			if _forest:
				h = _forest.terrain_height(w.x, w.y)
				clear = 1.0 - smoothstep(-2.0, 3.0, _forest.clearing_distance(w.x, w.y))
			image.set_pixel(ix, iy, Color((h + 5.0) / 40.0, clear, 0.0))
	return ImageTexture.create_from_image(image)


func _draw_ink(ci: Node2D) -> void:
	_draw_paved(ci)
	_draw_path(ci)
	_draw_boundary(ci)
	_draw_vegetation(ci)
	_draw_houses(ci)


func _draw_path(ci: Node2D) -> void:
	if _forest == null or _forest.path_points.size() < 2:
		return
	var pts := _smooth(_forest.path_points, 10)
	var px := PackedVector2Array()
	for p in pts:
		px.append(_px(p))
	var width := _forest.path_width * _scale
	ci.draw_polyline(px, Color(UIStyle.INK, 0.75), width + 5.0, true)
	ci.draw_polyline(px, UIStyle.ROAD, width, true)
	# Rodadas del carro: dos líneas finas discontinuas.
	for side: float in [-0.22, 0.22]:
		for i in range(0, px.size() - 1, 2):
			var d := (px[i + 1] - px[i]).normalized().orthogonal() * width * side
			ci.draw_line(px[i] + d, px[i + 1] + d, Color(UIStyle.INK, 0.25), 1.5, true)


## Curva suave (Catmull-Rom) que pasa por los puntos.
func _smooth(points: PackedVector2Array, steps: int) -> PackedVector2Array:
	var out := PackedVector2Array()
	for i in points.size() - 1:
		var p0 := points[maxi(i - 1, 0)]
		var p1 := points[i]
		var p2 := points[i + 1]
		var p3 := points[mini(i + 2, points.size() - 1)]
		for s in steps:
			var t := float(s) / steps
			var t2 := t * t
			var t3 := t2 * t
			out.append(0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
					+ (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3))
	out.append(points[points.size() - 1])
	return out


## Línea de puntos donde acaba la zona jugable.
func _draw_boundary(ci: Node2D) -> void:
	if _forest == null:
		return
	var r := _forest.boundary_radius * _scale
	var c := _px(Vector2.ZERO)
	var dashes := 120
	for i in dashes:
		var a0 := TAU * i / dashes
		ci.draw_arc(c, r, a0, a0 + TAU / dashes * 0.5, 3, Color(UIStyle.INK, 0.55), 2.5, true)


func _draw_vegetation(ci: Node2D) -> void:
	if _forest == null:
		return
	# De arriba abajo, para que los árboles de delante tapen a los de detrás.
	# Manchas de bosque: un velo verde oscuro bajo cada árbol, que se funde en masas.
	for s in _forest.map_symbols:
		if int(s.x) <= 3:
			for k in 4:
				ci.draw_circle(_px(Vector2(s.y, s.z)), (7.0 - k * 1.5) * _scale, Color(UIStyle.FOREST_DARK, 0.022))
	var symbols := _forest.map_symbols.duplicate()
	symbols.sort_custom(func(a: Vector4, b: Vector4) -> bool: return a.z < b.z)
	for s in symbols:
		var p := _px(Vector2(s.y, s.z))
		var size := clampf(s.w, 0.6, 1.6) * 2.4 * _scale
		MapIcons.vegetation(ci, int(s.x), p, size)


func _blockers() -> Array[Node3D]:
	var result: Array[Node3D] = []
	for node in get_tree().get_nodes_in_group(ScatterBlocker.GROUP):
		if node is Node3D:
			result.append(node)
	return result


## Rectángulo girado de un nodo (huella en el plano), en píxeles.
func _footprint(node: Node3D, half: Vector2) -> PackedVector2Array:
	var xf := node.global_transform
	var pts := PackedVector2Array()
	for corner: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
		var w := xf * Vector3(corner.x * half.x, 0, corner.y * half.y)
		pts.append(_px(Vector2(w.x, w.z)))
	return pts


func _draw_paved(ci: Node2D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	for node in _blockers():
		var blocker := node as ScatterBlocker
		if blocker == null or not blocker.paved_on_map:
			continue
		var pts := _footprint(blocker, blocker.size * 0.5)
		ci.draw_colored_polygon(pts, UIStyle.STONE)
		# Adoquines: piedrecitas al azar dentro del rectángulo.
		var xf := blocker.global_transform
		var count := int(blocker.size.x * blocker.size.y * 2.5)
		for i in count:
			var l := Vector3(rng.randf_range(-0.5, 0.5) * blocker.size.x, 0, rng.randf_range(-0.5, 0.5) * blocker.size.y)
			var w := xf * l
			ci.draw_circle(_px(Vector2(w.x, w.z)), rng.randf_range(0.12, 0.22) * _scale, Color(UIStyle.INK, 0.16))
		pts.append(pts[0])
		ci.draw_polyline(pts, Color(UIStyle.INK, 0.6), 2.0, true)


func _draw_houses(ci: Node2D) -> void:
	for node in _blockers():
		var house := node as VillageHouse
		if house == null:
			continue
		var half := house.get_size() * 0.5
		var pts := _footprint(house, half)
		var shadow := PackedVector2Array()
		for p in pts:
			shadow.append(p + Vector2(0.5, 0.6) * _scale * (0.6 + house.floors * 0.35))
		ci.draw_colored_polygon(shadow, Color(UIStyle.INK, 0.35))
		ci.draw_colored_polygon(pts, UIStyle.ROOF)
		# Tejas: líneas paralelas a la cumbrera y la cumbrera más marcada.
		var xf := house.global_transform
		var rows := int(half.x * 2.0 / 0.6)
		for i in range(1, rows):
			var x := -half.x + i * (half.x * 2.0 / rows)
			var a := xf * Vector3(x, 0, -half.y)
			var b := xf * Vector3(x, 0, half.y)
			ci.draw_line(_px(Vector2(a.x, a.z)), _px(Vector2(b.x, b.z)), Color(UIStyle.INK, 0.22), 1.2, true)
		var r0 := xf * Vector3(0, 0, -half.y)
		var r1 := xf * Vector3(0, 0, half.y)
		ci.draw_line(_px(Vector2(r0.x, r0.z)), _px(Vector2(r1.x, r1.z)), Color(UIStyle.INK, 0.8), 2.5, true)
		pts.append(pts[0])
		ci.draw_polyline(pts, UIStyle.INK, 3.0, true)
