extends Node
## Inventario y equipo del jugador (Autoload "InventoryManager").
##
## - Mochila de [constant BACKPACK_SIZE] ranuras (6x5) con null en los huecos.
## - Equipo: una ranura por clase (espada, casco, coraza, guantes, botas, escudo).
## - Calcula las estadísticas totales y se las pasa al jugador
##   (método apply_equipment_stats del Player, si existe).
## - Transfiere encantamientos entre objetos de la misma clase.
##
## La interfaz ([InventoryUI]) solo llama a estos métodos y escucha las señales.

signal inventory_changed
signal equipment_changed
signal stats_recalculated(total_stats: Dictionary)
signal inventory_toggled(is_open: bool)

const BACKPACK_COLUMNS := 6
const BACKPACK_ROWS := 5
const BACKPACK_SIZE := BACKPACK_COLUMNS * BACKPACK_ROWS
## Ranuras de equipo, en el orden en que se muestran.
const EQUIP_SLOTS: Array[ItemData.ItemClass] = [
	ItemData.ItemClass.HELMET, ItemData.ItemClass.CHESTPLATE, ItemData.ItemClass.GLOVES,
	ItemData.ItemClass.BOOTS, ItemData.ItemClass.SWORD, ItemData.ItemClass.SHIELD,
]
const CATALOG_PATH := "res://resources/catalog/catalog.tres"
## Daño sin espada (puñetazo).
const UNARMED_DAMAGE := 5.0

## Equipo inicial: [id del objeto, ¿equipado?].
const STARTING_KIT := [["espada_viajero", true], ["escudo_roble", true], ["cota_ennegrecida", false],
		["botas_peregrino", false]]
## Pociones con las que empieza el jugador.
const STARTING_POTIONS := 2
const POTION_ID := "pocion_sangre"
const ELIXIR_ID := "elixir_abisal"

var backpack: Array[ItemInstance] = []
## ItemData.ItemClass -> ItemInstance (o null).
var equipped: Dictionary = {}
var catalog: ItemCatalog
var is_open := false

var _stats: Dictionary = {}


func _ready() -> void:
	backpack.resize(BACKPACK_SIZE)
	for slot in EQUIP_SLOTS:
		equipped[slot] = null
	if ResourceLoader.exists(CATALOG_PATH):
		catalog = load(CATALOG_PATH) as ItemCatalog
	if catalog == null:
		push_warning("[Inventario] No se encuentra el catálogo en %s." % CATALOG_PATH)
	_give_starting_kit()
	recalculate_stats()


## Partida nueva (desde la pantalla de título): vacía la mochila y el equipo y
## vuelve a dar el equipo inicial.
func new_game() -> void:
	is_open = false
	backpack.clear()
	backpack.resize(BACKPACK_SIZE)
	for slot in EQUIP_SLOTS:
		equipped[slot] = null
	_give_starting_kit()
	recalculate_stats()
	inventory_changed.emit()
	equipment_changed.emit()


func _give_starting_kit() -> void:
	if catalog == null:
		return
	for entry in STARTING_KIT:
		var data := catalog.find_item(entry[0])
		if data == null:
			continue
		var item := ItemInstance.create(data)
		if entry[1]:
			equipped[data.item_class] = item
		else:
			add_item(item)
	var potion := catalog.find_item(POTION_ID)
	if potion:
		var stack := ItemInstance.create(potion)
		stack.count = STARTING_POTIONS
		add_item(stack)


# ---------------------------------------------------------------------------
# Mochila
# ---------------------------------------------------------------------------

func get_item_at(index: int) -> ItemInstance:
	if index < 0 or index >= backpack.size():
		return null
	return backpack[index]


func get_free_index() -> int:
	return backpack.find(null)


## Añade el objeto al primer hueco libre. false si la mochila está llena.
func add_item(item: ItemInstance) -> bool:
	if item == null or not item.is_valid():
		return false
	# Los consumibles se apilan con los iguales que ya haya.
	if item.base_data.max_stack > 1:
		for other in backpack:
			if item.count <= 0:
				break
			if other and other.base_data == item.base_data and other.count < item.base_data.max_stack:
				var moved := mini(item.count, item.base_data.max_stack - other.count)
				other.count += moved
				item.count -= moved
		if item.count <= 0:
			inventory_changed.emit()
			return true
	var index := get_free_index()
	if index < 0:
		EventBus.notification_requested.emit("Mochila llena", 1.2)
		return false
	backpack[index] = item
	inventory_changed.emit()
	return true


## Quita y devuelve el objeto de la ranura [param index] (null si estaba vacía).
func remove_item_at(index: int) -> ItemInstance:
	var item := get_item_at(index)
	if item == null:
		return null
	backpack[index] = null
	inventory_changed.emit()
	return item


func swap_backpack_slots(from_idx: int, to_idx: int) -> void:
	Registro.note("Inventario: mover %d -> %d" % [from_idx, to_idx])
	if from_idx == to_idx or from_idx < 0 or to_idx < 0 \
			or from_idx >= backpack.size() or to_idx >= backpack.size():
		return
	var tmp := backpack[from_idx]
	backpack[from_idx] = backpack[to_idx]
	backpack[to_idx] = tmp
	inventory_changed.emit()


# ---------------------------------------------------------------------------
# Equipo
# ---------------------------------------------------------------------------

func get_equipped(item_class: ItemData.ItemClass) -> ItemInstance:
	return equipped.get(item_class)


## Equipa el objeto de la mochila en su ranura. Lo que hubiera equipado vuelve a la
## mochila, al mismo hueco.
func equip_from_backpack(backpack_idx: int) -> bool:
	Registro.note("Inventario: equipar desde %d" % backpack_idx)
	var item := get_item_at(backpack_idx)
	if item == null or not equipped.has(item.get_item_class()):
		return false
	var slot := item.get_item_class()
	var previous: ItemInstance = equipped[slot]
	equipped[slot] = item
	backpack[backpack_idx] = previous
	inventory_changed.emit()
	_on_equipment_changed()
	return true


## Quita lo que haya en la ranura y lo guarda en la mochila (primer hueco libre).
func unequip_slot(item_class: ItemData.ItemClass) -> bool:
	Registro.note("Inventario: desequipar %d" % item_class)
	return unequip_to(item_class, -1)


## Como [method unequip_slot] pero al hueco [param backpack_idx]. Si ese hueco tiene
## un objeto de la misma clase, se intercambian (se equipa ese).
func unequip_to(item_class: ItemData.ItemClass, backpack_idx: int) -> bool:
	var item: ItemInstance = equipped.get(item_class)
	if item == null:
		return false
	if backpack_idx < 0:
		backpack_idx = get_free_index()
		if backpack_idx < 0:
			EventBus.notification_requested.emit("Mochila llena", 1.2)
			return false
	var target := get_item_at(backpack_idx)
	if target != null:
		if target.get_item_class() != item_class:
			return false
		return equip_from_backpack(backpack_idx)
	backpack[backpack_idx] = item
	equipped[item_class] = null
	inventory_changed.emit()
	_on_equipment_changed()
	return true


func _on_equipment_changed() -> void:
	equipment_changed.emit()
	recalculate_stats()


# ---------------------------------------------------------------------------
# Encantamientos
# ---------------------------------------------------------------------------

## Pasa el encantamiento [param enchant_index] de [param source_item] a [param target_item].
## Solo entre objetos de la misma clase y si el destino tiene una ranura libre.
## [param destroy_source]: true = la pieza origen se consume (desaparece);
## false = se queda intacta, solo pierde ese encantamiento.
func transfer_enchantment(source_item: ItemInstance, enchant_index: int, target_item: ItemInstance,
		destroy_source: bool = false) -> Dictionary:
	if source_item == null or target_item == null or not source_item.is_valid() or not target_item.is_valid():
		return {"ok": false, "reason": "Objeto no válido."}
	if source_item == target_item:
		return {"ok": false, "reason": "El origen y el destino son el mismo objeto."}
	if source_item.get_item_class() != target_item.get_item_class():
		return {"ok": false, "reason": "Solo entre objetos de la misma clase (%s ≠ %s)." % [
			source_item.base_data.get_class_name(), target_item.base_data.get_class_name()]}
	if enchant_index < 0 or enchant_index >= source_item.enchantments.size():
		return {"ok": false, "reason": "El origen no tiene ese encantamiento."}
	var ench: EnchantmentData = source_item.enchantments[enchant_index]
	if not target_item.can_add_enchantment(ench):
		return {"ok": false, "reason": "El destino no tiene ranuras libres."}
	source_item.remove_enchantment_at(enchant_index)
	target_item.add_enchantment(ench)
	if destroy_source:
		_destroy(source_item)
	inventory_changed.emit()
	if _is_equipped(source_item) or _is_equipped(target_item):
		_on_equipment_changed()
	return {"ok": true, "reason": "%s transferido a %s." % [ench.display_name, target_item.get_display_name()]}


func _is_equipped(item: ItemInstance) -> bool:
	return item != null and equipped.values().has(item)


func _destroy(item: ItemInstance) -> void:
	var index := backpack.find(item)
	if index >= 0:
		backpack[index] = null
	for slot in equipped:
		if equipped[slot] == item:
			equipped[slot] = null


# ---------------------------------------------------------------------------
# Estadísticas
# ---------------------------------------------------------------------------

## Suma lo equipado y avisa a quien escuche (el jugador y la interfaz).
func recalculate_stats() -> Dictionary:
	var sword: ItemInstance = equipped.get(ItemData.ItemClass.SWORD)
	var damage := 0.0
	var armor := 0.0
	var crit := 0.0
	var stamina_mult := 1.0
	var effects := PackedStringArray()
	var speed := sword.get_total_attack_speed() if sword else 1.0
	for slot in EQUIP_SLOTS:
		var item: ItemInstance = equipped[slot]
		if item == null:
			continue
		damage += item.get_total_damage()
		armor += item.get_total_armor()
		stamina_mult *= item.get_stamina_cost_mult()
		# El crítico base es de la espada; las demás piezas solo suman sus encantamientos.
		crit += item.get_total_crit_chance() if slot == ItemData.ItemClass.SWORD \
				else item.get_total_crit_chance() - item.base_data.base_crit_chance
		for effect in item.get_effects():
			if not effects.has(effect):
				effects.append(effect)
	# Competencias (pedestal de la aldea).
	var prog := get_node_or_null(^"/root/Progreso")
	var extra: Dictionary = prog.stat_bonuses() if prog else {}
	damage += float(extra.get("damage", 0.0))
	armor += float(extra.get("armor", 0.0))
	crit += float(extra.get("crit", 0.0))
	speed *= float(extra.get("attack_speed_mult", 1.0))
	if sword == null:
		damage += UNARMED_DAMAGE
	_stats = {
		"total_damage": damage,
		"total_armor": armor,
		"total_attack_speed": speed,
		"total_crit_chance": clampf(crit, 0.0, 1.0),
		"stamina_cost_mult": stamina_mult,
		"active_effects": effects,
		"damage_reduction": armor / (armor + 100.0),
		"bonus_max_health": float(extra.get("max_health", 0.0)),
		"bonus_max_stamina": float(extra.get("max_stamina", 0.0)),
		"bonus_parry": float(extra.get("parry", 0.0)),
		"move_speed_mult": float(extra.get("move_speed_mult", 1.0)),
	}
	stats_recalculated.emit(_stats)
	var player := get_tree().get_first_node_in_group("player") if is_inside_tree() else null
	if player and is_instance_valid(player) and player.has_method("apply_equipment_stats"):
		player.apply_equipment_stats(_stats)
	return _stats


func get_total_stats() -> Dictionary:
	if _stats.is_empty():
		return recalculate_stats()
	return _stats


## Lo llama la interfaz al abrir/cerrar la pestaña de inventario.
func set_open(value: bool) -> void:
	if value == is_open:
		return
	is_open = value
	inventory_toggled.emit(value)


# ---------------------------------------------------------------------------
# Pruebas
# ---------------------------------------------------------------------------

## Lote de prueba (F6 en la arena): espadas, armaduras y encantamientos variados.
## Devuelve cuántos objetos entraron en la mochila.
# ---------------------------------------------------------------------------
# Consumibles
# ---------------------------------------------------------------------------

## Usa el consumible de la casilla [param index] (beber una poción).
## Devuelve false si no es consumible o no hace falta (vida llena).
func use_item_at(index: int) -> bool:
	var item := get_item_at(index)
	if item == null or not item.is_valid() or not item.base_data.is_consumable():
		return false
	var player := get_tree().get_first_node_in_group("player")
	var health: HealthComponent = null
	if player:
		health = player.get("health") as HealthComponent
	if health == null or health.is_dead():
		return false
	var data := item.base_data
	var needs_health := data.heal_amount > 0.0 and health.current_health < health.max_health - 0.01
	var stamina_now: float = player.get("stamina") if player.get("stamina") != null else 0.0
	var stamina_max: float = player.get("max_stamina") if player.get("max_stamina") != null else 0.0
	var needs_stamina := data.stamina_amount > 0.0 and stamina_now < stamina_max - 0.01
	if not needs_health and not needs_stamina:
		EventBus.notification_requested.emit("Ya estás en plena forma.", 1.2)
		return false
	var before := health.current_health
	if data.heal_amount > 0.0:
		health.heal(data.heal_amount)
	if data.stamina_amount > 0.0:
		player.set("stamina", minf(stamina_max, stamina_now + data.stamina_amount))
	Registro.note("Inventario: %s usada" % item.get_display_name())
	item.count -= 1
	if item.count <= 0:
		backpack[index] = null
	inventory_changed.emit()
	Sfx.play(&"cork")
	Sfx.play(&"drink")
	if player is Node3D:
		Vfx.spawn(&"heal", (player as Node3D).global_position + Vector3.UP * 0.9, Vector3.UP)
	var gained: Array[String] = []
	if health.current_health - before >= 0.5:
		gained.append("+%d de vida" % roundi(health.current_health - before))
	if needs_stamina:
		gained.append("estamina llena" if data.stamina_amount >= stamina_max else "+%d de estamina" % roundi(minf(data.stamina_amount, stamina_max - stamina_now)))
	EventBus.notification_requested.emit(" · ".join(gained), 1.0)
	return true


## Bebe la primera poción de la mochila (tecla R). false si no hay ninguna.
func use_first_potion() -> bool:
	# Primero la Poción de Sangre; los elixires, más valiosos, solo si no quedan.
	for i in backpack.size():
		var potion := backpack[i]
		if potion and potion.is_valid() and potion.base_data.id == POTION_ID:
			return use_item_at(i)
	for i in backpack.size():
		var item := backpack[i]
		if item and item.is_valid() and item.base_data.is_consumable() and item.base_data.heal_amount > 0.0:
			return use_item_at(i)
	EventBus.notification_requested.emit("No te quedan pociones.", 1.2)
	return false


## Unidades de un objeto (por id) en la mochila; por defecto, pociones.
func count_item(item_id: String = POTION_ID) -> int:
	var total := 0
	for item in backpack:
		if item and item.is_valid() and item.base_data.id == item_id:
			total += item.count
	return total


# ---------------------------------------------------------------------------
# Guardado (lo usa el Autoload Partida)
# ---------------------------------------------------------------------------

func to_dict() -> Dictionary:
	var bag := []
	for i in backpack.size():
		if backpack[i] and backpack[i].is_valid():
			var entry := _item_to_dict(backpack[i])
			entry["slot"] = i
			bag.append(entry)
	var gear := {}
	for slot in EQUIP_SLOTS:
		var item: ItemInstance = equipped[slot]
		if item and item.is_valid():
			gear[str(int(slot))] = _item_to_dict(item)
	return {"mochila": bag, "equipo": gear}


func from_dict(d: Dictionary) -> void:
	is_open = false
	backpack.clear()
	backpack.resize(BACKPACK_SIZE)
	for slot in EQUIP_SLOTS:
		equipped[slot] = null
	for entry in d.get("mochila", []):
		var item := _item_from_dict(entry)
		var idx := int((entry as Dictionary).get("slot", -1))
		if item == null:
			continue
		if idx >= 0 and idx < BACKPACK_SIZE and backpack[idx] == null:
			backpack[idx] = item
		else:
			add_item(item)
	var gear: Dictionary = d.get("equipo", {})
	for key in gear:
		var item := _item_from_dict(gear[key])
		var slot := int(key) as ItemData.ItemClass
		if item and equipped.has(slot) and item.get_item_class() == slot:
			equipped[slot] = item
	recalculate_stats()
	inventory_changed.emit()
	equipment_changed.emit()


func _item_to_dict(item: ItemInstance) -> Dictionary:
	var enchants := []
	for e in item.enchantments:
		if e:
			enchants.append(e.id)
	return {"id": item.base_data.id, "n": item.count, "ranuras": item.unlocked_slots,
			"bono": item.instance_power_bonus, "encantamientos": enchants}


func _item_from_dict(v: Variant) -> ItemInstance:
	if typeof(v) != TYPE_DICTIONARY or catalog == null:
		return null
	var d: Dictionary = v
	var data := catalog.find_item(str(d.get("id", "")))
	if data == null:
		return null
	var item := ItemInstance.create(data, int(d.get("ranuras", -1)), float(d.get("bono", 0.0)))
	item.count = clampi(int(d.get("n", 1)), 1, data.max_stack)
	for ench_id in d.get("encantamientos", []):
		var ench := catalog.find_enchantment(str(ench_id))
		if ench:
			item.add_enchantment(ench)
	return item


func add_debug_batch() -> int:
	if catalog == null:
		return 0
	var plan := {
		"hoja_bandido": ["presteza"],
		"espada_guardia_gris": ["ojo_verdugo"],
		"estoque_duelista": [],
		"mandoble_verdugo": ["filo_sangrante", "aliento_escarcha"],
		"hoja_susurros": ["sed_de_sangre"],
		"ceniza_devorador": ["filo_sangrante", "sed_de_sangre"],
		"yelmo_cuervo": ["temple_vigia"],
		"yelmo_vigia": [],
		"coraza_vigia": ["piel_hierro", "espinas"],
		"guanteletes_herrero": ["puno_firme"],
		"paves_cripta": ["bastion"],
	}
	var rng := RandomNumberGenerator.new()
	var added := 0
	for item_id in plan:
		var data := catalog.find_item(item_id)
		if data == null:
			continue
		var item := ItemInstance.create(data, -1, snappedf(rng.randf_range(0.0, 0.08), 0.01))
		for ench_id in plan[item_id]:
			var ench := catalog.find_enchantment(ench_id)
			if ench and not item.add_enchantment(ench):
				push_warning("[Inventario] %s no admite %s." % [data.display_name, ench.display_name])
		if add_item(item):
			added += 1
	var potion := catalog.find_item(POTION_ID)
	if potion:
		var stack := ItemInstance.create(potion)
		stack.count = 5
		if add_item(stack):
			added += 1
	for item_id in ["yelmo_carnero", "coraza_carnero", "guanteletes_carnero", "botas_carnero"]:
		var set_piece := catalog.find_item(item_id)
		if set_piece and add_item(ItemInstance.create(set_piece)):
			added += 1
	var elixir := catalog.find_item(ELIXIR_ID)
	if elixir:
		var elixirs := ItemInstance.create(elixir)
		elixirs.count = 2
		if add_item(elixirs):
			added += 1
	# Comprobación de la regla de clase: un encantamiento de casco no entra en una espada.
	var helmet_ench := catalog.find_enchantment("temple_vigia")
	var sword: ItemInstance = equipped.get(ItemData.ItemClass.SWORD)
	if helmet_ench and sword:
		print("[Inventario] Regla de clase: ¿casco -> espada? ", sword.can_add_enchantment(helmet_ench))
	return added
