class_name Jugador
extends CharacterBody3D
## Primera persona: caminar, correr, saltar, nadar, volar y lanzar pelotas.

const PASO := 5.0
const CARRERA := 10.0
const VUELO := 18.0
const SALTO := 6.0

@export var agua: Agua
var activo := false:
	set(v):
		activo = v
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if v else Input.MOUSE_MODE_VISIBLE
var volando := false

var _pelotas: Array[RigidBody3D] = []
var _balanceo := 0.0

@onready var ojos: Camera3D = $Ojos


func _unhandled_input(e: InputEvent) -> void:
	if not activo:
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-e.relative.x * 0.0024)
		ojos.rotation.x = clampf(ojos.rotation.x - e.relative.y * 0.0024, -1.5, 1.5)
	elif e is InputEventMouseButton and e.pressed:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		elif e.button_index == MOUSE_BUTTON_LEFT:
			lanzar()
	elif e is InputEventKey and e.pressed and not e.echo and e.physical_keycode == KEY_F:
		volando = not volando
		$Forma.disabled = volando


func _tecla(a: Key, b: Key = KEY_NONE) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or (b != KEY_NONE and Input.is_physical_key_pressed(b)) else 0.0


func _physics_process(delta: float) -> void:
	var lado := Vector2.ZERO
	var sube := 0.0
	var corre := false
	if activo:
		lado = Vector2(_tecla(KEY_D, KEY_RIGHT) - _tecla(KEY_A, KEY_LEFT), _tecla(KEY_S, KEY_DOWN) - _tecla(KEY_W, KEY_UP)).limit_length()
		sube = _tecla(KEY_SPACE, KEY_E) - _tecla(KEY_CTRL, KEY_Q)
		corre = _tecla(KEY_SHIFT) > 0.0
	if volando:
		var v := ojos.global_basis * Vector3(lado.x, 0, lado.y) + Vector3.UP * sube
		velocity = velocity.lerp(v * VUELO * (2.5 if corre else 1.0), 1.0 - exp(-8.0 * delta))
		global_position += velocity * delta
		return
	var pecho := global_position + Vector3.UP * 1.1
	var nada := agua != null and agua.esta_dentro(pecho)
	var rumbo := (global_basis * Vector3(lado.x, 0, lado.y)) * (CARRERA if corre else PASO)
	var firme := 1.0 - exp(-(12.0 if is_on_floor() else 3.5) * delta)
	if nada:
		var hundido := clampf(agua.altura_en(pecho) - pecho.y, 0.0, 1.0)
		rumbo = rumbo * 0.6 + agua.corriente()
		velocity.y = lerpf(velocity.y, sube * 3.0 + (hundido - 0.25) * 1.6, 1.0 - exp(-4.0 * delta))
		# al empujar contra la orilla se sale del agua
		if is_on_wall() and lado != Vector2.ZERO:
			velocity.y = 3.5
	else:
		velocity += get_gravity() * delta
		if is_on_floor() and sube > 0.0:
			velocity.y = SALTO
	velocity.x = lerpf(velocity.x, rumbo.x, firme)
	velocity.z = lerpf(velocity.z, rumbo.z, firme)
	_subir_escalon(delta)
	move_and_slide()
	if is_on_floor():
		_balanceo += Vector2(velocity.x, velocity.z).length() * delta * 1.7
	ojos.position.y = 1.62 + sin(_balanceo) * 0.025
	if global_position.y < -40.0:
		global_position = Vector3(0, 30, 0)


# Escalones y umbrales de las casas: si hay sitio un poco más arriba, sube.
func _subir_escalon(delta: float) -> void:
	var avance := Vector3(velocity.x, 0, velocity.z) * delta
	if not is_on_floor() or avance.length() < 0.005:
		return
	var alto := Vector3.UP * 0.42
	if not test_move(global_transform, avance) or test_move(global_transform, alto):
		return
	var arriba := global_transform.translated(alto)
	if not test_move(arriba, avance.normalized() * 0.18):
		var c := KinematicCollision3D.new()
		var destino := arriba.translated(avance.normalized() * 0.18)
		if test_move(destino, -alto, c) and c.get_normal().y > 0.7:
			global_position.y += (alto + c.get_travel()).y + 0.01


func lanzar() -> void:
	var b := RigidBody3D.new()
	b.mass = 0.6
	b.continuous_cd = true
	var forma := CollisionShape3D.new()
	forma.shape = SphereShape3D.new()
	forma.shape.radius = 0.28
	b.add_child(forma)
	var m := MeshInstance3D.new()
	m.mesh = SphereMesh.new()
	m.mesh.radius = 0.28
	m.mesh.height = 0.56
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = _gajos(Color.from_hsv(randf(), 0.7, 0.95))
	mat.roughness = 0.4
	m.material_override = mat
	b.add_child(m)
	b.physics_material_override = PhysicsMaterial.new()
	b.physics_material_override.bounce = 0.65
	get_parent().add_child(b)
	b.global_position = ojos.global_position - ojos.global_basis.z * 0.9
	b.linear_velocity = velocity - ojos.global_basis.z * 14.0 + Vector3.UP * 2.0
	b.angular_velocity = Vector3(randf(), randf(), randf()) * 6.0
	_pelotas.append(b)
	if _pelotas.size() > 25:
		_pelotas.pop_front().queue_free()


func _gajos(c: Color) -> Texture2D:
	var img := Image.create_empty(6, 1, false, Image.FORMAT_RGB8)
	for i in 6:
		img.set_pixel(i, 0, Color.WHITE if i % 2 == 0 else c)
	return ImageTexture.create_from_image(img)
