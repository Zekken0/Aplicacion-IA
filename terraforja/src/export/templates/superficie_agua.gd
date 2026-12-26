@tool
extends Node3D
## Da al agua de Entorno Studio la forma de un lago redondo o de un río.
## Generado por TerraForja.
@export var medio_ancho := 10.0
## Línea central del río: x, y, z seguidos. Vacía = lago redondo.
@export var linea := PackedFloat32Array()


func _ready() -> void:
	var agua := get_node_or_null("Agua")
	if agua:
		agua.malla = _rio() if linea.size() >= 6 else _lago()


func _lago() -> ArrayMesh:
	var v := PackedVector3Array([Vector3.ZERO])
	var idx := PackedInt32Array()
	var lados := 64
	var anillos := clampi(int(medio_ancho / 0.8), 6, 60)
	for r in range(1, anillos + 1):
		for i in lados:
			var a := TAU * i / lados
			v.append(Vector3(sin(a), 0, cos(a)) * medio_ancho * r / anillos)
	for i in lados:
		idx.append_array([0, 1 + (i + 1) % lados, 1 + i])
	for r in anillos - 1:
		for i in lados:
			var a := 1 + r * lados + i
			var b := 1 + r * lados + (i + 1) % lados
			idx.append_array([a, b, a + lados, b, b + lados, a + lados])
	return _malla(v, idx)


func _rio() -> ArrayMesh:
	var v := PackedVector3Array()
	var idx := PackedInt32Array()
	var n := linea.size() / 3
	var cortes := clampi(int(medio_ancho), 4, 24)
	for i in n:
		var a := _punto(maxi(i - 1, 0))
		var b := _punto(mini(i + 1, n - 1))
		var lado := Vector3(-(b.z - a.z), 0, b.x - a.x).normalized() * medio_ancho
		for k in cortes + 1:
			v.append(_punto(i) + lado * (2.0 * k / cortes - 1.0))
		if i:
			for k in cortes:
				var c := i * (cortes + 1) + k
				var d := c - cortes - 1
				idx.append_array([d, c, d + 1, d + 1, c, c + 1])
	return _malla(v, idx)


func _punto(i: int) -> Vector3:
	return Vector3(linea[i * 3], linea[i * 3 + 1], linea[i * 3 + 2])


func _malla(v: PackedVector3Array, idx: PackedInt32Array) -> ArrayMesh:
	var normales := PackedVector3Array()
	normales.resize(v.size())
	normales.fill(Vector3.UP)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v
	arr[Mesh.ARRAY_NORMAL] = normales
	arr[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m
