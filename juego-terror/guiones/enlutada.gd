class_name Enlutada
extends CharacterBody3D
## La Enlutada. Aparece, vigila, ronda y persigue. Oye los pasos y ve la luz de la linterna.

enum Estado { AUSENTE, QUIETA, RONDA, BUSCA, CAZA, ATAQUE }

signal estado_cambiado(nuevo: Estado)
signal perdida

@export var paso := 1.15
@export var carrera := 3.75
## Puntos por los que ronda. Son los hijos (Marker3D) de este nodo.
@export var ruta: Node3D

var estado := Estado.AUSENTE
var _destino := Vector3.ZERO
var _ultima := Vector3.ZERO
var _sin_ver := 0.0
var _espera := 0.0
var _alerta := 0.0
var _atasco := 0.0
var _voz := 0.0
var _desvanece := 0.0
var _al_mirarla := false
var _al_acercarse := 0.0
var _ojeada := 0.0

@onready var agente: NavigationAgent3D = $Agente
@onready var modelo: Node3D = $Modelo
@onready var anim: AnimationPlayer = $Modelo.find_child("AnimationPlayer", true, false)
@onready var garganta: AudioStreamPlayer3D = $Garganta
@onready var respiracion: AudioStreamPlayer3D = $Respiracion
@onready var cara: Marker3D = $Cara
@onready var jugador: Jugador = get_tree().get_first_node_in_group("jugador")


func _ready() -> void:
	add_to_group("enlutada")
	for n in modelo.find_children("*", "", true, false):
		if n is Light3D or n is Camera3D: # restos del estudio de Bob
			n.queue_free()
	_vestir()
	for n in anim.get_animation_list():
		if n != "attack":
			anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
	anim.playback_default_blend_time = 0.35
	poner(Estado.AUSENTE)


func _vestir() -> void:
	var telas := {"piel": "piel", "tela": "tela", "velo": "velo"}
	for m: MeshInstance3D in modelo.find_children("*", "MeshInstance3D", true, false):
		m.extra_cull_margin = 1.0
		for i in m.mesh.get_surface_count():
			var mat := m.mesh.surface_get_material(i)
			if mat and telas.has(mat.resource_name):
				m.set_surface_override_material(i, load("res://sombreadores/enlutada_%s.tres" % telas[mat.resource_name]))


func poner(nuevo: Estado) -> void:
	estado = nuevo
	anim.speed_scale = 1.0
	visible = nuevo != Estado.AUSENTE
	$Forma.set_deferred("disabled", nuevo == Estado.AUSENTE or nuevo == Estado.QUIETA)
	respiracion.stream_paused = nuevo == Estado.AUSENTE
	match nuevo:
		Estado.QUIETA:
			anim.play("idle")
		Estado.CAZA:
			_sin_ver = 0.0
			Interfaz.sonar("subida", -3.0)
			garganta.stream = load("res://sonidos/grito.ogg")
			garganta.volume_db = 4.0
			garganta.play()
			jugador.sacudir(0.8)
	estado_cambiado.emit(nuevo)


## Se queda quieta mirando. Desaparece si te acercas a «cerca» metros o si la enfocas.
func aparecer(donde: Transform3D, cerca := 11.0, al_mirarla := false) -> void:
	global_transform = donde
	_al_acercarse = cerca
	_al_mirarla = al_mirarla
	_desvanece = 0.0
	poner(Estado.QUIETA)


func rondar(desde := Vector3.INF) -> void:
	if desde != Vector3.INF:
		global_position = desde
	_nuevo_punto()
	poner(Estado.RONDA)


func cazar() -> void:
	_ultima = jugador.global_position
	poner(Estado.CAZA)


func irse() -> void:
	poner(Estado.AUSENTE)


## Un ruido fuerte en un punto: va a ver qué es.
func oir(donde: Vector3) -> void:
	if estado in [Estado.RONDA, Estado.BUSCA]:
		_ultima = donde
		_espera = 0.0
		poner(Estado.BUSCA)


func _distancia() -> float:
	return global_position.distance_to(jugador.global_position)


func _hay_pared() -> bool:
	var q := PhysicsRayQueryParameters3D.create(cara.global_position, jugador.camara.global_position, 1)
	return not get_world_3d().direct_space_state.intersect_ray(q).is_empty()


## La tengo en pantalla y sin nada delante.
func a_la_vista() -> bool:
	return visible and jugador.camara.is_position_in_frustum(cara.global_position) and not _hay_pared()


func _la_veo_yo() -> bool:
	if jugador.escondite:
		return false
	var d := _distancia()
	var alcance := 9.0
	if jugador.linterna_encendida:
		alcance = 17.0
	if jugador.agachado:
		alcance *= 0.6
	if estado == Estado.CAZA:
		alcance = maxf(alcance, 22.0)
	if d > alcance:
		return false
	var hacia := (jugador.global_position - global_position).normalized()
	if estado != Estado.CAZA and d > 2.0 and global_basis.z.dot(hacia) < 0.25:
		return false
	return not _hay_pared()


func _physics_process(dt: float) -> void:
	if estado == Estado.AUSENTE or jugador == null:
		if jugador:
			jugador.tension = move_toward(jugador.tension, 0.0, dt * 0.35)
		return
	var d := _distancia()
	_miedo(d, dt)
	_hablar(dt)
	match estado:
		Estado.QUIETA:
			_estar_quieta(d, dt)
		Estado.RONDA:
			_percibir(d, dt)
			_ir(paso, dt)
			if _llego():
				_espera -= dt
				_parada()
				if _espera <= 0.0:
					_nuevo_punto()
		Estado.BUSCA:
			_percibir(d, dt)
			agente.target_position = _ultima
			_ir(paso * 1.7, dt)
			if _llego():
				_parada()
				_espera += dt
				if _espera > 4.0:
					perdida.emit()
					_nuevo_punto()
					poner(Estado.RONDA)
		Estado.CAZA:
			_perseguir(d, dt)


func _miedo(d: float, dt: float) -> void:
	var cerca := clampf(1.0 - (d - 2.0) / 15.0, 0.0, 1.0)
	var meta := cerca * (1.0 if estado == Estado.CAZA else 0.75)
	if estado == Estado.CAZA:
		meta = maxf(meta, 0.5)
	jugador.tension = move_toward(jugador.tension, meta, dt * (0.9 if meta > jugador.tension else 0.25))


func _hablar(dt: float) -> void:
	_voz -= dt
	if _voz <= 0.0 and estado in [Estado.RONDA, Estado.BUSCA, Estado.CAZA] and not garganta.playing:
		_voz = randf_range(3.0, 6.0) if estado == Estado.CAZA else randf_range(8.0, 16.0)
		garganta.stream = load("res://sonidos/criatura_%d.ogg" % randi_range(1, 3))
		garganta.pitch_scale = randf_range(0.62, 0.8)
		garganta.volume_db = 0.0
		garganta.play()


func _estar_quieta(d: float, dt: float) -> void:
	_encarar(jugador.global_position, dt, 1.5)
	if d < _al_acercarse:
		_desvanece = 1.0
	if a_la_vista():
		_ojeada += dt
		if _al_mirarla and _ojeada > 0.35:
			_desvanece = 1.0
	if _desvanece > 0.0:
		_ojeada = 0.0
		Interfaz.corte(0.14)
		Interfaz.sonar("fantasma", -6.0)
		poner(Estado.AUSENTE)
		perdida.emit()


func _percibir(d: float, dt: float) -> void:
	if _la_veo_yo():
		_alerta += dt * remap(clampf(d, 2.0, 17.0), 2.0, 17.0, 5.0, 0.9)
	else:
		_alerta = maxf(0.0, _alerta - dt * 0.4)
	if _alerta >= 1.0:
		_alerta = 0.0
		cazar()
	elif d < jugador.ruido and estado != Estado.CAZA:
		_ultima = jugador.global_position
		if estado == Estado.RONDA:
			_espera = 0.0
			poner(Estado.BUSCA)


func _perseguir(d: float, dt: float) -> void:
	if _la_veo_yo() or (d < jugador.ruido and not jugador.escondite):
		_ultima = jugador.global_position
		_sin_ver = 0.0
	else:
		_sin_ver += dt
	agente.target_position = _ultima
	_ir(carrera, dt)
	if d < 1.35 and not jugador.escondite and not _hay_pared():
		_atacar()
	elif jugador.escondite and d < 2.2 and _sin_ver < 1.0:
		# Te ha visto entrar en el armario.
		_atacar()
	elif _sin_ver > 5.0 or (_sin_ver > 1.5 and _llego()):
		_espera = 0.0
		poner(Estado.BUSCA)


func _atacar() -> void:
	poner(Estado.ATAQUE)
	velocity = Vector3.ZERO
	var f := jugador.camara.global_position - global_position
	f.y = 0
	if f.length() > 0.05:
		look_at(global_position - f, Vector3.UP)
		global_position = jugador.global_position - f.normalized() * 0.95
	anim.play("attack", 0.1)
	jugador.morir(cara)


func _parada() -> void:
	anim.speed_scale = 1.0
	anim.play("idle")


func _llego() -> bool:
	return agente.is_navigation_finished()


func _nuevo_punto() -> void:
	_espera = randf_range(2.0, 5.0)
	if ruta == null or ruta.get_child_count() == 0:
		return
	# Tira hacia el jugador, pero no va directa: elige entre los cuatro puntos más cercanos a él.
	var puntos := ruta.get_children()
	puntos.sort_custom(func(a: Node3D, b: Node3D) -> bool:
		return a.global_position.distance_squared_to(jugador.global_position) < b.global_position.distance_squared_to(jugador.global_position))
	var elegido: Node3D = puntos.slice(0, 4).pick_random() if randf() < 0.6 else puntos.pick_random()
	agente.target_position = elegido.global_position


func _encarar(punto: Vector3, dt: float, prisa: float) -> void:
	var f := punto - global_position
	f.y = 0
	if f.length() > 0.05:
		rotation.y = lerp_angle(rotation.y, atan2(f.x, f.z), 1.0 - exp(-dt * prisa))


func _ir(rapidez: float, dt: float) -> void:
	if _llego():
		velocity = Vector3(0, velocity.y - 13.0 * dt, 0)
		move_and_slide()
		return
	var sig := agente.get_next_path_position()
	var dir := sig - global_position
	dir.y = 0
	dir = dir.normalized()
	_encarar(global_position + dir, dt, 7.0)
	_abrir_paso(dir)
	var antes := global_position
	velocity = Vector3(dir.x * rapidez, velocity.y - 13.0 * dt if not is_on_floor() else -0.5, dir.z * rapidez)
	move_and_slide()
	if rapidez > 2.5:
		anim.play("run")
		anim.speed_scale = rapidez / 3.46
	else:
		anim.play("walk")
		anim.speed_scale = rapidez / 1.15
	# Si se engancha con algo, busca otro camino.
	_atasco = _atasco + dt if antes.distance_to(global_position) < rapidez * dt * 0.2 else 0.0
	if _atasco > 1.2:
		_atasco = 0.0
		if estado == Estado.RONDA:
			_nuevo_punto()
		else:
			global_position = NavigationServer3D.map_get_closest_point(agente.get_navigation_map(), global_position + dir * 0.6)


## Abre las puertas que encuentra en su camino.
func _abrir_paso(dir: Vector3) -> void:
	if Engine.get_physics_frames() % 12 != 0:
		return
	var delante := global_position + dir * 0.8
	for p: Puerta in get_tree().get_nodes_in_group("puerta"):
		var centro := p.to_global(Vector3(p.ancho / 2, 0, 0))
		if not p.abierta and centro.distance_to(delante) < 1.3:
			p.mover(true, global_position)
	for a in get_tree().get_nodes_in_group("fhs_abribles"):
		if a.get_parent().global_position.distance_to(global_position) < 14.0:
			var v := PackedVector3Array([delante, delante, delante, delante])
			for i in 4:
				v[i] += Vector3([-1, 1, -1, 1][i], [0, 0, 2, 2][i], [-1, 1, 1, -1][i]) * Vector3(0.9, 1.0, 0.9)
			for k: int in a.puertas_en(v):
				a.abrir(k)
