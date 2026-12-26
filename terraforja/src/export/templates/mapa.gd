extends Node3D
## Al empezar el juego crea la colisión de los objetos marcados como sólidos.
func _ready() -> void:
	for n in get_tree().get_nodes_in_group("tf_colision"):
		if is_ancestor_of(n):
			_colisionar(n)

func _colisionar(n: Node) -> void:
	for h in n.get_children():
		_colisionar(h)
	if n is MeshInstance3D and n.mesh:
		n.create_trimesh_collision()
