@tool
# Creado por Aureus Fauna. Animal que gasta poco cuando esta lejos.
# De lejos se ve una version minima. Al acercarte, el modelo completo se carga de fondo, sin parar el juego,
# y aparece poco a poco siguiendo el mismo paso. Al alejarte vuelve la minima y se libera la memoria.
#
#   $Lobo.reproducir("correr")                       cambiar de movimiento
#   $Lobo.movimiento_terminado.connect(mi_funcion)   aviso cuando acaba uno que no se repite
extends Node3D

signal movimiento_terminado(nombre: String)
signal movimiento_iniciado(nombre: String)
signal modelo_puesto(modelo: Node3D)

## Modelo completo, el que se carga al acercarte.
@export_file("*.glb") var modelo_completo := ""
## Movimiento con el que empieza.
@export var movimiento := ""
@export_range(0.0, 4.0, 0.05) var velocidad := 1.0
## A menos de estos metros aparece el modelo completo. Se ajusta solo al zoom de la camara y a la escala del animal.
@export_range(1.0, 500.0, 0.5, "or_greater", "suffix:m") var distancia := 15.0
## Lo que tarda el cambio de uno a otro.
@export_range(0.05, 5.0, 0.05, "suffix:s") var transicion := 0.8
## A partir de estos metros no se dibuja nada. 0 = se dibuja siempre.
@export_range(0.0, 2000.0, 1.0, "or_greater", "suffix:m") var ocultar_a := 0.0
@export var tamano := 1.0

const TAN_BASE := 0.767327  # mitad de 75 grados, la camara normal de Godot
static var _pedidos := {}  # modelos que se estan cargando, compartidos por todos los animales
static var _ultimo_cuadro := -1

var _lejos: Node3D
var _cerca: Node3D
var _jug_lejos: AnimationPlayer
var _jug_cerca: AnimationPlayer
var _escena: PackedScene
var _mat_lejos := []
var _mat_cerca := []
var _mezcla := 0.0  # 0 = version minima, 1 = modelo completo
var _quiere_cerca := false
var _pedido := false
var _en_pantalla := true
var _factor := 99.0  # distancia a la camara entre `distancia`
var _espera := 0.0
var _pendiente := 0.0
var _empezado := false


func _ready() -> void:
	_lejos = $Lejos
	if Engine.is_editor_hint():
		_vista_editor()
		return
	_lejos.visible = true
	_jug_lejos = _preparar(_lejos)
	var aviso := VisibleOnScreenNotifier3D.new()
	aviso.aabb = AABB(Vector3.ONE * -tamano * 0.75, Vector3.ONE * tamano * 1.5)
	aviso.position.y = tamano * 0.25
	aviso.screen_entered.connect(func(): _en_pantalla = true)
	aviso.screen_exited.connect(func(): _en_pantalla = false)
	add_child(aviso)
	_espera = randf() * 0.15  # para que no miren todos la distancia en el mismo cuadro
	reproducir(movimiento)


func reproducir(nombre: String) -> void:
	if not _jug_lejos.has_animation(nombre):
		push_warning("Aureus Fauna: %s no tiene el movimiento '%s'. Tiene: %s" % [name, nombre, ", ".join(_jug_lejos.get_animation_list())])
		return
	movimiento = nombre
	for j in [_jug_lejos, _jug_cerca]:
		if j != null and j.has_animation(nombre):
			if j.current_animation == nombre:
				j.stop(true)
			j.play(nombre, 0.25 if is_inside_tree() and _empezado else 0.0)  # pasa de uno a otro sin salto
			j.advance(0.0)
	_empezado = true
	movimiento_iniciado.emit(nombre)


## true cuando ya se ve solo el modelo completo.
func esta_cerca() -> bool:
	return _mezcla >= 1.0


func _process(delta: float) -> void:
	if Engine.is_editor_hint():
		return
	_espera -= delta
	if _espera <= 0.0:
		_espera = 0.15
		_medir()
	if _quiere_cerca and _cerca == null:
		_cargar()
	elif _pedido and not _quiere_cerca:
		_soltar()
	var meta := 1.0 if _quiere_cerca and _cerca != null else 0.0
	if _mezcla != meta:
		_mezcla = move_toward(_mezcla, meta, delta / maxf(transicion, 0.01))
		_mezclar()
	_animar(delta)


func _medir() -> void:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return
	var d := cam.global_position.distance_to(global_position)
	var zoom := cam.size / (2.0 * TAN_BASE * maxf(d, 0.01)) if cam.projection == Camera3D.PROJECTION_ORTHOGONAL else tan(deg_to_rad(cam.fov) * 0.5) / TAN_BASE
	_factor = d * zoom / maxf(distancia * global_basis.get_scale().x, 0.01)
	# El margen evita que cambie sin parar cuando te quedas justo en el limite.
	_quiere_cerca = _factor < (1.2 if _quiere_cerca else 1.0)
	_lejos.visible = _mezcla < 1.0 and (ocultar_a <= 0.0 or d < ocultar_a)


func _cargar() -> void:
	if _ultimo_cuadro == Engine.get_process_frames():
		return  # como mucho un animal nuevo por cuadro, para no dar tirones
	if _pedidos.has(modelo_completo):
		match ResourceLoader.load_threaded_get_status(modelo_completo):
			ResourceLoader.THREAD_LOAD_IN_PROGRESS:
				return
			ResourceLoader.THREAD_LOAD_LOADED:
				_escena = ResourceLoader.load_threaded_get(modelo_completo)
		_pedidos.erase(modelo_completo)
	elif ResourceLoader.has_cached(modelo_completo):
		_escena = load(modelo_completo)
	elif ResourceLoader.load_threaded_request(modelo_completo) == OK:
		_pedidos[modelo_completo] = true
		_pedido = true
		return
	if _escena == null:
		push_warning("Aureus Fauna: no se pudo cargar " + modelo_completo)
		modelo_completo = ""
		set_process(false)
		_jug_lejos.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_IDLE
		return
	_pedido = false
	_ultimo_cuadro = Engine.get_process_frames()
	_cerca = _escena.instantiate()
	_jug_cerca = _preparar(_cerca)
	modelo_puesto.emit(_cerca)
	_mat_cerca = _fundido(_cerca)
	_mezclar()
	add_child(_cerca)
	_copiar_paso(_jug_lejos, _jug_cerca)


# Te alejaste antes de que terminara de cargar: se tira lo cargado.
func _soltar() -> void:
	if not _pedidos.has(modelo_completo):
		_pedido = false
	elif ResourceLoader.load_threaded_get_status(modelo_completo) != ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		ResourceLoader.load_threaded_get(modelo_completo)
		_pedidos.erase(modelo_completo)
		_pedido = false


func _exit_tree() -> void:
	if _pedido:
		_pedidos.erase(modelo_completo)
		_pedido = false


func _preparar(n: Node3D) -> AnimationPlayer:
	var j: AnimationPlayer = n.get_node("AnimationPlayer")
	j.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	j.animation_finished.connect(func(a): if j == _jug_activo(): movimiento_terminado.emit(String(a)))
	return j


func _jug_activo() -> AnimationPlayer:
	return _jug_cerca if _jug_cerca != null and _mezcla > 0.0 else _jug_lejos


func _copiar_paso(de: AnimationPlayer, a: AnimationPlayer) -> void:
	if not a.has_animation(movimiento):
		return
	a.play(movimiento)
	if de.is_playing():
		a.seek(de.current_animation_position, true)
	else:  # ya habia terminado: se queda en la ultima postura
		a.seek(a.current_animation_length, true)
		a.pause()


func _mezclar() -> void:
	# Primero aparece el completo encima del minimo y despues se va el minimo: asi nunca se ve un hueco.
	_opacidad(_mat_cerca, _cerca, smoothstep(0.0, 0.6, _mezcla))
	var solo_cerca := _mezcla >= 1.0
	if _lejos.visible and not solo_cerca and _mat_lejos.is_empty():
		_mat_lejos = _fundido(_lejos)
	_opacidad(_mat_lejos, _lejos, 1.0 - smoothstep(0.5, 1.0, _mezcla))
	if solo_cerca:
		_lejos.visible = false
	elif not _lejos.visible:
		_lejos.visible = true
		if _mat_lejos.is_empty():
			_mat_lejos = _fundido(_lejos)
			_opacidad(_mat_lejos, _lejos, 1.0 - smoothstep(0.5, 1.0, _mezcla))
		_copiar_paso(_jug_cerca, _jug_lejos)
	if _mezcla <= 0.0 and _cerca != null and not _quiere_cerca:
		_cerca.queue_free()
		_cerca = null
		_jug_cerca = null
		_escena = null
		_mat_cerca = []
		_mat_lejos = []


# Copias de los materiales que se pueden desvanecer. Solo se usan durante el cambio.
func _fundido(n: Node3D) -> Array:
	var lista := []
	for m: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var puesto := m.get_surface_override_material(i)
			var original := puesto if puesto != null else m.mesh.surface_get_material(i)
			if original is BaseMaterial3D:
				var copia: BaseMaterial3D = original.duplicate()
				copia.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_HASH
				lista.append([m, i, copia, puesto])
	return lista


func _opacidad(lista: Array, n: Node3D, a: float) -> void:
	if n == null:
		return
	for x in lista:
		x[2].albedo_color.a = a
		x[0].set_surface_override_material(x[1], x[3] if a >= 1.0 else x[2])


func _animar(delta: float) -> void:
	_pendiente += delta * velocidad
	# De lejos bastan 20 poses por segundo, muy lejos 10, y fuera de la pantalla casi ninguna.
	var cada := 0.0
	if not _en_pantalla:
		cada = 0.5
	elif _mezcla <= 0.0:
		cada = 0.05 if _factor < 3.0 else 0.1
	if _pendiente < cada * velocidad:
		return
	if _lejos.visible and _jug_lejos.is_playing():
		_jug_lejos.advance(_pendiente)
	if _jug_cerca != null and _jug_cerca.is_playing():
		_jug_cerca.advance(_pendiente)
	_pendiente = 0.0


# En el editor se ve siempre el modelo completo.
func _vista_editor() -> void:
	if ResourceLoader.exists(modelo_completo):
		add_child(load(modelo_completo).instantiate(), false, Node.INTERNAL_MODE_BACK)
		_lejos.visible = false
