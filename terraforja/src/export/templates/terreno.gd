@tool
extends Node3D
## Dibuja el terreno en la GPU a partir de un mapa de alturas y crea su colisión.
## Generado por TerraForja: puedes cambiar las texturas y escalas desde el inspector.

@export var datos: Resource: set = _set_datos
@export var texturas: Array[Texture2D] = []: set = _set_texturas
@export var escalas := PackedFloat32Array()
## Pasto del Generador de árboles que se reparte donde lo pintaste.
@export var escena_pasto: PackedScene
## Separación entre cuadros de pasto y lado de cada uno, en metros.
@export var pasto_lado := 1.0
@export var pasto_medida := 1.0
@export var pasto_escala := 1.0
@export var pasto_distancia := 80.0

const LADO := 64
const BALDOSA := 16.0

## Rugosidad, metal, relieve, agua y nieve del suelo.
@export var superficie := {}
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
	for k: String in superficie:
		mat.set_shader_parameter(k, superficie[k])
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

const DIV := 4 # trozos por lado con los que se recorta el borde

# Los cuadros de pasto se encajan sin huecos; en los bordes solo se ponen los trozos pintados.
func _pasto() -> void:
	var mallas := _mallas_pasto()
	if mallas.is_empty():
		return
	var trozos := []
	for malla in mallas:
		trozos.append(_trocear(malla))
	var lado := maxf(pasto_lado, 0.25)
	var medida := pasto_medida * pasto_escala
	var suelto := lado * 0.35 if lado > medida * 1.3 else 0.0
	var por_baldosa := maxi(1, int(BALDOSA / lado))
	var ancho := por_baldosa * lado
	var total := int(ceil(datos.tamano / ancho))
	var paso: float = datos.tamano / (datos.resolucion - 1)
	var rng := RandomNumberGenerator.new()
	for tz in total:
		for tx in total:
			rng.seed = tx * 73856093 + tz * 19349663 + 1
			var ox: float = tx * ancho - datos.tamano / 2.0
			var oz: float = tz * ancho - datos.tamano / 2.0
			var listas := [] # la 0 es el cuadro entero; las demás, cada trozo
			for k in DIV * DIV + 1:
				listas.append([] as Array[Transform3D])
			for i in por_baldosa * por_baldosa:
				var x := ox + (i % por_baldosa + 0.5) * lado + rng.randf_range(-suelto, suelto)
				var z := oz + (i / por_baldosa + 0.5) * lado + rng.randf_range(-suelto, suelto)
				var giro := Basis(Vector3.UP, rng.randi_range(0, 3) * PI / 2.0)
				var hay := []
				for k in DIV * DIV:
					var c := giro * Vector3((k % DIV + 0.5) / DIV - 0.5, 0, (k / DIV + 0.5) / DIV - 0.5) * medida
					if _pintado(x + c.x, z + c.z, rng):
						hay.append(k)
				if hay.is_empty():
					continue
				# Se inclina con el terreno para no quedar en el aire.
				var normal := Vector3(altura_en(x - paso, z) - altura_en(x + paso, z), 2.0 * paso, altura_en(x, z - paso) - altura_en(x, z + paso)).normalized()
				var t := Transform3D((Basis(Quaternion(Vector3.UP, normal)) * giro).scaled(Vector3.ONE * pasto_escala), Vector3(x - ox, altura_en(x, z), z - oz))
				if hay.size() == DIV * DIV:
					listas[0].append(t)
				else:
					for k in hay:
						listas[k + 1].append(t)
			for k in listas.size():
				if listas[k].is_empty():
					continue
				for nivel in mallas.size():
					var malla: Mesh = trozos[nivel][k - 1] if k else mallas[nivel]
					if malla:
						_poner_pasto(malla, listas[k], Vector3(ox, 0, oz), nivel, mallas.size())


func _poner_pasto(malla: Mesh, lista: Array, sitio: Vector3, nivel: int, niveles: int) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = malla
	mm.instance_count = lista.size()
	for i in lista.size():
		mm.set_instance_transform(i, lista[i])
	var m := MultiMeshInstance3D.new()
	m.multimesh = mm
	m.position = sitio
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var cerca := 26.0 if niveles > 1 else pasto_distancia
	m.visibility_range_begin = cerca if nivel else 0.0
	m.visibility_range_end = pasto_distancia if nivel else cerca
	_agregar(m)


func _pintado(x: float, z: float, rng: RandomNumberGenerator) -> bool:
	var n: int = datos.resolucion
	var gx := roundi((x / datos.tamano + 0.5) * (n - 1))
	var gz := roundi((z / datos.tamano + 0.5) * (n - 1))
	if gx < 0 or gz < 0 or gx >= n or gz >= n:
		return false
	return rng.randf() * 254.0 < datos.pasto[gz * n + gx]


# Reparte los triángulos de un cuadro en DIV x DIV trozos, sin partir briznas.
func _trocear(malla: Mesh) -> Array:
	var res := []
	for k in DIV * DIV:
		res.append(ArrayMesh.new())
	for s in malla.get_surface_count():
		var arr := malla.surface_get_arrays(s)
		var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var idx := PackedInt32Array()
		if arr[Mesh.ARRAY_INDEX] != null:
			idx = arr[Mesh.ARRAY_INDEX]
		if idx.is_empty():
			idx = PackedInt32Array(range(v.size()))
		var padre := PackedInt32Array(range(v.size()))
		for i in idx.size() / 3:
			var a := _raiz(padre, idx[i * 3])
			padre[_raiz(padre, idx[i * 3 + 1])] = a
			padre[_raiz(padre, idx[i * 3 + 2])] = a
		var pie := {}
		for i in v.size():
			var r := _raiz(padre, i)
			if not pie.has(r) or v[i].y < pie[r].y:
				pie[r] = v[i]
		var grupos := []
		for k in DIV * DIV:
			grupos.append(PackedInt32Array())
		for i in idx.size() / 3:
			var p: Vector3 = pie[_raiz(padre, idx[i * 3])] / pasto_medida
			var k := clampi(int(floor((p.z + 0.5) * DIV)), 0, DIV - 1) * DIV + clampi(int(floor((p.x + 0.5) * DIV)), 0, DIV - 1)
			grupos[k].append_array([idx[i * 3], idx[i * 3 + 1], idx[i * 3 + 2]])
		for k in DIV * DIV:
			if grupos[k].is_empty():
				continue
			var parte := arr.duplicate()
			parte[Mesh.ARRAY_INDEX] = grupos[k]
			var formato := (malla as ArrayMesh).surface_get_format(s) if malla is ArrayMesh else 0
			res[k].add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, parte, [], {}, formato & ~((1 << Mesh.ARRAY_MAX) - 1) & ~Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
			res[k].surface_set_material(res[k].get_surface_count() - 1, malla.surface_get_material(s))
	for k in DIV * DIV:
		if res[k].get_surface_count() == 0:
			res[k] = null
	return res


func _raiz(padre: PackedInt32Array, i: int) -> int:
	while padre[i] != i:
		i = padre[i]
	return i

