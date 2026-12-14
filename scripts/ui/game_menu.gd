class_name GameMenu
extends CanvasLayer
## Menú de juego (pausa) con pestañas: INVENTARIO y MAPA. Diario y Ajustes están
## preparadas y desactivadas hasta que existan.
##
## - [Tab]: abrir/cerrar el menú (se abre en la última pestaña usada).
## - [I]: inventario.  - [M]: mapa.  (Si ya estás en esa pestaña, cierran el menú.)
## - [Esc]: cerrar.
## - En el mapa: [C] centrar en el jugador, [Q]/[E] o [-]/[+] alejar/acercar.
##
## Mientras está abierto el juego se pausa (este nodo sigue funcionando), así que el
## jugador no puede girar la cámara ni atacar.

enum Page { INVENTORY, MAP, SETTINGS }

@onready var _root: Control = $Root
@onready var _map: WorldMapView = %WorldMapView
@onready var _zone_name: Label = %ZoneName
@onready var _zone_description: Label = %ZoneDescription
@onready var _detail_title: Label = %DetailTitle
@onready var _detail_description: Label = %DetailDescription
@onready var _tab_map: Button = %TabMapa
@onready var _tab_inventory: Button = %TabInventario
@onready var _map_page: Control = %MapPage
@onready var _inventory_page: Control = %InventoryPage
@onready var _map_footer: Control = %MapFooter
@onready var _inventory_footer: Control = %InventoryFooter

## Mapa dibujado a mano (imagen). Si se asigna, se usa en lugar del mapa generado.
## Debe ser una vista desde arriba con el norte arriba (−Z del mundo).
@export var drawn_map: Texture2D
## Zona del mundo que cubre [member drawn_map] (x, z mínimos y tamaño, en metros).
@export var drawn_map_rect := Rect2(-102.5, -102.5, 205.0, 205.0)

var _open := false
var _page: Page = Page.INVENTORY
## Modo del ratón antes de abrir: al cerrar solo se vuelve a capturar si lo estaba.
var _previous_mouse_mode := Input.MOUSE_MODE_CAPTURED
var _baking := false
var _tween: Tween


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_tab_map.pressed.connect(_show_page.bind(Page.MAP))
	_tab_inventory.pressed.connect(_show_page.bind(Page.INVENTORY))
	_show_page(_page)
	_map.hovered_marker_changed.connect(_on_hovered_marker_changed)
	_on_hovered_marker_changed(null)
	_bake_map.call_deferred()
	_build_settings_page()
	_build_close_button()
	if Ajustes.is_touch():
		_inventory_footer.hide()
		_map_footer.hide()
	Ajustes.back_requested.connect(_on_back_requested)
	Ajustes.app_paused.connect(_on_app_paused)


## Pestaña AJUSTES: el mismo panel que en la pantalla de título, más los botones
## de salir al título y salir del juego.
var _settings_page: Control
var _tab_settings: Button


func _build_settings_page() -> void:
	_tab_settings = get_node_or_null(^"Root/Margin/Layout/Header/Tabs/TabAjustes") as Button
	var pages := get_node_or_null(^"Root/Margin/Layout/Pages") as Control
	if _tab_settings == null or pages == null:
		return
	_tab_settings.disabled = false
	_tab_settings.tooltip_text = ""
	_tab_settings.pressed.connect(_show_page.bind(Page.SETTINGS))
	var frame := PanelContainer.new()
	frame.theme_type_variation = &"FramePanel"
	frame.set_anchors_preset(Control.PRESET_FULL_RECT)
	frame.visible = false
	pages.add_child(frame)
	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 28)
	frame.add_child(margin)
	var panel := SettingsPanel.new()
	panel.show_exit_buttons = true
	panel.exit_to_title_requested.connect(_exit_to_title)
	panel.edit_touch_layout_requested.connect(_edit_touch_layout)
	margin.add_child(panel)
	_settings_page = frame


## Botón para cerrar el menú (en el móvil no hay tecla Tab ni Escape).
func _build_close_button() -> void:
	var tabs := get_node_or_null(^"Root/Margin/Layout/Header/Tabs") as Control
	if tabs == null:
		return
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(24, 0)
	tabs.add_child(spacer)
	var b := Button.new()
	b.text = "✕  Volver"
	b.focus_mode = Control.FOCUS_NONE
	b.theme_type_variation = &"MenuTab"
	b.custom_minimum_size = Vector2(0, 48)
	b.pressed.connect(close)
	tabs.add_child(b)


## Cierra el menú y deja que el jugador arrastre los botones táctiles.
func _edit_touch_layout() -> void:
	var touch := get_tree().get_first_node_in_group(TouchControls.GROUP) as TouchControls
	if touch == null:
		return
	close()
	touch.start_edit()


func _exit_to_title() -> void:
	Registro.note("Salir al título")
	Partida.save_game("salir al título")
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file("res://scenes/ui/TitleScreen.tscn")


## Botón Atrás de Android: abre o cierra el menú.
func _on_back_requested() -> void:
	# El altar del pedestal (u otra ventana) se cierra con su propio botón Atrás.
	if get_tree().get_first_node_in_group(CompetenciasPanel.GROUP) != null:
		return
	if _open:
		close()
	else:
		open()


## La app pasa a segundo plano: se pausa abriendo el menú.
func _on_app_paused() -> void:
	if not _open and Ajustes.is_touch():
		open()


## Pantalla de carga: muestra un momento cada pestaña (tapada por la carga) para
## que fuentes, iconos y el mapa se preparen antes de la primera vez que abras el menú.
func prewarm() -> void:
	if _open:
		return
	var old_page := _page
	visible = true
	_map.open()
	for page: Page in [Page.MAP, Page.INVENTORY]:
		_page = page
		_map_page.visible = page == Page.MAP
		_inventory_page.visible = page == Page.INVENTORY
		for i in 3:
			await get_tree().process_frame
	_show_page(old_page)
	visible = false


func is_open() -> bool:
	return _open


func get_page() -> Page:
	return _page


## Abre el menú en [param page] (-1 = la última pestaña usada).
func open(page: int = -1) -> void:
	if page >= 0:
		_show_page(page as Page)
	if _open:
		return
	_open = true
	visible = true
	Registro.note("Menú abierto (pestaña %s)" % Page.keys()[_page])
	Sfx.play(&"map_open" if _page == Page.MAP else &"menu_open")
	get_tree().paused = true
	_previous_mouse_mode = Input.mouse_mode
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_update_zone()
	_map.open()
	_notify_inventory()
	_root.modulate.a = 0.0
	if _tween:
		_tween.kill()
	_tween = create_tween().set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	_tween.tween_property(_root, "modulate:a", 1.0, 0.18)


func close() -> void:
	if not _open:
		return
	_open = false
	visible = false
	Registro.note("Menú cerrado")
	Sfx.play(&"menu_close")
	get_tree().paused = false
	if _previous_mouse_mode == Input.MOUSE_MODE_CAPTURED:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	_notify_inventory()


## Cambia de pestaña.
func _show_page(page: Page) -> void:
	if _open and page != _page:
		Registro.note("Menú: pestaña %s" % Page.keys()[page])
		Sfx.play(&"map_open" if page == Page.MAP else &"menu_tab")
	_page = page
	var touch := Ajustes.is_touch()
	_map_page.visible = page == Page.MAP
	_map_footer.visible = page == Page.MAP and not touch
	_inventory_page.visible = page == Page.INVENTORY
	_inventory_footer.visible = page == Page.INVENTORY and not touch
	if _settings_page:
		_settings_page.visible = page == Page.SETTINGS
	_tab_map.set_pressed_no_signal(page == Page.MAP)
	_tab_inventory.set_pressed_no_signal(page == Page.INVENTORY)
	if _tab_settings:
		_tab_settings.set_pressed_no_signal(page == Page.SETTINGS)
	_notify_inventory()


## Avisa al InventoryManager de si el inventario está a la vista.
func _notify_inventory() -> void:
	var inventory := get_node_or_null(^"/root/InventoryManager")
	if inventory:
		inventory.set_open(_open and _page == Page.INVENTORY)


## Tecla de una pestaña: abre el menú en ella, o lo cierra si ya estaba ahí.
func _toggle_page(page: Page) -> void:
	if _open and _page == page:
		close()
	else:
		open(page)


func _input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_menu"):
		if _open:
			close()
		else:
			open()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("toggle_inventory"):
		_toggle_page(Page.INVENTORY)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("open_map"):
		_toggle_page(Page.MAP)
		get_viewport().set_input_as_handled()
	elif not _open:
		return
	elif event.is_action_pressed("toggle_mouse"):  # Escape
		close()
		get_viewport().set_input_as_handled()
	elif _page == Page.MAP and event is InputEventKey and event.pressed and not event.echo:
		match (event as InputEventKey).physical_keycode:
			KEY_C:
				_map.center_on_player()
			KEY_E, KEY_EQUAL, KEY_KP_ADD:
				_map.zoom_at(_map.size * 0.5, 1.35)
			KEY_Q, KEY_MINUS, KEY_KP_SUBTRACT:
				_map.zoom_at(_map.size * 0.5, 1.0 / 1.35)


## El mapa se dibuja una vez, unos frames después de cargar el nivel.
func _bake_map() -> void:
	if _baking:
		return
	if drawn_map:
		# Mapa dibujado: no hace falta hornear nada. Los nombres ya rotulados en la
		# imagen no se repiten encima (MapMarker.drawn_on_map).
		_map.map_rect = drawn_map_rect
		_map.labels_in_texture = true
		_map.map_texture = drawn_map
		return
	_baking = true
	for i in 3:
		await get_tree().process_frame
	var baker := WorldMapBaker.new()
	add_child(baker)
	var texture := await baker.bake()
	_map.set_vegetation(baker.vegetation_texture, baker.vegetation_symbols, baker.get_pixels_per_meter())
	baker.queue_free()
	_map.map_texture = texture
	_baking = false


## Zona en la que está el jugador: el marcador con radio más pequeño que lo contiene.
func _update_zone() -> void:
	var player := get_tree().get_first_node_in_group("player") as Node3D
	var best: MapMarker = null
	if player:
		var p := Vector2(player.global_position.x, player.global_position.z)
		for node in get_tree().get_nodes_in_group(MapMarker.GROUP):
			var m := node as MapMarker
			if m.radius > 0.0 and p.distance_to(m.get_map_position()) <= m.radius:
				if best == null or m.radius < best.radius:
					best = m
	_zone_name.text = best.title if best else "Tierras salvajes"
	_zone_description.text = best.description if best else "Ningún camino conocido llega hasta aquí."


func _on_hovered_marker_changed(marker: MapMarker) -> void:
	if marker:
		_detail_title.text = marker.title
		_detail_description.text = marker.description if marker.description != "" else " "
	else:
		_detail_title.text = "—"
		_detail_description.text = "Pasa el ratón sobre un lugar del mapa para ver lo que se sabe de él."
