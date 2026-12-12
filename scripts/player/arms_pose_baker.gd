class_name ArmsPoseBaker
extends RefCounted
## Convierte poses de primera persona ([ArmsKeyframe]) en una Animation del esqueleto
## de los brazos.
##
## Cada pose dice dónde está cada ARMA vista desde la cámara. Para cada fotograma:
##  1. Se interpola la pose (curva suave para la posición, giro esférico).
##  2. Se deduce dónde tiene que estar la muñeca para sujetar el arma así.
##  3. Hombro y codo se resuelven con IK de dos huesos (codo hacia abajo y afuera).
##  4. El antebrazo acompaña parte del giro de la muñeca y los dedos se cierran en puño.
## El resultado es una Animation normal: en partida no cuesta nada extra.

const SIDES := ["L", "R"]
const FINGERS := ["thumb", "point", "middle", "ring", "pink"]
## Parte del giro de la muñeca que asume el antebrazo (evita que la manga se retuerza).
const FOREARM_TWIST := 0.6
## Hacia dónde se dobla el codo, visto desde la cámara (X hacia afuera del cuerpo).
const ELBOW_POLE := Vector3(0.55, -1.0, 0.25)
## Arma en giro 0: vertical, con el filo/la cara hacia delante (-Z de la cámara).
const WEAPON_BASE := Basis(Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, -1))


## Hornea [param keyframes] para [param skeleton].
## [param camera_to_skeleton]: pasa del espacio de la cámara al del esqueleto.
## [param grips]: lado ("L"/"R") -> transformación del arma respecto al hueso de la muñeca.
## [param fist_sides]: manos que cierran el puño.
static func bake(keyframes: Array[ArmsKeyframe], loop: bool, skeleton: Skeleton3D,
		skeleton_track_path: String, camera_to_skeleton: Transform3D, grips: Dictionary,
		fist_sides: Array, fps: float = 30.0) -> Animation:
	var keys := keyframes.filter(func(k): return k != null)
	if keys.is_empty():
		return null
	keys.sort_custom(func(a, b): return a.time < b.time)
	var rig := _Rig.new()
	if not rig.setup(skeleton, camera_to_skeleton, grips, fist_sides):
		return null

	var out := Animation.new()
	out.length = maxf(keys[-1].time, 1.0 / fps)
	var tracks := {}
	for bone in rig.animated:
		var track := out.add_track(Animation.TYPE_ROTATION_3D)
		out.track_set_path(track, NodePath("%s:%s" % [skeleton_track_path, skeleton.get_bone_name(bone)]))
		tracks[bone] = track
	var frames := maxi(int(ceil(out.length * fps)), 1)
	for f in frames + 1:
		var time := minf(f / fps, out.length)
		var weapons := {}
		for side in SIDES:
			weapons[side] = sample(keys, loop, side, time)
		var locals := rig.solve(weapons)
		for bone in locals:
			out.rotation_track_insert_key(tracks[bone], time, locals[bone])
	return out


## Transformación del arma de [param side] en el instante [param time] (espacio de la cámara).
static func sample(keys: Array, loop: bool, side: String, time: float) -> Transform3D:
	var n := keys.size()
	if n == 1 or time <= keys[0].time:
		return _key_transform(keys[0], side)
	if time >= keys[-1].time:
		return _key_transform(keys[-1], side)
	var i := 0
	while i < n - 2 and time >= keys[i + 1].time:
		i += 1
	var a: ArmsKeyframe = keys[i]
	var b: ArmsKeyframe = keys[i + 1]
	# Vecinos para la curva. En bucle, la última pose es igual a la primera.
	var pre: ArmsKeyframe = keys[i - 1] if i > 0 else (keys[n - 2] if loop and n > 2 else a)
	var post: ArmsKeyframe = keys[i + 2] if i + 2 < n else (keys[1] if loop and n > 2 else b)
	var span := maxf(b.time - a.time, 0.0001)
	var u := b.apply_ease(clampf((time - a.time) / span, 0.0, 1.0))
	var pos := a.get_position(side).cubic_interpolate(b.get_position(side), pre.get_position(side),
			post.get_position(side), u)
	var qa := _key_rotation(a, side)
	var qb := _key_rotation(b, side)
	var q_pre := _key_rotation(pre, side)
	var q_post := _key_rotation(post, side)
	var rot := qa.spherical_cubic_interpolate(qb, q_pre, q_post, u)
	return Transform3D(Basis(rot), pos)


static func _key_rotation(key: ArmsKeyframe, side: String) -> Quaternion:
	return (Basis.from_euler(key.get_rotation_degrees(side) * PI / 180.0) * WEAPON_BASE).get_rotation_quaternion()


static func _key_transform(key: ArmsKeyframe, side: String) -> Transform3D:
	return Transform3D(Basis(_key_rotation(key, side)), key.get_position(side))


# ---------------------------------------------------------------------------

class _Rig:
	var sk: Skeleton3D
	var cam_to_sk: Transform3D
	var rest_global: Array[Transform3D] = []
	var arms := {}  # lado -> datos del brazo
	var animated: Array[int] = []

	func setup(skeleton: Skeleton3D, camera_to_skeleton: Transform3D, grips: Dictionary, fist_sides: Array) -> bool:
		sk = skeleton
		cam_to_sk = camera_to_skeleton
		for i in sk.get_bone_count():
			rest_global.append(sk.get_bone_global_rest(i))
		for side in ArmsPoseBaker.SIDES:
			if not grips.has(side):
				continue
			var arm := MixamoArmsRetargeter.find_target_bone(sk, side + "_arm")
			var elbow := MixamoArmsRetargeter.find_target_bone(sk, side + "_elbow")
			var wrist := MixamoArmsRetargeter.find_target_bone(sk, side + "_wrist")
			var mid := MixamoArmsRetargeter.find_target_bone(sk, side + "_middle1")
			var idx := MixamoArmsRetargeter.find_target_bone(sk, side + "_point1")
			var out := MixamoArmsRetargeter.find_target_bone(sk, side + "_pink1")
			if arm < 0 or elbow < 0 or wrist < 0 or mid < 0 or idx < 0 or out < 0:
				push_warning("[ArmsPose] Faltan huesos del brazo %s." % side)
				continue
			var sh := rest_global[arm].origin
			var el := rest_global[elbow].origin
			var wr := rest_global[wrist].origin
			# Base de nudillos en reposo, para cerrar los dedos respecto a la mano.
			var rest_frame := MixamoArmsRetargeter.hand_frame(rest_global[mid].origin - wr,
					rest_global[idx].origin - rest_global[out].origin)
			var data := {"arm": arm, "elbow": elbow, "wrist": wrist, "shoulder": sh,
					"upper": sh.distance_to(el), "lower": el.distance_to(wr),
					"grip": grips[side], "fingers": [], "frame_from_hand":
					rest_global[wrist].basis.orthonormalized().inverse() * rest_frame}
			# Codo: hacia abajo y hacia afuera de su lado.
			var pole_cam := ArmsPoseBaker.ELBOW_POLE * Vector3(1.0 if side == "R" else -1.0, 1.0, 1.0)
			data["pole"] = (cam_to_sk.basis * pole_cam).normalized()
			animated.append_array([arm, elbow, wrist])
			if fist_sides.has(side):
				_add_fingers(side, data, rest_frame)
			arms[side] = data
		return not arms.is_empty()

	func _add_fingers(side: String, data: Dictionary, rest_frame: Basis) -> void:
		var palm := 0.0
		var found := []
		for finger in ArmsPoseBaker.FINGERS:
			for seg in 3:
				var bone := MixamoArmsRetargeter.find_target_bone(sk, "%s_%s%d" % [side, finger, seg + 1])
				var child := MixamoArmsRetargeter.find_target_bone(sk, "%s_%s%d" % [side, finger, seg + 2])
				if bone < 0 or child < 0:
					continue
				var d := rest_frame.inverse() * (rest_global[child].origin - rest_global[bone].origin)
				if finger != "thumb":
					palm += d.z
				found.append({"bone": bone, "child": child, "finger": finger, "seg": seg, "rest_dir": d.normalized()})
		# Los dedos en reposo se curvan hacia la palma: eso indica su lado.
		data["palm"] = 1.0 if palm >= 0.0 else -1.0
		data["fingers"] = found
		for f in found:
			animated.append(f.bone)

	## Dirección de una falange con el puño cerrado, en la base de la mano.
	func _grip_dir(f: Dictionary, palm: float) -> Vector3:
		if f.finger == "thumb":
			var t: Vector3 = MixamoArmsRetargeter.GRIP_THUMB[f.seg]
			return Vector3(t.x, t.y, t.z * palm).normalized()
		var angle := deg_to_rad(MixamoArmsRetargeter.GRIP_CURL[f.finger][f.seg])
		var spread: float = f.rest_dir.y * 0.5
		return Vector3(cos(angle), spread, sin(angle) * palm).normalized()

	## Rotaciones locales para que cada mano sujete su arma en [param weapons] (espacio cámara).
	func solve(weapons: Dictionary) -> Dictionary:
		var locals := {}
		for side in arms:
			var d: Dictionary = arms[side]
			var weapon_sk: Transform3D = cam_to_sk * (weapons[side] as Transform3D)
			var hand: Transform3D = weapon_sk * (d.grip as Transform3D).affine_inverse()
			var hand_basis := hand.basis.orthonormalized()
			var solution := _two_bone(hand.origin - d.shoulder, d.pole, d.upper, d.lower)

			# Hombro: apunta el brazo hacia el codo.
			var arm_parent := _parent_global(d.arm)
			var arm_basis := _aim(d.arm, d.elbow, arm_parent.basis, solution[0])
			locals[d.arm] = _local(arm_parent.basis, arm_basis)
			# Codo: apunta el antebrazo hacia la muñeca y gira con ella.
			var elbow_basis := _aim(d.elbow, d.wrist, arm_basis, solution[1])
			elbow_basis = _forearm_twist(elbow_basis, solution[1].normalized(), hand_basis, d)
			locals[d.elbow] = _local(arm_basis, elbow_basis)
			# Muñeca: orientación exacta para sujetar el arma.
			locals[d.wrist] = _local(elbow_basis, hand_basis)
			# Dedos: puño cerrado.
			if not d.fingers.is_empty():
				var frame := hand_basis * (d.frame_from_hand as Basis)
				var globals := {d.wrist: hand_basis}
				for f in d.fingers:
					var parent := sk.get_bone_parent(f.bone)
					var parent_basis: Basis = globals.get(parent, _chain_basis(parent, globals, d.wrist, hand_basis))
					var desired := frame * _grip_dir(f, d.palm)
					var b := _aim(f.bone, f.child, parent_basis, desired)
					globals[f.bone] = b
					locals[f.bone] = _local(parent_basis, b)
		return locals

	## Base global de un hueso intermedio sin animar (p. ej. la palma), desde la muñeca.
	func _chain_basis(bone: int, globals: Dictionary, wrist: int, hand_basis: Basis) -> Basis:
		if globals.has(bone):
			return globals[bone]
		if bone == wrist or bone < 0:
			return hand_basis
		var parent := sk.get_bone_parent(bone)
		var b := _chain_basis(parent, globals, wrist, hand_basis) * sk.get_bone_rest(bone).basis.orthonormalized()
		globals[bone] = b
		return b

	func _parent_global(bone: int) -> Transform3D:
		var parent := sk.get_bone_parent(bone)
		return rest_global[parent] if parent >= 0 else Transform3D.IDENTITY

	## Gira [param bone] (con padre de base global [param parent_basis]) lo mínimo para que
	## su hijo quede en la dirección [param desired].
	func _aim(bone: int, child: int, parent_basis: Basis, desired: Vector3) -> Basis:
		var current := parent_basis.orthonormalized() * sk.get_bone_rest(bone).basis.orthonormalized()
		var dir := current * sk.get_bone_rest(child).origin
		if desired.length_squared() < 1e-10 or dir.length_squared() < 1e-10:
			return current
		return Basis(Quaternion(dir.normalized(), desired.normalized())) * current

	func _local(parent_basis: Basis, global_basis: Basis) -> Quaternion:
		return (parent_basis.orthonormalized().inverse() * global_basis.orthonormalized()).get_rotation_quaternion()

	## Gira el antebrazo sobre su eje para acompañar parte del giro de la mano.
	func _forearm_twist(elbow_basis: Basis, axis: Vector3, hand_basis: Basis, d: Dictionary) -> Basis:
		var rest_relation := rest_global[d.elbow].basis.orthonormalized().inverse() * rest_global[d.wrist].basis.orthonormalized()
		var untwisted := elbow_basis.orthonormalized() * rest_relation
		var best := 0
		var best_dot := 2.0
		for i in 3:
			var dd := absf(hand_basis[i].normalized().dot(axis))
			if dd < best_dot:
				best_dot = dd
				best = i
		var a := hand_basis[best] - axis * hand_basis[best].dot(axis)
		var b := untwisted[best] - axis * untwisted[best].dot(axis)
		if a.length_squared() < 1e-8 or b.length_squared() < 1e-8:
			return elbow_basis
		var angle := atan2(axis.dot(b.cross(a)), b.dot(a))
		return Basis(axis, angle * ArmsPoseBaker.FOREARM_TWIST) * elbow_basis

	## IK de dos huesos: [hombro->codo, codo->muñeca] para llevar la muñeca a [param target].
	static func _two_bone(target: Vector3, pole: Vector3, upper: float, lower: float) -> Array[Vector3]:
		var dist := clampf(target.length(), absf(upper - lower) + 0.001, upper + lower - 0.001)
		var dir := target.normalized() if target.length_squared() > 1e-10 else Vector3.FORWARD
		var bend := pole - dir * pole.dot(dir)
		if bend.length_squared() < 1e-10:
			bend = dir.cross(Vector3.RIGHT)
		bend = bend.normalized()
		var cos_a := clampf((upper * upper + dist * dist - lower * lower) / (2.0 * upper * dist), -1.0, 1.0)
		var elbow := (dir * cos_a + bend * sqrt(1.0 - cos_a * cos_a)) * upper
		return [elbow, dir * dist - elbow]
