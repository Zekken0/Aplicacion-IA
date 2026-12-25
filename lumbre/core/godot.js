// Código GDScript que acompaña a las escenas exportadas.
import { CASILLAS_EQUIPO } from './schema.js';

export const GD_BASE = String.raw`extends RefCounted
## Catálogo generado por Lumbre: objetos, y fichas de historia, misiones, etc.
##   const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
##   var espada = BaseLumbre.objeto("espada_del_alba")

const DATOS: JSON = preload("res://lumbre/objetos.json")
const FICHAS: JSON = preload("res://lumbre/fichas.json")
static var _objetos: Dictionary = {}
static var _fichas: Dictionary = {}

static func objeto(id: String) -> Dictionary:
	if _objetos.is_empty():
		for o in DATOS.data.objetos:
			_objetos[o.id] = o
	return _objetos.get(id, {})

static func todos() -> Array:
	return DATOS.data.objetos

static func ficha(id: String) -> Dictionary:
	if _fichas.is_empty():
		for f in FICHAS.data.fichas:
			_fichas[f.id] = f
	return _fichas.get(id, {})

static func todas_las_fichas() -> Array:
	return FICHAS.data.fichas

## Crea una instancia 3D del modelo, o null si el objeto no tiene.
static func modelo(id: String) -> Node3D:
	var o := objeto(id)
	if o.is_empty() or o.modelo == "":
		return null
	return load("res://lumbre/" + o.modelo).instantiate()
`;

export const GD_PANTALLA = String.raw`extends Control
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
`;

export const GD_JUEGO = String.raw`extends CanvasLayer
## Todo el HUD y el sistema de objetos en una escena. Arrastra juego.tscn a tu juego y listo.
##
##   $Lumbre.poner("jugador.vida", 0.5)       # barras de 0 a 1, o cualquier texto
##   $Lumbre.dar("pocion_de_vida", 3)         # devuelve los que no caben
##   $Lumbre.quitar("lingote_de_hierro", 10)  # false si no hay suficientes
##   $Lumbre.desbloquear("la_fragua_apagada") # historia, misiones, archivos...
##   $Lumbre.completar("la_fragua_apagada", 0)
##   $Lumbre.seguir($Jugador)                 # para el minimapa y los menús 3D
##   $Lumbre.mostrar_hud("jefe", true)        # HUD que empiezan apagados
##   $Lumbre.anunciar("Bosque Susurrante", "Zona descubierta")
##   var partida = $Lumbre.guardar_partida()  # y cargar_partida(partida)

signal objeto_usado(id: String)
signal objeto_soltado(id: String, cantidad: int)
signal equipo_cambiado(ranura: String, id: String)
signal inventario_cambiado
signal ventana_cambiada(id: String, abierta: bool)
signal ficha_cambiada(id: String)
signal boton_pulsado(id: String) ## Botones que solo avisan a tu código

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
const Panel3D = preload("res://lumbre/panel3d.gd")
const CASILLAS_EQUIPO: Array = ${JSON.stringify(CASILLAS_EQUIPO)}

@export_range(0.0, 1.0) var volumen: float = 0.8
@export var bus_de_sonido: StringName = &"Master"

var contenedores: Dictionary = {}
var maletin: Array = [] ## Objetos de varias casillas: {id, cantidad, x, y, girado}
var maletin_tamano: Vector2i = Vector2i.ZERO ## Cámbialo para ampliar el maletín
var puestos: Dictionary = {} ## Sin rejilla de equipo, lo equipado sigue en la mochila: id -> ranura
var atajos: Dictionary = {} ## "1"…"9" -> id
var fichas: Dictionary = {} ## id -> objetivos cumplidos
var seleccion: Dictionary = {}
var _abierta: Control = null
var _raton_antes: Input.MouseMode = Input.MOUSE_MODE_VISIBLE
var _pausado_por_mi: bool = false
var _lista: Array = []
var _cupos: Dictionary = {} ## Mochila dividida por tipos: tipo -> casillas
var personaje: PackedScene = null ## Si lo pones, los escaparates 3D muestran a tu personaje
var _paneles: Dictionary = {} ## ventana -> su panel 3D
var _seguido: Node = null
var _reproductor: AudioStreamPlayer

func _ready() -> void:
	_reproductor = AudioStreamPlayer.new()
	_reproductor.stream = AudioStreamPolyphonic.new()
	_reproductor.bus = bus_de_sonido
	add_child(_reproductor)
	_reproductor.play()
	_lista = get_children().filter(func(n): return n.has_method("conectar"))
	for pantalla in _lista:
		if pantalla.has_meta("apagada"):
			pantalla.hide()
	for pantalla in _lista:
		pantalla.conectar(self)
	maletin_tamano = _tamano_maletin(self)
	_cupos = _contar_cupos()
	for nombre in ["mochila", "equipo", "rapido"]:
		var total := _casillas_de(self, nombre)
		if nombre == "equipo":
			total = mini(total, CASILLAS_EQUIPO.size())
		if total > 0:
			contenedores[nombre] = _vacias(total)
	for o in BaseLumbre.todos():
		if o.inicial > 0:
			_guardar(o.id, int(o.inicial))
	for f in BaseLumbre.todas_las_fichas():
		if f.inicial:
			fichas[f.id] = []
	for pantalla in _lista:
		if pantalla.has_meta("vista3d"):
			var panel: Control = Panel3D.new()
			add_child(panel)
			panel.preparar(self, pantalla)
			_paneles[pantalla] = panel
	_actualizar()

func _unhandled_key_input(evento: InputEvent) -> void:
	if not evento.pressed or evento.echo:
		return
	if _abierta and evento.keycode == KEY_ESCAPE:
		cerrar()
		get_viewport().set_input_as_handled()
		return
	for pantalla in _pantallas():
		var tecla: String = pantalla.get_meta("tecla", "")
		if tecla != "" and evento.keycode == OS.find_keycode_from_string(tecla):
			if _abierta == pantalla:
				cerrar()
			else:
				abrir(String(pantalla.name))
			get_viewport().set_input_as_handled()
			return
	if _abierta:
		if _abierta.pulsar_tecla(evento.keycode):
			get_viewport().set_input_as_handled()
			return
	if evento.keycode < KEY_1 or evento.keycode > KEY_9:
		return
	var numero := str(evento.keycode - KEY_0)
	if _abierta:
		# Con un objeto del maletín elegido, un número lo deja como atajo.
		if seleccion.get("contenedor", "") == "maletin" and not casilla_elegida().is_empty():
			var id: String = casilla_elegida().id
			for otro in atajos.keys():
				if atajos[otro] == id:
					atajos.erase(otro)
			atajos[numero] = id
			sonar("equipar")
			_actualizar()
	elif atajos.has(numero):
		for i in maletin.size():
			if maletin[i].id == atajos[numero]:
				usar("maletin", i)
				break
	elif contenedores.has("rapido"):
		usar("rapido", evento.keycode - KEY_1)

# ---------- Pantallas ----------

func poner(dato: String, valor: Variant) -> void:
	for pantalla in _pantallas():
		pantalla.poner(dato, valor)

## Admite el nombre de una ventana o el de una de sus secciones.
func abrir(id: String) -> void:
	for pantalla in _pantallas():
		if not pantalla.has_meta("ventana"):
			continue
		var camino := _camino(pantalla, id)
		if camino.is_empty():
			continue
		for i in range(1, camino.size()):
			camino[i - 1].mostrar_seccion(String(camino[i].name), _abierta == pantalla and i == camino.size() - 1)
		if _abierta == pantalla:
			return
		if _abierta:
			_ocultar()
		else:
			_raton_antes = Input.mouse_mode
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		_abierta = pantalla
		for otra in _pantallas():
			otra.callar()
		pantalla.show()
		if _paneles.has(pantalla):
			_paneles[pantalla].aparecer(_seguido as Node3D)
		else:
			pantalla.pivot_offset = pantalla.size / 2.0
			pantalla.scale = Vector2(0.96, 0.96)
			pantalla.modulate.a = 0.0
			var efecto := create_tween().set_parallel().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
			efecto.tween_property(pantalla, "scale", Vector2.ONE, pantalla.get_meta("animacion", 0.25))
			efecto.tween_property(pantalla, "modulate:a", 1.0, pantalla.get_meta("animacion", 0.25))
		if pantalla.get_meta("pausa", false) and not get_tree().paused:
			get_tree().paused = true
			_pausado_por_mi = true
		pantalla.sonar("abrir")
		ventana_cambiada.emit(String(pantalla.name), true)
		return
	push_warning("Lumbre: no existe la ventana " + id)

func cerrar() -> void:
	if _abierta == null:
		return
	_abierta.sonar("cerrar")
	_ocultar()
	Input.mouse_mode = _raton_antes

func _ocultar() -> void:
	var pantalla := _abierta
	_abierta = null
	if _paneles.has(pantalla):
		_paneles[pantalla].desaparecer()
	else:
		pantalla.hide()
	if _pausado_por_mi:
		get_tree().paused = false
		_pausado_por_mi = false
	ventana_cambiada.emit(String(pantalla.name), false)

## Una ventana o sección por su nombre, esté en 3D o no.
func pantalla(id: String) -> Control:
	for p in _lista:
		var camino := _camino(p, id)
		if not camino.is_empty():
			return camino.back()
	return null

## Pantallas que hay que recorrer para llegar a una sección, a cualquier profundidad.
func _camino(raiz: Control, id: String) -> Array:
	if raiz.name == id:
		return [raiz]
	for hijo in raiz.get_children():
		if hijo.has_method("conectar"):
			var resto := _camino(hijo, id)
			if not resto.is_empty():
				return [raiz] + resto
	return []

## Lo llama tu juego con el personaje (Node2D o Node3D): el minimapa lo sigue y las ventanas 3D salen a su lado.
func seguir(nodo: Node) -> void:
	_seguido = nodo

## Aviso grande que aparece y se va: una zona nueva, un objeto conseguido...
func anunciar(titulo: String, subtitulo: String = "", objeto_id: String = "") -> void:
	poner("anuncio.titulo", titulo)
	poner("anuncio.subtitulo", subtitulo)
	poner("anuncio.objeto", objeto_id)
	for pantalla in _pantallas():
		pantalla.avivar(true)
	sonar("aviso")

## Enciende o apaga un HUD: la barra del jefe, la pantalla de muerte...
func mostrar_hud(id: String, visible_ahora: bool = true) -> void:
	var hud := pantalla(id)
	if hud == null or hud.has_meta("ventana"):
		push_warning("Lumbre: no existe el HUD " + id)
		return
	var efecto := create_tween()
	if visible_ahora:
		hud.modulate.a = 0.0
		hud.show()
		efecto.tween_property(hud, "modulate:a", 1.0, hud.get_meta("animacion", 0.25))
	else:
		efecto.tween_property(hud, "modulate:a", 0.0, hud.get_meta("animacion", 0.25))
		efecto.tween_callback(hud.hide)

func abierta() -> String:
	return String(_abierta.name) if _abierta else ""

## Casilla de inventario visible bajo un punto, o {}.
func casilla_en(raiz: Node, punto: Vector2) -> Dictionary:
	for hijo in raiz.get_children():
		if not (hijo is Control) or not hijo.is_visible_in_tree():
			continue
		if hijo is GridContainer and hijo.has_meta("contenedor"):
			for ranura in hijo.get_children():
				if ranura.get_global_rect().has_point(punto):
					return {"contenedor": hijo.get_meta("contenedor"), "indice": hijo.get_parent().real(hijo, ranura.get_index())}
		var dentro := casilla_en(hijo, punto)
		if not dentro.is_empty():
			return dentro
	return {}

func sonar(evento: String, sonidos: Dictionary = {}) -> void:
	if sonidos.is_empty():
		var origen: Node = _abierta if _abierta else _pantallas().front()
		sonidos = origen.get_meta("sonidos", {}) if origen else {}
	if volumen > 0.0 and _reproductor.playing and sonidos.get(evento, "") != "":
		_reproductor.get_stream_playback().play_stream(load("res://lumbre/sonidos/" + sonidos[evento]), 0.0, linear_to_db(volumen))

# ---------- Objetos ----------

## Añade objetos y devuelve cuántos no cupieron.
func dar(id: String, cantidad: int = 1) -> int:
	if BaseLumbre.objeto(id).is_empty():
		push_warning("Lumbre: no existe el objeto " + id)
		return cantidad
	var resto := _guardar(id, cantidad)
	sonar("coger" if resto < cantidad else "error")
	_actualizar()
	return resto

func contar(id: String) -> int:
	var total := 0
	for c in maletin:
		if c.id == id:
			total += c.cantidad
	for nombre in contenedores:
		for c in contenedores[nombre]:
			if c.get("id", "") == id:
				total += c.cantidad
	return total

## Quita objetos solo si hay suficientes. Deja lo equipado para el final.
func quitar(id: String, cantidad: int = 1) -> bool:
	if cantidad < 1 or contar(id) < cantidad:
		return false
	var antes := _equipado()
	for i in range(maletin.size() - 1, -1, -1):
		if cantidad > 0 and maletin[i].id == id:
			var n := mini(cantidad, maletin[i].cantidad)
			_restar("maletin", i, n)
			cantidad -= n
	for nombre in ["mochila", "rapido", "equipo"]:
		var casillas: Array = contenedores.get(nombre, [])
		for i in casillas.size():
			if cantidad > 0 and casillas[i].get("id", "") == id:
				var n := mini(cantidad, casillas[i].cantidad)
				_restar(nombre, i, n)
				cantidad -= n
	_tras_cambio(antes)
	return true

func hay(contenedor: String) -> bool:
	return contenedor == "puestos" or contenedores.has(contenedor)

func casillas(contenedor: String) -> Array:
	if contenedor == "puestos":
		return puestos.keys().map(func(id): return {"id": id, "cantidad": 1})
	return contenedores.get(contenedor, [])

func casilla(contenedor: String, indice: int) -> Dictionary:
	if contenedor == "maletin":
		return maletin[indice] if indice >= 0 and indice < maletin.size() else {}
	if contenedor == "puestos":
		var lista := casillas("puestos")
		return lista[indice] if indice >= 0 and indice < lista.size() else {}
	var casillas: Array = contenedores.get(contenedor, [])
	return casillas[indice] if indice >= 0 and indice < casillas.size() else {}

func casilla_elegida() -> Dictionary:
	return {} if seleccion.is_empty() else casilla(seleccion.contenedor, seleccion.indice)

func elegir(contenedor: String, indice: int) -> void:
	seleccion = {} if casilla(contenedor, indice).is_empty() else {"contenedor": contenedor, "indice": indice}
	if not seleccion.is_empty():
		sonar("tocar")
	_actualizar()

func usar_elegido() -> void:
	if casilla_elegida().is_empty():
		sonar("error")
	else:
		usar(seleccion.contenedor, seleccion.indice)

func soltar_elegido() -> void:
	if casilla_elegida().is_empty():
		sonar("error")
	else:
		soltar(seleccion.contenedor, seleccion.indice)

## Equipa o desequipa lo equipable, gasta lo consumible y avisa con objeto_usado.
func usar(contenedor: String, indice: int) -> void:
	var c := casilla(contenedor, indice)
	if c.is_empty():
		return
	var o := BaseLumbre.objeto(c.id)
	if contenedor == "equipo":
		var hueco := _hueco("mochila")
		if hueco < 0:
			sonar("error")
		else:
			mover("equipo", indice, "mochila", hueco)
		return
	if o.ranura != "ninguna" and contenedores.has("equipo") and contenedor != "maletin":
		var destino := _casilla_para(o.ranura)
		if destino < 0:
			sonar("error")
		else:
			mover(contenedor, indice, "equipo", destino)
		return
	if o.ranura != "ninguna" and not contenedores.has("equipo"):
		_alternar_puesto(c.id, o.ranura)
		return
	var id: String = c.id
	if o.tipo == "consumible":
		_restar(contenedor, indice, 1)
	sonar("usar")
	_tras_cambio(_equipado())
	objeto_usado.emit(id)

## Los objetos de misión no se pueden tirar.
func soltar(contenedor: String, indice: int) -> bool:
	var c := casilla(contenedor, indice)
	if c.is_empty() or contenedor == "puestos" or BaseLumbre.objeto(c.id).tipo == "mision":
		sonar("error")
		return false
	var cuantos: int = c.cantidad
	var antes := _equipado()
	_restar(contenedor, indice, c.cantidad)
	sonar("soltar")
	_tras_cambio(antes)
	objeto_soltado.emit(c.id, cuantos)
	return true

## Mueve, junta o intercambia dos casillas.
func mover(de: String, i: int, a: String, j: int) -> bool:
	if (de == a and i == j) or not contenedores.has(a) or j < 0 or j >= contenedores[a].size():
		return false
	var origen := casilla(de, i)
	if origen.is_empty():
		return false
	var antes := _equipado()
	var copia: Dictionary = contenedores.duplicate(true)
	var destino := casilla(a, j)
	var pila := int(BaseLumbre.objeto(origen.id).pila)
	if a == "equipo" and origen.cantidad > 1:
		if not destino.is_empty():
			sonar("error")
			return false
		contenedores[a][j] = {"id": origen.id, "cantidad": 1}
		_restar(de, i, 1)
	elif a != "equipo" and destino.get("id", "") == origen.id and destino.cantidad < pila:
		var n := mini(origen.cantidad, pila - destino.cantidad)
		destino.cantidad += n
		_restar(de, i, n)
	else:
		contenedores[a][j] = origen
		contenedores[de][i] = destino
	if not _ordenar_equipo():
		contenedores = copia
		sonar("error")
		_actualizar()
		return false
	seleccion = {}
	sonar("equipar" if a == "equipo" or de == "equipo" else "soltar")
	_tras_cambio(antes)
	return true

## Pone o quita algo que se equipa sin salir de la mochila. Caben hasta tres accesorios.
func _alternar_puesto(id: String, ranura: String) -> void:
	if puestos.has(id):
		puestos.erase(id)
		equipo_cambiado.emit(ranura, "")
	else:
		var estorban: Dictionary = {"dos_manos": ["dos_manos", "mano_derecha", "mano_izquierda"], "mano_derecha": ["mano_derecha", "dos_manos"], "mano_izquierda": ["mano_izquierda", "dos_manos"]}
		var iguales := puestos.keys().filter(func(x): return puestos[x] == ranura)
		if ranura == "accesorio":
			if iguales.size() >= 3:
				sonar("error")
				return
		else:
			for otro in puestos.keys():
				if puestos[otro] in estorban.get(ranura, [ranura]):
					var antes: String = puestos[otro]
					puestos.erase(otro)
					if antes != ranura:
						equipo_cambiado.emit(antes, "")
		puestos[id] = ranura
		equipo_cambiado.emit(ranura, id)
	sonar("equipar")
	_tras_cambio(_equipado())

# ---------- Maletín ----------

## Casillas que ocupa algo del maletín, ya girado.
func medidas(c: Dictionary) -> Vector2i:
	var o := BaseLumbre.objeto(c.id)
	return Vector2i(o.celdasAlto, o.celdasAncho) if c.girado else Vector2i(o.celdasAncho, o.celdasAlto)

## Índices de lo que hay en una zona; [-1] si se sale del maletín.
func en_zona(celda: Vector2i, tamano: Vector2i, ignorar: int = -1) -> Array:
	var zona := Rect2i(celda, tamano)
	if not Rect2i(Vector2i.ZERO, maletin_tamano).encloses(zona):
		return [-1]
	var dentro: Array = []
	for i in maletin.size():
		if i != ignorar and zona.intersects(Rect2i(Vector2i(maletin[i].x, maletin[i].y), medidas(maletin[i]))):
			dentro.append(i)
	return dentro

## Mueve algo del maletín. Si cae sobre lo mismo lo junta, y si cae sobre otra cosa intenta cambiarlos.
func mover_en_maletin(i: int, celda: Vector2i, girado: bool) -> bool:
	var c: Dictionary = maletin[i]
	var antes := c.duplicate()
	c.girado = girado
	var debajo := en_zona(celda, medidas(c), i)
	if debajo.size() == 1 and debajo[0] >= 0:
		var otro: Dictionary = maletin[debajo[0]]
		var pila := int(BaseLumbre.objeto(c.id).pila)
		if otro.id == c.id and otro.cantidad < pila:
			c.girado = antes.girado
			var n := mini(c.cantidad, pila - otro.cantidad)
			otro.cantidad += n
			_restar("maletin", i, n)
			sonar("soltar")
			_tras_cambio(_equipado())
			return true
		var sitio := Vector2i(otro.x, otro.y)
		c.x = celda.x
		c.y = celda.y
		otro.x = antes.x
		otro.y = antes.y
		if en_zona(Vector2i(otro.x, otro.y), medidas(otro), debajo[0]).is_empty():
			debajo = []
		else:
			otro.x = sitio.x
			otro.y = sitio.y
	if not debajo.is_empty():
		c.merge(antes, true)
		sonar("error")
		_actualizar()
		return false
	c.x = celda.x
	c.y = celda.y
	sonar("soltar")
	_tras_cambio(_equipado())
	return true

func girar_elegido() -> void:
	for vista in _vistas_maletin(_abierta if _abierta else self):
		if vista.girar():
			return
	if seleccion.get("contenedor", "") == "maletin" and not casilla_elegida().is_empty():
		var c := casilla_elegida()
		mover_en_maletin(seleccion.indice, Vector2i(c.x, c.y), not c.girado)

## Junta lo repetido y lo recoloca de mayor a menor.
func ordenar_maletin() -> void:
	var copia: Array = maletin.duplicate(true)
	var totales: Dictionary = {}
	for c in maletin:
		totales[c.id] = totales.get(c.id, 0) + c.cantidad
	var ids := totales.keys()
	ids.sort_custom(func(a, b):
		var oa := BaseLumbre.objeto(a)
		var ob := BaseLumbre.objeto(b)
		var ta: float = oa.celdasAncho * oa.celdasAlto
		var tb: float = ob.celdasAncho * ob.celdasAlto
		return ta > tb if ta != tb else a < b)
	maletin = []
	seleccion = {}
	for id in ids:
		if _meter_en_maletin(id, totales[id]) > 0:
			maletin = copia
			sonar("error")
			_actualizar()
			return
	sonar("equipar")
	_tras_cambio(_equipado())

func _meter_en_maletin(id: String, cantidad: int) -> int:
	var pila := int(BaseLumbre.objeto(id).pila)
	for c in maletin:
		if c.id == id:
			var n := clampi(pila - c.cantidad, 0, cantidad)
			c.cantidad += n
			cantidad -= n
	while cantidad > 0:
		var nuevo := {"id": id, "cantidad": mini(pila, cantidad), "x": -1, "y": -1, "girado": false}
		for girado in [false, true]:
			nuevo.girado = girado
			for y in maletin_tamano.y:
				for x in maletin_tamano.x:
					if nuevo.x < 0 and en_zona(Vector2i(x, y), medidas(nuevo)).is_empty():
						nuevo.x = x
						nuevo.y = y
			if nuevo.x >= 0:
				break
		if nuevo.x < 0:
			break
		maletin.append(nuevo)
		cantidad -= nuevo.cantidad
	return cantidad

func _vistas_maletin(raiz: Node) -> Array:
	var vistas: Array = []
	for hijo in raiz.get_children():
		if hijo.has_meta("maletin"):
			vistas.append(hijo)
		vistas.append_array(_vistas_maletin(hijo))
	return vistas

func _tamano_maletin(raiz: Node) -> Vector2i:
	var vistas := _vistas_maletin(raiz)
	return Vector2i(vistas[0].columnas, vistas[0].filas) if not vistas.is_empty() else Vector2i.ZERO

## Id del objeto en una ranura ("cabeza", "mano_derecha"...), o "".
func equipado(ranura: String) -> String:
	for i in contenedores.get("equipo", []).size():
		if CASILLAS_EQUIPO[i] == ranura and not contenedores.equipo[i].is_empty():
			return contenedores.equipo[i].id
	for id in puestos:
		if puestos[id] == ranura:
			return id
	return ""

## Suma un atributo de todo lo equipado: total("defensa").
func total(atributo: String) -> float:
	var suma := 0.0
	for c in contenedores.get("equipo", []) + casillas("puestos"):
		if not c.is_empty():
			for a in BaseLumbre.objeto(c.id).atributos:
				if a.clave == atributo:
					suma += a.valor
	return suma

# ---------- Historia, misiones y otras fichas ----------

func desbloquear(id: String) -> void:
	if BaseLumbre.ficha(id).is_empty():
		push_warning("Lumbre: no existe la ficha " + id)
	elif not fichas.has(id):
		fichas[id] = []
		_ficha_cambio(id)

## Marca un objetivo, contando desde 0. Sin número, los marca todos.
func completar(id: String, objetivo: int = -1) -> void:
	var n: int = BaseLumbre.ficha(id).get("objetivos", []).size()
	if not fichas.has(id) or objetivo >= n:
		return
	for i in (range(n) if objetivo < 0 else [objetivo]):
		if not fichas[id].has(i):
			fichas[id].append(i)
	_ficha_cambio(id)

func ficha_completa(id: String) -> bool:
	var n: int = BaseLumbre.ficha(id).get("objetivos", []).size()
	return n > 0 and fichas.has(id) and fichas[id].size() >= n

func _ficha_cambio(id: String) -> void:
	sonar("aviso")
	_actualizar()
	ficha_cambiada.emit(id)

# ---------- Partida ----------

## Se puede guardar tal cual con JSON.stringify.
func guardar_partida() -> Dictionary:
	return {"contenedores": contenedores.duplicate(true), "maletin": maletin.duplicate(true), "atajos": atajos.duplicate(), "puestos": puestos.duplicate(), "fichas": fichas.duplicate(true)}

## Ignora lo que ya no exista en el catálogo; lo que no quepa pasa a otra casilla libre.
func cargar_partida(partida: Dictionary) -> void:
	var antes := _equipado()
	var sobrante: Array = []
	seleccion = {}
	for nombre in contenedores:
		contenedores[nombre] = _vacias(contenedores[nombre].size())
	for nombre in partida.get("contenedores", {}):
		var guardadas: Array = partida.contenedores[nombre]
		for i in guardadas.size():
			var g: Dictionary = guardadas[i]
			if g.is_empty() or BaseLumbre.objeto(g.id).is_empty():
				continue
			var nueva := {"id": g.id, "cantidad": int(g.cantidad)}
			if contenedores.has(nombre) and i < contenedores[nombre].size():
				contenedores[nombre][i] = nueva
				if nombre != "equipo" or _equipo_valido():
					continue
				contenedores[nombre][i] = {}
			sobrante.append(nueva)
	maletin = []
	for g in partida.get("maletin", []):
		if BaseLumbre.objeto(g.id).is_empty():
			continue
		var c := {"id": g.id, "cantidad": int(g.cantidad), "x": int(g.x), "y": int(g.y), "girado": bool(g.girado)}
		if en_zona(Vector2i(c.x, c.y), medidas(c)).is_empty():
			maletin.append(c)
		else:
			sobrante.append(c)
	atajos = partida.get("atajos", {}).duplicate()
	puestos = partida.get("puestos", {}).duplicate()
	for s in sobrante:
		_guardar(s.id, s.cantidad)
	fichas = {}
	for id in partida.get("fichas", {}):
		if not BaseLumbre.ficha(id).is_empty():
			fichas[id] = partida.fichas[id].map(func(x): return int(x))
	_tras_cambio(antes)

# ---------- Interno ----------

func _pantallas() -> Array:
	return _lista

func _casillas_de(nodo: Node, nombre: String) -> int:
	var completa := 0
	var por_tipo: Dictionary = {}
	for rejilla in _rejillas(nodo, nombre):
		var n: int = rejilla.get_child_count()
		if rejilla.has_meta("filtro"):
			por_tipo[rejilla.get_meta("filtro")] = maxi(por_tipo.get(rejilla.get_meta("filtro"), 0), n)
		else:
			completa = maxi(completa, n)
	return completa if completa > 0 else por_tipo.values().reduce(func(a, b): return a + b, 0)

func _rejillas(nodo: Node, nombre: String) -> Array:
	var lista: Array = []
	for hijo in nodo.get_children():
		if hijo is GridContainer and hijo.get_meta("contenedor", "") == nombre:
			lista.append(hijo)
		else:
			lista.append_array(_rejillas(hijo, nombre))
	return lista

## Si todas las rejillas de la mochila tienen filtro, cada tipo tiene su propio espacio.
func _contar_cupos() -> Dictionary:
	var cupos: Dictionary = {}
	for rejilla in _rejillas(self, "mochila"):
		if not rejilla.has_meta("filtro"):
			return {}
		var tipo: String = rejilla.get_meta("filtro")
		cupos[tipo] = maxi(cupos.get(tipo, 0), rejilla.get_child_count())
	return cupos

func _hay_cupo(id: String) -> bool:
	if _cupos.is_empty():
		return true
	var tipo: String = BaseLumbre.objeto(id).tipo
	return contenedores.mochila.filter(func(c): return not c.is_empty() and BaseLumbre.objeto(c.id).tipo == tipo).size() < _cupos.get(tipo, 0)

func _vacias(n: int) -> Array:
	var casillas: Array = []
	for i in n:
		casillas.append({})
	return casillas

func _guardar(id: String, cantidad: int) -> int:
	if maletin_tamano != Vector2i.ZERO:
		cantidad = _meter_en_maletin(id, cantidad)
	var pila := int(BaseLumbre.objeto(id).pila)
	for juntar in [true, false]:
		for nombre in ["mochila", "rapido"]:
			var casillas: Array = contenedores.get(nombre, [])
			for i in casillas.size():
				if cantidad <= 0:
					return 0
				if juntar and casillas[i].get("id", "") == id:
					var n := clampi(pila - casillas[i].cantidad, 0, cantidad)
					casillas[i].cantidad += n
					cantidad -= n
				elif not juntar and casillas[i].is_empty() and (nombre != "mochila" or _hay_cupo(id)):
					var n := mini(pila, cantidad)
					casillas[i] = {"id": id, "cantidad": n}
					cantidad -= n
	return cantidad

func _restar(contenedor: String, indice: int, n: int) -> void:
	if contenedor == "maletin":
		maletin[indice].cantidad -= n
		if maletin[indice].cantidad <= 0:
			maletin.remove_at(indice)
			seleccion = {}
		return
	var c: Dictionary = contenedores[contenedor][indice]
	c.cantidad -= n
	if c.cantidad <= 0:
		contenedores[contenedor][indice] = {}

func _hueco(contenedor: String) -> int:
	return contenedores.get(contenedor, []).find({})

func _casilla_para(ranura: String) -> int:
	var tipo := "mano_derecha" if ranura == "dos_manos" else ranura
	var primera := -1
	for i in contenedores.equipo.size():
		if CASILLAS_EQUIPO[i] == tipo:
			if contenedores.equipo[i].is_empty():
				return i
			if primera < 0:
				primera = i
	return primera

func _equipo_valido() -> bool:
	var dos_manos := false
	var izquierda := false
	for i in contenedores.get("equipo", []).size():
		if contenedores.equipo[i].is_empty():
			continue
		var ranura: String = BaseLumbre.objeto(contenedores.equipo[i].id).ranura
		if ranura != CASILLAS_EQUIPO[i] and not (ranura == "dos_manos" and CASILLAS_EQUIPO[i] == "mano_derecha"):
			return false
		dos_manos = dos_manos or ranura == "dos_manos"
		izquierda = izquierda or CASILLAS_EQUIPO[i] == "mano_izquierda"
	return not (dos_manos and izquierda)

## Un arma de dos manos y un escudo no caben a la vez: guarda en la mochila el que estorba.
func _ordenar_equipo() -> bool:
	if _equipo_valido():
		return true
	var hueco := _hueco("mochila")
	if hueco < 0:
		return false
	for i in contenedores.equipo.size():
		if CASILLAS_EQUIPO[i] == "mano_izquierda" and not contenedores.equipo[i].is_empty():
			contenedores.mochila[hueco] = contenedores.equipo[i]
			contenedores.equipo[i] = {}
			return _equipo_valido()
	return false

func _equipado() -> Array:
	return contenedores.get("equipo", []).map(func(c): return c.get("id", ""))

func _tras_cambio(antes: Array) -> void:
	for id in puestos.keys():
		if contar(id) == 0:
			var ranura: String = puestos[id]
			puestos.erase(id)
			equipo_cambiado.emit(ranura, "")
	if casilla_elegida().is_empty():
		seleccion = {}
	_actualizar()
	var ahora := _equipado()
	for i in ahora.size():
		if ahora[i] != antes[i]:
			equipo_cambiado.emit(CASILLAS_EQUIPO[i], ahora[i])
	inventario_cambiado.emit()

func _actualizar() -> void:
	for pantalla in _pantallas():
		pantalla.actualizar()
	for panel in _paneles.values():
		panel.actualizar()
`;

export const CRISTAL = `shader_type canvas_item;
// Panel de cristal: difumina lo que haya detrás y lo tiñe con el color del panel.
uniform sampler2D pantalla : hint_screen_texture, repeat_disable, filter_linear;
uniform float radio = 8.0;
uniform float opacidad = 0.3;
uniform float gris = 0.0;
uniform bool activo = true;

void fragment() {
	if (activo) {
		vec3 suma = texture(pantalla, SCREEN_UV).rgb;
		float peso = 1.0;
		for (int i = 0; i < 40; i++) {
			// Espiral de puntos repartidos por igual en un disco.
			float r = sqrt((float(i) + 0.5) / 40.0) * radio * 3.0;
			float a = float(i) * 2.39996;
			suma += texture(pantalla, SCREEN_UV + vec2(cos(a), sin(a)) * r * SCREEN_PIXEL_SIZE).rgb;
			peso += 1.0;
		}
		float cubre = clamp(COLOR.a / max(opacidad, 0.02), 0.0, 1.0);
		vec3 atras = suma / peso;
		atras = mix(atras, vec3(dot(atras, vec3(0.2126, 0.7152, 0.0722))), gris);
		COLOR = vec4(mix(atras, COLOR.rgb, COLOR.a), cubre);
	}
}
`;

export const GD_PANEL3D = String.raw`extends Control
## Muestra una ventana de Lumbre como un panel en el espacio: girado, a un lado y con animación.
## Vale para juegos 2D y 3D. Lo crea juego.gd; no hace falta colocarlo a mano.

const PIXEL := 0.001 ## Tamaño en el espacio de un píxel de la ventana
const FOV := 40.0

var juego: Node
var ventana: Control
var _ui := SubViewport.new()
var _mundo := SubViewport.new()
var _camara := Camera3D.new()
var _pivote := Node3D.new()
var _placa := MeshInstance3D.new()
var _material := StandardMaterial3D.new()
var _soporte := Node3D.new()
var _objeto := ""
var _zona: Rect2
var _lienzo: Vector2
var _seguido: Node = null
var _apertura := 0.0 ## De 0, cerrado, a 1, abierto
var _efecto: Tween = null
var _balanceo := Vector2.ZERO
var _raton := Vector2.ZERO ## Última posición recibida

func preparar(nuevo_juego: Node, nueva_ventana: Control) -> void:
	juego = nuevo_juego
	ventana = nueva_ventana
	name = "panel3d_" + ventana.name
	_zona = ventana.get_meta("zona")
	_lienzo = Vector2(ventana.get_meta("lienzo"))
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hide()

	_ui.size = Vector2i(_lienzo)
	_ui.transparent_bg = true
	_ui.gui_embed_subwindows = true
	_ui.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_ui)
	ventana.reparent(_ui, false)
	ventana.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_sin_cristal(ventana)

	_mundo.own_world_3d = true
	_mundo.transparent_bg = true
	_mundo.msaa_3d = Viewport.MSAA_4X
	_mundo.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_mundo)
	_camara.fov = FOV
	_camara.near = 0.05
	_camara.position.z = _lienzo.y * PIXEL / 2.0 / tan(deg_to_rad(FOV / 2.0))
	var ambiente := Environment.new()
	ambiente.background_mode = Environment.BG_CLEAR_COLOR
	ambiente.sky = Sky.new()
	ambiente.sky.sky_material = ProceduralSkyMaterial.new()
	ambiente.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	ambiente.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	_camara.environment = ambiente
	_mundo.add_child(_camara)
	var luz := DirectionalLight3D.new()
	luz.rotation_degrees = Vector3(-35, 25, 0)
	_mundo.add_child(luz)

	var forma := QuadMesh.new()
	forma.size = _lienzo * PIXEL
	_placa.mesh = forma
	_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_material.blend_mode = BaseMaterial3D.BLEND_MODE_PREMULT_ALPHA
	_material.cull_mode = BaseMaterial3D.CULL_DISABLED
	_material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR
	_material.albedo_texture = _ui.get_texture()
	_placa.material_override = _material
	_placa.position = -_en_placa(_zona.get_center())
	_mundo.add_child(_pivote)
	_pivote.add_child(_placa)
	_placa.add_child(_soporte)

	var imagen := TextureRect.new()
	imagen.texture = _mundo.get_texture()
	imagen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	imagen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	# La textura ya trae el color multiplicado por su transparencia.
	var mezcla := CanvasItemMaterial.new()
	mezcla.blend_mode = CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA
	imagen.material = mezcla
	add_child(imagen)
	imagen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	resized.connect(_medir)
	mouse_entered.connect(func(): _ui.notification(NOTIFICATION_VP_MOUSE_ENTER))
	mouse_exited.connect(func(): _ui.notification(NOTIFICATION_VP_MOUSE_EXIT))
	_medir()

func aparecer(junto_a: Node3D = null) -> void:
	_seguido = junto_a
	mouse_filter = Control.MOUSE_FILTER_STOP
	_ui.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_mundo.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	show()
	actualizar()
	_animar(1.0, ventana.get_meta("animacion", 0.25))

func desaparecer() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_animar(0.0, ventana.get_meta("animacion", 0.25) * 0.6)
	_efecto.tween_callback(_apagar)

func _apagar() -> void:
	hide()
	ventana.hide()
	_ui.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_mundo.render_target_update_mode = SubViewport.UPDATE_DISABLED

func _animar(hasta: float, segundos: float) -> void:
	if _efecto:
		_efecto.kill()
	_efecto = create_tween().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	_efecto.tween_property(self, "_apertura", hasta, segundos)
	_colocar()

func _process(delta: float) -> void:
	if not visible:
		return
	# El panel se balancea un poco hacia el ratón.
	var raton := (get_local_mouse_position() / size - Vector2(0.5, 0.5)).clampf(-0.5, 0.5)
	_balanceo = _balanceo.lerp(raton * 7.0, minf(delta * 5.0, 1.0))
	_soporte.rotate_y(delta * 0.9)
	_colocar()

func _colocar() -> void:
	var escala: float = ventana.get_meta("escala")
	var lado: int = ventana.get_meta("lado")
	var medio := _lienzo.y * PIXEL / 2.0
	var ancho := _zona.size.x * PIXEL * escala
	var borde := maxf(medio * size.x / size.y - ancho / 2.0 - 0.1, 0.0)
	var centro := Vector2(borde * lado, 0.0)
	if is_instance_valid(_seguido) and _seguido.is_inside_tree():
		var camara := _seguido.get_viewport().get_camera_3d()
		if camara and not camara.is_position_behind(_seguido.global_position):
			var punto := camara.unproject_position(_seguido.global_position) / size
			centro.x = (punto.x - 0.5) * 2.0 * medio * size.x / size.y + (ancho / 2.0 + 0.12) * lado
			centro.y = (0.5 - punto.y) * 2.0 * medio
			var alto := maxf(medio - _zona.size.y * PIXEL * escala / 2.0 - 0.05, 0.0)
			centro = centro.clamp(Vector2(-borde, -alto), Vector2(borde, alto))
	var giro: float = ventana.get_meta("giro")
	_pivote.position = Vector3(centro.x, centro.y, -0.5 * (1.0 - _apertura))
	_pivote.rotation_degrees = Vector3(ventana.get_meta("inclinacion") + _balanceo.y, giro + _balanceo.x + (70.0 if giro > 0.0 else -70.0) * (1.0 - _apertura), 0.0)
	_pivote.scale = Vector3.ONE * escala * lerpf(0.7, 1.0, _apertura)
	_material.albedo_color = Color(_apertura, _apertura, _apertura, _apertura)
	_soporte.visible = _apertura > 0.6

func _medir() -> void:
	_mundo.size = Vector2i(size.max(Vector2(2, 2)))

func _en_placa(p: Vector2) -> Vector3:
	return Vector3(p.x - _lienzo.x / 2.0, _lienzo.y / 2.0 - p.y, 0.0) * PIXEL

## Pasa un punto de la pantalla a la ventana dibujada en el panel.
func a_ventana(punto: Vector2) -> Vector2:
	var origen := _placa.to_local(_camara.project_ray_origin(punto))
	var destino := _placa.to_local(_camara.project_ray_origin(punto) + _camara.project_ray_normal(punto))
	var rumbo := destino - origen
	if absf(rumbo.z) < 0.00001:
		return Vector2(-1, -1)
	var toque := origen - rumbo * (origen.z / rumbo.z)
	return Vector2(toque.x / PIXEL + _lienzo.x / 2.0, _lienzo.y / 2.0 - toque.y / PIXEL)

## Al revés: dónde se ve en pantalla un punto de la ventana.
func a_pantalla(punto: Vector2) -> Vector2:
	return _camara.unproject_position(_placa.to_global(_en_placa(punto)))

# Fuera del panel el ratón sigue llegando al juego y al HUD.
func _has_point(punto: Vector2) -> bool:
	return _zona.has_point(a_ventana(punto))

func _gui_input(evento: InputEvent) -> void:
	if not (evento is InputEventMouse):
		return
	_raton = evento.position
	var suelta: bool = evento is InputEventMouseButton and evento.button_index == MOUSE_BUTTON_LEFT and not evento.pressed
	if suelta and _ui.gui_is_dragging() and not _has_point(evento.position):
		# Arrastre desde el panel hasta el HUD, por ejemplo a la barra rápida.
		var datos: Variant = _ui.gui_get_drag_data()
		for pantalla in juego._pantallas():
			var destino: Dictionary = {} if pantalla.has_meta("ventana") else juego.casilla_en(pantalla, evento.global_position)
			if not destino.is_empty() and datos is Dictionary and datos.has("lumbre"):
				juego.mover(datos.contenedor, datos.indice, destino.contenedor, destino.indice)
	var copia: InputEventMouse = evento.duplicate()
	copia.position = a_ventana(evento.position)
	copia.global_position = copia.position
	if evento is InputEventMouseMotion:
		copia.relative = copia.position - a_ventana(evento.position - evento.relative)
	_ui.push_input(copia, true)
	accept_event()

func _can_drop_data(_punto: Vector2, datos: Variant) -> bool:
	return datos is Dictionary and datos.has("lumbre") and not juego.casilla_en(ventana, a_ventana(_raton)).is_empty()

func _drop_data(_punto: Vector2, datos: Variant) -> void:
	var destino: Dictionary = juego.casilla_en(ventana, a_ventana(_raton))
	juego.mover(datos.contenedor, datos.indice, destino.contenedor, destino.indice)

## Pone el modelo 3D del objeto elegido delante de su descripción.
func actualizar() -> void:
	if not ventana.get_meta("modelo3d", false):
		return
	var hueco := _detalle(ventana)
	var id: String = juego.casilla_elegida().get("id", "") if hueco else ""
	if hueco:
		var caja := hueco.get_global_rect()
		_soporte.position = _en_placa(Vector2(caja.get_center().x, caja.end.y - caja.size.x * 0.5)) + Vector3(0, 0, 0.1)
	if id == _objeto:
		return
	_objeto = id
	for viejo in _soporte.get_children():
		viejo.queue_free()
	var modelo: Node3D = juego.BaseLumbre.modelo(id) if id != "" else null
	if modelo == null:
		return
	var limites := _limites(modelo, Transform3D.IDENTITY)
	var ajuste := hueco.size.x * PIXEL * 0.8 / maxf(limites.size.length(), 0.001)
	modelo.scale = Vector3.ONE * ajuste
	modelo.position = -limites.get_center() * ajuste
	_soporte.rotation = Vector3.ZERO
	_soporte.add_child(modelo)

func _detalle(raiz: Node) -> Control:
	for hijo in raiz.get_children():
		if hijo is Control and hijo.is_visible_in_tree():
			if hijo.has_meta("detalle"):
				return hijo
			var dentro := _detalle(hijo)
			if dentro:
				return dentro
	return null

func _limites(nodo: Node, base: Transform3D) -> AABB:
	var total := AABB()
	var actual: Transform3D = base * nodo.transform if nodo is Node3D else base
	if nodo is MeshInstance3D:
		total = actual * nodo.get_aabb()
	for hijo in nodo.get_children():
		var suyo := _limites(hijo, actual)
		if suyo.has_volume():
			total = suyo if not total.has_volume() else total.merge(suyo)
	return total

# Dentro del panel no hay juego que difuminar: el cristal queda solo transparente.
func _sin_cristal(raiz: Node) -> void:
	for hijo in raiz.get_children():
		if hijo is Panel and hijo.material is ShaderMaterial:
			hijo.material = null
		_sin_cristal(hijo)
`;

export const GD_MEDIDOR = String.raw`extends Control
## Anillo, orbe, fila de corazones o barra por segmentos. «value» va de 0 a 1, como en una ProgressBar.

@export var valor: float = 1.0
@export_enum("barra", "anillo", "orbe", "corazones") var forma: String = "barra"
@export var imagen: Texture2D ## Corazones
@export var columnas: int = 10 ## Corazones por fila
@export var segmentos: int = 1
@export var grosor: float = 14.0
@export var arco: float = 360.0
@export var inicio: float = 0.0
@export var hueco: float = 6.0
@export var desde_centro: bool = false ## Barra que crece desde el medio y acaba en punta
@export var imagen_borde: Color = Color.WHITE ## Orbe: su aro
@export var color: Color = Color.WHITE
@export var fondo: Color = Color.BLACK
@export var caja_vacia: StyleBox
@export var caja_llena: StyleBox

var value: float:
	get:
		return valor
	set(nuevo):
		valor = clampf(nuevo, 0.0, 1.0)
		queue_redraw()

var _filas: int = 1

func _ready() -> void:
	_filas = ceili(float(segmentos) / columnas)

func _process(_delta: float) -> void:
	if forma == "orbe" and is_visible_in_tree():
		queue_redraw()

func _draw() -> void:
	if forma == "orbe":
		_orbe()
		return
	for i in segmentos:
		var lleno := clampf(valor * segmentos - i, 0.0, 1.0)
		if forma == "corazones":
			_corazon(i, lleno)
		elif forma == "anillo":
			var radio := (minf(size.x, size.y) - grosor) / 2.0
			var paso := deg_to_rad(arco) / segmentos
			var corte := hueco / maxf(radio, 1.0) if segmentos > 1 else 0.0
			var desde := -PI / 2.0 + deg_to_rad(inicio) + paso * i + corte / 2.0
			var tramo := paso - corte
			draw_arc(size / 2.0, radio, desde, desde + tramo, 64, fondo, grosor, true)
			if lleno > 0.0:
				draw_arc(size / 2.0, radio, desde, desde + tramo * lleno, 64, color, grosor, true)
		else:
			if desde_centro:
				_postura()
				return
			var ancho := (size.x - hueco * (segmentos - 1)) / segmentos
			var caja := Rect2((ancho + hueco) * i, 0, ancho, size.y)
			draw_style_box(caja_vacia, caja)
			if lleno > 0.0:
				caja.size.x *= lleno
				draw_style_box(caja_llena, caja)

## Se vacían por cuartos.
func _corazon(i: int, lleno: float) -> void:
	# El tamaño lo fija el diseño: si ganas corazones, crecen hacia abajo sin encogerse.
	var lado := minf((size.x - hueco * (columnas - 1)) / columnas, (size.y - hueco * (_filas - 1)) / _filas)
	var caja := Rect2(Vector2(i % columnas, i / columnas) * (lado + hueco), Vector2(lado, lado))
	draw_texture_rect(imagen, caja.grow(lado * 0.09), false, Color(0, 0, 0, 0.55))
	draw_texture_rect(imagen, caja, false, fondo)
	lleno = ceilf(lleno * 4.0 - 0.001) / 4.0
	if lleno > 0.0:
		var t := imagen.get_size()
		draw_texture_rect_region(imagen, Rect2(caja.position, Vector2(lado * lleno, lado)), Rect2(Vector2.ZERO, Vector2(t.x * lleno, t.y)), color)

func _orbe() -> void:
	var radio := minf(size.x, size.y) / 2.0 - grosor
	var centro := size / 2.0
	draw_circle(centro, radio, fondo)
	if valor > 0.0:
		var t := Time.get_ticks_msec() / 1000.0
		var nivel := centro.y + radio - radio * 2.0 * valor
		var puntos := PackedVector2Array()
		for k in 33:
			var x := lerpf(-radio, radio, k / 32.0)
			var alto := sqrt(maxf(radio * radio - x * x, 0.0))
			var ola := sin(x * 0.09 + t * 2.2) * radio * 0.035 * (1.0 if valor < 1.0 else 0.0)
			puntos.append(centro + Vector2(x, clampf(nivel + ola - centro.y, -alto, alto)))
		for k in 33:
			var x := lerpf(radio, -radio, k / 32.0)
			puntos.append(centro + Vector2(x, sqrt(maxf(radio * radio - x * x, 0.0)) + 0.01))
		if not Geometry2D.triangulate_polygon(puntos).is_empty():
			draw_colored_polygon(puntos, color)
	draw_arc(centro, radio + grosor / 2.0, 0.0, TAU, 72, imagen_borde, grosor, true)

func _postura() -> void:
	var c := size / 2.0
	var alto := size.y / 2.0
	var huso := func(medio: float, h: float) -> PackedVector2Array:
		var punta := minf(medio, size.x * 0.06)
		return PackedVector2Array([c + Vector2(-medio, 0), c + Vector2(-medio + punta, -h), c + Vector2(medio - punta, -h), c + Vector2(medio, 0), c + Vector2(medio - punta, h), c + Vector2(-medio + punta, h)])
	draw_colored_polygon(huso.call(size.x / 2.0, alto), fondo)
	if valor > 0.01:
		draw_colored_polygon(huso.call(size.x / 2.0 * valor, alto * 0.72), color)
	draw_rect(Rect2(c - Vector2(1.5, alto * 1.5), Vector2(3, alto * 3.0)), imagen_borde)
`;

export const GD_MALETIN = String.raw`extends Control
## Maletín: cada objeto ocupa varias casillas. Se arrastra con el ratón y se gira con R o clic derecho.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var columnas: int = 10
@export var filas: int = 6
@export var lado: float = 60.0
@export var separacion: float = 2.0
@export var caja: StyleBox
@export var caja_objeto: StyleBox
@export var caja_elegida: StyleBox
@export var fuente: Font
@export var tamano: int = 22
@export var color: Color = Color.WHITE
@export var color_tecla: Color = Color.WHITE

var juego: Node
var pantalla: Control
var _arrastrado := -1
var _girado := false
var _agarre := Vector2.ZERO ## Casilla del objeto por la que se coge, en fracción
var _raton := Vector2.ZERO
var _origen := Vector2.ZERO
var _movido := false
var _imagenes: Dictionary = {} ## Sin guardarlas, Godot las libera antes de pintarlas

func enlazar(nuevo_juego: Node, nueva_pantalla: Control) -> void:
	juego = nuevo_juego
	pantalla = nueva_pantalla
	visibility_changed.connect(func(): _arrastrado = -1)

func actualizar() -> void:
	columnas = juego.maletin_tamano.x
	filas = juego.maletin_tamano.y
	if _arrastrado >= juego.maletin.size():
		_arrastrado = -1
	queue_redraw()

func girar() -> bool:
	if _arrastrado < 0 or not _movido:
		return false
	_girado = not _girado
	_agarre = Vector2(_agarre.y, _agarre.x)
	pantalla.sonar("pasar")
	queue_redraw()
	return true

func _rect(celda: Vector2, medida: Vector2) -> Rect2:
	return Rect2(celda * (lado + separacion), medida * (lado + separacion) - Vector2(separacion, separacion))

func _celda(punto: Vector2) -> Vector2i:
	return Vector2i((punto / (lado + separacion)).floor())

func _medidas_arrastre() -> Vector2i:
	var c: Dictionary = juego.maletin[_arrastrado].duplicate()
	c.girado = _girado
	return juego.medidas(c)

func _destino() -> Vector2i:
	return Vector2i((_raton / (lado + separacion) - _agarre * Vector2(_medidas_arrastre())).round())

func _gui_input(evento: InputEvent) -> void:
	if juego == null:
		return
	if evento is InputEventMouseMotion:
		_raton = evento.position
		if _arrastrado >= 0:
			if not _movido and _raton.distance_to(_origen) > 6.0:
				_movido = true
				pantalla.sonar("coger")
			queue_redraw()
	elif evento is InputEventMouseButton:
		_raton = evento.position
		if evento.button_index == MOUSE_BUTTON_RIGHT and evento.pressed:
			if not girar():
				var i := _bajo(_raton)
				if i >= 0:
					juego.usar("maletin", i)
		elif evento.button_index == MOUSE_BUTTON_LEFT:
			if evento.pressed:
				_pulsar(evento.double_click)
			elif _arrastrado >= 0:
				var i := _arrastrado
				_arrastrado = -1
				if _movido:
					var destino := Vector2i.ZERO
					_arrastrado = i
					destino = _destino()
					_arrastrado = -1
					juego.seleccion = {"contenedor": "maletin", "indice": i}
					juego.mover_en_maletin(i, destino, _girado)
				_movido = false
				queue_redraw()
		accept_event()

func _pulsar(doble: bool) -> void:
	var i := _bajo(_raton)
	if i < 0:
		juego.elegir("maletin", -1)
		return
	if doble:
		juego.usar("maletin", i)
		return
	juego.elegir("maletin", i)
	var c: Dictionary = juego.maletin[i]
	_arrastrado = i
	_movido = false
	_girado = c.girado
	_origen = _raton
	_agarre = (_raton / (lado + separacion) - Vector2(c.x, c.y)) / Vector2(juego.medidas(c))

func _bajo(punto: Vector2) -> int:
	var debajo: Array = juego.en_zona(_celda(punto), Vector2i.ONE)
	return debajo[0] if not debajo.is_empty() else -1

func _draw() -> void:
	for y in filas:
		for x in columnas:
			var r := _rect(Vector2(x, y), Vector2.ONE)
			draw_style_box(caja, r)
			var m := r.get_center()
			var cruz := Color(color, 0.16)
			draw_line(m - Vector2(3, 3), m + Vector2(3, 3), cruz)
			draw_line(m - Vector2(3, -3), m + Vector2(3, -3), cruz)
	if juego == null:
		return
	for i in juego.maletin.size():
		if i != _arrastrado or not _movido:
			var c: Dictionary = juego.maletin[i]
			_ficha(c, _rect(Vector2(c.x, c.y), juego.medidas(c)), c.girado, juego.seleccion == {"contenedor": "maletin", "indice": i})
	if _arrastrado >= 0 and _movido:
		var medida := _medidas_arrastre()
		var destino := _destino()
		var debajo: Array = juego.en_zona(destino, medida, _arrastrado)
		if not debajo.has(-1):
			draw_rect(_rect(destino, medida), Color(0.45, 0.85, 0.5, 0.28) if debajo.is_empty() else Color(0.9, 0.75, 0.3, 0.28) if debajo.size() == 1 else Color(0.9, 0.3, 0.25, 0.3))
		var r := _rect(Vector2.ZERO, medida)
		r.position = _raton - _agarre * r.size
		_ficha(juego.maletin[_arrastrado], r, _girado, true)

func _ficha(c: Dictionary, r: Rect2, girado: bool, elegida: bool) -> void:
	draw_style_box(caja_elegida if elegida else caja_objeto, r)
	var o: Dictionary = BaseLumbre.objeto(c.id)
	if o.icono != "":
		if not _imagenes.has(c.id):
			_imagenes[c.id] = load("res://lumbre/" + o.icono)
		var imagen: Texture2D = _imagenes[c.id]
		var hueco := (Vector2(r.size.y, r.size.x) if girado else r.size) - Vector2(8, 8)
		var escala := minf(hueco.x / imagen.get_width(), hueco.y / imagen.get_height())
		var medida := imagen.get_size() * escala
		draw_set_transform(r.get_center(), PI / 2.0 if girado else 0.0)
		draw_texture_rect(imagen, Rect2(-medida / 2.0, medida), false, Color.WHITE if o.foto else Color(o.colorRareza))
		draw_set_transform(Vector2.ZERO)
	# Esquina doblada en lo elegido, número de atajo y cantidad.
	if elegida:
		var e := r.position + Vector2(r.size.x - 4, 4)
		draw_colored_polygon(PackedVector2Array([e, e - Vector2(16, 0), e + Vector2(0, 16)]), Color(color, 0.8))
	for numero in juego.atajos:
		if juego.atajos[numero] == c.id:
			draw_rect(Rect2(r.position + Vector2(5, 5), Vector2(20, 20)), color_tecla)
			draw_string(fuente, r.position + Vector2(5, 21), numero, HORIZONTAL_ALIGNMENT_CENTER, 20, 17, Color.BLACK if color_tecla.get_luminance() > 0.45 else Color.WHITE)
	if int(o.pila) > 1:
		draw_string(fuente, Vector2(r.position.x, r.end.y - 7), str(c.cantidad), HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 8, tamano, color)
`;

export const GD_ATRIBUTOS = String.raw`extends Control
## Barras con los atributos del objeto elegido, de 0 a 100.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var columnas: int = 2
@export var separacion: float = 24.0
@export var caja: StyleBox
@export var fuente: Font
@export var tamano: int = 22
@export var color: Color = Color.WHITE

var juego: Node

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func actualizar() -> void:
	queue_redraw()

func _draw() -> void:
	draw_style_box(caja, Rect2(Vector2.ZERO, size))
	if juego == null or juego.casilla_elegida().is_empty():
		return
	var margen := 18.0
	var ancho := (size.x - margen * 2.0 - separacion * (columnas - 1)) / columnas
	var alto := tamano * 1.95
	var i := 0
	for a in BaseLumbre.objeto(juego.casilla_elegida().id).atributos:
		var p := Vector2(margen + (i % columnas) * (ancho + separacion), margen + (i / columnas) * alto)
		if p.y + alto > size.y + 4.0:
			return
		draw_string(fuente, p + Vector2(0, tamano), String(a.clave).capitalize(), HORIZONTAL_ALIGNMENT_LEFT, ancho * 0.75, tamano, color)
		draw_string(fuente, p + Vector2(0, tamano), str(a.valor).trim_suffix(".0"), HORIZONTAL_ALIGNMENT_RIGHT, ancho, tamano, Color(color, 0.7))
		var y := p.y + tamano * 1.4
		draw_line(Vector2(p.x, y), Vector2(p.x + ancho, y), Color(color, 0.25), 3.0)
		draw_line(Vector2(p.x, y), Vector2(p.x + ancho * clampf(a.valor / 100.0, 0.0, 1.0), y), color, 3.0)
		for x in [p.x, p.x + ancho]:
			draw_line(Vector2(x, y - 5), Vector2(x, y + 5), Color(color, 0.8), 2.0)
		i += 1
`;

export const GD_MINIMAPA = String.raw`extends Control
## Minimapa: mira tu mundo desde arriba (o de lejos, en 2D) y sigue al nodo de $Lumbre.seguir().

@export var redondo: bool = true
@export var alcance: float = 40.0 ## Cuánto mundo se ve de alto: metros en 3D, píxeles en 2D
@export var altura: float = 80.0 ## En 3D, a qué altura vuela la cámara. Bájala en interiores
@export var fondo: Color = Color(0.1, 0.12, 0.12)
@export var borde: Color = Color.WHITE
@export var grosor: float = 3.0
@export var color: Color = Color.WHITE

const RECORTE := "shader_type canvas_item;
uniform bool redondo = true;
uniform vec2 medida = vec2(1.0);
void fragment() {
	if (redondo) {
		float d = length(UV - vec2(0.5)) * 2.0;
		COLOR.a *= 1.0 - smoothstep(1.0 - 3.0 / medida.x, 1.0, d);
	}
}"

var juego: Node
var _vista := SubViewport.new()
var _imagen := TextureRect.new()
var _camara3d := Camera3D.new()
var _camara2d := Camera2D.new()

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func _ready() -> void:
	_vista.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_vista)
	_camara3d.projection = Camera3D.PROJECTION_ORTHOGONAL
	_camara3d.rotation_degrees.x = -90
	_camara3d.far = 1000.0
	_vista.add_child(_camara3d)
	_vista.add_child(_camara2d)
	_imagen.texture = _vista.get_texture()
	_imagen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_imagen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_imagen.show_behind_parent = true
	var material_nuevo := ShaderMaterial.new()
	material_nuevo.shader = Shader.new()
	material_nuevo.shader.code = RECORTE
	material_nuevo.set_shader_parameter("redondo", redondo)
	material_nuevo.set_shader_parameter("medida", size)
	_imagen.material = material_nuevo
	add_child(_imagen)
	_imagen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_vista.size = Vector2i(size.max(Vector2(2, 2)))

func _process(_delta: float) -> void:
	var nodo: Node = juego._seguido if juego and is_instance_valid(juego._seguido) else null
	var activo := nodo != null and is_visible_in_tree()
	_imagen.visible = activo
	_vista.render_target_update_mode = SubViewport.UPDATE_ALWAYS if activo else SubViewport.UPDATE_DISABLED
	queue_redraw()
	if not activo:
		return
	if nodo is Node3D:
		if _vista.world_3d != nodo.get_world_3d():
			_vista.world_3d = nodo.get_world_3d()
			_camara3d.make_current()
		_camara3d.size = alcance
		_camara3d.global_position = nodo.global_position + Vector3(0, altura, 0)
	elif nodo is Node2D:
		if _vista.world_2d != nodo.get_world_2d():
			_vista.world_2d = nodo.get_world_2d()
			_camara2d.make_current()
		_camara2d.zoom = Vector2.ONE * size.y / alcance
		_camara2d.global_position = nodo.global_position

func _draw() -> void:
	var c := size / 2.0
	var radio := minf(size.x, size.y) / 2.0
	var nodo: Node = juego._seguido if juego and is_instance_valid(juego._seguido) else null
	if nodo == null:
		if redondo:
			draw_circle(c, radio, fondo)
		else:
			draw_rect(Rect2(Vector2.ZERO, size), fondo)
	if redondo:
		draw_arc(c, radio - grosor / 2.0, 0.0, TAU, 96, borde, grosor, true)
	else:
		draw_rect(Rect2(Vector2.ZERO, size), borde, false, grosor)
	var giro := 0.0
	if nodo is Node3D:
		var frente: Vector3 = -nodo.global_basis.z
		giro = atan2(frente.x, -frente.z)
	elif nodo is Node2D:
		giro = nodo.global_rotation
	draw_set_transform(c, giro)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -13), Vector2(9, 10), Vector2(0, 5), Vector2(-9, 10)]), color)
	draw_set_transform(Vector2.ZERO)
`;

export const GD_ESCAPARATE = String.raw`extends Control
## Muestra en 3D el objeto elegido, o a tu personaje si pones $Lumbre.personaje. Se gira arrastrando.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

var juego: Node
var _vista := SubViewport.new()
var _camara := Camera3D.new()
var _soporte := Node3D.new()
var _mostrado := ""

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func _ready() -> void:
	_vista.own_world_3d = true
	_vista.transparent_bg = true
	_vista.msaa_3d = Viewport.MSAA_4X
	_vista.size = Vector2i(size.max(Vector2(2, 2)))
	_vista.render_target_update_mode = SubViewport.UPDATE_WHEN_PARENT_VISIBLE
	add_child(_vista)
	var ambiente := Environment.new()
	ambiente.background_mode = Environment.BG_CLEAR_COLOR
	ambiente.sky = Sky.new()
	ambiente.sky.sky_material = ProceduralSkyMaterial.new()
	ambiente.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	ambiente.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	_camara.environment = ambiente
	_camara.fov = 30.0
	_vista.add_child(_camara)
	var luz := DirectionalLight3D.new()
	luz.rotation_degrees = Vector3(-35, 30, 0)
	_vista.add_child(luz)
	_vista.add_child(_soporte)
	var imagen := TextureRect.new()
	imagen.texture = _vista.get_texture()
	imagen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	imagen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(imagen)
	imagen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func actualizar() -> void:
	var id: String = "@" if juego.personaje else juego.casilla_elegida().get("id", "")
	if id == _mostrado:
		return
	_mostrado = id
	for viejo in _soporte.get_children():
		viejo.queue_free()
	var modelo: Node3D = juego.personaje.instantiate() if id == "@" else BaseLumbre.modelo(id) if id != "" else null
	if modelo == null:
		return
	var limites := _limites(modelo, Transform3D.IDENTITY)
	modelo.position -= limites.get_center()
	_soporte.rotation = Vector3(0.12, -0.35, 0)
	_soporte.add_child(modelo)
	_camara.position.z = maxf(limites.size.y, limites.size.x * size.y / size.x) / 2.0 / tan(deg_to_rad(15.0)) * 1.15 + limites.size.z / 2.0
	_camara.far = _camara.position.z * 4.0 + 10.0

func _process(delta: float) -> void:
	if is_visible_in_tree() and _mostrado != "@" and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_soporte.rotate_y(delta * 0.6)

func _gui_input(evento: InputEvent) -> void:
	if evento is InputEventMouseMotion and evento.button_mask & MOUSE_BUTTON_MASK_LEFT:
		_soporte.rotate_y(evento.relative.x * 0.01)
		accept_event()

func _limites(nodo: Node, base: Transform3D) -> AABB:
	var total := AABB()
	var actual: Transform3D = base * nodo.transform if nodo is Node3D else base
	if nodo is VisualInstance3D:
		total = actual * nodo.get_aabb()
	for hijo in nodo.get_children():
		var suyo := _limites(hijo, actual)
		if suyo.has_volume():
			total = suyo if not total.has_volume() else total.merge(suyo)
	return total
`;

export const GD_TABLERO = String.raw`extends Control
## Tablero de casos: tarjetas clavadas y unidas con hilo. Se arrastra, se acerca con la rueda y se pulsa para leer.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
const TARJETAS := {"carpeta": Vector2(250, 320), "nota": Vector2(220, 240), "foto": Vector2(200, 236)}
const PASO := Vector2(330, 270)
const EN_FILA := 4

@export var categoria: String = ""
@export var carpeta: Texture2D
@export var nota: Texture2D
@export var foto: Texture2D
@export var fuente: Font
@export var tamano: int = 24
@export var color: Color = Color.WHITE ## Letra del texto que se lee abajo
@export var fondo: Color = Color(0, 0, 0, 0.8)
@export var hilo: Color = Color(0.75, 0.15, 0.12)

var juego: Node
var pantalla: Control
var _tarjetas: Array = []
var _imagenes: Dictionary = {}
var _escala := 1.0
var _desplaza := Vector2.ZERO
var _elegida := ""
var _arrastra := false
var _movido := 0.0
var _aparece: Dictionary = {}

func enlazar(nuevo_juego: Node, nueva_pantalla: Control) -> void:
	juego = nuevo_juego
	pantalla = nueva_pantalla

func actualizar() -> void:
	var fichas := BaseLumbre.todas_las_fichas().filter(func(f): return f.categoria == categoria and juego.fichas.has(f.id))
	var antes := _tarjetas.size()
	_tarjetas = _tender(fichas)
	for t in _tarjetas:
		if not _aparece.has(t.id):
			_aparece[t.id] = Time.get_ticks_msec() if antes > 0 else 0
	if antes != _tarjetas.size():
		_encajar()
	queue_redraw()

func _tender(fichas: Array) -> Array:
	var ids := fichas.map(func(f): return f.id)
	var puestas: Array = []
	var vistas: Dictionary = {}
	var fila := [0]
	for f in fichas:
		if f.enlace == "" or f.enlace == f.id or not ids.has(f.enlace):
			_colgar(f, 0, fichas, puestas, vistas, fila)
	for f in fichas:
		_colgar(f, 0, fichas, puestas, vistas, fila)
	return puestas

func _colgar(f: Dictionary, nivel: int, fichas: Array, puestas: Array, vistas: Dictionary, fila: Array) -> float:
	if vistas.has(f.id):
		return NAN
	vistas[f.id] = true
	var alturas: Array = []
	var sueltas: Array = []
	for h in fichas:
		if h.enlace != f.id or vistas.has(h.id):
			continue
		if not fichas.any(func(x): return x.enlace == h.id):
			sueltas.append(h)
			continue
		var y := _colgar(h, nivel + 1, fichas, puestas, vistas, fila)
		if not is_nan(y):
			alturas.append(y)
	# Las que no tienen nada debajo van en fila, enhebradas una tras otra.
	for i in sueltas.size():
		vistas[sueltas[i].id] = true
		if i % EN_FILA == 0:
			alturas.append(fila[0] * PASO.y)
			fila[0] += 1
		puestas.append({"id": sueltas[i].id, "desde": sueltas[i - 1].id if i % EN_FILA else f.id, "clase": "foto" if sueltas[i].icono != "" else "nota", "sitio": Vector2((nivel + 1 + i % EN_FILA) * PASO.x, alturas[-1])})
	var altura: float
	if alturas.is_empty():
		altura = fila[0] * PASO.y
		fila[0] += 1
	else:
		altura = (alturas.min() + alturas.max()) / 2.0
	puestas.append({"id": f.id, "desde": f.enlace, "clase": "carpeta" if nivel == 0 else "foto" if f.icono != "" else "nota", "sitio": Vector2(nivel * PASO.x, altura)})
	return altura

func _encajar() -> void:
	if _tarjetas.is_empty():
		return
	var caja := Rect2(_tarjetas[0].sitio, Vector2.ZERO)
	for t in _tarjetas:
		var m: Vector2 = TARJETAS[t.clase]
		caja = caja.merge(Rect2(t.sitio - m / 2.0, m))
	caja = caja.grow(40)
	_escala = clampf(minf(size.x / caja.size.x, size.y / caja.size.y), 0.3, 1.15)
	_desplaza = size / 2.0 - caja.get_center() * _escala

func _process(_delta: float) -> void:
	# Solo mientras alguna tarjeta nueva esté cayendo sobre el tablero.
	if is_visible_in_tree() and _aparece.values().any(func(t): return Time.get_ticks_msec() - t < 700):
		queue_redraw()

func _alfiler(t: Dictionary) -> Vector2:
	return t.sitio - Vector2(0, TARJETAS[t.clase].y * 0.44)

func _draw() -> void:
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		_tarjeta(t)
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		for otra in _tarjetas:
			if otra.id == t.desde and otra.id != t.id:
				_hilo(_alfiler(otra), _alfiler(t))
	draw_set_transform(_desplaza, 0.0, Vector2.ONE * _escala)
	for t in _tarjetas:
		var p := _alfiler(t)
		draw_circle(p + Vector2(3, 4), 7.0, Color(0, 0, 0, 0.45))
		draw_circle(p, 7.0, hilo)
		draw_circle(p - Vector2(2, 2), 2.5, Color(1, 1, 1, 0.6))
	draw_set_transform(Vector2.ZERO)
	if _elegida != "":
		_lectura()

func _hilo(a: Vector2, b: Vector2) -> void:
	var puntos := PackedVector2Array()
	var sombra := PackedVector2Array()
	for i in 17:
		var k := i / 16.0
		var p := a.lerp(b, k) + Vector2(0, sin(k * PI) * a.distance_to(b) * 0.05)
		puntos.append(p)
		sombra.append(p + Vector2(4, 6))
	draw_polyline(sombra, Color(0, 0, 0, 0.35), 3.0, true)
	draw_polyline(puntos, hilo, 3.0, true)

func _tarjeta(t: Dictionary) -> void:
	var f: Dictionary = BaseLumbre.ficha(t.id)
	var m: Vector2 = TARJETAS[t.clase]
	var nueva := clampf((Time.get_ticks_msec() - _aparece.get(t.id, 0)) / 450.0, 0.0, 1.0)
	var salto := 1.0 + 0.5 * pow(1.0 - nueva, 3.0)
	var giro := deg_to_rad((t.id.hash() % 9) - 4)
	draw_set_transform(_desplaza + t.sitio * _escala, giro, Vector2.ONE * _escala * salto)
	var caja := Rect2(-m / 2.0, m)
	if t.id == _elegida:
		draw_rect(caja.grow(7), Color(hilo, 0.9), false, 4.0)
	draw_texture_rect({"carpeta": carpeta, "nota": nota, "foto": foto}[t.clase], caja, false, Color(1, 1, 1, nueva))
	var tinta := Color(0.13, 0.11, 0.09, nueva)
	if t.clase == "foto":
		if not _imagenes.has(t.id):
			_imagenes[t.id] = load("res://lumbre/" + f.icono)
		draw_texture_rect(_imagenes[t.id], Rect2(-m.x * 0.27, -m.y * 0.39, m.x * 0.52, m.x * 0.52), false, Color(1, 1, 1, 0.85 * nueva) if f.foto else Color(0.82, 0.88, 0.84, 0.85 * nueva))
		_escribir(f.titulo, Rect2(caja.position + Vector2(12, m.y * 0.76), Vector2(m.x - 30, m.y * 0.2)), 19, tinta, 2)
	elif t.clase == "nota":
		_escribir(f.titulo, Rect2(caja.position + Vector2(14, 12), Vector2(m.x - 34, 50)), 25, tinta, 2)
		_escribir(f.texto, Rect2(caja.position + Vector2(14, m.y * 0.31), Vector2(m.x - 34, m.y * 0.62)), 17, tinta, 7)
	else:
		_escribir(f.titulo, Rect2(caja.position + Vector2(24, m.y * 0.4), Vector2(m.x - 60, m.y * 0.4)), 32, tinta, 4)

func _escribir(texto: String, caja: Rect2, cuerpo: int, tinta: Color, lineas: int) -> void:
	draw_multiline_string(fuente, caja.position + Vector2(0, fuente.get_ascent(cuerpo)), texto, HORIZONTAL_ALIGNMENT_CENTER if lineas <= 4 else HORIZONTAL_ALIGNMENT_LEFT, caja.size.x, cuerpo, lineas, tinta)

func _lectura() -> void:
	var f: Dictionary = BaseLumbre.ficha(_elegida)
	var ancho := minf(size.x * 0.72, 1000.0)
	var alto := fuente.get_multiline_string_size(f.texto, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, tamano).y + tamano * 2.9
	var caja := Rect2(Vector2((size.x - ancho) / 2.0, size.y - alto - 10), Vector2(ancho, alto))
	draw_rect(caja, fondo)
	draw_rect(Rect2(caja.position, Vector2(4, alto)), hilo)
	draw_string(fuente, caja.position + Vector2(24, tamano * 1.6), f.titulo, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, int(tamano * 1.25), color)
	draw_multiline_string(fuente, caja.position + Vector2(24, tamano * 3.0), f.texto, HORIZONTAL_ALIGNMENT_LEFT, ancho - 48, tamano, -1, Color(color, 0.85))

func en_pantalla(id: String) -> Vector2:
	for t in _tarjetas:
		if t.id == id:
			return global_position + _desplaza + t.sitio * _escala
	return Vector2(-1, -1)

func _gui_input(evento: InputEvent) -> void:
	if evento is InputEventMouseMotion and _arrastra:
		_desplaza += evento.relative
		_movido += evento.relative.length()
		queue_redraw()
	elif evento is InputEventMouseButton:
		if evento.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN] and evento.pressed:
			var nueva := clampf(_escala * (1.12 if evento.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.12), 0.3, 2.5)
			_desplaza = evento.position - (evento.position - _desplaza) * nueva / _escala
			_escala = nueva
			queue_redraw()
		elif evento.button_index == MOUSE_BUTTON_LEFT:
			_arrastra = evento.pressed
			if evento.pressed:
				_movido = 0.0
			elif _movido < 6.0:
				_pulsar((evento.position - _desplaza) / _escala)
	accept_event()

func _pulsar(punto: Vector2) -> void:
	var antes := _elegida
	_elegida = ""
	for t in _tarjetas:
		var m: Vector2 = TARJETAS[t.clase]
		if Rect2(t.sitio - m / 2.0, m).has_point(punto):
			_elegida = t.id
	if _elegida != "" and _elegida != antes:
		pantalla.sonar("tocar")
	queue_redraw()
`;

export const GD_OBJETIVOS = String.raw`extends Control
## Lista corta de lo que queda por hacer en una categoría de fichas.

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

@export var categoria: String = ""
@export var titulo: String = "Objetivos"
@export var maximo: int = 3
@export var caja: StyleBox
@export var fuente: Font
@export var tamano: int = 24
@export var color: Color = Color.WHITE
@export var acento: Color = Color.WHITE

var juego: Node

func enlazar(nuevo_juego: Node, _pantalla: Control) -> void:
	juego = nuevo_juego

func actualizar() -> void:
	queue_redraw()

func pendientes() -> Array:
	var lista: Array = []
	for f in BaseLumbre.todas_las_fichas():
		if f.categoria == categoria and juego.fichas.has(f.id) and not f.objetivos.is_empty() and not juego.ficha_completa(f.id):
			for i in f.objetivos.size():
				if not juego.fichas[f.id].has(i):
					lista.append([f.titulo, f.objetivos[i]])
					break
	return lista

func _draw() -> void:
	var lista := pendientes() if juego else []
	if lista.is_empty():
		return
	var x := 18.0
	var y := 14.0 + tamano
	var lineas := mini(lista.size(), maximo)
	var ancho := size.x - x * 2.0
	draw_style_box(caja, Rect2(0, 0, size.x, y + tamano * 0.7 + lineas * tamano * 3.0))
	draw_string(fuente, Vector2(x, y), "%s  %d" % [titulo, lista.size()], HORIZONTAL_ALIGNMENT_LEFT, ancho, tamano, acento)
	y += tamano * 0.45
	draw_line(Vector2(x, y), Vector2(size.x - x, y), Color(color, 0.3), 1.0)
	for i in lineas:
		y += tamano * 1.45
		for nivel in 2:
			var sangria := x + nivel * tamano * 0.9
			draw_rect(Rect2(sangria, y - tamano * 0.68, tamano * 0.66, tamano * 0.66), Color(color, 0.8), false, 1.5)
			draw_string(fuente, Vector2(sangria + tamano, y), lista[i][nivel], HORIZONTAL_ALIGNMENT_LEFT, size.x - sangria - tamano - x, int(tamano * (1.0 if nivel == 0 else 0.92)), color)
			if nivel == 0:
				y += tamano * 1.35
`;
