extends SceneTree
## Levanta el valle: terreno, prados, bosque, aldea y castillo. Guarda mundo/mundo.tscn y mundo/datos.
## OJO: sustituye mundo.tscn. Si ya lo has retocado a mano en el editor, guarda antes una copia.
##   godot --path . --script herramientas/construir_mundo.gd
## Sin --headless: en ese modo Godot no guarda los MultiMesh de la hierba.

const LADO := 400
const LAGO := Vector2(15, 50)
const ISLA := Vector2(30, 54)
const CASTILLO := Vector2(72, -98)
const TORRE := Vector2(-122, 88)
const PLAZA := Vector2(-20, -30)
const PUENTE := Vector2(-57, 9.5)
const PRUEBAS := Rect2(98, 66, 56, 28)
const HUERTA := Rect2(88, -14, 44, 44)
const RIO: Array[Vector2] = [Vector2(-172, -14), Vector2(-150, 4), Vector2(-115, -3), Vector2(-85, 9), Vector2(-57, 9.5), Vector2(-36, 16), Vector2(-14, 34)]
# parcelas de las casas: escena, centro, giro, ancho y fondo
const CASAS := [
	["casa_medieval", Vector2(-20, -63), 0.0, Vector2(34, 23)],
	["casa_cuento", Vector2(-62, -32), 90.0, Vector2(26, 29)],
	["casa_roja", Vector2(22, -31), -90.0, Vector2(26, 28)],
	["casa_blanca", Vector2(-66, 44), 90.0, Vector2(18, 20)],
]
const CAMINOS := [
	[2.6, [Vector2(-20, -52), Vector2(-20, -30)]],
	[2.0, [Vector2(-49, -32), Vector2(-20, -30), Vector2(9, -31)]],
	[2.3, [Vector2(-16, -30), Vector2(-8, -12), Vector2(6, -2), Vector2(15, 7), Vector2(15, 13)]],
	[2.0, [Vector2(-24, -28), Vector2(-42, -13), Vector2(-54, -4), Vector2(-57, 2)]],
	[2.0, [Vector2(-57, 17), Vector2(-54, 28), Vector2(-52, 44), Vector2(-56, 44)]],
	[2.6, [Vector2(-14, -34), Vector2(0, -50), Vector2(22, -58), Vector2(48, -50), Vector2(68, -48), Vector2(72, -62)]],
	[1.8, [Vector2(6, -2), Vector2(40, -4), Vector2(70, 4), Vector2(92, 8), Vector2(110, 8)]],
	[1.8, [Vector2(82, 6), Vector2(84, 40), Vector2(94, 66), Vector2(102, 80)]],
	[1.5, [Vector2(94, 66), Vector2(82, 88), Vector2(62, 96), Vector2(48, 97)]],
	[1.5, [Vector2(-52, 44), Vector2(-48, 72), Vector2(-66, 88), Vector2(-95, 92), Vector2(-116, 90)]],
]

var ruido := FastNoiseLite.new()
var fino := FastNoiseLite.new()
var azar := RandomNumberGenerator.new()
var raiz: Node3D
var ocupado: Array[Vector3] = [] # x, z, radio


func _init() -> void:
	ruido.seed = 7
	ruido.frequency = 0.011
	ruido.fractal_octaves = 3
	fino.seed = 21
	fino.frequency = 0.045
	azar.seed = 2026
	raiz = Node3D.new()
	raiz.name = "Mundo"
	_terreno()
	_construcciones()
	_objetos()
	_agua()
	_arboles()
	_plantas()
	var e := PackedScene.new()
	e.pack(raiz)
	ResourceSaver.save(e, "res://mundo/mundo.tscn")
	print("Mundo guardado")
	raiz.free()
	quit()


# ------------------------------------------------------------------ relieve
func _tramo(p: Vector2, l: Array) -> float:
	var d := INF
	for i in l.size() - 1:
		d = minf(d, p.distance_to(Geometry2D.get_closest_point_to_segment(p, l[i], l[i + 1])))
	return d


func _dentro(p: Vector2, centro: Vector2, medida: Vector2) -> float: # distancia fuera del rectángulo
	var q := (p - centro).abs() - medida * 0.5
	return q.max(Vector2.ZERO).length()


func altura(p: Vector2) -> float:
	var r := p.length() + ruido.get_noise_2dv(p * 0.8) * 26.0
	var h := 2.0 + ruido.get_noise_2dv(p) * 1.9 + fino.get_noise_2dv(p) * 0.35
	h = maxf(h, 1.05)
	h += smoothstep(122.0, 205.0, r) * (30.0 + ruido.get_noise_2dv(p * 1.7 + Vector2(90, 0)) * 26.0)
	h += smoothstep(200.0, 480.0, r) * (38.0 + (1.0 - absf(ruido.get_noise_2dv(p * 0.42)) * 2.4) * 62.0)
	h = lerpf(h, 12.0, 1.0 - smoothstep(43.0, 76.0, p.distance_to(CASTILLO) + fino.get_noise_2dv(p) * 5.0))
	h = lerpf(h, 17.0, 1.0 - smoothstep(7.0, 40.0, p.distance_to(TORRE) + fino.get_noise_2dv(p) * 5.0))
	var q := ((p - LAGO) / Vector2(55, 36)).length() + fino.get_noise_2dv(p * 0.8) * 0.09
	h = lerpf(h, -5.5, smoothstep(1.24, 0.5, q))
	h = lerpf(h, 1.5, 1.0 - smoothstep(4.0, 13.0, p.distance_to(ISLA)))
	h = lerpf(h, -1.8, 1.0 - smoothstep(2.0, 9.0, _tramo(p, RIO) + fino.get_noise_2dv(p) * 1.2))
	for c in CASAS:
		h = lerpf(h, 1.5, 1.0 - smoothstep(0.5, 7.0, _dentro(p, c[1], c[3])))
	h = lerpf(h, 1.5, 1.0 - smoothstep(12.0, 18.0, p.distance_to(PLAZA)))
	h = lerpf(h, 2.2, 1.0 - smoothstep(0.0, 14.0, _dentro(p, PRUEBAS.get_center(), PRUEBAS.size)))
	h = lerpf(h, 1.8, 1.0 - smoothstep(0.0, 10.0, _dentro(p, HUERTA.get_center(), HUERTA.size)))
	for s: float in [-1.0, 1.0]:
		h = lerpf(h, 1.03, 1.0 - smoothstep(2.4, 5.5, p.distance_to(PUENTE + Vector2(0, 8.8 * s))))
	return h


func normal(p: Vector2) -> Vector3:
	return Vector3(altura(p - Vector2(0.5, 0)) - altura(p + Vector2(0.5, 0)), 1.0, altura(p - Vector2(0, 0.5)) - altura(p + Vector2(0, 0.5))).normalized()


func camino(p: Vector2) -> float: # 1 en el centro del camino, 0 fuera
	var v := 0.0
	for c in CAMINOS:
		v = maxf(v, 1.0 - smoothstep(c[0] * 0.55, c[0] * 1.15, _tramo(p, c[1])))
	return v


func parcela(p: Vector2, margen := 0.0) -> bool:
	for c in CASAS:
		if _dentro(p, c[1], c[3]) <= margen:
			return true
	return false


func _hijo(padre: Node, n: Node, nombre: String) -> Node:
	n.name = nombre
	padre.add_child(n, true)
	n.owner = raiz
	return n


func _terreno() -> void:
	# alturas en una rejilla de 1 m
	var n := LADO + 1
	var hs := PackedFloat32Array()
	hs.resize(n * n)
	for z in n:
		for x in n:
			hs[z * n + x] = altura(Vector2(x, z) - Vector2.ONE * LADO * 0.5)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://mundo/terreno.gdshader")
	mat.set_shader_parameter("medida", float(LADO))
	var t := NoiseTexture2D.new()
	t.seamless = true
	t.width = 512
	t.height = 512
	t.generate_mipmaps = true
	t.noise = FastNoiseLite.new()
	t.noise.frequency = 0.012
	t.noise.fractal_octaves = 5
	mat.set_shader_parameter("ruido", t)
	var img := Image.create_empty(1024, 1024, false, Image.FORMAT_RGB8)
	for y in 1024:
		for x in 1024:
			var p := (Vector2(x, y) + Vector2.ONE * 0.5) / 1024.0 * LADO - Vector2.ONE * LADO * 0.5
			if absf(p.x) > 140.0 or absf(p.y) > 112.0:
				continue
			var plaza := 1.0 - smoothstep(11.0, 12.5, p.distance_to(PLAZA))
			var pr := 1.0 - smoothstep(0.0, 1.5, _dentro(p, PRUEBAS.get_center(), PRUEBAS.size - Vector2(6, 6)))
			var hu := 1.0 if HUERTA.has_point(p) and _surco(p) >= 0 else 0.0
			img.set_pixel(x, y, Color(maxf(camino(p), 0.0), hu, maxf(plaza, pr)))
	var masc := ImageTexture.create_from_image(img)
	ResourceSaver.save(masc, "res://mundo/datos/mascara.res", ResourceSaver.FLAG_COMPRESS)
	mat.set_shader_parameter("mascara", load("res://mundo/datos/mascara.res"))
	ResourceSaver.save(mat, "res://mundo/datos/terreno.tres")
	mat = load("res://mundo/datos/terreno.tres")

	var nodo := Node3D.new()
	nodo.name = "Terreno"
	var trozo := 50
	for cz in LADO / trozo:
		for cx in LADO / trozo:
			var m := _malla(Vector2(cx, cz) * trozo - Vector2.ONE * LADO * 0.5, trozo, 1.0, mat, hs)
			var mi := MeshInstance3D.new()
			mi.mesh = m
			mi.name = "Trozo_%d_%d" % [cx, cz]
			nodo.add_child(mi)
			mi.owner = nodo
	# montañas lejanas, solo para ver
	for cz in range(-2, 3):
		for cx in range(-2, 3):
			if cx == 0 and cz == 0:
				continue
			var mi := MeshInstance3D.new()
			mi.mesh = _malla((Vector2(cx, cz) - Vector2.ONE * 0.5) * LADO, 25, LADO / 25.0, mat, PackedFloat32Array())
			mi.name = "Lejos_%d_%d" % [cx + 2, cz + 2]
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.position.y = -0.4
			nodo.add_child(mi)
			mi.owner = nodo
	var cuerpo := StaticBody3D.new()
	cuerpo.name = "Suelo"
	nodo.add_child(cuerpo)
	cuerpo.owner = nodo
	var f := CollisionShape3D.new()
	f.name = "Forma"
	var mapa := HeightMapShape3D.new()
	mapa.map_width = n
	mapa.map_depth = n
	mapa.map_data = hs
	f.shape = mapa
	cuerpo.add_child(f)
	f.owner = nodo
	_guardar_aparte(nodo, "terreno")


func _malla(origen: Vector2, celdas: int, paso: float, mat: Material, hs: PackedFloat32Array) -> ArrayMesh:
	var v := PackedVector3Array()
	var no := PackedVector3Array()
	var idx := PackedInt32Array()
	for z in celdas + 1:
		for x in celdas + 1:
			var p := origen + Vector2(x, z) * paso
			var h := hs[int(p.y + LADO * 0.5) * (LADO + 1) + int(p.x + LADO * 0.5)] if hs.size() else altura(p)
			v.append(Vector3(p.x, h, p.y))
			no.append(normal(p))
	for z in celdas:
		for x in celdas:
			var a := z * (celdas + 1) + x
			var b := a + celdas + 1
			idx.append_array([a, a + 1, b, a + 1, b + 1, b])
	var d := []
	d.resize(Mesh.ARRAY_MAX)
	d[Mesh.ARRAY_VERTEX] = v
	d[Mesh.ARRAY_NORMAL] = no
	d[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, d)
	m.surface_set_material(0, mat)
	return m


func _guardar_aparte(nodo: Node, n: String) -> void:
	var e := PackedScene.new()
	e.pack(nodo)
	var ruta := "res://mundo/datos/%s.scn" % n
	ResourceSaver.save(e, ruta, ResourceSaver.FLAG_COMPRESS)
	nodo.free()
	_hijo(raiz, load(ruta).instantiate(), n.capitalize())


# ------------------------------------------------------------------ construcciones y objetos
func _poner(padre: Node, n: String, p: Vector2, giro := 0.0, escala := 1.0, sube := 0.0, arbol := false) -> Node3D:
	var e: Node3D = load("res://%s/%s.tscn" % ["naturaleza/arboles" if arbol else "construcciones", n]).instantiate()
	_hijo(padre, e, n.to_pascal_case())
	e.position = Vector3(p.x, altura(p) + sube, p.y)
	e.rotation_degrees.y = giro
	e.scale = Vector3.ONE * escala
	return e


func _construcciones() -> void:
	var g := _hijo(raiz, Node3D.new(), "Construcciones")
	for c in CASAS:
		_poner(g, c[0], c[1], c[2], 1.0, 0.03)
	_poner(g, "castillo", CASTILLO, 0.0, 1.0, -0.05)
	_poner(g, "torre", TORRE, 20.0, 1.3, -0.2)
	var pu := _poner(g, "cpuente", PUENTE, 90.0)
	pu.position.y = -2.2
	# embarcadero: tarimas de Furniture & Home Studio sobre pilotes
	var m := _hijo(g, Node3D.new(), "Embarcadero")
	var madera := StandardMaterial3D.new()
	madera.albedo_color = Color(0.36, 0.24, 0.15)
	var pilote := CylinderMesh.new()
	pilote.top_radius = 0.13
	pilote.bottom_radius = 0.15
	pilote.height = 6.0
	pilote.radial_segments = 8
	pilote.rings = 0
	pilote.material = madera
	for q in [[15, 14, 0], [15, 20, 0], [15, 26, 0], [15, 30.5, 90], [15, 33.5, 90]]:
		var ta := _poner(m, "tarima", Vector2(q[0], q[1]), q[2])
		ta.position.y = 0.95
	for q in [Vector2(13.6, 17), Vector2(16.4, 17), Vector2(13.6, 23), Vector2(16.4, 23), Vector2(12.1, 29.1), Vector2(17.9, 29.1), Vector2(12.1, 34.9), Vector2(17.9, 34.9)]:
		var mi := MeshInstance3D.new()
		mi.mesh = pilote
		_hijo(m, mi, "Pilote")
		mi.position = Vector3(q.x, -1.4, q.y)
	var pe := _poner(m, "pergola", Vector2(15, 32))
	pe.position.y = 1.11
	for x: float in [13.0, 17.0]:
		var b := _poner(m, "bancojardin", Vector2(x, 32), 90.0 if x < 15.0 else -90.0)
		b.position.y = 1.11


func _farola(g: Node, p: Vector2, sube := -999.0) -> void:
	var f := _poner(g, "farola", p)
	if sube > -900.0:
		f.position.y = sube
	_luz(f, Vector3(0, 2.3, 0), 9.0, 1.4)


func _luz(padre: Node, p: Vector3, alcance: float, fuerza: float, color := Color(1.0, 0.72, 0.4)) -> void:
	var l := OmniLight3D.new()
	l.light_color = color
	l.omni_range = alcance
	l.light_energy = fuerza
	l.distance_fade_enabled = true
	l.distance_fade_begin = 70.0
	l.distance_fade_length = 20.0
	l.visible = false
	_hijo(padre, l, "LuzNoche")
	l.position = p
	l.add_to_group("luces_noche", true)


func _objetos() -> void:
	var g := _hijo(raiz, Node3D.new(), "Objetos")
	_poner(g, "fuente", PLAZA, 0.0, 1.7)
	ocupado.append(Vector3(PLAZA.x, PLAZA.y, 13.0))
	_poner(g, "pozo", PLAZA + Vector2(8.2, -6.5), 30.0)
	_poner(g, "puesto", PLAZA + Vector2(-8.6, -5.0), 55.0)
	_poner(g, "puesto", PLAZA + Vector2(-9.0, 5.0), 115.0)
	_poner(g, "carro", PLAZA + Vector2(7.5, 7.0), 215.0)
	for q in [[9.0, 5.2, 0], [9.5, 6.0, 40], [-6.2, -8.2, 0], [-6.9, -7.4, 70], [-10.4, 2.2, 0]]:
		_poner(g, "barril", PLAZA + Vector2(q[0], q[1]), q[2])
	for q in [[6.0, 8.6, 20], [5.0, 9.2, 95]]:
		_poner(g, "paja", PLAZA + Vector2(q[0], q[1]), q[2])
	for a in 4:
		var v := Vector2.from_angle(PI / 4 + a * PI / 2)
		_poner(g, "bancojardin", PLAZA + v * 4.4, rad_to_deg(PI / 2 - v.angle()) + 180.0)
		_poner(g, "macetero", PLAZA + Vector2.from_angle(PI / 4 + a * PI / 2 + 0.33) * 4.4, 0.0, 1.3)
		_farola(g, PLAZA + Vector2.from_angle(a * PI / 2 + 0.42) * 10.8)
	_poner(g, "letrero", PLAZA + Vector2(6.5, 11.0), 160.0)
	# farolas del paseo de los cerezos
	for q in [Vector2(-13.6, -17), Vector2(-3.5, -11.5), Vector2(3.0, -0.2), Vector2(18.0, 9.5), Vector2(-50, -4.5), Vector2(-54.4, 19.5), Vector2(-49.4, 38), Vector2(3.4, -47.6), Vector2(30, -59), Vector2(58, -45.5)]:
		_farola(g, q)
	_farola(g, Vector2(12.3, 34.7), 1.1)
	_farola(g, Vector2(17.7, 34.7), 1.1)
	for x: float in [-4.0, 4.0]:
		_poner(g, "estandarte", Vector2(CASTILLO.x + x, -58), 0.0, 2.2)
	# campamento junto al lago
	var f := _poner(g, "hoguera", Vector2(46, 97))
	_luz(f, Vector3(0, 0.8, 0), 12.0, 4.0, Color(1.0, 0.5, 0.18))
	for q in [[43.4, 97.6, 80], [47.4, 99.6, 155]]:
		_poner(g, "troncocaido", Vector2(q[0], q[1]), q[2])
	_poner(g, "tocon", Vector2(48.6, 96.0))
	_poner(g, "lenera", Vector2(50.5, 100.5), -40.0)
	_poner(g, "cofre", Vector2(43.0, 100.4), 130.0)
	ocupado.append(Vector3(46, 97, 8.0))
	# merienda y juegos
	_poner(g, "mesapicnic", Vector2(-31, 8), 20.0)
	_poner(g, "columpio", Vector2(-34, 1), 60.0)
	_poner(g, "bici", Vector2(10.8, 8.0), 60.0)
	ocupado.append_array([Vector3(-31, 8, 3.5), Vector3(-34, 1, 3.5), Vector3(TORRE.x, TORRE.y, 6.0), Vector3(ISLA.x, ISLA.y, 9.0)])
	_poner(g, "bancojardin", Vector2(-118, 82), 150.0)
	# cerca de la huerta
	var z := HUERTA.position.y + 1.5
	while z < HUERTA.end.y:
		_poner(g, "valla", Vector2(HUERTA.end.x + 1.0, z), 90.0)
		z += 3.0
	var x := HUERTA.position.x + 1.5
	while x < HUERTA.end.x + 1.0:
		_poner(g, "valla", Vector2(x, HUERTA.position.y - 1.0))
		_poner(g, "valla" if azar.randf() > 0.25 else "cercarota", Vector2(x, HUERTA.end.y + 1.0))
		x += 3.0
	# rocas en la orilla, el río y las laderas; setas y tocones en el bosque
	for i in 900:
		var p := Vector2(azar.randf_range(-165, 165), azar.randf_range(-150, 150))
		var h := altura(p)
		if not _libre(p, 1.5):
			continue
		if h > -1.4 and h < 0.5 and azar.randf() < 0.55:
			_poner(g, "rocas", p, azar.randf() * 360.0, azar.randf_range(0.7, 2.2), -0.12)
		elif h > 7.0 and normal(p).y < 0.86 and azar.randf() < 0.28:
			_poner(g, "rocas", p, azar.randf() * 360.0, azar.randf_range(2.0, 5.5), -0.5)
		elif p.length() > 95.0 and h > 1.0 and azar.randf() < 0.07:
			_poner(g, ["setas", "tocon", "troncocaido"][azar.randi() % 3], p, azar.randf() * 360.0)


func _libre(p: Vector2, r: float) -> bool:
	if parcela(p, r + 0.5) or p.distance_to(CASTILLO) < 41.0 or HUERTA.grow(r + 2.0).has_point(p) or PRUEBAS.grow(r + 1.0).has_point(p):
		return false
	if p.distance_to(PUENTE) < 10.0 or (absf(p.x - 15) < 4.0 + r and p.y > 5 and p.y < 40):
		return false
	for o in ocupado:
		if p.distance_to(Vector2(o.x, o.y)) < o.z + r:
			return false
	for c in CAMINOS:
		if _tramo(p, c[1]) < c[0] + r:
			return false
	return true


func _agua() -> void:
	var a: Node3D = load("res://entorno/agua.tscn").instantiate()
	_hijo(raiz, a, "Agua")
	a.tamano = Vector2(270, 130)
	a.profundidad = 9.0
	a.detalle = 0.54
	a.position = Vector3(-50, 0, 36)


# ------------------------------------------------------------------ bosque
func _plantar(g: Node, especies: Array, p: Vector2, emin := 0.85, emax := 1.25, r := 2.2) -> bool:
	if altura(p) < 0.9 or not _libre(p, r * 0.6) or normal(p).y < 0.7:
		return false
	_poner(g, especies[azar.randi() % especies.size()], p, azar.randf() * 360.0, azar.randf_range(emin, emax), -0.05, true)
	ocupado.append(Vector3(p.x, p.y, r))
	return true


func _arboles() -> void:
	var b := _hijo(raiz, Node3D.new(), "Arboles")
	var g := _hijo(b, Node3D.new(), "Cerezos")
	# el gran cerezo de la isla
	_poner(g, "cerezo", ISLA, 200.0, 2.1, -0.1, true)
	# paseo de los cerezos: a los dos lados del camino al embarcadero
	for l in [CAMINOS[2][1], CAMINOS[3][1], CAMINOS[4][1]]:
		for i in l.size() - 1:
			var a: Vector2 = l[i]
			var d: Vector2 = (l[i + 1] - a)
			var pasos := int(d.length() / 6.5)
			for k in pasos:
				for s: float in [-1.0, 1.0]:
					var p := a + d * (k + 0.5) / pasos + d.normalized().orthogonal() * s * 5.0
					_plantar(g, ["cerezo", "cerezo_b"], p, 0.85, 1.1, 1.9)
	for i in 60:
		_plantar(g, ["cerezo", "cerezo_b"], Vector2(azar.randf_range(-40, 50), azar.randf_range(-20, 14)), 0.8, 1.2, 4.5)
	g = _hijo(b, Node3D.new(), "Sauces")
	for i in 400:
		var a := azar.randf() * TAU
		var p := LAGO + Vector2(cos(a) * 55, sin(a) * 36) * azar.randf_range(1.12, 1.3)
		if g.get_child_count() < 9:
			_plantar(g, ["sauce"], p, 1.0, 1.3, 9.0)
	g = _hijo(b, Node3D.new(), "Otono")
	for i in 190:
		_plantar(g, ["arce", "arce", "arce", "abedul"], Vector2(80, 112) + Vector2.from_angle(azar.randf() * TAU) * sqrt(azar.randf()) * Vector2(75, 32), 0.9, 1.5, 4.2)
	g = _hijo(b, Node3D.new(), "Abedules")
	for i in 130:
		_plantar(g, ["abedul", "abedul", "verde"], Vector2(-108, -50) + Vector2.from_angle(azar.randf() * TAU) * sqrt(azar.randf()) * Vector2(34, 36), 0.9, 1.4, 4.0)
	g = _hijo(b, Node3D.new(), "Bosque")
	for i in 3400:
		var p := Vector2(azar.randf_range(-198, 198), azar.randf_range(-198, 198))
		var r := p.length()
		var pino := altura(p) > 9.0 or ruido.get_noise_2dv(p * 1.5) > 0.12
		if r > 122.0 or (r > 80.0 and azar.randf() < 0.10) or azar.randf() < 0.012:
			_plantar(g, ["pino", "pino_b"] if pino else ["roble", "roble_b", "verde"], p, 1.0, 1.9 if pino else 1.5, 4.4 if r > 122.0 else 7.0)
	for c in b.get_children():
		print(c.name, ": ", c.get_child_count())


# ------------------------------------------------------------------ prados y flores
var prados := {} # especie -> Array[Transform3D]


func _mata(n: String, p: Vector2, emin := 0.9, emax := 1.2, inclina := false) -> void:
	var up := normal(p) if inclina else Vector3.UP
	var b := Basis(Quaternion(Vector3.UP, up)) * Basis(Vector3.UP, azar.randf() * TAU)
	if not prados.has(n):
		prados[n] = []
	prados[n].append(Transform3D(b.scaled_local(Vector3.ONE * azar.randf_range(emin, emax)), Vector3(p.x, altura(p) - 0.02, p.y)))


func _surco(p: Vector2) -> int: # número de franja de la huerta, o -1 en los pasillos
	var x := p.x - HUERTA.position.x
	var i := int(x / 4.4)
	return i if fposmod(x, 4.4) > 0.55 and absf(p.y - 8.0) > 1.6 else -1


func _plantas() -> void:
	var libre := func(p: Vector2, m: float) -> bool:
		return not (parcela(p, 0.6 + m) or p.distance_to(CASTILLO) < 34.0 or HUERTA.grow(0.4).has_point(p) or PRUEBAS.grow(-2.0).has_point(p) or p.distance_to(PLAZA) < 12.0 + m or camino(p) > 0.15)
	# hierba en baldosas de 2 m
	for cz in LADO / 2:
		for cx in LADO / 2:
			var p := Vector2(cx, cz) * 2.0 - Vector2.ONE * (LADO * 0.5 - 1.0) + Vector2(azar.randf_range(-0.25, 0.25), azar.randf_range(-0.25, 0.25))
			if p.length() > 185.0 or altura(p) < 0.95 or normal(p).y < 0.8 or not libre.call(p, 0.9):
				continue
			var z := ruido.get_noise_2dv(p * 2.2 + Vector2(500, 0))
			_mata("hierba_alta" if z > 0.24 else "pradera" if z < -0.2 else "cesped", p, 0.95, 1.2, true)
	# flores en corros
	var flores := ["margaritas", "campanillas", "lupinos", "margaritas", "tulipanes", "lavanda", "rosas"]
	for i in 420:
		var c := Vector2(azar.randf_range(-135, 135), azar.randf_range(-125, 125))
		var f: String = flores[azar.randi() % flores.size()]
		for k in azar.randi_range(8, 22):
			var p := c + Vector2.from_angle(azar.randf() * TAU) * sqrt(azar.randf()) * 3.2
			if altura(p) > 0.8 and libre.call(p, 0.2) and normal(p).y > 0.85:
				_mata(f, p, 0.9, 1.4)
	# orillas de los caminos
	for c in CAMINOS:
		for i in c[1].size() - 1:
			var a: Vector2 = c[1][i]
			var d: Vector2 = c[1][i + 1] - a
			for k in int(d.length() / 0.9):
				var p: Vector2 = a + d * azar.randf() + d.normalized().orthogonal() * (c[0] * 1.2 + azar.randf() * 0.9) * (1.0 if azar.randf() > 0.5 else -1.0)
				if altura(p) > 0.8 and libre.call(p, 0.0) and azar.randf() < 0.7 and p.distance_to(PUENTE) > 8.0:
					_mata(["margaritas", "campanillas", "tulipanes"][int(absf(ruido.get_noise_2dv(p * 4.0)) * 9.0) % 3], p, 0.9, 1.3)
	# isla
	for k in 260:
		var p := ISLA + Vector2.from_angle(azar.randf() * TAU) * sqrt(azar.randf()) * 7.0
		if p.distance_to(ISLA) > 1.2 and altura(p) > 0.85:
			_mata("campanillas" if azar.randf() < 0.6 else "margaritas", p, 0.9, 1.3)
	# huerta de flores a franjas
	var cultivo := ["lavanda", "tulipanes", "girasoles", "lavanda", "margaritas", "tulipanes", "lavanda", "girasoles", "rosas", "lavanda"]
	var z := HUERTA.position.y + 0.4
	while z < HUERTA.end.y:
		var x := HUERTA.position.x + 0.3
		while x < HUERTA.end.x:
			var p := Vector2(x, z) + Vector2(azar.randf_range(-0.1, 0.1), azar.randf_range(-0.12, 0.12))
			var s := _surco(p)
			if s >= 0 and s < 10:
				_mata(cultivo[s], p, 1.25, 1.6)
			x += 0.7
		z += 0.7
	# arbustos: jardines, bosque y ribera
	for c in CASAS:
		for i in 26:
			var a := azar.randf() * TAU
			var v := Vector2(cos(a), sin(a))
			var p: Vector2 = c[1] + v * (c[3] * 0.5 / maxf(absf(v.x) / 1.0, absf(v.y) / 1.0)) + v * azar.randf_range(1.2, 2.4)
			if camino(p) < 0.05 and p.distance_to(PLAZA) > 13.0 and altura(p) > 0.8 and not parcela(p, 0.7):
				_mata("hortensia" if azar.randf() < 0.6 else "arbusto_nube", p, 0.8, 1.2)
	for i in 1500:
		var p := Vector2(azar.randf_range(-170, 170), azar.randf_range(-170, 170))
		if altura(p) > 0.9 and _libre(p, 0.3) and (p.length() > 95.0 or azar.randf() < 0.18):
			_mata("arbusto" if azar.randf() < 0.6 else "arbusto_nube", p, 0.8, 1.7)

	var nodo := Node3D.new()
	nodo.name = "Vegetacion"
	for n: String in prados:
		var prado := n in ["cesped", "pradera", "hierba_alta"]
		var arbusto := n in ["arbusto", "arbusto_nube", "hortensia"]
		print(n, ": ", prados[n].size())
		var celda := 14.0 if prado else 20.0 if arbusto else 10.0
		var grupo := Node3D.new()
		grupo.name = n.to_pascal_case()
		nodo.add_child(grupo)
		grupo.owner = nodo
		var trozos := {}
		for t: Transform3D in prados[n]:
			var k := Vector2i((Vector2(t.origin.x, t.origin.z) / celda).floor())
			if not trozos.has(k):
				trozos[k] = []
			trozos[k].append(t)
		var cerca := 19.0 if prado else 26.0 if arbusto else 8.0 if n == "lavanda" else 15.0
		var lejos := 85.0 if prado else 170.0 if arbusto else 95.0
		for k: Vector2i in trozos:
			var c := Vector3((k.x + 0.5) * celda, trozos[k][0].origin.y, (k.y + 0.5) * celda)
			for nivel in (3 if arbusto else 2): # los arbustos llevan además la malla completa, para verlos de cerca
				var mm := MultiMesh.new()
				mm.transform_format = MultiMesh.TRANSFORM_3D
				mm.mesh = load("res://naturaleza/mallas/%s%s.res" % [n, ["_lod1", "_lod2", ""][nivel]])
				mm.instance_count = trozos[k].size()
				for i in mm.instance_count:
					var t: Transform3D = trozos[k][i]
					mm.set_instance_transform(i, Transform3D(t.basis, t.origin - c))
				var mi := MultiMeshInstance3D.new()
				mi.multimesh = mm
				mi.name = "T_%d_%d_L%d" % [k.x + 50, k.y + 50, [1, 2, 0][nivel]]
				mi.position = c
				mi.material_override = load("res://naturaleza/%s.tres" % n)
				mi.lod_bias = 128.0
				mi.visibility_range_begin = [14.0 if arbusto else 0.0, cerca, 0.0][nivel]
				mi.visibility_range_end = [cerca, lejos, 14.0][nivel]
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if nivel != 1 and arbusto else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				grupo.add_child(mi)
				mi.owner = nodo
	_guardar_aparte(nodo, "vegetacion")
