extends AudioStreamPlayer3D
## Sonido de las hojas con el viento. Solo suenan los más cercanos a la cámara; los demás no gastan nada.

const VOCES := 5 # cuántos pueden sonar a la vez
const CADA := 0.3 # segundos entre una revisión y la siguiente
const FUNDIDO := 1.2 # segundos que tarda en entrar o irse

@export_range(0.0, 2.0) var volumen := 0.5: set = _poner_volumen
## En los terrenos: mitad del lado. El sonido acompaña al jugador sin salirse de ahí.
@export var medio_lado := 0.0

static var _todos: Array = []
var _suena := false
var _nivel := 0.0
var _espera := 0.0
var _cambio: Tween
@onready var _sitio := position

func _enter_tree():
	_todos.append(self)
	set_process(_todos[0] == self)

func _ready():
	set_process(_todos[0] == self) # uno solo revisa por todos

func _exit_tree():
	_todos.erase(self)
	_suena = false
	_poner_nivel(0.0)
	if not _todos.is_empty(): _todos[0].set_process(true)

func _process(delta: float):
	_espera -= delta
	if _espera > 0.0: return
	_espera = CADA
	var camara := get_viewport().get_camera_3d()
	if camara == null: return
	var oido := camara.global_position
	var cerca := []
	for s in _todos:
		if s.medio_lado > 0.0: s._acompanar(oido)
		var lejos: float = s.global_position.distance_to(oido)
		if lejos < s.max_distance and s.is_visible_in_tree(): cerca.append([lejos, s])
		else: s._sonar(false)
	cerca.sort_custom(func(a, b): return a[0] < b[0])
	for i in cerca.size(): cerca[i][1]._sonar(i < VOCES)

func _acompanar(oido: Vector3):
	var p: Vector3 = get_parent_node_3d().to_local(oido) - _sitio
	position = _sitio + Vector3(clampf(p.x, -medio_lado, medio_lado), 0.0, clampf(p.z, -medio_lado, medio_lado))

func _sonar(si: bool):
	if si == _suena: return
	_suena = si
	if _cambio: _cambio.kill()
	if si and not playing: play(randf() * stream.get_length()) # cada uno por un sitio distinto
	_cambio = create_tween()
	_cambio.tween_method(_poner_nivel, _nivel, 1.0 if si else 0.0, FUNDIDO)
	if not si: _cambio.tween_callback(stop)

func _poner_nivel(n: float):
	_nivel = n
	volume_db = linear_to_db(maxf(n * volumen, 0.0001))

func _poner_volumen(v: float):
	volumen = v
	_poner_nivel(_nivel)
