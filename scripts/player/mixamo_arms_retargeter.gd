class_name MixamoArmsRetargeter
extends RefCounted
## Convierte ("retargetea") animaciones de Mixamo al esqueleto de los brazos en primera persona.
##
## Los dos esqueletos tienen nombres, ejes y poses de reposo distintos (Mixamo usa
## pose T; los brazos, pose de primera persona), así que no se copian rotaciones:
##  - Brazo, antebrazo y falanges: se orientan para APUNTAR en la misma dirección
##    que el hueso equivalente de Mixamo.
##  - Mano: se reconstruye su orientación completa a partir de los nudillos
##    (muñeca -> dedo corazón, índice -> meñique), así la palma coincide.
##  - Todo se mide respecto al pecho (Spine2), porque los brazos van pegados a la cámara.
##
## Modo relativo (el que se usa por defecto): las animaciones de Mixamo son de tercera
## persona y dejan las manos a la altura de la cadera, fuera de la vista. En este modo
## la pose de reposo del modelo de brazos (pensada para primera persona) es la base, y
## de Mixamo solo se copia el MOVIMIENTO respecto a una pose de referencia (el primer
## fotograma de "idle"): la mano se desplaza lo mismo que en Mixamo (IK de dos huesos),
## la muñeca gira lo mismo y los dedos copian su forma exacta (puño, agarre...).
##
## El resultado se "hornea" en una Animation normal: en juego no cuesta nada extra.

const SIDES := {"L": "Left", "R": "Right"}
## [prefijo del dedo en los brazos, nombre del dedo en Mixamo]
const FINGERS := [["thumb", "Thumb"], ["point", "Index"], ["middle", "Middle"], ["ring", "Ring"], ["pink", "Pinky"]]
const SOURCE_CHEST := "Spine2"


## Hornea [param source_anim] (que mueve [param source_skeleton]) para [param target_skeleton].
## [param skeleton_track_path] es la ruta del esqueleto destino vista desde el AnimationPlayer
## (por ejemplo "Model/Skeleton3D"). [param source_basis] y [param target_basis] orientan cada
## esqueleto en el espacio de su modelo (ambos deben mirar hacia +Z con +Y arriba).
static func bake(source_anim: Animation, source_skeleton: Skeleton3D, target_skeleton: Skeleton3D,
		skeleton_track_path: String, source_basis: Basis = Basis.IDENTITY,
		target_basis: Basis = Basis.IDENTITY, fps: float = 30.0, view_rotation: Basis = Basis.IDENTITY,
		reference_pose: Dictionary = {}, motion_scale: float = 1.0) -> Animation:
	var job := _Job.new()
	if not job.setup(source_skeleton, target_skeleton, source_basis, target_basis, view_rotation):
		return null
	if not reference_pose.is_empty():
		job.set_reference(reference_pose, motion_scale)
	return job.bake(source_anim, skeleton_track_path, fps)


## Pose global (nombre de hueso -> Transform3D) de [param skeleton] en el instante [param time]
## de [param anim]. Sirve como pose de referencia para el modo relativo.
static func sample_pose(anim: Animation, skeleton: Skeleton3D, time: float = 0.0) -> Dictionary:
	var order := _Job._topological_order(skeleton)
	var globals := _Job._globals(skeleton, _Job._sample_locals(anim, skeleton, time), order)
	var pose := {}
	for i in skeleton.get_bone_count():
		pose[skeleton.get_bone_name(i)] = globals[i]
	return pose


## Animación de una sola pose con los brazos en su reposo de primera persona.
static func make_rest_animation(target_skeleton: Skeleton3D, skeleton_track_path: String) -> Animation:
	var anim := Animation.new()
	anim.length = 0.5
	anim.loop_mode = Animation.LOOP_LINEAR
	for bone in target_skeleton.get_bone_count():
		var track := anim.add_track(Animation.TYPE_ROTATION_3D)
		anim.track_set_path(track, NodePath("%s:%s" % [skeleton_track_path, target_skeleton.get_bone_name(bone)]))
		anim.rotation_track_insert_key(track, 0.0, target_skeleton.get_bone_rest(bone).basis.get_rotation_quaternion())
	return anim


## Busca un hueso de Mixamo admitiendo prefijos "mixamorig:", "mixamorig_", "mixamorig1:"...
static func find_source_bone(skeleton: Skeleton3D, bone_name: String) -> int:
	for i in skeleton.get_bone_count():
		var n := skeleton.get_bone_name(i)
		if n == bone_name:
			return i
		if n.ends_with(bone_name):
			var sep := n[n.length() - bone_name.length() - 1]
			if sep == ":" or sep == "_":
				return i
	return -1


## Busca un hueso de los brazos por su nombre base ("L_arm" encuentra "L_arm_02").
static func find_target_bone(skeleton: Skeleton3D, base_name: String) -> int:
	for i in skeleton.get_bone_count():
		var n := skeleton.get_bone_name(i)
		if n == base_name or n.begins_with(base_name + "_"):
			return i
	return -1


## Base ortonormal de una mano: X hacia los dedos, Y a lo ancho de la palma, Z la normal.
static func hand_frame(forward: Vector3, across: Vector3) -> Basis:
	var f := forward.normalized()
	var u := f.cross(across).normalized()
	var s := u.cross(f).normalized()
	return Basis(f, s, u)


# ---------------------------------------------------------------------------
# Trabajo interno de horneado
# ---------------------------------------------------------------------------

class _Job:
	var src: Skeleton3D
	var tgt: Skeleton3D
	var src_order: Array[int] = []
	var tgt_order: Array[int] = []
	var src_rest_global: Array[Transform3D] = []
	var tgt_rest_global: Array[Transform3D] = []
	var src_to_tgt: Basis  # espacio del esqueleto origen -> espacio del esqueleto destino
	var src_chest := -1
	# Cada paso: {"kind": "aim"/"hand", "tgt": i, "tgt_child": i, "src": i, "src_child": i, ...}
	var steps: Array[Dictionary] = []
	var animated_bones: Array[int] = []
	# Modo relativo (ver cabecera). Vacío = modo absoluto.
	var ref_global: Array[Transform3D] = []
	var motion_scale := 1.0
	var length_ratio := 1.0  # longitud del brazo destino / origen
	var side_data := {}  # "L"/"R" -> datos del IK y de la mano

	func setup(source: Skeleton3D, target: Skeleton3D, source_basis: Basis, target_basis: Basis, view_rotation: Basis) -> bool:
		src = source
		tgt = target
		src_order = _topological_order(src)
		tgt_order = _topological_order(tgt)
		src_rest_global = _globals(src, _rest_locals(src), src_order)
		tgt_rest_global = _globals(tgt, _rest_locals(tgt), tgt_order)
		# view_rotation se aplica en el espacio común (+Z delante, +Y arriba).
		src_to_tgt = target_basis.inverse() * view_rotation * source_basis
		src_chest = MixamoArmsRetargeter.find_source_bone(src, SOURCE_CHEST)
		if src_chest < 0:
			push_warning("[Retarget] El esqueleto origen no tiene '%s'." % SOURCE_CHEST)
			return false

		for side in SIDES.keys():
			var full: String = SIDES[side]
			_add_aim(side + "_arm", side + "_elbow", full + "Arm", full + "ForeArm", "arm", side)
			_add_aim(side + "_elbow", side + "_wrist", full + "ForeArm", full + "Hand", "elbow", side)
			_add_hand(side, full)
			for finger in FINGERS:
				var src_finger: String = finger[1]
				# Algunos personajes de Mixamo no tienen meñique: se copia el anular.
				if MixamoArmsRetargeter.find_source_bone(src, "%sHand%s1" % [full, src_finger]) < 0:
					src_finger = "Ring"
				for i in range(1, 4):
					_add_aim("%s_%s%d" % [side, finger[0], i], "%s_%s%d" % [side, finger[0], i + 1],
							"%sHand%s%d" % [full, src_finger, i], "%sHand%s%d" % [full, src_finger, i + 1], "finger", side)
		if steps.is_empty():
			push_warning("[Retarget] No se encontró ningún hueso equivalente.")
			return false
		return true

	func _add_aim(tgt_name: String, tgt_child_name: String, src_name: String, src_child_name: String,
			role: String, side: String) -> void:
		var t := MixamoArmsRetargeter.find_target_bone(tgt, tgt_name)
		var tc := MixamoArmsRetargeter.find_target_bone(tgt, tgt_child_name)
		var s := MixamoArmsRetargeter.find_source_bone(src, src_name)
		var sc := MixamoArmsRetargeter.find_source_bone(src, src_child_name)
		if t < 0 or tc < 0 or s < 0 or sc < 0:
			return
		steps.append({"kind": "aim", "tgt": t, "tgt_child": tc, "src": s, "src_child": sc, "role": role, "side": side})
		animated_bones.append(t)

	func _add_hand(side: String, full: String) -> void:
		var t := MixamoArmsRetargeter.find_target_bone(tgt, side + "_wrist")
		var t_mid := MixamoArmsRetargeter.find_target_bone(tgt, side + "_middle1")
		var t_idx := MixamoArmsRetargeter.find_target_bone(tgt, side + "_point1")
		var t_out := MixamoArmsRetargeter.find_target_bone(tgt, side + "_pink1")
		var s := MixamoArmsRetargeter.find_source_bone(src, full + "Hand")
		var s_mid := MixamoArmsRetargeter.find_source_bone(src, full + "HandMiddle1")
		var s_idx := MixamoArmsRetargeter.find_source_bone(src, full + "HandIndex1")
		var s_out := MixamoArmsRetargeter.find_source_bone(src, full + "HandPinky1")
		if s_out < 0:
			s_out = MixamoArmsRetargeter.find_source_bone(src, full + "HandRing1")
		if t < 0 or t_mid < 0 or t_idx < 0 or t_out < 0 or s < 0 or s_mid < 0 or s_idx < 0 or s_out < 0:
			return
		# Desfase constante entre la "base de nudillos" y la orientación real del hueso.
		var w := tgt_rest_global[t].origin
		var rest_frame := MixamoArmsRetargeter.hand_frame(
				tgt_rest_global[t_mid].origin - w, tgt_rest_global[t_idx].origin - tgt_rest_global[t_out].origin)
		var offset := rest_frame.inverse() * tgt_rest_global[t].basis.orthonormalized()
		steps.append({"kind": "hand", "tgt": t, "src": s, "src_mid": s_mid, "src_idx": s_idx,
				"src_out": s_out, "offset": offset, "side": side, "rest_frame": rest_frame})
		animated_bones.append(t)

	## Activa el modo relativo. [param pose]: nombre de hueso -> Transform3D global del origen.
	func set_reference(pose: Dictionary, scale: float) -> void:
		ref_global = src_rest_global.duplicate()
		for i in src.get_bone_count():
			var bone_name := src.get_bone_name(i)
			if pose.has(bone_name):
				ref_global[i] = pose[bone_name]
		motion_scale = scale
		var src_len := 0.0
		var tgt_len := 0.0
		for side in SIDES.keys():
			var full: String = SIDES[side]
			var s_arm := MixamoArmsRetargeter.find_source_bone(src, full + "Arm")
			var s_fore := MixamoArmsRetargeter.find_source_bone(src, full + "ForeArm")
			var s_hand := MixamoArmsRetargeter.find_source_bone(src, full + "Hand")
			var t_arm := MixamoArmsRetargeter.find_target_bone(tgt, side + "_arm")
			var t_elbow := MixamoArmsRetargeter.find_target_bone(tgt, side + "_elbow")
			var t_wrist := MixamoArmsRetargeter.find_target_bone(tgt, side + "_wrist")
			if s_arm < 0 or s_fore < 0 or s_hand < 0 or t_arm < 0 or t_elbow < 0 or t_wrist < 0:
				continue
			var sh := tgt_rest_global[t_arm].origin
			var el := tgt_rest_global[t_elbow].origin
			var wr := tgt_rest_global[t_wrist].origin
			side_data[side] = {"s_arm": s_arm, "s_fore": s_fore, "s_hand": s_hand,
					"upper": sh.distance_to(el), "lower": el.distance_to(wr),
					"rest_elbow": el - sh, "rest_wrist": wr - sh}
			src_len += src_rest_global[s_arm].origin.distance_to(src_rest_global[s_fore].origin) \
					+ src_rest_global[s_fore].origin.distance_to(src_rest_global[s_hand].origin)
			tgt_len += sh.distance_to(el) + el.distance_to(wr)
		if src_len > 0.0:
			length_ratio = tgt_len / src_len

	func bake(source_anim: Animation, skeleton_track_path: String, fps: float) -> Animation:
		var out := Animation.new()
		out.length = source_anim.length
		var tracks := {}
		for bone in animated_bones:
			var track := out.add_track(Animation.TYPE_ROTATION_3D)
			out.track_set_path(track, NodePath("%s:%s" % [skeleton_track_path, tgt.get_bone_name(bone)]))
			tracks[bone] = track

		var frames := maxi(int(ceil(source_anim.length * fps)), 1)
		for f in frames + 1:
			var time := minf(f / fps, source_anim.length)
			var src_global := _globals(src, _sample_locals(source_anim, src, time), src_order)
			var target_locals := _solve(src_global)
			for bone in animated_bones:
				out.rotation_track_insert_key(tracks[bone], time, target_locals[bone])
		return out

	## Calcula las rotaciones locales del destino para un fotograma del origen.
	func _solve(src_global: Array[Transform3D]) -> Dictionary:
		var to_target := _to_target(src_global)
		var relative := not ref_global.is_empty()
		var to_target_ref := _to_target(ref_global) if relative else Basis.IDENTITY

		# Modo relativo: objetivos de codo y muñeca (respecto al hombro) y giro de cada mano.
		var ik := {}
		var hand_rot := {}  # lado -> giro (origen ahora * origen referencia^-1) en espacio destino
		var src_frames := {}  # lado -> base de nudillos del origen (espacio destino)
		for step in steps:
			if step.kind != "hand":
				continue
			var frame := _knuckle_frame(src_global, step, to_target)
			src_frames[step.side] = frame
			if relative:
				hand_rot[step.side] = frame * _knuckle_frame(ref_global, step, to_target_ref).inverse()
		if relative:
			var k := length_ratio * motion_scale
			for side in side_data:
				var d: Dictionary = side_data[side]
				var wrist := _relative(src_global, to_target, d.s_hand, d.s_arm) - _relative(ref_global, to_target_ref, d.s_hand, d.s_arm)
				var elbow := _relative(src_global, to_target, d.s_fore, d.s_arm) - _relative(ref_global, to_target_ref, d.s_fore, d.s_arm)
				ik[side] = _two_bone(d.rest_wrist + wrist * k, d.rest_elbow + elbow * k, d.upper, d.lower)

		var tgt_global: Array[Transform3D] = tgt_rest_global.duplicate()
		var locals := {}
		var touched := {}
		for step in steps:
			var bone: int = step.tgt
			var parent := tgt.get_bone_parent(bone)
			var parent_global := _current_global(parent, tgt_global, touched)
			var rest := tgt.get_bone_rest(bone)
			var new_basis: Basis
			if step.kind == "aim":
				var desired: Vector3
				if relative and step.role == "arm" and ik.has(step.side):
					desired = ik[step.side][0]
				elif relative and step.role == "elbow" and ik.has(step.side):
					desired = ik[step.side][1]
				else:
					desired = to_target * (src_global[step.src_child].origin - src_global[step.src].origin)
					# Dedos: misma forma respecto a la mano que en el origen.
					if relative and step.role == "finger" and hand_rot.has(step.side):
						desired = _hand_basis_now(step.side, tgt_global, touched) * src_frames[step.side].inverse() * desired
				var current_basis := parent_global.basis * rest.basis
				var current_dir := current_basis * tgt.get_bone_rest(step.tgt_child).origin
				if desired.length_squared() < 1e-10 or current_dir.length_squared() < 1e-10:
					new_basis = current_basis
				else:
					new_basis = Basis(Quaternion(current_dir.normalized(), desired.normalized())) * current_basis
			else:
				var frame: Basis = src_frames[step.side]
				if relative:
					frame = hand_rot[step.side] * step.rest_frame
				new_basis = frame * step.offset
			var local_rot := (parent_global.basis.orthonormalized().inverse() * new_basis.orthonormalized()).get_rotation_quaternion()
			locals[bone] = local_rot
			tgt_global[bone] = parent_global * Transform3D(Basis(local_rot), rest.origin)
			touched[bone] = true
		return locals

	## Origen -> destino, compensando el giro del pecho (todo se mide respecto a él).
	func _to_target(src_global: Array[Transform3D]) -> Basis:
		var chest_fix := src_rest_global[src_chest].basis.orthonormalized() * src_global[src_chest].basis.orthonormalized().inverse()
		return src_to_tgt * chest_fix

	func _knuckle_frame(src_global: Array[Transform3D], step: Dictionary, to_target: Basis) -> Basis:
		var w: Vector3 = src_global[step.src].origin
		return MixamoArmsRetargeter.hand_frame(
				to_target * (src_global[step.src_mid].origin - w),
				to_target * (src_global[step.src_idx].origin - src_global[step.src_out].origin))

	## Posición de un hueso respecto al hombro, en espacio destino.
	func _relative(src_global: Array[Transform3D], to_target: Basis, bone: int, shoulder: int) -> Vector3:
		return to_target * (src_global[bone].origin - src_global[shoulder].origin)

	## Base de nudillos actual de la mano destino (ya resuelta en este fotograma).
	func _hand_basis_now(side: String, tgt_global: Array[Transform3D], touched: Dictionary) -> Basis:
		for step in steps:
			if step.kind == "hand" and step.side == side:
				return _current_global(step.tgt, tgt_global, touched).basis.orthonormalized() * step.offset.inverse()
		return Basis.IDENTITY

	## IK de dos huesos: direcciones (hombro->codo, codo->muñeca) para llevar la muñeca
	## a [param target] (respecto al hombro), con el codo orientado hacia [param pole].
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

	## Transformación global actual de un hueso, propagando los cambios de sus padres.
	func _current_global(bone: int, tgt_global: Array[Transform3D], touched: Dictionary) -> Transform3D:
		if bone < 0:
			return Transform3D.IDENTITY
		if touched.has(bone):
			return tgt_global[bone]
		var parent := tgt.get_bone_parent(bone)
		var result := _current_global(parent, tgt_global, touched) * tgt.get_bone_rest(bone)
		tgt_global[bone] = result
		touched[bone] = true
		return result

	static func _rest_locals(sk: Skeleton3D) -> Array[Transform3D]:
		var out: Array[Transform3D] = []
		for i in sk.get_bone_count():
			out.append(sk.get_bone_rest(i))
		return out

	## Transformaciones locales del esqueleto en un instante de la animación.
	static func _sample_locals(anim: Animation, sk: Skeleton3D, time: float) -> Array[Transform3D]:
		var locals := _rest_locals(sk)
		for i in anim.get_track_count():
			var bone := sk.find_bone(String(anim.track_get_path(i).get_concatenated_subnames()))
			if bone < 0:
				continue
			match anim.track_get_type(i):
				Animation.TYPE_ROTATION_3D:
					locals[bone].basis = Basis(anim.rotation_track_interpolate(i, time))
				Animation.TYPE_POSITION_3D:
					locals[bone].origin = anim.position_track_interpolate(i, time)
		return locals

	static func _topological_order(sk: Skeleton3D) -> Array[int]:
		var order: Array[int] = []
		var stack: Array[int] = []
		for i in sk.get_bone_count():
			if sk.get_bone_parent(i) < 0:
				stack.append(i)
		while not stack.is_empty():
			var b: int = stack.pop_back()
			order.append(b)
			for c in sk.get_bone_children(b):
				stack.append(c)
		return order

	static func _globals(sk: Skeleton3D, locals: Array[Transform3D], order: Array[int]) -> Array[Transform3D]:
		var out: Array[Transform3D] = []
		out.resize(sk.get_bone_count())
		for b in order:
			var parent := sk.get_bone_parent(b)
			out[b] = locals[b] if parent < 0 else out[parent] * locals[b]
		return out
