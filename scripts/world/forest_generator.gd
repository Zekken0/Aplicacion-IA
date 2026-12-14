@tool
class_name ForestGenerator
extends Node3D
## Genera un bosque sombrío: terreno con colinas, claros, un camino de tierra y la
## vegetación de las [ScatterLayer]. Todo sale de una semilla, así que el resultado
## es siempre el mismo y no hace falta guardar mallas enormes en la escena.
##
## Rendimiento:
##  - Terreno: una sola malla + colisión HeightMapShape3D (muy barata).
##  - Vegetación: MultiMesh por bloques y variante, con distancia de dibujado.
##  - Colisión de troncos y rocas: cilindros simples en un único StaticBody3D.
##
## Funciona también en el editor (@tool): cambia un valor y pulsa "regenerate".

## Marca la casilla en el Inspector para volver a generar.
@export var regenerate: bool = false:
	set(value):
		if value and is_inside_tree():
			generate()

@export var world_seed: int = 1337

@export_group("Terreno")
## Lado del terreno (m).
@export var terrain_size: float = 260.0
## Tamaño de cada celda de la malla (m).
@export var cell_size: float = 2.0
## Altura de las ondulaciones suaves del interior.
@export var hill_height: float = 2.6
@export var hill_frequency: float = 0.018
## Colinas que rodean la zona jugable y tapan el horizonte.
@export var ring_start: float = 62.0
@export var ring_end: float = 110.0
@export var ring_height: float = 24.0
## Pared invisible que impide salir de la zona jugable.
@export var boundary_radius: float = 84.0
@export var terrain_material: Material

@export_group("Claros y camino")
## Claros llanos (x, z, radio). El primero es la zona de inicio.
@export var clearings: PackedVector3Array = PackedVector3Array([
		Vector3(0, 9, 8), Vector3(0, -22, 15)])
## Camino de tierra (puntos x, z).
@export var path_points: PackedVector2Array = PackedVector2Array([
		Vector2(1, 60), Vector2(-3, 40), Vector2(2, 24), Vector2(0, 9),
		Vector2(-2, -6), Vector2(0, -22), Vector2(6, -40), Vector2(2, -62)])
@export var path_width: float = 3.0
## Distancia a la que el terreno vuelve a su altura natural junto a claros y camino.
@export var flatten_falloff: float = 9.0

@export_group("Hundimientos")
## Zonas (x, z, radio) donde el terreno se hunde bajo tierra, para que quepan cuevas
## que bajan dentro de una montaña. Deben quedar tapadas por la montaña.
@export var sunken_areas: PackedVector3Array = PackedVector3Array()
@export var sunken_depth: float = 20.0
## Metros que tarda el terreno en bajar desde el borde de la zona.
@export var sunken_falloff: float = 3.0

@export_group("Vegetación")
@export var layers: Array[ScatterLayer] = []

var _height_noise := FastNoiseLite.new()
var _clump_noise := FastNoiseLite.new()
var _generated: Node3D
var _mesh_cache: Dictionary = {}  # escena + capa -> Mesh preparada
var _heights_cache := PackedFloat32Array()
var _blockers: Array = []  # [Transform3D inversa, Vector2 media huella]
var _blocker_circles: Array[Vector3] = []  # (x, z, radio)

## Estadísticas de la última generación (para depurar el rendimiento).
var stats: Dictionary = {}
## Símbolos para el mapa del menú: Vector4(símbolo, x, z, escala) de cada árbol,
## roca o arbusto de las capas con [member ScatterLayer.map_symbol].
var map_symbols: Array[Vector4] = []


func _enter_tree() -> void:
	add_to_group("forest")


func _ready() -> void:
	generate()


## (Re)construye todo. Tarda unas décimas de segundo.
func generate() -> void:
	var start := Time.get_ticks_usec()
	if _generated:
		_generated.free()
	_generated = Node3D.new()
	_generated.name = "Generated"
	add_child(_generated, false, Node.INTERNAL_MODE_FRONT)
	_mesh_cache.clear()
	stats = {"instances": {}, "multimeshes": 0, "colliders": 0}
	map_symbols.clear()

	_height_noise.seed = world_seed
	_height_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	_height_noise.frequency = hill_frequency
	_height_noise.fractal_octaves = 3
	_clump_noise.seed = world_seed + 7
	_clump_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
	_clump_noise.frequency = 0.045

	_collect_blockers()
	var heights := _build_heights()
	_heights_cache = heights
	_build_terrain(heights)
	_build_boundary()
	_scatter_all()
	stats["ms"] = (Time.get_ticks_usec() - start) / 1000.0


# ---------------------------------------------------------------------------
# Altura y máscaras
# ---------------------------------------------------------------------------

## Distancia (m) al borde del claro o camino más cercano. Negativa = dentro.
func open_distance(x: float, z: float) -> float:
	var p := Vector2(x, z)
	var best := INF
	for c in clearings:
		best = minf(best, p.distance_to(Vector2(c.x, c.y)) - c.z)
	for i in path_points.size() - 1:
		var a := path_points[i]
		var b := path_points[i + 1]
		var ab := b - a
		var t := clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
		best = minf(best, p.distance_to(a + ab * t) - path_width * 0.5)
	return best


## Altura del terreno sin aplanar (colinas suaves + anillo de colinas exterior).
func _natural_height(x: float, z: float) -> float:
	var r := Vector2(x, z).length()
	var h := _height_noise.get_noise_2d(x, z) * hill_height
	var ring := smoothstep(ring_start, ring_end, r)
	h += ring * ring * ring_height * (0.75 + 0.5 * (_clump_noise.get_noise_2d(x * 0.5, z * 0.5) * 0.5 + 0.5))
	return h


## Altura final: los claros y el camino quedan llanos a la altura 0.
func height_at(x: float, z: float) -> float:
	var flat := 1.0 - smoothstep(0.0, flatten_falloff, open_distance(x, z))
	var h := lerpf(_natural_height(x, z), 0.0, flat)
	for a in sunken_areas:
		var d := Vector2(x, z).distance_to(Vector2(a.x, a.y)) - a.z
		h = lerpf(h, -sunken_depth, 1.0 - smoothstep(0.0, sunken_falloff, d))
	return h


func _build_heights() -> PackedFloat32Array:
	var n := _vertex_count()
	var half := terrain_size * 0.5
	var heights := PackedFloat32Array()
	heights.resize(n * n)
	for iz in n:
		for ix in n:
			heights[iz * n + ix] = height_at(-half + ix * cell_size, -half + iz * cell_size)
	return heights


func _vertex_count() -> int:
	return int(terrain_size / cell_size) + 1


## Altura interpolada en la malla (coincide exactamente con lo que se ve y se pisa).
func sample_height(heights: PackedFloat32Array, x: float, z: float) -> float:
	var n := _vertex_count()
	var half := terrain_size * 0.5
	var fx := clampf((x + half) / cell_size, 0.0, n - 1.001)
	var fz := clampf((z + half) / cell_size, 0.0, n - 1.001)
	var ix := int(fx)
	var iz := int(fz)
	var tx := fx - ix
	var tz := fz - iz
	var h00 := heights[iz * n + ix]
	var h10 := heights[iz * n + ix + 1]
	var h01 := heights[(iz + 1) * n + ix]
	var h11 := heights[(iz + 1) * n + ix + 1]
	# Mismos triángulos que la malla (diagonal de (0,0) a (1,1)).
	if tx >= tz:
		return h00 + (h10 - h00) * tx + (h11 - h10) * tz
	return h00 + (h11 - h01) * tx + (h01 - h00) * tz


func _normal_at(heights: PackedFloat32Array, x: float, z: float) -> Vector3:
	var e := cell_size
	var hl := sample_height(heights, x - e, z)
	var hr := sample_height(heights, x + e, z)
	var hd := sample_height(heights, x, z - e)
	var hu := sample_height(heights, x, z + e)
	return Vector3(hl - hr, 2.0 * e, hd - hu).normalized()


# ---------------------------------------------------------------------------
# Terreno
# ---------------------------------------------------------------------------

func _build_terrain(heights: PackedFloat32Array) -> void:
	var n := _vertex_count()
	var half := terrain_size * 0.5
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	verts.resize(n * n)
	normals.resize(n * n)
	colors.resize(n * n)
	uvs.resize(n * n)
	for iz in n:
		for ix in n:
			var i := iz * n + ix
			var x := -half + ix * cell_size
			var z := -half + iz * cell_size
			verts[i] = Vector3(x, heights[i], z)
			var hl := heights[iz * n + maxi(ix - 1, 0)]
			var hr := heights[iz * n + mini(ix + 1, n - 1)]
			var hd := heights[maxi(iz - 1, 0) * n + ix]
			var hu := heights[mini(iz + 1, n - 1) * n + ix]
			normals[i] = Vector3(hl - hr, 2.0 * cell_size, hd - hu).normalized()
			# R = camino, G = claro (para el shader del suelo).
			var path := 1.0 - smoothstep(-1.0, 1.5, _path_distance(x, z))
			var clear := 1.0 - smoothstep(-2.0, 3.0, _clearing_distance(x, z))
			colors[i] = Color(path, clear, 0.0)
			uvs[i] = Vector2(x, z) * 0.25
	var indices := PackedInt32Array()
	indices.resize((n - 1) * (n - 1) * 6)
	var k := 0
	for iz in n - 1:
		for ix in n - 1:
			var a := iz * n + ix
			var b := a + 1
			var c := a + n
			var d := c + 1
			indices[k] = a; indices[k + 1] = b; indices[k + 2] = d
			indices[k + 3] = a; indices[k + 4] = d; indices[k + 5] = c
			k += 6
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	if terrain_material:
		mesh.surface_set_material(0, terrain_material)

	var body := StaticBody3D.new()
	body.name = "Terrain"
	body.set_meta("surface", "grass")  # pasos del jugador
	_generated.add_child(body)
	var mesh_instance := MeshInstance3D.new()
	mesh_instance.name = "Mesh"
	mesh_instance.mesh = mesh
	# El suelo recibe sombras pero no las proyecta (ahorra el pase de sombras).
	mesh_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	body.add_child(mesh_instance)

	var shape := HeightMapShape3D.new()
	shape.map_width = n
	shape.map_depth = n
	shape.map_data = heights
	var collision := CollisionShape3D.new()
	collision.name = "Collision"
	collision.shape = shape
	# El HeightMapShape3D usa celdas de 1 m centradas en el origen: se escala en X/Z.
	collision.scale = Vector3(cell_size, 1.0, cell_size)
	body.add_child(collision)


## Altura del terreno ya generado (la misma que se ve y se pisa).
func terrain_height(x: float, z: float) -> float:
	if _heights_cache.is_empty():
		return height_at(x, z)
	return sample_height(_heights_cache, x, z)


## Distancia (m) al borde del camino. Negativa = sobre el camino.
func path_distance(x: float, z: float) -> float:
	return _path_distance(x, z)


## Distancia (m) al borde del claro más cercano. Negativa = dentro.
func clearing_distance(x: float, z: float) -> float:
	return _clearing_distance(x, z)


func _path_distance(x: float, z: float) -> float:
	var p := Vector2(x, z)
	var best := INF
	for i in path_points.size() - 1:
		var a := path_points[i]
		var ab := path_points[i + 1] - a
		var t := clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
		best = minf(best, p.distance_to(a + ab * t) - path_width * 0.5)
	return best


func _clearing_distance(x: float, z: float) -> float:
	var best := INF
	for c in clearings:
		best = minf(best, Vector2(x, z).distance_to(Vector2(c.x, c.y)) - c.z)
	return best


## Pared invisible circular (segmentos de caja) para no salir del mapa.
func _build_boundary() -> void:
	if boundary_radius <= 0.0:
		return
	var body := StaticBody3D.new()
	body.name = "Boundary"
	_generated.add_child(body)
	var segments := 36
	var length := TAU * boundary_radius / segments * 1.05
	for i in segments:
		var angle := TAU * i / segments
		var shape := BoxShape3D.new()
		shape.size = Vector3(length, 60.0, 1.0)
		var collision := CollisionShape3D.new()
		collision.shape = shape
		var pos := Vector3(sin(angle), 0.0, cos(angle)) * boundary_radius
		collision.position = pos + Vector3(0.0, 20.0, 0.0)
		collision.rotation.y = angle
		body.add_child(collision)


# ---------------------------------------------------------------------------
# Vegetación
# ---------------------------------------------------------------------------

## Zonas sin vegetación: casas del pueblo, nodos [ScatterBlocker] de la escena y
## construcciones que avisan de su huella (muro de la aldea, montaña...): nodos del
## grupo [constant PROVIDER_GROUP] con get_scatter_blockers(), que devuelve
## [Transform3D inversa, Vector2 media huella] por rectángulo o Vector3(x, z, radio)
## por círculo.
const PROVIDER_GROUP := "scatter_blocker_provider"

func _collect_blockers() -> void:
	_blockers.clear()
	_blocker_circles.clear()
	for a in sunken_areas:
		_blocker_circles.append(Vector3(a.x, a.y, a.z + sunken_falloff + 1.0))
	if not is_inside_tree():
		return
	for node in get_tree().get_nodes_in_group(ScatterBlocker.GROUP):
		var n3d := node as Node3D
		if n3d and n3d.has_method("get_blocker_half_extents"):
			_blockers.append([n3d.global_transform.affine_inverse(), n3d.get_blocker_half_extents()])
	for node in get_tree().get_nodes_in_group(PROVIDER_GROUP):
		if not node.has_method("get_scatter_blockers"):
			continue
		for entry in node.get_scatter_blockers():
			if entry is Vector3:
				_blocker_circles.append(entry)
			elif entry is Array and entry.size() == 2:
				_blockers.append(entry)


func _is_blocked(x: float, z: float) -> bool:
	for c in _blocker_circles:
		if Vector2(x, z).distance_squared_to(Vector2(c.x, c.y)) < c.z * c.z:
			return true
	for b in _blockers:
		var local: Vector3 = b[0] * Vector3(x, 0.0, z)
		var half: Vector2 = b[1]
		if absf(local.x) < half.x and absf(local.z) < half.y:
			return true
	return false


func _scatter_all() -> void:
	var heights := _heights_cache
	var occupied: Array[Vector3] = []  # x, z, radio
	var colliders := StaticBody3D.new()
	colliders.name = "Colliders"
	_generated.add_child(colliders)
	for layer_index in layers.size():
		var layer := layers[layer_index]
		if layer == null or not layer.enabled or layer.scenes.is_empty():
			continue
		var rng := RandomNumberGenerator.new()
		rng.seed = hash(world_seed * 31 + layer_index)
		_scatter_layer(layer, rng, heights, occupied, colliders)


func _scatter_layer(layer: ScatterLayer, rng: RandomNumberGenerator, heights: PackedFloat32Array,
		occupied: Array[Vector3], colliders: StaticBody3D) -> void:
	var area := PI * layer.max_radius * layer.max_radius
	# La vegetación pequeña (sin sombra ni colisión) se reduce según la calidad elegida.
	var density_scale := 1.0
	var settings := get_node_or_null(^"/root/Ajustes")
	if settings and not layer.cast_shadow and not layer.occupies_space:
		density_scale = settings.vegetation_scale()
	var target := int(layer.density * area / 100.0 * density_scale)
	# chunk -> variante -> Array[Transform3D]
	var chunks := {}
	var placed := 0
	var max_slope := cos(deg_to_rad(layer.max_slope_degrees))
	for attempt in target:
		# Punto uniforme dentro del círculo.
		var r := sqrt(rng.randf()) * layer.max_radius
		var a := rng.randf() * TAU
		var x := sin(a) * r
		var z := cos(a) * r
		if _is_blocked(x, z):
			continue
		var open := _path_distance(x, z) if layer.allow_in_clearings else open_distance(x, z)
		if open < layer.min_open_distance or open > layer.max_open_distance:
			continue
		if layer.clumping > 0.0:
			var c := _clump_noise.get_noise_2d(x, z) * 0.5 + 0.5
			if rng.randf() > smoothstep(layer.clumping - 0.25, layer.clumping + 0.25, c):
				continue
		var normal := _normal_at(heights, x, z)
		if normal.y < max_slope:
			continue
		var s := rng.randf_range(layer.scale_min, layer.scale_max)
		if layer.min_spacing > 0.0 and _is_occupied(occupied, x, z, layer.min_spacing * s):
			continue
		if layer.occupies_space:
			occupied.append(Vector3(x, z, maxf(layer.collision_radius, 0.3) * s))

		var basis := Basis(Vector3.UP, rng.randf() * TAU)
		if layer.align_to_ground:
			basis = Basis(Quaternion(Vector3.UP, normal)) * basis
		if layer.tilt_degrees > 0.0:
			var tilt_axis := Vector3(rng.randf_range(-1, 1), 0, rng.randf_range(-1, 1)).normalized()
			if tilt_axis.length_squared() > 0.01:
				basis = Basis(tilt_axis, deg_to_rad(rng.randf_range(0, layer.tilt_degrees))) * basis
		basis = basis.scaled(Vector3.ONE * s)
		var y := sample_height(heights, x, z) - layer.sink * s
		var xf := Transform3D(basis, Vector3(x, y, z))

		var variant := rng.randi_range(0, layer.scenes.size() - 1)
		var key := Vector2i(floori(x / layer.chunk_size), floori(z / layer.chunk_size))
		if not chunks.has(key):
			chunks[key] = {}
		if not chunks[key].has(variant):
			chunks[key][variant] = []
		chunks[key][variant].append(xf)
		placed += 1
		if layer.map_symbol > 0:
			map_symbols.append(Vector4(layer.map_symbol, x, z, s))

		if layer.collision_radius > 0.0:
			var shape := CylinderShape3D.new()
			shape.radius = layer.collision_radius * s
			shape.height = layer.collision_height * s
			var col := CollisionShape3D.new()
			col.shape = shape
			col.position = Vector3(x, y + shape.height * 0.5, z)
			colliders.add_child(col)
			stats["colliders"] += 1

	var container := Node3D.new()
	container.name = layer.layer_name.validate_node_name()
	_generated.add_child(container)
	for key in chunks:
		for variant in chunks[key]:
			var mesh := _prepared_mesh(layer, variant)
			if mesh == null:
				continue
			var transforms: Array = chunks[key][variant]
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = mesh
			mm.instance_count = transforms.size()
			for i in transforms.size():
				mm.set_instance_transform(i, transforms[i])
			var mmi := MultiMeshInstance3D.new()
			mmi.multimesh = mm
			mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if layer.cast_shadow \
					else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			if layer.visibility_range > 0.0:
				mmi.visibility_range_end = layer.visibility_range
				mmi.visibility_range_end_margin = layer.visibility_fade
				if layer.visibility_fade > 0.0:
					mmi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
			container.add_child(mmi)
			stats["multimeshes"] += 1
	stats["instances"][layer.layer_name] = placed


func _is_occupied(occupied: Array[Vector3], x: float, z: float, radius: float) -> bool:
	for o in occupied:
		var dx := o.x - x
		var dz := o.y - z
		var min_d := radius + o.z
		if dx * dx + dz * dz < min_d * min_d:
			return true
	return false


## Malla del modelo con los materiales oscurecidos de la capa.
func _prepared_mesh(layer: ScatterLayer, variant: int) -> Mesh:
	var scene := layer.scenes[variant]
	if scene == null:
		return null
	var key := "%s|%d" % [scene.resource_path, layer.get_instance_id()]
	if _mesh_cache.has(key):
		return _mesh_cache[key]
	var instance := scene.instantiate()
	var source: MeshInstance3D = null
	for node in instance.find_children("*", "MeshInstance3D", true, false):
		source = node as MeshInstance3D
		break
	var result: Mesh = null
	if source and source.mesh:
		var height := source.mesh.get_aabb().end.y
		result = source.mesh.duplicate()
		for surface in result.get_surface_count():
			var original := source.get_active_material(surface)
			result.surface_set_material(surface, _dark_material(original, layer, height))
	instance.free()
	_mesh_cache[key] = result
	return result


const FOLIAGE_SHADER := preload("res://assets/shaders/foliage.gdshader")

## Oscurece un material del pack. Hojas y hierba pasan al shader con viento.
func _dark_material(original: Material, layer: ScatterLayer, model_height: float) -> Material:
	var standard := original as BaseMaterial3D
	if standard == null:
		return original
	var name := standard.resource_name.to_lower()
	var is_foliage := name.contains("lea") or name.contains("grass") or name.contains("flower")
	if is_foliage and standard.albedo_texture:
		var mat := ShaderMaterial.new()
		mat.shader = FOLIAGE_SHADER
		mat.set_shader_parameter("albedo_texture", standard.albedo_texture)
		var t := layer.foliage_tint if layer.foliage_tint != Color(1, 1, 1) else layer.tint
		mat.set_shader_parameter("tint", t)
		mat.set_shader_parameter("saturation", layer.foliage_saturation)
		mat.set_shader_parameter("use_alpha", standard.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED)
		mat.set_shader_parameter("wind_strength", layer.wind_strength)
		mat.set_shader_parameter("sway_height", maxf(model_height, 0.1))
		mat.set_shader_parameter("vertex_color_amount", 1.0 if standard.vertex_color_use_as_albedo else 0.0)
		mat.set_shader_parameter("up_normal_amount", 0.7 if name.contains("grass") else 0.0)
		return mat
	var dark := standard.duplicate() as BaseMaterial3D
	dark.albedo_color = standard.albedo_color * layer.tint
	dark.roughness = 1.0
	dark.metallic_specular = 0.2
	return dark
