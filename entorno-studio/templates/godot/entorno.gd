@tool
extends Node3D
## Todo el entorno en una pieza: cielo, sol, clima y agua, según lo que hayas exportado.
## Arrastra entorno.tscn a tu escena. Para subir o bajar el agua, mueve este nodo.

## Ancho y largo del agua, en metros. Puede ser enorme: a lo lejos se simplifica sola.
@export var agua_tamano := Vector2(60, 60):
	set(v):
		agua_tamano = v
		_ajustar()
## Metros de agua por debajo de la superficie.
@export var agua_profundidad := 12.0:
	set(v):
		agua_profundidad = v
		_ajustar()


func _ready() -> void:
	_ajustar()
	if Engine.is_editor_hint():
		get_tree().node_added.connect(_revisar)
		get_tree().node_removed.connect(_revisar)


func _exit_tree() -> void:
	if Engine.is_editor_hint() and get_tree().node_added.is_connected(_revisar):
		get_tree().node_added.disconnect(_revisar)
		get_tree().node_removed.disconnect(_revisar)


func _enter_tree() -> void:
	if Engine.is_editor_hint() and is_node_ready() and not get_tree().node_added.is_connected(_revisar):
		get_tree().node_added.connect(_revisar)
		get_tree().node_removed.connect(_revisar)


func _ajustar() -> void:
	var agua := get_node_or_null("Agua")
	if is_node_ready() and agua:
		agua.tamano = agua_tamano
		agua.profundidad = agua_profundidad


func _revisar(n: Node) -> void:
	if n is WorldEnvironment or n is DirectionalLight3D:
		update_configuration_warnings.call_deferred()


# El triángulo amarillo del editor: avisa si la escena ya tenía otro cielo u otro sol
func _get_configuration_warnings() -> PackedStringArray:
	var avisos := PackedStringArray()
	if not is_inside_tree() or not has_node("Cielo"):
		return avisos
	var raiz: Node = owner if owner else self
	for n: Node in raiz.find_children("*", "WorldEnvironment", true, false):
		if not is_ancestor_of(n):
			avisos.append("Tu escena ya tiene un WorldEnvironment («%s»). Bórralo para que se vea este cielo." % n.name)
	for n: Node in raiz.find_children("*", "DirectionalLight3D", true, false):
		if not is_ancestor_of(n):
			avisos.append("Tu escena ya tiene una luz de sol («%s»). Bórrala: este cielo trae la suya." % n.name)
	return avisos
