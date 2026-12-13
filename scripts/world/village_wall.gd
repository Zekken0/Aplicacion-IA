@tool
class_name VillageWall
extends Node3D
## Muralla de piedra con almenas alrededor de la aldea, con puertas abiertas en los
## caminos. Se genera por código siguiendo el terreno del [ForestGenerator].
##
## - Los monstruos no pueden cruzar las puertas: cada una tiene una barrera invisible
##   en la capa "BarreraEnemigos" (capa 5), que solo chocan los enemigos.
## - Rendimiento: toda la piedra es un MultiMesh (una llamada de dibujo), la madera
##   otro y el hierro otro. La colisión son cajas simples en un único StaticBody3D.
## - El bosque no pone árboles encima del muro (ver get_scatter_blockers()).

const ENEMY_BARRIER_LAYER := 16  # capa 5

## Marca la casilla en el Inspector para reconstruir.
@export var rebuild: bool = false:
	set(value):
		if value and is_inside_tree():
			build()

@export_group("Forma")
## Centro del rectángulo redondeado que rodea la aldea (x, z).
@export var center: Vector2 = Vector2(0.0, 27.5)
## Mitad del ancho (x) y del fondo (z).
@export var half_size: Vector2 = Vector2(21.0, 29.5)
@export var corner_radius: float = 7.0
@export var height: float = 3.0
@export var thickness: float = 0.9
## Largo aproximado de cada tramo recto (m).
@export var segment_length: float = 3.0

@export_group("Puertas")
## Dónde van las puertas (x, z); se ajustan solas al muro más cercano.
@export var gates: PackedVector2Array = PackedVector2Array([
		Vector2(0, -2), Vector2(0, 57), Vector2(21, 27.5), Vector2(-21, 27.5)])
## Hueco de paso de cada puerta.
@export var gate_width: float = 4.0
## Lado de las torres que flanquean cada puerta.
@export var tower_size: float = 2.2

@export_group("Materiales")
@export var stone_material: Material
@export var wood_material: Material
@export var iron_material: Material

var _stone: Array[Transform3D] = []
var _wood: Array[Transform3D] = []
var _iron: Array[Transform3D] = []
var _forest: Node
var _built: Node3D


func _enter_tree() -> void:
	add_to_group("scatter_blocker_provider")


func _ready() -> void:
	build()


func build() -> void:
	if _built:
		_built.free()
	_built = Node3D.new()
	_built.name = "Generated"
	add_child(_built, false, Node.INTERNAL_MODE_FRONT)
	_forest = get_tree().get_first_node_in_group("forest") if is_inside_tree() else null
	_stone.clear()
	_wood.clear()
	_iron.clear()

	var body := StaticBody3D.new()
	body.name = "Colision"
	body.set_meta("surface", "stone")
	_built.add_child(body)
	var barriers := StaticBody3D.new()
	barriers.name = "BarrerasEnemigos"
	barriers.collision_layer = ENEMY_BARRIER_LAYER
	barriers.collision_mask = 0
	_built.add_child(barriers)

	var outline := _outline()
	var gate_spans := _gate_spans(outline)
	for span in _wall_spans(outline, gate_spans):
		_build_wall_run(outline, span[0], span[1], body)
	for g in gate_spans:
		_build_gate(outline, g[0], body, barriers)

	_add_multimesh("Piedra", _stone, stone_material)
	_add_multimesh("Madera", _wood, wood_material)
	_add_multimesh("Hierro", _iron, iron_material)


# ---------------------------------------------------------------------------
# Contorno (rectángulo con esquinas redondeadas), recorrido por longitud
# ---------------------------------------------------------------------------

## Polilínea cerrada y densa del contorno: { "points": [...], "lengths": [...] }.
func _outline() -> Dictionary:
	var pts := PackedVector2Array()
	var r := minf(corner_radius, minf(half_size.x, half_size.y))
	var hx := half_size.x - r
	var hz := half_size.y - r
	# Centros de las esquinas en orden antihorario, empezando abajo a la derecha.
	var corners := [Vector2(hx, -hz), Vector2(hx, hz), Vector2(-hx, hz), Vector2(-hx, -hz)]
	var start_angles := [-PI * 0.5, 0.0, PI * 0.5, PI]
	for i in 4:
		for k in 9:
			var a: float = start_angles[i] + PI * 0.5 * k / 8.0
			pts.append(center + corners[i] + Vector2(cos(a), sin(a)) * r)
	pts.append(pts[0])
	var lengths := PackedFloat32Array([0.0])
	for i in range(1, pts.size()):
		lengths.append(lengths[i - 1] + pts[i].distance_to(pts[i - 1]))
	return {"points": pts, "lengths": lengths}


func _total(outline: Dictionary) -> float:
	var l: PackedFloat32Array = outline.lengths
	return l[l.size() - 1]


## Punto del contorno a la distancia s (m) desde el inicio.
func _at(outline: Dictionary, s: float) -> Vector2:
	var pts: PackedVector2Array = outline.points
	var lengths: PackedFloat32Array = outline.lengths
	s = fposmod(s, _total(outline))
	for i in range(1, pts.size()):
		if s <= lengths[i]:
			var t := (s - lengths[i - 1]) / maxf(lengths[i] - lengths[i - 1], 0.0001)
			return pts[i - 1].lerp(pts[i], t)
	return pts[pts.size() - 1]


## Distancia a lo largo del contorno del punto más cercano a p.
func _project(outline: Dictionary, p: Vector2) -> float:
	var pts: PackedVector2Array = outline.points
	var lengths: PackedFloat32Array = outline.lengths
	var best := INF
	var best_s := 0.0
	for i in range(1, pts.size()):
		var a := pts[i - 1]
		var ab := pts[i] - a
		var t := clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
		var d := p.distance_to(a + ab * t)
		if d < best:
			best = d
			best_s = lengths[i - 1] + ab.length() * t
	return best_s


## Para cada puerta: [s del centro, s inicio, s fin] (hueco + torres).
func _gate_spans(outline: Dictionary) -> Array:
	var spans := []
	var half := gate_width * 0.5 + tower_size
	for g in gates:
		var s := _project(outline, g)
		spans.append([s, s - half, s + half])
	spans.sort_custom(func(a, b): return a[0] < b[0])
	return spans


## Tramos de muro entre puertas: [s inicio, s fin].
func _wall_spans(outline: Dictionary, gate_spans: Array) -> Array:
	var total := _total(outline)
	if gate_spans.is_empty():
		return [[0.0, total]]
	var spans := []
	for i in gate_spans.size():
		var from: float = gate_spans[i][2]
		var to: float = gate_spans[(i + 1) % gate_spans.size()][1]
		if to <= from:
			to += total
		spans.append([from, to])
	return spans


func _ground(p: Vector2) -> float:
	if _forest and _forest.has_method("terrain_height"):
		return _forest.terrain_height(p.x, p.y)
	return 0.0


# ---------------------------------------------------------------------------
# Piezas
# ---------------------------------------------------------------------------

func _build_wall_run(outline: Dictionary, from: float, to: float, body: StaticBody3D) -> void:
	var count := maxi(1, ceili((to - from) / segment_length))
	var step := (to - from) / count
	for i in count:
		var a := _at(outline, from + step * i)
		var b := _at(outline, from + step * (i + 1))
		var ha := _ground(a)
		var hb := _ground(b)
		var base := minf(ha, hb) - 1.0
		var top := (ha + hb) * 0.5 + height
		var mid := (a + b) * 0.5
		var dir := b - a
		var length := dir.length() + 0.1
		var yaw := atan2(-dir.y, dir.x)  # el eje X de la pieza a lo largo del muro
		var basis := Basis(Vector3.UP, yaw)
		var size := Vector3(length, top - base, thickness)
		var xf := Transform3D(basis, Vector3(mid.x, (base + top) * 0.5, mid.y))
		_stone.append(xf * Transform3D(Basis.from_scale(size), Vector3.ZERO))
		_add_box_collision(body, xf, size)
		# Almenas: bloques alternos sobre el tramo.
		var merlons := maxi(1, roundi(dir.length() / 1.1))
		for k in merlons:
			if k % 2 == 1:
				continue
			var t := (k + 0.5) / merlons
			var p := a.lerp(b, t)
			var m_xf := Transform3D(basis, Vector3(p.x, top + 0.3, p.y))
			_stone.append(m_xf * Transform3D(Basis.from_scale(Vector3(0.55, 0.6, thickness)), Vector3.ZERO))
		# Contrafuerte en cada unión (tapa las rendijas de las curvas).
		var pillar := Vector3(thickness * 1.25, top - base + 0.25, thickness * 1.25)
		var p_xf := Transform3D(basis, Vector3(a.x, (base + top + 0.25) * 0.5, a.y))
		_stone.append(p_xf * Transform3D(Basis.from_scale(pillar), Vector3.ZERO))
		if i == count - 1:
			var e_xf := Transform3D(basis, Vector3(b.x, (base + top + 0.25) * 0.5, b.y))
			_stone.append(e_xf * Transform3D(Basis.from_scale(pillar), Vector3.ZERO))


func _build_gate(outline: Dictionary, s: float, body: StaticBody3D, barriers: StaticBody3D) -> void:
	var g := _at(outline, s)
	var t2 := (_at(outline, s + 0.5) - _at(outline, s - 0.5)).normalized()
	var t := Vector3(t2.x, 0.0, t2.y)  # a lo largo del muro
	var inward := Vector3(center.x - g.x, 0.0, center.y - g.y)
	var n := Vector3(-t.z, 0.0, t.x)
	if n.dot(inward) < 0.0:
		n = -n  # n apunta hacia dentro de la aldea
	var h := _ground(g)
	var basis := Basis(t, Vector3.UP, t.cross(Vector3.UP)).orthonormalized()
	var gp := Vector3(g.x, h, g.y)
	# Torres a los lados del hueco.
	var tower_h := height + 1.6
	for side: float in [-1.0, 1.0]:
		var c: Vector3 = gp + t * side * (gate_width * 0.5 + tower_size * 0.5)
		var size := Vector3(tower_size, tower_h + 1.0, tower_size)
		var xf := Transform3D(basis, c + Vector3.UP * (tower_h - 1.0) * 0.5)
		_stone.append(xf * Transform3D(Basis.from_scale(size), Vector3.ZERO))
		_add_box_collision(body, xf, size)
		for cx: float in [-1.0, 1.0]:
			for cz: float in [-1.0, 1.0]:
				var m: Vector3 = c + basis.x * cx * (tower_size * 0.5 - 0.3) + basis.z * cz * (tower_size * 0.5 - 0.3)
				var m_xf := Transform3D(basis, m + Vector3.UP * (tower_h + 0.3))
				_stone.append(m_xf * Transform3D(Basis.from_scale(Vector3(0.6, 0.6, 0.6)), Vector3.ZERO))
	# Dintel de piedra y viga de madera sobre el paso.
	var lintel := Transform3D(basis, gp + Vector3.UP * (height + 0.55))
	_stone.append(lintel * Transform3D(Basis.from_scale(Vector3(gate_width + 0.2, 1.1, thickness)), Vector3.ZERO))
	var beam := Transform3D(basis, gp + Vector3.UP * (height - 0.2) + n * (thickness * 0.5 + 0.15))
	_wood.append(beam * Transform3D(Basis.from_scale(Vector3(gate_width + 0.4, 0.35, 0.3)), Vector3.ZERO))
	# Batientes abiertos hacia dentro, con dos flejes de hierro.
	var leaf_w := gate_width * 0.5 - 0.05
	var leaf_h := height - 0.45
	for side: float in [-1.0, 1.0]:
		var hinge: Vector3 = gp + t * side * (gate_width * 0.5)
		var dir: Vector3 = (n * 0.94 - t * side * 0.34).normalized()
		var leaf_basis := Basis(dir, Vector3.UP, dir.cross(Vector3.UP)).orthonormalized()
		var leaf_xf := Transform3D(leaf_basis, hinge + dir * leaf_w * 0.5 + Vector3.UP * leaf_h * 0.5)
		var leaf_size := Vector3(leaf_w, leaf_h, 0.14)
		_wood.append(leaf_xf * Transform3D(Basis.from_scale(leaf_size), Vector3.ZERO))
		_add_box_collision(body, leaf_xf, leaf_size)
		for band_y: float in [0.25, 0.75]:
			var band := Transform3D(leaf_basis, hinge + dir * leaf_w * 0.5 + Vector3.UP * leaf_h * band_y)
			_iron.append(band * Transform3D(Basis.from_scale(Vector3(leaf_w + 0.02, 0.12, 0.18)), Vector3.ZERO))
	# Barrera invisible solo para monstruos.
	var barrier_size := Vector3(gate_width, 6.0, 0.6)
	_add_box_collision(barriers, Transform3D(basis, gp + Vector3.UP * 2.0), barrier_size)


func _add_box_collision(body: StaticBody3D, xf: Transform3D, size: Vector3) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	var col := CollisionShape3D.new()
	col.shape = shape
	col.transform = xf
	body.add_child(col)


func _add_multimesh(node_name: String, transforms: Array[Transform3D], material: Material) -> void:
	if transforms.is_empty():
		return
	var box := BoxMesh.new()
	box.material = material
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = box
	mm.instance_count = transforms.size()
	for i in transforms.size():
		mm.set_instance_transform(i, transforms[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.name = node_name
	mmi.multimesh = mm
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_built.add_child(mmi)


# ---------------------------------------------------------------------------
# Huella para el bosque
# ---------------------------------------------------------------------------

## Rectángulos sobre el muro y las puertas donde no debe crecer vegetación.
func get_scatter_blockers() -> Array:
	var out := []
	var outline := _outline()
	var total := _total(outline)
	var s := 0.0
	while s < total:
		var a := _at(outline, s)
		var b := _at(outline, s + 2.0)
		var dir := b - a
		var yaw := atan2(-dir.y, dir.x)
		var mid := (a + b) * 0.5
		var xf := Transform3D(Basis(Vector3.UP, yaw), Vector3(mid.x, 0.0, mid.y))
		out.append([xf.affine_inverse(), Vector2(1.6, thickness * 0.5 + 2.5)])
		s += 2.0
	return out
