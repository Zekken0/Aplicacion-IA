extends Node3D
## Sonido del agua: olas, orilla, corriente, burbujas, salpicaduras, vista submarina y ranas.
##
## Gasta poco: suena a la vez lo justo (cada bucle se para cuando no se oye) y lejos del agua no hace nada.
## La orilla la busca sola con unos pocos rayos contra las colisiones de tu terreno.
## Todo sale por el bus de audio "Agua", que se crea solo: desde ahí puedes bajarle el volumen al agua.

@export_range(0.0, 1.0, 0.01) var volumen := 0.8
@export_range(0.0, 1.0, 0.01) var olas := 0.15        ## Mar abierto: masas de agua que suben y bajan.
@export_range(0.0, 1.0, 0.01) var chapoteo := 0.6     ## Agua tranquila: golpecitos de lago o piscina.
@export_range(0.0, 1.0, 0.01) var orilla := 0.35      ## Olas que rompen y espuma en la playa.
@export_range(0.0, 1.0, 0.01) var corriente := 0.0    ## Río.
@export_range(0.0, 1.0, 0.01) var burbujas := 0.0     ## Burbujas gordas: pantano, ácido o lava.
@export_range(0.0, 1.0, 0.01) var magia := 0.0        ## Campanitas suaves.
@export_range(0.0, 1.0, 0.01) var ranas := 0.25       ## Un coro para toda el agua, no un sonido por rana.
@export_range(0.0, 1.0, 0.01) var golpes := 0.7       ## Lo que cae o se mueve en el agua.
@export_range(0.0, 1.0, 0.01) var bajo_agua := 0.7    ## Con la cámara dentro.
@export_range(0.4, 1.6, 0.01) var tono := 1.0         ## Menos de 1 = más grave y espeso.
## A más metros del agua no suena nada.
@export var distancia := 45.0
## Capas de colisión de tu terreno, para encontrar la orilla.
@export_flags_3d_physics var capas_suelo := 0xFFFFFFFF

const BUS := &"Agua"
const BUCLES := {
	"olas": preload("sonidos/olas.ogg"),
	"chapoteo": preload("sonidos/chapoteo.ogg"),
	"orilla": preload("sonidos/orilla.ogg"),
	"corriente": preload("sonidos/corriente.ogg"),
	"burbujas": preload("sonidos/burbujas.ogg"),
	"magia": preload("sonidos/magia.ogg"),
	"bajo_agua": preload("sonidos/bajo_agua.ogg"),
}
const ROMPE := [preload("sonidos/rompe_1.ogg"), preload("sonidos/rompe_2.ogg"), preload("sonidos/rompe_3.ogg")]
const CHAPUZON := [preload("sonidos/chapuzon_1.ogg"), preload("sonidos/chapuzon_2.ogg"), preload("sonidos/chapuzon_3.ogg")]
const GOTA := [preload("sonidos/gota_1.ogg"), preload("sonidos/gota_2.ogg"), preload("sonidos/gota_3.ogg")]
const RANA := [preload("sonidos/rana_1.ogg"), preload("sonidos/rana_2.ogg"), preload("sonidos/rana_3.ogg")]
const RADIOS := [0.0, 3.0, 8.0, 16.0, 28.0, 45.0]
const DIRECCIONES := 12
const SUELTAS := 5            # sonidos cortos a la vez, como mucho

static var _filtro: AudioEffectLowPassFilter
static var _sumergida: Object   # el agua en la que está metida la cámara

var _agua: Area3D
var _voces := {}
var _volumenes := {}
var _sueltas: Array[AudioStreamPlayer3D] = []
var _orillas: Array[Vector3] = []   # INF = en esa dirección no hay
var _direccion := 0
var _cerca := 0.0                   # 0 = no se oye, 1 = al lado
var _punto := Vector3.ZERO          # punto del agua más cercano
var _playa := Vector3.INF
var _espera := 0.0
var _toque := 0.0
var _rompe := 0.0
var _croa := 2.0
var _alturas := Vector2.ZERO


func _ready() -> void:
	_agua = get_parent()
	_preparar_bus()
	_orillas.resize(DIRECCIONES)
	_orillas.fill(Vector3.INF)
	for nombre: String in BUCLES:
		BUCLES[nombre].loop = true
		_voces[nombre] = _voz(BUCLES[nombre], AudioStreamPlayer3D.ATTENUATION_DISABLED)
		_volumenes[nombre] = 0.0
	for i in SUELTAS:
		_sueltas.append(_voz(null, AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE))
	_agua.golpe.connect(_al_golpear)


func _exit_tree() -> void:
	if _sumergida == self:
		_sumergida = null


func _voz(pista: AudioStream, modelo: int) -> AudioStreamPlayer3D:
	var v := AudioStreamPlayer3D.new()
	v.stream = pista
	v.bus = BUS
	v.attenuation_model = modelo
	v.attenuation_filter_cutoff_hz = 20500.0   # sin filtro por voz: más barato
	v.unit_size = 7.0
	v.panning_strength = 0.6
	v.top_level = true
	add_child(v)
	return v


func _process(delta: float) -> void:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return
	var oido := cam.global_position
	_espera -= delta
	if _espera <= 0.0:
		_espera = 0.1
		_mirar(oido)
	var dentro: bool = _agua.get_node("BajoElAgua").visible
	if dentro:
		_sumergida = self
	elif _sumergida == self:
		_sumergida = null
	if _filtro:
		_filtro.cutoff_hz = lerpf(_filtro.cutoff_hz, 700.0 if _sumergida else 15000.0, 1.0 - exp(-delta / 0.12))
	if _cerca <= 0.0 and _volumenes.values().max() < 0.001:
		return

	var alto: float = _agua._valor(&"wave_height")
	var fuerza := clampf(alto / 1.2, 0.0, 1.0)
	var en_playa := 0.0 if _playa == Vector3.INF else 1.0 - smoothstep(3.0, minf(distancia, 40.0), oido.distance_to(_playa))
	var ola := clampf(_alturas.y / maxf(alto * 0.6, 0.01), -1.0, 1.0)   # la ola que pasa ahora mismo por ahí
	var fuera := 0.25 if dentro else 1.0
	var metas := {
		"olas": olas * _cerca * (0.45 + 0.55 * fuerza) * (0.8 + 0.2 * ola) * fuera,
		"chapoteo": chapoteo * _cerca * fuera,
		"orilla": orilla * en_playa * (0.5 + 0.5 * fuerza) * fuera,
		"corriente": corriente * _cerca,
		"burbujas": burbujas * _cerca,
		"magia": magia * _cerca,
		"bajo_agua": bajo_agua if dentro else 0.0,
	}
	for nombre: String in metas:
		var v: float = lerpf(_volumenes[nombre], metas[nombre] * volumen, 1.0 - exp(-delta / 0.25))
		_volumenes[nombre] = v
		var voz: AudioStreamPlayer3D = _voces[nombre]
		if v > 0.004:
			voz.global_position = _playa if nombre == "orilla" and _playa != Vector3.INF else _punto
			voz.volume_db = linear_to_db(v)
			voz.pitch_scale = tono
			if not voz.playing:
				voz.play(randf() * voz.stream.get_length())
		elif voz.playing:
			voz.stop()
	if dentro or _cerca <= 0.0:
		return

	# Un croar de vez en cuando desde algún sitio de la orilla: suena a muchas ranas y es una sola voz
	_croa -= delta
	if ranas > 0.0 and _croa <= 0.0:
		_croa = randf_range(0.5, 5.0) / (0.4 + ranas)
		var sitio := _punto + Vector3(randf_range(-14, 14), 0.2, randf_range(-14, 14))
		var playas := _orillas.filter(func(p: Vector3) -> bool: return p != Vector3.INF)
		if not playas.is_empty():
			sitio = playas.pick_random()
		_sonar(RANA.pick_random(), sitio, ranas * randf_range(0.35, 0.9), randf_range(0.88, 1.12))


# Diez veces por segundo: a qué distancia está el agua, dónde está la playa y cómo va la ola
func _mirar(oido: Vector3) -> void:
	var l := _agua.to_local(oido)
	var medio: Vector2 = _agua.tamano * 0.5
	_punto = _agua.to_global(Vector3(clampf(l.x, -medio.x, medio.x), 0.0, clampf(l.z, -medio.y, medio.y)))
	_cerca = 1.0 - smoothstep(distancia * 0.2, distancia, oido.distance_to(_punto))
	if _cerca <= 0.0 or (orilla <= 0.0 and ranas <= 0.0):
		_playa = Vector3.INF
		_orillas.fill(Vector3.INF)
		if _cerca <= 0.0:
			return
	else:
		for i in 2:
			_buscar_orilla(oido)
		var mejor := Vector3.INF
		for p in _orillas:
			if p != Vector3.INF and (mejor == Vector3.INF or p.distance_squared_to(oido) < mejor.distance_squared_to(oido)):
				mejor = p
		# se desplaza poco a poco: si caminas por la playa, el sonido te acompaña sin saltos
		_playa = mejor if mejor == Vector3.INF or _playa == Vector3.INF else _playa.lerp(mejor, 0.25)

	var sitio := _punto if _playa == Vector3.INF else _playa
	var y: float = _agua._mover(Vector2(sitio.x, sitio.z)).y
	var cresta := _alturas.y > _alturas.x and _alturas.y >= y and _alturas.y > 0.0
	_alturas = Vector2(_alturas.y, y)
	# la rompiente suena cuando llega la cresta de verdad
	var alto: float = _agua._valor(&"wave_height")
	if cresta and _playa != Vector3.INF and alto > 0.04 and _tiempo() - _rompe > 2.6 and _sumergida != self:
		_rompe = _tiempo()
		_sonar(ROMPE.pick_random(), _playa, orilla * clampf(0.25 + alto * 0.6, 0.0, 1.0), randf_range(0.92, 1.1) * lerpf(1.15, 0.85, clampf(alto / 2.0, 0.0, 1.0)))


# Mira el suelo a lo largo de una dirección: donde pasa de estar bajo el agua a estar seco, hay orilla
func _buscar_orilla(oido: Vector3) -> void:
	_direccion = (_direccion + 1) % DIRECCIONES
	var a := TAU * _direccion / DIRECCIONES
	var nivel := _agua.global_position.y
	var medio: Vector2 = _agua.tamano * 0.5
	var espacio := get_world_3d().direct_space_state
	var antes := Vector3.INF   # x, z y altura del suelo respecto al agua
	_orillas[_direccion] = Vector3.INF
	for r: float in RADIOS:
		var p := Vector3(oido.x + cos(a) * r, nivel, oido.z + sin(a) * r)
		var l := _agua.to_local(p)
		if absf(l.x) > medio.x or absf(l.z) > medio.y:
			antes = Vector3.INF
			continue
		var rayo := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 60.0, p + Vector3.DOWN * 6.0, capas_suelo)
		var suelo := espacio.intersect_ray(rayo)
		while suelo and (suelo.collider is RigidBody3D or suelo.collider is CharacterBody3D) and rayo.exclude.size() < 4:
			rayo.exclude = rayo.exclude + [suelo.rid]
			suelo = espacio.intersect_ray(rayo)
		var h: float = suelo.position.y - nivel if suelo else -6.0
		if antes != Vector3.INF and (h > 0.0) != (antes.z > 0.0):
			var k: float = antes.z / (antes.z - h)
			_orillas[_direccion] = Vector3(lerpf(antes.x, p.x, k), nivel, lerpf(antes.y, p.z, k))
			return
		antes = Vector3(p.x, p.z, h)


func _al_golpear(punto: Vector3, fuerza: float) -> void:
	var cam := get_viewport().get_camera_3d()
	if golpes <= 0.0 or cam == null or cam.global_position.distance_to(punto) > 60.0 or _sumergida == self and fuerza < 0.05:
		return
	if fuerza >= 0.05:
		var k := clampf(fuerza / 0.5, 0.0, 1.0)
		_sonar(CHAPUZON.pick_random(), punto, golpes * lerpf(0.35, 1.0, k), lerpf(1.3, 0.85, k) * randf_range(0.94, 1.06) * tono)
	elif _tiempo() > _toque:
		_toque = _tiempo() + randf_range(0.5, 1.8)   # lo que flota no para de moverse: que no canse
		_sonar(GOTA.pick_random(), punto, golpes * (0.06 + fuerza * 4.0), randf_range(0.85, 1.2) * tono)


func _sonar(pista: AudioStream, sitio: Vector3, v: float, agudo: float) -> void:
	if v * volumen <= 0.004:
		return
	var libre := _sueltas[0]   # si están todas ocupadas, se corta la que lleva más tiempo
	for voz in _sueltas:
		if not voz.playing:
			libre = voz
			break
		if voz.get_playback_position() > libre.get_playback_position():
			libre = voz
	libre.stream = pista
	libre.global_position = sitio
	libre.volume_db = linear_to_db(v * volumen)
	libre.pitch_scale = agudo
	libre.play()


func _tiempo() -> float:
	return Time.get_ticks_msec() * 0.001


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
			return
	# bajo el agua, lo de fuera llega apagado
	_filtro = AudioEffectLowPassFilter.new()
	_filtro.cutoff_hz = 15000.0
	AudioServer.add_bus_effect(i, _filtro)
