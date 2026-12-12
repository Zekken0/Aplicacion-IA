@tool
class_name MapMarker
extends Node3D
## Punto con nombre en el mapa del menú: regiones, pueblos, edificios, peligros...
## Colócalo en la escena donde quieras que aparezca y escribe su nombre.
##
## Los que tienen [member radius] definen además la "zona" en la que está el jugador
## (se muestra en el menú como "Ubicación actual"). Gana la zona más pequeña.

const GROUP := "map_marker"

enum Kind {
	REGION,       ## Nombre grande de una comarca; se ve con el mapa alejado.
	ASENTAMIENTO, ## Pueblo o aldea: icono de casa y nombre siempre visible.
	EDIFICIO,     ## Edificio dentro de un pueblo: solo al acercar el zoom.
	PELIGRO,      ## Zona peligrosa (jefe): espadas cruzadas.
	INTERES,      ## Lugar de interés: rombo; aparece con algo de zoom.
}

@export var title: String = "Lugar"
@export_multiline var description: String = ""
@export var kind: Kind = Kind.INTERES
## Radio de la zona (m). 0 = no es una zona, solo un punto.
@export var radius: float = 0.0
## Música de la zona (necesita radio). Ver [MusicDirector].
@export var music: AudioStream
## El nombre ya está rotulado en el mapa dibujado a mano: no se escribe encima.
@export var drawn_on_map: bool = false


func _enter_tree() -> void:
	add_to_group(GROUP)


## Posición en el plano del mapa (x, z del mundo).
func get_map_position() -> Vector2:
	return Vector2(global_position.x, global_position.z)
