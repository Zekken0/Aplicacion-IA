class_name MapaCenital
extends Control
## Mapa en tiempo real de una escena 3D, visto desde arriba.
##
## Añade este nodo a tu escena y dale tamaño y posición en pantalla. Al arrancar
## mide el mapa completo, lo encuadra con una cámara ortográfica y lo muestra.
## En la imagen, arriba es -Z y la derecha es +X.

## Se emite al guardar un PNG, con su ruta completa en el disco.
signal captura_guardada(ruta: String)

## Nodo que contiene el mapa. Vacío = toda la escena actual.
@export var nodo_mapa: Node3D
## Límites a mano (posición y tamaño). Con tamaño cero se calculan solos.
@export var limites_manuales := AABB()
## Espacio extra alrededor del mapa, en metros.
@export_range(0.0, 100.0, 0.5, "or_greater") var margen := 2.0
## Segundos entre actualizaciones. 0 = en cada fotograma.
@export_range(0.0, 10.0, 0.05) var intervalo := 0.1
## Píxeles del lado largo del mapa en pantalla.
@export_range(64, 4096) var resolucion := 512
## Píxeles del lado largo del PNG guardado.
@export_range(64, 8192) var resolucion_captura := 2048
## Capas de render que aparecen en el mapa.
@export_flags_3d_render var capas := 0xFFFFF
## Color de las zonas sin nada.
@export var color_fondo := Color(0.08, 0.09, 0.11)
## Tecla que guarda la captura.
@export var tecla_captura := KEY_F9
## Carpeta de las capturas.
@export var carpeta_capturas := "user://capturas"

## Zona del mundo que abarca el mapa, con el margen incluido.
var limites := AABB()

var _viewport: SubViewport
var _camara: Camera3D
var _espera := 0.0
var _capturando := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE

	_viewport = SubViewport.new()
	_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_viewport)

	# Entorno propio: así la niebla o el cielo de la escena no tapan el mapa.
	var entorno := Environment.new()
	entorno.background_mode = Environment.BG_COLOR
	entorno.background_color = color_fondo
	entorno.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	entorno.ambient_light_color = Color.WHITE
	entorno.ambient_light_energy = 0.5

	_camara = Camera3D.new()
	_camara.projection = Camera3D.PROJECTION_ORTHOGONAL
	_camara.keep_aspect = Camera3D.KEEP_HEIGHT
	_camara.rotation_degrees.x = -90.0
	_camara.cull_mask = capas
	_camara.environment = entorno
	_viewport.add_child(_camara)
	_camara.make_current()

	var imagen := TextureRect.new()
	imagen.texture = _viewport.get_texture()
	imagen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	imagen.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	imagen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(imagen)
	imagen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	# Un fotograma de espera para que la escena termine de cargarse.
	await get_tree().process_frame
	recalcular_limites()


func _process(delta: float) -> void:
	if not limites.has_surface() or _capturando or not is_visible_in_tree():
		return
	_espera -= delta
	if _espera <= 0.0:
		_espera = intervalo
		_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE


func _unhandled_key_input(evento: InputEvent) -> void:
	if evento is InputEventKey and evento.pressed and not evento.echo \
			and evento.keycode == tecla_captura:
		guardar_captura()


## Vuelve a medir y encuadrar el mapa. Llámala si el mapa crece o cambia de tamaño.
func recalcular_limites() -> void:
	if limites_manuales.has_surface():
		limites = limites_manuales.abs()
	else:
		var raiz: Node = nodo_mapa if nodo_mapa else get_tree().current_scene
		var cajas: Array[AABB] = []
		_reunir_cajas(raiz, cajas)
		if cajas.is_empty():
			limites = AABB()
			push_warning("MapaCenital: no hay geometría 3D visible que medir.")
			return
		limites = cajas[0]
		for caja in cajas:
			limites = limites.merge(caja)
	limites = limites.grow(maxf(margen, 0.01))

	var centro := limites.get_center()
	_camara.global_position = Vector3(centro.x, limites.end.y + 1.0, centro.z)
	_camara.near = 0.05
	_camara.far = limites.size.y + 2.0
	_camara.size = limites.size.z
	_viewport.size = _tamano_imagen(resolucion)
	_espera = 0.0


## Guarda el mapa completo como PNG y devuelve la ruta ("" si falla).
func guardar_captura() -> String:
	if _capturando or not limites.has_surface():
		return ""
	_capturando = true
	_viewport.size = _tamano_imagen(resolucion_captura)
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var imagen := _viewport.get_texture().get_image()
	_viewport.size = _tamano_imagen(resolucion)
	_espera = 0.0
	_capturando = false

	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(carpeta_capturas))
	var fecha := Time.get_datetime_string_from_system().replace(":", "-")
	var ruta := carpeta_capturas.path_join("mapa_%s_%03d.png" % [fecha, Time.get_ticks_msec() % 1000])
	var error := imagen.save_png(ruta)
	if error != OK:
		push_error("MapaCenital: no se pudo guardar %s (%s)" % [ruta, error_string(error)])
		return ""
	ruta = ProjectSettings.globalize_path(ruta)
	print("Mapa guardado en: ", ruta)
	captura_guardada.emit(ruta)
	return ruta


func _tamano_imagen(lado_largo: int) -> Vector2i:
	var zona := Vector2(limites.size.x, limites.size.z)
	var escala := lado_largo / maxf(zona.x, zona.y)
	return Vector2i((zona * escala).round()).max(Vector2i(2, 2))


func _reunir_cajas(nodo: Node, cajas: Array[AABB]) -> void:
	if nodo is Node3D and not nodo.visible:
		return
	if nodo is GridMap:
		# get_meshes() alterna transformación y malla.
		var mallas: Array = nodo.get_meshes()
		for i in range(0, mallas.size(), 2):
			cajas.append(nodo.global_transform * (mallas[i] * mallas[i + 1].get_aabb()))
	elif nodo is GeometryInstance3D and (nodo.layers & capas) != 0 \
			and not (nodo is GPUParticles3D or nodo is CPUParticles3D):
		var caja: AABB = nodo.get_aabb()
		if caja.has_surface():
			cajas.append(nodo.global_transform * caja)
	for hijo in nodo.get_children():
		_reunir_cajas(hijo, cajas)
