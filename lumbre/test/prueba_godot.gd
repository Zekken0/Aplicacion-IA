extends SceneTree
# Comprueba juego.tscn dentro de Godot con la plantilla MMO exportada:
#   godot --path <proyecto> --script <ruta>/prueba_godot.gd
# Necesita pantalla: con --headless Godot no procesa el ratón y fallan esas comprobaciones.
# Con «-- <carpeta> [fondo.png]» guarda además capturas, sobre ese fondo.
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

## Centro de un control en la pantalla, también si está dentro de un panel 3D.
func centro(c: Control) -> Vector2:
	var p := c.get_global_rect().get_center()
	for panel in j._paneles.values():
		if panel.ventana.is_ancestor_of(c):
			return panel.a_pantalla(p)
	return p

func esperar(segundos: float) -> void:
	await create_timer(segundos).timeout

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
	var desde := centro(a)
	var hasta := centro(b)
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
	var foto := OS.get_cmdline_user_args()
	if foto.size() > 1:
		var fondo := TextureRect.new()
		fondo.texture = ImageTexture.create_from_image(Image.load_from_file(foto[1]))
		fondo.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		root.add_child(fondo)
	j = load("res://lumbre/juego.tscn").instantiate()
	root.add_child(j)
	await process_frame
	var usados: Array = []
	j.objeto_usado.connect(func(id): usados.append(id))
	if j.pantalla("inventario") == null:
		await captura("hud")
		for v in j._pantallas():
			if v.has_meta("ventana"):
				j.abrir(String(v.name))
				ok(paused == v.get_meta("pausa"), "la ventana pausa si se pide")
				j.elegir("mochila", 0)
				await esperar(0.6)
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
	await esperar(0.5)
	ok((j.abierta() == "inventario"), "la tecla I abre")
	var seccion: Control = j.pantalla("inventario_2")
	ok(seccion.visible and not j.pantalla("misiones").visible, "empieza en la primera sección")
	var mochila: Control = seccion.get_node("mochila")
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
	if j.contenedores.has("rapido"):
		i = j.contenedores.mochila.map(func(c): return c.get("id", "")).find("pocion_de_vida")
		var rapida: Control = j._pantallas()[0].get_node("barra_accion")
		await arrastrar(mochila.get_child(i), rapida.get_child(3))
		ok(j.casilla("rapido", 3).get("id", "") == "pocion_de_vida", "arrastrar de la ventana al HUD")
		await arrastrar(rapida.get_child(3), mochila.get_child(20))
		ok(j.casilla("mochila", 20).get("id", "") == "pocion_de_vida", "arrastrar del HUD a la ventana")
		j.mover("mochila", 20, "rapido", 0)
	j.elegir("equipo", 0)
	ok(seccion.get_node("detalle").text == "Yelmo de Vigía\n\nDefensa: 18", "detalle del objeto elegido")
	await captura("ventana")

	var boton: Control = j.pantalla("inventario").get_node("pestanas/pestana_misiones")
	await raton(centro(boton), true)
	await raton(centro(boton), false)
	ok(j.pantalla("misiones").visible and not seccion.visible, "cambiar de sección con clic")
	j.completar("la_fragua_apagada", 1)
	ok(not j.ficha_completa("la_fragua_apagada"), "misión a medias")
	await captura("misiones")
	j.completar("la_fragua_apagada")
	ok(j.ficha_completa("la_fragua_apagada"), "misión completa")
	await tecla(KEY_ESCAPE)
	ok(not (j.abierta() == "inventario"), "Escape cierra")
	await tecla(KEY_1)
	if j.contenedores.has("rapido"):
		ok(j.contar("pocion_de_vida") == 3, "la tecla 1 usa la barra rápida")
	j.abrir("historia")
	ok(j.pantalla("historia").visible, "abrir una sección por su nombre")
	j.cerrar()

	var camara := Camera3D.new()
	var personaje := Node3D.new()
	root.add_child(camara)
	root.add_child(personaje)
	personaje.position = Vector3(-2.5, 0, -6)
	j.seguir(personaje)
	j.abrir("inventario")
	await esperar(0.6)
	var fondo: Control = j.pantalla("inventario").get_node("fondo")
	var visto := centro(fondo).x - camara.unproject_position(personaje.position).x
	ok(visto > 200 and visto < 900, "la ventana 3D sale junto al personaje")
	await captura("personaje")
	personaje.free()
	await process_frame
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
