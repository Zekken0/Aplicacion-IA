extends Control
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
