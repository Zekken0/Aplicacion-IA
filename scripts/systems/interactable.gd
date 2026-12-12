class_name Interactable
extends StaticBody3D
## Clase base para cualquier objeto estático con el que el jugador pueda interactuar.
##
## El jugador detecta estos objetos mediante su RayCast3D y llama a [method interact]
## al pulsar la acción "interact". Para crear objetos con comportamiento propio,
## hereda de esta clase y sobrescribe [method _on_interact].

## Se emite cada vez que alguien interactúa con el objeto.
signal interacted(interactor: Node)

## Texto de la acción que se muestra en el HUD (la tecla se añade automáticamente).
@export var prompt_text: String = "Interactuar"
## Mensaje mostrado en pantalla al interactuar (vacío = ningún mensaje).
@export_multiline var interaction_message: String = "Has interactuado con el objeto."
## Segundos que permanece visible el mensaje.
@export_range(0.5, 10.0, 0.1) var message_duration: float = 2.5
## Permite desactivar la interacción temporalmente (puertas cerradas, cofres vacíos...).
@export var interaction_enabled: bool = true


## Texto que el HUD mostrará al apuntar a este objeto.
func get_prompt() -> String:
	return prompt_text


## Indica si actualmente se puede interactuar con el objeto.
func can_interact() -> bool:
	return interaction_enabled


## Punto de entrada llamado por el jugador. No sobrescribir: usar [method _on_interact].
func interact(interactor: Node) -> void:
	if not can_interact():
		return
	_on_interact(interactor)
	interacted.emit(interactor)


## Comportamiento por defecto: imprime y muestra el mensaje configurado.
## Las clases hijas pueden sobrescribirlo.
func _on_interact(_interactor: Node) -> void:
	if interaction_message.is_empty():
		return
	print("[Interactable] %s: %s" % [name, interaction_message])
	EventBus.notification_requested.emit(interaction_message, message_duration)
