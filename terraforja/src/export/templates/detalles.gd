extends Node3D
## Luz, material y efectos propios de cada objeto (Object Environment). Generado por TerraForja.

@export var lista: Array[Dictionary] = []

var _vivas: Array = []
var _tiempo := 0.0


func _ready() -> void:
	for d in lista:
		var n := get_node_or_null("../Objetos/" + d.nodo) as Node3D
		if n == null:
			continue
		if d.has("luz"):
			_luz(n, d.luz)
		if d.has("mat"):
			_material(n, d.mat)
		if d.has("efecto"):
			_efecto(n, d.efecto)
	set_process(not _vivas.is_empty())


func _process(delta: float) -> void:
	_tiempo += delta
	for i in _vivas.size():
		var s := i * 7.3
		var k: float = _vivas[i][2]
		_vivas[i][0].light_energy = _vivas[i][1] * (1.0 - k * (0.32 + 0.3 * sin(_tiempo * 11.0 + s) * sin(_tiempo * 7.3 + s * 2.1) + 0.2 * sin(_tiempo * 23.0 + s * 3.7)))


func _luz(n: Node3D, v: Dictionary) -> void:
	var l := n as OmniLight3D
	if l == null:
		l = OmniLight3D.new()
		add_child(l)
		l.global_position = n.global_position + n.global_basis.orthonormalized() * Vector3(0, v.altura, 0)
	l.light_color = Color(v.color)
	l.light_energy = 4.5 * v.fuerza
	l.omni_range = v.alcance
	l.shadow_enabled = v.fuerza >= 0.6
	if v.parpadeo > 0.0:
		_vivas.append([l, l.light_energy, v.parpadeo])


func _material(n: Node, v: Dictionary) -> void:
	for h in n.get_children(true):
		_material(h, v)
	var m := n as MeshInstance3D
	if m == null or m.mesh == null:
		return
	for i in m.mesh.get_surface_count():
		var b := m.get_active_material(i) as BaseMaterial3D
		if b == null:
			continue
		b = b.duplicate()
		b.albedo_color *= Color(v.tinte)
		if v.rugosidad >= 0.0:
			b.roughness = v.rugosidad
		if v.metal >= 0.0:
			b.metallic = v.metal
		if v.reflejos > 0.0:
			b.metallic_specular = minf(1.0, 0.5 + 0.5 * v.reflejos)
			b.clearcoat_enabled = true
			b.clearcoat = minf(1.0, v.reflejos * 0.5)
			b.clearcoat_roughness = 0.1
		if v.emision > 0.0:
			b.emission_enabled = true
			b.emission = Color(v.colorEmision)
			b.emission_energy_multiplier = v.emision * 1.6
		m.set_surface_override_material(i, b)


func _efecto(n: Node3D, v: Dictionary) -> void:
	var p := GPUParticles3D.new()
	var m := ParticleProcessMaterial.new()
	var mat := StandardMaterial3D.new()
	var q := QuadMesh.new()
	var t: float = v.tamano
	# cantidad, vida, tamaño, subida, dispersión, transparencia
	var d: Array = {"fuego": [40, 1.0, 0.8, 1.5, 0.3, 0.9], "humo": [30, 4.5, 1.6, 0.9, 0.35, 0.3], "chispas": [24, 1.4, 0.07, 1.6, 0.35, 1.0], "magia": [40, 3.3, 0.14, 0.5, 0.8, 0.9]}[v.tipo]
	p.amount = d[0]
	p.lifetime = d[1]
	p.preprocess = d[1]
	q.size = Vector2.ONE * d[2] * t
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	m.emission_sphere_radius = d[4] * t
	m.direction = Vector3.UP
	m.spread = 40.0 if v.tipo == "chispas" else 10.0
	m.initial_velocity_min = d[3] * t * 0.7
	m.initial_velocity_max = d[3] * t * 1.3
	m.gravity = Vector3(0, -0.6 * t, 0) if v.tipo == "chispas" else Vector3.ZERO
	var c := Color(v.color)
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.2, 1.0])
	g.colors = PackedColorArray([Color(1.0, 0.75, 0.3, 0.0), Color(1.0, 0.6, 0.2, d[5]) * Color(c, 1), Color(0.9, 0.2, 0.05, 0.0)]) if v.tipo == "fuego" else PackedColorArray([Color(c, 0.0), Color(c, d[5]), Color(c, 0.0)])
	var gt := GradientTexture1D.new()
	gt.gradient = g
	m.color_ramp = gt
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0.4 if v.tipo == "humo" else 1.0))
	curva.add_point(Vector2(1, 1.0 if v.tipo == "humo" else 0.2))
	var ct := CurveTexture.new()
	ct.curve = curva
	m.scale_curve = ct
	var r := GradientTexture2D.new()
	r.fill = GradientTexture2D.FILL_RADIAL
	r.fill_from = Vector2(0.5, 0.5)
	r.fill_to = Vector2(1.0, 0.5)
	r.gradient = Gradient.new()
	r.gradient.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0)])
	mat.albedo_texture = r
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.vertex_color_use_as_albedo = true
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	if v.tipo != "humo":
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		mat.albedo_color = Color(2, 2, 2)
	q.material = mat
	p.process_material = m
	p.draw_pass_1 = q
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(p)
	p.global_position = n.global_position + Vector3(0, v.altura, 0)
