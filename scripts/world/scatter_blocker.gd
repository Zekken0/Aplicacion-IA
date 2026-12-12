@tool
class_name ScatterBlocker
extends Node3D
## Rectángulo donde el [ForestGenerator] no coloca árboles, rocas ni hierba
## (plazas, interiores, caminos empedrados...). Muévelo y gíralo como cualquier nodo;
## luego marca "regenerate" en el bosque para verlo en el editor.

const GROUP := "scatter_blocker"

## Ancho (X) y fondo (Z) del rectángulo en metros.
@export var size: Vector2 = Vector2(4, 4)
## Se dibuja en el mapa del menú como suelo empedrado (plazas, patios).
@export var paved_on_map: bool = false


func _enter_tree() -> void:
	add_to_group(GROUP)


## Mitad del tamaño (en coordenadas locales del nodo).
func get_blocker_half_extents() -> Vector2:
	return size * 0.5
