@tool
extends Node3D
## Dibuja el terreno en la GPU a partir de un mapa de alturas y crea su colisión.
## Generado por TerraForja: puedes cambiar las texturas y escalas desde el inspector.

@export var datos: Resource: set = _set_datos
@export var texturas: Array[Texture2D] = []: set = _set_texturas
@export var escalas := PackedFloat32Array()
## Pasto del Generador de árboles que se reparte donde lo pintaste.
@export var escena_pasto: PackedScene
@export var pasto_por_metro := 0.35
@export var pasto_escala := 1.0
@export var pasto_distancia := 80.0

const LADO := 64
const BALDOSA := 16.0

var _alturas: PackedFloat32Array

func _set_datos(v: Resource) -> void:
	datos = v
	if is_node_ready(): construir()

func _set_texturas(v: Array[Texture2D]) -> void:
	texturas = v
	if is_node_ready(): construir()

func _ready() -> void:
	construir()

## Altura del terreno (en metros locales) en un punto.
func altura_en(x: float, z: float) -> float:
	var n: int = datos.resolucion
	var gx := clampf((x / datos.tamano + 0.5) * (n - 1), 0.0, n - 1.001)
	var gz := clampf((z / datos.tamano + 0.5) * (n - 1), 0.0, n - 1.001)
	var i := int(gx)
	var j := int(gz)
	var u := gx - i
	var v := gz - j
	var k := j * n + i
	return lerpf(lerpf(_alturas[k], _alturas[k + 1], u), lerpf(_alturas[k + n], _alturas[k + n + 1], u), v)

func construir() -> void:
	for c in get_children(true):
		if c.has_meta("tf"):
			c.free()
	if datos == null or datos.alturas.is_empty():
		return
	_alturas = datos.alturas.to_float32_array()
	_malla()
	_colision()
	if not datos.pasto.is_empty():
		_pasto()

func _agregar(n: Node) -> void:
	n.set_meta("tf", true)
	add_child(n, false, Node.INTERNAL_MODE_BACK)

func _malla() -> void:
	var n: int = datos.resolucion
	var mat := ShaderMaterial.new()
	mat.shader = load((get_script() as Script).resource_path.get_base_dir() + "/suelo.gdshader")
	mat.set_shader_parameter("alturas", ImageTexture.create_from_image(Image.create_from_data(n, n, false, Image.FORMAT_RF, datos.alturas)))
	mat.set_shader_parameter("pesos_a", ImageTexture.create_from_image(Image.create_from_data(n, n, false, Image.FORMAT_RGBA8, datos.pesos_a)))
	mat.set_shader_parameter("pesos_b", ImageTexture.create_from_image(Image.create_from_data(n, n, false, Image.FORMAT_RGBA8, datos.pesos_b)))
	mat.set_shader_parameter("resolucion", n)
	mat.set_shader_parameter("tamano", datos.tamano)
	for i in 8:
		mat.set_shader_parameter("capa%d" % i, texturas[i] if i < texturas.size() else null)
	mat.set_shader_parameter("escalas", escalas)
	var bloques := (n - 1) / LADO
	var lado: float = datos.tamano / bloques
	for z in bloques:
		for x in bloques:
			var centro := Vector3((x + 0.5) * lado - datos.tamano / 2.0, 0.0, (z + 0.5) * lado - datos.tamano / 2.0)
			var p := PlaneMesh.new()
			p.size = Vector2(lado, lado)
			p.subdivide_width = LADO - 1
			p.subdivide_depth = LADO - 1
			p.center_offset = centro
			var m := MeshInstance3D.new()
			m.mesh = p
			m.material_override = mat
			m.custom_aabb = AABB(Vector3(centro.x - lado / 2.0, datos.minimo - 1.0, centro.z - lado / 2.0), Vector3(lado, datos.maximo - datos.minimo + 2.0, lado))
			_agregar(m)

func _colision() -> void:
	var n: int = datos.resolucion
	var celda: float = datos.tamano / (n - 1)
	var h := _alturas.duplicate()
	if not is_equal_approx(celda, 1.0):
		for i in h.size():
			h[i] /= celda
	var forma := HeightMapShape3D.new()
	forma.map_width = n
	forma.map_depth = n
	forma.map_data = h
	var c := CollisionShape3D.new()
	c.shape = forma
	c.scale = Vector3.ONE * celda
	var cuerpo := StaticBody3D.new()
	cuerpo.name = "Suelo"
	cuerpo.add_child(c)
	_agregar(cuerpo)

# Mallas de cerca y de lejos del pasto, con sus materiales sin el fundido por distancia:
# aquí cada una vale para una baldosa entera.
func _mallas_pasto() -> Array:
	var res := []
	if escena_pasto == null:
		return res
	var raiz := escena_pasto.instantiate()
	for nombre in ["LOD1", "LOD2"]:
		var m := raiz.find_child(nombre, true, false) as MeshInstance3D
		if m == null:
			continue
		var malla := m.mesh.duplicate() as Mesh
		for i in malla.get_surface_count():
			var mat: Material = m.get_active_material(i)
			if mat is ShaderMaterial:
				mat = mat.duplicate()
				mat.set_shader_parameter("distancias", Vector4(-2.0, -1.0, 100000.0, 100001.0))
				mat.set_shader_parameter("rugosidad", 1.0) # sin brillos: de lejos parecían motas blancas
			malla.surface_set_material(i, mat)
		res.append(malla)
	raiz.free()
	return res

func _pasto() -> void:
	var n: int = datos.resolucion
	var mallas := _mallas_pasto()
	if mallas.is_empty():
		return
	var total := int(ceil(datos.tamano / BALDOSA))
	var cuantos := maxi(1, roundi(BALDOSA * BALDOSA * pasto_por_metro))
	var lado := int(ceil(sqrt(cuantos)))
	var celda := BALDOSA / lado
	var paso: float = datos.tamano / (n - 1)
	for tz in total:
		for tx in total:
			var rng := RandomNumberGenerator.new()
			rng.seed = tx * 73856093 + tz * 19349663 + 1
			var ox: float = tx * BALDOSA - datos.tamano / 2.0
			var oz: float = tz * BALDOSA - datos.tamano / 2.0
			var lista: Array[Transform3D] = []
			for i in cuantos:
				var x := ox + (i % lado + rng.randf_range(0.15, 0.85)) * celda
				var z := oz + (i / lado + rng.randf_range(0.15, 0.85)) * celda
				var gx := clampi(roundi((x / datos.tamano + 0.5) * (n - 1)), 0, n - 1)
				var gz := clampi(roundi((z / datos.tamano + 0.5) * (n - 1)), 0, n - 1)
				if rng.randf() * 255.0 >= datos.pasto[gz * n + gx]:
					continue
				# Se inclina con el terreno para no quedar en el aire.
				var normal := Vector3(altura_en(x - paso, z) - altura_en(x + paso, z), 2.0 * paso, altura_en(x, z - paso) - altura_en(x, z + paso)).normalized()
				var b := Basis(Quaternion(Vector3.UP, normal)) * Basis(Vector3.UP, rng.randf() * TAU)
				lista.append(Transform3D(b.scaled(Vector3.ONE * pasto_escala * rng.randf_range(0.8, 1.2)), Vector3(x - ox, altura_en(x, z), z - oz)))
			if lista.is_empty():
				continue
			for nivel in mallas.size():
				var mm := MultiMesh.new()
				mm.transform_format = MultiMesh.TRANSFORM_3D
				mm.mesh = mallas[nivel]
				mm.instance_count = lista.size()
				for i in lista.size():
					mm.set_instance_transform(i, lista[i])
				var m := MultiMeshInstance3D.new()
				m.multimesh = mm
				m.position = Vector3(ox, 0, oz)
				m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				var cerca := 26.0 if mallas.size() > 1 else pasto_distancia
				m.visibility_range_begin = cerca if nivel else 0.0
				m.visibility_range_end = pasto_distancia if nivel else cerca
				_agregar(m)
