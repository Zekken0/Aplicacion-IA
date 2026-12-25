extends SceneTree
## Paso 1: prepara las piezas de Bob (materiales y colisión), las matas y la niebla.
##   godot --path . -s herramientas/piezas.gd

const MATS := {"ladrillo": "ladrillo", "ladrillo2": "ladrillo", "ladrillo3": "ladrillo", "yeso": "yeso", "piedra": "piedra", "teja": "teja", "hierro": "hierro", "madera": "madera", "cuero": "cuero", "sabana": "sabana", "chapa": "chapa"}


func _init() -> void:
	var ig: Node = load("res://modelos/bob/iglesia.glb").instantiate()
	pieza("iglesia", ig, [], Vector3.ZERO, "malla")
	var co: Node = load("res://modelos/bob/coche.glb").instantiate()
	pieza("coche", co, [], Vector3.ZERO, "caja")
	var ob: Node = load("res://modelos/bob/objetos.glb").instantiate()
	pieza("silla_ruedas", ob, ["silla_metal", "silla_cuero"], Vector3.ZERO, "caja")
	pieza("camilla", ob, ["camilla_metal", "camilla_colchon"], Vector3(3, 0, 0), "caja")
	pieza("lapida_a", ob, ["lapida_a"], Vector3(6, 0, 0), "malla")
	pieza("lapida_b", ob, ["lapida_b"], Vector3(8, 0, 0), "malla")
	pieza("cruz_madera", ob, ["cruz_madera"], Vector3(10, 0, 0), "")
	pieza("verja", ob, ["verja"], Vector3(13.4, 0, 0), "caja")
	for p: Array in [["hierba", "LOD1"], ["matorral", "LOD1"], ["maleza", "LOD1"], ["helecho", "LOD0"]]:
		mata(p[0], p[1])
	var t := NoiseTexture3D.new()
	t.width = 48
	t.height = 48
	t.depth = 48
	t.seamless = true
	t.noise = FastNoiseLite.new()
	t.noise.frequency = 0.05
	ResourceSaver.save(t, "res://texturas/nubes3d.tres")
	quit()


func material(nombre: String) -> Material:
	if MATS.has(nombre):
		return load("res://sombreadores/%s.tres" % MATS[nombre])
	var m := StandardMaterial3D.new()
	m.resource_name = nombre
	match nombre:
		"cristal":
			m.albedo_color = Color(0.02, 0.025, 0.025)
			m.roughness = 0.14
			m.metallic = 0.3
		"goma":
			m.albedo_color = Color(0.022, 0.022, 0.022)
			m.roughness = 0.9
		"faro":
			m.albedo_color = Color(0.7, 0.65, 0.5)
			m.emission_enabled = true
			m.emission = Color(1.0, 0.85, 0.55)
			m.emission_energy_multiplier = 1.6
	return m


func pieza(nombre: String, origen: Node, partes: Array, centro: Vector3, choque: String) -> void:
	var r := Node3D.new()
	r.name = nombre.capitalize().replace(" ", "")
	var caja := AABB()
	for m: MeshInstance3D in origen.find_children("*", "MeshInstance3D", true, false):
		if partes and not String(m.name) in partes:
			continue
		var me := MeshInstance3D.new()
		me.name = m.name
		var malla := m.mesh.duplicate() as ArrayMesh
		malla.resource_name = m.name
		for i in malla.get_surface_count():
			malla.surface_set_material(i, material(m.mesh.surface_get_material(i).resource_name))
		var arch := "res://modelos/bob/%s_%s.res" % [nombre, m.name]
		ResourceSaver.save(malla, arch, ResourceSaver.FLAG_COMPRESS)
		me.mesh = load(arch)
		me.transform = m.transform
		me.position -= centro
		r.add_child(me)
		me.owner = r
		var a := me.transform * me.mesh.get_aabb()
		caja = a if caja.size == Vector3.ZERO else caja.merge(a)
	if choque:
		var b := StaticBody3D.new()
		b.name = "Solido"
		r.add_child(b)
		b.owner = r
		if choque == "caja":
			var c := CollisionShape3D.new()
			c.shape = BoxShape3D.new()
			c.shape.size = caja.size
			c.position = caja.get_center()
			b.add_child(c)
			c.owner = r
		else:
			for me: MeshInstance3D in r.find_children("*", "MeshInstance3D", false, false):
				if me.name in ["cruz", "campana"]:
					continue
				var c := CollisionShape3D.new()
				c.name = "Choque_" + me.name
				c.shape = me.mesh.create_trimesh_shape()
				c.transform = me.transform
				b.add_child(c)
				c.owner = r
	var p := PackedScene.new()
	p.pack(r)
	ResourceSaver.save(p, "res://modelos/bob/%s.scn" % nombre, ResourceSaver.FLAG_COMPRESS)
	print(nombre, " ", caja.size)


func mata(planta: String, nivel: String) -> void:
	var e: Node = load("res://modelos/arboles/%s/%s_juego.tscn" % [planta, planta]).instantiate()
	var m: MeshInstance3D = e.find_child(nivel, true, false)
	var malla := m.mesh.duplicate() as ArrayMesh
	var mat := (m.get_surface_override_material(0) if m.get_surface_override_material(0) else m.mesh.surface_get_material(0)).duplicate() as ShaderMaterial
	var nuevo := ShaderMaterial.new()
	nuevo.shader = load("res://sombreadores/mata.gdshader")
	nuevo.set_shader_parameter("dibujo", mat.get_shader_parameter("dibujo"))
	malla.surface_set_material(0, nuevo)
	ResourceSaver.save(malla, "res://modelos/arboles/%s_mata.res" % planta, ResourceSaver.FLAG_COMPRESS)
	print(planta, " ", malla.surface_get_array_index_len(0) / 3, " triángulos")
