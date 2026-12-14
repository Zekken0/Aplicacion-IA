extends Node
## Pantalla de carga (escena principal del proyecto).
##
## Para evitar tirones y caídas de FPS la primera vez que ves algo, antes de dar
## paso al juego hace todo el trabajo pesado detrás de esta pantalla:
##   1. Carga el nivel en un hilo aparte (barra de progreso real).
##   2. Lo añade al árbol congelado: se generan el bosque, la aldea, la muralla y
##      la montaña con la cueva.
##   3. Precarga todos los sonidos y prepara el menú (mapa e inventario).
##   4. "Calienta" el render: una cámara recorre la aldea, el bosque, la montaña y
##      el interior de la cueva mirando en todas direcciones, y lanza una vez cada
##      efecto y cada tipo de enemigo delante de ella. Así la tarjeta gráfica
##      compila todos los sombreadores y sube todas las texturas ahora, y no en
##      mitad de un combate.
##   5. Descongela el nivel y la pantalla se desvanece.
## Godot guarda los sombreadores compilados en disco, así que a partir de la
## segunda vez la carga es más rápida.

const LEVEL_PATH := "res://scenes/levels/TestArena.tscn"
const ENEMY_SCENES: Array[String] = [
	"res://scenes/enemies/Imp.tscn",
	"res://scenes/enemies/Puglin.tscn",
	"res://scenes/enemies/Spider.tscn",
]
const EXTRA_SOUNDS: Array[String] = [
	"res://assets/sfx/env/wind_loop.ogg",
]

## Puntos desde los que se mira alrededor: [posición, ¿dentro de la cueva?].
const VIEWPOINTS := [
	[Vector3(0, 1.7, 27), false],     # plaza de la aldea
	[Vector3(0, 1.7, 8), false],      # calle, junto a la puerta norte
	[Vector3(0, 1.7, 64), false],     # fuera de la puerta sur
	[Vector3(-34, 2.0, 27), false],   # fuera de la puerta oeste
	[Vector3(34, 2.0, 27), false],    # fuera de la puerta este
	[Vector3(-40, 2.0, -15), false],  # bosque oeste
	[Vector3(40, 2.0, -20), false],   # bosque este
	[Vector3(2, 2.5, -20), false],    # ante la montaña
	[Vector3(2, 1.6, -38), true],     # túnel de entrada
	[Vector3(-6, -1.8, -54), true],   # antesala de oleadas
	[Vector3(2, -5.8, -72), true],    # cámara del jefe
]
const DIRECTIONS := 6
const FRAMES_PER_VIEW := 2

const HINTS: Array[String] = [
	"La muralla de Valdeniebla frena a los monstruos, pero no a la niebla.",
	"Levanta el escudo justo antes del golpe: a veces lo devolverás.",
	"El pedestal de la plaza devuelve las fuerzas a quien lo toca.",
	"En la cueva del Devorador, las oleadas llegan antes que el jefe.",
	"Pulsa Tab para abrir el inventario y M para el mapa.",
]

var _layer: CanvasLayer
var _bar: ProgressBar
var _status: Label
var _level: Node
var _warm_root: Node3D


func _ready() -> void:
	_build_ui()
	_run.call_deferred()


func _run() -> void:
	var start := Time.get_ticks_msec()
	Registro.note("Carga: inicio")

	# 1) Cargar el nivel en otro hilo.
	_set_status("Cargando el mundo…", 0.0)
	ResourceLoader.load_threaded_request(LEVEL_PATH, "", true)
	var progress: Array = [0.0]
	while true:
		var st := ResourceLoader.load_threaded_get_status(LEVEL_PATH, progress)
		if st == ResourceLoader.THREAD_LOAD_LOADED:
			break
		if st == ResourceLoader.THREAD_LOAD_FAILED or st == ResourceLoader.THREAD_LOAD_INVALID_RESOURCE:
			_set_status("No se pudo cargar el nivel.", 0.0)
			push_error("Carga: fallo al cargar %s" % LEVEL_PATH)
			return
		_set_status("Cargando el mundo…", 0.45 * float(progress[0]))
		await get_tree().process_frame
	var packed := ResourceLoader.load_threaded_get(LEVEL_PATH) as PackedScene
	var enemies: Array[PackedScene] = []
	for path in ENEMY_SCENES:
		enemies.append(load(path) as PackedScene)

	# 2) Construir el nivel congelado (nadie se mueve ni ataca todavía).
	_set_status("Levantando la aldea y la montaña…", 0.5)
	await get_tree().process_frame
	_level = packed.instantiate()
	_level.process_mode = Node.PROCESS_MODE_DISABLED
	get_tree().root.add_child(_level)
	get_tree().current_scene = _level
	# La cueva se hornea un fotograma después de entrar en el árbol.
	for i in 4:
		await get_tree().process_frame

	# 3) Sonidos y menú.
	_set_status("Afinando los sonidos…", 0.6)
	await get_tree().process_frame
	Sfx.preload_all(PackedStringArray(EXTRA_SOUNDS))
	var menu := _level.get_node_or_null(^"GameMenu")
	if menu and menu.has_method("prewarm"):
		await menu.prewarm()

	# 4) Calentar el render.
	await _warm_up(enemies)

	# 5) Dar paso al juego.
	if not is_instance_valid(_level):
		queue_free()
		return
	# Partida guardada: posición, vida y estamina del jugador.
	Partida.apply_to_level(_level)
	_level.process_mode = Node.PROCESS_MODE_INHERIT
	Registro.note("Carga: lista en %d ms" % (Time.get_ticks_msec() - start))
	_set_status("", 1.0)
	var tween := create_tween()
	tween.tween_property(_layer.get_child(0), "modulate:a", 0.0, 0.6)
	await tween.finished
	queue_free()


func _warm_up(enemies: Array[PackedScene]) -> void:
	var viewport := get_viewport()
	var player_cam := viewport.get_camera_3d()
	_warm_root = Node3D.new()
	_warm_root.name = "Precalentamiento"
	_warm_root.process_mode = Node.PROCESS_MODE_ALWAYS  # los efectos sí deben animarse
	_level.add_child(_warm_root)

	var cam := Camera3D.new()
	if player_cam:
		cam.fov = player_cam.fov
		cam.near = player_cam.near
		cam.far = player_cam.far
		cam.cull_mask = player_cam.cull_mask
	_warm_root.add_child(cam)
	cam.current = true

	# Enemigos de muestra (congelados) para preparar sus materiales y destellos.
	var dummies := Node3D.new()
	dummies.process_mode = Node.PROCESS_MODE_DISABLED
	_warm_root.add_child(dummies)
	for i in enemies.size():
		if enemies[i]:
			var e := enemies[i].instantiate() as Node3D
			dummies.add_child(e)
			e.position = Vector3((i - 1) * 2.2, -1.6, -5.0)
	_flash_boss(true)
	# Botín de muestra (poción y bolsa) para preparar sus modelos y su haz de luz.
	var catalog: ItemCatalog = LootTable.inventory_manager().catalog
	if catalog:
		var samples: Array[ItemData] = [catalog.find_item(LootTable.POTION_ID), LootTable.pick_gear(catalog)]
		for i in samples.size():
			if samples[i]:
				var drop := LootDrop.new()
				drop.item = ItemInstance.create(samples[i])
				dummies.add_child(drop)
				drop.position = Vector3(-1.0 + i * 2.0, -1.4, -3.0)

	var mountain := _level.get_node_or_null(^"Montana")
	var total := VIEWPOINTS.size() * DIRECTIONS
	var done := 0
	for v in VIEWPOINTS.size():
		var pos: Vector3 = VIEWPOINTS[v][0]
		var inside: bool = VIEWPOINTS[v][1]
		if mountain and mountain.has_method("_set_inside"):
			mountain._set_inside(inside)
		cam.global_position = pos
		dummies.global_position = pos
		if v == 0:
			# Todos los efectos a la vez, delante de la cámara.
			Vfx.warm_root = _warm_root
			Vfx.prewarm_all(pos + Vector3(0, 0, -4), cam)
			Vfx.warm_root = null
		for d in DIRECTIONS:
			cam.global_rotation = Vector3(-0.12, TAU * d / DIRECTIONS, 0.0)
			dummies.global_rotation = cam.global_rotation
			for f in FRAMES_PER_VIEW:
				await RenderingServer.frame_post_draw
			if not is_instance_valid(cam):
				return  # el nivel se descargó durante la carga
			done += 1
			_set_status("Preparando sombras, fuego y niebla…", 0.65 + 0.33 * done / total)

	if mountain and mountain.has_method("_set_inside"):
		mountain._set_inside(false)
	_flash_boss(false)
	if player_cam:
		player_cam.current = true
	# Los efectos se retiran solos; el resto se borra ya.
	dummies.queue_free()
	cam.queue_free()
	get_tree().create_timer(4.0).timeout.connect(_warm_root.queue_free)


## El destello rojo del jefe usa un material aparte: se prepara aquí.
func _flash_boss(on: bool) -> void:
	var boss := _level.get_node_or_null(^"BossMaw")
	if boss == null:
		return
	var meshes = boss.get("_meshes")
	var mat = boss.get("_flash_material")
	if meshes == null or mat == null:
		return
	for mesh: MeshInstance3D in meshes:
		if is_instance_valid(mesh):
			mesh.material_overlay = mat if on else null


func _set_status(text: String, ratio: float) -> void:
	if text != "":
		_status.text = text
	_bar.value = clampf(ratio, 0.0, 1.0) * 100.0


func _build_ui() -> void:
	_layer = CanvasLayer.new()
	_layer.layer = 100
	add_child(_layer)

	var root := ColorRect.new()
	root.color = Color(0.03, 0.028, 0.026)
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_STOP
	_layer.add_child(root)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(center)
	var box := VBoxContainer.new()
	box.custom_minimum_size = Vector2(560, 0)
	box.add_theme_constant_override("separation", 14)
	center.add_child(box)

	var title := Label.new()
	title.text = "Valdeniebla"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_override("font", UIStyle.FONT_TITLE)
	title.add_theme_font_size_override("font_size", 46)
	title.add_theme_color_override("font_color", UIStyle.GOLD)
	box.add_child(title)

	_status = Label.new()
	_status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status.add_theme_font_override("font", UIStyle.FONT_SMALLCAPS)
	_status.add_theme_font_size_override("font_size", 20)
	_status.add_theme_color_override("font_color", UIStyle.PARCHMENT)
	box.add_child(_status)

	_bar = ProgressBar.new()
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(560, 10)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.09, 0.08, 0.07)
	bg.border_color = UIStyle.BRONZE
	bg.set_border_width_all(1)
	var fill := StyleBoxFlat.new()
	fill.bg_color = UIStyle.GOLD.darkened(0.25)
	_bar.add_theme_stylebox_override("background", bg)
	_bar.add_theme_stylebox_override("fill", fill)
	box.add_child(_bar)

	var hint := Label.new()
	hint.text = HINTS[randi() % HINTS.size()]
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.add_theme_font_override("font", UIStyle.FONT_ITALIC)
	hint.add_theme_font_size_override("font_size", 18)
	hint.add_theme_color_override("font_color", UIStyle.PARCHMENT_DIM)
	box.add_child(hint)
