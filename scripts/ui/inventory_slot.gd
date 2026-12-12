class_name InventorySlot
extends Control
## Una casilla del inventario: de la mochila o de equipo.
##
## Se dibuja sola (fondo, borde del color de la rareza, icono y puntos de
## encantamiento) y delega la lógica en su [InventoryUI]:
##  - Clic derecho: equipar / quitar rápido.
##  - Arrastrar y soltar: entre la mochila y el equipo (Shift al soltar sobre otro
##    objeto de la misma clase = transferirle un encantamiento).

signal hovered(slot: InventorySlot)
signal unhovered(slot: InventorySlot)
signal right_clicked(slot: InventorySlot)

enum Kind { BACKPACK, EQUIPMENT }

var kind: Kind = Kind.BACKPACK
## Hueco de la mochila (solo BACKPACK).
var index: int = -1
## Ranura de equipo (solo EQUIPMENT).
var equip_class: ItemData.ItemClass = ItemData.ItemClass.NONE
## Objeto que muestra (o null).
var item: ItemInstance:
	set(value):
		item = value
		queue_redraw()
## Quién decide qué se puede soltar aquí.
var ui: InventoryUI

var _hover := false


func _init() -> void:
	custom_minimum_size = Vector2(64, 64)
	mouse_filter = Control.MOUSE_FILTER_STOP
	mouse_entered.connect(func() -> void:
		_hover = true
		queue_redraw()
		hovered.emit(self))
	mouse_exited.connect(func() -> void:
		_hover = false
		queue_redraw()
		unhovered.emit(self))


func _gui_input(event: InputEvent) -> void:
	var mb := event as InputEventMouseButton
	if mb and mb.pressed and mb.button_index == MOUSE_BUTTON_RIGHT:
		right_clicked.emit(self)
		accept_event()


# --- Arrastrar y soltar ---------------------------------------------------------

func _get_drag_data(_at_position: Vector2) -> Variant:
	if item == null or not item.is_valid():
		return null
	var preview := InventorySlot.new()
	preview.item = item
	preview.size = size
	preview.modulate.a = 0.85
	preview.mouse_filter = Control.MOUSE_FILTER_IGNORE
	# La vista previa se centra en el ratón.
	var holder := Control.new()
	holder.add_child(preview)
	preview.position = -size * 0.5
	set_drag_preview(holder)
	return {"inventory_slot": self, "item": item}


func _can_drop_data(_at_position: Vector2, data: Variant) -> bool:
	return ui != null and ui.can_drop(self, data)


func _drop_data(_at_position: Vector2, data: Variant) -> void:
	if ui:
		ui.drop(self, data)


# --- Dibujo -------------------------------------------------------------------------

func _draw() -> void:
	var r := Rect2(Vector2.ZERO, size)
	# Fondo hundido con un leve degradado.
	draw_rect(r, Color(0.035, 0.03, 0.028, 0.95))
	draw_rect(Rect2(r.position, Vector2(r.size.x, r.size.y * 0.5)), Color(1, 1, 1, 0.025))
	var valid := item != null and item.is_valid()
	var rarity := valid and item.base_data.rarity == ItemData.Rarity.ULTRA_RARE
	var border := item.base_data.get_rarity_color() if valid else UIStyle.BRONZE.darkened(0.25)
	# Resplandor de rareza.
	if valid:
		var glow := Color(border, 0.16)
		draw_rect(r.grow(-3), glow)
		if rarity:
			draw_rect(Rect2(r.position + Vector2(3, r.size.y * 0.55), Vector2(r.size.x - 6, r.size.y * 0.45 - 3)),
					Color(ItemData.ULTRA_RARE_ACCENT, 0.22))
	# Icono (o silueta de la ranura vacía).
	var icon_rect := r.grow(-r.size.x * 0.14)
	if valid:
		if item.base_data.icon:
			draw_texture_rect(item.base_data.icon, icon_rect, false)
		else:
			ItemIcons.draw(self, item.get_item_class(), item.base_data.sword_category, icon_rect, border)
	elif kind == Kind.EQUIPMENT:
		ItemIcons.draw(self, equip_class, ItemData.SwordCategory.LONGSWORD, icon_rect, UIStyle.PARCHMENT_DIM, false)
	# Marco metálico: borde exterior oscuro, borde interior del color de la rareza.
	draw_rect(r, Color(0.0, 0.0, 0.0, 0.9), false, 2.0)
	draw_rect(r.grow(-2), border if valid else Color(border, 0.7), false, 2.0 if valid else 1.0)
	if rarity:
		draw_rect(r.grow(-4), Color(ItemData.ULTRA_RARE_ACCENT, 0.8), false, 1.0)
	# Remaches en las esquinas.
	for c: Vector2 in [Vector2(5, 5), Vector2(r.size.x - 5, 5), Vector2(5, r.size.y - 5), r.size - Vector2(5, 5)]:
		draw_circle(c, 1.6, UIStyle.BRONZE.lightened(0.1))
	# Ranuras de encantamiento: rombos abajo (lleno = encantamiento, hueco = libre,
	# oscuro = bloqueada).
	if valid and item.base_data.max_enchant_slots > 0:
		var count := item.base_data.max_enchant_slots
		var step := 10.0
		var start := Vector2(r.size.x * 0.5 - (count - 1) * step * 0.5, r.size.y - 8)
		for i in count:
			var c := start + Vector2(i * step, 0)
			var pts := PackedVector2Array([c + Vector2(0, -4), c + Vector2(4, 0), c + Vector2(0, 4), c + Vector2(-4, 0)])
			if i < item.enchantments.size():
				draw_colored_polygon(pts, UIStyle.GOLD)
			elif i < item.unlocked_slots:
				pts.append(pts[0])
				draw_polyline(pts, UIStyle.GOLD, 1.2, true)
			else:
				draw_colored_polygon(pts, Color(0.2, 0.18, 0.16))
	# Resaltado al pasar el ratón.
	if _hover:
		draw_rect(r.grow(-2), Color(UIStyle.GOLD, 0.12))
		draw_rect(r.grow(-1), Color(UIStyle.GOLD, 0.9), false, 1.5)
