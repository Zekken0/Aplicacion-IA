extends SceneTree
## Construye niveles/pueblo.tscn.   godot --path . -s herramientas/pueblo.gd   (con ventana: sin ella no se guardan las matas)

const Obra := preload("res://herramientas/obra.gd")
const LADO := 150.0
const IGLESIA := Vector3(2.0, 0, -42)
const CEMENTERIO := Rect2(24, -52, 24, 30) # x, z, ancho, largo
const PORTON := Vector3(-50, 0, -26)
const CALLES := [Vector2(0, 62), Vector2(0, 6), Vector2(0, 6), Vector2(2, -27), Vector2(0, -4), Vector2(-24, -26), Vector2(-24, -26), Vector2(-52, -26), Vector2(4, -4), Vector2(25, -34), Vector2(0, 28), Vector2(-26, 32), Vector2(0, 30), Vector2(26, 27)]

var o: Obra
var ruido := FastNoiseLite.new()


func calle(p: Vector2) -> float:
	var d := 1e9
	for i in range(0, CALLES.size(), 2):
		d = minf(d, p.distance_to(Geometry2D.get_closest_point_to_segment(p, CALLES[i], CALLES[i + 1])))
	return minf(d, maxf(0.0, p.distance_to(Vector2(0, 0)) - 7.0))


func alto(x: float, z: float) -> float:
	var r := maxf(absf(x), absf(z))
	var h := ruido.get_noise_2d(x * 2.0, z * 2.0) * 0.10
	h += maxf(0.0, r - 55.0) * 0.55 * (0.8 + 0.7 * ruido.get_noise_2d(x, z))
	if absf(x) < 7.0 and z > 50.0:
		h *= smoothstep(3.0, 7.0, absf(x))
	if absf(z + 26.0) < 6.0 and x < -45.0:
		h *= smoothstep(2.5, 6.0, absf(z + 26.0))
	return h


func en_suelo(x: float, z: float, dy := 0.0) -> Vector3:
	return Vector3(x, alto(x, z) + dy, z)


func tinte(x: float, z: float) -> Color:
	var p := Vector2(x, z)
	var d := calle(p)
	var barro := smoothstep(6.0, 2.0, d) * 0.9
	if CEMENTERIO.grow(-1).has_point(p):
		barro = 0.45
	var emp := smoothstep(3.0, 1.6, d)
	if Rect2(IGLESIA.x - 5.2, IGLESIA.z - 18, 10.4, 33).has_point(p):
		emp = 1.0
		barro = 1.0
	return Color(barro, emp, 0)


func en(pos: Vector3, giro: float, l: Vector3) -> Vector3:
	return pos + l.rotated(Vector3.UP, deg_to_rad(giro))


func _init() -> void:
	construir.call_deferred()


func construir() -> void:
	ruido.seed = 5
	ruido.frequency = 0.03
	o = Obra.new("Pueblo", "res://guiones/pueblo.gd", 23)
	o.entorno({"cielo": "cielo_pueblo", "cielo_fuerza": 1.3, "niebla": 0.026, "niebla_color": Color(0.17, 0.20, 0.22), "niebla_luz": 0.85, "ambiente": Color(0.42, 0.48, 0.53), "ambiente_fuerza": 0.80, "volumen": 0.018, "exposicion": 1.5})
	o.luna(Color(0.62, 0.72, 0.86), 0.95, Vector3(-34, -36, 0))
	o.terreno(LADO, LADO, 1.5, alto, tinte, "res://niveles/pueblo_terreno.res")
	o.propiedades.calles = PackedVector2Array(CALLES)
	_casas()
	_iglesia()
	_cementerio()
	_verjas()
	_calle()
	_vegetacion()
	_sucesos()
	# límites
	for l: float in [-1.0, 1.0]:
		o.caja_solida("Limites", Vector3(l * 60, 10, 0), Vector3(1, 50, LADO), "Limite")
		o.caja_solida("Limites", Vector3(0, 10, l * 62), Vector3(LADO, 50, 1), "Limite")
	root.add_child(o.raiz)
	await physics_frame
	o.navegar(AABB(Vector3(-56, -1, -60), Vector3(112, 4.5, 118)), "res://niveles/pueblo_navegacion.res")
	root.remove_child(o.raiz)
	o.jugador(Vector3(0, 0.1, 56), 0.0, "tierra")
	o.enlutada([Vector3(0, 0, 40), Vector3(0, 0, 20), Vector3(0, 0, 3), Vector3(-6, 0, -8), Vector3(8, 0, -12), Vector3(2, 0, -24), Vector3(2, 0, -36), Vector3(-22, 0, -25), Vector3(-40, 0, -26), Vector3(22, 0, -30), Vector3(36, 0, -30), Vector3(36, 0, -46), Vector3(-22, 0, 31), Vector3(22, 0, 28), Vector3(-34, 0, 4), Vector3(34, 0, 4)])
	o.guardar("res://niveles/pueblo.tscn")
	quit()


func _casas() -> void:
	for c: Array in [
		["piedra_a", Vector3(-13.5, 0, 45), 90], ["ruina_a", Vector3(14.5, 0, 43), -90],
		["caseron_a", Vector3(-15.0, 0, 16), 90], ["derrumbada_a", Vector3(15.5, 0, 13), -90],
		["quemada", Vector3(-19.5, 0, -8), 90], ["caseron_b", Vector3(20, 0, -9), -90],
		["derrumbada_b", Vector3(-33, 0, 40), 180], ["ruina_b", Vector3(33, 0, 36), 180],
		["piedra_b", Vector3(-38, 0, 16), 90], ["cabana", Vector3(39, 0, 12), -90],
	]:
		o.edificio(c[0], c[1], c[2])
	for e: Array in [[10.5, 30, 40], [-11, 1.5, 100], [21, 22, 10], [-8, -17, 60], [9.8, 21.5, 0], [-27, 1, 30], [-9.5, 36.5, 140], [27, 40, 20]]:
		o.mueble("cescombros", "Escombros", en_suelo(e[0], e[1], -0.05), e[2], o.azar.randf_range(0.7, 1.15))


func _iglesia() -> void:
	o.escena("res://modelos/bob/iglesia.scn", "Edificios", IGLESIA, 0.0, 1.0, "Iglesia")
	for i in 4:
		for l: float in [-1.0, 1.0]:
			if (i == 1 and l > 0) or (i == 3 and l < 0):
				continue
			var b := o.mueble("banco", "Iglesia", IGLESIA + Vector3(l * 2.3 + o.azar.randf_range(-0.2, 0.2), 0.02, 7.0 - i * 2.7), o.azar.randf_range(-9, 9))
			b.scale = Vector3(1.9, 1.1, 1.1)
	var volcado := o.mueble("banco", "Iglesia", IGLESIA + Vector3(2.7, 0.3, 4.1), 38.0)
	volcado.scale = Vector3(1.9, 1.1, 1.1)
	volcado.rotation_degrees.x = 82.0
	o.mueble("cescombros", "Iglesia", IGLESIA + Vector3(2.8, -0.05, -2.2), 20.0)
	o.mueble("cescombros", "Iglesia", IGLESIA + Vector3(-3.1, -0.05, 0.4), 110.0, 0.8)
	for v: Array in [[-1.05, 1.49, -14.3], [1.1, 1.49, -14.5], [-2.7, 0.3, -13.2], [2.75, 0.3, -13.0], [-2.4, 0.3, -12.7]]:
		o.vela("Iglesia", IGLESIA + Vector3(v[0], v[1], v[2]), o.azar.randf() * 90, 1.3)
	o.luz("Iglesia", IGLESIA + Vector3(0, 3.2, -13.2), Color(1.0, 0.6, 0.3), 1.3, 11.0, true, "Resplandor").set_script(load("res://guiones/llama.gd"))
	o.nota("diario_del_parroco", IGLESIA + Vector3(-2.2, 0.56, 7.0), 20.0)
	# altar con dos huecos, la losa y la llave
	var a := o.interactuable("Objetos", IGLESIA + Vector3(0, 1.6, -14.1), Vector3(1.7, 0.5, 1.0), {"tipo": 2, "texto": "Examinar el altar", "se_recoge": false}, "Altar")
	for h: Array in [["Cruz", "crucifijo_de_plata", -0.4], ["Medalla", "medalla_de_clara", 0.4]]:
		var m: Node3D = load("res://lumbre/modelos/%s.glb" % h[1]).instantiate()
		o.pon(m, a, Vector3(h[2], -0.08, 0.1), 0.0, h[0])
		m.scale = Vector3.ONE * 0.35
		m.hide()
	var losa := BoxMesh.new()
	losa.size = Vector3(0.9, 0.12, 0.7)
	o.malla("Objetos", losa, load("res://sombreadores/piedra.tres"), IGLESIA + Vector3(0, 0.36, -12.9), 0.0, "Losa")
	var hueco := BoxMesh.new()
	hueco.size = Vector3(0.7, 0.02, 0.5)
	var negro := StandardMaterial3D.new()
	negro.albedo_color = Color(0.01, 0.01, 0.01)
	o.malla("Objetos", hueco, negro, IGLESIA + Vector3(0, 0.305, -12.9), 0.0, "Hueco")
	o.recogible("llave_del_sanatorio", IGLESIA + Vector3(0, 0.36, -12.9), 30.0, "Coger la llave", {}, 0.6)
	for c: Array in [[-6.8, 15.4, -29.2], [4.0, 9.7, -44.0], [-2.6, 9.7, -38.0]]:
		o.escena("res://aureus_fauna/cuervo_lod.tscn", "Fauna", Vector3(c[0], c[1], c[2]), o.azar.randf() * 360)


func _cementerio() -> void:
	var r := CEMENTERIO
	var x := r.position.x
	while x < r.end.x - 0.1:
		for z: float in [r.position.y, r.end.y]:
			o.escena("res://modelos/bob/verja.scn", "Verjas", en_suelo(x + 1.5, z, -0.1), o.azar.randf_range(-3, 3))
		x += 3.0
	var z := r.position.y
	while z < r.end.y - 0.1:
		if absf(z - (-37)) > 2.5:
			o.escena("res://modelos/bob/verja.scn", "Verjas", en_suelo(r.position.x, z + 1.5, -0.1), 90.0 + o.azar.randf_range(-3, 3))
		o.escena("res://modelos/bob/verja.scn", "Verjas", en_suelo(r.end.x, z + 1.5, -0.1), 90.0)
		z += 3.0
	for j in 5:
		for i in 4:
			var p := Vector2(29.0 + i * 5.0 + o.azar.randf_range(-0.5, 0.5), -48.5 + j * 5.4 + o.azar.randf_range(-0.6, 0.6))
			if (i == 2 and j == 1) or o.azar.randf() < 0.16:
				continue
			var t: String = ["lapida_a", "lapida_b", "lapida_a", "cruz_madera"][o.azar.randi() % 4]
			var l := o.escena("res://modelos/bob/%s.scn" % t, "Cementerio", en_suelo(p.x, p.y, -0.05), o.azar.randf_range(-8, 8))
			l.rotation_degrees.z = o.azar.randf_range(-5, 5)
			l.rotation_degrees.x = o.azar.randf_range(-6, 3)
	# la tumba abierta de Clara
	var tumba := en_suelo(39.0, -43.0)
	o.escena("res://modelos/bob/lapida_b.scn", "Cementerio", tumba, 4.0)
	var foso := BoxMesh.new()
	foso.size = Vector3(0.95, 0.04, 1.9)
	var tierra := StandardMaterial3D.new()
	tierra.albedo_color = Color(0.015, 0.011, 0.009)
	tierra.roughness = 1.0
	o.malla("Cementerio", foso, tierra, tumba + Vector3(1.6, 0.06, 1.2), 4.0, "Foso")
	o.mueble("rocas", "Cementerio", tumba + Vector3(2.7, -0.12, 1.4), 80.0, 0.9)
	o.recogible("medalla_de_clara", tumba + Vector3(1.6, 0.14, 1.0), 10.0, "Coger la medalla", {"objetivo": "valdesombra:1"}, 0.45)
	o.nota("lapida_sin_nombre", tumba + Vector3(0, 0.18, 1.2), -8.0)
	o.vela("Cementerio", tumba + Vector3(0.62, 0.02, 0.4), 30.0, 1.0)
	o.vela("Cementerio", tumba + Vector3(-0.62, 0.02, 0.6), 80.0, 0.8)
	for c: Array in [[27, -26], [27, -49], [46, -49], [46, -26], [36, -50], [22, -40], [22, -32], [46, -38]]:
		o.escena("res://modelos/arboles/cipres/cipres_juego.tscn", "Vegetacion", en_suelo(c[0], c[1], -0.1), o.azar.randf() * 360, o.azar.randf_range(0.85, 1.15))


func _verjas() -> void:
	# el portón del sanatorio, al oeste
	var y := alto(PORTON.x, PORTON.z)
	for l: float in [-1.0, 1.0]:
		var pilar := BoxMesh.new()
		pilar.size = Vector3(1.0, 4.2, 1.0)
		o.malla("Verjas", pilar, load("res://sombreadores/ladrillo.tres"), Vector3(PORTON.x, y + 1.9, PORTON.z + l * 3.5), 0.0, "Pilar")
		o.caja_solida("Verjas", Vector3(PORTON.x, y + 1.9, PORTON.z + l * 3.5), Vector3(1, 4.2, 1), "PilarSolido")
		var b := o.pon(Node3D.new(), "Verjas", Vector3(PORTON.x, y, PORTON.z + l * 2.95), 90.0, "HojaDerecha" if l < 0 else "HojaIzquierda")
		var hoja := o.escena("res://modelos/bob/verja.scn", b, Vector3(l * 1.46, 0.02, 0), 0.0)
		hoja.scale.y = 1.25
		for i in 9:
			var z := PORTON.z + l * (5.5 + i * 3.0)
			if absf(z) < 58:
				o.escena("res://modelos/bob/verja.scn", "Verjas", en_suelo(PORTON.x, z, -0.15), 90.0)
		var f := o.luz("Luces", Vector3(PORTON.x + 0.7, y + 3.5, PORTON.z + l * 3.5), Color(1.0, 0.75, 0.45), 1.8, 10.0, l > 0, "Farol")
		f.set_script(load("res://guiones/bombilla.gd"))
		o.mueble("aplique", "Verjas", Vector3(PORTON.x + 0.58, y + 3.2, PORTON.z + l * 3.5), 90.0, 1.5)
	o.interactuable("Objetos", PORTON + Vector3(0, y + 1.2, 0), Vector3(0.5, 1.3, 1.4), {"tipo": 2, "texto": "Abrir el portón", "se_recoge": false}, "Porton")
	o.caja_solida("Limites", PORTON + Vector3(-3.5, 5, 0), Vector3(0.5, 14, 60), "TrasElPorton")
	# por donde se entró
	for l: float in [-1.0, 1.0]:
		for i in 5:
			o.escena("res://modelos/bob/verja.scn", "Verjas", en_suelo(l * (1.5 + i * 3.0), 60.0, -0.1), 0.0)


func _calle() -> void:
	o.mueble("pozo", "Calle", en_suelo(0, 0, -0.02), 25.0)
	o.sonido("Calle", Vector3(0, 0.4, 0), "goteo", -4.0, 12.0)
	o.mueble("letrero", "Calle", en_suelo(4.4, 4.6), -35.0)
	o.nota("bando_municipal", en(en_suelo(4.4, 4.6), -35.0, Vector3(0, 1.55, 0.09)), -35.0, "Leer el bando", true)
	for d: Array in [
		["carro", -5.2, 5.6, 62], ["barril", -5.9, 24.5, 0], ["barril", -6.4, 25.3, 40], ["cajon", -5.7, 26.1, 15], ["cajon", 6.6, 36.5, -20], ["sacos", 6.9, 35.3, 30],
		["bancojardin", -6.6, -3.8, 60], ["bancojardin", 6.9, 1.5, -80], ["bici", 6.3, 50.2, 75], ["maleta", 1.9, 49.4, 20], ["maleta", 2.6, 48.7, 95],
		["farola", -3.4, 34, 0], ["farola", 3.4, 22, 0], ["farola", -3.4, 9.5, 0], ["farola", 5.6, -7.6, 0], ["farola", -22, -22.7, 0],
		["cercarota", -8.7, 32.5, 90], ["cercarota", 8.9, 31.5, 86], ["cercarota", -27, 24, 4], ["cercarota", 27.5, 24, -3], ["cercarota", -30, 6, 80],
		["paja", 27, 19, 20], ["paja", 27.6, 18.3, 70], ["ladrillos", 8.8, 5.0, 12], ["escaleramano", -9.4, 9.0, 90], ["lenera", 32.5, 7.0, -90],
		["troncocaido", -31, -18, 30], ["rocas", -36, -32, 0], ["rocas", 13, -22, 50], ["cuna", -3.2, 41.0, 28], ["cajon", -21.2, -20.6, 33], ["buzonpie", 5.6, 28.6, -90],
	]:
		o.mueble(d[0], "Calle", en_suelo(d[1], d[2], -0.03), d[3])
	for l: Array in [[3.4, 22, 1.6, true], [5.6, -7.6, 1.2, false]]:
		o.luz("Luces", en_suelo(l[0], l[1], 2.25), Color(1.0, 0.74, 0.42), l[2], 11.0, l[3], "Farola").set_script(load("res://guiones/bombilla.gd"))
	o.escena("res://modelos/bob/silla_ruedas.scn", "Calle", en_suelo(-30, -25.2, 0.0), 70.0)
	o.recogible("pilas", en_suelo(-5.7, 26.1, 0.53), 0.0, "Coger las pilas", {}, 0.4)
	o.recogible("pilas", en_suelo(-21.2, -20.6, 0.53), 40.0, "Coger las pilas", {}, 0.4)
	var plano := o.nota("bando_municipal", en_suelo(6.6, 36.5, 0.53), 25.0, "Mirar el plano")
	plano.name = "Plano"
	plano.tipo = 2
	o.recogible("calmante", en_suelo(32.8, 7.2, 1.62), 0.0, "Coger el calmante", {}, 0.35)
	# crucifijo, en la mesa de la cocina del caserón
	var k := Vector3(-15.0, 0, 16)
	o.recogible("crucifijo_de_plata", en(k, 90, Vector3(-3.5, 0.94, 2.1)), 40.0, "Coger el crucifijo", {"objetivo": "valdesombra:0"}, 0.45)
	o.vela("Luces", en(k, 90, Vector3(-4.2, 0.91, 2.15)), 0.0, 1.2)
	# página arrancada, clavada en una puerta de la casa derrumbada
	o.nota("pagina_arrancada", en_suelo(8.8, 5.0, 1.07), 25.0)
	o.vela("Calle", en_suelo(8.95, 5.35, 1.05), 10.0, 0.9)


func _vegetacion() -> void:
	for a: Array in [["retorcido", -9, -14, 0.62], ["seco_a", 11.5, -2.5, 0.85], ["seco_b", -8.6, 27, 0.8], ["seco_a", 25, 5, 0.9], ["oscuro_a", -29, -36, 0.9], ["seco_b", -43, -8, 1.0], ["oscuro_b", 11, -56, 0.8], ["seco_a", -12, -52, 1.0], ["retorcido", 50, -8, 0.7], ["oscuro_a", -46, 33, 0.9], ["oscuro_b", 47, 27, 0.9], ["seco_b", 24, 52, 1.0], ["seco_a", -24, 54, 1.0], ["seco_a", -37, -16, 0.9]]:
		o.escena("res://modelos/arboles/%s/%s_juego.tscn" % [a[0], a[0]], "Vegetacion", en_suelo(a[1], a[2], -0.12), o.azar.randf() * 360, a[3])
	for i in 46: # los de alrededor, fuera del pueblo
		var g := i * TAU / 46.0 + o.azar.randf_range(-0.05, 0.05)
		var p := Vector2(cos(g), sin(g)) * o.azar.randf_range(63, 72)
		p = p.clamp(Vector2(-66, -66), Vector2(66, 66))
		if absf(p.x) < 5 and p.y > 0:
			continue
		var t: String = ["oscuro_a", "oscuro_b", "seco_a"][o.azar.randi() % 3]
		o.escena("res://modelos/arboles/%s/%s_juego.tscn" % [t, t], "Vegetacion", en_suelo(p.x, p.y, -0.2), o.azar.randf() * 360, o.azar.randf_range(0.85, 1.25))
	var casas: Array = o.grupo("Edificios").get_children().map(func(n: Node3D) -> Vector2: return Vector2(n.position.x, n.position.z))
	for d: Array in [["hierba", 420, 3.0, 32.0, Vector2(0.3, 0.85)], ["matorral", 90, 3.6, 42.0, Vector2(0.6, 1.2)], ["maleza", 60, 3.4, 36.0, Vector2(0.5, 0.9)], ["helecho", 160, 3.2, 22.0, Vector2(0.9, 1.7)]]:
		var L := []
		while L.size() < d[1]:
			var p := Vector2(o.azar.randf_range(-58, 58), o.azar.randf_range(-60, 58))
			if calle(p) < d[2] or casas.any(func(c: Vector2) -> bool: return absf(c.x - p.x) < 8.0 and absf(c.y - p.y) < 8.0) or Rect2(IGLESIA.x - 12, IGLESIA.z - 19, 19, 34).has_point(p):
				continue
			L.append(en_suelo(p.x, p.y, -0.03))
		o.matas(d[0], L, 15.0, d[3], d[4])


func _sucesos() -> void:
	o.ambiente("viento", -13.0)
	o.ambiente("ambiente_2", -17.0)
	for n: Array in [[0, 40], [0, 5], [0, -20], [-35, -26], [36, -38], [-30, 30], [30, 25]]:
		o.niebla(Vector3(n[0], 1.3, n[1]), Vector3(34, 3.2, 32), 0.15)
	o.zona("plaza", Vector3(0, 1.5, 13), Vector3(12, 4, 2))
	o.zona("cementerio", Vector3(27, 1.5, -36), Vector3(3, 4, 8))
	o.zona("iglesia", IGLESIA + Vector3(0, 1.5, 9), Vector3(8, 4, 3))
	o.zona("quemada", Vector3(-14, 1.5, -11), Vector3(5, 4, 8))
	o.zona("porton", Vector3(-44, 1.5, -26), Vector3(3, 4, 8))
	o.punto("Sucesos", IGLESIA + Vector3(0, 0, 13.6), 0.0, "PuertaIglesia")
	o.punto("Sucesos", IGLESIA + Vector3(-8, 18, 10.4), 0.0, "Campana")
	o.punto("Sucesos", Vector3(40, 0.5, -42), 0.0, "Tumba")
	o.punto("Sucesos", Vector3(2, 0.1, -26), 0.0, "Salida1")
	o.punto("Sucesos", Vector3(-22, 0.1, -25), 0.0, "Salida2")
	o.punto("Sucesos", Vector3(22, 0.1, -30), 0.0, "Persecucion")
	var l := o.luna(Color(0.75, 0.85, 1.0), 0.0, Vector3(-50, 70, 0))
	l.name = "Relampago"
	l.get_parent().remove_child(l)
	o.pon(l, "Sucesos", Vector3.ZERO, 0.0, "Relampago")
	l.rotation_degrees = Vector3(-50, 70, 0)
	l.shadow_enabled = false
	l.light_volumetric_fog_energy = 0.4
