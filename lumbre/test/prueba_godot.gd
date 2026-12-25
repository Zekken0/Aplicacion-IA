extends SceneTree
# Comprueba juego.tscn dentro de Godot con la plantilla MMO exportada:
#   godot --path <proyecto> --script <ruta>/prueba_godot.gd
# Necesita pantalla: con --headless Godot no procesa el ratón y fallan esas comprobaciones.
# Con «-- <carpeta>» guarda además capturas.
var fallos := 0
var j: CanvasLayer

func ok(cond: bool, que: String) -> void:
	if not cond:
		fallos += 1
		printerr("FALLO: ", que)

func tecla(k: Key) -> void:
	for p in [true, false]:
		var e := InputEventKey.new()
		e.keycode = k
		e.pressed = p
		root.push_input(e)
	await process_frame

func raton(pos: Vector2, pulsado: bool) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = pulsado
	e.position = pos
	e.global_position = pos
	e.button_mask = MOUSE_BUTTON_MASK_LEFT if pulsado else 0
	root.push_input(e, true)
	await process_frame

func arrastrar(a: Control, b: Control) -> void:
	var desde := a.get_global_rect().get_center()
	var hasta := b.get_global_rect().get_center()
	await raton(desde, true)
	for i in 6:
		var m := InputEventMouseMotion.new()
		m.position = desde.lerp(hasta, (i + 1) / 6.0)
		m.global_position = m.position
		m.relative = (hasta - desde) / 6.0
		m.button_mask = MOUSE_BUTTON_MASK_LEFT
		root.push_input(m, true)
		await process_frame
	await raton(hasta, false)

func captura(nombre: String) -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty() or DisplayServer.get_name() == "headless":
		return
	for i in 3:
		await process_frame
	root.get_texture().get_image().save_png(args[0] + "/" + nombre + ".png")

func _initialize() -> void:
	root.size = Vector2i(1920, 1080)
	j = load("res://lumbre/juego.tscn").instantiate()
	root.add_child(j)
	await process_frame
	var usados: Array = []
	j.objeto_usado.connect(func(id): usados.append(id))
	if not j.has_node("inventario"):
		await captura("hud")
		for v in j._pantallas():
			if v.has_meta("ventana"):
				j.abrir(String(v.name))
				ok(paused == v.get_meta("pausa"), "la ventana pausa si se pide")
				j.elegir("mochila", 0)
				await captura("ventana")
				j.cerrar()
		ok(j.contar(j.contenedores.mochila[0].id) > 0, "empieza con objetos")
		print("genérico: ", fallos, " fallos")
		quit(fallos)
		return

	ok(j.contar("pocion_de_vida") == 5, "inventario inicial")
	ok(j.dar("pocion_de_vida", 17) == 0 and j.contar("pocion_de_vida") == 22, "dar")
	ok(j.contenedores.mochila.filter(func(c): return c.get("id") == "pocion_de_vida").size() == 2, "pilas de 20")
	ok(not j.quitar("pocion_de_vida", 99) and j.quitar("pocion_de_vida", 17) and j.contar("pocion_de_vida") == 5, "quitar")
	await captura("hud")

	await tecla(KEY_I)
	ok(j.get_node("inventario").visible, "la tecla I abre")
	var seccion := j.get_node("inventario/inventario_2")
	ok(seccion.visible and not j.get_node("inventario/misiones").visible, "empieza en la primera sección")
	var mochila := seccion.get_node("mochila")
	var i := 0
	while j.contenedores.mochila[i].id != "espada_del_alba":
		i += 1
	await arrastrar(mochila.get_child(i), seccion.get_node("equipo").get_child(5))
	ok(j.equipado("mano_derecha") == "espada_del_alba", "arrastrar para equipar")
	ok(j.total("ataque") == 86.0, "suma atributos")

	var usar := func(id): j.usar("mochila", j.contenedores.mochila.map(func(c): return c.get("id", "")).find(id))
	usar.call("escudo_de_roble")
	ok(j.equipado("mano_izquierda") == "escudo_de_roble", "equipar escudo")
	usar.call("hacha_de_guerra")
	ok(j.equipado("mano_derecha") == "hacha_de_guerra" and j.equipado("mano_izquierda") == "", "dos manos quita el escudo")
	ok(j.contar("escudo_de_roble") == 1 and j.contar("espada_del_alba") == 1, "no se pierde nada")
	usar.call("yelmo_de_vigia")
	var yelmo: Array = j.contenedores.duplicate(true).equipo
	ok(not j.mover("equipo", 0, "equipo", 1) and j.contenedores.equipo == yelmo, "un yelmo no va en el torso")
	usar.call("pocion_de_vida")
	ok(usados == ["pocion_de_vida"] and j.contar("pocion_de_vida") == 4, "consumir")
	j.mover("mochila", j.contenedores.mochila.map(func(c): return c.get("id", "")).find("pocion_de_vida"), "rapido", 0)
	j.elegir("equipo", 0)
	ok(seccion.get_node("detalle").text == "Yelmo de Vigía\n\nDefensa: 18", "detalle del objeto elegido")
	await captura("ventana")

	var boton: Control = j.get_node("inventario/pestanas/pestana_misiones")
	await raton(boton.get_global_rect().get_center(), true)
	await raton(boton.get_global_rect().get_center(), false)
	ok(j.get_node("inventario/misiones").visible and not seccion.visible, "cambiar de sección con clic")
	j.completar("la_fragua_apagada", 1)
	ok(not j.ficha_completa("la_fragua_apagada"), "misión a medias")
	await captura("misiones")
	j.completar("la_fragua_apagada")
	ok(j.ficha_completa("la_fragua_apagada"), "misión completa")
	await tecla(KEY_ESCAPE)
	ok(not j.get_node("inventario").visible, "Escape cierra")
	await tecla(KEY_1)
	ok(j.contar("pocion_de_vida") == 3, "la tecla 1 usa la barra rápida")
	j.abrir("historia")
	ok(j.get_node("inventario/historia").visible, "abrir una sección por su nombre")
	j.cerrar()

	var partida: Dictionary = JSON.parse_string(JSON.stringify(j.guardar_partida()))
	var antes: Dictionary = j.contenedores.duplicate(true)
	j.quitar("pocion_de_vida", 3)
	j.cargar_partida(partida)
	ok(j.contenedores == antes and j.ficha_completa("la_fragua_apagada"), "guardar y cargar")
	for n in 80:
		j.dar("baston_arcano")
	ok(j.dar("baston_arcano") == 1, "avisa si no cabe")
	ok(not j.mover("equipo", 5, "mochila", 99), "casilla inexistente")
	print("MMO: ", fallos, " fallos")
	quit(fallos)
