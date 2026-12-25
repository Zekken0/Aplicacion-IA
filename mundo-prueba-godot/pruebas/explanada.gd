extends Node3D
## Explanada de pruebas: cada .glb que dejes en res://pruebas aparece aquí con su nombre, medidas y triángulos.
## Sirve cualquier exportación de GeneradorArboles o Furniture & Home Studio, sin tocar ninguna escena.

const CARPETA := "res://pruebas/"
const OMITIR := ["_LOD1", "_LOD2", "_impostor", "_colision"]

@export var ancho := 46.0


func _ready() -> void:
	var x := -ancho * 0.5
	var z := 6.0
	var fondo := 0.0
	for ruta in _archivos():
		var modelo := _cargar(ruta)
		if modelo == null:
			continue
		var caja := _caja(modelo)
		var lado := maxf(caja.size.x, 1.6) + 0.8
		if x + lado > ancho * 0.5 and x > -ancho * 0.5:
			x = -ancho * 0.5
			z -= fondo + 3.0
			fondo = 0.0
		fondo = maxf(fondo, caja.size.z)
		_exponer(modelo, caja, Vector3(x + lado * 0.5, 0, z - caja.size.z * 0.5), ruta.get_file().get_basename().replace("_LOD0", ""))
		x += lado + 1.6


func _archivos() -> PackedStringArray:
	var l := PackedStringArray()
	for f in DirAccess.get_files_at(CARPETA):
		f = f.trim_suffix(".import").trim_suffix(".remap") # en el juego exportado solo quedan estos
		var salta := f.get_extension().to_lower() != "glb" or l.has(CARPETA + f)
		for s: String in OMITIR:
			salta = salta or f.get_basename().ends_with(s)
		if not salta:
			l.append(CARPETA + f)
	l.sort()
	return l


func _cargar(ruta: String) -> Node3D:
	if ResourceLoader.exists(ruta):
		return (load(ruta) as PackedScene).instantiate() as Node3D
	var doc := GLTFDocument.new()
	var estado := GLTFState.new()
	if doc.append_from_file(ruta, estado) != OK:
		push_warning("No se pudo leer " + ruta)
		return null
	return doc.generate_scene(estado) as Node3D


func _mallas(n: Node) -> Array[MeshInstance3D]:
	var l: Array[MeshInstance3D] = []
	if n is MeshInstance3D:
		l.append(n)
	for h in n.get_children():
		l.append_array(_mallas(h))
	return l


func _caja(n: Node3D) -> AABB:
	var caja := AABB()
	var hay := false
	for m in _mallas(n):
		var t := Transform3D.IDENTITY
		var p: Node = m
		while p is Node3D:
			t = p.transform * t
			if p == n:
				break
			p = p.get_parent()
		var c := t * m.get_aabb()
		caja = caja.merge(c) if hay else c
		hay = true
	return caja


func _exponer(modelo: Node3D, caja: AABB, sitio: Vector3, nombre: String) -> void:
	var tri := 0
	for m in _mallas(modelo):
		for s in m.mesh.get_surface_count():
			var d := m.mesh.surface_get_arrays(s)
			var idx: Variant = d[Mesh.ARRAY_INDEX]
			tri += (idx.size() if idx != null and idx.size() else d[Mesh.ARRAY_VERTEX].size()) / 3
	var base := StaticBody3D.new()
	base.position = sitio
	add_child(base)
	var medida := Vector3(maxf(caja.size.x, 1.6) + 0.8, 0.24, maxf(caja.size.z, 1.6) + 0.8)
	var losa := MeshInstance3D.new()
	losa.mesh = BoxMesh.new()
	losa.mesh.size = medida
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.86, 0.83, 0.76)
	losa.mesh.material = mat
	base.add_child(losa)
	var forma := CollisionShape3D.new()
	forma.shape = BoxShape3D.new()
	forma.shape.size = medida
	base.add_child(forma)
	base.add_child(modelo)
	var c := caja.get_center()
	modelo.position += Vector3(-c.x, 0.12 - maxf(caja.position.y, -0.05), -c.z)
	var l := Label3D.new()
	l.text = "%s\n%.1f × %.1f × %.1f m · %s triángulos" % [nombre.capitalize(), caja.size.x, caja.size.y, caja.size.z, tri]
	l.font_size = 40
	l.outline_size = 14
	l.pixel_size = 0.0045
	l.position = Vector3(0, 0.62, medida.z * 0.5 + 0.35)
	l.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	base.add_child(l)
