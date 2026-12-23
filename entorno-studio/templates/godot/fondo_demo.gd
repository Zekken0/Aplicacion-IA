extends MeshInstance3D
## Fondo de arena para la demo. En tu juego no hace falta.


func _ready() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 130
	for z in n + 1:
		for x in n + 1:
			var p := Vector3(x * 200.0 / n - 100.0, 0, z * 200.0 / n - 100.0)
			p.y = _alto(p)
			st.add_vertex(p)
	for z in n:
		for x in n:
			var a := z * (n + 1) + x
			for i: int in [a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1]:
				st.add_index(i)
	st.generate_normals()
	mesh = st.commit()
	create_trimesh_collision()


func _alto(p: Vector3) -> float:
	var t := p.x * 0.3 + p.z - 8.0 + sin(p.x * 0.21 + 1.3) * 1.6 + sin(p.z * 0.17 + p.x * 0.09) * 1.3
	return 4.5 * (1.0 - exp(-t * 0.035)) if t > 0.0 else -9.0 * (1.0 - exp(t * 0.034))
