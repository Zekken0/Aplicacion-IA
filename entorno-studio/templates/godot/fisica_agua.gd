class_name FisicaAgua
extends Area3D
## Hace flotar los RigidBody3D y los arrastra con la corriente (también caen por la cascada).
## Para tu personaje usa altura_en() y corriente_en(), por ejemplo:
##     velocity += agua.corriente_en(global_position) * delta

@export var datos: DatosAgua
## 1 = queda justo sumergido. Más = flota más alto.
@export var flotacion := 1.6
@export var arrastre := 2.0


func altura_en(punto: Vector3) -> float:
	var y := datos.altura(to_local(punto))
	return y if y < -9999.0 else to_global(Vector3(0.0, y, 0.0)).y


func corriente_en(punto: Vector3) -> Vector3:
	return global_basis * datos.velocidad(to_local(punto))


func _physics_process(_delta: float) -> void:
	var g: float = ProjectSettings.get_setting("physics/3d/default_gravity")
	for body in get_overlapping_bodies():
		var b := body as RigidBody3D
		if b == null:
			continue
		var y := altura_en(b.global_position)
		if y < -9999.0:
			continue
		var r := _medio_alto(b)
		var hundido := clampf((y - (b.global_position.y - r)) / (2.0 * r), 0.0, 1.0)
		if hundido <= 0.0:
			continue
		if b.sleeping:
			b.sleeping = false
		b.apply_central_force(Vector3.UP * b.mass * g * flotacion * hundido)
		var roce := corriente_en(b.global_position) - b.linear_velocity
		b.apply_central_force(roce * b.mass * arrastre * hundido)
		b.apply_torque(-b.angular_velocity * b.mass * r * r * hundido)


func _medio_alto(b: RigidBody3D) -> float:
	if b.has_meta(&"medio_alto"):
		return b.get_meta(&"medio_alto")
	var r := 0.5
	for c in b.get_children():
		if c is CollisionShape3D and c.shape:
			r = maxf(c.shape.get_debug_mesh().get_aabb().size.y * 0.5, 0.05)
			break
	b.set_meta(&"medio_alto", r)
	return r
