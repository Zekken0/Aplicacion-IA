extends SceneTree
## Monta las montañas sueltas de res://montanas (malla, colisión, bosque y agua) a partir de su relieve.
##   godot --path . --script herramientas/construir_montanas.gd     (sin --headless)

const PASO := 6.25
## nombre: lado, nieve, bosque hasta, cantidad de bosque, color de bosque, de pasto, de roca, agua, árboles
const DISENOS := {
	"montana_cascadas": [1600.0, 236.0, 215.0, 0.52, Color(0.20, 0.34, 0.22), Color(0.48, 0.62, 0.30), Color(0.45, 0.46, 0.47), false, 15000],
	"montana_nevada": [1600.0, 225.0, 200.0, 0.62, Color(0.15, 0.27, 0.22), Color(0.44, 0.56, 0.30), Color(0.38, 0.42, 0.48), false, 15000],
	"fiordo": [2400.0, 262.0, 215.0, 0.50, Color(0.20, 0.33, 0.21), Color(0.50, 0.65, 0.27), Color(0.43, 0.45, 0.48), true, 34000],
	"lago_entre_colinas": [1600.0, 9999.0, 190.0, 0.50, Color(0.22, 0.34, 0.16), Color(0.55, 0.68, 0.24), Color(0.36, 0.38, 0.42), true, 22000],
}
var azar := RandomNumberGenerator.new()
var h := PackedFloat32Array()
var n := 0
var lado := 0.0
var raiz: Node3D


func _init() -> void:
	for d: String in DISENOS:
		_montar(d, DISENOS[d])
	quit()


func altura(p: Vector2) -> float:
	var q := ((p / lado + Vector2.ONE * 0.5) * n - Vector2.ONE * 0.5).clamp(Vector2.ZERO, Vector2.ONE * (n - 1.001))
	var x := int(q.x)
	var k := int(q.y) * n + x
	return lerpf(lerpf(h[k], h[k + 1], q.x - x), lerpf(h[k + n], h[k + n + 1], q.x - x), q.y - int(q.y))


func cuesta(p: Vector2) -> float:
	return Vector2(altura(p + Vector2(4, 0)) - altura(p - Vector2(4, 0)), altura(p + Vector2(0, 4)) - altura(p - Vector2(0, 4))).length() / 8.0


func _hijo(padre: Node, c: Node, nombre: String) -> Node:
	c.name = nombre
	padre.add_child(c, true)
	c.owner = raiz
	return c


func _guardar(r: Resource, ruta: String) -> Resource:
	ResourceSaver.save(r, ruta, ResourceSaver.FLAG_COMPRESS)
	return ResourceLoader.load(ruta, "", ResourceLoader.CACHE_MODE_REPLACE)


func _montar(nombre: String, d: Array) -> void:
	azar.seed = hash(nombre)
	lado = d[0]
	var ruta := "res://montanas/datos/" + nombre
	var m := FileAccess.get_file_as_bytes(ruta + "_alturas.bin")
	n = int(sqrt(m.size() / 2.0))
	h.resize(n * n)
	for i in n * n:
		h[i] = m.decode_half(i * 2)
	raiz = Node3D.new()
	raiz.name = nombre.to_pascal_case()
	var mat := ShaderMaterial.new()
	mat.shader = load("res://montanas/montana.gdshader")
	var t := NoiseTexture2D.new()
	t.seamless = true
	t.generate_mipmaps = true
	t.noise = FastNoiseLite.new()
	t.noise.frequency = 0.012
	t.noise.fractal_octaves = 5
	for v: Array in [["lado", lado], ["nieve_desde", d[1]], ["bosque_hasta", d[2]], ["bosque_cantidad", d[3]], ["color_bosque", d[4]], ["color_pasto", d[5]], ["color_roca", d[6]], ["ruido", t], ["normal", load(ruta + "_normal.png")], ["mascara", load(ruta + "_mascara.png")]]:
		mat.set_shader_parameter(v[0], v[1])
	ResourceSaver.save(mat, "res://montanas/%s_material.tres" % nombre)
	mat = load("res://montanas/%s_material.tres" % nombre)

	var piezas := _hijo(raiz, Node3D.new(), "Relieve")
	var c := 32 # casillas por pieza
	for cz in int(lado / PASO) / c:
		for cx in int(lado / PASO) / c:
			var v := PackedVector3Array()
			var idx := PackedInt32Array()
			var no := PackedVector3Array()
			var tope := -99.0
			for z in c + 1:
				for x in c + 1:
					var p := Vector2(cx * c + x, cz * c + z) * PASO - Vector2.ONE * lado * 0.5
					v.append(Vector3(p.x, altura(p), p.y))
					no.append(Vector3.UP)
					tope = maxf(tope, v[-1].y)
			if tope < -8.0:
				continue
			for z in c:
				for x in c:
					var a := z * (c + 1) + x
					idx.append_array([a, a + 1, a + c + 1, a + 1, a + c + 2, a + c + 1])
			var ar := []
			ar.resize(Mesh.ARRAY_MAX)
			ar[Mesh.ARRAY_VERTEX] = v
			ar[Mesh.ARRAY_NORMAL] = no
			ar[Mesh.ARRAY_INDEX] = idx
			var malla := ArrayMesh.new()
			malla.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ar)
			var mi := MeshInstance3D.new()
			mi.mesh = malla
			mi.material_override = mat
			_hijo(piezas, mi, "Pieza_%d_%d" % [cx, cz])
	var cuerpo := _hijo(raiz, StaticBody3D.new(), "Colision")
	var forma := HeightMapShape3D.new()
	var k := int(lado / PASO) + 1
	var hs := PackedFloat32Array()
	for z in k:
		for x in k:
			hs.append(altura(Vector2(x, z) * PASO - Vector2.ONE * lado * 0.5) / PASO)
	forma.map_width = k
	forma.map_depth = k
	forma.map_data = hs
	var cs := CollisionShape3D.new()
	cs.shape = forma
	cs.scale = Vector3.ONE * PASO
	_hijo(cuerpo, cs, "Forma")
	var lago := nombre == "lago_entre_colinas"
	_bosque(d[8], d[2], lago)
	if lago:
		_orilla()
	if d[7]:
		var agua := MeshInstance3D.new()
		var plano := PlaneMesh.new()
		plano.size = Vector2(760, 640) if lago else Vector2.ONE * (lado - 40.0)
		agua.mesh = plano
		var ma := ShaderMaterial.new()
		ma.shader = load("res://montanas/agua_espejo.gdshader")
		ma.set_shader_parameter("ruido", t)
		if not lago:
			ma.set_shader_parameter("color", Color(0.04, 0.24, 0.38))
			ma.set_shader_parameter("ondas", 0.2)
		ResourceSaver.save(ma, "res://montanas/%s_agua.tres" % nombre)
		agua.material_override = load("res://montanas/%s_agua.tres" % nombre)
		agua.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_hijo(raiz, agua, "Agua")
		if lago:
			agua.position.z = 210.0
	var e := PackedScene.new()
	e.pack(raiz)
	ResourceSaver.save(e, "res://montanas/%s.scn" % nombre, ResourceSaver.FLAG_COMPRESS)
	print(nombre, ": ", piezas.get_child_count(), " piezas")
	raiz.free()


func _bosque(cuantos: int, tope: float, lago: bool) -> void:
	var g := _hijo(raiz, Node3D.new(), "Bosque")
	var manchas := FastNoiseLite.new()
	manchas.seed = 3
	manchas.frequency = 0.012
	var especies := [["pino", 0.4, 0.8, 1.35, Color(0.50, 0.62, 0.55)], ["pino_b", 0.35, 0.8, 1.35, Color(0.58, 0.66, 0.56)], ["abedul_b", 0.12, 0.7, 1.1, Color(0.72, 0.80, 0.55)], ["verde", 0.13, 0.8, 1.2, Color(0.62, 0.72, 0.55)]]
	if lago:
		especies = [["pino", 0.24, 0.9, 1.6, Color(0.56, 0.68, 0.50)], ["pino_b", 0.2, 0.9, 1.6, Color(0.60, 0.70, 0.48)], ["abedul_b", 0.2, 0.8, 1.2, Color(0.78, 0.88, 0.50)], ["verde", 0.36, 0.9, 1.4, Color(0.68, 0.84, 0.46)]]
	for e: Array in especies:
		var malla := "res://montanas/arboles/%s.res" % e[0]
		var arbol: Node = load("res://naturaleza/arboles/%s_juego.tscn" % e[0]).instantiate()
		var orig: ArrayMesh = arbol.get_node("Mallas/Lejos").mesh
		var limpia := ArrayMesh.new()
		limpia.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, orig.surface_get_arrays(0))
		arbol.free()
		var am: Mesh = _guardar(limpia, malla)
		var ma := ShaderMaterial.new()
		ma.shader = load("res://montanas/arboles/bosque.gdshader")
		ma.set_shader_parameter("dibujo", load("res://montanas/arboles/%s_lejos.png" % e[0]))
		ma.set_shader_parameter("tinte", e[4])
		var rm := "res://montanas/arboles/%s%s.tres" % [e[0], "_lago" if lago else ""]
		ResourceSaver.save(ma, rm)
		var trozos := {}
		var puestos := 0
		for i in int(cuantos * e[1]) * 12:
			if puestos >= int(cuantos * e[1]):
				break
			var p := Vector2(azar.randf() - 0.5, azar.randf() - 0.5) * (lado - 60.0)
			var y := altura(p)
			var lim := minf(tope, 95.0) if e[0] in ["abedul_b", "verde"] and not lago else tope
			if y < 1.8 or y > lim + manchas.get_noise_2dv(p) * 60.0 or cuesta(p) > (1.5 if lago else 1.9):
				continue
			if lago and (p.y > 330.0 and absf(p.x) < 260.0 or (y < 6.0 and azar.randf() < 0.35)):
				continue
			if azar.randf() > smoothstep(-0.25, 0.2, manchas.get_noise_2dv(p * 0.8) + (0.1 - y * 0.0012 if lago else y * 0.004)):
				continue
			var z := Vector2i((p / 400.0).floor())
			if not trozos.has(z):
				trozos[z] = []
			trozos[z].append(Transform3D(Basis(Vector3.UP, azar.randf() * TAU).scaled(Vector3.ONE * azar.randf_range(e[2], e[3])), Vector3(p.x, y - 0.4, p.y)))
			puestos += 1
		for z: Vector2i in trozos:
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = am
			mm.instance_count = trozos[z].size()
			var c := Vector3((z.x + 0.5) * 400.0, 0, (z.y + 0.5) * 400.0)
			for i in mm.instance_count:
				var t: Transform3D = trozos[z][i]
				mm.set_instance_transform(i, Transform3D(t.basis, t.origin - c))
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.material_override = load(rm)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_hijo(g, mi, "%s_%d_%d" % [e[0], z.x, z.y])
			mi.position = c


# Junto al agua del lago: árboles completos y piedras, porque ahí se ven de cerca.
func _orilla() -> void:
	var g := _hijo(raiz, Node3D.new(), "Orilla")
	var usados: Array[Vector2] = []
	for i in 20000:
		var p := Vector2(azar.randf_range(-420, 420), azar.randf_range(-80, 520))
		var y := altura(p)
		var piedra := y > -0.7 and y < 0.7 and p.y > 250.0
		if not piedra and (y < 1.5 or y > 9.0 or (p.y > 240.0 and absf(p.x) < 150.0)):
			continue
		if usados.any(func(q: Vector2) -> bool: return p.distance_to(q) < (5.0 if piedra else 8.0)):
			continue
		if usados.size() > 420:
			break
		usados.append(p)
		var s: Node3D
		if piedra:
			s = load("res://construcciones/rocas.tscn").instantiate()
			s.scale = Vector3.ONE * azar.randf_range(1.8, 5.0)
		else:
			s = load("res://naturaleza/arboles/%s_juego.tscn" % ["verde", "verde", "pino", "pino_b", "abedul_b", "roble"][azar.randi() % 6]).instantiate()
			s.scale = Vector3.ONE * azar.randf_range(1.0, 1.5)
		_hijo(g, s, "Piedra" if piedra else "Arbol")
		s.position = Vector3(p.x, y - 0.12, p.y)
		s.rotation.y = azar.randf() * TAU
