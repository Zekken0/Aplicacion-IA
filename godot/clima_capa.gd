@tool
extends MultiMeshInstance3D
## Capa de partículas de un clima de ClimaForge (lluvia, nieve, hojas...).
## Todo se puede cambiar en el inspector o por código. La mueve el nodo Clima padre.

const SOMBREADOR := preload("particulas.gdshader")
const SOMBREADOR_SALPICADURAS := preload("salpicaduras.gdshader")
const SOMBREADOR_ADITIVO := preload("particulas_aditivas.gdshader")

@export_group("General")
@export var activa := true
@export_enum("Gota", "Disco", "Copo de nieve", "Granizo", "Hoja", "Destello", "Humo / polvo", "Pétalo", "Escombro") var forma := 0
## Número de partículas alrededor de la cámara.
@export_range(0, 60000, 1, "or_greater") var densidad := 3000
@export_range(4.0, 150.0, 0.1, "or_greater") var area := 30.0
@export_range(2.0, 80.0, 0.1, "or_greater") var altura := 20.0
@export_group("Movimiento")
## Velocidad de caída en m/s. En negativo, las partículas suben.
@export_range(-10.0, 60.0, 0.01) var velocidad := 10.0
@export_range(0.0, 0.9, 0.01) var variacion_velocidad := 0.2
@export_range(0.0, 3.0, 0.01) var influencia_viento := 1.0
@export_range(0.0, 5.0, 0.01) var vaiven := 0.0
@export_range(0.0, 6.0, 0.01) var vaiven_frecuencia := 1.0
@export_range(0.0, 12.0, 0.01) var giro := 0.0
@export_range(0.0, 1.0, 0.01) var volteo := 0.0
@export_group("Aspecto")
@export_range(0.002, 12.0, 0.001) var tamano := 0.05
@export_range(0.0, 0.95, 0.01) var variacion_tamano := 0.3
@export_range(1.0, 100.0, 0.1) var estiramiento := 1.0
@export_range(0.02, 1.0, 0.01) var suavidad := 0.5
@export_color_no_alpha var color_a := Color.WHITE
@export_color_no_alpha var color_b := Color.WHITE
@export_range(0.0, 1.0, 0.01) var opacidad := 0.8
@export_range(0.0, 8.0, 0.01) var brillo := 0.0
@export_range(0.0, 1.0, 0.01) var parpadeo := 0.0
@export_range(0.0, 10.0, 0.01) var parpadeo_frecuencia := 1.0
@export var aditivo := false
@export_group("Choque")
## No cae bajo techo ni atraviesa el suelo. Usa las mallas visibles: no hacen falta colisionadores.
@export var choca := true
## Número de salpicaduras alrededor de la cámara.
@export_range(0, 20000, 1, "or_greater") var salpicaduras := 0
@export_range(0.01, 1.0, 0.001) var salpicadura_tamano := 0.1
@export_range(0.05, 2.0, 0.01) var salpicadura_duracion := 0.35

var _material: ShaderMaterial
var _material_salpicaduras: ShaderMaterial
var _salpicaduras: MultiMeshInstance3D
var _fase_salpicadura := 0.0
var _desplazamiento := Vector3.ZERO
var _fase_vaiven := 0.0
var _fase_giro := 0.0
var _fase_parpadeo := 0.0


func _ready() -> void:
	_material = _preparar(self, SOMBREADOR)
	_salpicaduras = MultiMeshInstance3D.new()
	_material_salpicaduras = _preparar(_salpicaduras, SOMBREADOR_SALPICADURAS)
	add_child(_salpicaduras, false, Node.INTERNAL_MODE_BACK)


static func _preparar(nodo: MultiMeshInstance3D, sombreador: Shader) -> ShaderMaterial:
	var material := ShaderMaterial.new()
	material.shader = sombreador
	# Sin RenderingDevice, Godot está usando el renderizador Compatibilidad.
	material.set_shader_parameter("salida_srgb", RenderingServer.get_rendering_device() == null)
	var cuadro := QuadMesh.new()
	cuadro.material = material
	nodo.multimesh = MultiMesh.new()
	nodo.multimesh.transform_format = MultiMesh.TRANSFORM_3D
	nodo.multimesh.mesh = cuadro
	nodo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	nodo.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	# Capa de render 20: la cámara del mapa de alturas no debe ver las partículas.
	nodo.layers = 1 << 19
	# El shader coloca las partículas en torno a la cámara, esté donde esté.
	nodo.custom_aabb = AABB(Vector3.ONE * -1e5, Vector3.ONE * 2e5)
	return material


func _validate_property(propiedad: Dictionary) -> void:
	# El multimesh se crea al iniciar: guardarlo haría enorme la escena.
	if propiedad.name == "multimesh":
		propiedad.usage &= ~PROPERTY_USAGE_STORAGE


## Lo llama el nodo Clima en cada fotograma.
func actualizar(delta: float, viento: Vector3, intensidad: float, luz: Vector3, mapa := Vector4.ZERO, alturas: Texture2D = null) -> void:
	if _material == null:
		return
	visible = activa and densidad > 0 and intensidad > 0.0
	if not visible:
		return
	if not choca:
		mapa = Vector4.ZERO
	_material.set_shader_parameter("mapa", mapa)
	_material.set_shader_parameter("mapa_alturas", alturas)
	if multimesh.instance_count != densidad:
		multimesh.instance_count = densidad
	multimesh.visible_instance_count = int(densidad * intensidad)

	var caja := Vector3(area, altura, area)
	var total := viento * influencia_viento + Vector3.DOWN * velocidad
	_desplazamiento = (_desplazamiento + total * delta).posmodv(caja * 32.0)
	_fase_vaiven = fposmod(_fase_vaiven + vaiven_frecuencia * delta, TAU)
	_fase_giro = fposmod(_fase_giro + giro * delta, TAU)
	_fase_parpadeo = fposmod(_fase_parpadeo + parpadeo_frecuencia * delta, TAU)

	var sombreador := SOMBREADOR_ADITIVO if aditivo else SOMBREADOR
	if _material.shader != sombreador:
		_material.shader = sombreador
	_material.set_shader_parameter("caja", caja)
	_material.set_shader_parameter("desplazamiento", _desplazamiento)
	_material.set_shader_parameter("velocidad_total", total)
	_material.set_shader_parameter("fase_vaiven", _fase_vaiven)
	_material.set_shader_parameter("fase_giro", _fase_giro)
	_material.set_shader_parameter("fase_parpadeo", _fase_parpadeo)
	_material.set_shader_parameter("luz", luz)
	for p in ["variacion_velocidad", "vaiven", "volteo", "tamano", "variacion_tamano", "estiramiento",
			"forma", "suavidad", "color_a", "color_b", "opacidad", "brillo", "parpadeo"]:
		var valor = get(p)
		if valor is Color: # los shaders trabajan en lineal
			valor = valor.srgb_to_linear()
			valor = Vector3(valor.r, valor.g, valor.b)
		_material.set_shader_parameter(p, valor)
	_actualizar_salpicaduras(delta, caja, intensidad, luz, mapa, alturas)


func _actualizar_salpicaduras(delta: float, caja: Vector3, intensidad: float, luz: Vector3, mapa: Vector4, alturas: Texture2D) -> void:
	_salpicaduras.visible = salpicaduras > 0 and mapa.z > 0.0
	if not _salpicaduras.visible:
		return
	if _salpicaduras.multimesh.instance_count != salpicaduras:
		_salpicaduras.multimesh.instance_count = salpicaduras
	_salpicaduras.multimesh.visible_instance_count = int(salpicaduras * intensidad)
	_fase_salpicadura = fposmod(_fase_salpicadura + delta / salpicadura_duracion, 1024.0)
	_material_salpicaduras.set_shader_parameter("caja", caja)
	_material_salpicaduras.set_shader_parameter("luz", luz)
	_material_salpicaduras.set_shader_parameter("mapa", mapa)
	_material_salpicaduras.set_shader_parameter("mapa_alturas", alturas)
	_material_salpicaduras.set_shader_parameter("fase_salpicadura", _fase_salpicadura)
	for p in ["salpicadura_tamano", "color_a", "color_b", "opacidad", "brillo"]:
		_material_salpicaduras.set_shader_parameter(p, _material.get_shader_parameter(p) if p != "salpicadura_tamano" else salpicadura_tamano)
