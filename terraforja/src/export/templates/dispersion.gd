@tool
extends Node3D
## Dibuja muchas copias de un modelo con MultiMesh (una sola llamada por malla).
@export var escena: PackedScene
@export var colision := false
@export var distancia := 0.0 ## 0 = siempre visible
@export var transformaciones := PackedFloat32Array()

func _ready() -> void:
	for c in get_children(true):
		if c.has_meta("tf"):
			c.free()
	if escena == null:
		return
	var lista: Array[Transform3D] = []
	for i in range(0, transformaciones.size(), 12):
		var f := transformaciones.slice(i, i + 12)
		lista.append(Transform3D(Vector3(f[0], f[3], f[6]), Vector3(f[1], f[4], f[7]), Vector3(f[2], f[5], f[8]), Vector3(f[9], f[10], f[11])))
	var raiz := escena.instantiate()
	var cuerpo: StaticBody3D = null
	if colision and not Engine.is_editor_hint():
		cuerpo = StaticBody3D.new()
		_agregar(cuerpo)
	_recorrer(raiz, Transform3D.IDENTITY, lista, cuerpo)
	raiz.free()

func _recorrer(n: Node, padre: Transform3D, lista: Array[Transform3D], cuerpo: StaticBody3D) -> void:
	var local := padre
	if n is Node3D:
		local = padre * (n as Node3D).transform
	if n is MeshInstance3D and n.mesh:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = n.mesh
		mm.instance_count = lista.size()
		for i in lista.size():
			mm.set_instance_transform(i, lista[i] * local)
		var m := MultiMeshInstance3D.new()
		m.multimesh = mm
		m.visibility_range_end = distancia
		_agregar(m)
		if cuerpo:
			var forma: Shape3D = n.mesh.create_trimesh_shape()
			for t in lista:
				var c := CollisionShape3D.new()
				c.shape = forma
				c.transform = t * local
				cuerpo.add_child(c)
	for h in n.get_children():
		_recorrer(h, local, lista, cuerpo)

func _agregar(n: Node) -> void:
	n.set_meta("tf", true)
	add_child(n, false, Node.INTERNAL_MODE_BACK)
