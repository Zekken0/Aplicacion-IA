extends Interactable
## Pedestal antiguo: al tocarlo (E) te devuelve toda la vida y la estamina,
## hace "latir" el cristal que flota encima y abre el Altar de las Competencias,
## donde se gastan los puntos ganados al subir de nivel.

## Vida que recupera cada vez que lo tocas (0 = toda).
@export var heal_amount: float = 0.0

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


func _on_interact(interactor: Node) -> void:
	_activation_count += 1
	var message := "El pedestal resuena y una calidez te recorre el cuerpo."
	var health: HealthComponent = null
	if interactor:
		health = interactor.get("health") as HealthComponent
	if health and not health.is_dead():
		var missing := health.max_health - health.current_health
		if missing <= 0.01:
			message = "El pedestal resuena. Ya estás en plena forma."
		else:
			health.heal(missing if heal_amount <= 0.0 else heal_amount)
			message = "El pedestal te devuelve las fuerzas (+%d de vida)." % roundi(minf(missing, heal_amount) if heal_amount > 0.0 else missing)
	if interactor and "stamina" in interactor and "max_stamina" in interactor:
		interactor.set("stamina", interactor.get("max_stamina"))
	Registro.note("Pedestal: curación")
	EventBus.notification_requested.emit(message, message_duration)
	_pulse_crystal()
	# Abrir el altar un instante después, para que se vea el destello.
	get_tree().create_timer(0.25).timeout.connect(func() -> void:
		CompetenciasPanel.open_panel(get_tree()))
	var p := (_crystal as Node3D).global_position if _crystal is Node3D else global_position + Vector3.UP * 1.2
	Vfx.spawn(&"magic", p, Vector3.ZERO)
	Sfx.play_at(&"magic_chime", p)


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
