class_name MapaCenital
extends Control
## Mapa en tiempo real de una escena 3D, visto desde arriba.
##
## Añade este nodo a tu escena y dale tamaño y posición en pantalla. Al arrancar
## mide el mapa completo, lo encuadra con una cámara ortográfica y lo muestra.
## En la imagen, arriba es -Z y la derecha es +X.
##
## Cada captura son dos archivos con el mismo nombre: un PNG con el mapa y un
## JSON con sus límites y objetos. La aplicación de escritorio abre ese JSON.

## Se emite al guardar una captura, con la ruta completa del PNG.
signal captura_guardada(ruta: String)

## Nodo que contiene el mapa. Vacío = toda la escena donde está este nodo.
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
## Dibuja el mapa con las luces y sombras de la escena. Desactivado, muestra solo
## los colores de los objetos.
@export var luces_y_sombras := false
## Color de las zonas sin nada.
@export var color_fondo := Color(0.08, 0.09, 0.11)
## Guarda una captura automáticamente al cargar la escena.
@export var capturar_al_cargar := false
## Segundos que espera antes de la captura automática.
@export_range(0.0, 30.0, 0.1) var espera_captura := 1.0
## Los nodos de este grupo salen marcados como importantes en los datos.
## Los CharacterBody3D se marcan siempre.
@export var grupo_importante := &"mapa"
## Tecla que guarda la captura.
@export var tecla_captura := KEY_F9
## Carpeta de las capturas. Un juego exportado no puede escribir en res://,
## así que en ese caso se usa user://capturas.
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
	if not luces_y_sombras:
		_viewport.debug_draw = Viewport.DEBUG_DRAW_UNSHADED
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

	if capturar_al_cargar:
		await get_tree().create_timer(espera_captura).timeout
		recalcular_limites()
		guardar_captura(_raiz().name.validate_filename())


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
		var cajas: Array[AABB] = []
		_reunir_cajas(nodo_mapa if nodo_mapa else _raiz(), cajas)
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


## Guarda el mapa completo (PNG y JSON) y devuelve la ruta del PNG ("" si falla).
## Sin nombre usa la fecha; con nombre, reemplaza la captura anterior.
func guardar_captura(nombre := "") -> String:
	if _capturando or not limites.has_surface():
		return ""
	_capturando = true
	_viewport.size = _tamano_imagen(resolucion_captura)
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var imagen := _viewport.get_texture().get_image()
	var datos := _datos_captura(imagen.get_size())
	_viewport.size = _tamano_imagen(resolucion)
	_espera = 0.0
	_capturando = false

	if nombre.is_empty():
		var fecha := Time.get_datetime_string_from_system().replace(":", "-")
		nombre = "mapa_%s_%03d" % [fecha, Time.get_ticks_msec() % 1000]
	datos.imagen.archivo = nombre + ".png"
	var base := _preparar_carpeta().path_join(nombre)
	var error := imagen.save_png(base + ".png")
	if error == OK:
		error = _guardar_json(base + ".json", datos)
	if error != OK:
		push_error("MapaCenital: no se pudo guardar %s (%s)" % [base, error_string(error)])
		return ""
	print("Mapa guardado en: ", base, ".png")
	captura_guardada.emit(base + ".png")
	return base + ".png"


## Escena en la que se ha colocado este nodo.
func _raiz() -> Node:
	return owner if owner else get_tree().current_scene


func _preparar_carpeta() -> String:
	var carpeta := carpeta_capturas
	var en_proyecto := carpeta.begins_with("res://")
	if en_proyecto and not OS.has_feature("editor"):
		carpeta = "user://capturas"
		en_proyecto = false
	carpeta = ProjectSettings.globalize_path(carpeta)
	DirAccess.make_dir_recursive_absolute(carpeta)
	if en_proyecto:
		# Evita que el editor importe las capturas como recursos del juego.
		FileAccess.open(carpeta.path_join(".gdignore"), FileAccess.WRITE)
	return carpeta


## Escribe en un temporal y renombra, para que nadie lea un JSON a medias.
func _guardar_json(ruta: String, datos: Dictionary) -> Error:
	var archivo := FileAccess.open(ruta + ".tmp", FileAccess.WRITE)
	if archivo == null:
		return FileAccess.get_open_error()
	archivo.store_string(JSON.stringify(datos, "\t", false))
	archivo.close()
	return DirAccess.rename_absolute(ruta + ".tmp", ruta)


func _datos_captura(tamano: Vector2i) -> Dictionary:
	var objetos: Array[Dictionary] = []
	_reunir_objetos(_raiz(), tamano, objetos)
	return {
		"formato": "mapa_cenital",
		"version": 1,
		"escena": String(_raiz().name),
		"fecha": Time.get_datetime_string_from_system(),
		"imagen": {"archivo": "", "ancho": tamano.x, "alto": tamano.y},
		"limites": {"min": _lista(limites.position), "max": _lista(limites.end)},
		"objetos": objetos,
	}


## "posicion" y "caja" van en metros; "pixel" y "rect" [x, y, ancho, alto], en
## píxeles de la imagen.
func _reunir_objetos(nodo: Node, tamano: Vector2i, objetos: Array[Dictionary]) -> void:
	if nodo is Node3D:
		if not nodo.visible:
			return
		var importante: bool = nodo is CharacterBody3D or nodo.is_in_group(grupo_importante)
		var cajas: Array[AABB] = []
		if importante:
			_reunir_cajas(nodo, cajas)
		else:
			_cajas_propias(nodo, cajas)
		if importante or not cajas.is_empty():
			var pixel := _a_pixel(nodo.global_position, tamano)
			var objeto := {
				"nombre": String(nodo.name),
				"ruta": String(_raiz().get_path_to(nodo)),
				"tipo": nodo.get_class(),
				"importante": importante,
				"posicion": _lista(nodo.global_position),
				"giro_y": snappedf(nodo.global_rotation_degrees.y, 0.01),
				"pixel": [snappedf(pixel.x, 0.1), snappedf(pixel.y, 0.1)],
			}
			if not cajas.is_empty():
				var caja := cajas[0]
				for otra in cajas:
					caja = caja.merge(otra)
				var a := _a_pixel(caja.position, tamano)
				var b := _a_pixel(caja.end, tamano)
				objeto.caja = {"min": _lista(caja.position), "max": _lista(caja.end)}
				objeto.rect = [snappedf(a.x, 0.1), snappedf(a.y, 0.1),
						snappedf(b.x - a.x, 0.1), snappedf(b.y - a.y, 0.1)]
			objetos.append(objeto)
	for hijo in nodo.get_children():
		_reunir_objetos(hijo, tamano, objetos)


func _a_pixel(punto: Vector3, tamano: Vector2i) -> Vector2:
	var relativo := (punto - limites.position) / limites.size
	return Vector2(relativo.x, relativo.z) * Vector2(tamano)


func _lista(v: Vector3) -> Array:
	return [snappedf(v.x, 0.001), snappedf(v.y, 0.001), snappedf(v.z, 0.001)]


func _tamano_imagen(lado_largo: int) -> Vector2i:
	var zona := Vector2(limites.size.x, limites.size.z)
	var escala := lado_largo / maxf(zona.x, zona.y)
	return Vector2i((zona * escala).round()).max(Vector2i(2, 2))


func _reunir_cajas(nodo: Node, cajas: Array[AABB]) -> void:
	if nodo is Node3D:
		if not nodo.visible:
			return
		_cajas_propias(nodo, cajas)
	for hijo in nodo.get_children():
		_reunir_cajas(hijo, cajas)


func _cajas_propias(nodo: Node3D, cajas: Array[AABB]) -> void:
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
