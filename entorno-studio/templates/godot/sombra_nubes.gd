@tool
extends MeshInstance3D
## Mantiene la sombra de las nubes alineada con el sol. Oculta este nodo para quitar el efecto.

@export var sol: DirectionalLight3D


func _process(_delta: float) -> void:
	if sol and material_override:
		material_override.set_shader_parameter(&"sol_dir", sol.global_basis.z)
