@tool
extends Node3D
## Clima creado con ClimaForge. Requiere Godot 4.2 o posterior.
##
## Desde tu juego:
##   $Tormenta.aparecer(4.0)       # entra poco a poco, en 4 segundos
##   $Tormenta.desaparecer(4.0)
##   $Tormenta.intensidad = 0.5
##   $Tormenta/Sonido.interior = 1.0   # apaga el sonido al entrar en una casa

## Se emite con cada rayo. azimut: dirección en radianes (0 = +Z, PI/2 = +X).
signal rayo(azimut: float)

const SOMBREADOR_CIELO := preload("cielo.gdshader")
const SOMBREADOR_SUPERFICIE := preload("superficie.gdshader")
const SOMBREADOR_MAPA := preload("mapa_alturas.gdshader")
const RANGO_MAPA := 200.0 # igual que ALTURAS_RANGO en alturas.gdshaderinc
const PIXELES_MAPA := 512

## Intensidad global: partículas, niebla, rayos, nieve y agua del suelo.
@export_range(0.0, 1.0, 0.01) var intensidad := 1.0
@export_group("Cielo")
@export_color_no_alpha var cielo_arriba := Color(0.16, 0.36, 0.68)
@export_color_no_alpha var cielo_horizonte := Color(0.66, 0.79, 0.9)
@export_color_no_alpha var cielo_suelo := Color(0.25, 0.24, 0.22)
@export_range(0.0, 2.0, 0.01) var estrellas := 0.0
@export_range(0.0, 1.0, 0.01) var nubes_cobertura := 0.35
@export_range(0.0, 1.0, 0.01) var nubes_opacidad := 0.9
@export_range(0.02, 1.0, 0.01) var nubes_suavidad := 0.25
@export_range(0.2, 6.0, 0.01) var nubes_escala := 1.2
@export_range(0.2, 0.75, 0.01) var nubes_detalle := 0.5
@export_range(0.0, 10.0, 0.01) var nubes_velocidad := 1.0
@export_color_no_alpha var nubes_color_luz := Color.WHITE
@export_color_no_alpha var nubes_color_sombra := Color(0.62, 0.67, 0.74)
@export_range(0.0, 1.0, 0.01) var cirros := 0.0
@export_range(0.0, 1.5, 0.01) var arcoiris := 0.0
@export_range(0.0, 3.0, 0.01) var aurora := 0.0
@export_color_no_alpha var aurora_color_a := Color(0.2, 0.95, 0.55)
@export_color_no_alpha var aurora_color_b := Color(0.55, 0.25, 0.9)
@export_range(0.0, 1.5, 0.01) var tornado := 0.0
@export_range(0.0, 360.0, 0.1) var tornado_azimut := 180.0
@export_group("Luz")
## Dibuja la luna en vez del sol.
@export var luna := false
@export_color_no_alpha var sol_color := Color(1.0, 0.95, 0.85)
@export_range(0.0, 6.0, 0.01) var sol_energia := 1.0
@export_range(-10.0, 90.0, 0.1) var sol_elevacion := 45.0
@export_range(0.0, 360.0, 0.1) var sol_azimut := 215.0
@export_range(0.0, 8.0, 0.01) var sol_tamano := 1.0
@export_range(0.0, 2.0, 0.01) var sol_halo := 0.4
@export var sol_sombras := true
@export_color_no_alpha var ambiente_color := Color(0.72, 0.8, 0.92)
@export_range(0.0, 4.0, 0.01) var ambiente_energia := 0.5
@export_group("Niebla")
@export var niebla_activa := true
@export_color_no_alpha var niebla_color := Color(0.7, 0.78, 0.86)
@export_range(0.0, 0.3, 0.0001) var niebla_densidad := 0.003
@export_range(-20.0, 50.0, 0.1) var niebla_altura := 0.0
@export_range(0.0, 2.0, 0.001) var niebla_densidad_altura := 0.0
@export_range(0.0, 1.0, 0.01) var niebla_cielo := 0.3
@export_group("Viento")
## Hacia dónde sopla, en grados.
@export_range(0.0, 360.0, 0.1) var viento_direccion := 90.0
@export_range(0.0, 40.0, 0.01) var viento_fuerza := 2.0
@export_range(0.0, 1.5, 0.01) var rafagas := 0.3
@export_range(0.0, 4.0, 0.01) var rafagas_frecuencia := 0.5
@export_group("Rayos")
@export var rayos_activos := false
@export_range(0.5, 40.0, 0.1) var rayos_por_minuto := 8.0
@export_range(0.0, 12.0, 0.01) var rayos_energia := 3.0
@export_range(0.1, 2.0, 0.01) var rayos_duracion := 0.35
@export_color_no_alpha var rayos_color := Color(0.78, 0.84, 1.0)
@export var rayos_visibles := true
@export_group("Suelo")
## Nieve acumulada sobre lo que mira hacia arriba. No cae bajo techo.
@export_range(0.0, 1.0, 0.01) var nieve_suelo := 0.0
@export_color_no_alpha var nieve_color := Color(0.93, 0.95, 1.0)
@export_range(0.0, 1.0, 0.01) var humedad := 0.0
@export_range(0.0, 1.0, 0.01) var charcos := 0.0
@export_group("Sonido")
## Volumen general.
@export_range(0.0, 1.0, 0.01) var sonido_volumen := 1.0
## De llovizna a aguacero.
@export_range(0.0, 1.0, 0.01) var sonido_lluvia := 0.0
## Sigue las ráfagas del clima.
@export_range(0.0, 1.0, 0.01) var sonido_viento := 0.0
## Suenan después de cada rayo, según lo lejos que caiga.
@export_range(0.0, 1.0, 0.01) var sonido_truenos := 0.0
## Golpes de hielo contra el suelo.
@export_range(0.0, 1.0, 0.01) var sonido_granizo := 0.0
## Roce de arena o nieve arrastrada por el viento.
@export_range(0.0, 1.0, 0.01) var sonido_arena := 0.0
## Crepitar de brasas.
@export_range(0.0, 1.0, 0.01) var sonido_fuego := 0.0
## Ambiente nocturno.
@export_range(0.0, 1.0, 0.01) var sonido_grillos := 0.0
## Ambiente diurno.
@export_range(0.0, 1.0, 0.01) var sonido_pajaros := 0.0
## Rugido grave de tornados y huracanes.
@export_range(0.0, 1.0, 0.01) var sonido_estruendo := 0.0
@export_group("Imagen")
@export_range(0.1, 4.0, 0.01) var exposicion := 1.0
@export_range(0.2, 2.0, 0.01) var brillo_imagen := 1.0
@export_range(0.5, 2.0, 0.01) var contraste := 1.0
@export_range(0.0, 2.0, 0.01) var saturacion := 1.0

@export_group("Choque")
## Qué capas de render paran la lluvia. La 20 queda reservada para las partículas.
@export_flags_3d_render var mascara_choque := 0x7FFFF
## Cada cuántos segundos se vuelve a mirar qué hay sobre la cámara. Bájalo si tienes techos que se mueven.
@export_range(0.0, 2.0, 0.01) var refresco_choque := 0.25

## Viento actual en m/s, con ráfagas. Úsalo para mover árboles, banderas...
var viento := Vector3.ZERO

var _entorno: Environment
var _cielo: ShaderMaterial
var _sol: DirectionalLight3D
var _luz_rayo: DirectionalLight3D
var _nubes := Vector2.ZERO
var _fase_cielo := 0.0
var _superficie: MeshInstance3D
var _fase_rafagas := 0.0
var _tiempo_rayo := 1e9
var _proximo_rayo := 2.0
var _azimut_rayo := 0.0
var _semilla_rayo := 0.0
var _transicion: Tween
var _mapa := Vector4.ZERO # centro x, centro z, medida, altura base
var _vista_mapa: SubViewport
var _camara_mapa: Camera3D
var _material_mapa: ShaderMaterial
var _espera_mapa := 0.0


func _ready() -> void:
	# Estos nodos pueden no existir: ClimaForge permite exportar sin cielo ni luces.
	_sol = get_node_or_null("Sol") as DirectionalLight3D
	_luz_rayo = get_node_or_null("LuzRayo") as DirectionalLight3D
	var mundo := get_node_or_null("Entorno") as WorldEnvironment
	if mundo:
		_cielo = ShaderMaterial.new()
		_cielo.shader = SOMBREADOR_CIELO
		# Sin RenderingDevice, Godot está usando el renderizador Compatibilidad.
		_cielo.set_shader_parameter("salida_srgb", RenderingServer.get_rendering_device() == null)
		var cielo := Sky.new()
		cielo.sky_material = _cielo
		cielo.process_mode = Sky.PROCESS_MODE_INCREMENTAL
		cielo.radiance_size = Sky.RADIANCE_SIZE_128
		_entorno = Environment.new()
		_entorno.background_mode = Environment.BG_SKY
		_entorno.sky = cielo
		_entorno.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		_entorno.fog_sky_affect = 0.0 # la niebla del cielo la pone el propio shader
		_entorno.adjustment_enabled = true
		mundo.environment = _entorno


## Hace entrar el clima poco a poco.
func aparecer(segundos := 3.0) -> void:
	intensidad = 0.0
	cambiar_intensidad(1.0, segundos)


## Hace desaparecer partículas, niebla y rayos poco a poco.
func desaparecer(segundos := 3.0) -> void:
	cambiar_intensidad(0.0, segundos)


func cambiar_intensidad(destino: float, segundos := 3.0) -> void:
	if _transicion:
		_transicion.kill()
	_transicion = create_tween()
	_transicion.tween_property(self, "intensidad", destino, segundos)


## Lanza un rayo ahora mismo, aunque los rayos automáticos estén desactivados.
func lanzar_rayo() -> void:
	_tiempo_rayo = 0.0
	_azimut_rayo = randf() * TAU
	_semilla_rayo = floorf(randf() * 200.0)
	rayo.emit(_azimut_rayo)


func _process(delta: float) -> void:
	_fase_rafagas = fposmod(_fase_rafagas + rafagas_frecuencia * delta, TAU * 10.0)
	var racha := 0.6 * sin(_fase_rafagas) + 0.4 * sin(_fase_rafagas * 2.7 + 1.3)
	var rumbo := deg_to_rad(viento_direccion)
	viento = Vector3(sin(rumbo), 0.0, cos(rumbo)) * viento_fuerza * maxf(0.0, 1.0 + rafagas * racha)
	_nubes -= Vector2(viento.x, viento.z) * nubes_velocidad * 0.008 * delta
	_nubes = _nubes.posmod(256.0)

	_fase_cielo = fposmod(_fase_cielo + delta * 0.1, 256.0)

	var destello := _avanzar_rayos(delta)
	var sol := _direccion(sol_azimut, sol_elevacion)
	var energia_sol := sol_energia * smoothstep(-0.05, 0.1, sol.y)

	if _sol:
		_orientar(_sol, sol)
		_sol.light_color = sol_color
		_sol.light_energy = energia_sol
		_sol.visible = energia_sol > 0.0
		_sol.shadow_enabled = sol_sombras
	if _luz_rayo:
		_orientar(_luz_rayo, _direccion(rad_to_deg(_azimut_rayo), 50.0))
		_luz_rayo.light_color = rayos_color
		_luz_rayo.light_energy = destello
		_luz_rayo.visible = destello > 0.0
	if _entorno:
		_actualizar_entorno(sol, destello)

	var luz := _lineal(ambiente_color) * ambiente_energia + _lineal(sol_color) * energia_sol * 0.5 \
			+ _lineal(rayos_color) * destello * 0.3
	_actualizar_mapa(delta)
	_actualizar_superficie(sol, energia_sol, destello)
	var alturas: Texture2D = _vista_mapa.get_texture() if _vista_mapa else null
	for hijo in get_children():
		if hijo.has_method("actualizar"):
			hijo.actualizar(delta, viento, intensidad, luz, _mapa, alturas)


# Fotografía desde arriba, alrededor de la cámara, la altura de lo que hay en la escena.
func _actualizar_mapa(delta: float) -> void:
	var area := 0.0
	for hijo in get_children():
		if "choca" in hijo and hijo.choca and hijo.activa:
			area = maxf(area, hijo.area)
	if nieve_suelo > 0.0 or humedad > 0.0:
		area = maxf(area, 40.0)
	var camara := _camara_activa()
	if area <= 0.0 or intensidad <= 0.0 or camara == null:
		_mapa = Vector4.ZERO
		_espera_mapa = 0.0
		return
	if _vista_mapa == null:
		_crear_mapa()
	var medida := area + 4.0
	var ojo := camara.global_position
	_espera_mapa -= delta
	var lejos := absf(ojo.x - _mapa.x) > 1.5 or absf(ojo.z - _mapa.y) > 1.5 or absf(ojo.y - _mapa.w - RANGO_MAPA * 0.5) > 20.0
	if _espera_mapa > 0.0 and not lejos and _mapa.z == medida:
		return
	_espera_mapa = refresco_choque
	# Centro ajustado a la rejilla, para que los bordes de los techos no tiemblen.
	var celda := medida / PIXELES_MAPA
	_mapa = Vector4(snappedf(ojo.x, celda), snappedf(ojo.z, celda), medida, snappedf(ojo.y, 1.0) - RANGO_MAPA * 0.5)
	_camara_mapa.size = medida
	_camara_mapa.cull_mask = mascara_choque & ~(1 << 19)
	_camara_mapa.global_transform = Transform3D(Basis(Vector3.RIGHT, -PI / 2.0), Vector3(_mapa.x, _mapa.w + RANGO_MAPA, _mapa.y))
	_material_mapa.set_shader_parameter("medida", medida)
	_vista_mapa.render_target_update_mode = SubViewport.UPDATE_ONCE


# Nieve, humedad y charcos: una pasada sobre la imagen que no toca los materiales de la escena.
func _actualizar_superficie(sol: Vector3, energia_sol: float, destello: float) -> void:
	var activa := intensidad > 0.0 and (nieve_suelo > 0.0 or humedad > 0.0)
	if _superficie == null:
		if not activa:
			return
		_superficie = MeshInstance3D.new()
		_superficie.mesh = QuadMesh.new()
		_superficie.custom_aabb = AABB(Vector3.ONE * -1e5, Vector3.ONE * 2e5)
		_superficie.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_superficie.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
		_superficie.layers = 1 << 19
		var nuevo := ShaderMaterial.new()
		nuevo.shader = SOMBREADOR_SUPERFICIE
		nuevo.render_priority = -128 # antes que partículas y transparencias
		nuevo.set_shader_parameter("salida_srgb", RenderingServer.get_rendering_device() == null)
		_superficie.material_override = nuevo
		add_child(_superficie, false, Node.INTERNAL_MODE_BACK)
	_superficie.visible = activa
	if not activa:
		return
	var m: ShaderMaterial = _superficie.material_override
	var niebla := intensidad if niebla_activa else 0.0
	var color_niebla := _lineal(niebla_color)
	var nubes := (_lineal(nubes_color_luz) + _lineal(nubes_color_sombra)) * 0.5
	m.set_shader_parameter("sol", sol)
	m.set_shader_parameter("luz_sol", _lineal(sol_color) * energia_sol)
	m.set_shader_parameter("rayo", _direccion(rad_to_deg(_azimut_rayo), 50.0))
	m.set_shader_parameter("luz_rayo", _lineal(rayos_color) * destello)
	m.set_shader_parameter("luz_ambiente", _lineal(ambiente_color) * ambiente_energia)
	m.set_shader_parameter("niebla", color_niebla)
	m.set_shader_parameter("densidad", niebla_densidad * niebla)
	m.set_shader_parameter("altura", niebla_altura)
	m.set_shader_parameter("densidad_altura", niebla_densidad_altura * niebla)
	m.set_shader_parameter("nieve_suelo", nieve_suelo * intensidad)
	m.set_shader_parameter("nieve_color", _lineal(nieve_color))
	m.set_shader_parameter("humedad", humedad * intensidad)
	m.set_shader_parameter("charcos", charcos * intensidad)
	m.set_shader_parameter("reflejo_bajo", _lineal(cielo_horizonte).lerp(color_niebla, niebla_cielo * niebla))
	m.set_shader_parameter("reflejo_alto", _lineal(cielo_arriba).lerp(nubes, nubes_cobertura * nubes_opacidad))
	m.set_shader_parameter("mapa", _mapa)
	m.set_shader_parameter("mapa_alturas", _vista_mapa.get_texture() if _vista_mapa else null)


func _camara_activa() -> Camera3D:
	if Engine.is_editor_hint() and Engine.has_singleton("EditorInterface"):
		return Engine.get_singleton("EditorInterface").get_editor_viewport_3d(0).get_camera_3d()
	return get_viewport().get_camera_3d()


func _crear_mapa() -> void:
	_vista_mapa = SubViewport.new()
	_vista_mapa.size = Vector2i(PIXELES_MAPA, PIXELES_MAPA)
	_vista_mapa.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_vista_mapa.positional_shadow_atlas_size = 0
	_camara_mapa = Camera3D.new()
	_camara_mapa.projection = Camera3D.PROJECTION_ORTHOGONAL
	_camara_mapa.near = 0.01
	_camara_mapa.far = RANGO_MAPA
	# Entorno propio y neutro: el del clima alteraría las alturas codificadas.
	_camara_mapa.environment = Environment.new()
	_material_mapa = ShaderMaterial.new()
	_material_mapa.shader = SOMBREADOR_MAPA
	_material_mapa.render_priority = 127
	_material_mapa.set_shader_parameter("salida_srgb", RenderingServer.get_rendering_device() == null)
	var cuadro := MeshInstance3D.new()
	cuadro.mesh = QuadMesh.new()
	cuadro.material_override = _material_mapa
	cuadro.layers = 0xFFFFF
	cuadro.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	cuadro.position.z = -1.0
	cuadro.custom_aabb = AABB(Vector3.ONE * -0.5, Vector3.ONE)
	_camara_mapa.add_child(cuadro)
	_vista_mapa.add_child(_camara_mapa)
	add_child(_vista_mapa, false, Node.INTERNAL_MODE_BACK)
	_camara_mapa.current = true


func _avanzar_rayos(delta: float) -> float:
	_tiempo_rayo += delta
	if rayos_activos and intensidad > 0.0:
		_proximo_rayo -= delta * intensidad
		if _proximo_rayo <= 0.0:
			lanzar_rayo()
			_proximo_rayo = 60.0 / rayos_por_minuto * randf_range(0.4, 1.6)
	if _tiempo_rayo > rayos_duracion * 2.0:
		return 0.0
	# Dos pulsos: el rayo y su réplica.
	var t := _tiempo_rayo / rayos_duracion
	var pulso := exp(-t * 5.0)
	if t > 0.45:
		pulso = maxf(pulso, 0.7 * exp(-(t - 0.45) * 5.0))
	return pulso * rayos_energia


func _actualizar_entorno(sol: Vector3, destello: float) -> void:
	_entorno.ambient_light_color = ambiente_color
	_entorno.ambient_light_energy = ambiente_energia
	_entorno.fog_enabled = niebla_activa
	_entorno.fog_light_color = niebla_color
	_entorno.fog_density = niebla_densidad * intensidad
	_entorno.fog_height = niebla_altura
	_entorno.fog_height_density = niebla_densidad_altura * intensidad
	_entorno.tonemap_exposure = exposicion
	_entorno.adjustment_brightness = brillo_imagen
	_entorno.adjustment_contrast = contraste
	_entorno.adjustment_saturation = saturacion
	_cielo.set_shader_parameter("fase_cielo", _fase_cielo)
	_cielo.set_shader_parameter("nubes_desplazamiento", _nubes)
	_cielo.set_shader_parameter("sol_direccion", sol)
	_cielo.set_shader_parameter("niebla_cielo", niebla_cielo * intensidad if niebla_activa else 0.0)
	_cielo.set_shader_parameter("destello", destello)
	_cielo.set_shader_parameter("rayo_azimut", _azimut_rayo)
	_cielo.set_shader_parameter("rayo_semilla", _semilla_rayo)
	_cielo.set_shader_parameter("rayo_visible", 1.0 if rayos_visibles else 0.0)
	for p in ["cielo_arriba", "cielo_horizonte", "cielo_suelo", "estrellas", "nubes_cobertura", "nubes_opacidad",
			"nubes_suavidad", "nubes_escala", "nubes_detalle", "nubes_color_luz", "nubes_color_sombra",
			"cirros", "arcoiris", "aurora", "aurora_color_a", "aurora_color_b", "tornado", "tornado_azimut", "luna",
			"sol_color", "sol_tamano", "sol_halo", "niebla_color", "rayos_color"]:
		var valor = get(p)
		_cielo.set_shader_parameter(p, _lineal(valor) if valor is Color else valor)


static func _direccion(azimut: float, elevacion: float) -> Vector3:
	var a := deg_to_rad(azimut)
	var e := deg_to_rad(elevacion)
	return Vector3(cos(e) * sin(a), sin(e), cos(e) * cos(a))


static func _orientar(luz: DirectionalLight3D, hacia: Vector3) -> void:
	var arriba := Vector3.UP if absf(hacia.y) < 0.99 else Vector3.BACK
	luz.global_basis = Basis.looking_at(-hacia, arriba)


static func _lineal(c: Color) -> Vector3:
	var l := c.srgb_to_linear()
	return Vector3(l.r, l.g, l.b)
