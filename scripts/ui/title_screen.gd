extends Control
## Pantalla de título (escena principal del proyecto).
##
## - Fondo: el mapa dibujado de Valdeniebla, oscurecido, con viñeta y una niebla
##   que se desplaza despacio.
## - Botones: Continuar (si hay partida guardada), Nueva partida, Ajustes, Créditos y Salir.
## - Nueva partida con una partida guardada pide un segundo toque (la sobrescribe).
## - Botón Atrás de Android / Escape: cierra el panel abierto; si no hay ninguno,
##   pide confirmación para salir.
## Funciona igual con ratón, teclado/mando y pantalla táctil.

const GAME_SCENE := "res://scenes/ui/LoadingScreen.tscn"
const BACKGROUND := preload("res://assets/ui/map/mapa_dibujado.jpg")
const MUSIC := preload("res://assets/music/ambiente_oscuro.ogg")

const CREDITS_TEXT := """[center][font_size=26][color=#dbad61]VALDENIEBLA[/color][/font_size]
[i]Un proyecto de Zekken0[/i]

[color=#dbad61]Motor[/color]
Godot Engine 4 (licencia MIT)

[color=#dbad61]Modelos 3D[/color]
Quaternius: Nature, Fantasy Props, Medieval Village y Bestiary (CC0)
Brazos en primera persona: DJMaesen (CC-BY 4.0)
Espada medieval: LowSeb (CC-BY 4.0)
Escudo: ArtLeaving (CC-BY 4.0)
Jefe y animaciones: Mixamo (Adobe)

[color=#dbad61]Efectos visuales[/color]
Brackeys VFX Bundle y Binbun3D (CC0)

[color=#dbad61]Tipografías[/color]
Cinzel, Alegreya y Alegreya SC (SIL Open Font License)

[color=#dbad61]Música y sonido[/color]
Bandas sonoras aportadas por el autor
Efectos: 400 Sounds Pack

[i]La lista completa está en CREDITS.md[/i][/center]"""

var _music: AudioStreamPlayer
var _menu: VBoxContainer
var _settings_panel: Control
var _credits_panel: Control
var _quit_button: Button
var _quit_armed := false
var _new_button: Button
var _new_armed := false
var _fog: ColorRect
var _time := 0.0


func _ready() -> void:
	Registro.note("Pantalla de título")
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	theme = load("res://resources/ui/tema_medieval.tres")
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_build_background()
	_build_menu()
	_settings_panel = _build_overlay("Ajustes", _make_settings())
	_credits_panel = _build_overlay("Créditos", _make_credits())
	_play_music()
	Ajustes.back_requested.connect(_on_back)
	_menu.get_child(0).grab_focus.call_deferred()
	modulate.a = 0.0
	create_tween().tween_property(self, "modulate:a", 1.0, 0.8)


# --- Construcción -------------------------------------------------------------

func _build_background() -> void:
	var black := ColorRect.new()
	black.color = Color(0.02, 0.018, 0.016)
	black.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(black)

	var map := TextureRect.new()
	map.texture = BACKGROUND
	map.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	map.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	map.set_anchors_preset(Control.PRESET_FULL_RECT)
	map.modulate = Color(0.42, 0.38, 0.34)
	map.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(map)

	# Niebla y viñeta en un solo sombreador barato.
	_fog = ColorRect.new()
	_fog.set_anchors_preset(Control.PRESET_FULL_RECT)
	_fog.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = """shader_type canvas_item;
uniform float t = 0.0;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
	return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void fragment(){
	vec2 uv = UV;
	float fog = n(uv * 3.0 + vec2(t * 0.03, t * 0.01)) * 0.6 + n(uv * 7.0 - vec2(t * 0.05, 0.0)) * 0.4;
	float vig = smoothstep(0.25, 0.95, length(uv - vec2(0.5)) * 1.25);
	vec3 col = mix(vec3(0.42, 0.40, 0.38), vec3(0.0), vig);
	COLOR = vec4(col, clamp(fog * 0.28 * (1.0 - vig) + vig * 0.92, 0.0, 1.0));
}"""
	mat.shader = sh
	_fog.material = mat
	add_child(_fog)


func _build_menu() -> void:
	var center := VBoxContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.alignment = BoxContainer.ALIGNMENT_CENTER
	center.add_theme_constant_override("separation", 6)
	add_child(center)

	var title := Label.new()
	title.text = "VALDENIEBLA"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_override("font", UIStyle.FONT_TITLE)
	title.add_theme_font_size_override("font_size", 92)
	title.add_theme_color_override("font_color", UIStyle.GOLD)
	title.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	title.add_theme_constant_override("shadow_offset_x", 0)
	title.add_theme_constant_override("shadow_offset_y", 4)
	title.add_theme_constant_override("shadow_outline_size", 14)
	center.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "donde la niebla no olvida"
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_font_override("font", UIStyle.FONT_ITALIC)
	subtitle.add_theme_font_size_override("font_size", 26)
	subtitle.add_theme_color_override("font_color", UIStyle.PARCHMENT_DIM)
	center.add_child(subtitle)

	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 44)
	center.add_child(gap)

	_menu = VBoxContainer.new()
	_menu.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_menu.add_theme_constant_override("separation", 14)
	center.add_child(_menu)
	if Partida.has_save():
		var cont := _menu_button("Continuar", _on_continue)
		var info := Partida.describe_save()
		if not info.is_empty():
			cont.text = "Continuar  ·  %s" % info
	_new_button = _menu_button("Nueva partida", _on_new_game)
	_menu_button("Ajustes", _open_overlay.bind(true))
	_menu_button("Créditos", _open_overlay.bind(false))
	_quit_button = _menu_button("Salir del juego", _on_quit)

	var version := Label.new()
	version.text = "Fase 1 · versión de prueba"
	version.theme_type_variation = &"HintLabel"
	version.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	version.position = Vector2(-20, -20)
	version.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	version.grow_vertical = Control.GROW_DIRECTION_BEGIN
	add_child(version)


func _menu_button(text: String, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(380, 66)
	b.add_theme_font_override("font", UIStyle.FONT_HEADING)
	b.add_theme_font_size_override("font_size", 28)
	b.pressed.connect(action)
	b.pressed.connect(func() -> void: Sfx.play(&"menu_tab"))
	_menu.add_child(b)
	return b


## Panel centrado con título, contenido y botón Volver.
func _build_overlay(title_text: String, content: Control) -> Control:
	var shade := ColorRect.new()
	shade.color = Color(0, 0, 0, 0.55)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.visible = false
	add_child(shade)

	var frame := PanelContainer.new()
	frame.theme_type_variation = &"FramePanel"
	frame.set_anchors_preset(Control.PRESET_FULL_RECT)
	frame.anchor_left = 0.14
	frame.anchor_right = 0.86
	frame.anchor_top = 0.08
	frame.anchor_bottom = 0.92
	shade.add_child(frame)

	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 26)
	frame.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	margin.add_child(box)

	var head := HBoxContainer.new()
	box.add_child(head)
	var title := Label.new()
	title.text = title_text
	title.theme_type_variation = &"TitleLabel"
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	var back := Button.new()
	back.text = "✕  Volver"
	back.custom_minimum_size = Vector2(170, 52)
	back.pressed.connect(_close_overlays)
	head.add_child(back)

	content.size_flags_vertical = Control.SIZE_EXPAND_FILL
	box.add_child(content)
	return shade


func _make_settings() -> Control:
	var panel := SettingsPanel.new()
	panel.show_exit_buttons = false
	return panel


func _make_credits() -> Control:
	var text := RichTextLabel.new()
	text.bbcode_enabled = true
	text.text = CREDITS_TEXT
	text.fit_content = false
	text.scroll_active = true
	text.add_theme_font_override("normal_font", UIStyle.FONT_BODY)
	text.add_theme_font_override("italics_font", UIStyle.FONT_ITALIC)
	text.add_theme_font_size_override("normal_font_size", 20)
	text.add_theme_font_size_override("italics_font_size", 20)
	text.add_theme_color_override("default_color", UIStyle.PARCHMENT)
	return text


func _play_music() -> void:
	_music = AudioStreamPlayer.new()
	_music.stream = MUSIC
	_music.bus = &"Musica"
	_music.volume_db = -40.0
	add_child(_music)
	_music.play()
	create_tween().tween_property(_music, "volume_db", -4.0, 2.5)


# --- Acciones -----------------------------------------------------------------

func _process(delta: float) -> void:
	_time += delta
	(_fog.material as ShaderMaterial).set_shader_parameter(&"t", _time)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(&"ui_cancel") or event.is_action_pressed(&"toggle_mouse"):
		get_viewport().set_input_as_handled()
		_on_back()


func _on_back() -> void:
	if _settings_panel.visible or _credits_panel.visible:
		_close_overlays()
	else:
		_on_quit()


func _open_overlay(settings: bool) -> void:
	_settings_panel.visible = settings
	_credits_panel.visible = not settings
	_menu.visible = false


func _close_overlays() -> void:
	_settings_panel.visible = false
	_credits_panel.visible = false
	_menu.visible = true
	_menu.get_child(0).grab_focus()


func _on_continue() -> void:
	if not Partida.load_game():
		return
	_start_game()


func _on_new_game() -> void:
	# Con partida guardada, hace falta confirmar: la nueva la sobrescribirá.
	if Partida.has_save() and not _new_armed:
		_new_armed = true
		_new_button.text = "¿Empezar de cero? Toca otra vez"
		await get_tree().create_timer(3.0).timeout
		if is_instance_valid(_new_button):
			_new_armed = false
			_new_button.text = "Nueva partida"
		return
	Registro.note("Nueva partida")
	Partida.new_game()
	Partida.delete_save()
	_start_game()


func _start_game() -> void:
	for b in _menu.get_children():
		(b as Button).disabled = true
	var tw := create_tween().set_parallel()
	tw.tween_property(self, "modulate:a", 0.0, 0.6)
	tw.tween_property(_music, "volume_db", -40.0, 0.6)
	await tw.finished
	get_tree().change_scene_to_file(GAME_SCENE)


## Salir pide un segundo toque para evitar cerrar por error.
func _on_quit() -> void:
	if _quit_armed:
		Registro.note("Salir del juego desde el título")
		get_tree().quit()
		return
	_quit_armed = true
	_quit_button.text = "¿Seguro? Toca otra vez"
	await get_tree().create_timer(3.0).timeout
	if is_instance_valid(_quit_button):
		_quit_armed = false
		_quit_button.text = "Salir del juego"
