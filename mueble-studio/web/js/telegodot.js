// Los televisores en Godot 4: el guion que reproduce el vídeo o la página y el recurso donde viaja el vídeo.
export const GUION_TELE = 'tele.gd', GUION_CINTA = 'cinta.gd';

export const guionCinta = `extends Resource
## Un vídeo dentro de un recurso: fotogramas WebP y sonido. Creado con Furniture & Home Studio.
@export var fps := 15.0
@export var ancho := 480
@export var alto := 270
@export var hercios := 22050
## Dónde empieza cada fotograma dentro de «fotos».
@export var sitios := PackedInt32Array()
@export var fotos := PackedByteArray()
@export var sonido := PackedByteArray()
`;

export const guionTele = `extends MeshInstance3D
## Lo que se ve en un televisor. Lo crea «Abribles» al encenderlo. Creado con Furniture & Home Studio.
## Un vídeo propio funciona sin nada más. Una página web necesita el complemento gratuito Godot CEF (mira el LEEME).
## Para cambiar lo que pone desde tu código:
##   $Abribles.poner_web(n, "https://…")   $Abribles.poner_video(n, "res://pelicula.ogv")

const PINTURA := """
shader_type spatial;
render_mode unshaded, shadows_disabled;
uniform sampler2D imagen : source_color, hint_default_black, filter_linear, repeat_disable;
uniform vec2 encaje = vec2(1.0);
void fragment() {
	vec2 p = (UV - 0.5) / encaje + 0.5;
	bool dentro = all(greaterThanEqual(p, vec2(0.0))) && all(lessThanEqual(p, vec2(1.0)));
	ALBEDO = dentro ? texture(imagen, p).rgb : vec3(0.0);
}
"""
## A más distancia, en metros, el televisor se queda en pausa.
const LEJOS := 16.0
## Desde dónde se puede pulsar en la página con el ratón.
const MANO := 3.5
static var _activa: MeshInstance3D # solo se reproduce una a la vez
static var _dicho := false

var volumen := 0.0
var bucle := true
var _medida := Vector2.ONE
var _capa: ShaderMaterial
var _voz: AudioStreamPlayer3D
var _cinta: Resource
var _pide := ""
var _foto: ImageTexture
var _bytes: PackedByteArray
var _t := 0.0
var _hecha := -1
var _pedida := -1
var _tarea := -1
var _imagen: Image
var _web: Object
var _capta := false
var _pelicula: VideoStreamPlayer
var _parada := false
var _inicio: Callable # lo que hay que hacer al entrar en la escena

## ¿Está instalado el complemento que enseña páginas web?
static func hay_web() -> bool: return ClassDB.class_exists(&"CefTexture2D") and ClassDB.can_instantiate(&"CefTexture2D")

## «sitio»: la caja de la pantalla. Devuelve false si no se puede reproducir.
func poner(datos: Dictionary, sitio: AABB, carpeta: String) -> bool:
	_medida = Vector2(sitio.size.x, sitio.size.y)
	var q := QuadMesh.new()
	q.size = _medida
	mesh = q
	position = Vector3(sitio.get_center().x, sitio.get_center().y, sitio.end.z + 0.0015)
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var s := Shader.new()
	s.code = PINTURA
	_capa = ShaderMaterial.new()
	_capa.shader = s
	material_override = _capa
	bucle = datos.get("bucle", true)
	_voz = AudioStreamPlayer3D.new()
	_voz.volume_db = volumen
	_voz.unit_size = 2.5
	_voz.max_distance = LEJOS
	add_child(_voz)
	if datos.has("web"):
		if not hay_web():
			if not _dicho: push_warning("Para ver páginas web en los televisores instala el complemento Godot CEF. Mira el LEEME.")
			_dicho = true
			return false
		_inicio = _abre_web.bind(datos.web)
	else:
		var ruta := String(datos.cinta)
		if not ruta.contains("://"): ruta = carpeta + ruta
		if not ResourceLoader.exists(ruta): return false
		if ruta.get_extension() == "ogv": _inicio = _abre_pelicula.bind(ruta)
		else:
			_pide = ruta
			ResourceLoader.load_threaded_request(ruta)
	return true

func _ready() -> void:
	if _inicio.is_valid(): _inicio.call()
	_turno()
func _exit_tree() -> void:
	if _activa == self: _activa = null
	_espera()
	_web = null

## El último que se enciende es el que se reproduce.
func _turno() -> void:
	if is_instance_valid(_activa) and _activa != self: _activa._pausa(true)
	_activa = self
	_pausa(false)

func _pausa(si: bool) -> void:
	_parada = si
	if _voz: _voz.stream_paused = si
	if _pelicula: _pelicula.paused = si
	if _web:
		_web.set_browser_hidden(si)
		_web.set_audio_muted(si)

func _process(dt: float) -> void:
	if _pide != "": _recibe()
	var camara := get_viewport().get_camera_3d()
	var lejos := camara.global_position.distance_to(global_position) if camara else 0.0
	var debe := lejos > LEJOS or not is_visible_in_tree() or not is_instance_valid(_activa) or _activa != self
	if debe != _parada: _pausa(debe)
	if not is_instance_valid(_activa) and lejos < LEJOS: _activa = self
	if _parada: return
	if _cinta: _pasa(dt)
	if _web and _capta and _voz.playing: _web.push_audio_to_playback(_voz.get_stream_playback())
	elif _web and not _capta: _web.set_audio_muted(lejos > 7.0) # sin captura no se puede bajar poco a poco

func _encaja(ar: float) -> void:
	var mio := _medida.x / _medida.y
	_capa.set_shader_parameter("encaje", Vector2(minf(1.0, ar / mio), minf(1.0, mio / ar)))

# ---------------------------------------------------------------- vídeo dentro de un recurso
func _recibe() -> void:
	var e := ResourceLoader.load_threaded_get_status(_pide)
	if e == ResourceLoader.THREAD_LOAD_IN_PROGRESS: return
	if e == ResourceLoader.THREAD_LOAD_LOADED: _cinta = ResourceLoader.load_threaded_get(_pide)
	_pide = ""
	if not _cinta: return
	_encaja(float(_cinta.ancho) / _cinta.alto)
	_bytes = _cinta.fotos
	if not _cinta.sonido.is_empty():
		var a := AudioStreamWAV.new()
		a.format = AudioStreamWAV.FORMAT_16_BITS
		a.mix_rate = _cinta.hercios
		a.data = _cinta.sonido
		_voz.stream = a
		_voz.play()

func _pasa(dt: float) -> void:
	var n: int = _cinta.sitios.size() - 1
	var dura: float = n / _cinta.fps
	_t = _voz.get_playback_position() + AudioServer.get_time_since_last_mix() if _voz.playing else _t + dt
	if _t >= dura or (_voz.stream and not _voz.playing):
		if not bucle: return
		_t = 0.0
		if _voz.stream: _voz.play()
	var i := clampi(int(_t * _cinta.fps), 0, n - 1)
	if _tarea != -1 and WorkerThreadPool.is_task_completed(_tarea):
		_espera()
		if _imagen:
			if _foto: _foto.update(_imagen)
			else:
				_foto = ImageTexture.create_from_image(_imagen)
				_capa.set_shader_parameter("imagen", _foto)
			_hecha = _pedida
	if _tarea == -1 and i != _hecha:
		_pedida = i
		_tarea = WorkerThreadPool.add_task(_descifra.bind(i))

func _espera() -> void:
	if _tarea != -1: WorkerThreadPool.wait_for_task_completion(_tarea)
	_tarea = -1

func _descifra(i: int) -> void: # en otro hilo
	var im := Image.new()
	_imagen = im if im.load_webp_from_buffer(_bytes.slice(_cinta.sitios[i], _cinta.sitios[i + 1])) == OK else null

# ---------------------------------------------------------------- vídeo de Godot (.ogv), para lo largo
func _abre_pelicula(ruta: String) -> void:
	_pelicula = VideoStreamPlayer.new()
	_pelicula.stream = load(ruta)
	_pelicula.loop = bucle
	_pelicula.volume_db = volumen
	_pelicula.expand = false
	_pelicula.modulate.a = 0.0 # solo se usa su imagen
	_pelicula.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_pelicula)
	_pelicula.play()
	var t := _pelicula.get_video_texture()
	_capa.set_shader_parameter("imagen", t)
	await get_tree().process_frame
	if t and t.get_height() > 0: _encaja(float(t.get_width()) / t.get_height())

# ---------------------------------------------------------------- página web, con el complemento Godot CEF
func _abre_web(url: String) -> void:
	_web = ClassDB.instantiate(&"CefTexture2D")
	var ancho := clampi(roundi(_medida.x * 1100.0), 720, 1280) # en las pequeñas, letra más grande
	_web.texture_size = Vector2i(ancho, maxi(200, roundi(ancho * _medida.y / _medida.x)))
	_web.background_color = Color.BLACK
	_web.popup_policy = 1
	if bucle and url.get_slice("?", 0).get_extension().to_lower() in ["webm", "ogv", "ogg", "mp4"]: # un enlace directo a un vídeo
		_web.preload_script = "addEventListener('play', e => { e.target.loop = true; }, true);"
	_web.url = url
	_capa.set_shader_parameter("imagen", _web)
	_capta = _web.is_audio_capture_enabled()
	if _capta:
		_voz.stream = _web.create_audio_stream()
		_voz.stream.buffer_length = 0.4 # aguanta un tirón del juego sin cortarse
		_voz.play()

## Con el ratón se pulsa y se baja por la página: apunta a la pantalla y haz clic.
func _unhandled_input(e: InputEvent) -> void:
	if not _web or _parada or not (e is InputEventMouseButton): return
	var camara := get_viewport().get_camera_3d()
	if not camara: return
	var punto: Vector2 = get_viewport().get_visible_rect().size / 2.0 if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED else e.position
	var de: Vector3 = global_transform.affine_inverse() * camara.project_ray_origin(punto)
	var hacia: Vector3 = global_transform.basis.inverse() * camara.project_ray_normal(punto)
	if absf(hacia.z) < 0.0001 or de.z <= 0.0 or hacia.z > 0.0: return
	var p: Vector3 = de - hacia * (de.z / hacia.z)
	if absf(p.x) > _medida.x / 2.0 or absf(p.y) > _medida.y / 2.0 or (global_transform * p).distance_to(camara.global_position) > MANO: return
	pulsar(Vector2(p.x / _medida.x + 0.5, 0.5 - p.y / _medida.y), e)
	get_viewport().set_input_as_handled()

## Pulsa en un punto de la página; de (0, 0), arriba a la izquierda, a (1, 1).
func pulsar(donde: Vector2, e: InputEventMouseButton) -> void:
	var m := InputEventMouseMotion.new()
	m.position = donde * Vector2(_web.texture_size)
	_web.forward_mouse_motion_event(m, 1.0, 1.0)
	var b: InputEventMouseButton = e.duplicate()
	b.position = m.position
	_web.forward_mouse_button_event(b, 1.0, 1.0)
`;

export const GUIA_TELE = 'Televisores: acércate, apunta a la pantalla y pulsa E. Solo se reproduce uno a la vez, y se queda en pausa cuando te alejas. Los vídeos propios van en la carpeta «videos» y no necesitan nada más.\r\n- Para una película larga, conviértela a Ogg Theora (.ogv), cópiala a tu proyecto y usa desde tu código $Abribles.poner_video(n, "res://pelicula.ogv").\r\n- Las páginas web necesitan el complemento gratuito Godot CEF: búscalo como «Godot CEF» en la Asset Store de Godot, instálalo, elige Windows en «Godot CEF Setup» y reinicia el editor. Sin él, el televisor enseña su imagen de siempre.\r\n- Para que el sonido de las páginas baje al alejarte, activa godot_cef > audio > enable_audio_capture en Proyecto > Configuración del proyecto, y reinicia.\r\n- Con el ratón puedes pulsar en la página y bajar por ella: apunta a la pantalla y haz clic. Las webs no reproducen MP4 con H.264; usa WebM. Netflix y similares no funcionan.\r\n- Si publicas el juego, respeta las normas de cada página; YouTube pide no tapar ni cambiar su reproductor.';
