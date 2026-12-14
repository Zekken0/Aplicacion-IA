class_name LootTable
extends RefCounted
## Reparto de botín al morir un enemigo.
##
## Cada enemigo tiene en su Inspector (grupo "Botín") la probabilidad de soltar una
## poción y la de soltar una pieza de equipo. La pieza se elige por rareza: las
## comunes salen mucho más que las raras, y la ultra rara casi nunca.

const POTION_ID := "pocion_sangre"
const ELIXIR_ID := "elixir_abisal"
## Probabilidad del elixir, relativa a la de la poción (0.15 = 15 % de ella).
const ELIXIR_FACTOR := 0.15

## Peso de cada rareza al elegir una pieza de equipo.
const RARITY_WEIGHTS := {
	ItemData.Rarity.COMMON: 50.0,
	ItemData.Rarity.UNCOMMON: 30.0,
	ItemData.Rarity.RARE: 14.0,
	ItemData.Rarity.EPIC: 5.0,
	ItemData.Rarity.ULTRA_RARE: 1.0,
}


## Tira los dados y deja en el suelo lo que toque.
## [param rarity_boost]: 0 = normal; más alto = más fácil que salgan rarezas altas (jefe).
static func roll(origin: Node3D, potion_chance: float, gear_chance: float, rarity_boost: float = 0.0) -> void:
	if origin == null or not origin.is_inside_tree():
		return
	var inventory := inventory_manager()
	var catalog: ItemCatalog = inventory.get("catalog") if inventory else null
	if catalog == null:
		return
	var drops: Array[ItemInstance] = []
	# Competencia Suerte.
	var progreso := (Engine.get_main_loop() as SceneTree).root.get_node_or_null(^"Progreso")
	if progreso:
		var luck: float = progreso.loot_mult()
		potion_chance = minf(potion_chance * luck, 1.0)
		gear_chance = minf(gear_chance * luck, 1.0)
	if randf() < potion_chance:
		var potion := catalog.find_item(POTION_ID)
		if potion:
			drops.append(ItemInstance.create(potion))
	if randf() < potion_chance * ELIXIR_FACTOR:
		var elixir := catalog.find_item(ELIXIR_ID)
		if elixir:
			drops.append(ItemInstance.create(elixir))
	if randf() < gear_chance:
		var gear := pick_gear(catalog, rarity_boost)
		if gear:
			drops.append(ItemInstance.create(gear, -1, snappedf(randf_range(0.0, 0.08), 0.01)))
	for i in drops.size():
		var angle := randf() * TAU
		var offset := Vector3(cos(angle), 0.0, sin(angle)) * randf_range(0.4, 1.0)
		LootDrop.spawn(drops[i], origin.global_position + offset)
		Registro.note("Botín: %s" % drops[i].get_display_name())


## El Autoload InventoryManager (buscado en el árbol para no depender de él al compilar).
static func inventory_manager() -> Node:
	var tree := Engine.get_main_loop() as SceneTree
	return tree.root.get_node_or_null(^"InventoryManager") if tree else null


## Elige una pieza de equipo al azar, ponderada por rareza.
static func pick_gear(catalog: ItemCatalog, rarity_boost: float = 0.0) -> ItemData:
	var pool: Array[ItemData] = []
	var weights: Array[float] = []
	var total := 0.0
	for data in catalog.items:
		if data == null or data.is_consumable() or data.item_class == ItemData.ItemClass.NONE:
			continue
		var w: float = RARITY_WEIGHTS.get(data.rarity, 1.0) * (1.0 + rarity_boost * float(data.rarity))
		# Repartir el peso de la rareza entre los objetos que la comparten.
		w /= float(_count_rarity(catalog, data.rarity))
		pool.append(data)
		weights.append(w)
		total += w
	if pool.is_empty():
		return null
	var r := randf() * total
	for i in pool.size():
		r -= weights[i]
		if r <= 0.0:
			return pool[i]
	return pool[pool.size() - 1]


static func _count_rarity(catalog: ItemCatalog, rarity: ItemData.Rarity) -> int:
	var n := 0
	for data in catalog.items:
		if data and not data.is_consumable() and data.item_class != ItemData.ItemClass.NONE and data.rarity == rarity:
			n += 1
	return maxi(n, 1)
