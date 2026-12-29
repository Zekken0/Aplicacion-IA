# Creado por Aureus Fauna. La voz del animal, en 3D: se oye mas o menos segun lo cerca que estes.
# Suena sola cada cierto tiempo, y en el acto con algunos movimientos (aullar, atacar, embestir...).
#
#   $Lobo/Voz.hablar()          que suene ahora
#   $Lobo/Voz.callado = true    en silencio
extends AudioStreamPlayer3D

## Las voces de siempre. Cada vez suena una distinta.
@export var voces: Array[AudioStream] = []
## Las de los movimientos especiales. Si esta vacio, usa las de siempre.
@export var voces_accion: Array[AudioStream] = []
## Movimientos que suenan en el acto.
@export var al_acto := PackedStringArray()
## De ellos, los que usan `voces_accion`.
@export var con_accion := PackedStringArray()
@export var tono := 1.0
@export_range(0.5, 600.0, 0.5, "or_greater", "suffix:s") var cada_minimo := 12.0
@export_range(0.5, 600.0, 0.5, "or_greater", "suffix:s") var cada_maximo := 35.0
@export var callado := false

var _espera := 0.0
var _movimiento := ""
var _ultima := -1


func _ready() -> void:
	var jugador: AnimationPlayer = get_parent().get_node_or_null("AnimationPlayer")
	if jugador != null:
		jugador.animation_started.connect(_al_empezar)
		_movimiento = jugador.current_animation
	elif get_parent().has_signal("movimiento_iniciado"):
		get_parent().movimiento_iniciado.connect(_al_empezar)
	_espera = randf_range(0.3, 1.0) * cada_maximo  # para que no hablen todos a la vez


func _process(delta: float) -> void:
	if _movimiento == "morir" or playing:
		return
	_espera -= delta
	if _espera <= 0.0:
		var cerebro := get_parent().get_node_or_null("Cerebro")
		if cerebro != null and cerebro.dormido():
			_espera = 5.0  # dormido no hace ruido
		else:
			hablar()


func _al_empezar(nombre: String) -> void:
	_movimiento = nombre
	if nombre == "morir":
		stop()
	elif nombre in al_acto:
		hablar()


func hablar() -> void:
	# Mientras sigue en un movimiento especial (por ejemplo, aullando), repite mas a menudo.
	var especial := _movimiento in al_acto
	_espera = randf_range(1.0, 3.0) if especial else randf_range(cada_minimo, cada_maximo)
	var lista := voces_accion if _movimiento in con_accion and not voces_accion.is_empty() else voces
	if callado or lista.is_empty() or not _se_oye():
		return
	var i := randi() % lista.size()
	if i == _ultima and lista.size() > 1:
		i = (i + 1) % lista.size()
	_ultima = i
	stream = lista[i]
	pitch_scale = tono * randf_range(0.96, 1.04)
	play()


func _se_oye() -> bool:
	var vista := get_viewport()
	var oyente: Node3D = null
	if vista.has_method("get_audio_listener_3d"):  # Godot 4.4 o mas nuevo
		oyente = vista.call("get_audio_listener_3d")
	if oyente == null:
		oyente = vista.get_camera_3d()
	return oyente == null or max_distance <= 0.0 or oyente.global_position.distance_to(global_position) < max_distance
