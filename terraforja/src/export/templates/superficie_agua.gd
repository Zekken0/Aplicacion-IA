@tool
extends Node3D
## Da al agua de Entorno Studio la forma de una zona, un lago o un río.
## Generado por TerraForja.
@export var medio_ancho := 10.0
## Línea central del río: x, y, z seguidos.
@export var linea := PackedFloat32Array()
## Superficie de una zona: x, z de cada punto y sus triángulos.
@export var puntos := PackedFloat32Array()
@export var triangulos := PackedInt32Array()
## Rectángulos con física y vista submarina: x, z, ancho, fondo.
@export var cajas := PackedFloat32Array()
@export var profundidad := 12.0

var _agua: Node3D


func _ready() -> void:
	_agua = get_node_or_null("Agua")
	if _agua == null:
		return
	process_priority = 10   # después del agua, para corregir dónde se ve el efecto submarino
	_agua.malla = _rio() if linea.size() >= 6 else _zona()
	if Engine.is_editor_hint():
		return
	_agua.get_node("Zona").disabled = true
	var lejos := 1.0
	for i in cajas.size() / 4:
		var c := Vector4(cajas[i * 4], cajas[i * 4 + 1], cajas[i * 4 + 2], cajas[i * 4 + 3])
		lejos = maxf(lejos, maxf(maxf(absf(c.x), absf(c.x + c.z)), maxf(absf(c.y), absf(c.y + c.w))))
		var forma := BoxShape3D.new()
		forma.size = Vector3(c.z, profundidad + 2.0, c.w)
		var nodo := CollisionShape3D.new()
		nodo.shape = forma
		nodo.position = Vector3(c.x + c.z * 0.5, 1.0 - profundidad * 0.5, c.y + c.w * 0.5)
		_agua.add_child(nodo)
	_agua.profundidad = profundidad
	_agua.tamano = Vector2(lejos, lejos) * 2.0


func _process(_delta: float) -> void:
	if _agua == null or Engine.is_editor_hint():
		return
	var cam := get_viewport().get_camera_3d()
	if cam and _agua.get_node("BajoElAgua").visible and not _dentro(to_local(cam.global_position)):
		_agua.get_node("BajoElAgua").visible = false


func _dentro(p: Vector3) -> bool:
	for i in cajas.size() / 4:
		if p.x >= cajas[i * 4] and p.z >= cajas[i * 4 + 1] and p.x <= cajas[i * 4] + cajas[i * 4 + 2] and p.z <= cajas[i * 4 + 1] + cajas[i * 4 + 3]:
			return true
	return false


func _zona() -> ArrayMesh:
	var v := PackedVector3Array()
	for i in puntos.size() / 2:
		v.append(Vector3(puntos[i * 2], 0, puntos[i * 2 + 1]))
	return _malla(v, triangulos)


# El río lleva en cada punto sus metros recorridos y su rumbo: así la corriente sigue las curvas.
func _rio() -> ArrayMesh:
	var v := PackedVector3Array()
	var idx := PackedInt32Array()
	var sitio := PackedVector2Array()
	var rumbo := PackedVector2Array()
	var n := linea.size() / 3
	var cortes := clampi(int(medio_ancho), 4, 24)
	var metros := 0.0
	for i in n:
		var a := _punto(maxi(i - 1, 0))
		var b := _punto(mini(i + 1, n - 1))
		var dir := Vector2(b.x - a.x, b.z - a.z).normalized()
		if i:
			metros += Vector2(_punto(i).x - _punto(i - 1).x, _punto(i).z - _punto(i - 1).z).length()
		for k in cortes + 1:
			var s := medio_ancho * (2.0 * k / cortes - 1.0)
			v.append(_punto(i) + Vector3(-dir.y, 0, dir.x) * s)
			sitio.append(Vector2(s, metros))
			rumbo.append(dir)
		if i:
			for k in cortes:
				var c := i * (cortes + 1) + k
				var d := c - cortes - 1
				idx.append_array([d, c, d + 1, d + 1, c, c + 1])
	return _malla(v, idx, sitio, rumbo)


func _punto(i: int) -> Vector3:
	return Vector3(linea[i * 3], linea[i * 3 + 1], linea[i * 3 + 2])


func _malla(v: PackedVector3Array, idx: PackedInt32Array, uv := PackedVector2Array(), uv2 := PackedVector2Array()) -> ArrayMesh:
	var m := ArrayMesh.new()
	if v.is_empty() or idx.is_empty():
		return m
	var normales := PackedVector3Array()
	normales.resize(v.size())
	normales.fill(Vector3.UP)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v
	arr[Mesh.ARRAY_NORMAL] = normales
	arr[Mesh.ARRAY_INDEX] = idx
	if not uv.is_empty():
		arr[Mesh.ARRAY_TEX_UV] = uv
		arr[Mesh.ARRAY_TEX_UV2] = uv2
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m
