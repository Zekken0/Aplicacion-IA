@tool
class_name WeaponModel
extends Node3D
## Arma (o escudo) que se lleva en la mano en primera persona.
##
## Toma la malla de un modelo importado (glTF/FBX) y la coloca en un espacio común
## para todas las armas, así los brazos pueden agarrarla sin conocer el modelo:
##  - Origen: el punto donde se cierra el puño (centro de la empuñadura o del asa).
##  - +Y: hacia la punta de la hoja (o hacia arriba del escudo).
##  - +Z: hacia el filo de la hoja (o la cara frontal del escudo).
##  - Unidades: metros.
## [member mesh_transform] pasa de las coordenadas de la malla original a ese espacio.

## Modelo importado que contiene la malla.
@export var source_scene: PackedScene:
	set(value):
		source_scene = value
		_rebuild()
## Malla original -> espacio del arma (escala, giro y posición de la empuñadura).
@export var mesh_transform: Transform3D = Transform3D.IDENTITY:
	set(value):
		mesh_transform = value
		if _mesh_instance:
			_mesh_instance.transform = value

var _mesh_instance: MeshInstance3D


func _ready() -> void:
	_rebuild()


func _rebuild() -> void:
	if not is_inside_tree():
		return
	if _mesh_instance:
		_mesh_instance.queue_free()
		_mesh_instance = null
	if source_scene == null:
		return
	var instance := source_scene.instantiate()
	var source := instance.find_children("*", "MeshInstance3D", true, false)
	if not source.is_empty():
		var original := source[0] as MeshInstance3D
		_mesh_instance = MeshInstance3D.new()
		_mesh_instance.name = "Mesh"
		_mesh_instance.mesh = original.mesh
		for surface in original.get_surface_override_material_count():
			var material := original.get_surface_override_material(surface)
			if material:
				_mesh_instance.set_surface_override_material(surface, material)
		_mesh_instance.transform = mesh_transform
		add_child(_mesh_instance, false, Node.INTERNAL_MODE_FRONT)
	instance.free()


## Mallas del arma (para ajustes de render tipo "viewmodel").
func get_mesh_instances() -> Array[MeshInstance3D]:
	var result: Array[MeshInstance3D] = []
	if _mesh_instance:
		result.append(_mesh_instance)
	return result
