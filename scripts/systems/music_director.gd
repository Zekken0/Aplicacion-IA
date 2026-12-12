class_name MusicDirector
extends Node
## Música del mundo según la zona y el combate.
##
## - Zonas: cada [MapMarker] con [member MapMarker.music] define la música de su
##   radio; si hay varias, gana la zona más pequeña (el pueblo dentro del bosque).
##   Al cambiar de zona NUNCA se mezclan dos ambientes: la pista actual se apaga,
##   hay un breve silencio y la nueva entra con un fundido suave. Para no saltar en
##   el borde, la zona actual "aguanta" unos metros más y el cambio debe mantenerse
##   un momento antes de aplicarse.
## - Al volver a una zona, su música sigue por donde iba.
## - Jefe: al empezar el combate el ambiente se corta rápido y la música del jefe
##   entra directamente en una parte con fuerza (la pista ya viene recortada).
## - Jefe derrotado: el bucle se corta y suena el final de la pieza (un cierre de
##   verdad, no un fundido a medias). Después, silencio y vuelve el ambiente.
## - Si huyes o mueres, la música del jefe se desvanece y vuelve el ambiente.
##
## Los bucles están cortados en compases que encajan (ver assets/music/LEEME.txt);
## el punto de retorno se define en la importación (loop_offset).

const BUS := &"Musica"

@export var boss_music: AudioStream
## Cierre de la pieza del jefe, se oye al derrotarlo.
@export var boss_finale: AudioStream

@export_group("Zonas")
## Metros extra que "aguanta" la zona actual antes de considerarla abandonada.
@export var zone_exit_margin: float = 3.0
## Segundos que debe mantenerse una zona nueva antes de cambiar la música.
@export var zone_confirm_time: float = 1.2
@export var zone_fade_out: float = 2.5
## Silencio entre una música de zona y la siguiente.
@export var zone_gap: float = 1.0
@export var zone_fade_in: float = 2.5

@export_group("Jefe")
@export var boss_ambient_cut: float = 0.5
@export var boss_fade_in: float = 0.05
## Corte del bucle al derrotarlo (el final entra a la vez).
@export var boss_victory_cut: float = 0.35
## Desvanecimiento si el jugador huye o muere.
@export var boss_flee_fade: float = 2.5
## Silencio después del final antes de volver al ambiente.
@export var after_finale_silence: float = 3.0

enum State { ZONE, BOSS, FINALE }

var state: State = State.ZONE
## Música de zona que suena (o va a sonar) ahora.
var current_zone_music: AudioStream

var _zone: AudioStreamPlayer
var _boss: AudioStreamPlayer
var _finale: AudioStreamPlayer
var _current_marker: MapMarker
var _candidate: AudioStream
var _candidate_marker: MapMarker
var _candidate_time := 0.0
var _positions: Dictionary = {}  # AudioStream -> segundo donde se quedó
var _sequence := 0               # cancela cambios en curso si llega otro
var _check_timer := 0.0
var _tweens: Dictionary = {}     # AudioStreamPlayer -> Tween


func _ready() -> void:
	# La música sigue sonando con el juego en pausa (menú).
	process_mode = Node.PROCESS_MODE_ALWAYS
	_zone = _make_player("Zona")
	_boss = _make_player("Jefe")
	_finale = _make_player("FinalJefe")
	_boss.stream = boss_music
	_finale.stream = boss_finale
	EventBus.boss_engaged.connect(_on_boss_engaged)
	EventBus.boss_disengaged.connect(_on_boss_disengaged)
	EventBus.boss_defeated.connect(_on_boss_defeated)


func _make_player(player_name: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.name = player_name
	if AudioServer.get_bus_index(BUS) >= 0:
		p.bus = BUS
	add_child(p)
	return p


## Viento de ambiente (Sfx): más fuerte en el bosque, resguardado en la aldea y
## casi apagado durante el combate con el jefe.
const WIND_PATH := "res://assets/sfx/env/wind_loop.ogg"
const WIND_FOREST_DB := -15.0
const WIND_VILLAGE_DB := -24.0
const WIND_COMBAT_DB := -28.0
var _wind_db := INF
var _wind_timer := 0.0


func _update_wind(delta: float) -> void:
	_wind_timer -= delta
	if _wind_timer > 0.0:
		return
	_wind_timer = 0.5
	var target := WIND_FOREST_DB
	if state != State.ZONE:
		target = WIND_COMBAT_DB
	else:
		var marker := _zone_marker()
		if marker and marker.kind == MapMarker.Kind.ASENTAMIENTO:
			target = WIND_VILLAGE_DB
	if not is_equal_approx(target, _wind_db):
		_wind_db = target
		Sfx.set_ambient(WIND_PATH, target, 3.0)


func _process(delta: float) -> void:
	_update_wind(delta)
	if state != State.ZONE:
		return
	_check_timer -= delta
	if _check_timer > 0.0:
		return
	_check_timer = 0.25
	var marker := _zone_marker()
	var music: AudioStream = marker.music if marker else null
	if music == current_zone_music:
		_current_marker = marker
		_candidate = null
		return
	if music != _candidate or _candidate_marker != marker:
		_candidate = music
		_candidate_marker = marker
		_candidate_time = 0.0
		# Al empezar el nivel (o al volver tras el jefe) no hay que esperar.
		if current_zone_music == null and not _zone.playing:
			_candidate_time = zone_confirm_time
	_candidate_time += 0.25
	if _candidate_time >= zone_confirm_time:
		_current_marker = marker
		_candidate = null
		_switch_zone(music)


## Zona musical del jugador: la más pequeña que lo contiene. La actual cuenta con
## un margen extra para no cambiar una y otra vez en el borde.
func _zone_marker() -> MapMarker:
	var player := get_tree().get_first_node_in_group("player") as Node3D
	if player == null:
		return null
	var p := Vector2(player.global_position.x, player.global_position.z)
	var best: MapMarker = null
	for node in get_tree().get_nodes_in_group(MapMarker.GROUP):
		var m := node as MapMarker
		if m.music == null or m.radius <= 0.0:
			continue
		var r := m.radius + (zone_exit_margin if m == _current_marker else 0.0)
		if p.distance_to(m.get_map_position()) <= r and (best == null or m.radius < best.radius):
			best = m
	return best


func _switch_zone(music: AudioStream) -> void:
	_sequence += 1
	var id := _sequence
	current_zone_music = music
	if _zone.playing:
		_positions[_zone.stream] = _zone.get_playback_position()
		await _fade(_zone, 0.0, zone_fade_out)
		if id != _sequence:
			return
		_zone.stop()
		await get_tree().create_timer(zone_gap, true).timeout
		if id != _sequence:
			return
	if music == null:
		return
	_zone.stream = music
	_zone.volume_linear = 0.0
	var from: float = _positions.get(music, 0.0)
	if from >= music.get_length() - 1.0:
		from = 0.0
	_zone.play(from)
	_fade(_zone, 1.0, zone_fade_in)


func _fade(player: AudioStreamPlayer, to: float, seconds: float) -> void:
	if _tweens.has(player) and (_tweens[player] as Tween).is_valid():
		(_tweens[player] as Tween).kill()
	var tween := player.create_tween()
	_tweens[player] = tween
	tween.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tween.tween_property(player, "volume_linear", to, maxf(seconds, 0.01))
	await tween.finished


func _on_boss_engaged(_boss_name: String, _current: float, _maximum: float) -> void:
	if state == State.BOSS or boss_music == null:
		return
	state = State.BOSS
	_sequence += 1
	if _zone.playing:
		_positions[_zone.stream] = _zone.get_playback_position()
		_stop_after_fade(_zone, boss_ambient_cut)
	current_zone_music = null
	_finale.stop()
	_boss.volume_linear = 0.0
	_boss.play(0.0)
	_fade(_boss, 1.0, boss_fade_in)


func _on_boss_disengaged() -> void:
	if state != State.BOSS:
		return
	_sequence += 1
	var id := _sequence
	await _fade(_boss, 0.0, boss_flee_fade)
	if id != _sequence:
		return
	_boss.stop()
	await get_tree().create_timer(zone_gap, true).timeout
	if id != _sequence:
		return
	_return_to_zone()


func _on_boss_defeated(_boss_name: String) -> void:
	if state != State.BOSS:
		return
	state = State.FINALE
	_sequence += 1
	var id := _sequence
	_stop_after_fade(_boss, boss_victory_cut)
	if boss_finale:
		_finale.volume_linear = 1.0
		_finale.play()
		await _finale.finished
		if id != _sequence:
			return
	await get_tree().create_timer(after_finale_silence, true).timeout
	if id != _sequence:
		return
	_return_to_zone()


func _return_to_zone() -> void:
	state = State.ZONE
	current_zone_music = null
	_current_marker = null
	_candidate = null
	_check_timer = 0.0


func _stop_after_fade(player: AudioStreamPlayer, seconds: float) -> void:
	await _fade(player, 0.0, seconds)
	# Solo se para si nadie la ha vuelto a subir mientras tanto.
	if player.volume_linear <= 0.001:
		player.stop()
