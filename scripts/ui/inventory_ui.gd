class_name InventoryUI
extends Control
## Pestaña "Inventario" del menú: equipo con la silueta del caballero, estadísticas
## y mochila de 6x5. Toda la lógica vive en el Autoload InventoryManager; aquí solo
## se muestra y se traducen los clics y el arrastrar y soltar.
##
## - Clic derecho: equipar desde la mochila / quitar lo equipado.
## - Arrastrar: mover entre huecos de la mochila y las ranuras de equipo.
## - Shift + soltar sobre otro objeto de la misma clase: le transfiere el primer
##   encantamiento (la pieza origen se conserva, sin ese encantamiento).

## Constantes del gestor (tamaño de la mochila), sin depender del Autoload al cargar.
const InventoryManagerScript := preload("res://scripts/systems/inventory_manager.gd")
const SLOT_SIZE := Vector2(68, 68)
const EQUIP_SLOT_SIZE := Vector2(72, 72)
const EQUIP_LABELS := {
	ItemData.ItemClass.HELMET: "Casco", ItemData.ItemClass.CHESTPLATE: "Coraza",
	ItemData.ItemClass.GLOVES: "Guantes", ItemData.ItemClass.BOOTS: "Botas",
	ItemData.ItemClass.SWORD: "Espada", ItemData.ItemClass.SHIELD: "Escudo",
}

var _manager: Node
var _backpack_slots: Array[InventorySlot] = []
var _equip_slots: Dictionary = {}  # ItemData.ItemClass -> InventorySlot
var _silhouette: KnightSilhouette
var _stat_values: Dictionary = {}  # clave -> Label
var _effects_label: Label
var _message: Label
var _count_label: Label
var _tooltip: ItemTooltip
var _hovered: InventorySlot
var _message_tween: Tween
var _fit_pending := false


func _ready() -> void:
	_manager = get_node_or_null(^"/root/InventoryManager")
	_build()
	if _manager == null:
		_show_message("No se encuentra el InventoryManager (Autoload).")
		return
	_manager.inventory_changed.connect(refresh)
	_manager.equipment_changed.connect(refresh)
	_manager.stats_recalculated.connect(_update_stats)
	visibility_changed.connect(_on_visibility_changed)
	refresh()
	_update_stats(_manager.get_total_stats())


func _on_visibility_changed() -> void:
	if not is_visible_in_tree():
		_tooltip.hide_tooltip()
		_hovered = null
	elif _manager:
		refresh()


# ---------------------------------------------------------------------------
# Construcción de la interfaz
# ---------------------------------------------------------------------------

func _build() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var row := HBoxContainer.new()
	row.set_anchors_preset(Control.PRESET_FULL_RECT)
	row.add_theme_constant_override("separation", 22)
	add_child(row)

	# --- Izquierda: equipo y estadísticas ---
	var left := PanelContainer.new()
	left.theme_type_variation = &"FramePanel"
	left.custom_minimum_size = Vector2(560, 0)
	row.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 10)
	left.add_child(lv)
	_label(lv, "EQUIPO", &"SectionLabel")
	var figure := HBoxContainer.new()
	figure.size_flags_vertical = Control.SIZE_EXPAND_FILL
	figure.add_theme_constant_override("separation", 12)
	lv.add_child(figure)
	var col_left := _slot_column([ItemData.ItemClass.HELMET, ItemData.ItemClass.CHESTPLATE, ItemData.ItemClass.SWORD])
	figure.add_child(col_left)
	_silhouette = KnightSilhouette.new()
	_silhouette.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_silhouette.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_silhouette.custom_minimum_size = Vector2(200, 300)
	figure.add_child(_silhouette)
	var col_right := _slot_column([ItemData.ItemClass.GLOVES, ItemData.ItemClass.BOOTS, ItemData.ItemClass.SHIELD])
	figure.add_child(col_right)
	lv.add_child(OrnamentDivider.new())
	_label(lv, "ESTADÍSTICAS", &"SectionLabel")
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 4)
	lv.add_child(grid)
	for entry in [["damage", "Daño"], ["armor", "Armadura"], ["speed", "Velocidad"], ["crit", "Crítico"],
			["reduction", "Reducción"], ["stamina", "Estamina"]]:
		var name_label := _label(grid, entry[1], &"BodyLabel")
		name_label.add_theme_color_override("font_color", UIStyle.PARCHMENT_DIM)
		name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var value := _label(grid, "—", &"BodyLabel")
		value.add_theme_font_override("font", UIStyle.FONT_HEADING)
		value.add_theme_color_override("font_color", UIStyle.GOLD)
		value.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		value.custom_minimum_size = Vector2(80, 0)
		_stat_values[entry[0]] = value
	_effects_label = _label(lv, "", &"ItalicLabel")
	_effects_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

	# --- Derecha: mochila ---
	var right := PanelContainer.new()
	right.theme_type_variation = &"FramePanel"
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(right)
	var rv := VBoxContainer.new()
	rv.add_theme_constant_override("separation", 10)
	right.add_child(rv)
	var head := HBoxContainer.new()
	rv.add_child(head)
	var title := _label(head, "MOCHILA", &"SectionLabel")
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_count_label = _label(head, "", &"HintLabel")
	var center := CenterContainer.new()
	center.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rv.add_child(center)
	var bag := GridContainer.new()
	bag.columns = InventoryManagerScript.BACKPACK_COLUMNS
	bag.add_theme_constant_override("h_separation", 8)
	bag.add_theme_constant_override("v_separation", 8)
	center.add_child(bag)
	for i in InventoryManagerScript.BACKPACK_SIZE:
		var slot := _make_slot(InventorySlot.Kind.BACKPACK, SLOT_SIZE)
		slot.index = i
		bag.add_child(slot)
		_backpack_slots.append(slot)
	# Las ranuras crecen con el panel (pantallas grandes) sin pasar de 96 px.
	# Se calcula diferido y con el tamaño del panel (no del contenedor de la
	# cuadrícula) para no reajustar la maquetación dentro de su propio cálculo.
	right.resized.connect(_queue_fit_backpack.bind(center))
	_message = _label(rv, " ", &"ItalicLabel")
	_message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_message.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rv.add_child(OrnamentDivider.new())
	var help_text := ("Doble toque: equipar, quitar o beber  ·  Mantén y arrastra: mover"
			if Ajustes.is_touch() else
			"Clic derecho: equipar o quitar  ·  Arrastrar: mover  ·  " +
			"Shift + soltar sobre otro objeto de la misma clase: transferir su encantamiento")
	var help := _label(rv, help_text, &"HintLabel")
	help.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	help.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

	_tooltip = ItemTooltip.new()
	add_child(_tooltip)


## Pide un reajuste de las ranuras para el siguiente frame (uno solo aunque el
## panel cambie varias veces de tamaño en el mismo frame).
func _queue_fit_backpack(area: Control) -> void:
	if _fit_pending:
		return
	_fit_pending = true
	_fit_backpack_slots.call_deferred(area)


## Ajusta el tamaño de las ranuras de la mochila al espacio disponible.
func _fit_backpack_slots(area: Control) -> void:
	_fit_pending = false
	if not is_instance_valid(area) or not area.is_inside_tree():
		return
	const GAP := 8.0
	var cols := float(InventoryManagerScript.BACKPACK_COLUMNS)
	var rows := float(InventoryManagerScript.BACKPACK_ROWS)
	var side := minf((area.size.x - GAP * (cols - 1.0)) / cols, (area.size.y - GAP * (rows - 1.0)) / rows)
	side = floorf(clampf(side, SLOT_SIZE.x, 96.0))
	if _backpack_slots.is_empty() or is_equal_approx(_backpack_slots[0].custom_minimum_size.x, side):
		return
	for slot in _backpack_slots:
		slot.custom_minimum_size = Vector2(side, side)


func _slot_column(classes: Array) -> VBoxContainer:
	var col := VBoxContainer.new()
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_theme_constant_override("separation", 6)
	for item_class: int in classes:
		var slot := _make_slot(InventorySlot.Kind.EQUIPMENT, EQUIP_SLOT_SIZE)
		slot.equip_class = item_class as ItemData.ItemClass
		slot.tooltip_text = ""
		col.add_child(slot)
		var caption := _label(col, EQUIP_LABELS.get(item_class, ""), &"HintLabel")
		caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_equip_slots[item_class] = slot
	return col


func _make_slot(kind: InventorySlot.Kind, slot_size: Vector2) -> InventorySlot:
	var slot := InventorySlot.new()
	slot.kind = kind
	slot.ui = self
	slot.custom_minimum_size = slot_size
	slot.hovered.connect(_on_slot_hovered)
	slot.unhovered.connect(_on_slot_unhovered)
	slot.right_clicked.connect(_on_slot_right_clicked)
	return slot


func _label(parent: Node, text: String, variation: StringName) -> Label:
	var l := Label.new()
	l.text = text
	l.theme_type_variation = variation
	parent.add_child(l)
	return l


# ---------------------------------------------------------------------------
# Actualización
# ---------------------------------------------------------------------------

func refresh() -> void:
	if _manager == null:
		return
	var used := 0
	for slot in _backpack_slots:
		slot.item = _manager.get_item_at(slot.index)
		if slot.item:
			used += 1
	var colors := {}
	for item_class in _equip_slots:
		var slot: InventorySlot = _equip_slots[item_class]
		slot.item = _manager.get_equipped(item_class)
		if slot.item and slot.item.is_valid():
			colors[item_class] = slot.item.base_data.get_rarity_color()
	_silhouette.equipped_colors = colors
	_count_label.text = "%d / %d" % [used, _backpack_slots.size()]
	if _hovered and _tooltip.visible:
		_tooltip.show_item(_hovered.item)


func _update_stats(stats: Dictionary) -> void:
	if stats.is_empty():
		return
	_stat_values["damage"].text = "%.0f" % stats.get("total_damage", 0.0)
	_stat_values["armor"].text = "%.0f" % stats.get("total_armor", 0.0)
	_stat_values["speed"].text = "%.2f" % stats.get("total_attack_speed", 1.0)
	_stat_values["crit"].text = "%.0f %%" % (float(stats.get("total_crit_chance", 0.0)) * 100.0)
	_stat_values["reduction"].text = "%.0f %%" % (float(stats.get("damage_reduction", 0.0)) * 100.0)
	_stat_values["stamina"].text = "%.0f %%" % (float(stats.get("stamina_cost_mult", 1.0)) * 100.0)
	var effects: PackedStringArray = stats.get("active_effects", PackedStringArray())
	var names := PackedStringArray()
	for effect in effects:
		names.append(EnchantmentData.effect_display_name(effect))
	_effects_label.text = "Efectos activos: " + (", ".join(names) if not names.is_empty() else "ninguno")


func _show_message(text: String, error := false) -> void:
	if _message == null:
		return
	_message.text = text
	_message.add_theme_color_override("font_color", Color(0.85, 0.4, 0.3) if error else UIStyle.GOLD)
	_message.modulate.a = 1.0
	if _message_tween:
		_message_tween.kill()
	_message_tween = create_tween().set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	_message_tween.tween_interval(2.5)
	_message_tween.tween_property(_message, "modulate:a", 0.0, 0.8)


# ---------------------------------------------------------------------------
# Ratón
# ---------------------------------------------------------------------------

func _on_slot_hovered(slot: InventorySlot) -> void:
	_hovered = slot
	if slot.item:
		_tooltip.show_item(slot.item)
		if slot.item.is_valid() and slot.item.base_data.rarity >= InventorySlot.SPARKLE_MIN_RARITY:
			Sfx.play(&"epic_hover")
	else:
		_tooltip.hide_tooltip()


func _on_slot_unhovered(slot: InventorySlot) -> void:
	if _hovered == slot:
		_hovered = null
		_tooltip.hide_tooltip()


func _on_slot_right_clicked(slot: InventorySlot) -> void:
	if _manager == null or slot.item == null:
		return
	var item_class := slot.item.get_item_class()
	if slot.kind == InventorySlot.Kind.BACKPACK:
		if slot.item.base_data.is_consumable():
			# Clic derecho sobre una poción: beberla.
			_manager.use_item_at(slot.index)
			_on_slot_hovered(slot)
			return
		if _manager.equip_from_backpack(slot.index):
			_play_equip_sound(item_class, true)
		else:
			_show_message("Esto no se puede equipar.", true)
	else:
		if _manager.unequip_slot(slot.equip_class):
			_play_equip_sound(item_class, false)
		else:
			_show_message("La mochila está llena.", true)


## Sonido al poner o quitar una pieza: metal para armas y escudos, tela/cuero
## para la armadura.
func _play_equip_sound(item_class: ItemData.ItemClass, equipping: bool) -> void:
	var weapon := item_class == ItemData.ItemClass.SWORD or item_class == ItemData.ItemClass.SHIELD
	if weapon:
		Sfx.play(&"equip_weapon" if equipping else &"unequip_weapon")
	else:
		Sfx.play(&"equip_armor", 0.0 if equipping else -3.0)


## ¿Se puede soltar lo arrastrado ([param data]) sobre [param target]?
func can_drop(target: InventorySlot, data: Variant) -> bool:
	var source := _source_of(data)
	if source == null or source == target or source.item == null:
		return false
	if Input.is_key_pressed(KEY_SHIFT) and target.item != null:
		return target.item.get_item_class() == source.item.get_item_class()
	match [source.kind, target.kind]:
		[InventorySlot.Kind.BACKPACK, InventorySlot.Kind.BACKPACK]:
			return true
		[InventorySlot.Kind.BACKPACK, InventorySlot.Kind.EQUIPMENT]:
			return source.item.get_item_class() == target.equip_class
		[InventorySlot.Kind.EQUIPMENT, InventorySlot.Kind.BACKPACK]:
			return target.item == null or target.item.get_item_class() == source.equip_class
	return false


func drop(target: InventorySlot, data: Variant) -> void:
	var source := _source_of(data)
	if source == null or _manager == null or not can_drop(target, data):
		return
	if Input.is_key_pressed(KEY_SHIFT) and target.item != null:
		var result: Dictionary = _manager.transfer_enchantment(source.item, 0, target.item, false)
		var ok: bool = result.get("ok", false)
		_show_message(result.get("reason", ""), not ok)
		Sfx.play(&"enchant" if ok else &"ui_cancel")
		return
	var item_class := source.item.get_item_class()
	if source.kind == InventorySlot.Kind.BACKPACK and target.kind == InventorySlot.Kind.BACKPACK:
		_manager.swap_backpack_slots(source.index, target.index)
		Sfx.play(&"item_move")
	elif source.kind == InventorySlot.Kind.BACKPACK:
		if _manager.equip_from_backpack(source.index):
			_play_equip_sound(item_class, true)
	else:
		if _manager.unequip_to(source.equip_class, target.index):
			_play_equip_sound(item_class, false)


func _source_of(data: Variant) -> InventorySlot:
	if typeof(data) != TYPE_DICTIONARY or not (data as Dictionary).has("inventory_slot"):
		return null
	var slot: Variant = data["inventory_slot"]
	if slot is InventorySlot and is_instance_valid(slot):
		return slot
	return null
