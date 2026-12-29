// Escena de Godot 4 con los niveles de un modelo y su cambio suave: durante unos metros las dos versiones se reparten los
// puntos de la pantalla, sin huecos. El fundido propio de Godot solo existe en Forward+; este vale en todos los modos.

import { GUION_CERCA, datosGodot, guionCerca } from './cerca.js';
import { GUION_ABRIR, guionAbrir, piezasGodot } from './abribles.js';
import { audios } from './sonidos.js';
import { GUION_CINTA, GUION_TELE, guionCinta, guionTele } from './telegodot.js';

export const GUION = 'cambio_suave.gd';
/** Escena que junta los niveles; es lo que se arrastra al juego. */
export const escena = (name, levels, hojas = [], carga = null, vario = [0, 0]) => `[gd_scene format=3]\n\n[ext_resource type="Script" path="${GUION}" id="s"]\n${hojas.length ? `[ext_resource type="Script" path="${GUION_ABRIR}" id="a"]\n${audios(hojas).map(n => `[ext_resource type="AudioStream" path="sonidos/${n}.ogg" id="${n}"]\n`).join('')}` : ''}${carga ? `[ext_resource type="Script" path="${GUION_CERCA}" id="c"]\n${carga.colision ? `[ext_resource type="PackedScene" path="${name}_colision.glb" id="choca"]\n` : ''}${carga.fotos ? `[ext_resource type="Texture2D" path="${carga.fotos.archivo}" id="fotos"]\n` : ''}` : ''}${niveles(levels, carga).map(l => `[ext_resource type="PackedScene" path="${name}_LOD${l}.glb" id="${l}"]\n`).join('')}\n[node name="${name}" type="Node3D"]\nscript = ExtResource("s")\n${vario[0] || vario[1] ? `variacion = Vector2(${vario.join(', ')})\n` : ''}${carga ? `caja = AABB(${carga.caja.join(', ')})\n` : ''}${niveles(levels, carga).map(l => `\n[node name="LOD${l}" parent="." instance=ExtResource("${l}")]\n`).join('')}${carga?.colision ? '\n[node name="Colision" parent="." instance=ExtResource("choca")]\n' : ''}${hojas.length ? `\n[node name="Abribles" type="Node" parent="."]\nscript = ExtResource("a")\npiezas = ${piezasGodot(hojas)}\nsonidos = {${audios(hojas).map(n => `"${n}": ExtResource("${n}")`).join(', ')}}\n` : ''}${carga ? `\n[node name="Carga" type="Node" parent="."]\nscript = ExtResource("c")\n${datosGodot(carga)}` : ''}`;
/** Los niveles que la escena trae puestos; con carga, solo el más lejano. */
const niveles = (n, carga) => carga ? [n - 1] : Array.from({ length: n }, (_, l) => l);
export const guion = `@tool
extends Node3D
## Cambia de versión según la distancia, con un fundido suave. Creado con Furniture & Home Studio.
## Funciona en Forward+, Móvil y Compatibilidad, y también se ve en el editor.

## Más de 1: las versiones detalladas se ven desde más lejos. Menos de 1: gasta menos.
@export_range(0.25, 4.0, 0.05) var alcance := 1.0:
	set(v):
		alcance = v
		if is_node_ready(): _preparar()
## Ancho del fundido, en fracción de la distancia a la que cambia.
@export_range(0.05, 0.5, 0.01) var fundido := 0.25:
	set(v):
		fundido = v
		if is_node_ready(): _preparar()

## Ruido que varía el color (x) y el brillo (y) por zonas, para que las texturas no se vean repetidas. En cero se apaga.
@export var variacion := Vector2.ZERO:
	set(v):
		variacion = v
		if is_node_ready(): _preparar()
## Lo que ocupa el modelo. Vacío: se mide solo.
@export var caja := AABB()
## Capas de física de las paredes, el suelo y los muebles. Sin ninguna marcada se ponen solas para que choque tu personaje.
@export_flags_3d_physics var capas := 0:
	set(v):
		capas = v
		if is_node_ready(): poner_capas()

const GRUPO := "fhs_modelos"
static var _capa := 1 # las que hacen falta para que choquen todos los personajes
static var _gente: Array = [] # personajes del juego
static var _vigila: Node # un solo modelo está pendiente de los personajes nuevos

const LEJOS := 100000.0
const SOMBREADOR := """
shader_type spatial;
render_mode MODO;
uniform vec4 color : source_color = vec4(1.0);
uniform sampler2D dibujo : source_color, hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D relieve : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float fuerza_relieve = 0.0;
uniform sampler2D mapa_rugosidad : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D mapa_metal : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform float rugosidad = 1.0;
uniform float metal = 0.0;
uniform float usa_vertices = 0.0;
uniform vec4 luz : source_color = vec4(0.0, 0.0, 0.0, 1.0);
uniform float fuerza_luz = 0.0;
uniform sampler2D mapa_luz : source_color, hint_default_white, filter_linear_mipmap, repeat_enable;
uniform vec3 uv_escala = vec3(1.0);
uniform vec3 uv_salto = vec3(0.0);
uniform vec3 centro = vec3(0.0); // el del modelo entero, visto desde esta malla
uniform vec4 distancias = vec4(-2.0, -1.0, 100000.0, 100001.0); // empieza a verse, entera, empieza a irse, ya no está
uniform sampler2D mapa_ao : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform vec2 variacion = vec2(0.0); // color y brillo
varying flat vec2 mezcla;
varying flat float cuanto_lejos;
varying vec3 mundo;

// Ruido suave en el mundo: ninguna zona es igual que la de al lado y la textura no se ve repetida.
float dado(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.x + p.y) * p.z);
}
float ruido(vec3 p) {
	vec3 c = floor(p);
	vec3 f = p - c;
	f = f * f * (3.0 - 2.0 * f);
	vec4 a = mix(vec4(dado(c), dado(c + vec3(0, 1, 0)), dado(c + vec3(0, 0, 1)), dado(c + vec3(0, 1, 1))), vec4(dado(c + vec3(1, 0, 0)), dado(c + vec3(1, 1, 0)), dado(c + vec3(1, 0, 1)), dado(c + vec3(1, 1, 1))), f.x);
	vec2 b = mix(a.xz, a.yw, f.y);
	return mix(b.x, b.y, f.z);
}

void vertex() {
	float lejos = distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, (MODEL_MATRIX * vec4(centro, 1.0)).xyz);
	mezcla = clamp(vec2((lejos - distancias.x) / (distancias.y - distancias.x), (distancias.w - lejos) / (distancias.w - distancias.z)), 0.0, 1.0);
	cuanto_lejos = lejos;
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	UV = UV * uv_escala.xy + uv_salto.xy;
}

void fragment() {
	// Los puntos que deja una versión los rellena la siguiente.
	float punto = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
	if (punto >= mezcla.y || 1.0 - punto > mezcla.x) discard;
	vec4 c = texture(dibujo, UV) * color;
	float zona = 0.0;
	if (variacion.x + variacion.y > 0.0 && cuanto_lejos < 60.0) zona = (ruido(mundo * 0.55) * 0.65 + ruido(mundo * 1.5 + 7.0) * 0.35 - 0.5) * (1.0 - smoothstep(40.0, 60.0, cuanto_lejos));
	ALBEDO = c.rgb * mix(vec3(1.0), COLOR.rgb, usa_vertices) * (1.0 + variacion.x * zona);
	ROUGHNESS = clamp(rugosidad * texture(mapa_rugosidad, UV).g + variacion.y * zona, 0.04, 1.0);
	AO = texture(mapa_ao, UV).r;
	AO_LIGHT_AFFECT = 0.45;
	METALLIC = metal * texture(mapa_metal, UV).b;
	NORMAL_MAP = texture(relieve, UV).rgb;
	NORMAL_MAP_DEPTH = fuerza_relieve;
	EMISSION = luz.rgb * texture(mapa_luz, UV).rgb * fuerza_luz;
	TRANSPARENCIA
}
"""
static var _sombreadores := {}
var _medio := Vector3.ZERO
static var _hechos := {} # las copias del mismo modelo comparten materiales; no los retiene cuando ya nadie los usa

func _ready() -> void:
	_preparar()
	if Engine.is_editor_hint(): return
	add_to_group(GRUPO)
	_vigilar()
	poner_capas.call_deferred()

func _enter_tree() -> void:
	if is_node_ready() and not Engine.is_editor_hint(): _vigilar()
func _exit_tree() -> void:
	if _vigila != self: return
	get_tree().node_added.disconnect(_nuevo)
	_vigila = null
	for m in get_tree().get_nodes_in_group(GRUPO):
		if m != self and m.get_script() == get_script() and m.is_inside_tree():
			m._vigilar.call_deferred()
			return

## Busca a los personajes que ya están y espera a los que lleguen.
func _vigilar() -> void:
	if is_instance_valid(_vigila) or not is_inside_tree(): return
	_vigila = self
	get_tree().node_added.connect(_nuevo)
	for c in get_tree().root.find_children("*", "CharacterBody3D", true, false): _suma(c)
func _nuevo(n: Node) -> void:
	if n is CharacterBody3D: _suma.call_deferred(n)
func _suma(c: Node) -> void:
	if not is_instance_valid(c) or c in _gente: return
	_gente = personas()
	_gente.append(c)
	if c.collision_mask == 0 or c.collision_mask & _capa: return
	_capa |= c.collision_mask & -c.collision_mask # la primera de las que mira el personaje
	if is_inside_tree(): get_tree().call_group(GRUPO, "poner_capas")

## Los personajes que hay ahora en el juego.
func personas() -> Array: return _gente.filter(func(c: Variant) -> bool: return is_instance_valid(c) and c.is_inside_tree())
## Pone las capas de física a todo lo que choca.
func poner_capas() -> void:
	if Engine.is_editor_hint(): return
	for c in find_children("*", "StaticBody3D", true, false): c.collision_layer = capas if capas else _capa

## Lo que ocupa, dónde está su centro y a qué distancias cambia de versión.
func medio() -> Vector3: return _medio
func cambios() -> Array:
	# Se mide hasta el centro del modelo: a su radio se le suma lo que hace falta para no notar el cambio.
	var radio := Vector2(caja.size.x, caja.size.z).length() / 2.0
	return [radio + clampf(radio * 1.2, 6.0, 60.0) * alcance, radio + clampf(radio * 5.0, 20.0, 150.0) * alcance]

## Ha entrado o salido una versión.
func rehacer() -> void:
	var a := get_node_or_null("Abribles")
	if a and not Engine.is_editor_hint(): a.desmontar()
	_preparar()
	if a and not Engine.is_editor_hint(): a.montar()
	poner_capas.call_deferred()

func _preparar() -> void:
	var niveles: Array[Node] = []
	for n in get_children():
		if n is Node3D and String(n.name).begins_with("LOD"): niveles.append(n)
	if niveles.is_empty(): return
	niveles.sort_custom(func(a: Node, b: Node) -> bool: return String(a.name) < String(b.name))
	if caja.size == Vector3.ZERO:
		for m in _mallas(niveles[0]):
			var a: AABB = _dentro(m) * m.get_aabb()
			caja = a if caja.size == Vector3.ZERO else caja.merge(a)
	var medio := caja.get_center()
	_medio = medio
	var saltos := cambios()
	var cual := niveles.map(func(n: Node) -> int: return int(String(n.name).trim_prefix("LOD")))
	for i in niveles.size():
		# si falta la versión de en medio, sus vecinas ocupan su sitio
		var desde: float = saltos[cual[i - 1]] if i > 0 else 0.0
		var hasta: float = saltos[cual[i]] if i < niveles.size() - 1 else 0.0
		var d := Vector4(-2.0, -1.0, LEJOS, LEJOS + 1.0)
		if desde > 0.0: d.x = desde * (1.0 - fundido); d.y = desde
		if hasta > 0.0: d.z = hasta * (1.0 - fundido); d.w = hasta
		for m in _mallas(niveles[i]):
			var aqui := _dentro(m)
			# Godot mide hasta el centro de cada malla; el margen evita que la quite a mitad del fundido.
			var margen := (aqui * m.get_aabb().get_center()).distance_to(medio) + 0.5
			if String(m.get_parent().name).begins_with("Abre_") or String(m.name).begins_with("Abre_"): margen += m.get_aabb().size.length() # se mueve
			m.visibility_range_begin = maxf(0.0, d.x - margen) if desde > 0.0 else 0.0
			m.visibility_range_end = d.w + margen if hasta > 0.0 else 0.0
			m.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
			m.lod_bias = 128.0 # sin las simplificaciones automáticas, que también cambian de golpe
			for s in m.mesh.get_surface_count():
				var base := m.mesh.surface_get_material(s) as BaseMaterial3D
				if m.has_meta("luz_%d" % s): m.remove_meta("luz_%d" % s)
				if base: m.set_surface_override_material(s, _suave(base, d, aqui.affine_inverse() * medio, variacion))

## Una puerta o un cajón se ha movido: el fundido se sigue midiendo hasta el centro del modelo.
func recolocar(n: Node3D) -> void:
	for m in _mallas(n):
		var centro := _dentro(m).affine_inverse() * _medio
		for s in m.mesh.get_surface_count():
			var mat := m.get_surface_override_material(s) as ShaderMaterial
			if not mat: continue
			if not m.has_meta("propio_%d" % s) or m.get_meta("propio_%d" % s) != mat: # su propia copia, para no mover el centro de las demás
				mat = mat.duplicate()
				m.set_surface_override_material(s, mat)
				m.set_meta("propio_%d" % s, mat)
			mat.set_shader_parameter("centro", centro)

## Enciende o apaga lo que brilla en una pieza, con su propia copia del material.
func iluminar(n: Node3D, si: bool) -> void:
	for m in _mallas(n):
		for s in m.mesh.get_surface_count():
			var clave := "luz_%d" % s
			if not m.has_meta(clave): m.set_meta(clave, m.get_surface_override_material(s))
			var viva := m.get_meta(clave) as ShaderMaterial
			if not viva: continue
			if si:
				m.set_surface_override_material(s, viva)
				continue
			if not viva.has_meta("apagada"):
				var a: ShaderMaterial = viva.duplicate()
				var c: Color = viva.get_shader_parameter("color")
				a.set_shader_parameter("fuerza_luz", 0.0)
				a.set_shader_parameter("color", Color(c.r * 0.6, c.g * 0.6, c.b * 0.6, c.a))
				viva.set_meta("apagada", a)
			m.set_surface_override_material(s, viva.get_meta("apagada"))

func _mallas(n: Node) -> Array[MeshInstance3D]:
	var r: Array[MeshInstance3D] = []
	if n is MeshInstance3D and n.mesh: r.append(n)
	for h in n.get_children(): r.append_array(_mallas(h))
	return r

func _dentro(n: Node3D) -> Transform3D:
	var t := n.transform
	var p := n.get_parent()
	while p != self and p is Node3D:
		t = p.transform * t
		p = p.get_parent()
	return t

static func _suave(b: BaseMaterial3D, d: Vector4, centro: Vector3, vario: Vector2) -> ShaderMaterial:
	var clave := [b.get_instance_id(), d, centro, vario]
	var hecho: ShaderMaterial = _hechos[clave].get_ref() if _hechos.has(clave) else null
	if hecho: return hecho
	# Godot importa los cristales de un GLB como ALPHA_DEPTH_PRE_PASS
	var cristal := b.transparency in [BaseMaterial3D.TRANSPARENCY_ALPHA, BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS]
	var recorte := b.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	var modo := "cull_disabled" if b.cull_mode == BaseMaterial3D.CULL_DISABLED else "cull_back"
	if b.shading_mode == BaseMaterial3D.SHADING_MODE_UNSHADED: modo += ", unshaded"
	if cristal: modo += ", depth_draw_opaque"
	var alfa := "ALPHA = c.a;" if cristal else "ALPHA = c.a;\\n\\tALPHA_SCISSOR_THRESHOLD = 0.5;" if recorte else ""
	if not _sombreadores.has(modo + alfa):
		var s := Shader.new()
		s.code = SOMBREADOR.replace("MODO", modo).replace("TRANSPARENCIA", alfa)
		_sombreadores[modo + alfa] = s
	var m := ShaderMaterial.new()
	m.shader = _sombreadores[modo + alfa]
	m.set_shader_parameter("color", b.albedo_color)
	m.set_shader_parameter("dibujo", b.albedo_texture)
	if b.normal_enabled and b.normal_texture:
		m.set_shader_parameter("relieve", b.normal_texture)
		m.set_shader_parameter("fuerza_relieve", b.normal_scale)
	m.set_shader_parameter("mapa_rugosidad", b.roughness_texture)
	m.set_shader_parameter("mapa_metal", b.metallic_texture)
	m.set_shader_parameter("rugosidad", b.roughness)
	if b.ao_enabled: m.set_shader_parameter("mapa_ao", b.ao_texture)
	m.set_shader_parameter("variacion", vario if b.albedo_texture else Vector2.ZERO)
	m.set_shader_parameter("metal", b.metallic)
	m.set_shader_parameter("usa_vertices", 1.0 if b.vertex_color_use_as_albedo else 0.0)
	if b.emission_enabled:
		m.set_shader_parameter("luz", b.emission)
		m.set_shader_parameter("fuerza_luz", b.emission_energy_multiplier)
		m.set_shader_parameter("mapa_luz", b.emission_texture)
	m.set_shader_parameter("uv_escala", b.uv1_scale)
	m.set_shader_parameter("uv_salto", b.uv1_offset)
	m.set_shader_parameter("centro", centro)
	m.set_shader_parameter("distancias", d)
	_hechos[clave] = weakref(m)
	return m
`;
/** Lo que se añade al paquete de Godot para un modelo: { archivo: texto }. */
export const conFundido = (folder, name, levels, hojas = [], carga = null, vario) => ({ [`${folder}${name}_juego.tscn`]: escena(name, levels, hojas, carga, vario), ...(carga && { [folder + GUION_CERCA]: guionCerca }), [folder + GUION]: guion, ...(hojas.length && { [folder + GUION_ABRIR]: guionAbrir }), ...(hojas.some(q => q.tv) && { [folder + GUION_TELE]: guionTele, [folder + GUION_CINTA]: guionCinta }) });
