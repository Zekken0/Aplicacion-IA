extends SceneTree
## Construye niveles/bosque.tscn.   godot --path . -s herramientas/bosque.gd

const Obra := preload("res://herramientas/obra.gd")
const ANCHO := 120.0
const LARGO := 232.0
const CABANA := Vector3(24, 0, 8)

var o: Obra
var ruido := FastNoiseLite.new()


func camino(z: float) -> float:
	return 9.0 * sin(z * 0.033 + 0.4) + 3.5 * sin(z * 0.081)


func senda(p: Vector2) -> float: # distancia a la vereda de la cabaña
	return p.distance_to(Geometry2D.get_closest_point_to_segment(p, Vector2(camino(14), 14), Vector2(CABANA.x - 6, CABANA.z)))


func alto(x: float, z: float) -> float:
	var d := absf(x - camino(z))
	var h := ruido.get_noise_2d(x, z) * 0.5 + ruido.get_noise_2d(x * 3.1, z * 3.1) * 0.12
	var orilla := maxf(0.0, d - 7.0) * 0.16 + maxf(0.0, d - 24.0) * 0.55
	orilla += maxf(0.0, absf(z) - 103.0) * 0.9
	h = h * smoothstep(0.5, 5.0, d) + orilla * (0.8 + 0.5 * ruido.get_noise_2d(x * 0.7, z * 0.7)) - 0.10 * smoothstep(2.0, 0.6, d)
	var c := Vector2(x, z).distance_to(Vector2(CABANA.x, CABANA.z))
	h = lerpf(1.15, h, smoothstep(9.0, 15.0, c))
	var s := senda(Vector2(x, z))
	if x > camino(z) and x < CABANA.x:
		var t := clampf((x - camino(z)) / (CABANA.x - 8.0 - camino(z)), 0.0, 1.0)
		h = lerpf(1.15 * smoothstep(0.0, 1.0, t), h, smoothstep(1.2, 4.0, s))
	return h


func en_suelo(x: float, z: float, dy := 0.0) -> Vector3:
	return Vector3(x, alto(x, z) + dy, z)


func tinte(x: float, z: float) -> Color:
	var d := absf(x - camino(z))
	var c := smoothstep(2.9, 1.2, d)
	c = maxf(c, smoothstep(1.9, 0.6, senda(Vector2(x, z))) * 0.85)
	c = maxf(c, smoothstep(10.0, 5.0, Vector2(x, z).distance_to(Vector2(CABANA.x, CABANA.z))) * 0.6)
	return Color(c, 0, 0)


func _init() -> void:
	construir.call_deferred()


func construir() -> void:
	ruido.seed = 11
	ruido.frequency = 0.03
	o = Obra.new("Bosque", "res://guiones/bosque.gd", 11)
	o.entorno({"cielo": "cielo_bosque", "cielo_fuerza": 1.6, "niebla": 0.030, "niebla_color": Color(0.16, 0.20, 0.23), "niebla_luz": 0.85, "ambiente": Color(0.40, 0.48, 0.55), "ambiente_fuerza": 0.85, "volumen": 0.020, "exposicion": 1.5})
	o.luna(Color(0.60, 0.72, 0.88), 1.0, Vector3(-38, 28, 0))
	o.terreno(ANCHO, LARGO, 1.5, alto, tinte, "res://niveles/bosque_terreno.res")
	var linea := PackedVector2Array()
	for i in 53:
		var z := 104.0 - i * 4.0
		linea.append(Vector2(camino(z), z))
	o.propiedades.camino = linea
	_coche()
	_cabana()
	_verja()
	_adornos()
	_arboles()
	_plantas()
	_sucesos()
	for x: float in [-1.0, 1.0]:
		o.caja_solida("Limites", Vector3(x * (ANCHO / 2 - 4), 10, 0), Vector3(1, 50, LARGO), "Limite")
		o.caja_solida("Limites", Vector3(0, 10, x * 106.0), Vector3(ANCHO, 50, 1), "Limite")
	o.jugador(en_suelo(camino(92) + 1.2, 91.0, 0.1), 0.0, "tierra")
	o.enlutada([])
	o.guardar("res://niveles/bosque.tscn")
	quit()


func _coche() -> void:
	var z := 96.0
	var x := camino(z) + 2.7
	var c := o.escena("res://modelos/bob/coche.scn", "Coche", en_suelo(x, z, 0.02), 152.0)
	c.rotation_degrees.z = 3.5
	o.escena("res://modelos/arboles/oscuro_a/oscuro_a_juego.tscn", "Vegetacion", en_suelo(x + 1.55, z - 2.3), 40.0)
	for l: float in [-0.48, 0.48]:
		var f := SpotLight3D.new()
		f.light_color = Color(1.0, 0.82, 0.55)
		f.light_energy = 3.2 if l < 0 else 0.7
		f.spot_range = 17.0
		f.spot_angle = 30.0
		f.shadow_enabled = l < 0
		f.light_volumetric_fog_energy = 1.4
		o.pon(f, c, Vector3(l, 0.66, 2.02), 180.0, "Faro")
		f.rotation_degrees.x = -4.0
		if l < 0:
			f.set_script(load("res://guiones/bombilla.gd"))
			f.corte = 0.06
	o.niebla(en_suelo(x, z - 2.5, 1.6), Vector3(5, 3, 5), 0.4)
	var lin := o.recogible("linterna", c.position + Vector3(-0.42, 0.98, -0.75), 40.0, "Coger la linterna", {"objetivo": "el_camino:0"}, 0.42)
	lin.rotation_degrees.x = -8.0
	o.nota("carta_de_clara", c.position + Vector3(-0.15, 0.95, -1.15), -20.0, "La carta de Clara")
	for i in 3:
		o.mueble("troncocaido", "Adornos", en_suelo(camino(102) - 3.0 + i * 3.0, 101.5 + (i % 2) * 0.8), 8.0 + i * 11.0)


func _cabana() -> void:
	o.edificio("cabana", en_suelo(CABANA.x, CABANA.z, 0.0), -90.0)
	o.luz("Luces", en_suelo(CABANA.x, CABANA.z, 1.9), Color(1.0, 0.55, 0.25), 0.5, 6.0, false, "Rescoldo").set_script(load("res://guiones/llama.gd"))
	o.mueble("lenera", "Adornos", en_suelo(CABANA.x - 3.5, CABANA.z - 8.6), 0.0)
	o.mueble("tocon", "Adornos", en_suelo(CABANA.x - 8.3, CABANA.z + 5.2), 0.0)
	o.mueble("barril", "Adornos", en_suelo(CABANA.x - 6.6, CABANA.z - 5.0), 0.0)
	o.mueble("cajon", "Adornos", en_suelo(CABANA.x - 7.0, CABANA.z - 6.0), 24.0)


func _verja() -> void:
	var z := -94.0
	var x := camino(z)
	var y := alto(x, z)
	for l: float in [-1.0, 1.0]:
		var pilar := BoxMesh.new()
		pilar.size = Vector3(0.8, 3.4, 0.8)
		o.malla("Verja", pilar, load("res://sombreadores/piedra.tres"), Vector3(x + l * 3.45, y + 1.4, z), 0.0, "Pilar")
		o.caja_solida("Verja", Vector3(x + l * 3.45, y + 1.4, z), Vector3(0.8, 3.4, 0.8), "PilarSolido")
		var bisagra := o.pon(Node3D.new(), "Verja", Vector3(x + l * 3.0, y, z), 0.0, "HojaIzquierda" if l < 0 else "HojaDerecha")
		var hoja := o.escena("res://modelos/bob/verja.scn", bisagra, Vector3(-l * 1.48, 0.02, 0), 0.0)
		hoja.scale.y = 1.12
		for i in 7:
			var xx := x + l * (5.4 + i * 3.0)
			o.escena("res://modelos/bob/verja.scn", "Verja", Vector3(xx, alto(xx, z) - 0.15, z), 0.0)
	o.interactuable("Objetos", Vector3(x, y + 1.15, z), Vector3(1.4, 1.2, 0.5), {"tipo": 2, "texto": "Abrir la verja", "se_recoge": false}, "Verja")
	var cadena := TorusMesh.new()
	cadena.inner_radius = 0.035
	cadena.outer_radius = 0.06
	for i in 5:
		var e := o.malla("Verja", cadena, load("res://sombreadores/hierro.tres"), Vector3(x + sin(i * 1.7) * 0.05, y + 1.1 + i * 0.06, z + 0.05), i * 47.0, "Eslabon")
		e.rotation_degrees.x = 60.0 * (i % 2)
	o.mueble("letrero", "Adornos", en_suelo(x + 4.6, z + 2.4), -20.0)
	o.caja_solida("Limites", Vector3(x, y + 5, z - 3.2), Vector3(60, 14, 0.5), "TrasLaVerja")


func _adornos() -> void:
	# Cruces en la cuneta: cada vez más juntas según se acerca el pueblo
	var z := 60.0
	var lado := 1.0
	while z > -90.0:
		var x := camino(z) + lado * o.azar.randf_range(3.3, 4.6)
		if absf(z - 14.0) > 5.0:
			var c := o.escena("res://modelos/bob/cruz_madera.scn", "Adornos", en_suelo(x, z, -0.08), o.azar.randf_range(-35, 35), o.azar.randf_range(0.85, 1.2))
			c.rotation_degrees.z = o.azar.randf_range(-13, 13)
		z -= lerpf(6.0, 24.0, clampf((z + 90.0) / 150.0, 0, 1))
		lado = -lado
	# Un altar de velas a mitad de camino: alguien ha pasado por aquí
	var s := en_suelo(camino(-38) - 4.2, -38)
	o.escena("res://modelos/bob/lapida_b.scn", "Adornos", s, 70.0)
	for i in 5:
		var q := en_suelo(s.x + 0.9 + 0.35 * sin(i * 2.2), s.z - 0.8 + i * 0.42)
		if i % 2 == 0:
			o.vela("Adornos", q, i * 60.0, 0.75)
		else:
			o.mueble("velas", "Adornos", q, i * 60.0)
	for d: Array in [["cercarota", 74, 4.6, 88], ["cercarota", 70.6, 4.7, 92], ["cercarota", 40, -4.8, 95], ["tocon", 52, -5.4, 0], ["rocas", 66, -4.4, 30], ["rocas", 28, 5.6, 80], ["rocas", -14, -5.0, 10], ["troncocaido", -22, 5.4, 62], ["troncocaido", 47, 7.4, 20], ["carro", -66, 5.0, 24], ["cajon", -63.4, 5.9, 50], ["maleta", -62.4, 3.4, 75], ["rocas", -76, -4.7, 140], ["buzonpie", 17.0, 3.3, -70], ["farola", -86, -3.8, 0]]:
		o.mueble(d[0], "Adornos", en_suelo(camino(d[1]) + d[2], d[1], -0.04), d[3])
	var f := en_suelo(camino(-86) - 3.8, -86, 2.2)
	var l := o.luz("Luces", f, Color(1.0, 0.72, 0.4), 1.6, 11.0, true, "Farol")
	l.set_script(load("res://guiones/bombilla.gd"))


func _arboles() -> void:
	var tipos := ["oscuro_a", "oscuro_b", "seco_a", "seco_b", "retorcido", "oscuro_a"]
	var hechos: Array[Vector2] = []
	var intentos := 0
	while hechos.size() < 175 and intentos < 6000:
		intentos += 1
		var z := o.azar.randf_range(-104.0, 108.0)
		var d := 4.3 + absf(o.azar.randfn(0.0, 11.0))
		var x := camino(z) + d * (1 if o.azar.randf() < 0.5 else -1)
		var p := Vector2(x, z)
		if absf(x) > ANCHO / 2 - 5 or p.distance_to(Vector2(CABANA.x, CABANA.z)) < 11.0 or senda(p) < 2.6 or absf(z + 94.0) < 2.2 or (absf(z - 95) < 6 and d < 7):
			continue
		var t: String = tipos[o.azar.randi() % tipos.size()]
		var hueco := 6.5 if t == "retorcido" else 3.6
		if hechos.any(func(q: Vector2) -> bool: return q.distance_to(p) < hueco) or (t == "retorcido" and d < 7.0):
			continue
		hechos.append(p)
		var a := o.escena("res://modelos/arboles/%s/%s_juego.tscn" % [t, t], "Vegetacion", en_suelo(x, z, -0.12), o.azar.randf() * 360.0, o.azar.randf_range(0.8, 1.2))
		a.rotation_degrees.x = o.azar.randf_range(-3, 3)
	print("  árboles: ", hechos.size())


func _plantas() -> void:
	for d: Array in [["hierba", 620, 2.8, 8.0, 32.0, Vector2(0.35, 0.95)], ["matorral", 150, 4.0, 10.0, 42.0, Vector2(0.7, 1.4)], ["maleza", 90, 3.4, 8.0, 36.0, Vector2(0.5, 0.9)], ["helecho", 420, 3.0, 9.0, 24.0, Vector2(0.9, 1.9)]]:
		var L := []
		while L.size() < d[1]:
			var z := o.azar.randf_range(-105.0, 106.0)
			var x: float = camino(z) + (d[2] + absf(o.azar.randfn(0.0, d[3]))) * (1 if o.azar.randf() < 0.5 else -1)
			if absf(x) > ANCHO / 2 - 3 or senda(Vector2(x, z)) < 1.5 or Vector2(x, z).distance_to(Vector2(CABANA.x, CABANA.z)) < 7.5:
				continue
			L.append(en_suelo(x, z, -0.03))
		o.matas(d[0], L, 14.0, d[4], d[5])


func _sucesos() -> void:
	o.ambiente("bosque", -11.0)
	o.ambiente("brisa", -9.0)
	o.ambiente("ambiente_1", -19.0)
	for z: float in [78, 44, 10, -24, -58, -84]:
		o.niebla(en_suelo(camino(z), z, 1.3), Vector3(44, 3.4, 34), 0.16)
	o.zona("rama", en_suelo(camino(70), 70, 1), Vector3(14, 4, 2))
	o.zona("sombra", en_suelo(camino(46), 46, 1), Vector3(14, 4, 2))
	o.punto("Sucesos", en_suelo(camino(20), 20), 0.0, "SombraCamino")
	o.zona("cuervos", en_suelo(camino(-10), -10, 1), Vector3(14, 4, 2))
	o.punto("Sucesos", en_suelo(camino(-20) + 7, -20, 7), 0.0, "Cuervos")
	o.zona("aullido", en_suelo(camino(-44), -44, 1), Vector3(14, 4, 2))
	o.punto("Sucesos", en_suelo(-45, -80, 3), 0.0, "Lobo")
	o.zona("detras", en_suelo(camino(-62), -62, 1), Vector3(14, 4, 2))
	o.punto("Sucesos", en_suelo(camino(-80) - 6.5, -80), 25.0, "SombraArboles")
	o.punto("Sucesos", en_suelo(CABANA.x - 4.8, CABANA.z, 1.2), 0.0, "Puerta")
	# en la cabaña, sobre la mesa de la cocina
	var c := en_suelo(CABANA.x, CABANA.z)
	var en := func(x: float, y: float, z: float) -> Vector3: return c + Vector3(x, y, z).rotated(Vector3.UP, deg_to_rad(-90))
	o.recogible("llave_de_la_verja", en.call(-3.0, 0.93, -1.6), 20.0, "Coger la llave", {"objetivo": "el_camino:1"}, 0.5)
	o.nota("aviso_del_guarda", en.call(-3.05, 0.92, -2.15), 70.0)
	o.vela("Luces", en.call(-2.95, 0.91, -2.75), 0.0, 1.1)
	o.recogible("pilas", en.call(-1.3, 0.62, -0.1), 0.0, "Coger las pilas", {}, 0.4)
	o.mueble("cajon", "Adornos", en.call(-1.3, 0.1, -0.1), 14.0)
	o.recogible("pilas", en_suelo(camino(-63.4) + 5.9, -63.4, 0.55), 0.0, "Coger las pilas", {}, 0.5)
