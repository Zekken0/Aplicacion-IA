class_name HumanoidRigAnimator
extends RefCounted
## Anima por código un esqueleto humanoide (nombres de huesos estilo Unreal:
## pelvis, spine_01..03, neck_01, Head, clavicle_*, upperarm_*, lowerarm_*, hand_*,
## thigh_*, calf_*, foot_*), sin necesitar clips de animación.
##
## Una "pose" es un Dictionary { nombre_hueso: Vector3 } con giros en GRADOS,
## expresados en el espacio del modelo en pose T:
##   X = inclinar adelante/atrás, Y = girar sobre el eje vertical, Z = de lado.
## El giro de cada hueso se aplica en su pose de reposo y arrastra a sus hijos
## (cinemática directa), así que se piensa como "¿cuánto giro este hueso respecto a
## la pose T?". Además, la clave especial "hips" (Vector3 en metros) desplaza la pelvis.
##
## Para el lado derecho no hace falta repetir números: sym() y side() reflejan
## automáticamente los giros del lado izquierdo (+X del modelo es la izquierda).

const BONES: Array[StringName] = [
	&"pelvis", &"spine_01", &"spine_02", &"spine_03", &"neck_01", &"Head",
	&"clavicle_l", &"upperarm_l", &"lowerarm_l", &"hand_l",
	&"clavicle_r", &"upperarm_r", &"lowerarm_r", &"hand_r",
	&"thigh_l", &"calf_l", &"foot_l", &"thigh_r", &"calf_r", &"foot_r",
]

var _skeleton: Skeleton3D
var _idx: Dictionary = {}        # hueso -> índice
var _rest_local: Dictionary = {} # hueso -> Quaternion (reposo local)
var _rest_global: Dictionary = {} # hueso -> Quaternion (reposo en espacio del esqueleto)
var _pelvis_rest_pos: Vector3
var _pelvis_parent_inv: Basis = Basis.IDENTITY


func _init(skeleton: Skeleton3D) -> void:
	_skeleton = skeleton
	if skeleton == null:
		return
	for b in BONES:
		var i := skeleton.find_bone(b)
		if i < 0:
			continue
		_idx[b] = i
		_rest_local[b] = skeleton.get_bone_rest(i).basis.get_rotation_quaternion()
		_rest_global[b] = skeleton.get_bone_global_rest(i).basis.get_rotation_quaternion()
	if _idx.has(&"pelvis"):
		var p: int = _idx[&"pelvis"]
		_pelvis_rest_pos = skeleton.get_bone_rest(p).origin
		var parent := skeleton.get_bone_parent(p)
		if parent >= 0:
			_pelvis_parent_inv = skeleton.get_bone_global_rest(parent).basis.orthonormalized().inverse()


func is_valid() -> bool:
	return _skeleton != null and is_instance_valid(_skeleton) and _idx.size() >= 10


## Aplica una pose (ver cabecera) al esqueleto.
func apply(pose: Dictionary) -> void:
	if not is_valid():
		return
	for b: StringName in _idx:
		var e: Vector3 = pose.get(b, Vector3.ZERO)
		var i: int = _idx[b]
		var g: Quaternion = _rest_global[b]
		var q_model := Quaternion(Vector3.RIGHT, deg_to_rad(e.x)) \
				* Quaternion(Vector3.UP, deg_to_rad(e.y)) \
				* Quaternion(Vector3.BACK, deg_to_rad(e.z))
		_skeleton.set_bone_pose_rotation(i, _rest_local[b] * (g.inverse() * q_model * g))
	if _idx.has(&"pelvis"):
		var off: Vector3 = pose.get(&"hips", Vector3.ZERO)
		_skeleton.set_bone_pose_position(_idx[&"pelvis"], _pelvis_rest_pos + _pelvis_parent_inv * off)


# ---------------------------------------------------------------------------
# Utilidades para construir y mezclar poses
# ---------------------------------------------------------------------------

## Refleja un giro del lado izquierdo al derecho.
static func mirror(e: Vector3) -> Vector3:
	return Vector3(e.x, -e.y, -e.z)


## Pone el mismo giro (reflejado) en los dos lados: sym(p, "upperarm", v).
static func sym(pose: Dictionary, part: String, left: Vector3) -> void:
	pose[StringName(part + "_l")] = left
	pose[StringName(part + "_r")] = mirror(left)


## Giro para un solo lado, escrito siempre como si fuera el izquierdo.
static func side(pose: Dictionary, part: String, is_right: bool, left_value: Vector3) -> void:
	pose[StringName(part + ("_r" if is_right else "_l"))] = mirror(left_value) if is_right else left_value


## Suma pose b (multiplicada por w) a la pose a. Sirve para capas aditivas.
static func add(a: Dictionary, b: Dictionary, w: float = 1.0) -> Dictionary:
	var out := a.duplicate()
	for k in b:
		out[k] = out.get(k, Vector3.ZERO) + (b[k] as Vector3) * w
	return out


## Mezcla lineal entre dos poses (t = 0 -> a, t = 1 -> b).
static func blend(a: Dictionary, b: Dictionary, t: float) -> Dictionary:
	if t <= 0.0:
		return a
	if t >= 1.0:
		return b
	var out := {}
	for k in a:
		out[k] = (a[k] as Vector3).lerp(b.get(k, Vector3.ZERO), t)
	for k in b:
		if not out.has(k):
			out[k] = Vector3.ZERO.lerp(b[k], t)
	return out


## Interpola entre fotogramas clave [[tiempo, pose], ...] ordenados, con suavizado.
static func sample_keys(keys: Array, t: float) -> Dictionary:
	if keys.is_empty():
		return {}
	if t <= keys[0][0]:
		return keys[0][1]
	for k in range(keys.size() - 1):
		var t0: float = keys[k][0]
		var t1: float = keys[k + 1][0]
		if t <= t1:
			var u := (t - t0) / maxf(t1 - t0, 0.0001)
			return blend(keys[k][1], keys[k + 1][1], smoothstep(0.0, 1.0, u))
	return keys[keys.size() - 1][1]
