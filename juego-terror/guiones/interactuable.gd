class_name Interactuable
extends Area3D
## Algo que se puede usar mirando y pulsando E: objetos, notas, puertas, escondites...

enum Tipo { OBJETO, NOTA, ACCION, ESCONDITE }

@export var tipo := Tipo.ACCION
## Objeto de Lumbre que da, o ficha de «Archivos» que enseña.
@export var id := ""
@export var cantidad := 1
## Lo que se lee al mirarlo.
@export var texto := "Usar"
## Objetivo que cumple al usarlo: "ficha:número".
@export var objetivo := ""
## Si está puesto, el objeto se quita del mundo al recogerlo.
@export var se_recoge := true
@export var activo := true
@export var sonido: AudioStream

signal usado(quien: Jugador)


func _ready() -> void:
	collision_layer = 8
	collision_mask = 0
	monitoring = false
	if se_recoge and tipo == Tipo.OBJETO and Juego.bandera("cogido_" + str(get_path())):
		get_parent().remove_child.call_deferred(self)


func usar(jugador: Jugador) -> void:
	if not activo:
		return
	match tipo:
		Tipo.OBJETO:
			if Lumbre.dar(id, cantidad) >= cantidad:
				Interfaz.decir("No me cabe nada más.")
				return
			Interfaz.recogido(id, cantidad)
			activo = false
			visible = false
			collision_layer = 0
		Tipo.NOTA:
			Lumbre.desbloquear(id)
			Interfaz.leer(id)
		Tipo.ESCONDITE:
			jugador.esconderse(self)
	if sonido:
		Interfaz.sonar_en(sonido, global_position)
	if objetivo:
		var partes := objetivo.split(":")
		Lumbre.completar(partes[0], int(partes[1]))
	usado.emit(jugador)
