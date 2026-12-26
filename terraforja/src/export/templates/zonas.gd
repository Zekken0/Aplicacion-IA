extends Node
## Zonas de ambiente: al acercarse la cámara a una caja, el mundo se mezcla con su configuración.
## Generado por TerraForja. Señal para tu juego:  $Zonas.cambio_de_zona.connect(...)

signal cambio_de_zona(nombre: String)

@export var zonas: Array[Dictionary] = []
## Valores generales de los que parte la mezcla.
@export var fuera := {}
## Rapidez con la que se adapta la vista al entrar o salir.
@export var adaptacion := 3.0

var _mundo: WorldEnvironment
var _sol: DirectionalLight3D
var _efectos: Node
var _base := {}
var _puesto := {}
var _pesos: Array[float] = []
var _actual := ""


func _ready() -> void:
	process_priority = 110
	_mundo = get_node_or_null("../Ambiente/WorldEnvironment")
	_sol = get_node_or_null("../Ambiente/Sol")
	_efectos = get_node_or_null("../Efectos")
	if _mundo == null:
		set_process(false)
		return
	_mundo.environment = _mundo.environment.duplicate()
	_mundo.environment.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE # el de fábrica oscurece los interiores
	for z in zonas:
		_pesos.append(0.0)
		_montar(z)


# Lo que pertenece al sitio y no a la cámara: luz interior, bruma, partículas y techo contra la lluvia.
func _montar(z: Dictionary) -> void:
	var caja := Node3D.new()
	caja.name = z.nombre.validate_node_name()
	caja.transform = z.sitio
	add_child(caja)
	z.nodo = caja
	var e: Dictionary = z.efectos
	if e.has("ambient"):
		var s := ReflectionProbe.new()
		s.size = z.tamano
		s.interior = true
		s.box_projection = true
		s.ambient_mode = ReflectionProbe.AMBIENT_COLOR
		s.ambient_color = Color(e.ambient.color)
		s.ambient_color_energy = e.ambient.fuerza * 1.3 if e.ambient.on else 0.0
		s.blend_distance = minf(z.transicion * 0.4, 4.0)
		caja.add_child(s)
	if e.has("volfog"):
		var b := FogVolume.new()
		var m := FogMaterial.new()
		b.size = z.tamano
		m.density = e.volfog.densidad * 0.06 if e.volfog.on else -float(fuera.bruma) * 0.06
		m.albedo = Color(e.volfog.color)
		m.edge_fade = 0.15
		b.material = m
		caja.add_child(b)
	if not z.clima:
		var techo := GPUParticlesCollisionBox3D.new()
		# Sobresale por arriba: las gotas rápidas entran un poco antes de desaparecer.
		techo.size = z.tamano + Vector3(0, 2.5, 0)
		techo.position.y = 1.25
		caja.add_child(techo)
	if e.has("particles") and e.particles.on and _efectos:
		var p: GPUParticles3D = _efectos.crear("particles", e.particles)
		p.reparent(caja, false)
		p.position = Vector3.ZERO
		p.process_material.emission_box_extents = z.tamano * 0.5
		p.emitting = true


func _process(delta: float) -> void:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return
	var env := _mundo.environment
	var v := {
		"fog_density": _leer(env, "fog_density"), "fog_light_color": _leer(env, "fog_light_color"), "fog_aerial_perspective": _leer(env, "fog_aerial_perspective"),
		"tonemap_exposure": _leer(env, "tonemap_exposure"), "glow_intensity": _leer(env, "glow_intensity") if fuera.bloom else 0.0, "glow_hdr_threshold": _leer(env, "glow_hdr_threshold"),
		"adjustment_brightness": _leer(env, "adjustment_brightness"), "adjustment_saturation": _leer(env, "adjustment_saturation"),
	}
	var sol: float = _leer(_sol, "light_energy") if _sol else 1.0
	var pantalla: Dictionary = fuera.pantalla.duplicate()
	var dentro := ""
	for i in zonas.size():
		var z := zonas[i]
		var l: Vector3 = z.nodo.to_local(cam.global_position).abs() - z.tamano * 0.5
		var lejos := Vector3(maxf(l.x, 0), maxf(l.y, 0), maxf(l.z, 0)).length()
		var meta := smoothstep(0.0, 1.0, 1.0 - clampf(lejos / maxf(z.transicion, 0.01), 0.0, 1.0))
		_pesos[i] = lerpf(_pesos[i], meta, 1.0 - exp(-delta * adaptacion))
		var k := _pesos[i]
		if lejos <= 0.0:
			dentro = z.nombre
		if k < 0.001:
			continue
		var e: Dictionary = z.efectos
		if e.has("directional"):
			sol = lerpf(sol, sol * (e.directional.fuerza if e.directional.on else 0.0), k)
		if e.has("fog"):
			v.fog_density = lerpf(v.fog_density, e.fog.cantidad * 0.00024 if e.fog.on else 0.0, k)
			if e.fog.on:
				v.fog_light_color = v.fog_light_color.lerp(Color(e.fog.color), k)
		if e.has("aerial"):
			v.fog_aerial_perspective = lerpf(v.fog_aerial_perspective, e.aerial.fuerza if e.aerial.on else 0.0, k)
		if e.has("exposure"):
			v.tonemap_exposure *= pow(2.0, ((e.exposure.valor if e.exposure.on else 0.0) - fuera.exposicion) * k)
		if e.has("bloom"):
			v.glow_intensity = lerpf(v.glow_intensity, e.bloom.intensidad if e.bloom.on else 0.0, k)
			v.glow_hdr_threshold = lerpf(v.glow_hdr_threshold, e.bloom.umbral, k)
		if e.has("grading"):
			var g: Dictionary = e.grading if e.grading.on else {"brillo": 1.0, "contraste": 1.0, "saturacion": 1.0, "temperatura": 0.0, "matiz": 0.0}
			v.adjustment_brightness = lerpf(v.adjustment_brightness, g.brillo, k)
			pantalla.contraste = lerpf(pantalla.contraste, g.contraste, k)
			v.adjustment_saturation = lerpf(v.adjustment_saturation, g.saturacion, k)
			pantalla.temperatura = lerpf(pantalla.temperatura, g.temperatura, k)
			pantalla.matiz = lerpf(pantalla.matiz, g.matiz, k)
		if e.has("vignette"):
			pantalla.vineta = lerpf(pantalla.vineta, e.vignette.fuerza if e.vignette.on else 0.0, k)
			pantalla.tamano = lerpf(pantalla.tamano, e.vignette.tamano, k)
			pantalla.suavidad = lerpf(pantalla.suavidad, e.vignette.suavidad, k)
			pantalla.color = Color(pantalla.color).lerp(Color(e.vignette.color), k)
	env.fog_enabled = true
	env.adjustment_enabled = true
	env.glow_enabled = v.glow_intensity > 0.001
	for p: String in v:
		_escribir(env, p, v[p])
	if _sol:
		_escribir(_sol, "light_energy", sol)
	if _efectos:
		_efectos.pantalla(pantalla)
	if dentro != _actual:
		_actual = dentro
		cambio_de_zona.emit(dentro)


# Si otro guion (el ciclo del día, por ejemplo) cambió el valor, ese pasa a ser el de partida.
func _leer(o: Object, p: String) -> Variant:
	var ahora: Variant = o.get(p)
	if not _puesto.has(p) or not is_same(ahora, _puesto[p]):
		_base[p] = ahora
	return _base[p]


func _escribir(o: Object, p: String, valor: Variant) -> void:
	o.set(p, valor)
	_puesto[p] = o.get(p)
