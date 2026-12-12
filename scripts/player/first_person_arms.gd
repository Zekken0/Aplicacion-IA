class_name FirstPersonArms
extends Node3D
## Brazos visibles en primera persona.
##
## - Instancia el modelo de brazos, lo escala y lo coloca delante de la cámara.
## - Convierte las animaciones de Mixamo indicadas en [member animations] al esqueleto
##   de los brazos (ver [MixamoArmsRetargeter]) y las reproduce.
## - Añade balanceo procedural al caminar y "retraso" al girar la cámara (sway).
## - Si no hay animación de ataque, hace un golpe procedural.
##
## Debe ser hijo de la Camera3D del jugador.

signal animation_finished(anim_name: StringName)

@export var arms_scene: PackedScene
## Escala del modelo (el modelo de Sketchfab viene en centímetros).
@export var model_scale: float = 0.01
## Posición del modelo respecto a la cámara (m).
@export var model_offset: Vector3 = Vector3(0.0, -0.02, 0.0)
## Rotación del modelo (grados). 180° en Y porque el modelo mira hacia +Z.
@export var model_rotation_degrees: Vector3 = Vector3(0.0, 180.0, 0.0)
## Orientación del modelo respecto a Mixamo. Ambos miran hacia +Z: identidad.
@export var model_space_rotation_degrees: Vector3 = Vector3.ZERO

@export_group("Animaciones")
## Animaciones de Mixamo a convertir. Nombres especiales: idle, walk, attack.
@export var animations: Array[ArmsAnimation] = []
## Fotogramas por segundo al convertir (más = más preciso, más memoria).
@export var bake_fps: float = 30.0
## Modo relativo: la pose de reposo de los brazos (de primera persona) es la base y de
## Mixamo solo se copia el movimiento respecto al primer fotograma de "idle". Así las
## manos quedan siempre a la vista. Desactivado = copia la pose absoluta de Mixamo.
@export var relative_motion: bool = true

@export_group("Armas")
## Arma de la mano derecha y escudo/arma de la izquierda (escenas con [WeaponModel]).
@export var right_hand_item: PackedScene
@export var left_hand_item: PackedScene
## Cómo se sujeta cada objeto:
##  - Puño: empuñadura dentro del puño, la punta sale por el lado del pulgar (espada).
##  - Correas: el escudo va atado al antebrazo, con la cara hacia el dorso de la mano
##    y el antebrazo a lo largo de su parte trasera (escudo con embrazaduras).
@export_enum("Puño", "Correas") var right_grip_style: int = 0
@export_enum("Puño", "Correas") var left_grip_style: int = 1
## Dónde queda el agarre respecto a la muñeca (m): X = hacia los dedos,
## Y = hacia el pulgar/índice, Z = hacia la palma (negativo = hacia el dorso).
@export var right_grip_position: Vector3 = Vector3(0.075, 0.0, 0.03)
@export var left_grip_position: Vector3 = Vector3(0.075, 0.0, 0.03)
## Giro extra del arma (grados, en su propio espacio) para afinar cómo se sujeta.
@export var right_grip_rotation_degrees: Vector3 = Vector3.ZERO
@export var left_grip_rotation_degrees: Vector3 = Vector3.ZERO
## Al bloquear, el objeto de la mano izquierda (el escudo) se gira/desplaza así
## (grados y metros, en su propio espacio) para ponerse de frente.
## (Con poses hechas a mano la guardia ya viene en la animación "block": déjalo en 0.)
@export var left_guard_rotation_degrees: Vector3 = Vector3.ZERO
@export var left_guard_offset: Vector3 = Vector3.ZERO
## Velocidad con la que el escudo entra y sale de la guardia.
@export var guard_speed: float = 12.0

@export_group("Render")
## Evita que los brazos atraviesen paredes (los dibuja "más cerca" de la cámara).
@export_range(0.05, 1.0, 0.01) var z_clip_scale: float = 0.3
## FOV fijo para los brazos: no se deforman con el efecto de FOV al correr.
@export var viewmodel_fov: float = 70.0

@export_group("Movimiento procedural")
@export var sway_enabled: bool = true
## Retraso de los brazos al girar la cámara.
@export var sway_amount: float = 0.0015
@export var sway_max: float = 0.04
@export var sway_smoothing: float = 10.0
@export var bob_enabled: bool = true
@export var bob_amplitude: float = 0.008

@export_group("Golpe procedural (sin animación de ataque)")
@export var procedural_attack_duration: float = 0.35

var _model: Node3D
var _skeleton: Skeleton3D
var _anim_player: AnimationPlayer
var _weapons: Dictionary = {}  # "R"/"L" -> Node3D
var _weapon_base: Dictionary = {}  # "R"/"L" -> Transform3D de agarre
var _grips: Dictionary = {}  # "R"/"L" -> agarre respecto al hueso de la muñeca (haya arma o no)
var _guard_blend: float = 0.0
var _anim_settings: Dictionary = {}  # StringName -> ArmsAnimation
var _base_state: StringName = &"idle"
var _current_action: StringName = &""
var _action_speed_scale: float = 1.0

var _sway_offset: Vector3 = Vector3.ZERO
var _sway_rotation: Vector3 = Vector3.ZERO
var _last_camera_basis: Basis
var _bob_phase: float = 0.0
var _move_speed: float = 0.0
var _on_floor: bool = true
var _attack_tween: Tween
var _attack_offset: Vector3 = Vector3.ZERO
var _attack_rotation: Vector3 = Vector3.ZERO

## Caché compartida de animaciones convertidas (ruta de origen + nombre -> Animation).
static var _bake_cache: Dictionary = {}


func _ready() -> void:
	if arms_scene == null:
		push_warning("[Arms] No hay modelo de brazos asignado.")
		set_process(false)
		return
	_model = arms_scene.instantiate() as Node3D
	_model.name = "Model"
	add_child(_model)
	_model.scale = Vector3.ONE * model_scale
	_model.rotation_degrees = model_rotation_degrees
	_model.position = model_offset

	for node in _model.find_children("*", "Skeleton3D", true, false):
		_skeleton = node as Skeleton3D
		break
	_setup_weapons()
	_setup_meshes()
	_setup_animations()
	_last_camera_basis = global_basis


## Ajustes de render de "viewmodel": sin sombras, sin atravesar paredes, FOV propio.
func _setup_meshes() -> void:
	var meshes: Array = _model.find_children("*", "MeshInstance3D", true, false)
	for weapon in _weapons.values():
		if weapon.has_method("get_mesh_instances"):
			meshes.append_array(weapon.get_mesh_instances())
	for node in meshes:
		var mesh_instance := node as MeshInstance3D
		mesh_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mesh_instance.extra_cull_margin = 0.5
		# Asegura el enlace malla-esqueleto (algunos importadores lo dejan vacío).
		if mesh_instance.skin and not mesh_instance.get_node_or_null(mesh_instance.skeleton) is Skeleton3D and _skeleton:
			mesh_instance.skeleton = mesh_instance.get_path_to(_skeleton)
		for surface in mesh_instance.get_surface_override_material_count():
			var material := mesh_instance.get_active_material(surface)
			if material is BaseMaterial3D:
				var viewmodel := material.duplicate() as BaseMaterial3D
				viewmodel.use_z_clip_scale = true
				viewmodel.z_clip_scale = z_clip_scale
				viewmodel.use_fov_override = true
				viewmodel.fov_override = viewmodel_fov
				mesh_instance.set_surface_override_material(surface, viewmodel)


## Engancha cada arma a su muñeca, con el puño cerrado sobre la empuñadura.
## El arma usa el espacio de [WeaponModel]: +Y hacia la punta, +Z hacia el filo.
## En la mano: la punta sale por el lado del pulgar y el filo mira hacia los nudillos.
func _setup_weapons() -> void:
	if _skeleton == null:
		return
	# Metros -> unidades del esqueleto (el modelo viene en centímetros).
	var skeleton_scale := (global_transform.affine_inverse() * _skeleton.global_transform).basis.get_scale().x
	var unit := 1.0 / maxf(skeleton_scale, 0.000001)
	for side in ["R", "L"]:
		var scene: PackedScene = right_hand_item if side == "R" else left_hand_item
		var wrist := MixamoArmsRetargeter.find_target_bone(_skeleton, side + "_wrist")
		var middle := MixamoArmsRetargeter.find_target_bone(_skeleton, side + "_middle1")
		var middle_tip := MixamoArmsRetargeter.find_target_bone(_skeleton, side + "_middle3")
		var index := MixamoArmsRetargeter.find_target_bone(_skeleton, side + "_point1")
		var outer := MixamoArmsRetargeter.find_target_bone(_skeleton, side + "_pink1")
		if wrist < 0 or middle < 0 or middle_tip < 0 or index < 0 or outer < 0:
			push_warning("[Arms] No se encuentran los huesos de la mano %s." % side)
			continue
		var w := _skeleton.get_bone_global_rest(wrist).origin
		var frame := MixamoArmsRetargeter.hand_frame(_skeleton.get_bone_global_rest(middle).origin - w,
				_skeleton.get_bone_global_rest(index).origin - _skeleton.get_bone_global_rest(outer).origin)
		# Los dedos en reposo se curvan hacia la palma.
		var curl := _skeleton.get_bone_global_rest(middle_tip).origin - _skeleton.get_bone_global_rest(middle).origin
		var palm := frame.z if curl.dot(frame.z) >= 0.0 else -frame.z
		var grip_pos: Vector3 = right_grip_position if side == "R" else left_grip_position
		var grip_rot: Vector3 = right_grip_rotation_degrees if side == "R" else left_grip_rotation_degrees
		var up := frame.y  # hacia el pulgar
		var front := frame.x  # hacia los nudillos
		var style: int = right_grip_style if side == "R" else left_grip_style
		if style == 1:
			front = -palm  # Correas: la cara del escudo mira hacia el dorso de la mano.
		var weapon_basis := Basis(up.cross(front), up, front) * Basis.from_euler(grip_rot * PI / 180.0)
		var desired := Transform3D(weapon_basis.scaled_local(Vector3.ONE * unit),
				w + (frame.x * grip_pos.x + frame.y * grip_pos.y + palm * grip_pos.z) * unit)

		_grips[side] = _skeleton.get_bone_global_rest(wrist).affine_inverse() * desired
		if scene == null:
			continue
		var attachment := BoneAttachment3D.new()
		attachment.name = "%sHandAttachment" % side
		_skeleton.add_child(attachment)
		attachment.bone_name = _skeleton.get_bone_name(wrist)
		var weapon := scene.instantiate() as Node3D
		attachment.add_child(weapon)
		weapon.transform = _skeleton.get_bone_global_rest(wrist).affine_inverse() * desired
		_weapons[side] = weapon
		_weapon_base[side] = weapon.transform


## Pone el escudo de frente mientras se bloquea.
func _update_guard(delta: float) -> void:
	if not _weapons.has("L"):
		return
	var target := 1.0 if _current_action == &"block" else 0.0
	if is_equal_approx(_guard_blend, target):
		return
	_guard_blend = move_toward(_guard_blend, target, delta * guard_speed * 0.5)
	var eased := smoothstep(0.0, 1.0, _guard_blend)
	var guard := Transform3D(Basis.from_euler(left_guard_rotation_degrees * PI / 180.0 * eased),
			left_guard_offset * eased)
	(_weapons["L"] as Node3D).transform = _weapon_base["L"] * guard


## Arma enganchada a una mano ("R" o "L"), o null.
func get_weapon(side: String) -> Node3D:
	return _weapons.get(side)


func _setup_animations() -> void:
	if _skeleton == null:
		return
	_anim_player = AnimationPlayer.new()
	_anim_player.name = "ArmsAnimationPlayer"
	_model.add_child(_anim_player)
	_anim_player.root_node = _anim_player.get_path_to(_model)
	_anim_player.animation_finished.connect(_on_animation_finished)

	var track_path := String(_model.get_path_to(_skeleton))
	var library := AnimationLibrary.new()
	library.add_animation(&"rest", MixamoArmsRetargeter.make_rest_animation(_skeleton, track_path))

	# Espacio del esqueleto -> espacio común (+Z delante, +Y arriba, como Mixamo).
	var target_basis := Basis.from_euler(model_space_rotation_degrees * PI / 180.0) * _basis_to(_skeleton, _model)
	for settings in animations:
		if settings == null or (settings.source == null and settings.keyframes.is_empty()):
			continue
		var anim := _bake(settings, track_path, target_basis)
		if anim == null:
			push_warning("[Arms] No se pudo convertir '%s'." % settings.anim_name)
			continue
		anim.loop_mode = Animation.LOOP_LINEAR if settings.loop else Animation.LOOP_NONE
		library.add_animation(settings.anim_name, anim)
		_anim_settings[settings.anim_name] = settings
	_anim_player.add_animation_library(&"arms", library)
	_play_base(true)


func _bake(settings: ArmsAnimation, track_path: String, target_basis: Basis) -> Animation:
	if not settings.keyframes.is_empty():
		return _bake_keyframes(settings, track_path)
	var reference := _reference_settings(settings) if relative_motion else null
	var grip_sides := _grip_sides()
	var key := "%s|%s|%s|%.3f|%.3f|%.1f|%.1f|%s|%.2f|%s|%s|%s" % [settings.source.resource_path, settings.source_animation_name,
			arms_scene.resource_path, settings.trim_start, settings.trim_end, settings.view_pitch_degrees,
			settings.view_yaw_degrees, reference.source.resource_path if reference else "", settings.motion_scale, grip_sides,
			settings.left_hand_offset, settings.right_hand_offset]
	if _bake_cache.has(key):
		return _bake_cache[key]
	var instance := settings.source.instantiate()
	var source_skeleton := _find_skeleton(instance)
	var source_anim := _find_animation(instance, settings.source_animation_name)
	# Pose de referencia (modo relativo): primer fotograma de la animación de referencia.
	var reference_pose := {}
	if reference:
		var ref_instance := reference.source.instantiate()
		var ref_skeleton := _find_skeleton(ref_instance)
		var ref_anim := _find_animation(ref_instance, reference.source_animation_name)
		if ref_skeleton and ref_anim:
			reference_pose = MixamoArmsRetargeter.sample_pose(ref_anim, ref_skeleton, reference.trim_start)
		ref_instance.free()
	var result: Animation = null
	if source_anim and source_skeleton:
		var source_basis := _basis_to(source_skeleton, instance)
		# Inclinación: rotar el eje "delante" (+Z) hacia arriba (+Y) es girar -X.
		var view := Basis.from_euler(Vector3(deg_to_rad(-settings.view_pitch_degrees), deg_to_rad(settings.view_yaw_degrees), 0.0))
		result = MixamoArmsRetargeter.bake(source_anim, source_skeleton, _skeleton, track_path,
				source_basis, target_basis, bake_fps, view, reference_pose, settings.motion_scale, grip_sides,
				_skeleton.global_transform.affine_inverse() * global_position, _hand_offsets(settings))
		if result and (settings.trim_start > 0.0 or settings.trim_end > 0.0):
			result = _trim(result, settings.trim_start, settings.trim_end)
	instance.free()
	_bake_cache[key] = result
	return result


## Poses hechas a mano: se colocan las armas y los brazos las siguen (ver [ArmsPoseBaker]).
func _bake_keyframes(settings: ArmsAnimation, track_path: String) -> Animation:
	# Este nodo está en la cámara: su espacio es el de la cámara. Se usa la posición
	# base del modelo (sin balanceo), que es la que tiene al cargar.
	var camera_to_skeleton := _skeleton.global_transform.affine_inverse() * global_transform
	var result := ArmsPoseBaker.bake(settings.keyframes, settings.loop, _skeleton, track_path,
			camera_to_skeleton, _grips, _grip_sides(), bake_fps)
	if result and (settings.trim_start > 0.0 or settings.trim_end > 0.0):
		result = _trim(result, settings.trim_start, settings.trim_end)
	return result


## Desplazamientos de mano de una animación, en unidades del esqueleto.
func _hand_offsets(settings: ArmsAnimation) -> Dictionary:
	var skeleton_scale := (global_transform.affine_inverse() * _skeleton.global_transform).basis.get_scale().x
	var unit := 1.0 / maxf(skeleton_scale, 0.000001)
	return {"L": settings.left_hand_offset * unit, "R": settings.right_hand_offset * unit}


## Manos que llevan algo y deben cerrarse en puño.
func _grip_sides() -> Array:
	var sides := []
	if right_hand_item:
		sides.append("R")
	if left_hand_item:
		sides.append("L")
	return sides


## La animación cuyo primer fotograma sirve de pose neutra: "idle" o, si no hay, ella misma.
func _reference_settings(settings: ArmsAnimation) -> ArmsAnimation:
	for other in animations:
		if other and other.anim_name == &"idle" and other.source:
			return other
	return settings


func _find_skeleton(root: Node) -> Skeleton3D:
	for node in root.find_children("*", "Skeleton3D", true, false):
		return node as Skeleton3D
	return null


func _find_animation(root: Node, anim_name: StringName) -> Animation:
	var player := root.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if player == null or player.get_animation_list().is_empty():
		return null
	if player.has_animation(anim_name):
		return player.get_animation(anim_name)
	return player.get_animation(player.get_animation_list()[0])


## Recorta una animación (útil cuando Mixamo deja segundos de reposo al principio o al final).
func _trim(anim: Animation, start: float, end: float) -> Animation:
	var new_end := anim.length - end if end > 0.0 else anim.length
	var out := Animation.new()
	out.length = maxf(new_end - start, 0.05)
	for t in anim.get_track_count():
		var track := out.add_track(anim.track_get_type(t))
		out.track_set_path(track, anim.track_get_path(t))
		for k in anim.track_get_key_count(t):
			var time := anim.track_get_key_time(t, k)
			if time >= start - 0.0001 and time <= new_end + 0.0001:
				out.track_insert_key(track, time - start, anim.track_get_key_value(t, k))
	return out


## Rotación acumulada desde [param node] hasta [param root] (funciona fuera del árbol).
func _basis_to(node: Node, root: Node) -> Basis:
	var b := Basis.IDENTITY
	var n := node
	while n and n != root:
		if n is Node3D:
			b = (n as Node3D).transform.basis.orthonormalized() * b
		n = n.get_parent()
	return b


# ---------------------------------------------------------------------------
# API pública (la usa el PlayerController)
# ---------------------------------------------------------------------------

## Informa del movimiento del jugador para el balanceo y la animación base.
func set_motion(horizontal_speed: float, on_floor: bool) -> void:
	_move_speed = horizontal_speed
	_on_floor = on_floor
	if _current_action == &"":
		_play_base()


## Reproduce el ataque. Devuelve la duración (s) hasta que termina.
## [param speed_scale]: velocidad de ataque del equipo (1.0 = normal).
func play_attack(speed_scale: float = 1.0) -> float:
	if has_animation(&"attack"):
		return play_action(&"attack", speed_scale)
	return _procedural_attack()


func has_animation(anim_name: StringName) -> bool:
	return _anim_settings.has(anim_name)


## Acción en curso ("" si solo está en reposo/caminando).
func get_current_action() -> StringName:
	return _current_action


## Segundos reales hasta el momento clave (impacto) de una animación, o -1.
func get_event_delay(anim_name: StringName) -> float:
	if not has_animation(anim_name):
		return -1.0
	var settings: ArmsAnimation = _anim_settings[anim_name]
	if settings.event_time < 0.0:
		return -1.0
	var scale := _action_speed_scale if _current_action == anim_name else 1.0
	return maxf(settings.event_time - settings.trim_start, 0.0) / (settings.speed * scale)


## Termina una acción mantenida (p. ej. soltar el bloqueo) y vuelve al estado base.
func stop_action(anim_name: StringName) -> void:
	if _current_action == anim_name:
		_current_action = &""
		_play_base(true)


## Reproduce una animación de acción (no en bucle) y luego vuelve al estado base.
func play_action(anim_name: StringName, speed_scale: float = 1.0) -> float:
	if _anim_player == null or not has_animation(anim_name):
		return 0.0
	var settings: ArmsAnimation = _anim_settings[anim_name]
	var full := StringName("arms/%s" % anim_name)
	var speed := settings.speed * maxf(speed_scale, 0.1)
	_current_action = anim_name
	_action_speed_scale = maxf(speed_scale, 0.1)
	_anim_player.play(full, settings.blend_in, speed)
	_anim_player.seek(0.0, true)
	return _anim_player.get_animation(full).length / speed


func _play_base(force: bool = false) -> void:
	if _anim_player == null:
		return
	var wanted := &"rest"
	if _move_speed > 0.5 and _on_floor and has_animation(&"walk"):
		wanted = &"walk"
	elif has_animation(&"idle"):
		wanted = &"idle"
	if wanted == _base_state and not force and _anim_player.is_playing():
		return
	_base_state = wanted
	var full := StringName("arms/%s" % wanted)
	var settings: ArmsAnimation = _anim_settings.get(wanted)
	var speed := settings.speed if settings else 1.0
	var blend := settings.blend_in if settings else 0.2
	_anim_player.play(full, blend, speed)


func _on_animation_finished(anim_name: StringName) -> void:
	if _current_action != &"" and anim_name == StringName("arms/%s" % _current_action):
		var settings: ArmsAnimation = _anim_settings.get(_current_action)
		if settings and settings.hold_last_frame:
			return  # Se queda en la pose final hasta stop_action().
		var finished := _current_action
		_current_action = &""
		_play_base(true)
		animation_finished.emit(finished)


## Golpe procedural: los brazos se echan atrás y lanzan un gancho hacia delante.
func _procedural_attack() -> float:
	if _attack_tween and _attack_tween.is_valid():
		_attack_tween.kill()
	var d := procedural_attack_duration
	_attack_tween = create_tween().set_trans(Tween.TRANS_QUAD)
	_attack_tween.tween_method(_set_attack_pose, 0.0, -0.4, d * 0.3).set_ease(Tween.EASE_OUT)
	_attack_tween.tween_method(_set_attack_pose, -0.4, 1.0, d * 0.25).set_ease(Tween.EASE_IN)
	_attack_tween.tween_method(_set_attack_pose, 1.0, 0.0, d * 0.45).set_ease(Tween.EASE_IN_OUT)
	return d


func _set_attack_pose(t: float) -> void:
	# t: -0.4 = brazos recogidos, 1 = golpe extendido. Movimiento sutil para no tapar la vista.
	_attack_offset = Vector3(-0.015 * t, 0.01 * t, -0.12 * t)
	_attack_rotation = Vector3(deg_to_rad(-3.0) * t, deg_to_rad(4.0) * t, deg_to_rad(-3.0) * t)


# ---------------------------------------------------------------------------
# Movimiento procedural
# ---------------------------------------------------------------------------

func _process(delta: float) -> void:
	if _model == null:
		return
	var target_offset := Vector3.ZERO
	var target_rotation := Vector3.ZERO

	# Sway: los brazos se quedan ligeramente atrás al girar la vista.
	var current := global_basis
	if sway_enabled:
		var diff := (_last_camera_basis.inverse() * current).get_euler()
		target_rotation.y = clampf(-diff.y * 0.6, -0.08, 0.08)
		target_rotation.x = clampf(-diff.x * 0.6, -0.08, 0.08)
		target_offset.x = clampf(diff.y * sway_amount * 60.0, -sway_max, sway_max)
		target_offset.y = clampf(diff.x * sway_amount * 60.0, -sway_max, sway_max)
	_last_camera_basis = current

	# Balanceo al andar (complementa el head bob de la cámara).
	if bob_enabled and _on_floor and _move_speed > 0.3:
		_bob_phase = fmod(_bob_phase + delta * _move_speed * 2.2, TAU)
		target_offset.y += sin(_bob_phase * 2.0) * bob_amplitude
		target_offset.x += cos(_bob_phase) * bob_amplitude * 0.8

	var t := 1.0 - exp(-sway_smoothing * delta)
	_sway_offset = _sway_offset.lerp(target_offset, t)
	_sway_rotation = _sway_rotation.lerp(target_rotation, t)
	_update_guard(delta)
	_model.position = model_offset + _sway_offset + _attack_offset
	_model.rotation = model_rotation_degrees * PI / 180.0 + _sway_rotation + _attack_rotation
