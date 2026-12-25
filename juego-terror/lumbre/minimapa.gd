extends Control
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
