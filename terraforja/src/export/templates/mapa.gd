extends Node3D
## Al empezar el juego crea la colisión de los objetos marcados como sólidos.

## Media anchura del mapa: pone paredes invisibles en sus cuatro lados. 0 = sin paredes.
@export var limite := 0.0


func _ready() -> void:
	for n in get_tree().get_nodes_in_group("tf_colision"):
		if is_ancestor_of(n):
			_colisionar(n)
	if limite > 0.0:
		_cerrar()


func _colisionar(n: Node) -> void:
	for h in n.get_children():
		_colisionar(h)
	if n is MeshInstance3D and n.mesh:
		n.create_trimesh_collision()


func _cerrar() -> void:
	var cuerpo := StaticBody3D.new()
	cuerpo.name = "Limites"
	for lado: Vector3 in [Vector3.RIGHT, Vector3.LEFT, Vector3.FORWARD, Vector3.BACK]:
		var pared := WorldBoundaryShape3D.new()
		pared.plane = Plane(lado, -limite)
		var nodo := CollisionShape3D.new()
		nodo.shape = pared
		cuerpo.add_child(nodo)
	add_child(cuerpo)
