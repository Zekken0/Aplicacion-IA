extends Node3D
## Menú principal. Si esperas lo suficiente, ella sale de la iglesia.

var _capa: CanvasLayer
var _ajustes: Control
var _t := 0.0
var _musica: AudioStreamPlayer

@onready var camara: Camera3D = $Camara
@onready var _reposo := camara.transform


func _enter_tree() -> void:
	# La criatura del menú solo es decorado: aquí no hay jugador que perseguir.
	$Enlutada.process_mode = Node.PROCESS_MODE_DISABLED


func _ready() -> void:
	Juego.ajustar_entorno($Entorno.environment)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_musica = AudioStreamPlayer.new()
	_musica.stream = load("res://sonidos/musica_menu.ogg")
	_musica.volume_db = -9.0
	add_child(_musica)
	_musica.play()
	_capa = CanvasLayer.new()
	add_child(_capa)
	var sombra := TextureRect.new()
	var g := GradientTexture2D.new()
	g.gradient = Gradient.new()
	g.gradient.colors = [Color(0, 0, 0, 0.86), Color(0, 0, 0, 0.0)]
	sombra.texture = g
	sombra.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sombra.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sombra.anchor_right = 0.55
	sombra.anchor_bottom = 1.0
	_capa.add_child(sombra)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	_capa.add_child(v)
	Interfaz._colocar(v, 0.0, 0.5, Vector2(130, -260), Vector2(700, 600))
	var t := Interfaz._letra("Valdesombra", Interfaz.MAQUINA, 104, Interfaz.TINTA, v)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	var s := Interfaz._letra("Nadie contesta desde 1961", Interfaz.ESTRECHA, 30, Color("8d8b82"), v)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	var hueco := Control.new()
	hueco.custom_minimum_size.y = 46
	v.add_child(hueco)
	if Juego.hay_partida():
		v.add_child(Interfaz.boton("Continuar", Juego.continuar, 38))
	var nueva := Interfaz.boton("Partida nueva", Juego.partida_nueva, 38)
	v.add_child(nueva)
	v.add_child(Interfaz.boton("Ajustes y controles", func() -> void: _ajustes.visible = not _ajustes.visible, 38))
	v.add_child(Interfaz.boton("Salir", get_tree().quit, 38))
	_ajustes = VBoxContainer.new()
	_ajustes.add_child(Interfaz.panel_ajustes())
	var c := Interfaz._letra("\nWASD  Moverse     Ratón  Mirar\nMayús  Correr     C  Agacharse\nE  Usar     F  Linterna     R  Cambiar pilas\nTab  Objetos y archivos     Esc  Pausa", Interfaz.ESTRECHA, 26, Color("a8a59b"), _ajustes)
	c.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_capa.add_child(_ajustes)
	Interfaz._colocar(_ajustes, 1.0, 0.5, Vector2(-740, -250), Vector2(620, 560))
	_ajustes.hide()
	(v.get_child(3) as Button).grab_focus.call_deferred()
	await get_tree().create_timer(22.0).timeout
	var e: Node3D = $Enlutada
	e.global_transform = $Sucesos/Aparicion.global_transform
	e.show()
	await get_tree().create_timer(7.0).timeout
	Interfaz.corte(0.12)
	e.hide()


func _process(dt: float) -> void:
	_t += dt
	camara.transform = _reposo
	camara.position += Vector3(sin(_t * 0.11) * 0.35, sin(_t * 0.23) * 0.05, 0)
	camara.rotation += Vector3(sin(_t * 0.31) * 0.004, sin(_t * 0.17) * 0.014, sin(_t * 0.13) * 0.004)
