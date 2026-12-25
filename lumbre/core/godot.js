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
var juego: Node = null
var _fichas_en_lista: Dictionary = {}

func _ready() -> void:
	for hijo in get_children():
		if hijo is Button:
			hijo.pressed.connect(_en_boton.bind(hijo))
			hijo.mouse_entered.connect(sonar.bind("pasar"))
		elif hijo is GridContainer:
			for ranura in hijo.get_children():
				ranura.gui_input.connect(_en_ranura.bind(hijo, ranura.get_index()))
				ranura.set_drag_forwarding(_coger.bind(hijo, ranura.get_index()), _puede_dejar.bind(hijo), _dejar.bind(hijo, ranura.get_index()))
		elif hijo.has_meta("secciones"):
			for boton in hijo.get_children():
				boton.pressed.connect(mostrar_seccion.bind(String(boton.get_meta("seccion")), true))
				boton.mouse_entered.connect(sonar.bind("pasar"))
		elif hijo.has_meta("categoria"):
			hijo.get_node("titulos").item_selected.connect(_en_ficha.bind(hijo))

func conectar(nuevo_juego: Node) -> void:
	juego = nuevo_juego
	for hijo in get_children():
		if hijo.has_method("conectar"):
			hijo.conectar(nuevo_juego)

## Barras: valor de 0 a 1. Textos y botones: cualquier valor.
func poner(dato: String, valor: Variant) -> void:
	for hijo in get_children():
		if hijo.has_method("poner"):
			hijo.poner(dato, valor)
		if hijo.get_meta("dato", "") != dato:
			continue
		if hijo is ProgressBar:
			hijo.value = float(valor)
		elif hijo is Label or hijo is Button:
			hijo.text = str(valor)

func mostrar_seccion(id: String, con_sonido: bool = false) -> void:
	for hijo in get_children():
		if not hijo.has_meta("secciones"):
			continue
		for boton in hijo.get_children():
			var activa: bool = boton.get_meta("seccion") == id
			boton.disabled = activa
			get_node(String(boton.get_meta("seccion"))).visible = activa
	if con_sonido:
		sonar("pestana")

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
	for hijo in get_children():
		if hijo.has_method("actualizar"):
			hijo.actualizar()
		elif hijo is GridContainer and juego.contenedores.has(hijo.get_meta("contenedor", "")):
			var nombre: String = hijo.get_meta("contenedor")
			var casillas: Array = juego.contenedores[nombre]
			for i in hijo.get_child_count():
				var casilla: Dictionary = casillas[i] if i < casillas.size() else {}
				poner_objeto(String(hijo.name), i, casilla.get("id", ""), casilla.get("cantidad", 0))
				var elegida: bool = juego.seleccion == {"contenedor": nombre, "indice": i}
				hijo.get_child(i).self_modulate = Color(1.9, 1.9, 1.9) if elegida else Color.WHITE
		elif hijo.has_meta("detalle"):
			hijo.text = _texto_detalle()
		elif hijo.has_meta("categoria"):
			_llenar_lista(hijo)

func _icono(objeto: Dictionary) -> TextureRect:
	var icono := TextureRect.new()
	icono.texture = load("res://lumbre/" + objeto.icono)
	icono.self_modulate = Color(objeto.colorRareza)
	icono.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icono.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icono.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return icono

func _texto_detalle() -> String:
	var casilla: Dictionary = juego.casilla_elegida()
	if casilla.is_empty():
		return ""
	var o := BaseLumbre.objeto(casilla.id)
	var lineas: Array = [o.nombre, ""]
	if o.descripcion != "":
		lineas.append_array([o.descripcion, ""])
	for a in o.atributos:
		lineas.append("%s: %s" % [String(a.clave).capitalize(), str(a.valor).trim_suffix(".0")])
	return "\n".join(lineas)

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
		return
	match accion:
		"usar": juego.usar_elegido()
		"soltar": juego.soltar_elegido()
		"cerrar": juego.cerrar()
		"abrir": juego.abrir(boton.get_meta("destino", ""))

func _en_ranura(evento: InputEvent, rejilla: GridContainer, indice: int) -> void:
	if not (evento is InputEventMouseButton and evento.pressed):
		return
	if evento.button_index == MOUSE_BUTTON_LEFT:
		ranura_pulsada.emit(String(rejilla.name), indice)
	if juego == null or not rejilla.has_meta("contenedor"):
		return
	var usar: bool = evento.button_index == MOUSE_BUTTON_RIGHT or (evento.button_index == MOUSE_BUTTON_LEFT and evento.double_click)
	if usar:
		juego.usar(rejilla.get_meta("contenedor"), indice)
	elif evento.button_index == MOUSE_BUTTON_LEFT:
		juego.elegir(rejilla.get_meta("contenedor"), indice)

func _coger(_pos: Vector2, rejilla: GridContainer, indice: int) -> Variant:
	if juego == null or not rejilla.has_meta("contenedor"):
		return null
	var casilla: Dictionary = juego.casilla(rejilla.get_meta("contenedor"), indice)
	if casilla.is_empty():
		return null
	var o := BaseLumbre.objeto(casilla.id)
	if o.icono != "":
		var muestra := _icono(o)
		muestra.custom_minimum_size = Vector2(64, 64)
		muestra.size = Vector2(64, 64)
		rejilla.get_child(indice).set_drag_preview(muestra)
	sonar("coger")
	return {"lumbre": true, "contenedor": rejilla.get_meta("contenedor"), "indice": indice}

func _puede_dejar(_pos: Vector2, datos: Variant, rejilla: GridContainer) -> bool:
	return juego != null and rejilla.has_meta("contenedor") and datos is Dictionary and datos.has("lumbre")

func _dejar(_pos: Vector2, datos: Variant, rejilla: GridContainer, indice: int) -> void:
	juego.mover(datos.contenedor, datos.indice, rejilla.get_meta("contenedor"), indice)
`;

export const GD_JUEGO = String.raw`extends CanvasLayer
## Todo el HUD y el sistema de objetos en una escena. Arrastra juego.tscn a tu juego y listo.
##
##   $Lumbre.poner("jugador.vida", 0.5)       # barras de 0 a 1, o cualquier texto
##   $Lumbre.dar("pocion_de_vida", 3)         # devuelve los que no caben
##   $Lumbre.quitar("lingote_de_hierro", 10)  # false si no hay suficientes
##   $Lumbre.desbloquear("la_fragua_apagada") # historia, misiones, archivos...
##   $Lumbre.completar("la_fragua_apagada", 0)
##   var partida = $Lumbre.guardar_partida()  # y cargar_partida(partida)

signal objeto_usado(id: String)
signal objeto_soltado(id: String, cantidad: int)
signal equipo_cambiado(ranura: String, id: String)
signal inventario_cambiado
signal ventana_cambiada(id: String, abierta: bool)
signal ficha_cambiada(id: String)

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
const CASILLAS_EQUIPO: Array = ${JSON.stringify(CASILLAS_EQUIPO)}

@export_range(0.0, 1.0) var volumen: float = 0.8
@export var bus_de_sonido: StringName = &"Master"

var contenedores: Dictionary = {}
var fichas: Dictionary = {} ## id -> objetivos cumplidos
var seleccion: Dictionary = {}
var _abierta: Control = null
var _raton_antes: Input.MouseMode = Input.MOUSE_MODE_VISIBLE
var _pausado_por_mi: bool = false
var _reproductor: AudioStreamPlayer

func _ready() -> void:
	_reproductor = AudioStreamPlayer.new()
	_reproductor.stream = AudioStreamPolyphonic.new()
	_reproductor.bus = bus_de_sonido
	add_child(_reproductor)
	_reproductor.play()
	for pantalla in _pantallas():
		pantalla.conectar(self)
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
	if _abierta == null and contenedores.has("rapido") and evento.keycode >= KEY_1 and evento.keycode <= KEY_9:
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
		var seccion: bool = pantalla.name != id and pantalla.has_node(id) and pantalla.get_node(id).has_method("conectar")
		if pantalla.name != id and not seccion:
			continue
		if seccion:
			pantalla.mostrar_seccion(id, _abierta == pantalla)
		if _abierta == pantalla:
			return
		if _abierta:
			_ocultar()
		else:
			_raton_antes = Input.mouse_mode
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		_abierta = pantalla
		pantalla.show()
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
	pantalla.hide()
	if _pausado_por_mi:
		get_tree().paused = false
		_pausado_por_mi = false
	ventana_cambiada.emit(String(pantalla.name), false)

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
	for nombre in ["mochila", "rapido", "equipo"]:
		var casillas: Array = contenedores.get(nombre, [])
		for i in casillas.size():
			if cantidad > 0 and casillas[i].get("id", "") == id:
				var n := mini(cantidad, casillas[i].cantidad)
				_restar(nombre, i, n)
				cantidad -= n
	_tras_cambio(antes)
	return true

func casilla(contenedor: String, indice: int) -> Dictionary:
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
	if o.ranura != "ninguna" and contenedores.has("equipo"):
		var destino := _casilla_para(o.ranura)
		if destino < 0:
			sonar("error")
		else:
			mover(contenedor, indice, "equipo", destino)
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
	if c.is_empty() or BaseLumbre.objeto(c.id).tipo == "mision":
		sonar("error")
		return false
	var antes := _equipado()
	contenedores[contenedor][indice] = {}
	sonar("soltar")
	_tras_cambio(antes)
	objeto_soltado.emit(c.id, c.cantidad)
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

## Id del objeto en una ranura ("cabeza", "mano_derecha"...), o "".
func equipado(ranura: String) -> String:
	for i in contenedores.get("equipo", []).size():
		if CASILLAS_EQUIPO[i] == ranura and not contenedores.equipo[i].is_empty():
			return contenedores.equipo[i].id
	return ""

## Suma un atributo de todo lo equipado: total("defensa").
func total(atributo: String) -> float:
	var suma := 0.0
	for c in contenedores.get("equipo", []):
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
	return {"contenedores": contenedores.duplicate(true), "fichas": fichas.duplicate(true)}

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
	for s in sobrante:
		_guardar(s.id, s.cantidad)
	fichas = {}
	for id in partida.get("fichas", {}):
		if not BaseLumbre.ficha(id).is_empty():
			fichas[id] = partida.fichas[id].map(func(x): return int(x))
	_tras_cambio(antes)

# ---------- Interno ----------

func _pantallas() -> Array:
	return get_children().filter(func(n): return n.has_method("conectar"))

func _casillas_de(nodo: Node, nombre: String) -> int:
	var total := 0
	for hijo in nodo.get_children():
		if hijo is GridContainer and hijo.get_meta("contenedor", "") == nombre:
			total = maxi(total, hijo.get_child_count())
		else:
			total = maxi(total, _casillas_de(hijo, nombre))
	return total

func _vacias(n: int) -> Array:
	var casillas: Array = []
	for i in n:
		casillas.append({})
	return casillas

func _guardar(id: String, cantidad: int) -> int:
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
				elif not juntar and casillas[i].is_empty():
					var n := mini(pila, cantidad)
					casillas[i] = {"id": id, "cantidad": n}
					cantidad -= n
	return cantidad

func _restar(contenedor: String, indice: int, n: int) -> void:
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
`;
