class_name ItemCatalog
extends Resource
## Lista de todos los objetos y encantamientos del juego (res://resources/catalog/).
## Para añadir uno nuevo: crea su .tres y arrástralo a la lista correspondiente.

@export var items: Array[ItemData] = []
@export var enchantments: Array[EnchantmentData] = []


func find_item(item_id: String) -> ItemData:
	for item in items:
		if item != null and item.id == item_id:
			return item
	return null


func find_enchantment(enchant_id: String) -> EnchantmentData:
	for ench in enchantments:
		if ench != null and ench.id == enchant_id:
			return ench
	return null
