extends Control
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
