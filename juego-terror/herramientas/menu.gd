extends SceneTree
## Construye niveles/menu.tscn.   godot --path . -s herramientas/menu.gd

const Obra := preload("res://herramientas/obra.gd")


func _init() -> void:
	construir.call_deferred()


func construir() -> void:
	var o := Obra.new("Menu", "res://guiones/menu.gd", 4)
	o.entorno({"cielo": "cielo_bosque", "cielo_fuerza": 2.2, "niebla": 0.020, "niebla_color": Color(0.17, 0.21, 0.24), "niebla_luz": 1.0, "ambiente": Color(0.40, 0.48, 0.55), "ambiente_fuerza": 0.7, "volumen": 0.022, "exposicion": 1.5})
	o.luna(Color(0.62, 0.74, 0.90), 1.1, Vector3(-32, 40, 0))
	var alto := func(x: float, z: float) -> float: return 0.25 * sin(x * 0.21) * sin(z * 0.17) + maxf(0.0, absf(x) - 26.0) * 0.12
	var tinte := func(x: float, z: float) -> Color: return Color(smoothstep(3.0, 1.0, absf(x - 3.0 - sin(z * 0.12) * 2.0)), 0, 0)
	o.terreno(90.0, 90.0, 1.5, alto, tinte, "res://niveles/menu_terreno.res")
	o.escena("res://modelos/bob/iglesia.scn", "Edificios", Vector3(6, -0.1, -26), -14.0, 1.0, "Iglesia")
	o.luz("Edificios", Vector3(5.4, 3.5, -30), Color(1.0, 0.5, 0.22), 6.0, 16.0, true, "Resplandor").set_script(load("res://guiones/llama.gd"))
	for a: Array in [["seco_a", -6.5, -7, 1.0], ["retorcido", 15.5, -9, 0.7], ["oscuro_a", -17, -16, 1.0], ["oscuro_b", 22, -22, 1.0], ["seco_b", -11, -24, 1.0], ["oscuro_a", -24, -32, 1.1], ["cipres", 0.0, -14, 0.9], ["cipres", 13.6, -13.5, 0.9]]:
		o.escena("res://modelos/arboles/%s/%s_juego.tscn" % [a[0], a[0]], "Vegetacion", Vector3(a[1], alto.call(a[1], a[2]) - 0.1, a[2]), o.azar.randf() * 360, a[3])
	for l: Array in [["lapida_a", 0.2, 1.5, 8], ["lapida_b", 6.3, 0.4, -9], ["cruz_madera", 8.4, 3.2, 14], ["lapida_a", 9.6, -3.4, -4], ["lapida_b", -2.6, -4.5, 6], ["cruz_madera", -1.0, 4.2, -20]]:
		var n := o.escena("res://modelos/bob/%s.scn" % l[0], "Adornos", Vector3(l[1], alto.call(l[1], l[2]) - 0.05, l[2]), l[3])
		n.rotation_degrees.z = o.azar.randf_range(-7, 7)
	o.vela("Adornos", Vector3(0.7, 0.05, 2.3), 0.0, 1.4)
	var sitios := []
	for i in 130:
		var x := o.azar.randf_range(-24, 26)
		var z := o.azar.randf_range(-22, 9)
		if absf(x - 3.0 - sin(z * 0.12) * 2.0) > 2.6 and not (x > -9 and x < 14 and z < -11):
			sitios.append(Vector3(x, alto.call(x, z), z))
	o.matas("hierba", sitios, 15.0, 50.0, Vector2(0.35, 0.9))
	o.niebla(Vector3(3, 1.4, -8), Vector3(60, 3.6, 44), 0.2)
	var c := Camera3D.new()
	c.fov = 52.0
	c.far = 300.0
	c.current = true
	o.pon(c, o.raiz, Vector3(1.4, 1.35, 10.5), 0.0, "Camara")
	c.rotation_degrees = Vector3(7.5, -3, 0)
	o.enlutada([])
	o.punto("Sucesos", Vector3(4.6, 0, -9), -12.0, "Aparicion")
	o.guardar("res://niveles/menu.tscn")
	quit()
