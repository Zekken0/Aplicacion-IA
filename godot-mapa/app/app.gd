extends Control
## Aplicación de escritorio: crea la escena capturadora para un proyecto de
## Godot y abre las capturas que esa escena exporta desde el juego.

const AJUSTES := "user://ajustes.cfg"
const RESOLUCIONES: Array[int] = [1024, 2048, 4096, 8192]

var proyecto := ""

var _ajustes := ConfigFile.new()
var _abierta_modificada := 0
var _huella_lista := ""

var _etiqueta_proyecto: Label
var _resolucion: OptionButton
var _margen: SpinBox
var _minimapa: CheckBox
var _boton_instalar: Button
var _lista_capturas: ItemList
var _visor: Visor
var _titulo: Label
var _lista_objetos: ItemList
var _detalle: Label
var _estado: Label
var _coordenadas: Label
var _dialogo_proyecto: FileDialog
var _dialogo_captura: FileDialog
var _confirmar: ConfirmationDialog


func _ready() -> void:
	OS.low_processor_usage_mode = true
	var ventana := get_window()
	ventana.title = "Mapa cenital"
	ventana.min_size = Vector2i(960, 600)
	ventana.content_scale_factor = clampf(DisplayServer.screen_get_dpi() / 96.0, 1.0, 2.0)
	ventana.mode = Window.MODE_MAXIMIZED
	ventana.files_dropped.connect(func(rutas: PackedStringArray) -> void: abrir_captura(rutas[0]))

	_crear_interfaz()

	_ajustes.load(AJUSTES)
	elegir_proyecto(_ajustes.get_value("app", "proyecto", ""))

	var reloj := Timer.new()
	reloj.wait_time = 1.0
	reloj.autostart = true
	reloj.timeout.connect(_revisar_capturas)
	add_child(reloj)


func elegir_proyecto(ruta: String) -> void:
	if ruta.is_empty():
		return
	if not Instalador.es_proyecto(ruta):
		_avisar("En esa carpeta no hay un project.godot: %s" % ruta, true)
		return
	proyecto = ruta
	_etiqueta_proyecto.text = ruta
	_etiqueta_proyecto.tooltip_text = ruta
	_boton_instalar.disabled = false
	_ajustes.set_value("app", "proyecto", ruta)
	_ajustes.save(AJUSTES)
	_avisar("Proyecto elegido.")
	_revisar_capturas()


func instalar() -> void:
	var error := Instalador.instalar(proyecto, _resolucion.get_selected_id(), _margen.value,
			_minimapa.button_pressed)
	if error.is_empty():
		_avisar("Escena creada: mapa_cenital/capturador_mapa.tscn. Arrástrala a tu escena en Godot y ejecuta el juego.")
	else:
		_avisar(error, true)


func abrir_captura(ruta: String) -> void:
	var captura := Captura.new()
	var error := captura.cargar(ruta)
	if not error.is_empty():
		_avisar(error, true)
		return
	_abierta_modificada = FileAccess.get_modified_time(captura.ruta)
	_visor.captura = captura
	var datos := captura.datos
	var a: Array = datos.limites.min
	var b: Array = datos.limites.max
	_titulo.text = "%s  ·  %.1f × %.1f m  ·  %d × %d px" % [datos.escena, b[0] - a[0], b[2] - a[2],
			datos.imagen.ancho, datos.imagen.alto]
	_lista_objetos.clear()
	_detalle.text = ""
	for objeto: Dictionary in datos.objetos:
		var indice := _lista_objetos.add_item(objeto.nombre)
		_lista_objetos.set_item_metadata(indice, objeto)
		if objeto.importante:
			_lista_objetos.set_item_custom_fg_color(indice, Visor.COLOR_IMPORTANTE)
	_marcar_abierta()
	_avisar("Captura abierta: %s" % captura.ruta)


## Busca capturas nuevas del proyecto. Abre la más reciente si acaba de llegar.
func _revisar_capturas() -> void:
	if proyecto.is_empty():
		return
	var carpeta := Instalador.carpeta_capturas(proyecto)
	var capturas: Array[Dictionary] = []
	if DirAccess.dir_exists_absolute(carpeta):
		for nombre in DirAccess.get_files_at(carpeta):
			if nombre.get_extension() == "json":
				var ruta := carpeta.path_join(nombre)
				capturas.append({"ruta": ruta, "fecha": FileAccess.get_modified_time(ruta)})
	capturas.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return x.fecha > y.fecha)
	var huella := proyecto + str(capturas)
	if huella == _huella_lista:
		return
	_huella_lista = huella
	_lista_capturas.clear()
	for captura in capturas:
		var indice := _lista_capturas.add_item(captura.ruta.get_file().get_basename())
		_lista_capturas.set_item_metadata(indice, captura.ruta)
	if not capturas.is_empty() and (_visor.captura == null \
			or not _visor.captura.ruta.begins_with(carpeta) \
			or capturas[0].fecha > _abierta_modificada):
		abrir_captura(capturas[0].ruta)
	_marcar_abierta()


func _marcar_abierta() -> void:
	_lista_capturas.deselect_all()
	for i in _lista_capturas.item_count:
		if _visor.captura and _lista_capturas.get_item_metadata(i) == _visor.captura.ruta:
			_lista_capturas.select(i)


func _mostrar_objeto(indice: int) -> void:
	var objeto: Dictionary = _lista_objetos.get_item_metadata(indice)
	_visor.elegido = objeto
	var p: Array = objeto.posicion
	_detalle.text = "%s\nX %.1f   Y %.1f   Z %.1f" % [objeto.tipo, p[0], p[1], p[2]]


func _avisar(texto: String, es_error := false) -> void:
	_estado.text = texto
	_estado.tooltip_text = texto
	_estado.modulate = Color(1.0, 0.55, 0.5) if es_error else Color.WHITE


func _crear_interfaz() -> void:
	var fondo := ColorRect.new()
	fondo.color = Color(0.11, 0.12, 0.14)
	add_child(fondo)
	fondo.set_anchors_and_offsets_preset(PRESET_FULL_RECT)

	var borde := MarginContainer.new()
	for lado in ["left", "top", "right", "bottom"]:
		borde.add_theme_constant_override("margin_" + lado, 16)
	add_child(borde)
	borde.set_anchors_and_offsets_preset(PRESET_FULL_RECT)

	var todo := VBoxContainer.new()
	todo.add_theme_constant_override("separation", 12)
	borde.add_child(todo)
	var columnas := HBoxContainer.new()
	columnas.size_flags_vertical = SIZE_EXPAND_FILL
	columnas.add_theme_constant_override("separation", 20)
	todo.add_child(columnas)

	# Izquierda: crear la escena y elegir captura.
	var izquierda := _columna(columnas, 290)
	_seccion(izquierda, "1. Tu proyecto de Godot")
	_etiqueta_proyecto = _texto(izquierda, "Ninguno elegido")
	_etiqueta_proyecto.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_etiqueta_proyecto.mouse_filter = MOUSE_FILTER_STOP
	_boton(izquierda, "Elegir carpeta…", func() -> void: _dialogo_proyecto.popup_centered_ratio(0.7))

	_seccion(izquierda, "2. Crear la escena")
	var opciones := GridContainer.new()
	opciones.columns = 2
	izquierda.add_child(opciones)
	_texto(opciones, "Tamaño del PNG").size_flags_horizontal = SIZE_EXPAND_FILL
	_resolucion = OptionButton.new()
	for resolucion in RESOLUCIONES:
		_resolucion.add_item("%d px" % resolucion, resolucion)
	_resolucion.select(1)
	opciones.add_child(_resolucion)
	_texto(opciones, "Margen (metros)")
	_margen = SpinBox.new()
	_margen.max_value = 100
	_margen.step = 0.5
	_margen.value = 2
	opciones.add_child(_margen)
	_minimapa = CheckBox.new()
	_minimapa.text = "Mostrar el minimapa en el juego"
	_minimapa.button_pressed = true
	izquierda.add_child(_minimapa)
	_boton_instalar = _boton(izquierda, "Crear escena en el proyecto", func() -> void:
		if Instalador.esta_instalado(proyecto):
			_confirmar.popup_centered()
		else:
			instalar())
	_boton_instalar.disabled = true

	_seccion(izquierda, "3. Capturas del juego")
	_lista_capturas = ItemList.new()
	_lista_capturas.size_flags_vertical = SIZE_EXPAND_FILL
	_lista_capturas.item_selected.connect(func(i: int) -> void:
		abrir_captura(_lista_capturas.get_item_metadata(i)))
	izquierda.add_child(_lista_capturas)
	_boton(izquierda, "Abrir otra captura…", func() -> void: _dialogo_captura.popup_centered_ratio(0.7))

	# Centro: el mapa.
	var centro := _columna(columnas, 300)
	centro.size_flags_horizontal = SIZE_EXPAND_FILL
	_titulo = _seccion(centro, "Mapa")
	_titulo.clip_text = true
	_visor = Visor.new()
	_visor.size_flags_vertical = SIZE_EXPAND_FILL
	_visor.clip_contents = true
	_visor.resized.connect(_visor.queue_redraw)
	centro.add_child(_visor)

	# Derecha: los objetos.
	var derecha := _columna(columnas, 220)
	_seccion(derecha, "Objetos")
	_lista_objetos = ItemList.new()
	_lista_objetos.size_flags_vertical = SIZE_EXPAND_FILL
	_lista_objetos.item_selected.connect(_mostrar_objeto)
	derecha.add_child(_lista_objetos)
	_detalle = _texto(derecha, "")
	_detalle.custom_minimum_size.y = 50

	var pie := HBoxContainer.new()
	todo.add_child(pie)
	_estado = _texto(pie, "Elige la carpeta de tu proyecto para empezar.")
	_estado.size_flags_horizontal = SIZE_EXPAND_FILL
	_estado.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_estado.mouse_filter = MOUSE_FILTER_STOP
	_coordenadas = _texto(pie, "")
	_visor.raton_movido.connect(func(texto: String) -> void: _coordenadas.text = texto)

	_dialogo_proyecto = _dialogo(FileDialog.FILE_MODE_OPEN_DIR, "Carpeta del proyecto de Godot")
	_dialogo_proyecto.dir_selected.connect(elegir_proyecto)
	_dialogo_captura = _dialogo(FileDialog.FILE_MODE_OPEN_FILE, "Abrir captura")
	_dialogo_captura.filters = ["*.json, *.png ; Capturas de mapa"]
	_dialogo_captura.file_selected.connect(abrir_captura)
	_confirmar = ConfirmationDialog.new()
	_confirmar.title = "Ya existe"
	_confirmar.dialog_text = "El proyecto ya tiene la escena capturadora.\n¿Reemplazarla? Las capturas no se borran."
	_confirmar.ok_button_text = "Reemplazar"
	_confirmar.cancel_button_text = "Cancelar"
	_confirmar.confirmed.connect(instalar)
	add_child(_confirmar)


func _columna(padre: Node, ancho: float) -> VBoxContainer:
	var columna := VBoxContainer.new()
	columna.custom_minimum_size.x = ancho
	columna.add_theme_constant_override("separation", 8)
	padre.add_child(columna)
	return columna


func _seccion(padre: Node, texto: String) -> Label:
	var etiqueta := _texto(padre, texto)
	etiqueta.add_theme_font_size_override("font_size", 18)
	etiqueta.add_theme_color_override("font_color", Visor.COLOR_ELEGIDO)
	return etiqueta


func _texto(padre: Node, texto: String) -> Label:
	var etiqueta := Label.new()
	etiqueta.text = texto
	padre.add_child(etiqueta)
	return etiqueta


func _boton(padre: Node, texto: String, accion: Callable) -> Button:
	var boton := Button.new()
	boton.text = texto
	boton.pressed.connect(accion)
	padre.add_child(boton)
	return boton


func _dialogo(modo: FileDialog.FileMode, titulo: String) -> FileDialog:
	var dialogo := FileDialog.new()
	dialogo.access = FileDialog.ACCESS_FILESYSTEM
	dialogo.use_native_dialog = true
	dialogo.file_mode = modo
	dialogo.title = titulo
	add_child(dialogo)
	return dialogo
