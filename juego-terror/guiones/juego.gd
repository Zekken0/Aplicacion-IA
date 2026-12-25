extends Node
## Estado de la partida, ajustes y cambio de nivel con pantalla de carga.

const NIVELES := {
	"bosque": {"escena": "res://niveles/bosque.tscn", "titulo": "El camino", "subtitulo": "Sierra de Valdesombra, 1974", "ficha": "el_camino"},
	"pueblo": {"escena": "res://niveles/pueblo.tscn", "titulo": "Valdesombra", "subtitulo": "Pueblo deshabitado desde 1961", "ficha": "valdesombra"},
	"sanatorio": {"escena": "res://niveles/sanatorio.tscn", "titulo": "El sanatorio", "subtitulo": "Pabellón de tuberculosos", "ficha": "el_sanatorio"},
}
const CONSEJOS := [
	"Correr hace ruido. Agacharse, casi ninguno.",
	"La linterna te delata. A veces es mejor no ver.",
	"Si te persigue, rompe la línea de visión y métete en un armario.",
	"Pulsa R para cambiar las pilas de la linterna.",
	"Con el tabulador abres tus objetos, objetivos y archivos.",
	"No todo lo que está quieto está muerto.",
]
const PARTIDA := "user://partida.json"
const AJUSTES := "user://ajustes.cfg"

signal ajustes_cambiados

var nivel := ""
var banderas := {}
var bateria := 1.0
var en_partida := false
var cargando := false
var _inicio := {}
## Guiones ya compilados: si se compilan en el hilo de carga, a veces se queda colgado.
var _guiones: Array[Resource] = []

var ajustes := {"sensibilidad": 1.0, "volumen": 0.9, "brillo": 1.0, "tambaleo": 1.0, "calidad": 1, "pantalla_completa": false}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var c := ConfigFile.new()
	if c.load(AJUSTES) == OK:
		for k: String in ajustes:
			ajustes[k] = c.get_value("juego", k, ajustes[k])
	for g in ["menu", "final", "bosque", "pueblo", "sanatorio", "nivel", "jugador", "enlutada", "interactuable", "zona", "puerta", "llama", "bombilla"]:
		_guiones.append(load("res://guiones/%s.gd" % g))
	# También los sombreadores: compilarlos aquí, uno a uno, evita bloqueos en equipos de pocos núcleos.
	for carpeta in ["res://sombreadores", "res://modelos/arboles/comun"]:
		for f in ResourceLoader.list_directory(carpeta):
			if f.ends_with(".gdshader"):
				_guiones.append(load(carpeta + "/" + f))
	aplicar_ajustes.call_deferred()


func ajustar(clave: String, valor: Variant) -> void:
	ajustes[clave] = valor
	var c := ConfigFile.new()
	for k: String in ajustes:
		c.set_value("juego", k, ajustes[k])
	c.save(AJUSTES)
	aplicar_ajustes()


func aplicar_ajustes() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(ajustes.volumen, 0.0001)))
	if DisplayServer.get_name() != "headless":
		var modo := DisplayServer.WINDOW_MODE_FULLSCREEN if ajustes.pantalla_completa else DisplayServer.WINDOW_MODE_WINDOWED
		if DisplayServer.window_get_mode() != modo:
			DisplayServer.window_set_mode(modo)
	var vp := get_viewport()
	vp.scaling_3d_scale = [0.67, 0.85, 1.0][ajustes.calidad]
	RenderingServer.directional_shadow_atlas_set_size([1024, 2048, 4096][ajustes.calidad], true)
	vp.positional_shadow_atlas_size = [1024, 2048, 4096][ajustes.calidad]
	ajustes_cambiados.emit()


## Efectos del entorno según la calidad elegida. Lo llama cada nivel.
func ajustar_entorno(e: Environment) -> void:
	e.adjustment_enabled = true
	e.adjustment_brightness = ajustes.brillo
	e.volumetric_fog_enabled = ajustes.calidad > 0
	e.ssao_enabled = ajustes.calidad > 0
	e.ssil_enabled = false
	e.fog_density = e.get_meta("niebla", e.fog_density) * (1.0 if ajustes.calidad > 0 else 1.6)


# ---------- Partida ----------

func hay_partida() -> bool:
	return FileAccess.file_exists(PARTIDA)


func partida_nueva() -> void:
	banderas = {}
	bateria = 1.0
	Lumbre.cargar_partida({"contenedores": {}, "maletin": [], "atajos": {}, "puestos": {}, "fichas": {}})
	cambiar_nivel("bosque")


func continuar() -> void:
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(PARTIDA))
	if not d is Dictionary or not NIVELES.has(d.get("nivel", "")):
		partida_nueva()
		return
	_restaurar(d)
	cambiar_nivel(d.nivel)


## Vuelve al principio del nivel, con lo que llevabas al entrar.
func reintentar() -> void:
	_restaurar(_inicio)
	cambiar_nivel(nivel)


func _foto(id: String) -> Dictionary:
	return JSON.parse_string(JSON.stringify({"nivel": id, "banderas": banderas, "bateria": maxf(bateria, 0.35), "lumbre": Lumbre.guardar_partida()}))


func _restaurar(d: Dictionary) -> void:
	banderas = d.get("banderas", {}).duplicate(true)
	bateria = d.get("bateria", 1.0)
	Lumbre.cargar_partida(d.get("lumbre", {}).duplicate(true))


func cambiar_nivel(id: String) -> void:
	if cargando:
		return
	cargando = true
	nivel = id
	_inicio = _foto(id)
	var f := FileAccess.open(PARTIDA, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(_inicio))
	await _cargar(NIVELES[id].escena, NIVELES[id].titulo, CONSEJOS.pick_random())
	en_partida = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	Interfaz.modo_juego(true)
	Lumbre.poner("mision.titulo", NIVELES[id].titulo)
	Lumbre.poner("linterna.bateria", bateria)
	await get_tree().create_timer(1.2).timeout
	if nivel == id and en_partida:
		Lumbre.anunciar(NIVELES[id].titulo, NIVELES[id].subtitulo)
		Lumbre.desbloquear(NIVELES[id].ficha)


func ir_al_menu() -> void:
	if cargando:
		return
	cargando = true
	en_partida = false
	await _cargar("res://niveles/menu.tscn", "", "")
	Interfaz.modo_juego(false)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func ir_al_final() -> void:
	if cargando:
		return
	cargando = true
	en_partida = false
	DirAccess.remove_absolute(PARTIDA)
	await _cargar("res://niveles/final.tscn", "", "")
	Interfaz.modo_juego(false)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _cargar(ruta: String, titulo: String, consejo: String) -> void:
	get_tree().paused = true
	Interfaz.modo_juego(false)
	await Interfaz.abrir_carga(titulo, consejo)
	get_tree().unload_current_scene()
	await get_tree().process_frame
	ResourceLoader.load_threaded_request(ruta, "PackedScene")
	var avance := []
	while ResourceLoader.load_threaded_get_status(ruta, avance) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		Interfaz.avance_carga(avance[0])
		await get_tree().process_frame
	var escena := ResourceLoader.load_threaded_get(ruta) as PackedScene
	if escena == null:
		push_error("No se pudo cargar " + ruta)
		get_tree().quit(1)
		return
	Interfaz.avance_carga(1.0)
	get_tree().paused = false
	get_tree().change_scene_to_packed(escena)
	# Unos fotogramas tapados: así se compilan los sombreadores sin tirones a la vista.
	for i in 12:
		await get_tree().process_frame
	await Interfaz.cerrar_carga()
	cargando = false


func bandera(clave: String) -> bool:
	return banderas.get(clave, false)
