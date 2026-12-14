class_name ItemTooltip
extends PanelContainer
## Ficha flotante de un objeto: sigue al ratón y nunca se sale de la pantalla.

const MARGIN := 18.0

var _text: RichTextLabel


func _init() -> void:
	top_level = true
	visible = false
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(340, 0)
	z_index = 100
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.045, 0.04, 0.036, 0.97)
	style.border_color = UIStyle.BRONZE
	style.set_border_width_all(2)
	style.set_corner_radius_all(3)
	style.set_content_margin_all(14)
	style.shadow_color = Color(0, 0, 0, 0.6)
	style.shadow_size = 10
	add_theme_stylebox_override("panel", style)
	_text = RichTextLabel.new()
	_text.bbcode_enabled = true
	_text.fit_content = true
	_text.scroll_active = false
	_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_text.custom_minimum_size = Vector2(312, 0)
	_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_text.add_theme_font_override("normal_font", UIStyle.FONT_BODY)
	_text.add_theme_font_override("bold_font", UIStyle.FONT_HEADING)
	_text.add_theme_font_override("italics_font", UIStyle.FONT_ITALIC)
	_text.add_theme_font_size_override("normal_font_size", 16)
	_text.add_theme_font_size_override("bold_font_size", 21)
	_text.add_theme_font_size_override("italics_font_size", 16)
	_text.add_theme_color_override("default_color", UIStyle.PARCHMENT)
	add_child(_text)


func show_item(item: ItemInstance) -> void:
	if item == null or not item.is_valid():
		hide_tooltip()
		return
	_text.text = build_text(item)
	var style := get_theme_stylebox("panel") as StyleBoxFlat
	if style:
		style.border_color = item.base_data.get_rarity_color().darkened(0.2)
	reset_size()
	visible = true
	_follow_mouse()


func hide_tooltip() -> void:
	visible = false


func _process(_delta: float) -> void:
	if visible:
		_follow_mouse()


## Junto al cursor; si no cabe a la derecha o abajo, se coloca al otro lado.
func _follow_mouse() -> void:
	var viewport := get_viewport_rect().size
	var mouse := get_global_mouse_position()
	var s := get_combined_minimum_size()
	size = s
	var pos := mouse + Vector2(MARGIN, MARGIN)
	if pos.x + s.x > viewport.x - 4.0:
		pos.x = mouse.x - MARGIN - s.x
	if pos.y + s.y > viewport.y - 4.0:
		pos.y = viewport.y - 4.0 - s.y
	pos.x = clampf(pos.x, 4.0, maxf(4.0, viewport.x - s.x - 4.0))
	pos.y = clampf(pos.y, 4.0, maxf(4.0, viewport.y - s.y - 4.0))
	global_position = pos


static func _hex(c: Color) -> String:
	return c.to_html(false)


static func build_text(item: ItemInstance) -> String:
	var d := item.base_data
	var rc := _hex(d.get_rarity_color())
	var dim := _hex(UIStyle.PARCHMENT_DIM)
	var gold := _hex(UIStyle.GOLD)
	var good := _hex(Color(0.45, 0.85, 0.4))
	var t := "[b][color=#%s]%s[/color][/b]\n" % [rc, d.display_name]
	var kind := d.get_class_name()
	if d.item_class == ItemData.ItemClass.SWORD and d.get_category_name() != "":
		kind = "%s · %s" % [kind, d.get_category_name()]
	t += "[color=#%s]%s[/color]   [color=#%s]%s[/color]\n" % [rc, d.get_rarity_name(), dim, kind]
	t += "[color=#%s]────────────────────[/color]\n" % _hex(UIStyle.BRONZE)
	if d.is_consumable():
		if d.heal_amount > 0.0:
			t += "Recupera [color=#%s]%.0f de vida[/color]\n" % [good, d.heal_amount]
		if d.stamina_amount > 0.0:
			t += "Recupera [color=#%s]%.0f de estamina[/color]\n" % [good, d.stamina_amount]
		t += "[color=#%s]Tienes %d (máx. %d por casilla)[/color]\n" % [dim, item.count, d.max_stack]
		t += "[color=#%s]%s[/color]\n" % [gold, "Doble toque: beber · Botón de poción en combate"
				if Ajustes.is_touch() else "Clic derecho: beber · Tecla R en combate"]
		if d.lore_text != "":
			t += "\n[i][color=#%s]«%s»[/color][/i]" % [dim, d.lore_text]
		return t.strip_edges()
	# Estadísticas: base y total (con encantamientos y variación del botín).
	if d.base_damage > 0.0 or item.get_total_damage() > 0.0:
		t += _stat_line("Daño", d.base_damage, item.get_total_damage(), "%.0f", good, dim)
	if d.base_armor > 0.0 or item.get_total_armor() > 0.0:
		t += _stat_line("Armadura", d.base_armor, item.get_total_armor(), "%.0f", good, dim)
	if d.item_class == ItemData.ItemClass.SWORD:
		t += _stat_line("Velocidad", d.base_attack_speed, item.get_total_attack_speed(), "%.2f", good, dim)
		t += _stat_line("Crítico", d.base_crit_chance * 100.0, item.get_total_crit_chance() * 100.0, "%.0f %%", good, dim)
	elif item.get_total_crit_chance() - d.base_crit_chance > 0.001:
		t += "Crítico [color=#%s]+%.0f %%[/color]\n" % [good, (item.get_total_crit_chance() - d.base_crit_chance) * 100.0]
	if absf(item.get_stamina_cost_mult() - 1.0) > 0.001:
		t += "Gasto de estamina [color=#%s]%+.0f %%[/color]\n" % [good, (item.get_stamina_cost_mult() - 1.0) * 100.0]
	if item.instance_power_bonus > 0.0:
		t += "[color=#%s]Calidad del botín +%.0f %%[/color]\n" % [dim, item.instance_power_bonus * 100.0]
	# Encantamientos.
	if d.max_enchant_slots > 0:
		t += "\n[color=#%s]ENCANTAMIENTOS (%d/%d)[/color]\n" % [gold, item.enchantments.size(), item.unlocked_slots]
		for i in d.max_enchant_slots:
			if i < item.enchantments.size():
				var e := item.enchantments[i]
				t += "[color=#%s]◆ %s %s[/color]\n" % [gold, e.display_name, e.get_tier_numeral()]
				var parts := _enchant_summary(e)
				if parts != "":
					t += "   [color=#%s]%s[/color]\n" % [good, parts]
			elif i < item.unlocked_slots:
				t += "[color=#%s]◇ Ranura vacía[/color]\n" % dim
			else:
				t += "[color=#%s]▪ Ranura bloqueada[/color]\n" % _hex(UIStyle.PARCHMENT_DIM.darkened(0.4))
	# Habilidad y lore.
	if d.ability_title != "":
		t += "\n[color=#%s]Habilidad: %s[/color]\n%s\n" % [rc, d.ability_title, d.ability_description]
	if d.lore_text != "":
		t += "\n[i][color=#%s]«%s»[/color][/i]" % [dim, d.lore_text]
	return t.strip_edges()


static func _stat_line(label: String, base: float, total: float, fmt: String, good: String, dim: String) -> String:
	var line := "%s  %s" % [label, fmt % total]
	if absf(total - base) > 0.005:
		line += "  [color=#%s](base %s, [color=#%s]%+.0f %%[/color])[/color]" % [dim, fmt % base, good,
				(total / base - 1.0) * 100.0 if base > 0.0 else 100.0]
	return line + "\n"


static func _enchant_summary(e: EnchantmentData) -> String:
	var parts := PackedStringArray()
	if e.bonus_damage != 0.0:
		parts.append("%+.0f daño" % e.bonus_damage)
	if e.bonus_armor != 0.0:
		parts.append("%+.0f armadura" % e.bonus_armor)
	if e.bonus_attack_speed != 0.0:
		parts.append("%+.0f %% velocidad" % (e.bonus_attack_speed * 100.0))
	if e.bonus_crit_chance != 0.0:
		parts.append("%+.0f %% crítico" % (e.bonus_crit_chance * 100.0))
	if absf(e.bonus_stamina_cost_mult - 1.0) > 0.001:
		parts.append("%+.0f %% estamina" % ((e.bonus_stamina_cost_mult - 1.0) * 100.0))
	if e.special_effect_id != "":
		parts.append(EnchantmentData.effect_display_name(e.special_effect_id))
	return ", ".join(parts)
