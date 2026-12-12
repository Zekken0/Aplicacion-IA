class_name HealthComponent
extends Node
## Componente de vida reutilizable (jugador, jefes, enemigos, objetos destruibles).
##
## No usa _process: solo trabaja cuando recibe daño o curación.

signal health_changed(current: float, maximum: float)
signal damaged(amount: float, source: Node)
signal died

@export var max_health: float = 100.0
## Segundos de invulnerabilidad tras recibir un golpe (0 = ninguno).
@export var invulnerability_time: float = 0.0

var current_health: float = 0.0
var _last_hit_time: float = -1000.0


func _ready() -> void:
	current_health = max_health


func is_dead() -> bool:
	return current_health <= 0.0


func get_ratio() -> float:
	return current_health / max_health if max_health > 0.0 else 0.0


## Aplica daño y devuelve la cantidad realmente aplicada.
func take_damage(amount: float, source: Node = null) -> float:
	if is_dead() or amount <= 0.0:
		return 0.0
	var now := Time.get_ticks_msec() / 1000.0
	if invulnerability_time > 0.0 and now - _last_hit_time < invulnerability_time:
		return 0.0
	_last_hit_time = now

	var applied := minf(amount, current_health)
	current_health -= applied
	damaged.emit(applied, source)
	health_changed.emit(current_health, max_health)
	if is_dead():
		died.emit()
	return applied


func heal(amount: float) -> void:
	if is_dead() or amount <= 0.0:
		return
	current_health = minf(current_health + amount, max_health)
	health_changed.emit(current_health, max_health)


## Restaura la vida al máximo (reapariciones, reinicio de combate).
func reset() -> void:
	current_health = max_health
	_last_hit_time = -1000.0
	health_changed.emit(current_health, max_health)
