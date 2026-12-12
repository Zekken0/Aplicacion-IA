extends Node
## Atajo de pruebas para la arena: [F6] añade a la mochila un lote de espadas,
## armaduras y escudos con encantamientos (ver InventoryManager.add_debug_batch).
## Funciona también con el menú abierto, para ver cómo se llena la mochila.

@export var debug_key: Key = KEY_F6


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS


func _unhandled_input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key == null or not key.pressed or key.echo or key.physical_keycode != debug_key:
		return
	var inventory := get_node_or_null(^"/root/InventoryManager")
	if inventory == null:
		return
	var added: int = inventory.add_debug_batch()
	Sfx.play(&"loot")
	EventBus.notification_requested.emit("Lote de prueba: %d objetos en la mochila (I para verlos)" % added, 2.5)
	get_viewport().set_input_as_handled()
