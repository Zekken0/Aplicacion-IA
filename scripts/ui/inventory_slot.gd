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

# --- Brillo de escarcha al pasar el ratón ---------------------------------------
## Colores del destello: blanco helado y azul escarcha.
const FROST_WHITE := Color(0.92, 0.97, 1.0)
const FROST_BLUE := Color(0.55, 0.8, 1.0)
## Rareza mínima para que el objeto brille (épico en adelante).
const SPARKLE_MIN_RARITY := ItemData.Rarity.EPIC
## Destellos por segundo mientras el ratón está encima (más en la ultra rara).
const FROST_RATE := 14.0
const FROST_MAX := 28
## Cada destello: posición, velocidad, vida restante, vida total y tamaño.
var _sparks: Array[Dictionary] = []
var _spark_accum := 0.0
var _frost := 0.0  # 0..1: intensidad del borde helado (entra y sale suave)
var _rng := RandomNumberGenerator.new()


func _init() -> void:
	custom_minimum_size = Vector2(64, 64)
	# Los iconos son de 256 px: con mipmaps se reducen limpios a la casilla.
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	mouse_filter = Control.MOUSE_FILTER_STOP
	# Solo se procesa mientras hay brillos vivos: sin coste con el ratón fuera.
	set_process(false)
	mouse_entered.connect(func() -> void:
		_hover = true
		if _sparkles():
			# Ráfaga inicial para que el brillo se note al instante.
			for i in 5:
				_spawn_spark()
			set_process(true)
		queue_redraw()
		hovered.emit(self))
	mouse_exited.connect(func() -> void:
		_hover = false
		queue_redraw()
		unhovered.emit(self))


## Solo brillan los objetos de rareza épica o superior.
func _sparkles() -> bool:
	return item != null and item.is_valid() and item.base_data.rarity >= SPARKLE_MIN_RARITY


func _process(delta: float) -> void:
	var active := _hover and _sparkles()
	_frost = move_toward(_frost, 1.0 if active else 0.0, delta * (5.0 if active else 2.5))
	if active:
		var rate := FROST_RATE
		if item.base_data.rarity == ItemData.Rarity.ULTRA_RARE:
			rate *= 1.6
		_spark_accum += delta * rate
		while _spark_accum >= 1.0:
			_spark_accum -= 1.0
			_spawn_spark()
	for i in range(_sparks.size() - 1, -1, -1):
		var sp: Dictionary = _sparks[i]
		sp.life -= delta
		if sp.life <= 0.0:
			_sparks.remove_at(i)
			continue
		sp.pos += sp.vel * delta
		sp.vel *= 0.96
	queue_redraw()
	if not active and _sparks.is_empty() and _frost <= 0.0:
		set_process(false)


func _spawn_spark() -> void:
	if _sparks.size() >= FROST_MAX or size.x < 16.0 or size.y < 16.0:
		return
	# Nacen sobre todo cerca del borde, como escarcha que cristaliza en el marco.
	var p: Vector2
	if _rng.randf() < 0.65:
		var t := _rng.randf()
		match _rng.randi() % 4:
			0: p = Vector2(t * size.x, _rng.randf_range(2, 8))
			1: p = Vector2(t * size.x, size.y - _rng.randf_range(2, 8))
			2: p = Vector2(_rng.randf_range(2, 8), t * size.y)
			_: p = Vector2(size.x - _rng.randf_range(2, 8), t * size.y)
	else:
		p = Vector2(_rng.randf_range(6, size.x - 6), _rng.randf_range(6, size.y - 6))
	var life := _rng.randf_range(0.45, 0.95)
	_sparks.append({
		"pos": p,
		"vel": Vector2(_rng.randf_range(-6, 6), _rng.randf_range(-14, -4)),
		"life": life,
		"max": life,
		"size": _rng.randf_range(2.5, 5.5),
		"blue": _rng.randf() < 0.5,
	})


func _gui_input(event: InputEvent) -> void:
	var mb := event as InputEventMouseButton
	if mb and mb.pressed and mb.button_index == MOUSE_BUTTON_RIGHT:
		right_clicked.emit(self)
		accept_event()
	# En pantalla táctil, doble toque = clic derecho (equipar, quitar o beber).
	elif mb and mb.pressed and mb.double_click and mb.button_index == MOUSE_BUTTON_LEFT \
			and Ajustes.is_touch():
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
	# Cantidad apilada (pociones).
	if valid and item.count > 1:
		var font := UIStyle.FONT_BOLD
		var fs := int(maxf(12.0, r.size.y * 0.24))
		var txt := str(item.count)
		var tw := font.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		var pos := Vector2(r.size.x - tw - 6.0, r.size.y - 6.0)
		draw_string_outline(font, pos, txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, 4, Color(0, 0, 0, 0.9))
		draw_string(font, pos, txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, UIStyle.PARCHMENT)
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
	# Resaltado al pasar el ratón: dorado normal; helado en los objetos que brillan.
	if _hover and _frost <= 0.0:
		draw_rect(r.grow(-2), Color(UIStyle.GOLD, 0.12))
		draw_rect(r.grow(-1), Color(UIStyle.GOLD, 0.9), false, 1.5)
	if _frost > 0.0:
		draw_rect(r.grow(-2), Color(FROST_BLUE, 0.10 * _frost))
		draw_rect(r.grow(-1), Color(FROST_WHITE, 0.85 * _frost), false, 1.5)
		draw_rect(r.grow(-3), Color(FROST_BLUE, 0.35 * _frost), false, 1.0)
	_draw_sparks()


## Destellos de escarcha: estrellitas de cuatro puntas que aparecen, brillan y se
## apagan mientras suben despacio.
func _draw_sparks() -> void:
	for sp: Dictionary in _sparks:
		var k: float = sp.life / sp.max
		# Brillo en campana: crece rápido, se apaga despacio.
		var a := sin(clampf(1.0 - k, 0.0, 1.0) * PI)
		var c: Color = FROST_BLUE if sp.blue else FROST_WHITE
		var p: Vector2 = sp.pos
		var len: float = sp.size * (0.6 + 0.4 * a)
		var w := len * 0.22
		# Halo suave.
		draw_circle(p, len * 0.9, Color(c, 0.12 * a))
		# Estrella de 4 puntas (rombo vertical + horizontal).
		draw_colored_polygon(PackedVector2Array([p + Vector2(0, -len), p + Vector2(w, 0), p + Vector2(0, len), p + Vector2(-w, 0)]), Color(c, a))
		draw_colored_polygon(PackedVector2Array([p + Vector2(-len, 0), p + Vector2(0, -w), p + Vector2(len, 0), p + Vector2(0, w)]), Color(c, a))
		draw_circle(p, w * 0.9, Color(1, 1, 1, a))
