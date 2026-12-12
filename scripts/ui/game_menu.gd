class_name GameMenu
extends CanvasLayer
## Menú de juego (pausa). Por ahora su primera sección es el MAPA; las demás
## pestañas están preparadas y desactivadas hasta que existan.
##
## - [Tab]: abrir/cerrar el menú.   - [M]: abrir directamente el mapa.
## - [Esc]: cerrar.                 - [C]: centrar el mapa en el jugador.
## - [Q]/[E] o [-]/[+]: alejar/acercar el mapa.
##
## Mientras está abierto el juego se pausa (este nodo sigue funcionando).

@onready var _root: Control = $Root
@onready var _map: WorldMapView = %WorldMapView
@onready var _zone_name: Label = %ZoneName
@onready var _zone_description: Label = %ZoneDescription
@onready var _detail_title: Label = %DetailTitle
@onready var _detail_description: Label = %DetailDescription
@onready var _tab_map: Button = %TabMapa

## Mapa dibujado a mano (imagen). Si se asigna, se usa en lugar del mapa generado.
## Debe ser una vista desde arriba con el norte arriba (−Z del mundo).
@export var drawn_map: Texture2D
## Zona del mundo que cubre [member drawn_map] (x, z mínimos y tamaño, en metros).
@export var drawn_map_rect := Rect2(-102.5, -102.5, 205.0, 205.0)

var _open := false
var _baking := false
var _tween: Tween


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_tab_map.button_pressed = true
	_map.hovered_marker_changed.connect(_on_hovered_marker_changed)
	_on_hovered_marker_changed(null)
	_bake_map.call_deferred()


func is_open() -> bool:
	return _open


func open() -> void:
	if _open:
		return
	_open = true
	visible = true
	get_tree().paused = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_update_zone()
	_map.open()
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
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_menu") or event.is_action_pressed("open_map"):
		if _open:
			close()
		else:
			open()
		get_viewport().set_input_as_handled()
	elif not _open:
		return
	elif event.is_action_pressed("toggle_mouse"):  # Escape
		close()
		get_viewport().set_input_as_handled()
	elif event is InputEventKey and event.pressed and not event.echo:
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
