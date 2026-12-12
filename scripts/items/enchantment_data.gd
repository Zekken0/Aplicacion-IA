class_name EnchantmentData
extends Resource
## Un encantamiento que se incrusta en una ranura de un objeto.
##
## Regla estricta: solo puede ir en objetos de su misma clase ([member allowed_class]).
## Un encantamiento de espada nunca entra en un casco, y viceversa.

@export var id: String = ""
@export var display_name: String = ""
## Clase de objeto que lo admite.
@export var allowed_class: ItemData.ItemClass = ItemData.ItemClass.SWORD
## Nivel del encantamiento (1 a 3).
@export_range(1, 3, 1) var tier: int = 1

@export_group("Bonificaciones")
@export var bonus_damage: float = 0.0
@export var bonus_armor: float = 0.0
## Se suma en proporción: 0.1 = +10 % de velocidad de ataque.
@export var bonus_attack_speed: float = 0.0
## Se suma a la probabilidad de crítico: 0.05 = +5 %.
@export var bonus_crit_chance: float = 0.0
## Multiplica el gasto de estamina: 0.9 = un 10 % menos. 1.0 = sin efecto.
@export var bonus_stamina_cost_mult: float = 1.0
## Efecto especial: "bleed" (sangrado), "frost_chill" (escarcha), "lifesteal"
## (robo de vida)... Vacío = ninguno.
@export var special_effect_id: String = ""

@export_multiline var description: String = ""


const TIER_NUMERALS := ["", "I", "II", "III"]
const EFFECT_NAMES := {
	"bleed": "Sangrado", "frost_chill": "Escarcha", "lifesteal": "Robo de vida",
	"thorns": "Espinas", "fortitude": "Entereza",
}


func get_tier_numeral() -> String:
	return TIER_NUMERALS[clampi(tier, 0, 3)]


static func effect_display_name(effect_id: String) -> String:
	return EFFECT_NAMES.get(effect_id, effect_id.capitalize())
