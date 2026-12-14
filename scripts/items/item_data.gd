class_name ItemData
extends Resource
## Definición de un objeto equipable (espada, pieza de armadura o escudo).
##
## Es la "plantilla" que se edita en el Inspector. Cada objeto concreto que tiene el
## jugador es un [ItemInstance], que apunta a uno de estos y guarda sus encantamientos.

## A qué ranura de equipo va el objeto. Los encantamientos solo se incrustan o
## transfieren entre objetos de la MISMA clase.
## CONSUMABLE: pociones y similares (no se equipan; se usan desde la mochila).
enum ItemClass { NONE, SWORD, HELMET, CHESTPLATE, GLOVES, BOOTS, SHIELD, CONSUMABLE }
enum SwordCategory { NONE, SHORT_SWORD, LONGSWORD, GREATSWORD, RAPIER, CURSED_BLADE }
enum Rarity { COMMON, UNCOMMON, RARE, EPIC, ULTRA_RARE }

## Identificador único (sin espacios). Sirve para buscarlo en el catálogo.
@export var id: String = ""
@export var display_name: String = ""
@export var item_class: ItemClass = ItemClass.NONE
## Solo para espadas.
@export var sword_category: SwordCategory = SwordCategory.NONE
@export var rarity: Rarity = Rarity.COMMON
## Icono opcional. Si está vacío, la interfaz dibuja una silueta según la clase,
## tintada con el color de la rareza.
@export var icon: Texture2D

@export_group("Estadísticas base")
@export var base_damage: float = 0.0
@export var base_armor: float = 0.0
## Golpes por segundo relativos (1.0 = normal, 1.2 = un 20 % más rápido).
@export var base_attack_speed: float = 1.0
## Probabilidad de crítico (0.05 = 5 %).
@export_range(0.0, 1.0, 0.01) var base_crit_chance: float = 0.05
## Ranuras de encantamiento que puede llegar a tener.
@export_range(0, 4, 1) var max_enchant_slots: int = 0

@export_group("Consumible")
## Vida que recupera al usarlo (solo consumibles).
@export var heal_amount: float = 0.0
## Estamina que recupera al usarlo (solo consumibles).
@export var stamina_amount: float = 0.0
## Cuántas unidades caben en una misma casilla de la mochila.
@export_range(1, 99, 1) var max_stack: int = 1

@export_group("Texto")
## Habilidad especial (vacío = no tiene).
@export var ability_title: String = ""
@export_multiline var ability_description: String = ""
@export_multiline var lore_text: String = ""


const CLASS_NAMES := {
	ItemClass.NONE: "Objeto", ItemClass.SWORD: "Espada", ItemClass.HELMET: "Casco",
	ItemClass.CHESTPLATE: "Coraza", ItemClass.GLOVES: "Guanteletes", ItemClass.BOOTS: "Botas",
	ItemClass.SHIELD: "Escudo", ItemClass.CONSUMABLE: "Consumible",
}
const CATEGORY_NAMES := {
	SwordCategory.NONE: "", SwordCategory.SHORT_SWORD: "Espada corta",
	SwordCategory.LONGSWORD: "Espada larga", SwordCategory.GREATSWORD: "Mandoble",
	SwordCategory.RAPIER: "Estoque", SwordCategory.CURSED_BLADE: "Hoja maldita",
}
const RARITY_NAMES := {
	Rarity.COMMON: "Común", Rarity.UNCOMMON: "Poco común", Rarity.RARE: "Rara",
	Rarity.EPIC: "Épica", Rarity.ULTRA_RARE: "Ultra rara",
}
## Colores de rareza (estilo clásico de RPG, algo apagados para el tono oscuro).
const RARITY_COLORS := {
	Rarity.COMMON: Color(0.66, 0.64, 0.6),
	Rarity.UNCOMMON: Color(0.36, 0.78, 0.32),
	Rarity.RARE: Color(0.3, 0.55, 0.95),
	Rarity.EPIC: Color(0.68, 0.38, 0.92),
	Rarity.ULTRA_RARE: Color(0.95, 0.72, 0.22),
}
## Segundo color de la Ultra rara (degradado dorado/carmesí).
const ULTRA_RARE_ACCENT := Color(0.78, 0.12, 0.12)


static func class_display_name(item_class: ItemClass) -> String:
	return CLASS_NAMES.get(item_class, "Objeto")


static func rarity_color(value: Rarity) -> Color:
	return RARITY_COLORS.get(value, Color.WHITE)


func get_rarity_color() -> Color:
	return rarity_color(rarity)


func get_rarity_name() -> String:
	return RARITY_NAMES.get(rarity, "")


func get_class_name() -> String:
	return class_display_name(item_class)


func is_consumable() -> bool:
	return item_class == ItemClass.CONSUMABLE


func get_category_name() -> String:
	return CATEGORY_NAMES.get(sword_category, "")
