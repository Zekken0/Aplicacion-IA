extends Node
## Sonido del clima. Lee los volúmenes del nodo Clima padre (grupo Sonido) y suena solo al ejecutar el juego.
##
## Todo sale por el bus de audio "Clima", que se crea solo si no existe.
## Cuando el jugador entre en una casa:  $Tormenta/Sonido.interior = 1.0

## 0 = al aire libre, 1 = dentro de un edificio: el sonido llega apagado.
@export_range(0.0, 1.0, 0.01) var interior := 0.0

const BUS := &"Clima"
const BUCLES := {
	"lluvia_suave": preload("sonidos/lluvia_suave.wav"),
	"lluvia_fuerte": preload("sonidos/lluvia_fuerte.wav"),
	"viento": preload("sonidos/viento.wav"),
	"granizo": preload("sonidos/granizo.wav"),
	"arena": preload("sonidos/arena.wav"),
	"fuego": preload("sonidos/fuego.wav"),
	"grillos": preload("sonidos/grillos.wav"),
	"pajaros": preload("sonidos/pajaros.wav"),
	"estruendo": preload("sonidos/estruendo.wav"),
}
const TRUENOS_CERCA := [preload("sonidos/trueno_cerca_1.wav"), preload("sonidos/trueno_cerca_2.wav")]
const TRUENOS_LEJOS := [preload("sonidos/trueno_lejos_1.wav"), preload("sonidos/trueno_lejos_2.wav"), preload("sonidos/trueno_lejos_3.wav")]

var _clima: Node
var _voces := {}
var _volumenes := {}
var _filtro: AudioEffectLowPassFilter


func _ready() -> void:
	_clima = get_parent()
	_preparar_bus()
	for nombre in BUCLES:
		var pista: AudioStreamWAV = BUCLES[nombre]
		if pista.loop_mode == AudioStreamWAV.LOOP_DISABLED: # por si se importó sin bucle
			pista.loop_end = roundi(pista.get_length() * pista.mix_rate)
			pista.loop_mode = AudioStreamWAV.LOOP_FORWARD
		var voz := AudioStreamPlayer.new()
		voz.stream = pista
		voz.bus = BUS
		add_child(voz)
		_voces[nombre] = voz
		_volumenes[nombre] = 0.0
	_clima.rayo.connect(_al_caer_rayo)


func _process(delta: float) -> void:
	var c := _clima
	var racha: float = c.viento.length() / c.viento_fuerza if c.viento_fuerza > 0.01 else 1.0
	var fuerte := smoothstep(0.3, 0.9, c.sonido_lluvia)
	var soplo := clampf(0.35 + 0.5 * racha, 0.0, 1.25)
	var metas := {
		"lluvia_suave": minf(1.0, c.sonido_lluvia * 1.8) * sqrt(1.0 - fuerte),
		"lluvia_fuerte": c.sonido_lluvia * sqrt(fuerte),
		"viento": c.sonido_viento * soplo,
		"granizo": c.sonido_granizo,
		"arena": c.sonido_arena * soplo,
		"fuego": c.sonido_fuego,
		"grillos": c.sonido_grillos,
		"pajaros": c.sonido_pajaros,
		"estruendo": c.sonido_estruendo,
	}
	var general: float = c.sonido_volumen * c.intensidad * (1.0 - 0.6 * interior)
	for nombre in metas:
		var v: float = lerpf(_volumenes[nombre], metas[nombre] * general, 1.0 - exp(-delta / 0.15))
		_volumenes[nombre] = v
		var voz: AudioStreamPlayer = _voces[nombre]
		if v > 0.001:
			voz.volume_db = linear_to_db(v)
			if not voz.playing:
				voz.play(randf() * voz.stream.get_length())
		elif voz.playing:
			voz.stop()
	_voces["viento"].pitch_scale = clampf(0.72 + c.viento_fuerza * 0.008 + 0.14 * racha, 0.6, 1.4)
	if _filtro:
		# En octavas, que es como lo percibe el oído.
		_filtro.cutoff_hz = lerpf(_filtro.cutoff_hz, 15000.0 * pow(0.04, interior), 1.0 - exp(-delta / 0.2))


# El trueno llega después del rayo: cuanto más lejos, más tarde, más flojo y más grave.
func _al_caer_rayo(_azimut: float) -> void:
	var volumen: float = _clima.sonido_truenos * _clima.sonido_volumen * _clima.intensidad * (1.0 - 0.4 * interior)
	if volumen <= 0.0:
		return
	var lejania := randf()
	var voz := AudioStreamPlayer.new()
	voz.stream = TRUENOS_CERCA.pick_random() if lejania < 0.4 else TRUENOS_LEJOS.pick_random()
	voz.volume_db = linear_to_db(volumen * (1.25 - 0.7 * lejania))
	voz.pitch_scale = randf_range(0.92, 1.06)
	voz.bus = BUS
	add_child(voz)
	voz.finished.connect(voz.queue_free)
	var espera := create_tween()
	espera.tween_interval(0.15 + 4.0 * lejania)
	espera.tween_callback(voz.play)


func _preparar_bus() -> void:
	var i := AudioServer.get_bus_index(BUS)
	if i < 0:
		i = AudioServer.bus_count
		AudioServer.add_bus(i)
		AudioServer.set_bus_name(i, BUS)
		AudioServer.set_bus_send(i, &"Master")
	for e in AudioServer.get_bus_effect_count(i):
		if AudioServer.get_bus_effect(i, e) is AudioEffectLowPassFilter:
			_filtro = AudioServer.get_bus_effect(i, e)
	if _filtro == null:
		_filtro = AudioEffectLowPassFilter.new()
		_filtro.cutoff_hz = 15000.0
		AudioServer.add_bus_effect(i, _filtro)
		# Un trueno sobre un aguacero puede pasarse de volumen: esto evita que distorsione.
		var limite := AudioEffectLimiter.new()
		limite.ceiling_db = -1.0
		limite.threshold_db = -4.0
		AudioServer.add_bus_effect(i, limite)
