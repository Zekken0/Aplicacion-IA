@tool
class_name StaticMeshBatcher
extends Node3D
## Junta, al empezar la partida, todas las mallas estáticas que cuelgan de este nodo
## en muy pocas mallas: una por material y por bloque de terreno.
##
## Por qué: cada casa modular son decenas de piezas y cada pieza 2-3 materiales.
## Sin juntar, un pueblo pequeño serían cientos de llamadas de dibujo; juntado son
## unas pocas decenas. En el editor no se junta nada, así que puedes mover, copiar
## y borrar objetos con normalidad.
##
## Extra:
##  - Oscurece los materiales con [member tint] (para el ambiente sombrío).
##  - Opcionalmente crea una colisión de caja para cada hijo directo (props).

## Lado de cada bloque (m). Bloques más pequeños = mejor descarte fuera de cámara
## y mejor LOD (el motor elige el detalle según la distancia a cada bloque).
@export var cell_size: float = 16.0
## Una malla por cada hijo directo (p. ej. una por casa) en vez de por bloques.
@export var group_by_child: bool = false
## Color que multiplica el color de todos los materiales.
@export var tint: Color = Color(1, 1, 1)
@export var cast_shadow: bool = true
## Distancia máxima de dibujado (0 = sin límite).
@export var visibility_range: float = 0.0
## Brillo cálido de los cristales de las ventanas (0 = sin brillo).
@export var window_glow: float = 0.0
## Genera niveles de detalle (LOD): de lejos el motor dibuja versiones simplificadas,
## también en el pase de sombras. Tarda unas décimas de segundo al cargar.
@export var generate_lods: bool = true

@export_group("Colisión automática")
## Crea una caja de colisión por cada hijo directo, a partir del tamaño de su modelo.
## Un hijo con el metadato "no_collision" se ignora.
@export var auto_collision: bool = false
## Objetos más bajos que esto no colisionan (monedas, libros, platos...).
@export var min_collision_height: float = 0.35
## Sonido de los pasos al pisar estas colisiones (meta "surface" del cuerpo).
@export var footstep_surface: String = "wood"
## Escala de la caja en horizontal (algo menor que el modelo se siente mejor).
@export var collision_shrink: float = 0.9

## Estadísticas de la última vez que se juntó (para depurar).
var stats: Dictionary = {}

var _materials: Dictionary = {}


func _ready() -> void:
	if Engine.is_editor_hint():
		return
	batch()


## Junta las mallas. Se llama sola en _ready (cuando los hijos ya están listos).
func batch() -> void:
	var start := Time.get_ticks_usec()
	if auto_collision:
		_build_collisions()

	var inverse := global_transform.affine_inverse()
	var tools: Dictionary = {}       # "celda|material" -> SurfaceTool
	var tool_cells: Dictionary = {}  # "celda|material" -> Vector2i
	var tool_materials: Dictionary = {}
	var originals: Array[MeshInstance3D] = []
	var source_surfaces := 0

	for node in find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		if mi.mesh == null or not mi.visible or mi.is_in_group("no_batch") \
				or mi.skeleton != NodePath() and mi.get_node_or_null(mi.skeleton) is Skeleton3D:
			continue
		var xf := inverse * mi.global_transform
		var center := xf * mi.mesh.get_aabb().get_center()
		var cell := Vector2i(floori(center.x / cell_size), floori(center.z / cell_size))
		if group_by_child:
			cell = Vector2i(_direct_child_index(mi), 0)
		for surface in mi.mesh.get_surface_count():
			var material := mi.get_active_material(surface)
			var material_key := _material_key(material)
			var key := "%d,%d|%s" % [cell.x, cell.y, material_key]
			if not tools.has(key):
				var st := SurfaceTool.new()
				st.begin(Mesh.PRIMITIVE_TRIANGLES)
				tools[key] = st
				tool_cells[key] = cell
				tool_materials[key] = _dark_material(material_key, material)
			(tools[key] as SurfaceTool).append_from(mi.mesh, surface, xf)
			source_surfaces += 1
		originals.append(mi)

	# Una malla por bloque, con una superficie por material.
	var importers: Dictionary = {}  # Vector2i -> ImporterMesh
	for key in tools:
		var cell: Vector2i = tool_cells[key]
		if not importers.has(cell):
			importers[cell] = ImporterMesh.new()
		var st: SurfaceTool = tools[key]
		(importers[cell] as ImporterMesh).add_surface(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays(),
				[], {}, tool_materials[key])
	var meshes: Dictionary = {}  # Vector2i -> ArrayMesh
	for cell in importers:
		var importer: ImporterMesh = importers[cell]
		if generate_lods:
			importer.generate_lods(25.0, 60.0, [])
		meshes[cell] = importer.get_mesh()

	for mi in originals:
		mi.get_parent().remove_child(mi)
		mi.queue_free()

	var container := Node3D.new()
	container.name = "Batched"
	add_child(container)
	var surfaces := 0
	for cell in meshes:
		var instance := MeshInstance3D.new()
		instance.name = ("Grupo_%s" % get_child(cell.x).name) if group_by_child else "Bloque_%d_%d" % [cell.x, cell.y]
		instance.mesh = meshes[cell]
		instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast_shadow \
				else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if visibility_range > 0.0:
			instance.visibility_range_end = visibility_range
			instance.visibility_range_end_margin = 4.0
			instance.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		container.add_child(instance)
		surfaces += (meshes[cell] as ArrayMesh).get_surface_count()

	stats = {
		"source_meshes": originals.size(),
		"source_surfaces": source_surfaces,
		"batched_meshes": meshes.size(),
		"batched_surfaces": surfaces,
		"ms": (Time.get_ticks_usec() - start) / 1000.0,
	}


func _direct_child_index(node: Node) -> int:
	while node.get_parent() != self:
		node = node.get_parent()
	return node.get_index()


## Materiales iguales de modelos distintos (cada glTF trae su copia) se tratan como uno.
func _material_key(material: Material) -> String:
	if material == null:
		return "none"
	var base := material as BaseMaterial3D
	if base and base.albedo_texture:
		return "%s|%s" % [material.resource_name, base.albedo_texture.resource_path]
	if material.resource_name != "":
		return material.resource_name
	return str(material.get_instance_id())


func _dark_material(key: String, original: Material) -> Material:
	if _materials.has(key):
		return _materials[key]
	var result := original
	var base := original as BaseMaterial3D
	if base:
		var dark := base.duplicate() as BaseMaterial3D
		dark.albedo_color = base.albedo_color * tint
		dark.metallic_specular = 0.3
		if window_glow > 0.0 and base.resource_name.to_lower().contains("glass"):
			# Ventanas con luz cálida: el pueblo parece habitado y no cuesta ninguna luz.
			dark.emission_enabled = true
			dark.emission = Color(1.0, 0.62, 0.3)
			dark.emission_energy_multiplier = window_glow
		result = dark
	_materials[key] = result
	return result


## Una caja por cada hijo directo, del tamaño de su modelo.
func _build_collisions() -> void:
	var body := StaticBody3D.new()
	body.name = "Colisiones"
	body.set_meta("surface", footstep_surface)
	var shapes: Array[CollisionShape3D] = []
	for child in get_children():
		var root := child as Node3D
		if root == null or root.has_meta("no_collision") or root is StaticBody3D:
			continue
		var aabb := AABB()
		var first := true
		var to_local := root.global_transform.affine_inverse()
		for node in root.find_children("*", "MeshInstance3D", true, false):
			var mi := node as MeshInstance3D
			if mi.mesh == null:
				continue
			var box := (to_local * mi.global_transform) * mi.mesh.get_aabb()
			aabb = box if first else aabb.merge(box)
			first = false
		if first or aabb.size.y * root.scale.y < min_collision_height:
			continue
		var shape := BoxShape3D.new()
		shape.size = Vector3(aabb.size.x * collision_shrink, aabb.size.y, aabb.size.z * collision_shrink)
		var collision := CollisionShape3D.new()
		collision.shape = shape
		collision.transform = root.transform * Transform3D(Basis(), aabb.get_center())
		shapes.append(collision)
	if shapes.is_empty():
		body.free()
		return
	add_child(body)
	for collision in shapes:
		body.add_child(collision)
