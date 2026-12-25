@tool
class_name NivelesDetalle
extends Node3D
## Cambia entre LOD0, LOD1 y LOD2 de un modelo de Furniture & Home Studio según la distancia.
## El cambio es del modelo entero: así nunca faltan ni se duplican paredes o tejados.

## Hasta aquí se ve el modelo completo (con muebles e interior).
@export var cerca := 35.0
## Hasta aquí el intermedio; más allá, el ligero.
@export var media := 90.0
## Distancia a la que deja de dibujarse. 0 = siempre visible.
@export var maxima := 0.0

var _espera := 0.0


func _ready() -> void:
	_espera = randf() * 0.2
	_elegir(0)


func _process(delta: float) -> void:
	_espera -= delta
	if _espera > 0.0 or Engine.is_editor_hint():
		return
	_espera = 0.2
	var cam := get_viewport().get_camera_3d()
	if cam:
		var d := cam.global_position.distance_to(global_position) / global_basis.get_scale().x
		_elegir(3 if maxima > 0.0 and d > maxima else 2 if d > media else 1 if d > cerca else 0)


func _elegir(nivel: int) -> void:
	for i in 3:
		var n := get_node_or_null("LOD%d" % i) as Node3D
		if n and n.visible != (i == nivel):
			n.visible = i == nivel
