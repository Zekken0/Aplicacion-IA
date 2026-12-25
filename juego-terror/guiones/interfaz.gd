extends CanvasLayer
## Todo lo que va sobre la imagen y no es de Lumbre: carga, notas, avisos, pausa, muerte y el filtro de película.

const TINTA := Color("d9d6cc")
const SANGRE := Color("9a2f26")
const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

var MAQUINA: Font = load("res://lumbre/fuentes/special_elite.ttf")
var ESTRECHA: Font = load("res://lumbre/fuentes/barlow_condensed.ttf")
var leyendo := false
var _filtro: ColorRect
var _capa_filtro: CanvasLayer
var _punto: ColorRect
var _rotulo: Label
var _voz: Label
var _aviso: Label
var _aviso_icono: TextureRect
var _negro: ColorRect
var _rendija: Control
var _nota: Control
var _hoja_titulo: Label
var _hoja_texto: Label
var _hoja_imagen: TextureRect
var _carga: Control
var _carga_titulo: Label
var _carga_consejo: Label
var _carga_barra: ColorRect
var _pausa: Control
var _muerte: Control
var _altavoz: AudioStreamPlayer
var _ambiente_carga: AudioStreamPlayer
var _turno_voz := 0


func _ready() -> void:
	layer = 20
	process_mode = Node.PROCESS_MODE_ALWAYS
	_altavoz = AudioStreamPlayer.new()
	_altavoz.stream = AudioStreamPolyphonic.new()
	_altavoz.bus = &"Efectos"
	add_child(_altavoz)
	_altavoz.play()
	_ambiente_carga = AudioStreamPlayer.new()
	_ambiente_carga.stream = load("res://sonidos/viento.ogg")
	_ambiente_carga.volume_db = -60.0
	add_child(_ambiente_carga)

	_capa_filtro = CanvasLayer.new()
	_capa_filtro.layer = 0
	add_child(_capa_filtro)
	_filtro = _rect(Color.WHITE)
	_filtro.material = ShaderMaterial.new()
	_filtro.material.shader = load("res://sombreadores/pelicula.gdshader")
	_capa_filtro.add_child(_filtro)

	_rendija = _hacer_rendija()
	_punto = ColorRect.new()
	_punto.color = Color(1, 1, 1, 0.35)
	_punto.size = Vector2(4, 4)
	_punto.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_punto.set_anchors_preset(Control.PRESET_CENTER)
	add_child(_punto)
	_punto.position -= Vector2(2, 2)
	_rotulo = _letra("", ESTRECHA, 26, TINTA)
	_colocar(_rotulo, 0.5, 0.5, Vector2(-300, 34), Vector2(600, 40))
	_voz = _letra("", ESTRECHA, 32, TINTA)
	_colocar(_voz, 0.5, 1.0, Vector2(-600, -190), Vector2(1200, 60))
	_voz.modulate.a = 0.0
	_aviso = _letra("", ESTRECHA, 28, TINTA)
	_colocar(_aviso, 0.5, 1.0, Vector2(-300, -290), Vector2(600, 44))
	_aviso.modulate.a = 0.0
	_aviso_icono = TextureRect.new()
	_aviso_icono.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_aviso_icono.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_aviso_icono.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_aviso_icono.modulate.a = 0.0
	add_child(_aviso_icono)
	_colocar(_aviso_icono, 0.5, 1.0, Vector2(-60, -420), Vector2(120, 120))

	_hacer_nota()
	_negro = _rect(Color(0, 0, 0, 0))
	add_child(_negro)
	_hacer_muerte()
	_hacer_pausa()
	_hacer_carga()
	modo_juego(false)


# ---------- Piezas ----------

func _rect(c: Color) -> ColorRect:
	var r := ColorRect.new()
	r.color = c
	r.set_anchors_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


func _letra(t: String, f: Font, tam: int, c: Color, padre: Node = self) -> Label:
	var l := Label.new()
	l.text = t
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.add_theme_font_override("font", f)
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", c)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	l.add_theme_constant_override("shadow_offset_y", 2)
	padre.add_child(l)
	return l


func _colocar(c: Control, ax: float, ay: float, pos: Vector2, tam: Vector2) -> void:
	c.anchor_left = ax
	c.anchor_right = ax
	c.anchor_top = ay
	c.anchor_bottom = ay
	c.offset_left = pos.x
	c.offset_top = pos.y
	c.offset_right = pos.x + tam.x
	c.offset_bottom = pos.y + tam.y


## Botón de texto, sin caja: un filo rojo aparece al señalarlo.
func boton(t: String, hacer: Callable, tam := 34) -> Button:
	var b := Button.new()
	b.text = t
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_override("font", MAQUINA)
	b.add_theme_font_size_override("font_size", tam)
	b.add_theme_color_override("font_color", Color("a8a59b"))
	b.add_theme_color_override("font_hover_color", Color("f2efe6"))
	b.add_theme_color_override("font_focus_color", Color("f2efe6"))
	b.add_theme_color_override("font_pressed_color", SANGRE)
	b.add_theme_color_override("font_disabled_color", Color("4c4b47"))
	var liso := StyleBoxFlat.new()
	liso.bg_color = Color(0, 0, 0, 0)
	liso.content_margin_left = 22
	liso.content_margin_top = 8
	liso.content_margin_bottom = 8
	var filo := liso.duplicate() as StyleBoxFlat
	filo.bg_color = Color(0.6, 0.18, 0.15, 0.10)
	filo.border_width_left = 3
	filo.border_color = SANGRE
	for e in ["normal", "disabled"]:
		b.add_theme_stylebox_override(e, liso)
	for e in ["hover", "pressed", "focus"]:
		b.add_theme_stylebox_override(e, filo)
	b.pressed.connect(func() -> void:
		sonar_ui("tocar")
		hacer.call())
	b.mouse_entered.connect(func() -> void:
		if not b.disabled:
			sonar_ui("pasar", -10.0))
	return b


## Panel de ajustes, compartido por el menú y la pausa.
func panel_ajustes() -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	var fila := func(t: String, c: Control) -> void:
		var h := HBoxContainer.new()
		var l := _letra(t, ESTRECHA, 26, Color("a8a59b"), h)
		l.custom_minimum_size.x = 260
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		c.custom_minimum_size = Vector2(320, 40)
		c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(c)
		v.add_child(h)
	for a: Array in [["Volumen", "volumen", 0.0, 1.0], ["Sensibilidad del ratón", "sensibilidad", 0.2, 3.0], ["Brillo", "brillo", 0.7, 1.6], ["Tambaleo al andar", "tambaleo", 0.0, 1.5]]:
		var s := HSlider.new()
		s.min_value = a[2]
		s.max_value = a[3]
		s.step = 0.05
		s.value = Juego.ajustes[a[1]]
		s.value_changed.connect(func(x: float) -> void: Juego.ajustar(a[1], x))
		fila.call(a[0], s)
	var o := OptionButton.new()
	o.add_theme_font_override("font", ESTRECHA)
	o.add_theme_font_size_override("font_size", 24)
	for t in ["Baja", "Media", "Alta"]:
		o.add_item(t)
	o.selected = Juego.ajustes.calidad
	o.item_selected.connect(func(i: int) -> void: Juego.ajustar("calidad", i))
	fila.call("Calidad gráfica", o)
	var c := CheckButton.new()
	c.button_pressed = Juego.ajustes.pantalla_completa
	c.toggled.connect(func(x: bool) -> void: Juego.ajustar("pantalla_completa", x))
	fila.call("Pantalla completa", c)
	return v


# ---------- En el juego ----------

func modo_juego(si: bool) -> void:
	Lumbre.visible = si
	Lumbre.set_process_unhandled_key_input(si)
	_capa_filtro.visible = si
	_punto.visible = si
	_rotulo.visible = si
	_muerte.hide()
	_pausa.hide()
	_nota.hide()
	_rendija.hide()
	leyendo = false
	if not si:
		_voz.modulate.a = 0.0
		_aviso.modulate.a = 0.0
		_aviso_icono.modulate.a = 0.0
	_negro.color.a = 0.0
	miedo(0.0, 0.0)


func apuntar(t: String) -> void:
	_rotulo.text = "E   " + t if t else ""
	_punto.color.a = 0.9 if t else 0.28


func decir(t: String, segundos := 3.5) -> void:
	_turno_voz += 1
	var yo := _turno_voz
	_voz.text = t
	create_tween().tween_property(_voz, "modulate:a", 1.0, 0.25)
	await get_tree().create_timer(segundos + t.length() * 0.025, false).timeout
	if yo == _turno_voz:
		create_tween().tween_property(_voz, "modulate:a", 0.0, 0.6)


func recogido(id: String, n: int) -> void:
	var o: Dictionary = BaseLumbre.objeto(id)
	_aviso.text = o.nombre + (" ×%d" % n if n > 1 else "")
	for ruta in ["res://lumbre/objetos/%s.png" % id, "res://lumbre/iconos/%s.png" % o.get("icono", "")]:
		if ResourceLoader.exists(ruta):
			_aviso_icono.texture = load(ruta)
			break
	var t := create_tween()
	t.set_parallel()
	t.tween_property(_aviso, "modulate:a", 1.0, 0.25)
	t.tween_property(_aviso_icono, "modulate:a", 1.0, 0.25)
	t.chain().tween_interval(2.2)
	t.chain().tween_property(_aviso, "modulate:a", 0.0, 0.6)
	t.tween_property(_aviso_icono, "modulate:a", 0.0, 0.6)


func sonar(nombre: String, db := 0.0, tono := 1.0) -> void:
	if _altavoz.playing:
		_altavoz.get_stream_playback().play_stream(load("res://sonidos/%s.ogg" % nombre), 0.0, db, tono)


func sonar_ui(nombre: String, db := -4.0) -> void:
	if _altavoz.playing:
		_altavoz.get_stream_playback().play_stream(load("res://lumbre/sonidos/terror_%s.ogg" % nombre), 0.0, db)


func sonar_en(s: AudioStream, donde: Vector3, db := 0.0, alcance := 40.0, bus := &"Efectos") -> void:
	var a := AudioStreamPlayer3D.new()
	a.stream = s
	a.volume_db = db
	a.max_distance = alcance
	a.unit_size = 6.0
	a.bus = bus
	get_tree().current_scene.add_child(a)
	a.global_position = donde
	a.finished.connect(a.queue_free)
	a.play()


func miedo(tension: float, cansancio: float) -> void:
	_filtro.material.set_shader_parameter("tension", tension)
	_filtro.material.set_shader_parameter("cansancio", cansancio)


## Un parpadeo a negro, para que algo desaparezca sin verse cómo.
func corte(segundos: float) -> void:
	_negro.color = Color(0, 0, 0, 1)
	create_tween().tween_property(_negro, "color:a", 0.0, segundos * 2.0).set_delay(segundos)


func fundir(a: float, segundos: float) -> void:
	var t := create_tween()
	t.tween_property(_negro, "color:a", a, segundos)
	await t.finished


func rendija(si: bool) -> void:
	_rendija.visible = si


func _hacer_rendija() -> Control:
	var c := Control.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(c)
	var r := _rect(Color.WHITE)
	r.material = ShaderMaterial.new()
	r.material.shader = load("res://sombreadores/rendija.gdshader")
	c.add_child(r)
	c.hide()
	return c


# ---------- Notas ----------

func _hacer_nota() -> void:
	_nota = Control.new()
	_nota.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_nota)
	_nota.add_child(_rect(Color(0, 0, 0, 0.72)))
	var hoja := ColorRect.new()
	hoja.material = ShaderMaterial.new()
	hoja.material.shader = load("res://sombreadores/papel.gdshader")
	_nota.add_child(hoja)
	_colocar(hoja, 0.5, 0.5, Vector2(-360, -450), Vector2(720, 900))
	hoja.rotation = -0.012
	hoja.pivot_offset = Vector2(360, 450)
	_hoja_imagen = TextureRect.new()
	_hoja_imagen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hoja_imagen.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	hoja.add_child(_hoja_imagen)
	_colocar(_hoja_imagen, 0, 0, Vector2(70, 160), Vector2(580, 640))
	_hoja_titulo = _letra("", MAQUINA, 36, Color("2a211a"), hoja)
	_colocar(_hoja_titulo, 0, 0, Vector2(70, 70), Vector2(580, 60))
	_hoja_texto = _letra("", MAQUINA, 26, Color("33291f"), hoja)
	_colocar(_hoja_texto, 0, 0, Vector2(84, 160), Vector2(552, 660))
	for l: Label in [_hoja_titulo, _hoja_texto]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		l.vertical_alignment = VERTICAL_ALIGNMENT_TOP
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0))
		l.add_theme_constant_override("line_spacing", 6)
	var pie := _letra("E   Guardar la hoja", ESTRECHA, 26, TINTA, _nota)
	_colocar(pie, 0.5, 1.0, Vector2(-300, -62), Vector2(600, 40))
	_nota.hide()


func leer(id: String) -> void:
	var f: Dictionary = BaseLumbre.ficha(id)
	_abrir_hoja(f.get("titulo", ""), f.get("texto", ""), null)


func ver_imagen(titulo: String, t: Texture2D) -> void:
	_abrir_hoja(titulo, "", t)


func _abrir_hoja(titulo: String, texto: String, t: Texture2D) -> void:
	_hoja_titulo.text = titulo
	_hoja_texto.text = texto
	_hoja_imagen.texture = t
	sonar("papel", -2.0)
	leyendo = true
	Lumbre.set_process_unhandled_key_input(false)
	get_tree().paused = true
	_nota.modulate.a = 0.0
	_nota.show()
	create_tween().tween_property(_nota, "modulate:a", 1.0, 0.2)


func _cerrar_hoja() -> void:
	leyendo = false
	_nota.hide()
	sonar("papel", -8.0, 1.2)
	get_tree().paused = false
	Lumbre.set_process_unhandled_key_input(true)


func _input(e: InputEvent) -> void:
	if leyendo:
		if e.is_action_pressed("usar") or e.is_action_pressed("ui_cancel") or (e is InputEventMouseButton and e.pressed):
			_cerrar_hoja()
		if not e is InputEventMouseMotion:
			get_viewport().set_input_as_handled()


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel") and Juego.en_partida and not Juego.cargando and Lumbre.abierta() == "" and not _muerte.visible:
		pausar(not _pausa.visible)
		get_viewport().set_input_as_handled()


func _notification(que: int) -> void:
	if que == NOTIFICATION_APPLICATION_FOCUS_OUT and is_node_ready() and Juego.en_partida and not Juego.cargando and not get_tree().paused and not _muerte.visible and not OS.has_feature("editor_hint") and not Juego.has_meta("prueba"):
		pausar(true)


# ---------- Pausa ----------

func _hacer_pausa() -> void:
	_pausa = Control.new()
	_pausa.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_pausa)
	_pausa.add_child(_rect(Color(0.01, 0.012, 0.012, 0.86)))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	_pausa.add_child(v)
	_colocar(v, 0.0, 0.5, Vector2(150, -300), Vector2(620, 600))
	var t := _letra("Pausa", MAQUINA, 60, TINTA, v)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	v.add_child(boton("Seguir", pausar.bind(false)))
	v.add_child(boton("Volver al inicio del nivel", func() -> void:
		pausar(false)
		Juego.reintentar()))
	v.add_child(boton("Salir al menú", func() -> void:
		pausar(false)
		Juego.ir_al_menu()))
	var a := panel_ajustes()
	_pausa.add_child(a)
	_colocar(a, 1.0, 0.5, Vector2(-760, -190), Vector2(620, 400))
	_pausa.hide()


func pausar(si: bool) -> void:
	_pausa.visible = si
	get_tree().paused = si
	Lumbre.set_process_unhandled_key_input(not si)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if si else Input.MOUSE_MODE_CAPTURED
	sonar_ui("abrir" if si else "cerrar")


# ---------- Muerte ----------

func _hacer_muerte() -> void:
	_muerte = Control.new()
	_muerte.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_muerte)
	_muerte.add_child(_rect(Color.BLACK))
	var t := _letra("Te ha encontrado", MAQUINA, 76, SANGRE, _muerte)
	_colocar(t, 0.5, 0.5, Vector2(-700, -160), Vector2(1400, 110))
	var v := VBoxContainer.new()
	_muerte.add_child(v)
	_colocar(v, 0.5, 0.5, Vector2(-190, 30), Vector2(380, 160))
	v.add_child(boton("Levantarse", Juego.reintentar))
	v.add_child(boton("Salir al menú", Juego.ir_al_menu))
	_muerte.hide()


func muerte() -> void:
	Lumbre.visible = false
	Lumbre.set_process_unhandled_key_input(false)
	sonar("susto", 0.0)
	_muerte.modulate.a = 1.0
	_muerte.show()
	apuntar("")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().paused = true


# ---------- Pantalla de carga ----------

func _hacer_carga() -> void:
	_carga = Control.new()
	_carga.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_carga)
	_carga.add_child(_rect(Color.BLACK))
	var humo := _rect(Color.WHITE)
	humo.material = ShaderMaterial.new()
	humo.material.shader = load("res://sombreadores/humo_carga.gdshader")
	_carga.add_child(humo)
	_carga_titulo = _letra("", MAQUINA, 84, TINTA, _carga)
	_colocar(_carga_titulo, 0.5, 0.5, Vector2(-800, -110), Vector2(1600, 120))
	_carga_consejo = _letra("", ESTRECHA, 30, Color("8d8b82"), _carga)
	_colocar(_carga_consejo, 0.5, 1.0, Vector2(-700, -170), Vector2(1400, 50))
	var via := ColorRect.new()
	via.color = Color(1, 1, 1, 0.08)
	_carga.add_child(via)
	_colocar(via, 0.5, 1.0, Vector2(-240, -100), Vector2(480, 2))
	_carga_barra = ColorRect.new()
	_carga_barra.color = SANGRE
	via.add_child(_carga_barra)
	_carga_barra.size = Vector2(0, 2)
	_carga.hide()


func abrir_carga(titulo: String, consejo: String) -> void:
	_carga_titulo.text = titulo
	_carga_consejo.text = consejo
	_carga_barra.size.x = 0.0
	_carga.modulate.a = 0.0
	_carga.show()
	_ambiente_carga.play()
	var t := create_tween().set_parallel()
	t.tween_property(_carga, "modulate:a", 1.0, 0.45)
	t.tween_property(_ambiente_carga, "volume_db", -14.0, 0.8)
	await t.finished


func avance_carga(x: float) -> void:
	_carga_barra.size.x = maxf(_carga_barra.size.x, 480.0 * x)


func cerrar_carga() -> void:
	var t := create_tween().set_parallel()
	t.tween_property(_carga, "modulate:a", 0.0, 0.9)
	t.tween_property(_ambiente_carga, "volume_db", -60.0, 1.4)
	await t.finished
	_carga.hide()
	_ambiente_carga.stop()
