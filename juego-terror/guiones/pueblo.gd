extends Nivel
## Nivel 2. Valdesombra: calles abiertas, la primera persecución y el altar.

@export var calles := PackedVector2Array() ## Tramos empedrados, de dos en dos puntos

var _ofrendas := 0
var _falta_rayo := 12.0
var _abierta := false
var _saliendo := false


func empezar() -> void:
	$Objetos/CrucifijoDePlata.usado.connect(func(_j: Jugador) -> void: _primera_ofrenda(true))
	$Objetos/MedallaDeClara.usado.connect(func(_j: Jugador) -> void:
		Interfaz.decir("Clara…")
		_primera_ofrenda(false))
	$Objetos/Altar.usado.connect(_altar)
	$Objetos/LlaveDelSanatorio.usado.connect(_despierta)
	$Objetos/LlaveDelSanatorio.activo = false
	$Objetos/LlaveDelSanatorio.hide()
	$Objetos/Porton.usado.connect(_porton)
	$Notas/Plano.usado.connect(func(_j: Jugador) -> void:
		Interfaz.ver_imagen("Plano de Valdesombra", load("res://texturas/plano_pueblo.png")))
	$Sucesos/Relampago.light_energy = 0.0


func _process(dt: float) -> void:
	_falta_rayo -= dt
	if _falta_rayo < 0.0:
		_falta_rayo = randf_range(18.0, 42.0)
		_rayo()


func _rayo() -> void:
	var l: DirectionalLight3D = $Sucesos/Relampago
	var t := create_tween()
	t.tween_property(l, "light_energy", 2.6, 0.04)
	t.tween_property(l, "light_energy", 0.3, 0.09)
	t.tween_property(l, "light_energy", 1.8, 0.05)
	t.tween_property(l, "light_energy", 0.0, 0.5)
	await esperar(randf_range(1.2, 3.2))
	Interfaz.sonar("trueno", randf_range(-10.0, -4.0), randf_range(0.75, 1.0))


func superficie_en(j: Jugador) -> String:
	var n := bajo(j)
	if n and n.name == "Solido":
		return "piedra"
	if n and n.name != "SueloSolido":
		return "madera"
	var p := Vector2(j.global_position.x, j.global_position.z)
	for i in range(0, calles.size() - 1, 2):
		if p.distance_to(Geometry2D.get_closest_point_to_segment(p, calles[i], calles[i + 1])) < 2.6:
			return "grava"
	return "tierra" if p.length() < 50.0 else "hierba"


func suceso(nombre: String) -> void:
	match nombre:
		"plaza":
			Interfaz.sonar_en(load("res://sonidos/campana.ogg"), $Sucesos/Campana.global_position, 10.0, 260.0)
			enlutada.aparecer($Sucesos/PuertaIglesia.global_transform, 15.0)
			await esperar(3.0)
			Interfaz.decir("La campana. Clara tenía razón.")
		"cementerio":
			Interfaz.sonar_en(load("res://sonidos/susurros.ogg"), $Sucesos/Tumba.global_position, 4.0, 30.0)
		"iglesia":
			if enlutada.estado == Enlutada.Estado.QUIETA:
				enlutada.irse()
			Interfaz.sonar_en(load("res://sonidos/cuervo.ogg"), $Sucesos/Campana.global_position, 4.0, 90.0)
		"quemada":
			Interfaz.sonar_en(load("res://sonidos/cruje.ogg"), jugador.global_position + Vector3(4, 1, -4), 4.0, 30.0)
		"porton":
			if Lumbre.contar("llave_del_sanatorio") == 0:
				Interfaz.decir("El sanatorio está al otro lado. Cerrado.")


## Con la primera ofrenda en la mano, ella empieza a buscar.
func _primera_ofrenda(en_casa: bool) -> void:
	_ofrendas += 1
	if en_casa:
		await esperar(1.6)
		for i in 5:
			Interfaz.sonar_en(load("res://sonidos/paso_madera_%d.ogg" % (i + 1)), jugador.global_position + Vector3(2.0 - i, 3.0, i * 0.4), 12.0, 25.0)
			await esperar(0.75)
		Interfaz.decir("Hay alguien arriba.")
	if _ofrendas == 1:
		await esperar(4.0)
		enlutada.rondar($Sucesos/Salida1.global_position if jugador.global_position.x < 0 else $Sucesos/Salida2.global_position)
	elif enlutada.estado == Enlutada.Estado.AUSENTE:
		enlutada.rondar($Sucesos/Salida1.global_position)


func _altar(_j: Jugador) -> void:
	if _abierta:
		return
	var tengo := [Lumbre.contar("crucifijo_de_plata") > 0, Lumbre.contar("medalla_de_clara") > 0]
	if not (tengo[0] and tengo[1]):
		Interfaz.decir("Dos huecos en la piedra. " + ("No tengo nada que poner." if not tengo[0] and not tengo[1] else "Falta algo."))
		return
	_abierta = true
	$Objetos/Altar.activo = false
	Lumbre.quitar("crucifijo_de_plata")
	Lumbre.quitar("medalla_de_clara")
	Lumbre.completar("valdesombra", 2)
	$Objetos/Altar/Cruz.show()
	$Objetos/Altar/Medalla.show()
	Interfaz.sonar("cerradura", -2.0)
	await esperar(1.0)
	Interfaz.sonar_en(load("res://sonidos/paso_piedra_1.ogg"), $Objetos/Altar.global_position, 10.0)
	Interfaz.sonar("palanca", -2.0, 0.6)
	jugador.sacudir(0.5)
	create_tween().set_trans(Tween.TRANS_SINE).tween_property($Objetos/Losa, "position:x", $Objetos/Losa.position.x + 0.75, 1.8)
	await esperar(1.6)
	$Objetos/LlaveDelSanatorio.show()
	$Objetos/LlaveDelSanatorio.activo = true


func _despierta(_j: Jugador) -> void:
	enlutada.irse()
	await esperar(1.5)
	for i in 3:
		Interfaz.sonar_en(load("res://sonidos/campana.ogg"), $Sucesos/Campana.global_position, 14.0, 260.0)
		jugador.sacudir(0.35)
		await esperar(2.1)
		if i == 0:
			Interfaz.decir("El portón del sanatorio. Al oeste de la plaza.")
	enlutada.global_position = $Sucesos/Persecucion.global_position
	enlutada.cazar()


func _porton(_j: Jugador) -> void:
	if _saliendo:
		return
	if Lumbre.contar("llave_del_sanatorio") == 0:
		Interfaz.sonar("metal_cae", -10.0, 1.2)
		Interfaz.decir("Cerrado. «Sanatorio de Nuestra Señora de las Sombras».")
		return
	_saliendo = true
	$Objetos/Porton.activo = false
	Lumbre.completar("valdesombra", 3)
	Interfaz.sonar("cerradura_abre")
	Interfaz.sonar_en(load("res://sonidos/puerta.ogg"), $Objetos/Porton.global_position, 6.0)
	enlutada.irse()
	var t := create_tween().set_parallel().set_ease(Tween.EASE_IN_OUT).set_trans(Tween.TRANS_SINE)
	t.tween_property($Verjas/HojaIzquierda, "rotation:y", $Verjas/HojaIzquierda.rotation.y + 1.4, 1.5)
	t.tween_property($Verjas/HojaDerecha, "rotation:y", $Verjas/HojaDerecha.rotation.y - 1.4, 1.5)
	await t.finished
	Juego.cambiar_nivel("sanatorio")
