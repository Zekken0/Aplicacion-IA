extends Nivel
## Nivel 3. El sanatorio: pasillos en bucle, armarios donde esconderse y un cuadro eléctrico que hace ruido.

var _con_luz := false
var _fusibles := 0
var _saliendo := false


func empezar() -> void:
	for f in get_tree().get_nodes_in_group("fusible"):
		f.usado.connect(_fusible)
	$Objetos/Cuadro.usado.connect(_cuadro)
	$Objetos/Ascensor.usado.connect(_ascensor)
	for l in get_tree().get_nodes_in_group("lampara"):
		l.encendida = false
	_brillo_lamparas(0.0)
	$Objetos/Ascensor.texto = "Llamar al ascensor"
	await esperar(5.0)
	Interfaz.sonar_en(load("res://sonidos/puerta.ogg"), $Sucesos/Entrada.global_position, 6.0)
	await esperar(1.2)
	jugador.sacudir(0.5)
	Interfaz.sonar_en(load("res://sonidos/metal_cae.ogg"), $Sucesos/Entrada.global_position, 6.0)
	await esperar(0.8)
	Interfaz.decir("La puerta. No la he cerrado yo.")


func superficie_en(j: Jugador) -> String:
	var p := j.global_position
	# los charcos del pasillo norte y de los baños
	if (p.z < -10.4 and p.z > -13.4 and p.x < -6.0) or (p.z < -3.2 and p.z > -10.3 and p.x > 0.0 and p.x < 7.5):
		return "charco"
	return "piedra"


func suceso(nombre: String) -> void:
	match nombre:
		"pasillo":
			enlutada.aparecer($Sucesos/FondoPasillo.global_transform, 13.0)
			Interfaz.sonar("subida", -10.0, 0.75)
		"silla":
			var s: Node3D = $Sucesos/SillaSola
			Interfaz.sonar_en(load("res://sonidos/cruje.ogg"), s.global_position, 6.0, 30.0, &"Interior")
			create_tween().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD).tween_property(s, "position:x", s.position.x + 3.2, 3.4)
		"camas":
			Interfaz.sonar_en(load("res://sonidos/respiracion_criatura.ogg"), $Sucesos/Cama7.global_position, 2.0, 14.0, &"Interior")
		"radio":
			$Sucesos/Radio.play()
			await esperar(9.0)
			$Sucesos/Radio.stop()
		"quirofano":
			Interfaz.sonar_en(load("res://sonidos/metal_cae.ogg"), jugador.global_position + Vector3(-3, 0, 3), 4.0, 30.0, &"Interior")
		"cajita":
			Interfaz.sonar_en(load("res://sonidos/cajamusica.ogg"), $Sucesos/Cuna.global_position, 0.0, 22.0, &"Interior")


func _fusible(_j: Jugador) -> void:
	_fusibles += 1
	if _fusibles == 1:
		await esperar(3.0)
		var lejos := $Ronda.get_children()
		lejos.sort_custom(func(a: Node3D, b: Node3D) -> bool:
			return a.global_position.distance_to(jugador.global_position) > b.global_position.distance_to(jugador.global_position))
		enlutada.rondar(lejos[0].global_position)
		Interfaz.sonar_en(load("res://sonidos/criatura_2.ogg"), lejos[0].global_position, 8.0, 90.0, &"Interior")
		Interfaz.decir("Está dentro. Conmigo.")
	elif _fusibles == 2:
		Lumbre.completar("el_sanatorio", 0)


func _cuadro(_j: Jugador) -> void:
	if _con_luz:
		return
	var n := Lumbre.contar("fusible")
	if n < 2:
		Interfaz.sonar("clic", -4.0, 0.7)
		Interfaz.decir("Faltan dos fusibles." if n == 0 else "Falta un fusible.")
		return
	_con_luz = true
	$Objetos/Cuadro.activo = false
	Lumbre.quitar("fusible", 2)
	Lumbre.completar("el_sanatorio", 1)
	Interfaz.sonar("palanca")
	await esperar(0.6)
	Interfaz.sonar_en(load("res://sonidos/rayo.ogg"), $Objetos/Cuadro.global_position, 8.0, 60.0, &"Interior")
	jugador.sacudir(0.9)
	$Sucesos/Generador.play()
	_encender()
	enlutada.oir($Objetos/Cuadro.global_position)
	if enlutada.estado == Enlutada.Estado.AUSENTE:
		enlutada.rondar($Ronda.get_child(0).global_position)
		enlutada.oir($Objetos/Cuadro.global_position)
	await esperar(2.5)
	Interfaz.decir("El ascensor, al final del pasillo norte. Lo habrá oído todo el edificio.")


func _encender() -> void:
	for l in get_tree().get_nodes_in_group("lampara"):
		if randf() < 0.75:
			l.encendida = true
			Interfaz.sonar_en(load("res://sonidos/clic.ogg"), l.global_position, 2.0, 30.0, &"Interior")
		await esperar(0.13)
	_brillo_lamparas(1.0)


func _brillo_lamparas(x: float) -> void:
	for m: MeshInstance3D in get_tree().get_nodes_in_group("tubo"):
		(m.material_override as StandardMaterial3D).emission_energy_multiplier = x * 2.2
		break # comparten material


func _ascensor(_j: Jugador) -> void:
	if _saliendo:
		return
	if not _con_luz:
		Interfaz.sonar("clic", -4.0, 0.7)
		Interfaz.decir("Nada. No hay corriente. El cuadro estará en las calderas.")
		return
	_saliendo = true
	$Objetos/Ascensor.activo = false
	Interfaz.sonar("motor", -10.0, 0.6)
	Interfaz.decir("Vamos… vamos…")
	enlutada.global_position = $Sucesos/Final.global_position
	enlutada.cazar()
	await esperar(3.2)
	Interfaz.sonar_en(load("res://sonidos/verja.ogg"), $Objetos/Ascensor.global_position, 4.0)
	var t := create_tween().set_parallel().set_trans(Tween.TRANS_SINE)
	t.tween_property($Ascensor/HojaIzquierda, "position:x", $Ascensor/HojaIzquierda.position.x - 0.85, 1.2)
	t.tween_property($Ascensor/HojaDerecha, "position:x", $Ascensor/HojaDerecha.position.x + 0.85, 1.2)
	$Sucesos/Zona_cabina.entrado.connect(_escapar)
	$Sucesos/Zona_cabina.monitoring = true


func _escapar(_s: String) -> void:
	Lumbre.completar("el_sanatorio", 2)
	jugador.quieto = true
	enlutada.irse()
	var t := create_tween().set_parallel()
	t.tween_property($Ascensor/HojaIzquierda, "position:x", $Ascensor/HojaIzquierda.position.x + 0.85, 0.5)
	t.tween_property($Ascensor/HojaDerecha, "position:x", $Ascensor/HojaDerecha.position.x - 0.85, 0.5)
	Interfaz.sonar("metal_cae", 0.0)
	await esperar(1.4)
	for i in 3:
		Interfaz.sonar("paso_madera_%d" % (i + 1), 8.0, 0.8)
		await esperar(0.5)
	await Interfaz.fundir(1.0, 1.6)
	Juego.ir_al_final()
