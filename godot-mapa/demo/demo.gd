extends Node3D
## Mueve un personaje rojo para comprobar que el mapa se actualiza.

@onready var _personaje: Node3D = $Personaje
var _tiempo := 0.0


func _process(delta: float) -> void:
	_tiempo += delta
	_personaje.position = Vector3(cos(_tiempo) * 14.0, 1.5, sin(_tiempo) * 9.0)
