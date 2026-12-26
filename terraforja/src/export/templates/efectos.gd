extends Node
## Clima, partículas, lente y materiales de Environment Settings.
## Generado por TerraForja. La luz, el cielo, la niebla, el resplandor y el tono están en el WorldEnvironment.
## Desde tu juego:  $Efectos.encender("rain", true)

@export var valores := {}

var _cam: Camera3D
var _sistemas := {}
var _pantalla: ShaderMaterial
var _antes := Basis.IDENTITY
var _lente: CameraAttributesPractical
var _foco := 0.0
var _mundo: WorldEnvironment
var _sombra: Node3D

const PANTALLA := "shader_type canvas_item;
uniform sampler2D pantalla : hint_screen_texture, repeat_disable, filter_linear;
uniform vec4 vineta = vec4(0.0); uniform vec4 color_vineta : source_color = vec4(0.0, 0.0, 0.0, 1.0);
uniform float temperatura = 0.0; uniform float matiz = 0.0; uniform float estela = 0.0; uniform float contraste = 1.0;
uniform mat3 giro = mat3(1.0); uniform vec2 campo = vec2(1.0);
void fragment() {
	vec3 c = textureLod(pantalla, SCREEN_UV, 0.0).rgb;
	if (estela > 0.0) {
		vec3 d = giro * vec3((SCREEN_UV * 2.0 - 1.0) * vec2(1.0, -1.0) * campo, -1.0);
		vec2 antes = d.xy / max(-d.z, 0.01) / campo * vec2(0.5, -0.5) + 0.5, v = clamp((SCREEN_UV - antes) * estela, vec2(-0.06), vec2(0.06));
		for (int i = 1; i < 10; i++) { c += textureLod(pantalla, clamp(SCREEN_UV + v * (float(i) / 9.0 - 0.5), 0.0, 1.0), 0.0).rgb; }
		c /= 10.0;
	}
	c *= vec3(1.0 + 0.11 * temperatura + 0.05 * matiz, 1.0 - 0.07 * matiz, 1.0 - 0.11 * temperatura + 0.05 * matiz);
	c = 0.46 * pow(max(c, vec3(0.0)) / 0.46, vec3(contraste)); // como en el editor: no hunde los tonos oscuros
	float d = length(SCREEN_UV * 2.0 - 1.0) / 1.4142;
	COLOR = vec4(mix(c, color_vineta.rgb, smoothstep(vineta.y, vineta.y + vineta.z, d) * vineta.x), 1.0);
}"


func _ready() -> void:
	process_priority = 100
	var ambiente := get_node_or_null("../Ambiente")
	if ambiente and RenderingServer.get_current_rendering_method() == "gl_compatibility":
		_mundo = ambiente.get_node("WorldEnvironment")
		_sombra = ambiente.get_node_or_null("SombraNubes")
	if ambiente and _on("dof"):
		_lente = CameraAttributesPractical.new()
		_lente.dof_blur_far_enabled = true
		_lente.dof_blur_near_enabled = true
		_lente.dof_blur_amount = clampf(valores.dof.desenfoque * 0.1, 0.0, 1.0)
		_foco = valores.dof.enfoque
		_enfocar()
		ambiente.get_node("WorldEnvironment").camera_attributes = _lente
	# Con zonas se prepara ya: creada con el juego en marcha, en modo Compatibility salía en negro.
	if has_node("../Zonas") or _on("vignette") or _on("motion") or _on("grading"):
		_poner_pantalla()
	_superficies()
	if _on("wind"):
		_viento()
	for id: String in ["rain", "snow", "particles"]:
		if _on(id):
			encender(id, true)


func _on(id: String) -> bool:
	return valores.has(id) and valores[id].on


## Enciende o apaga "rain", "snow" o "particles".
func encender(id: String, si: bool) -> void:
	if si and not _sistemas.has(id):
		_sistemas[id] = crear(id, valores[id])
	if _sistemas.has(id):
		_sistemas[id].emitting = si


func _process(delta: float) -> void:
	# En modo Compatibility, la sombra de nubes y el resplandor a la vez oscurecen toda la imagen.
	if _sombra:
		_sombra.visible = not _mundo.environment.glow_enabled
	_cam = get_viewport().get_camera_3d()
	if _cam == null:
		return
	for s: GPUParticles3D in _sistemas.values():
		s.global_position = _cam.global_position + Vector3(0, s.get_meta("arriba"), 0)
	if _lente and valores.dof.auto:
		var desde := _cam.global_position
		var toque := _cam.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(desde, desde - _cam.global_basis.z * 500.0))
		_foco = lerpf(_foco, desde.distance_to(toque.position) if toque else 500.0, minf(delta * 6.0, 1.0))
		_enfocar()
	if _pantalla and _on("motion"):
		var b := _cam.global_basis.orthonormalized()
		var alto := tan(deg_to_rad(_cam.fov) * 0.5)
		var tam := get_viewport().get_visible_rect().size
		_pantalla.set_shader_parameter("giro", _antes.inverse() * b)
		_pantalla.set_shader_parameter("campo", Vector2(alto * tam.x / tam.y, alto))
		_antes = b


func _enfocar() -> void:
	var medio: float = valores.dof.rango * 0.5
	_lente.dof_blur_far_distance = _foco + medio
	_lente.dof_blur_far_transition = maxf(medio, _foco * 0.5)
	_lente.dof_blur_near_distance = maxf(_foco - medio, 0.1)
	_lente.dof_blur_near_transition = maxf(_foco * 0.3, 0.5)


func _poner_pantalla() -> void:
	_pantalla = ShaderMaterial.new()
	_pantalla.shader = Shader.new()
	_pantalla.shader.code = PANTALLA
	var v: Dictionary = valores.vignette
	_pantalla.set_shader_parameter("vineta", Vector4(v.fuerza if v.on else 0.0, v.tamano * 0.9, v.suavidad, 0))
	_pantalla.set_shader_parameter("color_vineta", Color(v.color))
	if _on("grading"):
		_pantalla.set_shader_parameter("contraste", valores.grading.contraste)
		_pantalla.set_shader_parameter("temperatura", valores.grading.temperatura)
		_pantalla.set_shader_parameter("matiz", valores.grading.matiz)
	_pantalla.set_shader_parameter("estela", valores.motion.fuerza if _on("motion") else 0.0)
	var capa := CanvasLayer.new()
	capa.layer = -10
	var r := ColorRect.new()
	r.set_anchors_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.material = _pantalla
	capa.add_child(r)
	add_child(capa)
	# En modo Compatibility, si ningún material 3D lee la imagen (un mapa sin agua), Godot no crea
	# la copia que usa este efecto y todo sale negro. Este punto invisible la pide.
	var pide := MeshInstance3D.new()
	var malla := QuadMesh.new()
	var mat := ShaderMaterial.new()
	malla.size = Vector2(0.001, 0.001)
	mat.shader = Shader.new()
	mat.shader.code = "shader_type spatial; render_mode unshaded, cull_disabled, shadows_disabled, depth_draw_never; uniform sampler2D pantalla : hint_screen_texture; void vertex() { POSITION = vec4(2.0, 2.0, 0.5, 1.0); } void fragment() { ALBEDO = texture(pantalla, SCREEN_UV).rgb; ALPHA = 0.0; }"
	malla.material = mat
	pide.mesh = malla
	pide.extra_cull_margin = 16384.0
	pide.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(pide)


## Viñeta y tono que van cambiando las zonas de ambiente.
func pantalla(d: Dictionary) -> void:
	if _pantalla == null:
		if d.vineta < 0.001 and absf(d.temperatura) + absf(d.matiz) + absf(d.contraste - 1.0) < 0.001:
			return
		_poner_pantalla()
	_pantalla.set_shader_parameter("vineta", Vector4(d.vineta, d.tamano * 0.9, d.suavidad, 0))
	_pantalla.set_shader_parameter("color_vineta", Color(d.color))
	_pantalla.set_shader_parameter("temperatura", d.temperatura)
	_pantalla.set_shader_parameter("matiz", d.matiz)
	_pantalla.set_shader_parameter("contraste", d.contraste)


func _aire() -> Vector3:
	if not _on("wind"):
		return Vector3.ZERO
	var a := deg_to_rad(valores.wind.direccion)
	return Vector3(sin(a), 0, -cos(a)) * valores.wind.fuerza


func crear(id: String, v: Dictionary) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	var m := ParticleProcessMaterial.new()
	var malla := QuadMesh.new()
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.vertex_color_use_as_albedo = true
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	m.gravity = Vector3.ZERO
	m.spread = 0.0
	var vel := Vector3.DOWN
	var arriba := 0.0
	if id == "rain":
		vel = _aire() * 7.0 + Vector3(0, -17.0 * v.velocidad, 0)
		m.emission_box_extents = Vector3(30, 1, 30)
		arriba = 17.0
		p.lifetime = 34.0 / (17.0 * v.velocidad)
		p.amount = maxi(1, int(14000 * v.cantidad))
		malla.size = Vector2(0.022, 0.8) * v.tamano
		m.color = Color(0.81, 0.87, 0.91, 0.4)
		p.transform_align = GPUParticles3D.TRANSFORM_ALIGN_Z_BILLBOARD_Y_TO_VELOCITY
	else:
		var tipo: String = v.get("tipo", "nieve")
		var d: Array = {"nieve": [0.07, -1.7, 1.0], "polvo": [0.04, -0.05, 0.4], "polen": [0.056, 0.05, 0.6], "luciernagas": [0.12, 0.0, 1.0], "hojas": [0.25, -0.9, 0.9], "ceniza": [0.056, -0.45, 0.8]}[tipo]
		vel = _aire() * 3.0 + Vector3(0.15, d[1], 0.1) * v.velocidad
		p.lifetime = 12.0
		m.emission_box_extents = Vector3(22, 13, 22) if id == "snow" else Vector3(20, 4 if tipo == "luciernagas" else 9, 20)
		arriba = 6.0 if id == "snow" else 0.0
		p.amount = maxi(1, int((14000 if id == "snow" else 2500) * v.cantidad))
		malla.size = Vector2.ONE * d[0] * v.tamano
		var c := Color.WHITE if id == "snow" else Color(v.color)
		m.color = Color(c, d[2])
		m.turbulence_enabled = true
		m.turbulence_noise_strength = 0.6
		m.turbulence_influence_min = 0.02
		m.turbulence_influence_max = 0.08
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		if tipo == "hojas":
			mat.billboard_mode = BaseMaterial3D.BILLBOARD_DISABLED
			mat.cull_mode = BaseMaterial3D.CULL_DISABLED
			m.particle_flag_rotate_y = true
			m.angular_velocity_min = -180.0
			m.angular_velocity_max = 180.0
		else:
			var g := GradientTexture2D.new()
			g.fill = GradientTexture2D.FILL_RADIAL
			g.fill_from = Vector2(0.5, 0.5)
			g.fill_to = Vector2(1.0, 0.5)
			g.gradient = Gradient.new()
			g.gradient.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0)])
			mat.albedo_texture = g
		if tipo == "luciernagas":
			mat.emission_enabled = true
			mat.emission = c
			mat.emission_energy_multiplier = 3.0
			mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	if id != "particles":
		m.collision_mode = ParticleProcessMaterial.COLLISION_HIDE_ON_CONTACT # bajo el techo de las zonas no llueve
	m.direction = vel.normalized() if vel.length() > 0.001 else Vector3.UP
	m.initial_velocity_min = vel.length() * 0.8
	m.initial_velocity_max = vel.length() * 1.2
	malla.material = mat
	p.process_material = m
	p.draw_pass_1 = malla
	p.preprocess = p.lifetime
	p.visibility_aabb = AABB(Vector3(-60, -60, -60), Vector3(120, 120, 120))
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.set_meta("arriba", arriba)
	add_child(p)
	return p


# Rugosidad, metal y nieve en los modelos. El terreno los lleva en su propio material.
func _superficies() -> void:
	var rug: float = valores.roughness.valor if _on("roughness") and valores.roughness.donde != "suelo" else -1.0
	var metal: float = valores.metallic.valor if _on("metallic") and valores.metallic.donde != "suelo" else -1.0
	var nieve: float = valores.snow.cuajada if _on("snow") else 0.0
	if rug < 0.0 and metal < 0.0 and nieve <= 0.0:
		return
	var capa: ShaderMaterial = null
	if nieve > 0.0:
		capa = ShaderMaterial.new()
		capa.shader = Shader.new()
		capa.shader.code = "shader_type spatial; render_mode blend_mix, depth_draw_never; uniform float nieve = 0.5; varying float arriba; void vertex() { arriba = normalize(MODEL_NORMAL_MATRIX * NORMAL).y; } void fragment() { ALBEDO = vec3(0.88, 0.92, 0.97); ROUGHNESS = 0.7; ALPHA = smoothstep(1.0 - nieve, 1.35 - nieve, arriba); }"
		capa.set_shader_parameter("nieve", nieve)
	for grupo: String in ["Objetos", "Vegetacion"]:
		var raiz := get_node_or_null("../" + grupo)
		if raiz:
			_recorrer(raiz, rug, metal, capa)
	# El terreno de fuera y las montañas de fondo también se nievan.
	if capa and get_node_or_null("../Horizonte"):
		_recorrer(get_node("../Horizonte"), -1.0, -1.0, capa)


func _recorrer(n: Node, rug: float, metal: float, capa: ShaderMaterial) -> void:
	for h in n.get_children(true):
		_recorrer(h, rug, metal, capa)
	var malla: Mesh = null
	if n is MeshInstance3D:
		malla = n.mesh
	elif n is MultiMeshInstance3D and n.multimesh:
		malla = n.multimesh.mesh
	if malla == null:
		return
	var opaca := true
	for i in malla.get_surface_count():
		# El que se ve de verdad: las plantas llevan el suyo en el nodo y no en la malla.
		var visto: Material = n.get_active_material(i) if n is MeshInstance3D else (n.material_override if n.material_override else malla.surface_get_material(i))
		var propio := visto as ShaderMaterial
		if propio and propio.shader and ("corteza_quieto" in propio.shader.resource_path or "pintura_quieto" in propio.shader.resource_path):
			continue # roca del Generador: opaca, admite la capa de nieve
		var m := visto as BaseMaterial3D
		if m == null or m.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
			opaca = false
			continue
		if rug >= 0.0:
			m.roughness = rug
		if metal >= 0.0:
			m.metallic = metal
	if opaca and capa:
		n.material_overlay = capa


func _todos(n: Node) -> Array[Node]:
	var res: Array[Node] = [n]
	for h in n.get_children(true):
		res.append_array(_todos(h))
	return res


# Las plantas del Generador ya se mueven: aquí se cambia cuánto y cómo de rápido.
func _viento() -> void:
	var k: float = valores.wind.fuerza / 0.4
	var hechos := {}
	for g: Node in _todos(get_parent()):
		var malla: Mesh = g.mesh if g is MeshInstance3D else (g.multimesh.mesh if g is MultiMeshInstance3D and g.multimesh else null)
		if malla == null:
			continue
		for i in malla.get_surface_count():
			var m := malla.surface_get_material(i) as ShaderMaterial
			if m == null or hechos.has(m) or m.get_shader_parameter("viento_lento") == null:
				continue
			hechos[m] = true
			for p: String in ["viento_lento", "viento_rapido"]:
				var v: Variant = m.get_shader_parameter(p)
				if v != null:
					m.set_shader_parameter(p, v * k)
