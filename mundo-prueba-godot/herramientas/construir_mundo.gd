extends SceneTree
## Levanta el valle: terreno, prados, bosque, aldea y castillo. Guarda mundo/mundo.tscn y mundo/datos.
## OJO: sustituye mundo.tscn. Si ya lo has retocado a mano en el editor, guarda antes una copia.
##   godot --path . --script herramientas/construir_mundo.gd
## Sin --headless: en ese modo Godot no guarda los MultiMesh de la hierba.

const LADO := 400
const FIORDO := 3200.0 # lado del relieve de montañas
const TALLA := 1024
const LAGO := Vector2(15, 50)
const ISLA := Vector2(30, 54)
const CASTILLO := Vector2(72, -98)
const TORRE := Vector2(-122, 88)
const PLAZA := Vector2(-20, -30)
const PUENTE := Vector2(-57, 9.5)
const PENON := Vector2(72, -101) # peñón sobre el que se levanta el castillo
const PRUEBAS := Rect2(98, 66, 56, 28)
const HUERTA := Rect2(88, -14, 44, 44)
const RIO: Array[Vector2] = [Vector2(-215, -18), Vector2(-172, -14), Vector2(-150, 4), Vector2(-115, -3), Vector2(-85, 9), Vector2(-57, 9.5), Vector2(-36, 16), Vector2(-14, 34)]
# parcelas de las casas: escena, centro, giro, ancho y fondo
const CASAS := [
	["casa_medieval", Vector2(-20, -63), 0.0, Vector2(34, 23)],
	["casa_cuento", Vector2(-62, -32), 90.0, Vector2(26, 29)],
	["casa_roja", Vector2(22, -31), -90.0, Vector2(26, 28)],
	["casa_blanca", Vector2(-66, 44), 90.0, Vector2(18, 20)],
]
## Pequeños bosques de una clase de árbol: centro, radios, especies, separación, escala, hierba, color del suelo y flores.
## Para mover o cambiar un bioma, edita su línea y vuelve a ejecutar este archivo.
const BIOMAS := {
	"Cerezos": [Vector2(-22, 2), Vector2(24, 15), ["cerezo", "cerezo_b", "cerezo_anime"], 5.0, [0.85, 1.2], "cesped", Color(0.62, 0.36, 0.40, 0.30), ["margaritas"]],
	"Abedules": [Vector2(-122, -58), Vector2(33, 36), ["abedul", "abedul", "abedul_b"], 4.2, [0.9, 1.35], "pradera", Color(0.36, 0.46, 0.12, 0.4), ["campanillas", "margaritas"]],
	"Pinar": [Vector2(-72, -128), Vector2(46, 34), ["pino", "pino_b", "pino_b", "pino_alto"], 4.6, [1.0, 1.6], "", Color(0.21, 0.17, 0.085, 0.85), []],
	"Arces": [Vector2(16, -128), Vector2(28, 32), ["arce", "arce_rojo", "arce_rojo"], 4.8, [0.9, 1.3], "cesped_otono", Color(0.42, 0.17, 0.06, 0.8), []],
	"Robledal": [Vector2(140, -62), Vector2(27, 42), ["roble", "roble_b", "roble", "roble_viejo"], 7.5, [0.9, 1.25], "hierba_alta", Color(0.20, 0.29, 0.07, 0.6), ["lupinos"]],
	"Hayas de otoño": [Vector2(84, 128), Vector2(34, 22), ["haya_otono", "otono_anime", "otono_anime"], 6.4, [0.8, 1.15], "cesped_otono", Color(0.50, 0.24, 0.06, 0.8), []],
	"Palmeral": [Vector2(166, 24), Vector2(22, 40), ["cocotero", "cocotero", "palmira", "platanera", "frangipani", "agave"], 4.6, [0.9, 1.3], "", Color(0.80, 0.68, 0.45, 0.95), []],
	"Sabana": [Vector2(142, 122), Vector2(30, 24), ["acacia", "acacia_b"], 9.5, [0.95, 1.35], "hierba_seca", Color(0.56, 0.43, 0.16, 0.9), []],
	"Bosque encantado": [Vector2(-146, 58), Vector2(25, 34), ["musgo", "til", "retorcido", "arbol_seco"], 8.0, [0.75, 1.1], "hierba_magica", Color(0.07, 0.17, 0.09, 0.85), ["campanillas"]],
	"Almendros": [Vector2(-98, 44), Vector2(17, 24), ["almendro", "cerezo_blanco"], 6.6, [0.75, 0.95], "pradera", Color(0.42, 0.50, 0.20, 0.4), ["margaritas"]],
	"Pohutukawas": [Vector2(-6, 124), Vector2(30, 20), ["pohutukawa"], 9.0, [0.7, 0.95], "hierba_alta", Color(0.30, 0.27, 0.10, 0.5), ["rosas"]],
	"Pinos altos": [Vector2(-86, 142), Vector2(44, 28), ["pino_alto", "pino", "pino_alto"], 5.0, [1.0, 1.5], "", Color(0.21, 0.17, 0.085, 0.85), []],
	"Frondosos": [Vector2(104, -142), Vector2(40, 24), ["frondoso", "verde"], 5.4, [0.95, 1.4], "hierba_alta", Color(0.22, 0.36, 0.08, 0.5), ["lupinos"]],
}
const CAMINOS := [
	[1.1, [Vector2(-20, -52), Vector2(-20, -58)]], # senderos de cada jardín, de la puerta de la cerca a la casa
	[1.1, [Vector2(-49, -32), Vector2(-57, -32)]],
	[1.1, [Vector2(9, -31), Vector2(15, -31)]],
	[1.1, [Vector2(-57, 44.4), Vector2(-61, 44.4)]],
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
var relieve := PackedFloat32Array() # alturas del fiordo, 1024 × 1024 sobre 3200 m
var granjas: Array[Vector3] = [] # x, z, giro


func _init() -> void:
	ruido.seed = 7
	ruido.frequency = 0.011
	ruido.fractal_octaves = 3
	fino.seed = 21
	fino.frequency = 0.045
	azar.seed = 2026
	raiz = Node3D.new()
	raiz.name = "Mundo"
	_cargar_relieve()
	_terreno()
	_construcciones()
	_objetos()
	_agua()
	_arboles()
	_bosque_lejano()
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


func _cargar_relieve() -> void: # lo esculpe herramientas/relieve_fiordo.c
	var m := FileAccess.get_file_as_bytes("res://mundo/fiordo/alturas.bin")
	relieve.resize(TALLA * TALLA)
	for i in TALLA * TALLA:
		relieve[i] = m.decode_half(i * 2)
	# granjas: sitios casi llanos al pie de las montañas y en la ladera del sur
	var ganas := RandomNumberGenerator.new()
	ganas.seed = 5
	for i in 60000:
		if granjas.size() == 16:
			break
		var p := Vector2.from_angle(ganas.randf() * TAU) * ganas.randf_range(235, 720)
		var h := lejana(p)
		var g := Vector2(lejana(p + Vector2(9, 0)) - lejana(p - Vector2(9, 0)), lejana(p + Vector2(0, 9)) - lejana(p - Vector2(0, 9))) / 18.0
		if h < 3.0 or h > (60.0 if p.y > 200.0 and absf(p.x) < 220.0 else 26.0) or g.length() > 0.36:
			continue
		if granjas.any(func(q: Vector3) -> bool: return p.distance_to(Vector2(q.x, q.y)) < 75.0):
			continue
		granjas.append(Vector3(p.x, p.y, rad_to_deg(atan2(-g.x, -g.y)))) # mirando cuesta abajo
	for q in granjas: # se allana la parcela
		var c := Vector2(q.x, q.y)
		var h := lejana(c)
		var e := Vector2i(((c / FIORDO + Vector2.ONE * 0.5) * TALLA).floor())
		for y in range(e.y - 11, e.y + 12):
			for x in range(e.x - 11, e.x + 12):
				var p := ((Vector2(x, y) + Vector2.ONE * 0.5) / TALLA - Vector2.ONE * 0.5) * FIORDO
				var k := y * TALLA + x
				relieve[k] = lerpf(h, relieve[k], smoothstep(17.0, 32.0, p.distance_to(c)))


func lejana(p: Vector2) -> float: # relieve del fiordo en ese punto
	var q := ((p / FIORDO + Vector2.ONE * 0.5) * TALLA - Vector2.ONE * 0.5).clamp(Vector2.ZERO, Vector2.ONE * (TALLA - 1.001))
	var x := int(q.x)
	var y := int(q.y)
	var k := y * TALLA + x
	return lerpf(lerpf(relieve[k], relieve[k + 1], q.x - x), lerpf(relieve[k + TALLA], relieve[k + TALLA + 1], q.x - x), q.y - y)


func bioma(p: Vector2) -> Array: # [nombre, cuánto] del bioma en ese punto
	var mejor := ["", 0.0]
	for n: String in BIOMAS:
		var b: Array = BIOMAS[n]
		var d: float = ((p - b[0]) / b[1]).length() + fino.get_noise_2dv(p * 0.9) * 0.22
		var w := 1.0 - smoothstep(0.86, 1.08, d)
		if w > mejor[1]:
			mejor = [n, w]
	return mejor


func altura(p: Vector2) -> float:
	var h := 2.4 + ruido.get_noise_2dv(p) * 2.4 + fino.get_noise_2dv(p) * 0.35
	h = maxf(h, 1.05)
	h = lerpf(h, 12.0, 1.0 - smoothstep(41.0, 70.0, p.distance_to(CASTILLO) + fino.get_noise_2dv(p) * 5.0))
	h = lerpf(h, 16.57, 1.0 - smoothstep(0.5, 6.0, _dentro(p, PENON, Vector2(45, 40)) + fino.get_noise_2dv(p * 1.6) * 1.5))
	h = lerpf(h, 17.0, 1.0 - smoothstep(7.0, 36.0, p.distance_to(TORRE) + fino.get_noise_2dv(p) * 5.0))
	var q := ((p - LAGO) / Vector2(55, 36)).length() + fino.get_noise_2dv(p * 0.8) * 0.09
	h = lerpf(h, -5.5, smoothstep(1.24, 0.5, q))
	h = lerpf(h, 1.5, 1.0 - smoothstep(4.0, 13.0, p.distance_to(ISLA)))
	for c in CASAS:
		h = lerpf(h, 1.5, 1.0 - smoothstep(0.5, 7.0, _dentro(p, c[1], c[3])))
	h = lerpf(h, 1.5, 1.0 - smoothstep(12.0, 18.0, p.distance_to(PLAZA)))
	h = lerpf(h, 2.2, 1.0 - smoothstep(0.0, 14.0, _dentro(p, PRUEBAS.get_center(), PRUEBAS.size)))
	h = lerpf(h, 1.8, 1.0 - smoothstep(0.0, 10.0, _dentro(p, HUERTA.get_center(), HUERTA.size)))
	# el valle se funde con las orillas y laderas del fiordo
	var borde := pow(pow(absf(p.x), 4.0) + pow(absf(p.y), 4.0), 0.25)
	if borde > 146.0:
		h = lerpf(h, lejana(p), smoothstep(146.0, 180.0, borde))
	h = lerpf(h, minf(h, -1.8), 1.0 - smoothstep(2.0, 9.0 + 9.0 * smoothstep(-110.0, -170.0, p.x), _tramo(p, RIO) + fino.get_noise_2dv(p) * 1.2))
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
			var p := Vector2(x, z) - Vector2.ONE * LADO * 0.5
			if x % (n - 1) == 0 or z % (n - 1) == 0: # el borde coincide con las mallas lejanas, de 5 en 5 m
				var paso := Vector2(5, 0) if z % (n - 1) == 0 else Vector2(0, 5)
				var a := (p / 5.0).floor() * 5.0
				if paso.x > 0.0: a.y = p.y
				else: a.x = p.x
				hs[z * n + x] = lerpf(lejana(a), lejana(a + paso), (p - a).length() / 5.0)
			else:
				hs[z * n + x] = altura(p)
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
	var suelos := Image.create_empty(256, 256, false, Image.FORMAT_RGBA8)
	for y in 256:
		for x in 256:
			var b := bioma((Vector2(x, y) + Vector2.ONE * 0.5) / 256.0 * LADO - Vector2.ONE * LADO * 0.5)
			var c: Color = BIOMAS[b[0]][6] if b[0] else Color(0.3, 0.4, 0.1, 0.0)
			suelos.set_pixel(x, y, Color(c, c.a * b[1]))
	ResourceSaver.save(ImageTexture.create_from_image(suelos), "res://mundo/datos/biomas.res", ResourceSaver.FLAG_COMPRESS)
	mat.set_shader_parameter("biomas", load("res://mundo/datos/biomas.res"))
	mat.set_shader_parameter("fiordo_normal", load("res://mundo/fiordo/normal.png"))
	mat.set_shader_parameter("fiordo_mascara", load("res://mundo/fiordo/mascara.png"))
	var monte := ShaderMaterial.new()
	monte.shader = load("res://mundo/fiordo/fiordo.gdshader")
	for k: String in ["fiordo_normal", "fiordo_mascara", "ruido"]:
		monte.set_shader_parameter(k, mat.get_shader_parameter(k))
	ResourceSaver.save(monte, "res://mundo/datos/fiordo.tres")
	monte = load("res://mundo/datos/fiordo.tres")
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
	# montañas del fiordo: más detalle junto al valle
	for cz in range(-4, 4):
		for cx in range(-4, 4):
			for sub in 4: # cada pieza de 400 m va en cuatro, para dibujar solo lo que se ve
				var o := Vector2(cx, cz) * LADO + Vector2(sub % 2, sub / 2) * LADO * 0.5
				var c := o + Vector2.ONE * LADO * 0.25
				if absf(c.x) < 200.0 and absf(c.y) < 200.0:
					continue
				var paso := 5.0 if maxf(absf(c.x), absf(c.y)) < 420.0 else 10.0 if c.length() < 1150.0 else 20.0
				var mi := MeshInstance3D.new()
				mi.mesh = _malla(o, int(LADO * 0.5 / paso), paso, monte, PackedFloat32Array())
				mi.name = "Fiordo_%d_%d" % [o.x, o.y]
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
	# suelo sencillo de las montañas, por si nadas hasta allí (bajo el valle queda hundido)
	var lejos := HeightMapShape3D.new()
	var hl := PackedFloat32Array()
	var lado := int(FIORDO / 10.0) + 1
	for z in lado:
		for x in lado:
			var p := Vector2(x, z) * 10.0 - Vector2.ONE * FIORDO * 0.5
			hl.append((-60.0 if absf(p.x) < 199.0 and absf(p.y) < 199.0 else lejana(p)) / 10.0)
	lejos.map_width = lado
	lejos.map_depth = lado
	lejos.map_data = hl
	f = CollisionShape3D.new()
	f.name = "FormaFiordo"
	f.shape = lejos
	f.scale = Vector3.ONE * 10.0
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
			var h := hs[int(p.y + LADO * 0.5) * (LADO + 1) + int(p.x + LADO * 0.5)] if hs.size() else lejana(p)
			v.append(Vector3(p.x, h, p.y))
			no.append(normal(p) if hs.size() else Vector3.UP) # las lejanas llevan la normal en una imagen
	if hs.is_empty(): # faldón: tapa las rendijas entre piezas de distinto detalle
		for l in 4:
			for i in celdas:
				var e: Array = [[i, i + 1], [(i + 1) * (celdas + 1), i * (celdas + 1)], [celdas * (celdas + 1) + i + 1, celdas * (celdas + 1) + i], [i * (celdas + 1) + celdas, (i + 1) * (celdas + 1) + celdas]][l]
				var k := v.size()
				for w: int in e:
					v.append(v[w] - Vector3(0, 12, 0))
					no.append(Vector3.UP)
				idx.append_array([e[0], k, e[1], e[1], k, k + 1])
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
	var e: Node3D = load(("res://naturaleza/arboles/%s_juego.tscn" if arbol else "res://construcciones/%s.tscn") % n).instantiate()
	_hijo(padre, e, n.to_pascal_case())
	e.position = Vector3(p.x, altura(p) + sube, p.y)
	e.rotation_degrees.y = giro
	e.scale = Vector3.ONE * escala
	return e


func _construcciones() -> void:
	var g := _hijo(raiz, Node3D.new(), "Construcciones")
	for c in CASAS:
		_poner(g, c[0], c[1], c[2])
	var ca := _poner(g, "castillo", Vector2(71.6, -90.83))
	ca.position.y = 12.0
	for q in granjas:
		_poner(g, ["casa_roja", "casa_roja", "casa_blanca"][azar.randi() % 3], Vector2(q.x, q.y), q.z).position.y = lejana(Vector2(q.x, q.y)) - 0.05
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
		if maxf(absf(p.x), absf(p.y)) < 172.0 and h > -1.4 and h < 0.5 and azar.randf() < 0.55:
			_poner(g, "rocas", p, azar.randf() * 360.0, azar.randf_range(0.7, 2.2), -0.12)
		elif h > 7.0 and normal(p).y < 0.86 and azar.randf() < 0.28:
			_poner(g, "rocas", p, azar.randf() * 360.0, azar.randf_range(2.0, 5.5), -0.5)
		elif bioma(p)[0] in ["Pinar", "Pinos altos", "Robledal", "Bosque encantado"] and h > 1.0 and azar.randf() < 0.55:
			_poner(g, ["setas", "tocon", "troncocaido"][azar.randi() % 3], p, azar.randf() * 360.0)


func _libre(p: Vector2, r: float) -> bool:
	if parcela(p, r + 0.5) or p.distance_to(CASTILLO) < 40.0 or HUERTA.grow(r + 2.0).has_point(p) or PRUEBAS.grow(r + 1.0).has_point(p):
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
	# una sola malla: muy fina en el lago y cada vez más ancha hacia el fiordo
	var ejes: Array[PackedFloat32Array] = []
	for m: Array in [[-186.0, 86.0, 0.56], [-30.0, 102.0, 0.56]]:
		var l := PackedFloat32Array()
		var x: float = m[0]
		while x < m[1]:
			l.append(x)
			x += m[2]
		var paso: float = m[2]
		while x < FIORDO * 0.5:
			l.append(x)
			paso = minf(paso * 1.22, 90.0)
			x += paso
		l.append(FIORDO * 0.5)
		paso = m[2]
		x = m[0]
		while true:
			paso = minf(paso * 1.22, 90.0)
			x -= paso
			if x < -FIORDO * 0.5:
				break
			l.insert(0, x)
		l.insert(0, -FIORDO * 0.5)
		ejes.append(l)
	var v := PackedVector3Array()
	var no := PackedVector3Array()
	var idx := PackedInt32Array()
	var ancho := ejes[0].size()
	for z in ejes[1]:
		for x in ejes[0]:
			v.append(Vector3(x, 0, z))
			no.append(Vector3.UP)
	for z in ejes[1].size() - 1:
		for x in ancho - 1:
			var i := z * ancho + x
			idx.append_array([i, i + 1, i + ancho, i + 1, i + ancho + 1, i + ancho])
	var d := []
	d.resize(Mesh.ARRAY_MAX)
	d[Mesh.ARRAY_VERTEX] = v
	d[Mesh.ARRAY_NORMAL] = no
	d[Mesh.ARRAY_INDEX] = idx
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, d)
	ResourceSaver.save(am, "res://mundo/datos/agua.res", ResourceSaver.FLAG_COMPRESS)
	a.malla = load("res://mundo/datos/agua.res")
	a.tamano = Vector2.ONE * FIORDO
	a.profundidad = 40.0


# ------------------------------------------------------------------ bosque
func _plantar(g: Node, especies: Array, p: Vector2, emin := 0.85, emax := 1.25, r := 2.2) -> bool:
	if maxf(absf(p.x), absf(p.y)) > 197.0 or altura(p) < 0.9 or not _libre(p, minf(r * 0.6, 2.6)) or normal(p).y < 0.7:
		return false
	var a := _poner(g, especies[azar.randi() % especies.size()], p, azar.randf() * 360.0, azar.randf_range(emin, emax), -0.06, true)
	a.position.y = altura(p) - 0.06
	ocupado.append(Vector3(p.x, p.y, r))
	return true


func _avenida(g: Node, camino_: Array, especies: Array, paso: float, aparte: float, emin: float, emax: float) -> void: # árboles a los dos lados
	for i in camino_.size() - 1:
		var a: Vector2 = camino_[i]
		var d: Vector2 = camino_[i + 1] - a
		var pasos := maxi(int(d.length() / paso), 1)
		for k in pasos:
			for s: float in [-1.0, 1.0]:
				_plantar(g, especies, a + d * (k + 0.5) / pasos + d.normalized().orthogonal() * s * aparte, emin, emax, 1.9)


func _arboles() -> void:
	var b := _hijo(raiz, Node3D.new(), "Arboles")
	var g := _hijo(b, Node3D.new(), "Paseos")
	_poner(g, "cerezo", ISLA, 200.0, 2.1, -0.1, true) # el gran cerezo de la isla
	_avenida(g, CAMINOS[6][1], ["cerezo", "cerezo_b"], 7.0, 5.0, 0.85, 1.1) # de la plaza al embarcadero
	_avenida(g, CAMINOS[9][1], ["cipres"], 6.0, 4.2, 0.8, 1.05) # subida al castillo
	_avenida(g, CAMINOS[10][1], ["alamo_dorado"], 8.0, 4.2, 0.75, 0.95) # hacia la huerta
	_avenida(g, CAMINOS[8][1], ["almendro"], 8.5, 5.4, 0.6, 0.75) # del puente a la casa blanca
	g = _hijo(b, Node3D.new(), "Sauces")
	for i in 500:
		var a := azar.randf() * TAU
		if g.get_child_count() < 11:
			_plantar(g, ["sauce"], LAGO + Vector2(cos(a) * 55, sin(a) * 36) * azar.randf_range(1.12, 1.3), 1.0, 1.35, 8.0)
	for n: String in BIOMAS:
		var m: Array = BIOMAS[n]
		g = _hijo(b, Node3D.new(), n)
		for i in 900:
			var p: Vector2 = m[0] + Vector2.from_angle(azar.randf() * TAU) * sqrt(azar.randf()) * m[1] * 1.1
			var w := bioma(p)
			if w[0] == n and w[1] > 0.35 and camino(p) < 0.05:
				_plantar(g, m[2], p, m[4][0], m[4][1], m[3])
	# sueltos por los prados, para que el paso entre biomas sea natural
	g = _hijo(b, Node3D.new(), "Sueltos")
	for i in 2600:
		var p := Vector2(azar.randf_range(-196, 196), azar.randf_range(-196, 196))
		if bioma(p)[1] > 0.0 or p.distance_to(PLAZA) < 26.0:
			continue
		var fuera := maxf(absf(p.x), p.y)
		var sur := p.y > 158.0
		if azar.randf() < (0.8 if sur else 0.12 if p.length() > 80.0 else 0.04):
			_plantar(g, ["pino", "pino_b", "abedul", "verde", "pino_alto"] if sur else ["verde", "frondoso", "roble_b", "abedul"], p, 0.9, 1.35, 7.0 if sur else 9.0)
	for c in b.get_children():
		print(c.name, ": ", c.get_child_count())


# Miles de árboles sencillos (la imagen de lejos de GeneradorArboles) cubren las laderas del fiordo.
func _bosque_lejano() -> void:
	var nodo := Node3D.new()
	nodo.name = "BosqueLejano"
	var monte := FastNoiseLite.new()
	monte.seed = 3
	monte.frequency = 0.012
	var total := 0
	for e: Array in [["pino", 85000, 0.8, 1.35, Color(0.50, 0.62, 0.55)], ["pino_b", 70000, 0.8, 1.35, Color(0.58, 0.66, 0.56)], ["abedul_b", 19000, 0.7, 1.1, Color(0.72, 0.80, 0.55)], ["verde", 17000, 0.8, 1.2, Color(0.62, 0.72, 0.55)]]:
		var arbol: Node = load("res://naturaleza/arboles/%s_juego.tscn" % e[0]).instantiate()
		var mi0: MeshInstance3D = arbol.get_node("Mallas/Lejos")
		var malla: Mesh = mi0.mesh
		var mat: Material = ShaderMaterial.new()
		mat.shader = load("res://mundo/fiordo/bosque.gdshader")
		mat.set_shader_parameter("dibujo", mi0.get_active_material(0).get_shader_parameter("dibujo"))
		mat.set_shader_parameter("tinte", e[4])
		ResourceSaver.save(mat, "res://mundo/datos/lejos_%s.tres" % e[0])
		mat = load("res://mundo/datos/lejos_%s.tres" % e[0])
		var trozos := {}
		for i in e[1]:
			var p := Vector2.from_angle(azar.randf() * TAU) * lerpf(200.0, 1250.0, pow(azar.randf(), 0.8))
			if absf(p.x) < 201.0 and absf(p.y) < 201.0:
				continue
			var h := lejana(p)
			var g := Vector2(lejana(p + Vector2(4, 0)) - lejana(p - Vector2(4, 0)), lejana(p + Vector2(0, 4)) - lejana(p - Vector2(0, 4))) / 8.0
			var tope := 95.0 if e[0] in ["abedul_b", "verde"] else 215.0
			if h < 2.2 or h > tope + monte.get_noise_2dv(p) * 60.0 or g.length() > 1.9:
				continue
			if azar.randf() > smoothstep(-0.25, 0.2, monte.get_noise_2dv(p * 0.8) + h * 0.004) or granjas.any(func(q: Vector3) -> bool: return p.distance_to(Vector2(q.x, q.y)) < 24.0):
				continue
			var k := Vector2i((p / 400.0).floor())
			if not trozos.has(k):
				trozos[k] = []
			trozos[k].append(Transform3D(Basis(Vector3.UP, azar.randf() * TAU).scaled(Vector3.ONE * azar.randf_range(e[2], e[3])), Vector3(p.x, h - 0.5, p.y)))
			total += 1
		for k: Vector2i in trozos:
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = malla
			mm.instance_count = trozos[k].size()
			var c := Vector3((k.x + 0.5) * 400.0, 0, (k.y + 0.5) * 400.0)
			for i in mm.instance_count:
				var t: Transform3D = trozos[k][i]
				mm.set_instance_transform(i, Transform3D(t.basis, t.origin - c))
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.name = "%s_%d_%d" % [e[0], k.x, k.y]
			mi.position = c
			mi.material_override = mat
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			nodo.add_child(mi)
			mi.owner = nodo
		arbol.free()
	print("Bosque lejano: ", total)
	_guardar_aparte(nodo, "bosque_lejano")


# ------------------------------------------------------------------ prados y flores
var prados := {} # especie -> Array[Transform3D]


func _mata(n: String, p: Vector2, emin := 0.9, emax := 1.2, inclina := false) -> void:
	var up := normal(p) if inclina else Vector3.UP
	var b := Basis(Quaternion(Vector3.UP, up)) * Basis(Vector3.UP, azar.randf() * TAU)
	if not prados.has(n):
		prados[n] = []
	prados[n].append(Transform3D(b.scaled_local(Vector3.ONE * azar.randf_range(emin, emax)), Vector3(p.x, altura(p) - 0.02, p.y)))


# Casillas de medio metro que tapa la casa (o un mueble del jardín), para no plantar hierba debajo.
func _huella(m: Dictionary, c: Array) -> void:
	var e: Node3D = load("res://construcciones/%s.tscn" % c[0]).instantiate()
	var t := Transform3D(Basis(Vector3.UP, deg_to_rad(c[2])), Vector3(c[1].x, 0, c[1].y))
	for mi: MeshInstance3D in e.get_node("LOD0").find_children("*", "MeshInstance3D", true, false):
		var v := mi.mesh.get_faces()
		for i in range(0, v.size(), 3):
			var q := AABB(t * v[i], Vector3.ZERO).expand(t * v[i + 1]).expand(t * v[i + 2])
			if q.position.y > 1.2 or q.end.y < 0.0:
				continue
			for z in range(floori(q.position.z * 2.0 - 0.5), floori(q.end.z * 2.0 + 0.5) + 1):
				for x in range(floori(q.position.x * 2.0 - 0.5), floori(q.end.x * 2.0 + 0.5) + 1):
					m[Vector2i(x, z)] = true
	e.free()


func _surco(p: Vector2) -> int: # número de franja de la huerta, o -1 en los pasillos
	var x := p.x - HUERTA.position.x
	var i := int(x / 4.4)
	return i if fposmod(x, 4.4) > 0.55 and absf(p.y - 8.0) > 1.6 else -1


func _plantas() -> void:
	var huellas := {}
	for c in CASAS:
		_huella(huellas, c)
	var libre := func(p: Vector2, m: float) -> bool:
		if parcela(p, 0.6) and huellas.has(Vector2i((p * 2.0).floor())):
			return false
		return not (_dentro(p, PENON, Vector2(40, 34)) < 0.5 or (absf(p.x - 72) < 5.0 and p.y > -84 and p.y < -60) or HUERTA.grow(0.4).has_point(p) or PRUEBAS.grow(-2.0).has_point(p) or p.distance_to(PLAZA) < 12.0 + m or camino(p) > 0.15)
	# hierba en baldosas de 2 m; cada bioma tiene la suya
	for cz in LADO / 2:
		for cx in LADO / 2:
			var p := Vector2(cx, cz) * 2.0 - Vector2.ONE * (LADO * 0.5 - 1.0) + Vector2(azar.randf_range(-0.25, 0.25), azar.randf_range(-0.25, 0.25))
			if altura(p) < 0.95 or normal(p).y < 0.8 or parcela(p, 0.8) or not libre.call(p, 0.9):
				continue
			var z := ruido.get_noise_2dv(p * 2.2 + Vector2(500, 0))
			var w := bioma(p)
			var h: String = "hierba_alta" if z > 0.24 else "pradera" if z < -0.2 else "cesped"
			if w[1] > azar.randf_range(0.3, 0.7):
				h = BIOMAS[w[0]][5]
				if h.is_empty(): # pinares y palmeral: suelo casi limpio
					if azar.randf() > 0.12:
						continue
					h = "hierba_seca" if w[0] == "Palmeral" else "hierba_alta"
			_mata(h, p, 0.95, 1.2, true)
	# céspedes cortos dentro de las cercas, rodeando la casa
	for c in CASAS:
		var m: Vector2 = c[3] * 0.5 - Vector2.ONE * 0.6
		var z := -m.y
		while z < m.y:
			var x := -m.x
			while x < m.x:
				var p: Vector2 = c[1] + Vector2(x, z)
				if camino(p) < 0.05 and not huellas.has(Vector2i((p * 2.0).floor())):
					_mata("cesped", p, 0.5, 0.58)
				x += 0.95
			z += 0.95
	# flores en corros
	var flores := ["margaritas", "campanillas", "lupinos", "margaritas", "tulipanes", "lavanda", "rosas"]
	for i in 420:
		var c := Vector2(azar.randf_range(-135, 135), azar.randf_range(-125, 125))
		var f: String = flores[azar.randi() % flores.size()]
		var bi := bioma(c)
		if bi[1] > 0.4:
			var suyas: Array = BIOMAS[bi[0]][7]
			if suyas.is_empty():
				continue
			f = suyas[azar.randi() % suyas.size()]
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
			var bi := bioma(p)[0] as String
			if bi in ["Palmeral", "Sabana"]:
				if azar.randf() < 0.25:
					_mata("adelfa" if bi == "Palmeral" else "arbusto", p, 0.7, 1.1)
			elif bi in ["", "Frondosos", "Almendros"] and azar.randf() < 0.35:
				_mata(["azalea", "forsitia", "adelfa"][int(absf(ruido.get_noise_2dv(p * 0.7)) * 12.0) % 3], p, 0.8, 1.2)
			else:
				_mata("arbusto" if azar.randf() < 0.6 else "arbusto_nube", p, 0.8, 1.5)

	var nodo := Node3D.new()
	nodo.name = "Vegetacion"
	for n: String in prados:
		var prado: bool = n in load("res://herramientas/crear_prefabs.gd").PRADOS
		var arbusto: bool = n in load("res://herramientas/crear_prefabs.gd").ARBUSTOS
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
		# tres tramos con fundido: cada mata se mezcla con su versión siguiente en el último 25 % del tramo
		var tramos := [[0.75 * 14.0 if arbusto else -2.0, 14.0 if arbusto else -1.0, cerca * 0.75, cerca], [cerca * 0.75, cerca, lejos * 0.75, lejos], [-2.0, -1.0, 0.75 * 14.0, 14.0]]
		var materiales: Array[Material] = []
		for t: Array in tramos:
			var m: ShaderMaterial = load("res://naturaleza/%s.tres" % n).duplicate()
			m.set_shader_parameter("distancias", Vector4(t[0], t[1], t[2], t[3]))
			materiales.append(m)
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
				mi.material_override = materiales[nivel]
				mi.lod_bias = 128.0
				mi.visibility_range_begin = maxf(tramos[nivel][0] - celda * 0.85, 0.0)
				mi.visibility_range_end = tramos[nivel][3] + celda * 0.85
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if nivel != 1 and arbusto else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				grupo.add_child(mi)
				mi.owner = nodo
	_guardar_aparte(nodo, "vegetacion")
