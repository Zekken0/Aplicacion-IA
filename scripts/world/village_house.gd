@tool
class_name VillageHouse
extends Node3D
## Casa medieval montada con las piezas modulares del Medieval Village MegaKit.
##
## Todo encaja en una cuadrícula de 2 m: paredes de 2 m de ancho y plantas de 3 m.
## La fachada principal (con la puerta) mira hacia +Z local; el tejado corre a lo
## largo de Z y los hastiales (triángulos del tejado) quedan delante y detrás.
##
## Cambia los valores en el Inspector y la casa se rehace al momento en el editor.
## En la partida, un [StaticMeshBatcher] padre junta todas las piezas en pocas mallas.

const MODELS := "res://assets/village/models/%s.gltf"
const CELL := 2.0
const FLOOR_HEIGHT := 3.0
## Largos disponibles de tejado para cada ancho (en celdas de 2 m).
const ROOF_LENGTHS := {2: [2, 3, 4], 3: [3, 4, 5, 6, 7], 4: [4, 5, 6, 7]}

enum Style { YESO, PIEDRA }

## Marca la casilla para reconstruir la casa.
@export var rebuild: bool = false:
	set(value):
		if value and is_inside_tree():
			build()

## Ancho de la fachada en celdas de 2 m (2 = 4 m, 3 = 6 m, 4 = 8 m).
@export_range(2, 4) var width_cells: int = 2:
	set(value):
		width_cells = value
		_queue_build()
## Fondo en celdas de 2 m. Se ajusta al tejado más cercano disponible.
@export_range(2, 7) var length_cells: int = 3:
	set(value):
		length_cells = value
		_queue_build()
@export_range(1, 3) var floors: int = 2:
	set(value):
		floors = value
		_queue_build()
## Material de la planta baja y de las de arriba.
@export var ground_style: Style = Style.PIEDRA:
	set(value):
		ground_style = value
		_queue_build()
@export var upper_style: Style = Style.YESO:
	set(value):
		upper_style = value
		_queue_build()
## Celda de la fachada con la puerta (-1 = centrada).
@export var door_cell: int = -1:
	set(value):
		door_cell = value
		_queue_build()
## Se puede entrar: puerta abierta, suelo, techo y colisión pared a pared.
## Si no, la casa es un bloque macizo (más barato).
@export var enterable: bool = false:
	set(value):
		enterable = value
		_queue_build()
@export var chimney: bool = true:
	set(value):
		chimney = value
		_queue_build()
## Proporción de huecos con ventana (0-1).
@export_range(0.0, 1.0) var window_ratio: float = 0.55:
	set(value):
		window_ratio = value
		_queue_build()
@export var shutters: bool = true:
	set(value):
		shutters = value
		_queue_build()
## Cambia la semilla para variar ventanas, contraventanas y detalles.
@export var variation_seed: int = 1:
	set(value):
		variation_seed = value
		_queue_build()

var _built: Node3D
var _rng := RandomNumberGenerator.new()
var _build_queued := false
static var _mesh_cache: Dictionary = {}


func _enter_tree() -> void:
	# El bosque no pone árboles ni hierba dentro de la casa (ver ScatterBlocker).
	add_to_group(ScatterBlocker.GROUP)


func _ready() -> void:
	build()


## Huella de la casa para el bosque, con un margen alrededor.
func get_blocker_half_extents() -> Vector2:
	return get_size() * 0.5 + Vector2(0.8, 0.8)


func _queue_build() -> void:
	if not is_inside_tree() or _build_queued:
		return
	_build_queued = true
	build.call_deferred()


## Tamaño real en metros (ancho X, fondo Z) tras ajustar al tejado disponible.
func get_size() -> Vector2:
	return Vector2(width_cells * CELL, _roof_length() * CELL)


func _roof_length() -> int:
	var options: Array = ROOF_LENGTHS[width_cells]
	var best: int = options[0]
	for option in options:
		if absi(option - length_cells) < absi(best - length_cells):
			best = option
	return best


## (Re)construye todas las piezas y la colisión.
func build() -> void:
	_build_queued = false
	if _built:
		_built.free()
	_built = Node3D.new()
	_built.name = "Piezas"
	add_child(_built)
	_rng.seed = variation_seed

	var length := _roof_length()
	var half := Vector2(width_cells, length) * CELL * 0.5
	var door_index := width_cells / 2 if door_cell < 0 else clampi(door_cell, 0, width_cells - 1)

	for floor_index in floors:
		var y := floor_index * FLOOR_HEIGHT
		var style := ground_style if floor_index == 0 else upper_style
		for side in 4:
			var cells := width_cells if side % 2 == 0 else length
			var side_half := half.y if side % 2 == 0 else half.x
			var basis := Basis(Vector3.UP, side * PI * 0.5)
			for i in cells:
				var along := -cells + 1.0 + 2.0 * i
				var xf := Transform3D(basis, basis * Vector3(along, y, side_half))
				if floor_index == 0 and side == 0 and i == door_index:
					_add_door(style, xf)
				elif _rng.randf() < window_ratio:
					_add_window(style, xf, floor_index)
				else:
					_add(_wall_name(style), xf)
			# Esquina (al final de cada lado). La esquina de sillares es muy detallada
			# (3.000 triángulos): solo en las dos esquinas de la fachada de la planta baja.
			var corner := basis * Vector3(cells, y, side_half)
			var front_corner := floor_index == 0 and (side == 0 or side == 3)
			_add("Corner_Exterior_Brick" if style == Style.PIEDRA and front_corner else "Corner_Exterior_Wood",
					Transform3D(basis, corner))
		if floor_index > 0:
			# Viga entre plantas.
			for side in 4:
				var cells := width_cells if side % 2 == 0 else length
				var side_half := half.y if side % 2 == 0 else half.x
				var basis := Basis(Vector3.UP, side * PI * 0.5)
				for i in cells:
					var along := -cells + 1.0 + 2.0 * i
					_add("Wall_BottomCover", Transform3D(basis, basis * Vector3(along, y, side_half)))

	var top := floors * FLOOR_HEIGHT
	_add("Roof_RoundTiles_%dx%d" % [width_cells * 2, length * 2], Transform3D(Basis(), Vector3(0, top, 0)))
	var gable := "Roof_Front_Brick%d" % (width_cells * 2)
	_add(gable, Transform3D(Basis(), Vector3(0, top, half.y)))
	_add(gable, Transform3D(Basis(Vector3.UP, PI), Vector3(0, top, -half.y)))
	if chimney:
		var side_x := half.x - 0.9
		_add("Prop_Chimney", Transform3D(Basis(), Vector3(side_x, top - 0.3, -half.y + 1.2)))

	if enterable:
		for x in width_cells:
			for z in length:
				var p := Vector3(-half.x + 1.0 + x * CELL, 0.02, -half.y + 1.0 + z * CELL)
				_add("Floor_WoodDark", Transform3D(Basis(), p))
				_add("Floor_WoodDark", Transform3D(Basis(Vector3.RIGHT, PI), p + Vector3(0, FLOOR_HEIGHT - 0.04, 0)))
	_build_collision(half, door_index)


func _wall_name(style: Style) -> String:
	if style == Style.PIEDRA:
		return "Wall_UnevenBrick_Straight"
	return "Wall_Plaster_WoodGrid" if _rng.randf() < 0.35 else "Wall_Plaster_Straight"


func _add_window(style: Style, xf: Transform3D, floor_index: int) -> void:
	var prefix := "Wall_UnevenBrick" if style == Style.PIEDRA else "Wall_Plaster"
	var kinds := ["Wide_Round", "Thin_Round", "Wide_Flat"]
	var kind: String = kinds[_rng.randi_range(0, kinds.size() - 1)]
	_add("%s_Window_%s" % [prefix, kind], xf)
	_add("Window_%s1" % kind, xf)
	if shutters and _rng.randf() < 0.6:
		var state := "Open" if _rng.randf() < 0.65 else "Closed"
		_add("WindowShutters_%s_%s" % [kind, state], xf)


func _add_door(style: Style, xf: Transform3D) -> void:
	var prefix := "Wall_UnevenBrick" if style == Style.PIEDRA else "Wall_Plaster"
	_add(prefix + "_Door_Round", xf)
	# La hoja gira sobre la bisagra (x = 0 del modelo): abierta hacia dentro si se puede entrar.
	var angle := deg_to_rad(95.0) if enterable else 0.0
	_add("Door_1_Round", xf * Transform3D(Basis(Vector3.UP, angle), Vector3(-0.55, 0, -0.1)))


func _add(model: String, xf: Transform3D) -> MeshInstance3D:
	var mesh := _mesh(model)
	if mesh == null:
		push_warning("VillageHouse: no existe la pieza %s" % model)
		return null
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.transform = xf
	_built.add_child(mi)
	return mi


static func _mesh(model: String) -> Mesh:
	if _mesh_cache.has(model):
		return _mesh_cache[model]
	var mesh: Mesh = null
	var path := MODELS % model
	if ResourceLoader.exists(path):
		var scene := load(path) as PackedScene
		var instance := scene.instantiate()
		for node in instance.find_children("*", "MeshInstance3D", true, false):
			mesh = (node as MeshInstance3D).mesh
			break
		instance.free()
	_mesh_cache[model] = mesh
	return mesh


## Casa cerrada: un bloque. Casa visitable: una caja por pared y hueco en la puerta.
func _build_collision(half: Vector2, door_index: int) -> void:
	var body := StaticBody3D.new()
	body.name = "Colision"
	body.set_meta("surface", "wood")  # suelos de madera (pasos del jugador)
	_built.add_child(body)
	var height := floors * FLOOR_HEIGHT
	if not enterable:
		_box(body, Vector3(half.x * 2.0, height, half.y * 2.0), Vector3(0, height * 0.5, 0))
		return
	var thickness := 0.4
	# Laterales y fondo completos.
	_box(body, Vector3(thickness, height, half.y * 2.0), Vector3(half.x - 0.1, height * 0.5, 0))
	_box(body, Vector3(thickness, height, half.y * 2.0), Vector3(-half.x + 0.1, height * 0.5, 0))
	_box(body, Vector3(half.x * 2.0, height, thickness), Vector3(0, height * 0.5, -half.y + 0.1))
	# Fachada: todo menos el hueco de la puerta (1.1 m de ancho y 2.3 m de alto).
	var door_x := -width_cells + 1.0 + 2.0 * door_index
	var gap := 0.6
	var left := door_x - gap + half.x
	var right := half.x - (door_x + gap)
	var z := half.y - 0.1
	if left > 0.01:
		_box(body, Vector3(left, height, thickness), Vector3(-half.x + left * 0.5, height * 0.5, z))
	if right > 0.01:
		_box(body, Vector3(right, height, thickness), Vector3(half.x - right * 0.5, height * 0.5, z))
	_box(body, Vector3(gap * 2.0, height - 2.35, thickness), Vector3(door_x, 2.35 + (height - 2.35) * 0.5, z))
	# Techo de la planta baja.
	_box(body, Vector3(half.x * 2.0, 0.2, half.y * 2.0), Vector3(0, FLOOR_HEIGHT + 0.1, 0))


func _box(body: StaticBody3D, size: Vector3, center: Vector3) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	var collision := CollisionShape3D.new()
	collision.shape = shape
	collision.position = center
	body.add_child(collision)
