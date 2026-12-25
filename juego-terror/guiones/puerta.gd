class_name Puerta
extends Node3D
## Puerta batiente. La criatura también sabe abrirla.

@export var ancho := 1.02
var abierta := false
var _t: Tween

@onready var hoja: AnimatableBody3D = $Hoja
@onready var tirador: Interactuable = $Hoja/Tirador


func _ready() -> void:
	add_to_group("puerta")
	var m := BoxMesh.new()
	m.size = Vector3(ancho, 2.08, 0.05)
	$Hoja/Malla.mesh = m
	$Hoja/Malla.position = Vector3(ancho / 2, 1.05, 0)
	var f := BoxShape3D.new()
	f.size = m.size
	$Hoja/Forma.shape = f
	$Hoja/Forma.position = $Hoja/Malla.position
	tirador.position = Vector3(ancho / 2, 1.1, 0)
	tirador.usado.connect(func(j: Jugador) -> void: mover(not abierta, j.global_position))
	tirador.texto = "Abrir"


func mover(si: bool, desde: Vector3) -> void:
	if si == abierta:
		return
	abierta = si
	tirador.texto = "Cerrar" if si else "Abrir"
	var lado := signf(to_local(desde).z)
	if lado == 0.0:
		lado = 1.0
	Interfaz.sonar_en(load("res://sonidos/puerta.ogg"), hoja.global_position + Vector3.UP, 0.0, 25.0, &"Interior")
	if _t:
		_t.kill()
	_t = create_tween().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	_t.tween_property(hoja, "rotation:y", deg_to_rad(98.0) * lado if si else 0.0, 0.9)
