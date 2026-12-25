extends SceneTree
## Crea las escenas listas para arrastrar: naturaleza/arboles/*.tscn y construcciones/*.tscn
##   godot --headless --path . --script herramientas/crear_prefabs.gd

const ARBOLES := ["arce", "verde", "abedul", "roble", "roble_b", "pino", "pino_b", "cerezo", "cerezo_b", "sauce"]
const PLANTAS := ["cesped", "pradera", "hierba_alta", "lupinos", "margaritas", "tulipanes", "girasoles", "rosas", "campanillas", "lavanda", "arbusto", "arbusto_nube", "hortensia"]
const TRAMOS := [[0.0, 16.0], [16.0, 48.0], [48.0, 120.0], [120.0, 0.0]]


func _init() -> void:
	var sh: Shader = load("res://naturaleza/viento.gdshader")
	for a: String in ARBOLES + PLANTAS:
		var arbol := a in ARBOLES
		_material(sh, a, {vaiven = 0.35, aleteo = 0.022, altura = 7.0, translucidez = 0.5} if arbol else \
			{vaiven = 0.10, aleteo = 0.006, altura = 0.5, translucidez = 0.3, corte = 0.0, normal_suelo = 0.75, variacion = 1.0} if a in ["cesped", "pradera", "hierba_alta"] else \
			{vaiven = 0.05, aleteo = 0.006, altura = 0.7, translucidez = 0.3, corte = 0.0, normal_suelo = 0.25})
	for a: String in ARBOLES:
		_material(sh, a + "_impostor", {vaiven = 0.2, aleteo = 0.0, altura = 7.0, translucidez = 0.3, normal_suelo = 0.5})
		_arbol(a)
	for f in DirAccess.get_files_at("res://construcciones"):
		if f.ends_with("_LOD0.glb"):
			_construccion(f.trim_suffix("_LOD0.glb"))
	quit()


func _material(sh: Shader, n: String, p: Dictionary) -> void:
	var m := ShaderMaterial.new()
	m.shader = sh
	m.set_shader_parameter("textura", load("res://naturaleza/texturas/%s.png" % n))
	for k in p:
		m.set_shader_parameter(k, p[k])
	ResourceSaver.save(m, "res://naturaleza/%s.tres" % n)


func _guardar(raiz: Node, ruta: String) -> void:
	for n in raiz.find_children("*", "", true, false):
		if n.owner == null and (n.get_parent() == raiz or n.get_parent().owner == raiz):
			n.owner = raiz
	var e := PackedScene.new()
	e.pack(raiz)
	ResourceSaver.save(e, ruta)
	raiz.free()


func _arbol(n: String) -> void:
	var raiz := Node3D.new()
	raiz.name = n.to_pascal_case()
	for i in 4:
		var mi := MeshInstance3D.new()
		mi.name = ["LOD0", "LOD1", "LOD2", "Impostor"][i]
		mi.mesh = load("res://naturaleza/mallas/%s%s.res" % [n, ["", "_lod1", "_lod2", "_impostor"][i]])
		mi.material_override = load("res://naturaleza/%s%s.tres" % [n, "_impostor" if i == 3 else ""])
		mi.visibility_range_begin = TRAMOS[i][0]
		mi.visibility_range_end = TRAMOS[i][1]
		if i == 3:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		raiz.add_child(mi)
	var cuerpo := StaticBody3D.new()
	cuerpo.name = "Tronco"
	var forma := CollisionShape3D.new()
	forma.name = "Forma"
	forma.shape = CylinderShape3D.new()
	forma.shape.radius = 0.3
	forma.shape.height = 4.0
	forma.position.y = 1.5
	cuerpo.add_child(forma)
	raiz.add_child(cuerpo)
	_guardar(raiz, "res://naturaleza/arboles/%s.tscn" % n)


func _construccion(n: String) -> void:
	var raiz: Node3D = load("res://construcciones/niveles.gd").new()
	raiz.name = n.to_pascal_case()
	var lado := 1.0
	for i in 3:
		var h: Node3D = load("res://construcciones/%s_LOD%d.glb" % [n, i]).instantiate()
		h.name = "LOD%d" % i
		h.visible = i == 0
		raiz.add_child(h)
		h.owner = raiz
		if i == 0:
			for m: MeshInstance3D in h.find_children("*", "MeshInstance3D", true, false):
				lado = maxf(lado, m.mesh.get_aabb().size.length())
	raiz.cerca = 32.0 if lado > 10.0 else 8.0 + lado * 3.0
	raiz.media = 90.0 if lado > 10.0 else 25.0 + lado * 8.0
	raiz.maxima = 0.0 if lado > 8.0 else 130.0
	if n == "castillo":
		raiz.cerca = 75.0
		raiz.media = 190.0
	var e := PackedScene.new()
	e.pack(raiz)
	ResourceSaver.save(e, "res://construcciones/%s.tscn" % n)
	raiz.free()
