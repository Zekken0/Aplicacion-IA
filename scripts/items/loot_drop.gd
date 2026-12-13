class_name LootDrop
extends Interactable
## Objeto tirado en el suelo (botín). Flota y gira con un haz de luz del color de
## su rareza. Se recoge pasando por encima o mirándolo y pulsando E.
## Desaparece al cabo de [member lifetime] segundos si nadie lo recoge.

const POTION_MODEL := preload("res://assets/props/models/Potion_1.gltf")
const GEAR_MODEL := preload("res://assets/props/models/Pouch_Large.gltf")

@export var item: ItemInstance
@export var lifetime: float = 180.0

var _visual: Node3D
var _beam: MeshInstance3D
var _light: OmniLight3D
var _age := 0.0
var _picked := false


## Crea un botín con [param loot] en [param position] (se apoya en el suelo).
static func spawn(loot: ItemInstance, position: Vector3) -> LootDrop:
	var tree := Engine.get_main_loop() as SceneTree
	if tree == null or loot == null:
		return null
	var parent: Node = tree.current_scene if tree.current_scene else tree.root
	var drop := LootDrop.new()
	drop.item = loot
	parent.add_child(drop)
	drop.global_position = _ground(drop, position)
	return drop


static func _ground(node: Node3D, at: Vector3) -> Vector3:
	var space := node.get_world_3d().direct_space_state
	var query := PhysicsRayQueryParameters3D.create(at + Vector3.UP * 2.0, at + Vector3.DOWN * 6.0, 1)
	var hit := space.intersect_ray(query)
	return (hit.position as Vector3) if hit else at


func _ready() -> void:
	collision_layer = 4  # capa 3 "Interactuable": el rayo de E la ve, el cuerpo no choca
	collision_mask = 0
	interaction_message = ""
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(0.7, 0.8, 0.7)
	shape.shape = box
	shape.position.y = 0.4
	add_child(shape)
	_build_visual()
	# Recoger al pisarlo.
	var area := Area3D.new()
	area.collision_layer = 0
	area.collision_mask = 2  # jugador
	var area_shape := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 0.9
	area_shape.shape = sphere
	area_shape.position.y = 0.5
	area.add_child(area_shape)
	add_child(area)
	area.body_entered.connect(func(body: Node) -> void:
		if body.is_in_group("player"):
			_try_pick(body))


func get_prompt() -> String:
	if item == null or not item.is_valid():
		return "Recoger"
	var n := " ×%d" % item.count if item.count > 1 else ""
	return "Recoger %s%s" % [item.get_display_name(), n]


func _on_interact(interactor: Node) -> void:
	_try_pick(interactor)


func _try_pick(_who: Node) -> void:
	if _picked or item == null:
		return
	var name_text := item.get_display_name()
	if item.count > 1:
		name_text += " ×%d" % item.count
	var inventory := LootTable.inventory_manager()
	if inventory == null or not inventory.add_item(item):
		return  # mochila llena: el aviso lo da el inventario
	_picked = true
	interaction_enabled = false
	Sfx.play(&"pickup")
	if not item.base_data.is_consumable():
		Sfx.play(&"loot")
	EventBus.notification_requested.emit("Has recogido: %s" % name_text, 1.8)
	var tween := create_tween()
	tween.tween_property(_visual, "scale", Vector3.ONE * 0.01, 0.2)
	tween.tween_callback(queue_free)


func _process(delta: float) -> void:
	_age += delta
	if _visual:
		_visual.rotation.y += delta * 1.4
		_visual.position.y = 0.35 + sin(_age * 2.2) * 0.06
	if _beam:
		var pulse := 0.75 + sin(_age * 3.0) * 0.25
		(_beam.material_override as StandardMaterial3D).albedo_color.a = 0.22 * pulse
	if _age > lifetime and not _picked:
		_picked = true
		var tween := create_tween()
		tween.tween_property(self, "scale", Vector3.ONE * 0.01, 0.5)
		tween.tween_callback(queue_free)


func _build_visual() -> void:
	var potion := item != null and item.is_valid() and item.base_data.is_consumable()
	var color := item.base_data.get_rarity_color() if item and item.is_valid() else Color.WHITE
	if potion:
		color = Color(0.95, 0.2, 0.15)
	_visual = Node3D.new()
	add_child(_visual)
	var model := (POTION_MODEL if potion else GEAR_MODEL).instantiate() as Node3D
	_visual.add_child(model)
	# Ajustar el tamaño del modelo a unos 35 cm.
	var aabb := _model_aabb(model)
	var biggest := maxf(aabb.size.x, maxf(aabb.size.y, aabb.size.z))
	if biggest > 0.001:
		model.scale = Vector3.ONE * (0.35 / biggest)
		model.position = -aabb.get_center() * model.scale.x
	for mi in model.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

	# Haz de luz vertical (visible entre la hierba y la niebla).
	_beam = MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.06
	cyl.bottom_radius = 0.14
	cyl.height = 2.2
	cyl.radial_segments = 10
	cyl.rings = 1
	cyl.cap_top = false
	cyl.cap_bottom = false
	_beam.mesh = cyl
	_beam.position.y = 1.1
	_beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.albedo_color = Color(color, 0.22)
	_beam.material_override = mat
	add_child(_beam)

	_light = OmniLight3D.new()
	_light.light_color = color
	_light.light_energy = 0.9
	_light.omni_range = 2.5
	_light.position.y = 0.5
	_light.distance_fade_enabled = true
	_light.distance_fade_begin = 25.0
	_light.distance_fade_length = 8.0
	add_child(_light)


static func _model_aabb(root: Node3D) -> AABB:
	var result := AABB()
	var first := true
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m := mi as MeshInstance3D
		if m.mesh == null:
			continue
		var box := m.transform * m.mesh.get_aabb()
		var p := m.get_parent()
		while p and p != root:
			if p is Node3D:
				box = (p as Node3D).transform * box
			p = p.get_parent()
		result = box if first else result.merge(box)
		first = false
	return result
