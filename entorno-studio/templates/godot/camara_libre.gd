extends Camera3D
## Cámara de la demo: botón derecho para mirar, WASD + Q/E para moverse, Mayús para ir rápido.

@export var velocidad := 12.0


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		rotation.y -= e.relative.x * 0.004
		rotation.x = clampf(rotation.x - e.relative.y * 0.004, -1.5, 1.5)


func _process(delta: float) -> void:
	var d := Vector3(
		float(Input.is_key_pressed(KEY_D)) - float(Input.is_key_pressed(KEY_A)),
		float(Input.is_key_pressed(KEY_E)) - float(Input.is_key_pressed(KEY_Q)),
		float(Input.is_key_pressed(KEY_S)) - float(Input.is_key_pressed(KEY_W)))
	var v := velocidad * (4.0 if Input.is_key_pressed(KEY_SHIFT) else 1.0)
	global_position += global_basis * d.normalized() * v * delta
