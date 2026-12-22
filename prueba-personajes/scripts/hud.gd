extends CanvasLayer
## Nombre del personaje y ayuda de controles (H para ocultar).

@onready var _nombre: Label = $Margen/Caja/Nombre


func _ready() -> void:
	var jugador := get_parent()
	jugador.personaje_cambiado.connect(func(nombre: String) -> void: _nombre.text = nombre)
	_nombre.text = jugador.nombre_actual()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(&"ocultar_ayuda"):
		visible = not visible
