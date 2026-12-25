extends Light3D
## Luz que falla: parpadeos sueltos y, a veces, un apagón corto.

## Cuánto baja en los parpadeos.
@export var corte := 0.15
@export var cada := Vector2(0.4, 5.0)
## Malla o material que brilla con ella (opcional).
@export var brillo: NodePath

var _base := 1.0
var _falta := 1.0
var encendida := true


func _ready() -> void:
	_base = light_energy
	_falta = randf_range(cada.x, cada.y)


func _process(dt: float) -> void:
	_falta -= dt
	if not encendida:
		light_energy = 0.0
	elif _falta < 0.0:
		light_energy = _base * (corte if randf() < 0.6 else 1.0)
		if _falta < -0.35 or randf() < 0.06:
			light_energy = _base
			_falta = randf_range(cada.x, cada.y)
