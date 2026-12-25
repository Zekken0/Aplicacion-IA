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

## Arrastra de una casilla a otra del maletín; con girar, pulsa R a mitad.
func en_maletin(vista: Control, de: Vector2, a: Vector2, girar: bool = false) -> void:
	var t: float = vista.lado + vista.separacion
	var desde := vista.global_position + (de + Vector2(0.5, 0.5)) * t
	var hasta := vista.global_position + (a + Vector2(0.5, 0.5)) * t
	await raton(desde, true)
	for i in 4:
		var m := InputEventMouseMotion.new()
		m.position = desde.lerp(hasta, (i + 1) / 4.0)
		m.global_position = m.position
		m.button_mask = MOUSE_BUTTON_MASK_LEFT
		root.push_input(m, true)
		await process_frame
		if girar and i == 1:
			await tecla(KEY_R)
	await captura("arrastre")
	await raton(hasta, false)

func probar_maletin() -> void:
	await tecla(KEY_TAB)
	await esperar(0.3)
	ok(j.abierta() != "" and paused, "Tab abre y pausa")
	var vista: Control = j._vistas_maletin(j)[0]
	ok(j.maletin.size() == 8, "caben todos los objetos")
	var cuchillo := func() -> Dictionary: return j.maletin.filter(func(c): return c.id == "cuchillo_de_campo")[0]
	var c: Dictionary = cuchillo.call()
	await en_maletin(vista, Vector2(c.x, c.y), Vector2(1, 4))
	c = cuchillo.call()
	ok(c.x == 1 and c.y == 4 and not c.girado, "arrastrar en el maletín")
	await en_maletin(vista, Vector2(1, 4), Vector2(4, 3), true)
	c = cuchillo.call()
	ok(c.girado and j.medidas(c) == Vector2i(1, 2), "girar mientras se arrastra")
	var antes: Dictionary = c.duplicate()
	await en_maletin(vista, Vector2(c.x, c.y), Vector2(-4, 1))
	ok(cuchillo.call() == antes, "fuera del maletín vuelve a su sitio")
	await raton(vista.global_position + (Vector2(c.x, c.y) + Vector2(0.5, 0.5)) * (vista.lado + vista.separacion), true)
	await raton(vista.global_position + (Vector2(c.x, c.y) + Vector2(0.5, 0.5)) * (vista.lado + vista.separacion), false)
	await tecla(KEY_4)
	ok(j.atajos.get("4", "") == "cuchillo_de_campo", "asignar atajo")
	var balas: int = j.contar("balas_de_9_mm")
	j.dar("balas_de_9_mm", 40)
	ok(j.contar("balas_de_9_mm") == balas + 40, "dar munición abre otra pila")
	await tecla(KEY_H)
	ok(j.contar("balas_de_9_mm") == balas + 40 and not cuchillo.call().girado, "ordenar no pierde nada")
	for i in j.maletin.size():
		ok(j.en_zona(Vector2i(j.maletin[i].x, j.maletin[i].y), j.medidas(j.maletin[i]), i).is_empty(), "nada se solapa")
	await tecla(KEY_E)
	ok(j.pantalla("objetivos").visible, "E cambia de sección")
	await tecla(KEY_Q)
	ok(not j.pantalla("objetivos").visible, "Q vuelve")
	var partida: Dictionary = JSON.parse_string(JSON.stringify(j.guardar_partida()))
	var copia: Array = j.maletin.duplicate(true)
	j.quitar("balas_de_9_mm", 60)
	j.cargar_partida(partida)
	ok(j.maletin == copia and j.atajos.has("4"), "guardar y cargar el maletín")
	await tecla(KEY_TAB)
	ok(j.abierta() == "" and not paused, "Tab cierra")
	var usado := [""]
	j.objeto_usado.connect(func(id): usado[0] = id)
	await tecla(KEY_4)
	ok(usado[0] == "cuchillo_de_campo", "el atajo saca el arma")
	for n in 60:
		j.dar("revolver_sepulcro")
	ok(j.dar("revolver_sepulcro") == 1, "avisa si no cabe")

func probar_aventura() -> void:
	var mundo := Node3D.new()
	root.add_child(mundo)
	for i in 60:
		var bloque := MeshInstance3D.new()
		var forma := BoxMesh.new()
		forma.size = Vector3(4 + i % 5, 2, 4 + i % 3)
		var pintura := StandardMaterial3D.new()
		pintura.albedo_color = Color.from_hsv(0.25 + (i % 7) * 0.04, 0.55, 0.65)
		pintura.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		bloque.mesh = forma
		bloque.material_override = pintura
		bloque.position = Vector3((i * 17) % 90 - 45, 0, (i * 29) % 90 - 45)
		mundo.add_child(bloque)
	var personaje := Node3D.new()
	mundo.add_child(personaje)
	personaje.rotation.y = 0.8
	j.seguir(personaje)
	await esperar(0.3)
	var mapa: Control = j._pantallas()[0].get_node("minimapa")
	ok(mapa._vista.world_3d == personaje.get_world_3d(), "el minimapa mira el mundo del jugador")
	j.poner("jugador.vida", 0.45)
	j.poner("jugador.vida.total", 14)
	ok(j._pantallas()[0].get_node("vida").segmentos == 14, "ampliar los corazones")
	await esperar(0.3)
	await captura("hud")
	j.anunciar("Bosque Susurrante", "Zona descubierta")
	await esperar(0.8)
	ok(j.pantalla("titulo_de_zona").modulate.a > 0.9, "aparece el título de zona")
	await captura("aviso")
	await tecla(KEY_TAB)
	await esperar(0.2)
	var armas: GridContainer = j.pantalla("armas").get_node("rejilla")
	ok(armas.is_visible_in_tree(), "el inventario abre en las armas")
	await raton(centro(armas.get_child(0)), true)
	await raton(centro(armas.get_child(0)), false)
	ok(j.casilla_elegida().id == "espada_del_vigia", "elegir con clic")
	await tecla(KEY_F)
	ok(j.equipado("mano_derecha") == "espada_del_vigia" and j.contar("espada_del_vigia") == 1, "equipar sin sacarla de la mochila")
	await esperar(0.3)
	await captura("ventana")
	j.usar("mochila", armas.get_parent().real(armas, 1))
	ok(j.equipado("mano_derecha") == "" and j.equipado("dos_manos") == "hacha_de_lenador", "dos manos quita la espada")
	await tecla(KEY_C)
	await tecla(KEY_C)
	var materiales: GridContainer = j.pantalla("materiales").get_node("rejilla")
	ok(materiales.is_visible_in_tree() and not armas.is_visible_in_tree(), "C cambia de categoría")
	ok(j.casilla("mochila", materiales.get_parent().real(materiales, 0)).id == "manzana_roja", "cada categoría filtra lo suyo")
	j.elegir("mochila", materiales.get_parent().real(materiales, 1))
	await esperar(0.3)
	await captura("materiales")
	for i in 30:
		j.dar("espada_del_vigia")
	ok(j.dar("espada_del_vigia") == 1 and j.dar("zafiro") == 0, "cada categoría tiene su espacio")
	var avisado := [""]
	j.boton_pulsado.connect(func(id): avisado[0] = id)
	await tecla(KEY_Q)
	var guardar: Control = j.pantalla("sistema").get_node("guardar")
	await raton(centro(guardar), true)
	await raton(centro(guardar), false)
	ok(avisado[0] == "guardar", "los botones propios avisan al juego")
	var partida: Dictionary = JSON.parse_string(JSON.stringify(j.guardar_partida()))
	j.puestos = {}
	j.cargar_partida(partida)
	ok(j.equipado("dos_manos") == "hacha_de_lenador", "guardar lo equipado")
	j.cerrar()
	mundo.free()
	await process_frame

func probar_reino() -> void:
	j.anunciar("Has conseguido un mapa", "Ábrelo desde el cuaderno", "mapa_enrollado")
	await esperar(0.8)
	await captura("aviso")
	await tecla(KEY_TAB)
	j.elegir("mochila", 0)
	await esperar(0.2)
	await captura("ventana")
	await tecla(KEY_E)
	var amuletos: GridContainer = j.pantalla("amuletos").get_node("amuletos")
	ok(amuletos.is_visible_in_tree(), "E pasa a los amuletos")
	await raton(centro(amuletos.get_child(1)), true)
	await raton(centro(amuletos.get_child(1)), false)
	await tecla(KEY_F)
	ok(j.puestos.has("ala_de_polilla") and j.total("salto") == 2.0, "ponerse un amuleto")
	for i in [0, 2, 3]:
		j.usar("mochila", amuletos.get_parent().real(amuletos, i))
	ok(j.puestos.size() == 3, "caben tres amuletos")
	await esperar(0.2)
	await captura("amuletos")
	j.usar("puestos", 0)
	ok(not j.puestos.has("ala_de_polilla") and j.contar("ala_de_polilla") == 1, "quitarse un amuleto")
	j.cerrar()

func probar_caso() -> void:
	await captura("hud")
	j.anunciar("MAREA", "R E G R E S O   1")
	await esperar(0.8)
	await captura("aviso")
	await tecla(KEY_TAB)
	await esperar(0.3)
	var tablero: Control = j.pantalla("caso").get_node("tablero")
	ok(tablero.is_visible_in_tree() and tablero._tarjetas.size() == 7, "el tablero muestra lo descubierto")
	j.desbloquear("radio")
	await esperar(0.9)
	ok(tablero._tarjetas.size() == 8, "una pista nueva se clava en el tablero")
	var punto: Vector2 = tablero.en_pantalla("huellas")
	await raton(punto, true)
	await raton(punto, false)
	ok(tablero._elegida == "huellas", "leer una tarjeta con clic")
	await captura("tablero")
	await tecla(KEY_E)
	j.elegir("mochila", 1)
	await esperar(0.3)
	await captura("ventana")
	var lista: GridContainer = j.pantalla("objetos").get_node("lista")
	await raton(centro(lista.get_child(0)), true)
	await raton(centro(lista.get_child(0)), false)
	ok(j.casilla_elegida().id == "pistola_reglamentaria", "elegir en una fila")
	await tecla(KEY_E)
	await captura("paginas")
	j.cerrar()
	var objetivos: Control = j._pantallas()[0].get_node("objetivos")
	ok(objetivos.pendientes().size() == 1, "hay un objetivo pendiente")
	j.completar("vuelve_a_punta_hueca", 0)
	ok(objetivos.pendientes()[0][1] == "Encuentra otra entrada", "pasa al siguiente objetivo")
	j.completar("vuelve_a_punta_hueca")
	ok(objetivos.pendientes().is_empty(), "sin objetivos no estorba")

func probar_tinta() -> void:
	var jefe: Control = j.pantalla("jefe")
	ok(not jefe.visible and not j.pantalla("muerte").visible, "jefe y muerte empiezan apagados")
	j.mostrar_hud("jefe")
	j.poner("jefe.postura", 0.9)
	await esperar(0.9)
	ok(jefe.visible and jefe.modulate.a > 0.95, "encender el HUD del jefe")
	await captura("hud")
	j.anunciar("Hoja del Alba", "Ahora es tuya", "hoja_del_alba")
	await esperar(0.8)
	await captura("aviso")
	await tecla(KEY_TAB)
	j.usar("mochila", 0)
	j.dar("calabaza_de_rocio", 1)
	ok(j.equipado("mano_derecha") == "hoja_del_alba", "equipar en las casillas de tinta")
	j.elegir("equipo", 5)
	await esperar(0.3)
	await captura("ventana")
	await tecla(KEY_E)
	j.elegir("mochila", 1)
	await esperar(0.3)
	await captura("objetos")
	j.cerrar()
	j.mostrar_hud("jefe", false)
	j.mostrar_hud("muerte")
	await esperar(1.2)
	ok(not jefe.visible, "apagar el HUD del jefe")
	await captura("muerte")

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
	if j.pantalla("inventario_2") == null:
		await captura("hud")
		for v in j._pantallas():
			if v.has_meta("ventana"):
				j.abrir(String(v.name))
				ok(paused == v.get_meta("pausa"), "la ventana pausa si se pide")
				j.elegir("maletin" if j.maletin_tamano != Vector2i.ZERO else "mochila", 0)
				await esperar(0.6)
				await captura("ventana")
				j.cerrar()
		if j.maletin_tamano != Vector2i.ZERO:
			await probar_maletin()
		elif j.pantalla("armas"):
			await probar_aventura()
		elif j.pantalla("amuletos"):
			await probar_reino()
		elif j.pantalla("caso"):
			await probar_caso()
		elif j.pantalla("morral"):
			await probar_tinta()
		else:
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
	ok(seccion.get_node("detalle").get_parsed_text() == "Yelmo de Vigía\n\nDefensa: 18", "detalle del objeto elegido")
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
