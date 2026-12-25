extends SceneTree
## Construye niveles/sanatorio.tscn.   godot --path . -s herramientas/sanatorio.gd
## El edificio es una cuadrícula de 1,5 m: cada sala es un rectángulo y las paredes salen solas donde cambian.

const Obra := preload("res://herramientas/obra.gd")
const C := 1.5
const ALTO := 3.3
const G := 0.2

# nombre: [x0, z0, x1, z1] en celdas, el final no entra
const SALAS := {
	"pasillo": [-24, -2, 24, 0], "norte": [-24, -9, 24, -7], "oeste": [-24, -7, -22, -2], "este": [22, -7, 24, -2], "cruce": [-2, -7, 0, -2],
	"camas": [-22, -7, -10, -2], "hab1": [-10, -7, -6, -2], "hab2": [-6, -7, -2, -2], "banos": [0, -7, 5, -2], "quirofano": [5, -7, 13, -2], "laboratorio": [13, -7, 17, -2], "hab3": [17, -7, 22, -2],
	"enfermeria": [-24, 0, -17, 5], "archivo": [-17, 0, -11, 5], "hab4": [-11, 0, -4, 5], "hall": [-4, 0, 4, 8], "despacho": [4, 0, 10, 5], "comedor": [10, 0, 19, 5], "almacen": [19, 0, 24, 5],
	"calderas": [-9, -14, 0, -9], "cabina": [20, -11, 22, -9],
}
# puertas: [celda x, celda z, "x" pared a la izquierda de la celda / "z" pared por encima de la celda, tipo]
const PUERTAS := [
	[-1, 0, "z", "arco"], [0, 0, "z", "arco"], [-23, 0, "z", "hoja"], [-14, 0, "z", "hoja"], [-8, 0, "z", "hueco"], [7, 0, "z", "hoja"], [12, 0, "z", "hueco"], [17, 0, "z", "hueco"], [21, 0, "z", "hoja"],
	[-20, -2, "z", "hueco"], [-12, -2, "z", "hueco"], [-8, -2, "z", "hoja"], [-4, -2, "z", "hueco"], [2, -2, "z", "hueco"], [8, -2, "z", "hueco"], [15, -2, "z", "hoja"], [19, -2, "z", "hueco"],
	[-16, -7, "z", "hueco"], [-5, -7, "z", "hoja"], [10, -7, "z", "hueco"], [18, -7, "z", "hoja"],
	[-2, -2, "z", "arco"], [-1, -2, "z", "arco"], [-2, -7, "z", "arco"], [-1, -7, "z", "arco"],
	[-24, -2, "z", "arco"], [-23, -2, "z", "arco"], [-24, -7, "z", "arco"], [-23, -7, "z", "arco"], [22, -2, "z", "arco"], [23, -2, "z", "arco"], [22, -7, "z", "arco"], [23, -7, "z", "arco"],
	[-5, -9, "z", "hueco"], [20, -9, "z", "ascensor"], [21, -9, "z", "ascensor"],
	[10, 3, "x", "hueco"], [-11, 3, "x", "hueco"],
]
# ventanas por las que entra la luna: [x, z, eje]
const VENTANAS := [[-22, 5, "z"], [-19, 5, "z"], [-14, 5, "z"], [-9, 5, "z"], [-6, 5, "z"], [6, 5, "z"], [8, 5, "z"], [12, 5, "z"], [14, 5, "z"], [16, 5, "z"], [21, 5, "z"], [-24, -1, "x"], [24, -1, "x"], [-24, -8, "x"], [-18, -9, "z"], [-13, -9, "z"], [5, -9, "z"], [12, -9, "z"], [-3, 8, "z"], [2, 8, "z"]]

var o: Obra
var mapa := {}
var tubo := StandardMaterial3D.new()


func _init() -> void:
	construir.call_deferred()


func w(x: float, z: float, y := 0.0) -> Vector3: # de celdas a metros
	return Vector3(x * C, y, z * C)


func construir() -> void:
	o = Obra.new("Sanatorio", "res://guiones/sanatorio.gd", 31)
	o.entorno({"niebla": 0.028, "niebla_color": Color(0.10, 0.12, 0.12), "niebla_luz": 0.35, "ambiente": Color(0.42, 0.50, 0.50), "ambiente_fuerza": 0.75, "volumen": 0.028, "exposicion": 1.5})
	tubo.albedo_color = Color(0.8, 0.8, 0.75)
	tubo.emission_enabled = true
	tubo.emission = Color(0.80, 1.0, 0.86)
	tubo.emission_energy_multiplier = 0.0
	for s: String in SALAS:
		var r: Array = SALAS[s]
		for x in range(r[0], r[2]):
			for z in range(r[1], r[3]):
				mapa[Vector2i(x, z)] = s
	_suelos()
	_paredes()
	_lamparas()
	_muebles()
	_escondites()
	_trama()
	root.add_child(o.raiz)
	await physics_frame
	o.navegar(AABB(Vector3(-37, -0.5, -22), Vector3(74, 2.6, 36)), "res://niveles/sanatorio_navegacion.res")
	root.remove_child(o.raiz)
	o.jugador(w(0, 6.6, 0.05), 0.0, "piedra")
	o.raiz.get_node("Jugador").bus_pasos = &"Interior"
	o.enlutada([w(-20, -1), w(-10, -1), w(0, -1), w(10, -1), w(20, -1), w(-23, -4.5), w(23, -4.5), w(-18, -8), w(-8, -8), w(0, -8), w(8, -8), w(16, -8), w(-1, -4.5), w(-16, -4.5), w(9, -3.6), w(14.5, 2.6), w(-7.5, 2.6)])
	o.guardar("res://niveles/sanatorio.tscn")
	quit()


func _suelos() -> void:
	for s: String in SALAS:
		var r: Array = SALAS[s]
		var tam := Vector3((r[2] - r[0]) * C, 0.2, (r[3] - r[1]) * C)
		var c := w((r[0] + r[2]) / 2.0, (r[1] + r[3]) / 2.0)
		var p := PlaneMesh.new()
		p.size = Vector2(tam.x, tam.z)
		o.malla("Suelos", p, load("res://sombreadores/%s.tres" % ("baldosa" if s != "calderas" else "piedra")), c, 0.0, "Suelo_" + s)
		var t := PlaneMesh.new()
		t.size = p.size
		t.flip_faces = true
		o.malla("Techos", t, load("res://sombreadores/techo.tres"), c + Vector3(0, ALTO, 0), 0.0, "Techo_" + s)
	o.caja_solida("Suelos", Vector3(0, -0.5, -4), Vector3(80, 1, 44), "SueloSolido")
	o.caja_solida("Techos", Vector3(0, ALTO + 0.1, -4), Vector3(80, 0.2, 44), "TechoSolido")


func _paredes() -> void:
	var puertas := {}
	for p: Array in PUERTAS:
		puertas["%d,%d,%s" % [p[0], p[1], p[2]]] = p[3]
	for v: Array in VENTANAS:
		puertas["%d,%d,%s" % [v[0], v[1], v[2]]] = "ventana"
	for eje: String in ["x", "z"]:
		var paso := Vector2i(-1, 0) if eje == "x" else Vector2i(0, -1)
		for fijo in range(-26, 27):
			var desde := 999
			for k in range(-26, 28):
				var c := Vector2i(fijo, k) if eje == "x" else Vector2i(k, fijo)
				var hay: bool = mapa.get(c, "") != mapa.get(c + paso, "")
				var clave := "%d,%d,%s" % [c.x, c.y, eje]
				var especial: String = puertas.get(clave, "") if hay else ""
				if hay and especial == "":
					if desde == 999:
						desde = k
				else:
					if desde != 999:
						_tramo(eje, fijo, desde, k, 0.0, ALTO)
						desde = 999
					if especial:
						_vano(eje, fijo, k, especial)


func _tramo(eje: String, fijo: float, a: float, b: float, y0: float, y1: float) -> void:
	var largo := (b - a) * C + (G if y0 == 0.0 and y1 == ALTO else 0.0)
	var tam := Vector3(G, y1 - y0, largo) if eje == "x" else Vector3(largo, y1 - y0, G)
	var centro := (w(fijo, (a + b) / 2) if eje == "x" else w((a + b) / 2, fijo)) + Vector3(0, (y0 + y1) / 2, 0)
	var m := BoxMesh.new()
	m.size = tam
	var sotano := centro.z < -13.6 and centro.x < 1.0 and centro.x > -14.0
	o.malla("Paredes", m, load("res://sombreadores/%s.tres" % ("muro_calderas" if sotano else "muro_sanatorio")), centro, 0.0, "Pared")
	o.caja_solida("ParedesSolidas", centro, tam, "Pared")


func _vano(eje: String, fijo: float, k: float, tipo: String) -> void:
	var giro := 90.0 if eje == "x" else 0.0
	var centro := w(fijo, k + 0.5) if eje == "x" else w(k + 0.5, fijo)
	match tipo:
		"arco":
			_tramo(eje, fijo, k, k + 1, 2.75, ALTO)
		"ascensor":
			_tramo(eje, fijo, k, k + 1, 2.45, ALTO)
		"hueco", "hoja":
			var j := 0.14
			_tramo(eje, fijo, k - 0.001, k + j, 0.0, ALTO - 0.001)
			_tramo(eje, fijo, k + 1 - j, k + 1.001, 0.0, ALTO - 0.001)
			_tramo(eje, fijo, k + j, k + 1 - j, 2.15, ALTO)
			var ancho := C * (1 - 2 * j)
			var marco := BoxMesh.new()
			marco.size = Vector3(0.07, 2.15, G + 0.06)
			for l: float in [-1.0, 1.0]:
				o.malla("Marcos", marco, load("res://sombreadores/madera.tres"), centro + Vector3(l * (ancho / 2 - 0.02), 1.075, 0).rotated(Vector3.UP, deg_to_rad(giro)), giro, "Marco")
			var dintel := BoxMesh.new()
			dintel.size = Vector3(ancho + 0.05, 0.07, G + 0.06)
			o.malla("Marcos", dintel, load("res://sombreadores/madera.tres"), centro + Vector3(0, 2.13, 0), giro, "Dintel")
			if tipo == "hoja":
				var q := o.escena("res://guiones/puerta.tscn", "Puertas", centro + Vector3(-ancho / 2 + 0.03, 0, 0).rotated(Vector3.UP, deg_to_rad(giro)), giro, 1.0, "Puerta")
				q.ancho = ancho - 0.06
		"ventana":
			_tramo(eje, fijo, k, k + 1, 0.0, 1.0)
			_tramo(eje, fijo, k, k + 1, 2.7, ALTO)
			o.caja_solida("ParedesSolidas", centro + Vector3(0, 1.8, 0), Vector3(G, 1.8, C) if eje == "x" else Vector3(C, 1.8, G), "Ventana")
			var dentro := 1.0
			var lado := Vector2i(int(fijo), int(k)) if eje == "x" else Vector2i(int(k), int(fijo))
			if not mapa.has(lado):
				dentro = -1.0
			var barra := BoxMesh.new()
			barra.size = Vector3(0.05, 1.7, 0.05)
			for i in 4:
				o.malla("Marcos", barra, load("res://sombreadores/hierro.tres"), centro + Vector3(-0.6 + i * 0.4, 1.85, 0).rotated(Vector3.UP, deg_to_rad(giro)), 0.0, "Barrote")
			var tabla := BoxMesh.new()
			tabla.size = Vector3(1.55, 0.2, 0.03)
			for i in 2:
				var t := o.malla("Marcos", tabla, load("res://sombreadores/madera.tres"), centro + Vector3(0, 1.35 + i * 0.85, 0) + (Vector3(dentro * 0.13, 0, 0) if eje == "x" else Vector3(0, 0, dentro * 0.13)), giro, "Tabla")
				t.rotation_degrees.z = o.azar.randf_range(-14, 14)
			# la luna entra a rayas entre las tablas
			var l := SpotLight3D.new()
			l.light_color = Color(0.62, 0.76, 0.95)
			l.light_energy = 9.0
			l.spot_range = 8.5
			l.spot_angle = 34.0
			l.spot_attenuation = 0.6
			l.shadow_enabled = o.azar.randf() < 0.45
			l.light_volumetric_fog_energy = 2.2
			l.distance_fade_enabled = true
			l.distance_fade_begin = 26.0
			l.distance_fade_shadow = 18.0
			l.distance_fade_length = 6.0
			var fuera := (Vector3(-dentro, 0, 0) if eje == "x" else Vector3(0, 0, -dentro)) * 1.6
			o.pon(l, "Luna", centro + fuera + Vector3(0, 3.0, 0))
			var hacia := (-fuera + Vector3(0.25, -1.35, 0.0)).normalized()
			l.basis = Basis.looking_at(hacia)


func _lamparas() -> void:
	var pantalla := BoxMesh.new()
	pantalla.size = Vector3(1.25, 0.07, 0.24)
	var largo := CylinderMesh.new()
	largo.top_radius = 0.018
	largo.bottom_radius = 0.018
	largo.height = 1.15
	largo.radial_segments = 8
	for p: Vector2 in [Vector2(-20, -1), Vector2(-13, -1), Vector2(-5, -1), Vector2(4, -1), Vector2(12, -1), Vector2(20, -1), Vector2(-19, -8), Vector2(-9, -8), Vector2(2, -8), Vector2(11, -8), Vector2(19, -8), Vector2(0, 4), Vector2(9, -4.5), Vector2(-16, -4.5), Vector2(-4.5, -11.5), Vector2(14, 2.5), Vector2(21, -10)]:
		var c := w(p.x, p.y, ALTO - 0.16)
		o.malla("Lamparas", pantalla, load("res://sombreadores/chapa.tres"), c + Vector3(0, 0.07, 0), 0.0, "Pantalla")
		for d: float in [-0.06, 0.06]:
			var t := o.malla("Lamparas", largo, tubo, c + Vector3(0, 0, d), 0.0, "Tubo")
			t.rotation_degrees.z = 90.0
			t.add_to_group("tubo", true)
		var l := o.luz("Lamparas", c + Vector3(0, -0.18, 0), Color(0.78, 0.94, 0.80), 2.1, 8.5, o.azar.randf() < 0.5, "Fluorescente")
		l.set_script(load("res://guiones/bombilla.gd"))
		l.cada = Vector2(0.2, 3.5)
		l.add_to_group("lampara", true)
	# la única que aún funciona, en el vestíbulo
	var v := o.luz("Luces", w(0, 6.5, 2.7), Color(1.0, 0.78, 0.5), 1.6, 7.5, true, "Vestibulo")
	v.set_script(load("res://guiones/bombilla.gd"))
	o.mueble("colgante", "Lamparas", w(0, 6.5, 2.5), 0.0)


func _muebles() -> void:
	var M := func(id: String, x: float, z: float, giro := 0.0, y := 0.0) -> Node3D: return o.mueble(id, "Muebles", w(x, z, y), giro)
	var B := func(id: String, x: float, z: float, giro := 0.0) -> Node3D: return o.escena("res://modelos/bob/%s.scn" % id, "Muebles", w(x, z), giro)
	# vestíbulo
	M.call("mesalarga", -2.2, 5.0, 90.0); M.call("telefonoantiguo", -2.2, 5.3, 70.0, 0.76); M.call("silla", -3.1, 5.1, 80.0); M.call("bancojardin", 3.55, 4.4, -90.0); M.call("bancojardin", 3.55, 2.6, -90.0)
	M.call("reloj", -0.02, 0.09, 0.0, 2.85); M.call("maleta", 2.9, 5.5, 30.0); M.call("maleta", 2.6, 5.8, -40.0); M.call("papelera", 3.5, 1.4, 0.0); M.call("columna", -2.0, 2.2, 0.0).scale = Vector3(1.5, 1.27, 1.5); M.call("columna", 2.0, 2.2, 0.0).scale = Vector3(1.5, 1.27, 1.5)
	M.call("cuadro", -3.88, 2.6, 90.0, 1.5)
	# pasillos
	B.call("camilla", -17.2, -0.45, 84.0); B.call("camilla", 6.2, -1.6, 95.0); B.call("silla_ruedas", 11.2, -0.5, 200.0); B.call("camilla", 14.4, -8.55, 90.0)
	M.call("cescombros", -10.5, -8.4, 30.0).scale = Vector3.ONE * 0.6; M.call("cescombros", 19.2, -0.55, 80.0).scale = Vector3.ONE * 0.5
	M.call("radiador", -10.6, -0.12, 180.0, 0.15); M.call("radiador", 9.5, -0.12, 180.0, 0.15); M.call("extintor", 0.35, -1.9, 0.0, 0.9); M.call("extintor", -21.2, -7.1, 180.0, 0.9)
	M.call("bancojardin", -7.0, -0.3, 180.0); M.call("bancojardin", 16.3, -7.25, 180.0); M.call("papelera", -5.9, -0.3); M.call("silla", 4.9, -8.6, 150.0); M.call("cajon", 7.4, -8.55, 20.0)
	# sala de camas
	for i in 7:
		if i != 4:
			M.call("camahierro", -20.9 + i * 1.65, -5.9, o.azar.randf_range(-5, 5)); M.call("mesilla", -20.15 + i * 1.65, -6.55, 0.0)
	for i in 6:
		if i != 1 and i != 5 and i != 4:
			M.call("camahierro", -19.0 + i * 1.65, -3.0, 180.0 + o.azar.randf_range(-7, 7))
	M.call("camahierro", -14.2, -4.4, 62.0); B.call("silla_ruedas", -11.2, -5.4, -60.0)
	# habitaciones
	for h: Array in [[-8.9, -5.9, 0.0], [-2.9, -3.3, 180.0], [20.9, -5.9, 0.0], [18.2, -5.9, 0.0], [-10.1, 3.9, 180.0], [-7.3, 3.9, 180.0]]:
		M.call("camahierro", h[0], h[1], h[2])
	M.call("mesilla", -8.0, -6.6); M.call("silla", -6.8, -5.0, -70.0); M.call("espejo", -6.1, -4.0, -90.0, 1.2); M.call("cuna", -5.1, -3.1, 15.0); M.call("silla", -4.5, -5.6, 200.0); M.call("cartel", -5.9, -5.0, 90.0, 1.3)
	M.call("mesilla", 19.6, -6.6); M.call("butaca", 21.2, -3.0, -130.0); M.call("mesilla", -8.7, 4.6, 180.0); M.call("silla", -5.2, 1.0, 30.0)
	# baños
	for i in 3:
		M.call("lavabo", 1.0 + i * 0.85, -6.72, 0.0); M.call("espejo", 1.0 + i * 0.85, -6.9, 0.0, 1.2)
	M.call("banera", 4.45, -5.9, 90.0); M.call("banera", 4.45, -4.4, 90.0); M.call("inodoro", 0.4, -4.4, 90.0); M.call("inodoro", 0.4, -3.4, 90.0)
	# quirófano
	B.call("camilla", 9.0, -5.0, 12.0); M.call("mesalarga", 11.9, -5.4, 90.0); M.call("estanteria", 6.6, -6.85, 0.0); M.call("lavabo", 7.8, -6.72, 0.0); M.call("mesilla", 9.9, -4.6, 25.0); M.call("taburete" if ResourceLoader.exists("res://modelos/edificios/o_taburete.glb") else "silla", 8.1, -4.1, 130.0); M.call("banera", 5.5, -3.2, 90.0)
	# laboratorio, enfermería, archivo
	M.call("mesalarga", 15.0, -5.2, 0.0); M.call("estanteria", 16.8, -4.2, -90.0); M.call("libros", 14.7, -5.2, 30.0, 0.76); M.call("archivador", 13.35, -6.5, 90.0)
	M.call("escritorio", -20.2, 3.4, 180.0); M.call("sobremesa", -20.5, 3.45, 0.0, 0.75); M.call("silla", -20.1, 2.8, 20.0); M.call("estanteria", -17.15, 2.4, -90.0); M.call("camahierro", -23.2, 3.6, 180.0); M.call("lavabo", -21.5, 0.3, 180.0).rotation_degrees.y = 0.0
	for i in 5:
		M.call("archivador", -16.4 + i * 0.45, 4.7, 180.0)
	M.call("estanteria", -16.8, 2.2, 90.0); M.call("estanteria", -13.6, 2.6, 0.0); M.call("mesalarga", -12.2, 3.8, 90.0); M.call("libros", -12.2, 4.1, 10.0, 0.76); M.call("cajon", -15.0, 1.0, 40.0)
	# despacho, comedor, almacén
	M.call("escritorio", 7.0, 3.6, 180.0); M.call("butaca", 7.0, 4.3, 180.0); M.call("telefonoantiguo", 7.3, 3.6, 160.0, 0.75); M.call("estanteria", 4.15, 2.4, 90.0); M.call("cuadro", 5.4, 4.92, 180.0, 1.5); M.call("comoda", 9.6, 1.6, -90.0)
	for i in 3:
		M.call("mesalarga", 12.0 + i * 2.2, 2.4, 90.0 + o.azar.randf_range(-12, 12)); M.call("silla", 11.3 + i * 2.2, 2.0, 80.0 + o.azar.randf_range(-40, 40)); M.call("silla", 12.7 + i * 2.2, 2.9, -90.0 + o.azar.randf_range(-40, 40))
	M.call("silla", 13.3, 0.9, 10.0, 0.23).rotation_degrees.x = 90.0
	M.call("piano", 18.4, 4.4, 180.0); M.call("televisorantiguo", 10.5, 4.55, 150.0, 0.0)
	M.call("cajon", 20.0, 4.3, 10.0); M.call("cajon", 20.05, 4.3, 30.0, 0.5); M.call("barril", 23.4, 4.4); M.call("escaleramano", 23.4, 1.2, 90.0); M.call("sacos", 21.8, 4.5, 0.0); M.call("litera", 23.3, 2.8, 0.0)
	# calderas
	var tanque := CylinderMesh.new()
	tanque.top_radius = 0.75; tanque.bottom_radius = 0.75; tanque.height = 2.3
	for x: float in [-7.4, -5.9]:
		o.malla("Muebles", tanque, load("res://sombreadores/hierro.tres"), w(x, -13.1, 1.15), 0.0, "Caldera")
		o.caja_solida("Muebles", w(x, -13.1, 1.15), Vector3(1.4, 2.3, 1.4), "CalderaSolida")
	var tubo_largo := CylinderMesh.new()
	tubo_largo.top_radius = 0.09; tubo_largo.bottom_radius = 0.09; tubo_largo.height = 13.4
	for y: float in [2.55, 2.85]:
		var t := o.malla("Muebles", tubo_largo, load("res://sombreadores/hierro.tres"), w(-4.5, -13.75, y), 0.0, "Tuberia")
		t.rotation_degrees.z = 90.0
	var tubo_pasillo := tubo_largo.duplicate()
	tubo_pasillo.height = 71.5
	for z: float in [-8.8, -8.6]:
		var t := o.malla("Muebles", tubo_pasillo, load("res://sombreadores/hierro.tres"), w(0, z, 3.05), 0.0, "Tuberia")
		t.rotation_degrees.z = 90.0
	M.call("ladrillos", -0.9, -13.2, 5.0); M.call("lenera", -3.4, -13.5, 0.0); M.call("cajon", -1.0, -9.8, 12.0); M.call("barril", -8.4, -9.7)


func _escondites() -> void:
	# [x, z, giro]: el armario mira hacia su +Z
	for a: Array in [[-10.5, -5.6, -90.0], [-5.75, -6.2, 90.0], [12.7, -3.2, -90.0], [21.75, -4.3, -90.0], [-4.3, 2.0, -90.0], [9.7, 3.4, -90.0], [-21.75, -8.0, 90.0], [2.5, -8.75, 0.0], [-13.0, -8.75, 0.0], [-17.3, 3.9, -90.0], [18.75, 1.4, -90.0]]:
		var p := w(a[0], a[1])
		o.mueble("armario", "Escondites", p, a[2])
		var i := o.interactuable("Escondites", p + Vector3(0, 1.1, 0), Vector3(1.55, 2.1, 0.72), {"tipo": 3, "texto": "Esconderse", "se_recoge": false, "giro": a[2]}, "Escondite")
		o.punto(i, Vector3(0, -1.1, 0.12), 180.0, "Dentro")


func _trama() -> void:
	o.ambiente("ambiente_4", -15.0)
	o.ambiente("cueva", -14.0)
	o.sonido("Sonido", w(2.4, -4.5, 1), "goteo", 0.0, 16.0, &"Interior")
	o.sonido("Sonido", w(-14, -8, 2), "goteo", -2.0, 16.0, &"Interior")
	var g := o.sonido("Sucesos", w(-6.6, -12.6, 1.2), "maquinas", 2.0, 34.0, &"Interior")
	g.name = "Generador"
	g.autoplay = false
	var ra := o.sonido("Sucesos", w(10.5, 4.5, 0.4), "radio", 0.0, 22.0, &"Interior")
	ra.name = "Radio"
	ra.autoplay = false
	# notas, pilas y fusibles
	o.nota("parte_de_enfermeria", w(-20.0, 3.35, 0.765), 200.0)
	o.nota("nota_del_electricista", w(-2.2, 4.75, 0.775), 80.0)
	o.nota("ultima_carta_de_clara", w(-2.6, -11.0, 0.52), 15.0)
	o.mueble("cajon", "Muebles", w(-2.6, -11.0), 8.0)
	for p: Array in [[-13.75, 1.9, 0.02], [7.0, 3.35, 0.765], [15.35, -5.2, 0.775]]:
		o.recogible("pilas", w(p[0], p[1], p[2] + 0.03), 30.0, "Coger las pilas", {}, 0.4)
	o.recogible("calmante", w(-21.4, 0.32, 0.88), 0.0, "Coger el calmante", {}, 0.35)
	for f: Array in [[9.9, -4.6, 0.53], [-15.0, -3.75, 0.53]]:
		o.recogible("fusible", w(f[0], f[1], f[2]), 20.0, "Coger el fusible", {}, 0.5).add_to_group("fusible", true)
	o.mueble("mesilla", "Muebles", w(-15.0, -3.75), 30.0)
	o.vela("Luces", w(9.75, -4.75, 0.5), 0.0, 1.0)
	o.vela("Luces", w(-15.15, -3.7, 0.5), 0.0, 1.0)
	o.vela("Luces", w(-2.35, -10.85, 0.5), 0.0, 1.0)
	# cuadro eléctrico
	var caja := BoxMesh.new()
	caja.size = Vector3(0.9, 1.2, 0.2)
	o.malla("Muebles", caja, load("res://sombreadores/chapa.tres"), w(-8.92, -11.3, 1.5), 90.0, "CuadroElectrico")
	var aviso := o.luz("Luces", w(-8.6, -11.3, 2.2), Color(1.0, 0.12, 0.06), 0.9, 4.0, false, "Piloto")
	aviso.set_script(load("res://guiones/bombilla.gd"))
	o.interactuable("Objetos", w(-8.8, -11.3, 1.5), Vector3(0.4, 1.3, 1.0), {"tipo": 2, "texto": "Cuadro eléctrico", "se_recoge": false}, "Cuadro")
	# ascensor
	var hoja := BoxMesh.new()
	hoja.size = Vector3(1.52, 2.45, 0.06)
	for l: float in [-1.0, 1.0]:
		var h := o.pon(AnimatableBody3D.new(), "Ascensor", w(21, -9) + Vector3(l * 0.755, 1.225, 0), 0.0, "HojaIzquierda" if l < 0 else "HojaDerecha")
		h.sync_to_physics = false
		o.malla(h, hoja, load("res://sombreadores/hierro.tres"))
		var c := CollisionShape3D.new()
		c.shape = BoxShape3D.new()
		c.shape.size = hoja.size
		o.pon(c, h)
	var a := o.interactuable("Objetos", w(19.55, -8.88, 1.2), Vector3(0.35, 0.45, 0.25), {"tipo": 2, "texto": "Llamar al ascensor", "se_recoge": false}, "Ascensor")
	var placa := BoxMesh.new()
	placa.size = Vector3(0.16, 0.26, 0.04)
	o.malla(a, placa, load("res://sombreadores/chapa.tres"))
	var z := o.zona("cabina", w(21, -10.2, 1.2), Vector3(2.4, 2.2, 1.6))
	z.set_deferred("monitoring", false)
	# sucesos
	o.punto("Sucesos", w(0, 7.8, 1.2), 0.0, "Entrada")
	o.punto("Sucesos", w(-21.5, -1), 90.0, "FondoPasillo")
	o.punto("Sucesos", w(-14.2, -5.9, 0.8), 0.0, "Cama7")
	o.punto("Sucesos", w(-5.1, -3.1, 0.8), 0.0, "Cuna")
	o.punto("Sucesos", w(3, -8), 0.0, "Final")
	o.escena("res://modelos/bob/silla_ruedas.scn", "Sucesos", w(3.4, -8.0), 90.0, 1.0, "SillaSola")
	o.zona("pasillo", w(0, 0.6, 1.2), Vector3(3, 2.4, 0.8))
	o.zona("silla", w(-1, -6.4, 1.2), Vector3(3, 2.4, 0.8))
	o.zona("camas", w(-16, -4.6, 1.2), Vector3(16, 2.4, 1.0))
	o.zona("radio", w(12.5, 1.0, 1.2), Vector3(4, 2.4, 1.0))
	o.zona("quirofano", w(8.8, -3.2, 1.2), Vector3(8, 2.4, 0.8))
	o.zona("cajita", w(-3.5, -2.8, 1.2), Vector3(3, 2.4, 0.8))
	o.escena("res://aureus_fauna/rata_lod.tscn", "Fauna", w(-20.5, -7.4), 80.0)
	o.escena("res://aureus_fauna/rata_lod.tscn", "Fauna", w(-3.2, -10.2), 200.0)
	# marcas de arrastre en el suelo
	for d: Array in [[-12, -1.0, 90, 5.0], [8.6, -3.6, 15, 3.4], [1.0, -8.0, 90, 6.0], [-15.2, -4.6, 60, 3.0]]:
		var dec := Decal.new()
		dec.size = Vector3(0.9, 0.6, d[3])
		dec.texture_albedo = load("res://texturas/arrastre.png")
		dec.texture_orm = null
		dec.modulate = Color(0.75, 0.55, 0.5)
		dec.normal_fade = 0.6
		o.pon(dec, "Marcas", w(d[0], d[1], 0.0), d[2], "Arrastre")
