extends MeshInstance3D
## Crea la colisión del terreno al empezar.


func _ready() -> void:
	create_trimesh_collision()
