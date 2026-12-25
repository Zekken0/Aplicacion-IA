class_name Nivel
extends Node3D
## Lo común a los tres niveles: entorno, zonas y sustos.

var jugador: Jugador
var enlutada: Enlutada


func _ready() -> void:
	jugador = $Jugador
	enlutada = get_node_or_null("Enlutada")
	var e: Environment = $Entorno.environment
	Juego.ajustar_entorno(e)
	Juego.ajustes_cambiados.connect(func() -> void: Juego.ajustar_entorno(e))
	for z in find_children("Zona_*", "", true, false):
		z.entrado.connect(suceso)
		z.salido.connect(salida)
	empezar()


func empezar() -> void:
	pass


func suceso(_nombre: String) -> void:
	pass


func salida(_nombre: String) -> void:
	pass


## Suelo que pisa el jugador, para el sonido de los pasos.
func superficie_en(j: Jugador) -> String:
	return j.superficie


## Lo que hay bajo los pies.
func bajo(j: Jugador) -> Node:
	var q := PhysicsRayQueryParameters3D.create(j.global_position + Vector3.UP * 0.4, j.global_position + Vector3.DOWN * 0.6, 1)
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	return r.collider if r else null


func esperar(s: float) -> void:
	await get_tree().create_timer(s, false).timeout


func quedan(ficha: String) -> int:
	return 0 if Lumbre.ficha_completa(ficha) else 1
