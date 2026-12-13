@tool
class_name CaveMountain
extends Node3D
## Montaña con una cueva excavada dentro: túneles que bajan y salas.
##
## Se construye con formas CSG (esferas para la montaña; cilindros, esferas y losas
## para la cueva) y se "hornea" en una sola malla con colisión al cargar, así que en
## juego cuesta lo mismo que cualquier malla estática (las CSG se borran).
##
## Todas las coordenadas son del mundo (el nodo debe estar en el origen).
## El terreno bajo la montaña se hunde con [member ForestGenerator.sunken_areas] para
## que las salas puedan quedar por debajo del suelo.
##
## Dentro de la cueva (zona "Interior") el sol se apaga y la luz ambiental baja, para
## que solo iluminen las antorchas.

## Marca la casilla en el Inspector para reconstruir.
@export var rebuild: bool = false:
	set(value):
		if value and is_inside_tree():
			build()

@export_group("Montaña")
## Bultos que forman la montaña: (x, y, z, radio) de cada esfera.
@export var lumps: Array[Vector4] = [
	Vector4(2, -8, -62, 30), Vector4(-10, -7, -72, 20), Vector4(15, -6, -67, 19),
	Vector4(4, -5, -80, 18), Vector4(-7, -11, -52, 18), Vector4(2, 0, -41, 13)]
## Aplastamiento vertical de los bultos (1 = esferas).
@export var lump_height_scale: float = 0.62
## Picos rocosos (conos facetados) encima de los bultos: (x, y de la base, z, radio de la base).
@export var peaks: Array[Vector4] = [
	Vector4(6, -6, -70, 22), Vector4(-9, -6, -59, 17), Vector4(-13, -6, -78, 16),
	Vector4(17, -6, -76, 15), Vector4(4, -6, -89, 15), Vector4(-20, -6, -64, 11),
	Vector4(22, -6, -58, 12), Vector4(-8, -5, -44, 10), Vector4(13, -5, -45, 11),
	Vector4(1, -4, -51, 12), Vector4(0, -3, -44, 9)]
## Rocas sueltas que enmarcan la boca de la cueva: (x, y, z, radio). El túnel
## las recorta, así que el borde de la entrada queda irregular.
@export var mouth_rocks: Array[Vector4] = [
	Vector4(-2.4, 1.0, -31.4, 2.4), Vector4(6.4, 1.2, -31.6, 2.6), Vector4(-1.0, 4.8, -32.6, 2.0),
	Vector4(5.2, 5.0, -32.6, 2.1), Vector4(2.0, 6.4, -33.4, 2.4), Vector4(-4.8, 0.0, -30.8, 1.5),
	Vector4(8.8, 0.0, -31.2, 1.6)]
## Altura de cada pico respecto a su radio.
@export var peak_height_scale: float = 1.5
## Pocas caras por bulto: aspecto de roca facetada, como las rocas del bosque.
@export var facets: int = 11
@export var rock_seed: int = 7
@export var material: Material

@export_group("Cueva")
## Túneles: cada uno es una lista de puntos del SUELO (x, y, z). El primero del primer
## túnel debe quedar fuera de la montaña (es la boca).
@export var tunnels: Array[PackedVector3Array] = [
	PackedVector3Array([Vector3(2, -0.05, -27), Vector3(2, 0.0, -41), Vector3(-1, -1.8, -46.5), Vector3(-4, -3.5, -50.5)]),
	PackedVector3Array([Vector3(-9.5, -3.5, -59.5), Vector3(-7, -5.3, -66), Vector3(-2, -7.0, -71), Vector3(0.5, -7.5, -72)])]
## Salas: (x, altura del suelo, z, radio).
@export var chambers: Array[Vector4] = [Vector4(-6, -3.5, -54, 8.0), Vector4(7, -7.5, -72, 9.5)]
@export var tunnel_radius: float = 2.8
## Altura del eje del túnel sobre el suelo (el resto del círculo queda bajo la losa).
@export var tunnel_axis_height: float = 2.0
## Aplastamiento vertical de las salas.
@export var chamber_height_scale: float = 0.8

@export_group("Ambiente interior")
@export var interior_ambient_energy: float = 0.4
@export var interior_fog_density: float = 0.003
@export var fade_time: float = 1.5

var _built: Node3D
var _inside_count: int = 0
var _env: Environment
var _sun: DirectionalLight3D
var _outside_values: Dictionary = {}
var _fade: Tween


func _enter_tree() -> void:
	add_to_group("scatter_blocker_provider")


func _ready() -> void:
	build()


func build() -> void:
	var start := Time.get_ticks_usec()
	if _built:
		_built.free()
	_built = Node3D.new()
	_built.name = "Generated"
	add_child(_built, false, Node.INTERNAL_MODE_FRONT)

	var csg := CSGCombiner3D.new()
	_built.add_child(csg)
	var rng := RandomNumberGenerator.new()
	rng.seed = rock_seed
	for l in lumps:
		csg.add_child(_rock_lump(l, lump_height_scale, rng))
	for l in peaks:
		csg.add_child(_rock_peak(l, rng))
	for l in mouth_rocks:
		csg.add_child(_mouth_rock(l, rng))
	# Primero se vacía todo; después se rellenan los suelos con losas planas.
	var floors: Array[CSGShape3D] = []
	for path in tunnels:
		_carve_tunnel(csg, path, floors)
	for c in chambers:
		var hollow := CSGSphere3D.new()
		hollow.operation = CSGShape3D.OPERATION_SUBTRACTION
		hollow.radius = c.w
		hollow.radial_segments = 32
		hollow.rings = 16
		hollow.position = Vector3(c.x, c.y + tunnel_axis_height, c.z)
		hollow.scale = Vector3(1.0, chamber_height_scale, 1.0)
		csg.add_child(hollow)
		var slab := CSGCylinder3D.new()
		slab.radius = c.w + 0.3
		# Losa lo bastante gruesa para tapar la parte de la esfera bajo el suelo.
		slab.height = c.w * chamber_height_scale + 1.0
		slab.sides = 32
		slab.position = Vector3(c.x, c.y - slab.height * 0.5, c.z)
		floors.append(slab)
	for f in floors:
		csg.add_child(f)

	# Las CSG calculan su forma en diferido: hay que esperar un fotograma.
	await get_tree().process_frame
	if not is_instance_valid(csg):
		return
	var mesh := csg.bake_static_mesh()
	var shape := csg.bake_collision_shape()
	csg.free()
	if mesh == null:
		push_error("CaveMountain: no se pudo generar la malla.")
		return
	var mi := MeshInstance3D.new()
	mi.name = "Roca"
	mi.mesh = mesh
	mi.material_override = material
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_built.add_child(mi)
	var body := StaticBody3D.new()
	body.name = "Colision"
	body.set_meta("surface", "stone")
	_built.add_child(body)
	if shape:
		var col := CollisionShape3D.new()
		col.shape = shape
		body.add_child(col)
	_build_interior_area()
	if not Engine.is_editor_hint():
		print("[CaveMountain] generada en %.0f ms (%d triángulos)" % [(Time.get_ticks_usec() - start) / 1000.0, _triangles(mesh)])


## Bulto de roca facetado, girado al azar para que no se vea simétrico.
func _rock_lump(l: Vector4, height_scale: float, rng: RandomNumberGenerator) -> CSGSphere3D:
	var sphere := CSGSphere3D.new()
	sphere.radius = l.w
	sphere.radial_segments = facets
	sphere.rings = maxi(5, facets / 2 + 1)
	sphere.smooth_faces = false
	sphere.position = Vector3(l.x, l.y, l.z)
	sphere.rotation = Vector3(rng.randf_range(-0.12, 0.12), rng.randf() * TAU, rng.randf_range(-0.12, 0.12))
	sphere.scale = Vector3(rng.randf_range(0.9, 1.1), height_scale, rng.randf_range(0.9, 1.1))
	return sphere


## Roca angulosa para el marco de la entrada: muy pocas caras y escala desigual,
## para que parezcan bloques partidos y no bolas.
func _mouth_rock(l: Vector4, rng: RandomNumberGenerator) -> CSGSphere3D:
	var rock := CSGSphere3D.new()
	rock.radius = l.w
	rock.radial_segments = 6
	rock.rings = 4
	rock.smooth_faces = false
	rock.position = Vector3(l.x, l.y, l.z)
	rock.rotation = Vector3(rng.randf_range(-0.5, 0.5), rng.randf() * TAU, rng.randf_range(-0.5, 0.5))
	rock.scale = Vector3(rng.randf_range(0.75, 1.3), rng.randf_range(0.7, 1.15), rng.randf_range(0.6, 0.9))
	return rock


## Pico de roca: cono de pocas caras, algo inclinado y de altura variable.
func _rock_peak(l: Vector4, rng: RandomNumberGenerator) -> CSGCylinder3D:
	var cone := CSGCylinder3D.new()
	cone.cone = true
	cone.radius = l.w
	cone.height = l.w * peak_height_scale * rng.randf_range(0.8, 1.15)
	cone.sides = maxi(5, facets - 5)
	cone.smooth_faces = false
	cone.position = Vector3(l.x, l.y + cone.height * 0.5, l.z)
	cone.rotation = Vector3(rng.randf_range(-0.18, 0.18), rng.randf() * TAU, rng.randf_range(-0.18, 0.18))
	cone.scale = Vector3(rng.randf_range(0.85, 1.15), 1.0, rng.randf_range(0.85, 1.15))
	return cone


func _carve_tunnel(csg: CSGCombiner3D, path: PackedVector3Array, floors: Array[CSGShape3D]) -> void:
	var up := Vector3.UP * tunnel_axis_height
	for i in path.size() - 1:
		var a := path[i]
		var b := path[i + 1]
		var dir := (b - a).normalized()
		var length := a.distance_to(b)
		# Tubo: un cilindro con el eje a lo largo del tramo.
		var tube := CSGCylinder3D.new()
		tube.operation = CSGShape3D.OPERATION_SUBTRACTION
		tube.radius = tunnel_radius
		tube.height = length + 0.4
		tube.sides = 16
		tube.transform = Transform3D(_basis_y_along(dir), (a + b) * 0.5 + up)
		csg.add_child(tube)
		# Losa del suelo, inclinada como el tramo.
		var flat := Vector3(dir.x, 0.0, dir.z).normalized()
		var side := flat.cross(Vector3.UP).normalized()
		var slab_up := side.cross(dir).normalized()
		if slab_up.y < 0.0:
			slab_up = -slab_up
		var slab := CSGBox3D.new()
		slab.size = Vector3(tunnel_radius * 2.0 + 0.6, 3.0, length)
		slab.transform = Transform3D(Basis(side, slab_up, -dir), (a + b) * 0.5 - slab_up * 1.5)  # base diestra (det > 0)
		floors.append(slab)
		# Codo redondeado en cada unión.
		if i > 0:
			var joint := CSGSphere3D.new()
			joint.operation = CSGShape3D.OPERATION_SUBTRACTION
			joint.radius = tunnel_radius
			joint.radial_segments = 16
			joint.rings = 8
			joint.position = a + up
			csg.add_child(joint)
			# Relleno bajo el codo: queda por debajo de las dos losas para tapar
			# el hueco de la curva sin crear un escalón plano.
			var pad := CSGCylinder3D.new()
			pad.radius = tunnel_radius
			pad.height = 3.0
			pad.sides = 16
			pad.position = a - Vector3.UP * (1.5 + 1.2)
			floors.append(pad)


static func _basis_y_along(dir: Vector3) -> Basis:
	var y := dir.normalized()
	var x := y.cross(Vector3.UP)
	if x.length_squared() < 0.0001:
		x = Vector3.RIGHT
	x = x.normalized()
	var z := x.cross(y).normalized()
	return Basis(x, y, z)


static func _triangles(mesh: Mesh) -> int:
	var n := 0
	for s in mesh.get_surface_count():
		var arrays := mesh.surface_get_arrays(s)
		var idx = arrays[Mesh.ARRAY_INDEX]
		n += (idx.size() if idx != null else (arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()) / 3
	return n


# ---------------------------------------------------------------------------
# Interior: oscuridad de cueva
# ---------------------------------------------------------------------------

func _build_interior_area() -> void:
	var area := Area3D.new()
	area.name = "Interior"
	area.collision_layer = 0
	area.collision_mask = 2  # jugador
	area.monitorable = false
	_built.add_child(area)
	for c in chambers:
		_add_sphere(area, Vector3(c.x, c.y + 2.0, c.z), c.w)
	for t in tunnels.size():
		var path := tunnels[t]
		for i in path.size() - 1:
			var a := path[i]
			var b := path[i + 1]
			var steps := maxi(1, ceili(a.distance_to(b) / 2.5))
			for k in steps + 1:
				var p := a.lerp(b, float(k) / steps)
				# La boca del primer túnel no cuenta como interior (aún se ve el cielo).
				if t == 0 and p.distance_to(path[0]) < 8.0:
					continue
				_add_sphere(area, p + Vector3.UP * 2.0, tunnel_radius + 0.4)
	if Engine.is_editor_hint():
		return
	area.body_entered.connect(_on_body_entered)
	area.body_exited.connect(_on_body_exited)


func _add_sphere(area: Area3D, at: Vector3, radius: float) -> void:
	var shape := SphereShape3D.new()
	shape.radius = radius
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position = at
	area.add_child(col)


func _on_body_entered(body: Node3D) -> void:
	if not body.is_in_group("player"):
		return
	_inside_count += 1
	if _inside_count == 1:
		_set_inside(true)


func _on_body_exited(body: Node3D) -> void:
	if not body.is_in_group("player"):
		return
	_inside_count = maxi(_inside_count - 1, 0)
	if _inside_count == 0:
		_set_inside(false)


## ¿Está el jugador dentro de la cueva?
func is_player_inside() -> bool:
	return _inside_count > 0


func _set_inside(inside: bool) -> void:
	if _env == null:
		var we := get_tree().root.find_children("*", "WorldEnvironment", true, false)
		if not we.is_empty():
			_env = (we[0] as WorldEnvironment).environment
		var suns := get_tree().root.find_children("*", "DirectionalLight3D", true, false)
		if not suns.is_empty():
			_sun = suns[0] as DirectionalLight3D
		if _env:
			_outside_values = {"ambient": _env.ambient_light_energy, "fog": _env.fog_density}
		if _sun:
			_outside_values["sun"] = _sun.light_energy
	if _fade and _fade.is_valid():
		_fade.kill()
	_fade = create_tween().set_parallel(true).set_trans(Tween.TRANS_SINE)
	if _env:
		_fade.tween_property(_env, "ambient_light_energy", interior_ambient_energy if inside else _outside_values.ambient, fade_time)
		_fade.tween_property(_env, "fog_density", interior_fog_density if inside else _outside_values.fog, fade_time)
	if _sun:
		_fade.tween_property(_sun, "light_energy", 0.0 if inside else _outside_values.sun, fade_time)
	Registro.note("Cueva: %s" % ("dentro" if inside else "fuera"))


# ---------------------------------------------------------------------------
# Huella para el bosque
# ---------------------------------------------------------------------------

## Círculos donde no debe crecer vegetación (la base de cada bulto a ras de suelo).
func get_scatter_blockers() -> Array:
	var out := []
	for l in lumps:
		var below := -l.y / lump_height_scale
		if below >= l.w:
			continue
		out.append(Vector3(l.x, l.z, sqrt(l.w * l.w - below * below) + 1.0))
	return out
