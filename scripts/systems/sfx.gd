extends Node
## Autoload "Sfx": efectos de sonido del juego.
##
## Cada sonido se pide por su nombre lógico (un "banco"): si el banco tiene varias
## variantes se elige una al azar, sin repetir la anterior, y se le aplica una
## pequeña variación de tono para que no suene mecánico.
##
##   Sfx.play(&"sword_swing")                    # 2D (interfaz, el propio jugador)
##   Sfx.play_at(&"boss_slam", global_position)  # 3D, se atenúa con la distancia
##
## Los reproductores se reutilizan (pool), así que no se crean nodos por sonido.
## Suenan aunque el juego esté en pausa (el menú usa sonidos).

const SFX_DIR := "res://assets/sfx/"
const BUS := &"Efectos"
const AMBIENT_BUS := &"Ambiente"

## Banco -> [archivos (sin extensión), volumen dB, variación de tono].
const BANKS := {
	# --- Jugador: espada ---
	&"sword_swing": [["combat/swing_1", "combat/swing_2", "combat/swing_3"], -6.0, 0.08],
	&"sword_hit_flesh": [["combat/slice"], -4.0, 0.06],
	&"flesh": [["combat/flesh_1", "combat/flesh_2", "combat/flesh_3"], -8.0, 0.1],
	&"sword_crit": [["combat/crit"], -3.0, 0.05],
	&"sword_hit_world": [["combat/tap", "combat/kick"], -7.0, 0.12],
	&"block": [["combat/clash_1", "combat/clash_2"], -3.0, 0.08],
	&"block_clang": [["combat/clang"], -10.0, 0.1],
	&"guard_break": [["combat/thud"], -2.0, 0.05],
	# --- Jugador: daño y movimiento ---
	&"player_hurt": [["combat/punch_1", "combat/punch_2", "combat/punch_3"], -5.0, 0.08],
	&"player_voice": [["voice/grunt_0", "voice/grunt_1", "voice/grunt_2", "voice/grunt_3",
			"voice/grunt_4", "voice/grunt_5", "voice/grunt_7", "voice/grunt_8", "voice/grunt_9",
			"voice/grunt_10"], -9.0, 0.05],
	&"player_death": [["voice/grunt_6"], -4.0, 0.0],
	&"step_grass": [["steps/grass_1", "steps/grass_2", "steps/grass_3", "steps/grass_4"], -16.0, 0.1],
	&"step_gravel": [["steps/gravel_1", "steps/gravel_2", "steps/gravel_3", "steps/gravel_4"], -15.0, 0.1],
	&"step_stone": [["steps/stone_1", "steps/stone_2", "steps/stone_3", "steps/stone_4"], -13.0, 0.08],
	&"step_wood": [["steps/wood_1", "steps/wood_2", "steps/wood_3", "steps/wood_4"], -13.0, 0.08],
	&"wood_creak": [["env/creak"], -18.0, 0.15],
	# --- Encantamientos ---
	&"frost": [["combat/ice"], -6.0, 0.1],
	&"bleed": [["combat/bleed"], -12.0, 0.12],
	&"lifesteal": [["combat/ping"], -12.0, 0.05],
	# --- Jefe ---
	&"boss_step": [["combat/thud"], -16.0, 0.08],
	&"boss_swing": [["combat/whoosh_heavy"], -3.0, 0.06],
	&"boss_slam": [["combat/thud", "combat/crunch"], 0.0, 0.05],
	&"boss_slam_rocks": [["combat/stone"], -6.0, 0.1],
	&"boss_enrage": [["combat/horror"], -2.0, 0.0],
	&"boss_death": [["combat/ghost"], -2.0, 0.0],
	&"bone": [["combat/bone"], -4.0, 0.05],
	# --- Mundo ---
	&"magic_chime": [["combat/ping_big"], -6.0, 0.03],
	# --- Interfaz ---
	&"menu_open": [["ui/book_open"], -10.0, 0.03],
	&"menu_close": [["ui/book_close"], -8.0, 0.03],
	&"menu_tab": [["ui/page"], -12.0, 0.06],
	&"map_open": [["ui/map_open"], -10.0, 0.03],
	&"equip_weapon": [["ui/equip_weapon"], -6.0, 0.05],
	&"unequip_weapon": [["ui/unequip_weapon"], -8.0, 0.05],
	&"equip_armor": [["ui/equip_armor"], -6.0, 0.08],
	&"item_move": [["ui/item"], -10.0, 0.08],
	&"ui_cancel": [["ui/cancel"], -10.0, 0.03],
	&"ui_select": [["ui/select"], -16.0, 0.05],
	&"enchant": [["ui/enchant"], -8.0, 0.0],
	&"loot": [["ui/coins", "ui/pickup"], -8.0, 0.03],
	&"drink": [["ui/drink"], -6.0, 0.05],
	&"cork": [["ui/cork"], -8.0, 0.08],
	&"pickup": [["ui/pickup"], -8.0, 0.06],
	&"epic_hover": [["combat/ping"], -20.0, 0.08],
}

const POOL_2D := 10
const POOL_3D := 16

var _streams := {}          # banco -> Array[AudioStream]
var _last_index := {}       # banco -> última variante usada
var _players_2d: Array[AudioStreamPlayer] = []
var _players_3d: Array[AudioStreamPlayer3D] = []
var _next_2d := 0
var _next_3d := 0
var _ambient: AudioStreamPlayer
var _preloaded: Array[Resource] = []  # mantiene en memoria lo precargado
var _ambient_tween: Tween


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_ensure_bus(BUS)
	_ensure_bus(AMBIENT_BUS, -6.0)
	for i in POOL_2D:
		var p := AudioStreamPlayer.new()
		p.bus = BUS
		add_child(p)
		_players_2d.append(p)
	for i in POOL_3D:
		var p := AudioStreamPlayer3D.new()
		p.bus = BUS
		p.unit_size = 6.0
		p.max_distance = 45.0
		p.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
		p.panning_strength = 0.8
		add_child(p)
		_players_3d.append(p)
	_ambient = AudioStreamPlayer.new()
	_ambient.bus = AMBIENT_BUS
	_ambient.volume_db = -80.0
	add_child(_ambient)


## Sonido sin posición (interfaz, el propio jugador).
func play(bank: StringName, volume_offset_db: float = 0.0, pitch: float = 1.0) -> void:
	var stream := _pick(bank)
	if stream == null:
		return
	var p := _players_2d[_next_2d]
	_next_2d = (_next_2d + 1) % _players_2d.size()
	p.stream = stream
	p.volume_db = float(BANKS[bank][1]) + volume_offset_db
	p.pitch_scale = _pitch(bank, pitch)
	p.play()


## Sonido en un punto del mundo.
func play_at(bank: StringName, position: Vector3, volume_offset_db: float = 0.0, pitch: float = 1.0) -> void:
	var stream := _pick(bank)
	if stream == null or not is_inside_tree():
		return
	var p := _players_3d[_next_3d]
	_next_3d = (_next_3d + 1) % _players_3d.size()
	p.stream = stream
	p.global_position = position
	p.volume_db = float(BANKS[bank][1]) + volume_offset_db
	p.pitch_scale = _pitch(bank, pitch)
	p.play()


## Sonido de ambiente en bucle (viento). Cambia con un fundido suave.
func set_ambient(path: String, volume_db: float = -14.0, fade: float = 2.0) -> void:
	if _ambient_tween and _ambient_tween.is_valid():
		_ambient_tween.kill()
	_ambient_tween = create_tween()
	if path.is_empty():
		_ambient_tween.tween_property(_ambient, "volume_db", -80.0, fade)
		_ambient_tween.tween_callback(_ambient.stop)
		return
	var stream := load(path) as AudioStream
	if stream == null:
		return
	if "loop" in stream:
		stream.set("loop", true)
	if _ambient.stream != stream or not _ambient.playing:
		_ambient.stream = stream
		_ambient.volume_db = -80.0
		_ambient.play()
	_ambient_tween.tween_property(_ambient, "volume_db", volume_db, fade)


## Carga de antemano todos los sonidos (pantalla de carga), para que el primer
## golpe, paso o rugido no tenga que leer el archivo del disco en mitad del juego.
func preload_all(extra_paths: PackedStringArray = PackedStringArray()) -> void:
	for bank: StringName in BANKS:
		if _streams.get(bank, []).is_empty():
			var list: Array = []
			for file: String in BANKS[bank][0]:
				var s := load(SFX_DIR + file + ".ogg") as AudioStream
				if s:
					list.append(s)
			_streams[bank] = list
	for path in extra_paths:
		if ResourceLoader.exists(path):
			_preloaded.append(load(path))


func _pick(bank: StringName) -> AudioStream:
	if not BANKS.has(bank):
		push_warning("Sfx: banco desconocido '%s'" % bank)
		return null
	var list: Array = _streams.get(bank, [])
	if list.is_empty():
		for file: String in BANKS[bank][0]:
			var s := load(SFX_DIR + file + ".ogg") as AudioStream
			if s:
				list.append(s)
		_streams[bank] = list
		if list.is_empty():
			return null
	var index := randi() % list.size()
	if list.size() > 1 and index == _last_index.get(bank, -1):
		index = (index + 1) % list.size()
	_last_index[bank] = index
	return list[index]


func _pitch(bank: StringName, base: float) -> float:
	var variation: float = BANKS[bank][2]
	return maxf(base * (1.0 + randf_range(-variation, variation)), 0.05)


func _ensure_bus(bus_name: StringName, volume_db: float = 0.0) -> void:
	if AudioServer.get_bus_index(bus_name) >= 0:
		return
	AudioServer.add_bus()
	var index := AudioServer.bus_count - 1
	AudioServer.set_bus_name(index, bus_name)
	AudioServer.set_bus_volume_db(index, volume_db)
	AudioServer.set_bus_send(index, &"Master")
