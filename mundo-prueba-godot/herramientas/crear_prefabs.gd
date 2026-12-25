extends SceneTree
## Crea los materiales de las plantas y las escenas listas para arrastrar de construcciones/*.tscn.
## Los árboles no pasan por aquí: GeneradorArboles 0.14 ya los exporta como escenas de Godot.
##   godot --headless --path . --script herramientas/crear_prefabs.gd

const PRADOS := ["cesped", "pradera", "hierba_alta", "hierba_seca", "hierba_magica", "cesped_otono"]
const ARBUSTOS := ["arbusto", "arbusto_nube", "hortensia", "azalea", "forsitia", "adelfa"]
const FLORES := ["lupinos", "margaritas", "tulipanes", "girasoles", "rosas", "campanillas", "lavanda"]


func _init() -> void:
	var sh: Shader = load("res://naturaleza/viento.gdshader")
	for a: String in PRADOS + ARBUSTOS + FLORES:
		_material(sh, a, {vaiven = 0.10, aleteo = 0.006, altura = 0.5, translucidez = 0.3, corte = 0.0, normal_suelo = 0.75, variacion = 1.0} if a in PRADOS else \
			{vaiven = 0.05, aleteo = 0.006, altura = 0.7, translucidez = 0.3, corte = 0.0, normal_suelo = 0.25})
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
