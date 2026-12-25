extends RefCounted
## Utilidades para construir los niveles y guardarlos como escenas editables.

const ED := "res://modelos/edificios/"
const BOB := "res://modelos/bob/"

var raiz: Node3D
var azar := RandomNumberGenerator.new()
var propiedades := {} ## Se ponen en la raíz al guardar, junto con su guion
var _guion := ""
var _grupos := {}


func _init(nombre: String, guion: String, semilla: int) -> void:
	raiz = Node3D.new()
	raiz.name = nombre
	_guion = guion
	azar.seed = semilla


func grupo(n: String) -> Node3D:
	if not _grupos.has(n):
		var g := Node3D.new()
		g.name = n
		raiz.add_child(g)
		g.owner = raiz
		_grupos[n] = g
	return _grupos[n]


func pon(n: Node, donde: Variant, pos := Vector3.ZERO, giro := 0.0, nombre := "") -> Node:
	if nombre:
		n.name = nombre
	(donde if donde is Node else grupo(donde)).add_child(n, true)
	n.owner = raiz
	if n is Node3D:
		n.position = pos
		n.rotation.y = deg_to_rad(giro)
	return n


func escena(ruta: String, donde: Variant, pos: Vector3, giro := 0.0, escala := 1.0, nombre := "") -> Node3D:
	var n: Node3D = load(ruta).instantiate()
	pon(n, donde, pos, giro, nombre)
	if escala != 1.0:
		n.scale = Vector3.ONE * escala
	return n


func mueble(id: String, donde: Variant, pos: Vector3, giro := 0.0, escala := 1.0) -> Node3D:
	return escena(ED + "o_%s.glb" % id, donde, pos, giro, escala, id.capitalize().replace(" ", ""))


func edificio(id: String, pos: Vector3, giro := 0.0) -> Node3D:
	return escena(ED + id + "_juego.tscn", "Edificios", pos, giro, 1.0, id.capitalize().replace(" ", ""))


func caja_solida(donde: Variant, centro: Vector3, tam: Vector3, nombre := "Muro") -> StaticBody3D:
	var b := StaticBody3D.new()
	pon(b, donde, centro, 0.0, nombre)
	var c := CollisionShape3D.new()
	c.shape = BoxShape3D.new()
	c.shape.size = tam
	pon(c, b)
	return b


func malla(donde: Variant, m: Mesh, mat: Material, pos := Vector3.ZERO, giro := 0.0, nombre := "Malla") -> MeshInstance3D:
	var i := MeshInstance3D.new()
	i.mesh = m
	i.material_override = mat
	pon(i, donde, pos, giro, nombre)
	return i


func punto(donde: Variant, pos: Vector3, giro := 0.0, nombre := "Punto") -> Marker3D:
	var m := Marker3D.new()
	return pon(m, donde, pos, giro, nombre)


func interactuable(donde: Variant, pos: Vector3, tam: Vector3, datos: Dictionary, nombre: String) -> Area3D:
	var a := Area3D.new()
	a.set_script(load("res://guiones/interactuable.gd"))
	pon(a, donde, pos, datos.get("giro", 0.0), nombre)
	for k: String in datos:
		if k != "giro":
			a.set(k, datos[k])
	a.collision_layer = 8
	a.collision_mask = 0
	var c := CollisionShape3D.new()
	c.shape = BoxShape3D.new()
	c.shape.size = tam
	pon(c, a)
	return a


## Objeto de Lumbre que se recoge. «escala» lo agranda un poco para que se vea.
func recogible(id: String, pos: Vector3, giro: float, texto: String, extra := {}, escala := 1.0) -> Area3D:
	var d := {"tipo": 0, "id": id, "texto": texto, "giro": giro}
	d.merge(extra)
	var a := interactuable("Objetos", pos, Vector3(0.45, 0.35, 0.45), d, id.capitalize().replace(" ", ""))
	var m: Node3D = load("res://lumbre/modelos/%s.glb" % id).instantiate()
	pon(m, a, Vector3.ZERO, 0.0, "Modelo")
	m.rotation_degrees = Vector3(90, 0, 0) if id != "calmante" else Vector3.ZERO
	m.scale = Vector3.ONE * escala
	return a


func nota(id: String, pos: Vector3, giro: float, texto := "Leer", en_pared := false, extra := {}) -> Area3D:
	var d := {"tipo": 1, "id": id, "texto": texto, "giro": giro, "se_recoge": false}
	d.merge(extra)
	var a := interactuable("Notas", pos, Vector3(0.4, 0.4, 0.4), d, "Nota_" + id)
	var q := QuadMesh.new()
	q.size = Vector2(0.21, 0.29)
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = load("res://texturas/hoja.png")
	mat.roughness = 0.9
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.emission_enabled = true
	mat.emission = Color(0.55, 0.5, 0.4)
	mat.emission_energy_multiplier = 0.02
	q.material = mat
	var m := MeshInstance3D.new()
	m.mesh = q
	pon(m, a, Vector3(0, 0.012, 0), 0.0, "Hoja")
	m.rotation_degrees = Vector3.ZERO if en_pared else Vector3(-90, 0, 7)
	return a


func zona(suceso: String, pos: Vector3, tam: Vector3, una_vez := true) -> Area3D:
	var z := Area3D.new()
	z.set_script(load("res://guiones/zona.gd"))
	pon(z, "Sucesos", pos, 0.0, "Zona_" + suceso)
	z.suceso = suceso
	z.una_vez = una_vez
	var c := CollisionShape3D.new()
	c.shape = BoxShape3D.new()
	c.shape.size = tam
	pon(c, z)
	return z


func luz(donde: Variant, pos: Vector3, color: Color, fuerza: float, alcance: float, sombra := false, nombre := "Luz") -> OmniLight3D:
	var l := OmniLight3D.new()
	l.light_color = color
	l.light_energy = fuerza
	l.omni_range = alcance
	l.shadow_enabled = sombra
	l.light_size = 0.05
	l.distance_fade_enabled = true
	l.distance_fade_begin = 35.0
	l.distance_fade_length = 10.0
	pon(l, donde, pos, 0.0, nombre)
	return l


## Vela encendida, con la luz que tiembla.
func vela(donde: Variant, pos: Vector3, giro := 0.0, fuerza := 0.9) -> void:
	mueble("velas", donde, pos, giro)
	var l := luz(donde, pos + Vector3(0, 0.32, 0), Color(1.0, 0.58, 0.26), fuerza, 5.0, false, "Llama")
	l.set_script(load("res://guiones/llama.gd"))


func sonido(donde: Variant, pos: Vector3, archivo: String, db: float, alcance: float, bus := &"Ambiente") -> AudioStreamPlayer3D:
	var s := AudioStreamPlayer3D.new()
	s.stream = load("res://sonidos/%s.ogg" % archivo)
	s.volume_db = db
	s.max_distance = alcance
	s.unit_size = alcance * 0.18
	s.autoplay = true
	s.bus = bus
	pon(s, donde, pos, 0.0, "Sonido_" + archivo)
	return s


func ambiente(archivo: String, db: float) -> void:
	var s := AudioStreamPlayer.new()
	s.stream = load("res://sonidos/%s.ogg" % archivo)
	s.volume_db = db
	s.autoplay = true
	s.bus = &"Ambiente"
	pon(s, "Sonido", Vector3.ZERO, 0.0, "Ambiente_" + archivo)


func entorno(o: Dictionary) -> Environment:
	var e := Environment.new()
	if o.has("cielo"):
		e.background_mode = Environment.BG_SKY
		e.sky = Sky.new()
		e.sky.radiance_size = Sky.RADIANCE_SIZE_64
		var p := PanoramaSkyMaterial.new()
		p.panorama = load("res://texturas/%s.hdr" % o.cielo)
		p.energy_multiplier = o.get("cielo_fuerza", 1.0)
		e.sky.sky_material = p
	else:
		e.background_mode = Environment.BG_COLOR
		e.background_color = Color.BLACK
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = o.get("ambiente", Color(0.3, 0.38, 0.45))
	e.ambient_light_energy = o.get("ambiente_fuerza", 0.12)
	e.reflected_light_source = Environment.REFLECTION_SOURCE_SKY if o.has("cielo") else Environment.REFLECTION_SOURCE_DISABLED
	e.tonemap_mode = Environment.TONE_MAPPER_ACES
	e.tonemap_exposure = o.get("exposicion", 1.0)
	e.tonemap_white = 6.0
	e.ssao_enabled = true
	e.ssao_radius = 1.2
	e.ssao_intensity = 2.4
	e.ssao_light_affect = 0.25
	e.glow_enabled = true
	e.glow_intensity = 0.5
	e.glow_bloom = 0.04
	e.fog_enabled = true
	e.fog_light_color = o.get("niebla_color", Color(0.10, 0.125, 0.14))
	e.fog_light_energy = o.get("niebla_luz", 0.35)
	e.fog_density = o.get("niebla", 0.03)
	e.set_meta("niebla", e.fog_density)
	e.fog_sky_affect = o.get("niebla_cielo", 0.7)
	e.volumetric_fog_enabled = true
	e.volumetric_fog_density = o.get("volumen", 0.02)
	e.volumetric_fog_albedo = Color(0.75, 0.80, 0.82)
	e.volumetric_fog_length = 42.0
	e.volumetric_fog_ambient_inject = 0.0
	e.volumetric_fog_anisotropy = 0.45
	e.adjustment_enabled = true
	e.adjustment_contrast = 1.06
	var w := WorldEnvironment.new()
	w.environment = e
	pon(w, raiz, Vector3.ZERO, 0.0, "Entorno")
	return e


func luna(color: Color, fuerza: float, angulos: Vector3) -> DirectionalLight3D:
	var l := DirectionalLight3D.new()
	l.light_color = color
	l.light_energy = fuerza
	l.shadow_enabled = true
	l.shadow_blur = 1.6
	l.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	l.directional_shadow_max_distance = 55.0
	l.light_volumetric_fog_energy = 0.6
	pon(l, raiz, Vector3.ZERO, 0.0, "Luna")
	l.rotation_degrees = angulos
	return l


func jugador(pos: Vector3, giro: float, superficie: String) -> void:
	var j: Node3D = escena("res://guiones/jugador.tscn", raiz, pos, giro, 1.0, "Jugador")
	j.superficie = superficie


## Terreno con su colisión. alto(x, z) da la altura y tinte(x, z) el color de mezcla.
func terreno(ancho: float, largo: float, paso: float, alto: Callable, tinte: Callable, archivo: String) -> void:
	var nx := int(ancho / paso)
	var nz := int(largo / paso)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in nz + 1:
		for i in nx + 1:
			var x := i * paso - ancho / 2
			var z := j * paso - largo / 2
			st.set_color(tinte.call(x, z))
			st.set_normal(Vector3(alto.call(x - 0.4, z) - alto.call(x + 0.4, z), 0.8, alto.call(x, z - 0.4) - alto.call(x, z + 0.4)).normalized())
			st.add_vertex(Vector3(x, alto.call(x, z), z))
	for j in nz:
		for i in nx:
			var a := j * (nx + 1) + i
			for k: int in [a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1]:
				st.add_index(k)
	var m := st.commit()
	ResourceSaver.save(m, archivo, ResourceSaver.FLAG_COMPRESS)
	m = load(archivo)
	var i := malla("Terreno", m, load("res://sombreadores/terreno.tres"), Vector3.ZERO, 0.0, "Suelo")
	i.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var b := StaticBody3D.new()
	pon(b, "Terreno", Vector3.ZERO, 0.0, "SueloSolido")
	var c := CollisionShape3D.new()
	var f := m.create_trimesh_shape()
	var fr := archivo.replace(".res", "_choque.res")
	ResourceSaver.save(f, fr, ResourceSaver.FLAG_COMPRESS)
	c.shape = load(fr)
	pon(c, b)


## Matas repartidas en trozos de «trozo» metros, para que lo lejano no se dibuje.
func matas(planta: String, sitios: Array, trozo: float, hasta: float, escala: Vector2) -> void:
	var m: Mesh = load("res://modelos/arboles/%s_mata.res" % planta)
	var trozos := {}
	for p: Vector3 in sitios:
		var k := Vector2i(floori(p.x / trozo), floori(p.z / trozo))
		if not trozos.has(k):
			trozos[k] = []
		trozos[k].append(p)
	for k: Vector2i in trozos:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = m
		mm.instance_count = trozos[k].size()
		var centro := Vector3((k.x + 0.5) * trozo, 0, (k.y + 0.5) * trozo)
		for i in mm.instance_count:
			var s := azar.randf_range(escala.x, escala.y)
			mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, azar.randf() * TAU).scaled(Vector3(s, s * azar.randf_range(0.8, 1.15), s)), trozos[k][i] - centro))
		var n := MultiMeshInstance3D.new()
		n.multimesh = mm
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		n.visibility_range_end = hasta
		n.visibility_range_end_margin = 4.0
		n.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
		pon(n, "Vegetacion", centro, 0.0, planta.capitalize())


func niebla(pos: Vector3, tam: Vector3, densidad: float) -> void:
	var f := FogVolume.new()
	f.size = tam
	f.shape = RenderingServer.FOG_VOLUME_SHAPE_BOX
	var m := ShaderMaterial.new()
	m.shader = load("res://sombreadores/haz_niebla.gdshader")
	m.set_shader_parameter("densidad", densidad)
	m.set_shader_parameter("nubes", load("res://texturas/nubes3d.tres"))
	f.material = m
	pon(f, "Niebla", pos)


func enlutada(puntos: Array) -> void:
	var r := grupo("Ronda")
	for p: Vector3 in puntos:
		punto(r, p, 0.0, "Ronda1")
	var e: Node3D = escena("res://guiones/enlutada.tscn", raiz, Vector3(0, -30, 0), 0.0, 1.0, "Enlutada")
	e.ruta = r


## Calcula por dónde puede andar la criatura y lo guarda.
func navegar(zona_util: AABB, archivo: String) -> void:
	var n := NavigationMesh.new()
	n.geometry_parsed_geometry_type = NavigationMesh.PARSED_GEOMETRY_STATIC_COLLIDERS
	n.geometry_collision_mask = 1
	n.cell_size = 0.15
	n.cell_height = 0.1
	n.agent_radius = 0.3
	n.agent_height = 1.9
	n.agent_max_climb = 0.4
	n.agent_max_slope = 42.0
	n.region_min_size = 40.0
	n.edge_max_error = 1.1
	n.filter_baking_aabb = zona_util
	n.border_size = 0.0
	# las puertas no cuentan como pared: la criatura las abre
	for p in raiz.get_tree().get_nodes_in_group("puerta"):
		p.get_node("Hoja").collision_layer = 0
	for a in raiz.get_tree().get_nodes_in_group("fhs_abribles"):
		for k: int in a.huecos():
			var q: Dictionary = a._huecos[k]
			for z: Dictionary in q.piezas:
				if z.p.puerta and z.forma:
					z.forma.get_parent().collision_layer = 0
	var d := NavigationMeshSourceGeometryData3D.new()
	NavigationServer3D.parse_source_geometry_data(n, d, raiz)
	NavigationServer3D.bake_from_source_geometry_data(n, d)
	print("  navegación: %d polígonos" % n.get_polygon_count())
	ResourceSaver.save(n, archivo, ResourceSaver.FLAG_COMPRESS)
	var r := NavigationRegion3D.new()
	r.navigation_mesh = load(archivo)
	pon(r, raiz, Vector3.ZERO, 0.0, "Navegacion")


func guardar(ruta: String) -> void:
	raiz.set_script(load(_guion))
	for k: String in propiedades:
		raiz.set(k, propiedades[k])
	var p := PackedScene.new()
	var e := p.pack(raiz)
	assert(e == OK)
	e = ResourceSaver.save(p, ruta)
	print("%s: %s, %d nodos" % [ruta, error_string(e), raiz.find_children("*", "", true, false).size()])
