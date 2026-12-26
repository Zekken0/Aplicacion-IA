@tool
extends Node3D
## Dibuja el terreno en la GPU a partir de un mapa de alturas y crea su colisión.
## Generado por TerraForja: puedes cambiar las texturas y escalas desde el inspector.

@export var datos: Resource: set = _set_datos
@export var texturas: Array[Texture2D] = []: set = _set_texturas
@export var escalas := PackedFloat32Array()
@export var pasto_por_metro := 2.0
@export var pasto_altura := 0.7
@export var pasto_base := Color(0.25, 0.37, 0.14)
@export var pasto_punta := Color(0.64, 0.75, 0.33)
@export var pasto_distancia := 90.0

const LADO := 64
const BALDOSA := 32.0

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

func _mata() -> ArrayMesh:
	var v := PackedVector3Array()
	var idx := PackedInt32Array()
	for b in 3:
		var a := b / 3.0 * TAU + 0.4
		var d := Vector3(cos(a), 0, sin(a))
		var q := Vector3(d.z, 0, -d.x)
		var k := v.size()
		for e in [[-1.0, 0.0, 0.0], [1.0, 0.0, 0.0], [-0.65, 0.55, 0.06], [0.65, 0.55, 0.06], [0.0, 1.0, 0.22]]:
			v.append(q * (0.12 + e[2]) + d * e[0] * 0.07 + Vector3.UP * e[1])
		idx.append_array([k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v
	arr[Mesh.ARRAY_INDEX] = idx
	var malla := ArrayMesh.new()
	malla.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return malla

func _pasto() -> void:
	var n: int = datos.resolucion
	var malla := _mata()
	var mat := ShaderMaterial.new()
	mat.shader = load((get_script() as Script).resource_path.get_base_dir() + "/pasto.gdshader")
	mat.set_shader_parameter("base", pasto_base)
	mat.set_shader_parameter("punta", pasto_punta)
	var total := int(ceil(datos.tamano / BALDOSA))
	var por_baldosa := int(BALDOSA * BALDOSA * pasto_por_metro)
	for tz in total:
		for tx in total:
			var rng := RandomNumberGenerator.new()
			rng.seed = tx * 73856093 + tz * 19349663 + 1
			var ox: float = tx * BALDOSA - datos.tamano / 2.0
			var oz: float = tz * BALDOSA - datos.tamano / 2.0
			var lista: Array[Transform3D] = []
			for i in por_baldosa:
				var x := ox + rng.randf() * BALDOSA
				var z := oz + rng.randf() * BALDOSA
				var r := rng.randf()
				var gx := clampi(roundi((x / datos.tamano + 0.5) * (n - 1)), 0, n - 1)
				var gz := clampi(roundi((z / datos.tamano + 0.5) * (n - 1)), 0, n - 1)
				if r * 255.0 >= datos.pasto[gz * n + gx]:
					continue
				var b := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * pasto_altura * rng.randf_range(0.65, 1.35))
				lista.append(Transform3D(b, Vector3(x - ox, altura_en(x, z), z - oz)))
			if lista.is_empty():
				continue
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = malla
			mm.instance_count = lista.size()
			for i in lista.size():
				mm.set_instance_transform(i, lista[i])
			var m := MultiMeshInstance3D.new()
			m.multimesh = mm
			m.material_override = mat
			m.position = Vector3(ox, 0, oz)
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			m.visibility_range_end = pasto_distancia
			m.visibility_range_end_margin = 10.0
			_agregar(m)
