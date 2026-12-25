extends CanvasLayer
## Final y créditos.

const TEXTO := [
	"El ascensor baja. No recuerdo que el sanatorio tuviera sótano.",
	"Alguien respira despacio, a mi lado, con el compás de Clara.",
	"«Has tardado mucho», dice.",
	"Y se levanta el velo.",
]
const CREDITOS := "VALDESOMBRA\n\nHecho con Godot 4\n\n\nCasas, muebles y ruinas\nFurniture & Home Studio\n\nÁrboles y plantas\nGenerador de Árboles\n\nCielos\nEntorno Studio\n\nAnimales\nAureus Fauna\n\nInterfaz y objetos\nLumbre\n\nSonidos\nForja de Sonidos\n\nPlano del pueblo\nMapa Cenital\n\nIglesia, coche y criatura\nBob\n\n\nRata: iRahulRajput, CC-BY 4.0 (sketchfab.com/rt699448)\nVoz de la rata: Matteo Marcandella, CC-BY 4.0\nIconos: game-icons.net, CC-BY 3.0\nMúsica del menú: TokyoGeisha, CC0\nAmbientes: Joth, CC0\nRespiración: primbal, CC0\nLos demás, en CREDITOS.txt\n\n\nEl pueblo se inspira en Belchite viejo (Zaragoza).\nEl sanatorio, en Beelitz-Heilstätten (Alemania).\n\n\n\nGracias por jugar"


func _ready() -> void:
	var fondo := ColorRect.new()
	fondo.color = Color.BLACK
	fondo.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(fondo)
	var m := AudioStreamPlayer.new()
	m.stream = load("res://sonidos/musica_menu.ogg")
	m.volume_db = -30.0
	add_child(m)
	m.play()
	create_tween().tween_property(m, "volume_db", -9.0, 6.0)
	var l := Interfaz._letra("", Interfaz.MAQUINA, 42, Interfaz.TINTA, self)
	l.set_anchors_preset(Control.PRESET_FULL_RECT)
	for t: String in TEXTO:
		l.text = t
		l.modulate.a = 0.0
		var a := create_tween()
		a.tween_property(l, "modulate:a", 1.0, 1.2)
		a.tween_interval(3.2)
		a.tween_property(l, "modulate:a", 0.0, 1.0)
		await a.finished
	Interfaz.sonar("susto", 2.0)
	await get_tree().create_timer(2.5).timeout
	var c := Interfaz._letra(CREDITOS, Interfaz.ESTRECHA, 30, Color("a8a59b"), self)
	c.set_anchors_preset(Control.PRESET_TOP_WIDE)
	await get_tree().process_frame
	c.position.y = get_viewport().get_visible_rect().size.y
	var s := create_tween()
	s.tween_property(c, "position:y", -c.size.y, 48.0)
	await s.finished
	Juego.ir_al_menu()


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		Juego.ir_al_menu()
