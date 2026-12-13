@tool
class_name Portcullis
extends AnimatableBody3D
## Rastrillo de hierro que sube (abierto) y baja (cerrado). Cerrado bloquea el paso
## y la vista (capa Mundo). Las barras se generan por código en un MultiMesh.

@export var width: float = 5.6:
	set(value):
		width = value
		if is_inside_tree():
			_build()
@export var height: float = 4.6:
	set(value):
		height = value
		if is_inside_tree():
			_build()
@export var start_open: bool = false
## Cuánto sube al abrirse (debe esconderse en la roca del techo).
@export var lift: float = 4.4
@export var move_time: float = 1.6
@export var bar_material: Material

var is_open: bool = false
var _visual: MultiMeshInstance3D
var _collision: CollisionShape3D
var _closed_position: Vector3
var _tween: Tween


func _ready() -> void:
	sync_to_physics = true
	_closed_position = position
	_build()
	is_open = start_open
	if is_open and not Engine.is_editor_hint():
		position = _closed_position + Vector3.UP * lift


func _build() -> void:
	if _visual:
		_visual.free()
	if _collision:
		_collision.free()
	var transforms: Array[Transform3D] = []
	var bars := maxi(2, roundi(width / 0.45))
	for i in bars + 1:
		var x := -width * 0.5 + width * i / bars
		transforms.append(Transform3D(Basis.from_scale(Vector3(0.09, height, 0.09)), Vector3(x, height * 0.5, 0.0)))
		# Punta afilada abajo.
		transforms.append(Transform3D(Basis.from_scale(Vector3(0.05, 0.25, 0.05)), Vector3(x, -0.1, 0.0)))
	for y in [0.35, 1.6, 2.9, height - 0.3]:
		transforms.append(Transform3D(Basis.from_scale(Vector3(width + 0.1, 0.1, 0.12)), Vector3(0.0, y, 0.0)))
	var box := BoxMesh.new()
	box.material = bar_material
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = box
	mm.instance_count = transforms.size()
	for i in transforms.size():
		mm.set_instance_transform(i, transforms[i])
	_visual = MultiMeshInstance3D.new()
	_visual.multimesh = mm
	add_child(_visual, false, Node.INTERNAL_MODE_FRONT)
	var shape := BoxShape3D.new()
	shape.size = Vector3(width, height, 0.4)
	_collision = CollisionShape3D.new()
	_collision.shape = shape
	_collision.position = Vector3(0.0, height * 0.5, 0.0)
	add_child(_collision, false, Node.INTERNAL_MODE_FRONT)


func open() -> void:
	_move(true)


func close() -> void:
	_move(false)


func _move(to_open: bool) -> void:
	if to_open == is_open:
		return
	is_open = to_open
	if _tween and _tween.is_valid():
		_tween.kill()
	var target := _closed_position + (Vector3.UP * lift if to_open else Vector3.ZERO)
	_tween = create_tween().set_trans(Tween.TRANS_QUAD)
	if to_open:
		Sfx.play_at(&"wood_creak", global_position + Vector3.UP * 2.0, -2.0, 0.6)
		_tween.set_ease(Tween.EASE_IN_OUT)
		_tween.tween_property(self, "position", target, move_time)
	else:
		_tween.set_ease(Tween.EASE_IN)
		_tween.tween_property(self, "position", target, move_time * 0.4)
		_tween.tween_callback(func() -> void:
			Sfx.play_at(&"block_clang", global_position + Vector3.UP, 2.0, 0.55)
			Sfx.play_at(&"boss_slam", global_position, -6.0, 1.3))
