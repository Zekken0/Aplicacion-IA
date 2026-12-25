extends CanvasLayer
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
const CASILLAS_EQUIPO: Array = ["cabeza","torso","manos","piernas","pies","mano_derecha","mano_izquierda","accesorio","accesorio","accesorio"]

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
