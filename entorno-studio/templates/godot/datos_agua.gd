class_name DatosAgua
extends Resource
## Altura y corriente del agua en una rejilla, para consultarlas desde el juego.

@export var tamano := 100.0
@export var resolucion := 128
## Altura de la superficie. -10000 = no hay agua.
@export var superficie := PackedFloat32Array()
@export var corriente := PackedVector2Array()


func _indice(p: Vector3) -> int:
	var x := roundi((p.x / tamano + 0.5) * (resolucion - 1))
	var z := roundi((p.z / tamano + 0.5) * (resolucion - 1))
	if x < 0 or z < 0 or x >= resolucion or z >= resolucion:
		return -1
	return z * resolucion + x


## Posición en coordenadas locales del nodo Agua.
func altura(p: Vector3) -> float:
	var i := _indice(p)
	return -10000.0 if i < 0 else superficie[i]


func velocidad(p: Vector3) -> Vector3:
	var i := _indice(p)
	return Vector3.ZERO if i < 0 else Vector3(corriente[i].x, 0.0, corriente[i].y)
