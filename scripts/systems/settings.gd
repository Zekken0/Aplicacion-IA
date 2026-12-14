extends Node
## Ajustes del juego (Autoload "Ajustes") y detección de plataforma.
##
## - Guarda y carga las preferencias en user://ajustes.cfg.
## - Dice si se juega con pantalla táctil (Android, o forzado en los ajustes).
## - Aplica la calidad gráfica y el volumen.
## - Avisa del botón "Atrás" de Android y de cuándo la app pasa a segundo plano.

signal changed
## Botón "Atrás" de Android (o Escape en táctil).
signal back_requested
## La app se ha minimizado o ha perdido el foco.
signal app_paused

const PATH := "user://ajustes.cfg"
const QUALITY_NAMES := ["Baja", "Media", "Alta"]
const TOUCH_MODE_NAMES := ["Automático", "Siempre", "Nunca"]

## Valores por defecto. El nombre es la clave del archivo.
const DEFAULTS := {
	"calidad": -1,              # -1 = automática (Baja en móvil, Alta en PC)
	"modo_tactil": 0,           # 0 auto, 1 siempre, 2 nunca
	"auto_apuntado": 0,         # 0 auto (activo en táctil), 1 siempre, 2 nunca
	"sensibilidad_tactil": 0.22,  # grados por píxel arrastrado
	"sensibilidad_raton": 0.12,
	"invertir_y": false,
	"tamano_botones": 1.0,
	"opacidad_botones": 0.75,
	"volumen_musica": 0.8,
	"volumen_efectos": 1.0,
	"mostrar_fps": true,
	# Posición de cada botón táctil colocado a mano: id -> [x, y] (0..1 de la pantalla).
	"posiciones_botones": {},
}

var _values := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	# En Android el botón Atrás no debe cerrar la app de golpe: lo gestionamos nosotros.
	get_tree().set_quit_on_go_back(false)
	load_settings()
	apply()


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_GO_BACK_REQUEST:
			back_requested.emit()
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT:
			app_paused.emit()


# ---------------------------------------------------------------------------
# Valores
# ---------------------------------------------------------------------------

func get_value(key: String) -> Variant:
	return _values.get(key, DEFAULTS.get(key))


func set_value(key: String, value: Variant) -> void:
	if _values.get(key) == value:
		return
	_values[key] = value
	apply()
	save_settings()
	changed.emit()


func load_settings() -> void:
	_values = DEFAULTS.duplicate()
	var cfg := ConfigFile.new()
	if cfg.load(PATH) != OK:
		return
	for key: String in DEFAULTS:
		var v: Variant = cfg.get_value("ajustes", key, DEFAULTS[key])
		if typeof(v) == typeof(DEFAULTS[key]) or (DEFAULTS[key] is float and v is int):
			_values[key] = v


func save_settings() -> void:
	var cfg := ConfigFile.new()
	for key: String in _values:
		cfg.set_value("ajustes", key, _values[key])
	cfg.save(PATH)


# ---------------------------------------------------------------------------
# Plataforma
# ---------------------------------------------------------------------------

## ¿Es un móvil o tableta?
func is_mobile() -> bool:
	return OS.has_feature("mobile")


## ¿Se usan los controles táctiles?
## Auto-apuntado: al atacar o bloquear la cámara gira hacia la criatura más cercana.
func auto_aim_enabled() -> bool:
	match int(get_value("auto_apuntado")):
		1:
			return true
		2:
			return false
	return is_touch()


func is_touch() -> bool:
	match int(get_value("modo_tactil")):
		1:
			return true
		2:
			return false
	return is_mobile()


## Calidad efectiva: 0 baja, 1 media, 2 alta.
func quality() -> int:
	var q := int(get_value("calidad"))
	if q < 0:
		return 0 if is_mobile() else 2
	return clampi(q, 0, 2)


## Multiplicador de la vegetación pequeña (hierba, helechos, setas...).
func vegetation_scale() -> float:
	return [0.35, 0.65, 1.0][quality()]


# ---------------------------------------------------------------------------
# Aplicar
# ---------------------------------------------------------------------------

func apply() -> void:
	_apply_audio()
	_apply_viewport()


func _apply_audio() -> void:
	_set_bus_volume("Musica", float(get_value("volumen_musica")))
	_set_bus_volume("Efectos", float(get_value("volumen_efectos")))
	_set_bus_volume("Ambiente", float(get_value("volumen_efectos")))


func _set_bus_volume(bus_name: String, linear: float) -> void:
	var idx := AudioServer.get_bus_index(bus_name)
	if idx < 0:
		return
	AudioServer.set_bus_volume_db(idx, linear_to_db(maxf(linear, 0.0001)))
	AudioServer.set_bus_mute(idx, linear <= 0.001)


func _apply_viewport() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	var q := quality()
	# Resolución 3D: en baja se dibuja el mundo a menos resolución (la interfaz no cambia).
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	vp.scaling_3d_scale = [0.67, 0.85, 1.0][q]
	vp.msaa_3d = Viewport.MSAA_DISABLED if q == 0 else Viewport.MSAA_2X
	RenderingServer.directional_shadow_atlas_set_size([1024, 2048, 2048][q], true)
	# Detalle de las mallas a distancia: en baja se simplifican antes (menos triángulos).
	vp.mesh_lod_threshold = [3.0, 1.5, 1.0][q]


## Ajusta un nivel recién cargado: sombras, niebla y distancia de dibujado.
func apply_to_level(level: Node) -> void:
	if level == null:
		return
	var q := quality()
	for light: Node in level.find_children("*", "DirectionalLight3D", true, false):
		var sun := light as DirectionalLight3D
		sun.shadow_enabled = true
		sun.directional_shadow_max_distance = [22.0, 40.0, 50.0][q]
		sun.directional_shadow_mode = (DirectionalLight3D.SHADOW_ORTHOGONAL if q == 0
				else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS)
	for node: Node in level.find_children("*", "WorldEnvironment", true, false):
		var env := (node as WorldEnvironment).environment
		if env == null:
			continue
		if q == 0:
			env.volumetric_fog_enabled = false
			env.ssao_enabled = false
			env.ssil_enabled = false
			env.glow_enabled = false
	# Luces de antorcha: en baja calidad se ven desde menos lejos.
	if q == 0:
		for node: Node in level.find_children("*", "OmniLight3D", true, false):
			var omni := node as OmniLight3D
			omni.shadow_enabled = false
			if omni.distance_fade_enabled:
				omni.distance_fade_begin = minf(omni.distance_fade_begin, 28.0)
	# En baja: la hierba, las plantas y los objetos con distancia de dibujado
	# desaparecen antes (la niebla lo disimula). Es lo que más llamadas de dibujo ahorra.
	if q == 0:
		for node: Node in level.find_children("*", "GeometryInstance3D", true, false):
			var geo := node as GeometryInstance3D
			if geo.visibility_range_end > 0.0 and not geo.has_meta(&"_vis_scaled"):
				geo.set_meta(&"_vis_scaled", true)
				geo.visibility_range_end = maxf(geo.visibility_range_end * 0.7, 14.0)
				if geo.visibility_range_begin >= geo.visibility_range_end:
					geo.visibility_range_begin = 0.0
		for node: Node in level.find_children("*", "OmniLight3D", true, false):
			var omni := node as OmniLight3D
			omni.distance_fade_enabled = true
			omni.distance_fade_begin = minf(omni.distance_fade_begin if omni.distance_fade_begin > 0.0 else 22.0, 22.0)
			omni.distance_fade_length = 4.0
	for node: Node in level.find_children("*", "Camera3D", true, false):
		(node as Camera3D).far = [95.0, 140.0, 150.0][q] if (node as Camera3D).far > 90.0 else (node as Camera3D).far
