class_name Zona
extends Area3D
## Avisa al nivel cuando entra el jugador. Sirve para sustos y para cambiar de ambiente.

@export var suceso := ""
@export var una_vez := true

signal entrado(suceso: String)
signal salido(suceso: String)


func _ready() -> void:
	collision_layer = 0
	collision_mask = 2
	body_entered.connect(func(c: Node3D) -> void:
		if c is Jugador:
			entrado.emit(suceso)
			if una_vez:
				set_deferred("monitoring", false))
	body_exited.connect(func(c: Node3D) -> void:
		if c is Jugador:
			salido.emit(suceso))
