class_name ItemInstance
extends Resource
## Un objeto concreto que tiene el jugador: apunta a su [ItemData] y guarda los
## encantamientos incrustados y las ranuras desbloqueadas.

@export var base_data: ItemData
## Ranuras de encantamiento abiertas (nunca más que base_data.max_enchant_slots).
@export var unlocked_slots: int = 0
@export var enchantments: Array[EnchantmentData] = []
## Pequeña variación al caer como botín (0.05 = +5 % a daño y armadura).
@export var instance_power_bonus: float = 0.0
## Unidades apiladas en la casilla (pociones). Los equipables siempre son 1.
@export var count: int = 1


## Crea una instancia lista para usar a partir de una plantilla.
static func create(data: ItemData, slots: int = -1, power_bonus: float = 0.0) -> ItemInstance:
	var item := ItemInstance.new()
	item.base_data = data
	var max_slots := data.max_enchant_slots if data else 0
	item.unlocked_slots = max_slots if slots < 0 else clampi(slots, 0, max_slots)
	item.instance_power_bonus = power_bonus
	return item


func is_valid() -> bool:
	return base_data != null


func get_item_class() -> ItemData.ItemClass:
	return base_data.item_class if base_data else ItemData.ItemClass.NONE


func get_display_name() -> String:
	return base_data.display_name if base_data else "???"


func get_free_slots() -> int:
	return maxi(unlocked_slots - enchantments.size(), 0)


## ¿Se puede incrustar [param ench] en este objeto?
func can_add_enchantment(ench: EnchantmentData) -> bool:
	if ench == null or base_data == null:
		return false
	if ench.allowed_class != base_data.item_class:
		return false
	return enchantments.size() < mini(unlocked_slots, base_data.max_enchant_slots)


func add_enchantment(ench: EnchantmentData) -> bool:
	if not can_add_enchantment(ench):
		return false
	enchantments.append(ench)
	emit_changed()
	return true


## Quita y devuelve el encantamiento de la ranura [param index] (null si no existe).
func remove_enchantment_at(index: int) -> EnchantmentData:
	if index < 0 or index >= enchantments.size():
		return null
	var ench: EnchantmentData = enchantments[index]
	enchantments.remove_at(index)
	emit_changed()
	return ench


func _sum(property: StringName) -> float:
	var total := 0.0
	for ench in enchantments:
		if ench != null:
			total += float(ench.get(property))
	return total


func get_total_damage() -> float:
	if base_data == null:
		return 0.0
	return (base_data.base_damage + _sum(&"bonus_damage")) * (1.0 + instance_power_bonus)


func get_total_armor() -> float:
	if base_data == null:
		return 0.0
	return (base_data.base_armor + _sum(&"bonus_armor")) * (1.0 + instance_power_bonus)


func get_total_attack_speed() -> float:
	if base_data == null:
		return 1.0
	return base_data.base_attack_speed * (1.0 + _sum(&"bonus_attack_speed"))


func get_total_crit_chance() -> float:
	if base_data == null:
		return 0.0
	return clampf(base_data.base_crit_chance + _sum(&"bonus_crit_chance"), 0.0, 1.0)


## Producto de los multiplicadores de estamina de sus encantamientos (1.0 = normal).
func get_stamina_cost_mult() -> float:
	var mult := 1.0
	for ench in enchantments:
		if ench != null and ench.bonus_stamina_cost_mult > 0.0:
			mult *= ench.bonus_stamina_cost_mult
	return mult


## Efectos especiales activos de este objeto (sin repetir).
func get_effects() -> PackedStringArray:
	var out := PackedStringArray()
	for ench in enchantments:
		if ench != null and ench.special_effect_id != "" and not out.has(ench.special_effect_id):
			out.append(ench.special_effect_id)
	return out
