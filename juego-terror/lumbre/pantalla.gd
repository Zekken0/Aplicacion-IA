extends Control
## Una pantalla de Lumbre. Dentro de juego.tscn se conecta sola al sistema de objetos.
## También puedes usarla suelta:
##   $hud_principal.poner("jugador.vida", 0.5)
##   $inventario.poner_objeto("mochila", 0, "espada_del_alba", 1)

signal ranura_pulsada(rejilla: String, indice: int)
signal boton_pulsado(id: String)

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
const Medidor = preload("res://lumbre/medidor.gd")
var juego: Node = null
var _ocultacion: Tween = null
var _fichas_en_lista: Dictionary = {}

func _ready() -> void:
	if has_meta("anuncio"):
		modulate.a = 0.0
	for hijo in get_children():
		if hijo is Button:
			hijo.pressed.connect(_en_boton.bind(hijo))
			hijo.mouse_entered.connect(sonar.bind("pasar"))
		elif hijo is GridContainer:
			for ranura in hijo.get_children():
				ranura.gui_input.connect(_en_ranura.bind(hijo, ranura.get_index()))
				ranura.set_drag_forwarding(_coger.bind(hijo, ranura.get_index()), _puede_dejar.bind(hijo), _dejar.bind(hijo, ranura.get_index()))
				ranura.draw.connect(_adornar_ranura.bind(hijo, ranura))
			if hijo.has_meta("escalonada"):
				hijo.sort_children.connect(_escalonar.bind(hijo))
		elif hijo.has_meta("secciones"):
			for boton in hijo.get_children():
				if boton.has_meta("seccion"):
					boton.pressed.connect(mostrar_seccion.bind(String(boton.get_meta("seccion")), true))
				elif boton.has_meta("paso"):
					boton.pressed.connect(pasar_seccion.bind(int(boton.get_meta("paso"))))
				if boton is Button:
					boton.mouse_entered.connect(sonar.bind("pasar"))
		elif hijo.has_meta("categoria"):
			hijo.get_node("titulos").item_selected.connect(_en_ficha.bind(hijo))

func conectar(nuevo_juego: Node) -> void:
	juego = nuevo_juego
	for hijo in get_children():
		if hijo.has_method("conectar"):
			hijo.conectar(nuevo_juego)
		elif hijo.has_method("enlazar"):
			hijo.enlazar(nuevo_juego, self)

## Barras: valor de 0 a 1. Textos y botones: cualquier valor.
func poner(dato: String, valor: Variant) -> void:
	for hijo in get_children():
		if hijo.has_method("poner"):
			hijo.poner(dato, valor)
		if hijo is Medidor and hijo.has_meta("dato") and dato == String(hijo.get_meta("dato")) + ".total":
			hijo.segmentos = int(valor)
			hijo.queue_redraw()
		if hijo.get_meta("dato", "") != dato:
			continue
		if hijo is ProgressBar or hijo is Medidor:
			_medir(hijo, float(valor))
		elif hijo is Label or hijo is Button:
			hijo.text = str(valor)
		elif hijo is TextureRect:
			# Un icono con dato muestra el objeto cuyo id reciba, por ejemplo el arma en la mano.
			var o := BaseLumbre.objeto(str(valor))
			hijo.texture = load("res://lumbre/" + o.icono) if o.get("icono", "") != "" else null
			avivar()

## Desliza la barra hasta el nuevo valor y la hace parpadear si queda poco.
func _medir(medidor: Control, valor: float) -> void:
	if is_equal_approx(medidor.get_meta("objetivo", medidor.value), valor):
		return
	medidor.set_meta("objetivo", valor)
	avivar()
	var efecto := create_tween()
	efecto.tween_property(medidor, "value", valor, 0.2)
	if valor < 0.25:
		for i in 3:
			efecto.tween_property(medidor, "modulate:a", 0.35, 0.12)
			efecto.tween_property(medidor, "modulate:a", 1.0, 0.12)

## Un HUD con la opción de ocultarse reaparece aquí y se desvanece al rato.
func avivar(anuncio: bool = false) -> void:
	if not has_meta("ocultar") or not is_inside_tree() or has_meta("anuncio") != anuncio:
		return
	if _ocultacion:
		_ocultacion.kill()
	_ocultacion = create_tween()
	if anuncio:
		modulate.a = 0.0
		_ocultacion.tween_property(self, "modulate:a", 1.0, 0.5)
	else:
		modulate.a = 1.0
	_ocultacion.tween_interval(get_meta("ocultar"))
	_ocultacion.tween_property(self, "modulate:a", 0.0, 0.8)

## Retira un aviso que aún se esté viendo.
func callar() -> void:
	if has_meta("anuncio"):
		if _ocultacion:
			_ocultacion.kill()
		modulate.a = 0.0

func mostrar_seccion(id: String, con_sonido: bool = false) -> void:
	for hijo in get_children():
		if not hijo.has_meta("secciones"):
			continue
		for boton in hijo.get_children():
			if not boton.has_meta("seccion"):
				continue
			var activa: bool = boton.get_meta("seccion") == id
			boton.disabled = activa
			boton.modulate.a = 1.0 if activa else hijo.get_meta("apagadas", 1.0)
			get_node(String(boton.get_meta("seccion"))).visible = activa
			if activa and hijo.has_node("titulo"):
				var titulo: Label = hijo.get_node("titulo")
				titulo.text = boton.get_meta("nombre")
				if titulo.has_meta("sigue"):
					titulo.position.x = boton.position.x + (boton.size.x - titulo.size.x) / 2.0
		_nombrar_vecinas(hijo)
	if juego:
		juego._actualizar()
	if con_sonido:
		sonar("pestana")

func _nombrar_vecinas(barra: Control) -> void:
	var botones := barra.get_children().filter(func(b): return b.has_meta("seccion"))
	for i in botones.size():
		if botones[i].disabled:
			for vecina in barra.get_children().filter(func(v): return v.has_meta("vecina")):
				vecina.text = botones[posmod(i + int(vecina.get_meta("vecina")), botones.size())].get_meta("nombre")

## Con dentro = true pasa las pestañas de la sección abierta, si las tiene.
func pasar_seccion(paso: int, dentro: bool = false) -> void:
	for hijo in get_children():
		if dentro and hijo.has_method("pasar_seccion") and hijo.visible:
			hijo.pasar_seccion(paso)
		elif not dentro and hijo.has_meta("secciones"):
			var botones := hijo.get_children().filter(func(b): return b.has_meta("seccion"))
			for i in botones.size():
				if botones[i].disabled:
					mostrar_seccion(botones[posmod(i + paso, botones.size())].get_meta("seccion"), true)
					return

## Pulsa el botón visible que tenga esta tecla.
func pulsar_tecla(codigo: Key) -> bool:
	for hijo in get_children():
		if hijo.has_meta("teclas"):
			var teclas: PackedStringArray = hijo.get_meta("teclas")
			for i in 2:
				if OS.find_keycode_from_string(teclas[i]) == codigo:
					pasar_seccion(-1 if i == 0 else 1)
					return true
		if hijo is Button and hijo.get_meta("tecla", "") != "" and OS.find_keycode_from_string(hijo.get_meta("tecla")) == codigo:
			_en_boton(hijo)
			return true
		if hijo.has_method("pulsar_tecla") and hijo.visible and hijo.pulsar_tecla(codigo):
			return true
	return false

## Con id vacío deja la ranura libre.
func poner_objeto(rejilla: String, indice: int, id: String, cantidad: int = 1) -> void:
	var ranura := get_node(rejilla).get_child(indice)
	for viejo in ranura.get_children():
		ranura.remove_child(viejo)
		viejo.queue_free()
	ranura.tooltip_text = ""
	var objeto := BaseLumbre.objeto(id)
	if objeto.is_empty():
		return
	ranura.tooltip_text = "%s\n%s" % [objeto.nombre, objeto.descripcion]
	if objeto.icono != "":
		var icono := _icono(objeto)
		ranura.add_child(icono)
		icono.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 6)
		if get_node(rejilla).has_meta("letra_fila"):
			icono.anchor_left = 1.0
			icono.offset_left = -ranura.size.y * 2.0
	if get_node(rejilla).has_meta("letra_fila"):
		var nombre := Label.new()
		nombre.text = objeto.nombre + ("  ×%d" % cantidad if cantidad > 1 else "")
		nombre.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		nombre.mouse_filter = Control.MOUSE_FILTER_IGNORE
		nombre.add_theme_font_override("font", get_node(rejilla).get_meta("letra_fila"))
		nombre.add_theme_font_size_override("font_size", get_node(rejilla).get_meta("tamano_fila"))
		nombre.add_theme_color_override("font_color", get_node(rejilla).get_meta("luz"))
		ranura.add_child(nombre)
		nombre.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 14)
		return
	if cantidad > 1:
		var numero := Label.new()
		numero.text = str(cantidad)
		numero.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		numero.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
		numero.mouse_filter = Control.MOUSE_FILTER_IGNORE
		numero.add_theme_font_size_override("font_size", 20)
		numero.add_theme_color_override("font_outline_color", Color.BLACK)
		numero.add_theme_constant_override("outline_size", 6)
		ranura.add_child(numero)
		numero.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 4)

func sonar(evento: String) -> void:
	if juego:
		juego.sonar(evento, get_meta("sonidos", {}))

## Lo llama juego.gd cada vez que algo cambia.
func actualizar() -> void:
	avivar()
	for hijo in get_children():
		if hijo.has_method("actualizar"):
			hijo.actualizar()
		elif hijo is GridContainer and juego.hay(hijo.get_meta("contenedor", "")):
			var nombre: String = hijo.get_meta("contenedor")
			for i in hijo.get_child_count():
				var indice := real(hijo, i)
				var casilla: Dictionary = juego.casilla(nombre, indice)
				poner_objeto(String(hijo.name), i, casilla.get("id", ""), casilla.get("cantidad", 0))
				var elegida: bool = indice >= 0 and juego.seleccion == {"contenedor": nombre, "indice": indice}
				var ranura := hijo.get_child(i)
				ranura.set_meta("elegida", elegida)
				ranura.set_meta("puesta", nombre == "mochila" and casilla.has("id") and juego.puestos.has(casilla.id))
				ranura.self_modulate = Color(1.9, 1.9, 1.9) if elegida and not hijo.has_meta("esquinas") and not hijo.has_meta("enso") else Color.WHITE
				ranura.queue_redraw()
		elif hijo.has_meta("detalle"):
			_escribir_detalle(hijo)
		elif hijo.has_meta("categoria"):
			_llenar_lista(hijo)

## Casilla del inventario que muestra una ranura: con filtro, solo cuentan los objetos de ese tipo.
func real(rejilla: GridContainer, i: int) -> int:
	if not rejilla.has_meta("filtro"):
		return i
	var vistas := -1
	var casillas: Array = juego.casillas(rejilla.get_meta("contenedor"))
	for j in casillas.size():
		if not casillas[j].is_empty() and BaseLumbre.objeto(casillas[j].id).tipo == rejilla.get_meta("filtro"):
			vistas += 1
			if vistas == i:
				return j
	return -1

func _escalonar(rejilla: GridContainer) -> void:
	for i in rejilla.get_child_count():
		if (i / rejilla.columns) % 2 == 1:
			var ranura: Control = rejilla.get_child(i)
			ranura.position.x += (ranura.size.x + rejilla.get_theme_constant("h_separation")) / 2.0

func _adornar_ranura(rejilla: GridContainer, ranura: Control) -> void:
	var t := ranura.size
	var luz: Color = rejilla.get_meta("luz", Color.WHITE)
	var acento: Color = rejilla.get_meta("acento", luz)
	var puesto: Color = rejilla.get_meta("puesto", acento)
	if rejilla.has_meta("enso") and ranura.get_meta("elegida", false):
		var lado := maxf(t.x, t.y) * 1.16
		ranura.draw_texture_rect(rejilla.get_meta("enso"), Rect2(t / 2.0 - Vector2(lado, lado) / 2.0, Vector2(lado, lado)), false, acento)
	if ranura.get_meta("puesta", false):
		if rejilla.has_meta("puntos"):
			for i in 7:
				ranura.draw_circle(t / 2.0, t.x * (0.2 + i * 0.06), Color(puesto, 0.09))
			ranura.draw_arc(t / 2.0, t.x * 0.56, 0.0, TAU, 48, Color(luz, 0.75), 2.0, true)
		else:
			ranura.draw_rect(Rect2(Vector2(2, 2), t - Vector2(4, 4)), puesto)
	if rejilla.has_meta("puntos") and ranura.get_child_count() == 0:
		ranura.draw_circle(t / 2.0, t.x * 0.13, Color(luz, 0.16))
		ranura.draw_arc(t / 2.0, t.x * 0.13, 0.0, TAU, 24, Color(luz, 0.45), 2.0, true)
		ranura.draw_circle(t / 2.0, t.x * 0.045, Color(luz, 0.5))
	if rejilla.has_meta("esquinas") and ranura.get_meta("elegida", false):
		for i in 6:
			ranura.draw_circle(t / 2.0, t.x * (0.2 + i * 0.075), Color(acento, 0.05))
		var l := t.x * 0.24
		for e in [Vector2(0, 0), Vector2(1, 0), Vector2(0, 1), Vector2(1, 1)]:
			var p: Vector2 = e * t
			var d: Vector2 = Vector2(1, 1) - e * 2.0
			ranura.draw_polyline(PackedVector2Array([p + Vector2(d.x * l, 0), p, p + Vector2(0, d.y * l)]), luz, 3.0, true)

func _icono(objeto: Dictionary) -> TextureRect:
	var icono := TextureRect.new()
	icono.texture = load("res://lumbre/" + objeto.icono)
	icono.self_modulate = Color.WHITE if objeto.foto else Color(objeto.colorRareza)
	icono.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icono.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icono.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return icono

func _escribir_detalle(texto: RichTextLabel) -> void:
	texto.clear()
	var elegida: Dictionary = juego.casilla_elegida()
	if elegida.is_empty():
		return
	var o := BaseLumbre.objeto(elegida.id)
	if texto.get_meta("centrado", false):
		texto.push_paragraph(HORIZONTAL_ALIGNMENT_CENTER)
	texto.push_font_size(int(texto.get_theme_font_size("normal_font_size") * 1.25))
	texto.add_text(o.nombre)
	texto.pop()
	if o.descripcion != "":
		texto.add_text("\n" + ("" if texto.has_meta("centrado") else "\n") + o.descripcion)
	if texto.get_meta("atributos", true) and not o.atributos.is_empty():
		texto.add_text("\n")
		for a in o.atributos:
			texto.add_text("\n%s: %s" % [String(a.clave).capitalize(), str(a.valor).trim_suffix(".0")])

func _llenar_lista(lista: Control) -> void:
	var titulos: ItemList = lista.get_node("titulos")
	var elegida := titulos.get_selected_items()
	var antes: String = _fichas_en_lista.get(lista, [])[elegida[0]] if not elegida.is_empty() else ""
	var ids: Array = []
	titulos.clear()
	for f in BaseLumbre.todas_las_fichas():
		if f.categoria == lista.get_meta("categoria") and juego.fichas.has(f.id):
			ids.append(f.id)
			titulos.add_item(("✓ " if juego.ficha_completa(f.id) else "") + f.titulo)
	_fichas_en_lista[lista] = ids
	var texto: RichTextLabel = lista.get_node("texto")
	texto.text = ""
	if not ids.is_empty():
		var i := maxi(ids.find(antes), 0)
		titulos.select(i)
		texto.text = _texto_ficha(ids[i])

func _texto_ficha(id: String) -> String:
	var f := BaseLumbre.ficha(id)
	var lineas: Array = [f.titulo, "", f.texto, ""]
	for i in f.objetivos.size():
		lineas.append(("[x] " if juego.fichas[id].has(i) else "[  ] ") + f.objetivos[i])
	return "\n".join(lineas)

func _en_ficha(indice: int, lista: Control) -> void:
	lista.get_node("texto").text = _texto_ficha(_fichas_en_lista[lista][indice])
	sonar("tocar")

func _en_boton(boton: Button) -> void:
	boton_pulsado.emit(String(boton.name))
	var accion: String = boton.get_meta("accion", "ninguna")
	if juego == null or accion == "ninguna":
		sonar("tocar")
		if juego:
			juego.boton_pulsado.emit(String(boton.name))
		return
	match accion:
		"usar": juego.usar_elegido()
		"soltar": juego.soltar_elegido()
		"cerrar": juego.cerrar()
		"abrir": juego.abrir(boton.get_meta("destino", ""))
		"girar": juego.girar_elegido()
		"ordenar": juego.ordenar_maletin()

func _en_ranura(evento: InputEvent, rejilla: GridContainer, indice: int) -> void:
	if not (evento is InputEventMouseButton and evento.pressed):
		return
	if evento.button_index == MOUSE_BUTTON_LEFT:
		ranura_pulsada.emit(String(rejilla.name), indice)
	if juego == null or not rejilla.has_meta("contenedor"):
		return
	var usar: bool = evento.button_index == MOUSE_BUTTON_RIGHT or (evento.button_index == MOUSE_BUTTON_LEFT and evento.double_click)
	if usar:
		juego.usar(rejilla.get_meta("contenedor"), real(rejilla, indice))
	elif evento.button_index == MOUSE_BUTTON_LEFT:
		juego.elegir(rejilla.get_meta("contenedor"), real(rejilla, indice))

func _coger(_pos: Vector2, rejilla: GridContainer, indice: int) -> Variant:
	if juego == null or not rejilla.has_meta("contenedor"):
		return null
	var casilla: Dictionary = juego.casilla(rejilla.get_meta("contenedor"), real(rejilla, indice))
	if casilla.is_empty() or rejilla.get_meta("contenedor") == "puestos":
		return null
	var o := BaseLumbre.objeto(casilla.id)
	if o.icono != "":
		var muestra := _icono(o)
		muestra.custom_minimum_size = Vector2(64, 64)
		muestra.size = Vector2(64, 64)
		rejilla.get_child(indice).set_drag_preview(muestra)
	sonar("coger")
	return {"lumbre": true, "contenedor": rejilla.get_meta("contenedor"), "indice": real(rejilla, indice)}

func _puede_dejar(_pos: Vector2, datos: Variant, rejilla: GridContainer) -> bool:
	return juego != null and rejilla.has_meta("contenedor") and datos is Dictionary and datos.has("lumbre")

func _dejar(_pos: Vector2, datos: Variant, rejilla: GridContainer, indice: int) -> void:
	juego.mover(datos.contenedor, datos.indice, rejilla.get_meta("contenedor"), real(rejilla, indice))
