extends Node
## Niveles, experiencia y competencias del jugador (Autoload "Progreso").
##
## - Cada monstruo y el jefe dan experiencia al morir ([method add_xp]).
## - Al subir de nivel se ganan [constant POINTS_PER_LEVEL] puntos de competencia,
##   que se acumulan aunque no se gasten.
## - Los puntos se gastan en el pedestal de la aldea ([method apply_ranks]).
## - Las competencias suben las estadísticas: el InventoryManager las suma a las del
##   equipo al recalcular, y el jugador las recibe en apply_equipment_stats.
##
## También guarda los avances del mundo que se conservan en la partida guardada
## (por ejemplo, si las oleadas de la cueva ya se superaron).

signal xp_changed(level: int, xp: float, needed: float)
signal leveled_up(level: int, points: int)
signal points_changed(points: int)
signal competencias_changed

const MAX_LEVEL := 50
const POINTS_PER_LEVEL := 2
## Rango máximo de cada competencia.
const MAX_RANK := 25

## Competencias: id -> datos. [code]per_rank[/code] es lo que suma cada punto.
## [code]format[/code] indica cómo se muestra el valor (ver [method format_bonus]).
const COMPETENCIAS := {
	"salud": {"name": "Salud", "desc": "Vida máxima", "per_rank": 8.0, "format": "flat"},
	"armadura": {"name": "Armadura", "desc": "Armadura (reduce el daño recibido)", "per_rank": 2.0, "format": "flat"},
	"destreza": {"name": "Destreza", "desc": "Probabilidad de parada y velocidad al moverte", "per_rank": 0.015, "format": "percent"},
	"estamina": {"name": "Estamina", "desc": "Estamina máxima", "per_rank": 8.0, "format": "flat"},
	"fuerza": {"name": "Fuerza", "desc": "Daño de cada golpe", "per_rank": 1.5, "format": "flat"},
	"critico": {"name": "Crítico", "desc": "Probabilidad de golpe crítico", "per_rank": 0.01, "format": "percent"},
	"suerte": {"name": "Suerte", "desc": "Probabilidad de que los monstruos suelten botín", "per_rank": 0.04, "format": "percent"},
	"velocidad": {"name": "Velocidad de ataque", "desc": "Rapidez de tus golpes", "per_rank": 0.02, "format": "percent"},
}
## Orden en que se muestran.
const ORDER: Array[String] = ["salud", "armadura", "destreza", "estamina", "fuerza", "critico", "suerte", "velocidad"]

var level: int = 1
var xp: float = 0.0
var points: int = 0
## id -> rango (int).
var ranks: Dictionary = {}
## Avances del mundo (id -> valor) que se guardan con la partida.
var world_flags: Dictionary = {}


func _ready() -> void:
	reset()


## Partida nueva: nivel 1, sin puntos ni competencias.
func reset() -> void:
	level = 1
	xp = 0.0
	points = 0
	ranks.clear()
	for id in ORDER:
		ranks[id] = 0
	world_flags.clear()
	_notify_all()


## Experiencia necesaria para pasar del nivel [param lvl] al siguiente.
func xp_needed(lvl: int = level) -> float:
	return roundf(80.0 * pow(float(lvl), 1.4))


func add_xp(amount: float, at: Vector3 = Vector3.INF) -> void:
	if amount <= 0.0 or level >= MAX_LEVEL:
		return
	xp += amount
	if at != Vector3.INF:
		EventBus.xp_gained.emit(amount, at)
	var gained := 0
	while level < MAX_LEVEL and xp >= xp_needed():
		xp -= xp_needed()
		level += 1
		points += POINTS_PER_LEVEL
		gained += 1
	if level >= MAX_LEVEL:
		xp = 0.0
	xp_changed.emit(level, xp, xp_needed())
	if gained > 0:
		Registro.note("Nivel %d (puntos sin gastar: %d)" % [level, points])
		leveled_up.emit(level, points)
		points_changed.emit(points)


func get_rank(id: String) -> int:
	return int(ranks.get(id, 0))


## Bonificación total de una competencia (rango × lo que da cada punto).
func bonus(id: String) -> float:
	var def: Dictionary = COMPETENCIAS.get(id, {})
	return float(get_rank(id)) * float(def.get("per_rank", 0.0))


## Texto de una bonificación: "+16" o "+3 %".
func format_bonus(id: String, value: float) -> String:
	var def: Dictionary = COMPETENCIAS.get(id, {})
	if def.get("format", "flat") == "percent":
		return "+%s %%" % _trim(value * 100.0)
	return "+%s" % _trim(value)


func _trim(v: float) -> String:
	return str(roundi(v)) if is_equal_approx(v, roundf(v)) else "%.1f" % v


## Reparte puntos (id -> cuántos rangos añadir). Devuelve false si no hay puntos
## suficientes o algún rango se pasa del máximo (y entonces no cambia nada).
func apply_ranks(changes: Dictionary) -> bool:
	var total := 0
	for id in changes:
		var add := int(changes[id])
		if add < 0 or not COMPETENCIAS.has(id) or get_rank(id) + add > MAX_RANK:
			return false
		total += add
	if total == 0:
		return true
	if total > points:
		return false
	for id in changes:
		ranks[id] = get_rank(id) + int(changes[id])
	points -= total
	Registro.note("Competencias: %s" % str(changes))
	points_changed.emit(points)
	competencias_changed.emit()
	_recalculate()
	return true


## Estadísticas extra que el inventario suma a las del equipo.
func stat_bonuses() -> Dictionary:
	return {
		"max_health": bonus("salud"),
		"armor": bonus("armadura"),
		"parry": bonus("destreza"),
		"move_speed_mult": 1.0 + bonus("destreza") * 0.67,
		"max_stamina": bonus("estamina"),
		"damage": bonus("fuerza"),
		"crit": bonus("critico"),
		"loot_mult": 1.0 + bonus("suerte"),
		"attack_speed_mult": 1.0 + bonus("velocidad"),
	}


## Multiplicador de la probabilidad de botín (competencia Suerte).
func loot_mult() -> float:
	return 1.0 + bonus("suerte")


# ---------------------------------------------------------------------------
# Guardado
# ---------------------------------------------------------------------------

func to_dict() -> Dictionary:
	return {"level": level, "xp": xp, "points": points, "ranks": ranks.duplicate(),
			"world_flags": world_flags.duplicate()}


func from_dict(d: Dictionary) -> void:
	reset()
	level = clampi(int(d.get("level", 1)), 1, MAX_LEVEL)
	xp = maxf(float(d.get("xp", 0.0)), 0.0)
	points = maxi(int(d.get("points", 0)), 0)
	var saved: Dictionary = d.get("ranks", {})
	for id in ORDER:
		ranks[id] = clampi(int(saved.get(id, 0)), 0, MAX_RANK)
	world_flags = (d.get("world_flags", {}) as Dictionary).duplicate()
	_notify_all()


func _notify_all() -> void:
	xp_changed.emit(level, xp, xp_needed())
	points_changed.emit(points)
	competencias_changed.emit()
	_recalculate()


func _recalculate() -> void:
	var inventory := get_node_or_null(^"/root/InventoryManager")
	# Al arrancar, el inventario aún no está listo: él mismo recalculará en su _ready.
	if inventory and inventory.is_node_ready() and inventory.has_method("recalculate_stats"):
		inventory.recalculate_stats()
