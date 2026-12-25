extends OmniLight3D
## Luz de vela: tiembla sin repetirse.

var _base := 1.0
var _t := randf() * 100.0


func _ready() -> void:
	_base = light_energy


func _process(dt: float) -> void:
	_t += dt
	light_energy = _base * (0.82 + 0.13 * sin(_t * 9.1) * sin(_t * 5.3) + 0.10 * sin(_t * 23.0) * sin(_t * 1.7))
