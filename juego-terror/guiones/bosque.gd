extends Nivel
## Nivel 1. El camino: sin peligro real. Aprender a mirar, a oír y a desconfiar.

@export var camino := PackedVector2Array()

var _abriendo := false


func empezar() -> void:
	$Objetos/Verja.usado.connect(_verja)
	$Notas/Nota_carta_de_clara.usado.connect(func(_j: Jugador) -> void:
		await esperar(0.5)
		Interfaz.decir("Trece años sin saber nada de ella. Y ahora esto."))
	$Objetos/Linterna.usado.connect(func(j: Jugador) -> void:
		j.linterna_encendida = true
		Juego.banderas["linterna_encendida"] = true
		Interfaz.decir("F  Linterna     R  Cambiar pilas     Tab  Objetos", 5.0))
	$Objetos/LlaveDeLaVerja.usado.connect(func(_j: Jugador) -> void: _golpes())
	await esperar(3.5)
	if Lumbre.contar("linterna") == 0:
		Interfaz.decir("El motor está muerto. Tengo una linterna en el coche.")


func superficie_en(j: Jugador) -> String:
	var n := bajo(j)
	if n and n.name != "SueloSolido":
		return "madera"
	var p := Vector2(j.global_position.x, j.global_position.z)
	var d := 1e9
	for i in camino.size() - 1:
		d = minf(d, p.distance_to(Geometry2D.get_closest_point_to_segment(p, camino[i], camino[i + 1])))
	return "tierra" if d < 1.7 else "hojas"


func suceso(nombre: String) -> void:
	match nombre:
		"sombra":
			enlutada.aparecer($Sucesos/SombraCamino.global_transform, 17.0)
			Interfaz.sonar("subida", -12.0, 0.7)
			await enlutada.perdida
			await esperar(1.0)
			Interfaz.decir("¿Hola? ¿Hay alguien ahí?")
		"cuervos":
			Interfaz.sonar_en(load("res://sonidos/cuervo.ogg"), $Sucesos/Cuervos.global_position, 6.0, 80.0)
			await esperar(0.5)
			Interfaz.sonar_en(load("res://aureus_fauna/sonidos/cuervo-1.ogg"), $Sucesos/Cuervos.global_position, 4.0, 80.0)
		"aullido":
			Interfaz.sonar_en(load("res://sonidos/lobo.ogg"), $Sucesos/Lobo.global_position, 6.0, 160.0)
		"rama":
			Interfaz.sonar_en(load("res://sonidos/cruje.ogg"), jugador.global_position + jugador.global_basis.z * 5.0, 4.0, 30.0)
		"detras":
			enlutada.aparecer($Sucesos/SombraArboles.global_transform, 12.0, true)
			Interfaz.sonar_en(load("res://sonidos/susurros.ogg"), $Sucesos/SombraArboles.global_position, 2.0, 40.0)


## Al coger la llave llaman a la puerta. Tres golpes, como dice el bando.
func _golpes() -> void:
	await esperar(2.5)
	for i in 3:
		Interfaz.sonar_en(load("res://sonidos/paso_madera_%d.ogg" % (i + 1)), $Sucesos/Puerta.global_position, 16.0, 30.0)
		await esperar(0.55)
	jugador.sacudir(0.4)
	await esperar(1.2)
	Interfaz.decir("Aquí no vive nadie desde hace años.")


func _verja(_j: Jugador) -> void:
	if _abriendo:
		return
	if Lumbre.contar("llave_de_la_verja") == 0:
		Interfaz.sonar("metal_cae", -10.0, 1.3)
		Interfaz.decir("Cadena y candado. La cabaña del guarda no puede estar lejos.")
		return
	_abriendo = true
	$Objetos/Verja.activo = false
	Lumbre.quitar("llave_de_la_verja", 1)
	Lumbre.completar("el_camino", 2)
	Interfaz.sonar("cerradura_abre", 0.0)
	await esperar(0.7)
	Interfaz.sonar_en(load("res://sonidos/puerta.ogg"), $Objetos/Verja.global_position, 6.0)
	var t := create_tween().set_parallel().set_ease(Tween.EASE_IN_OUT).set_trans(Tween.TRANS_SINE)
	t.tween_property($Verja/HojaIzquierda, "rotation:y", 1.5, 2.6)
	t.tween_property($Verja/HojaDerecha, "rotation:y", -1.5, 2.6)
	await t.finished
	Juego.cambiar_nivel("pueblo")
