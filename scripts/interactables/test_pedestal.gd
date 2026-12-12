extends Interactable
## Pedestal de prueba: cuenta las activaciones, muestra un mensaje
## y hace "latir" el cristal que flota encima.

## Velocidad de giro del cristal (radianes por segundo).
@export var crystal_spin_speed: float = 0.8

## Cristal decorativo (hijo opcional llamado "Crystal").
@onready var _crystal: Node3D = get_node_or_null(^"Crystal")

var _activation_count: int = 0
var _pulse_tween: Tween


func _ready() -> void:
	# Sin cristal no hay nada que animar: desactivamos _process para ahorrar CPU.
	set_process(_crystal != null)


func _process(delta: float) -> void:
	_crystal.rotate_y(crystal_spin_speed * delta)


func _on_interact(_interactor: Node) -> void:
	_activation_count += 1
	var times := "vez" if _activation_count == 1 else "veces"
	var message := "El pedestal antiguo resuena en la oscuridad... (activado %d %s)" % [_activation_count, times]
	print("[TestPedestal] ", message)
	EventBus.notification_requested.emit(message, message_duration)
	_pulse_crystal()


## Pequeña animación de escala para dar respuesta visual.
func _pulse_crystal() -> void:
	if _crystal == null:
		return
	if _pulse_tween and _pulse_tween.is_valid():
		_pulse_tween.kill()
	_crystal.scale = Vector3.ONE
	_pulse_tween = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	_pulse_tween.tween_property(_crystal, "scale", Vector3.ONE * 1.4, 0.08)
	_pulse_tween.tween_property(_crystal, "scale", Vector3.ONE, 0.35)
