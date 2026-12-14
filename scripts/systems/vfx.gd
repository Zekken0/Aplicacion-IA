extends Node
## Autoload "Vfx": efectos visuales del combate y del mundo.
##
##   Vfx.spawn(&"hit", punto, normal)   # efecto de un solo uso, se borra solo
##
## Combina dos fuentes (todas CC0):
##  - Impactos de Binbun (StylizedHitFX / ElectricFX / MagicProjectiles): escenas
##    con su propia animación; aquí se les cambia el color y se reproducen.
##  - Partículas propias (sangre, polvo, chispas, escarcha, humo) con texturas del
##    pack de Brackeys, creadas en código con materiales compartidos.
##
## Rendimiento: los materiales se crean una vez y se reutilizan; cada efecto son
## pocos nodos de vida corta (CPUParticles3D en una sola ráfaga) y se liberan solos.

## Fotogramas que espera un efecto oculto antes de borrarse (ver retire()).
const RETIRE_FRAMES := 4
const TEX_DIR := "res://assets/vfx/textures/"
const HIT_DIR := "res://assets/vfx/BinbunVFX_Vol2/StylizedHitFX/effects/"
const ELECTRIC_DIR := "res://assets/vfx/BinbunVFX_Vol2/ElectricFX/effects/"
const MAGIC_DIR := "res://assets/vfx/BinbunVFX/magic_projectiles/effects/"

## Colores de la paleta oscura del juego.
const BLOOD := Color(0.32, 0.015, 0.02)
const BLOOD_BRIGHT := Color(0.55, 0.04, 0.03)
const SPARK := Color(1.0, 0.72, 0.32)
const FROST := Color(0.55, 0.85, 1.0)
const DUST := Color(0.36, 0.33, 0.29)
const SHADOW := Color(0.06, 0.04, 0.05)
const EMBER := Color(1.0, 0.38, 0.1)
const ENRAGE := Color(0.9, 0.08, 0.05)

## Escenas de Binbun -> colores [principal, secundario, luz] con que se usan.
## Cada escena se usa con un solo color, así que basta con teñirla una vez.
const BINBUN := {
	&"hit_flesh": ["hit/vfx_hit_01.tscn", Color(1.0, 0.55, 0.4), Color(0.7, 0.04, 0.03), Color(1.0, 0.25, 0.1)],
	&"hit_frost": ["hit/vfx_hit_02.tscn", Color(0.9, 0.97, 1.0), Color(0.35, 0.7, 1.0), Color(0.5, 0.8, 1.0)],
	&"impact_block": ["impact/vfx_impact_01.tscn", Color(1.0, 0.95, 0.8), Color(1.0, 0.6, 0.2), Color(1.0, 0.6, 0.25)],
	&"impact_world": ["impact/vfx_impact_02.tscn", Color(0.85, 0.82, 0.75), Color(0.6, 0.5, 0.35), Color(0.8, 0.6, 0.4)],
	&"impact_crit": ["big_impact/vfx_big_impact_01.tscn", Color(1.0, 0.9, 0.7), Color(0.85, 0.08, 0.04), Color(1.0, 0.3, 0.1)],
	&"impact_slam": ["big_impact/vfx_big_impact_02.tscn", Color(0.9, 0.8, 0.65), Color(0.55, 0.35, 0.2), Color(1.0, 0.55, 0.25)],
}

var _scenes := {}        # id -> PackedScene ya teñida
var _textures := {}      # nombre -> Texture2D
var _draw_mats := {}     # clave -> StandardMaterial3D
var _process_mats := {}  # clave -> ParticleProcessMaterial
var _meshes := {}        # clave -> QuadMesh
var _cpu_templates := {} # clave -> CPUParticles3D (plantilla, fuera del árbol)

## Mientras la pantalla de carga calienta los efectos, se crean aquí.
var warm_root: Node = null

## Todos los efectos que se pueden lanzar con spawn().
const ALL_EFFECTS: Array[StringName] = [&"hit", &"crit", &"hit_world", &"block",
		&"guard_break", &"parry", &"frost", &"bleed", &"slam", &"spin_dust", &"enrage",
		&"boss_death", &"magic", &"heal"]


## Crea un efecto de un solo uso en [param position]. [param normal] orienta los que
## salen de una superficie (sangre, chispas). Devuelve el nodo (o null).
func spawn(effect: StringName, position: Vector3, normal: Vector3 = Vector3.UP) -> Node3D:
	var root := _world_root()
	if root == null:
		return null
	Registro.note("efecto %s" % effect)
	var fx := Node3D.new()
	fx.name = "FX_%s" % effect
	root.add_child(fx)
	fx.global_position = position
	if normal.length_squared() > 0.0001:
		_orient(fx, normal.normalized())
	var life := 0.0
	match effect:
		&"hit":
			life = _binbun(fx, &"hit_flesh", 0.6)
			life = maxf(life, _blood_burst(fx, 14, 1.0))
		&"crit":
			life = _binbun(fx, &"impact_crit", 0.45)
			life = maxf(life, _blood_burst(fx, 26, 1.5))
		&"hit_world":
			life = _binbun(fx, &"impact_world", 0.5)
			life = maxf(life, _dust_puff(fx, 5, 0.35))
		&"block":
			# Muy cerca de la cámara: solo chispas (una esfera de impacto taparía la vista).
			life = _sparks(fx, 18)
		&"guard_break":
			life = _sparks(fx, 34)
		&"parry":
			# Parada: un estallido de chispas mayor que el de un bloqueo normal.
			life = _sparks(fx, 50)
		&"frost":
			life = _binbun(fx, &"hit_frost", 0.45)
			life = maxf(life, _frost_burst(fx))
		&"bleed":
			life = _blood_burst(fx, 7, 0.6)
		&"slam":
			life = _binbun(fx, &"impact_slam", 0.5)
			life = maxf(life, _shockwave(fx, 4.5))
			life = maxf(life, _dust_ring(fx, 22, 3.5))
			life = maxf(life, _debris(fx))
		&"spin_dust":
			life = _dust_ring(fx, 16, 2.8)
		&"enrage":
			life = _enrage_burst(fx)
		&"boss_death":
			life = _death_smoke(fx)
		&"magic":
			life = _magic_burst(fx)
		&"heal":
			life = _heal_burst(fx)
		_:
			push_warning("Vfx: efecto desconocido '%s'" % effect)
	if life <= 0.0:
		retire(fx)
		return null
	get_tree().create_timer(life + 0.2, false).timeout.connect(retire.bind(fx))
	return fx


## Pantalla de carga: lanza una vez cada efecto (y el aura y el orbe) delante de
## [param at] para que sus texturas, materiales y sombreadores queden listos.
func prewarm_all(at: Vector3, target: Node3D) -> void:
	for i in ALL_EFFECTS.size():
		var offset := Vector3((i % 5 - 2) * 0.8, (i / 5) * 0.7, 0.0)
		spawn(ALL_EFFECTS[i], at + offset, Vector3.UP)
	if warm_root and is_instance_valid(warm_root):
		var holder := Node3D.new()
		warm_root.add_child(holder)
		holder.global_position = at + Vector3(0.0, -1.0, 0.0)
		make_enrage_aura(holder)
		make_torch_embers(holder, Vector3.ZERO)
	if target and is_instance_valid(target):
		lifesteal_orb(at, target)


func _exit_tree() -> void:
	# Las plantillas viven fuera del árbol: hay que liberarlas a mano.
	for t in _cpu_templates.values():
		if is_instance_valid(t):
			(t as Node).free()
	_cpu_templates.clear()


## Cambia todas las partículas GPU de [param node] (y sus hijos) por partículas CPU.
##
## En Godot 4.8 con Vulkan (Forward+) las GPUParticles3D provocaban errores
## "Parameter particles is null" (particles_storage.cpp, vectores de movimiento) y
## cierres del juego, incluso con el jugador quieto. Las CPUParticles3D se dibujan
## como una malla múltiple normal y no pasan por ese código. Con tan pocas partículas
## por efecto, el coste en CPU es despreciable.
func _cpu_only(node: Node) -> Node:
	if node == null:
		return null
	for child in node.get_children():
		_cpu_only(child)
	var gpu := node as GPUParticles3D
	if gpu == null:
		return node
	var cpu := _gpu_to_cpu(gpu)
	var parent := gpu.get_parent()
	if parent:
		var index := gpu.get_index()
		parent.remove_child(gpu)
		parent.add_child(cpu)
		parent.move_child(cpu, index)
		cpu.owner = gpu.owner
	for child in gpu.get_children():
		child.reparent(cpu, false)
	gpu.free()
	return cpu


## Copia unas GPUParticles3D (fuera del árbol) en unas CPUParticles3D nuevas.
func _gpu_to_cpu(gpu: GPUParticles3D) -> CPUParticles3D:
	var cpu := CPUParticles3D.new()
	cpu.convert_from_particles(gpu)
	if not String(gpu.name).is_empty():
		cpu.name = gpu.name
	cpu.transform = gpu.transform
	cpu.visible = gpu.visible
	cpu.material_override = gpu.material_override
	cpu.cast_shadow = gpu.cast_shadow
	cpu.visibility_range_end = gpu.visibility_range_end
	cpu.speed_scale = gpu.speed_scale
	cpu.emitting = gpu.emitting
	return cpu


## Quita un efecto sin cerrar el juego.
##
## Borrar unas partículas GPU de golpe puede tumbar Godot 4.8 en Vulkan: el nodo libera
## sus partículas antes que su instancia y, como el render va en otro hilo, ese fotograma
## intenta dibujar unas partículas que ya no existen ("Parameter particles is null" en
## particles_storage.cpp y cierre). Por eso primero se paran y se ocultan (el render deja
## de usarlas) y solo se borran unos fotogramas después.
## Recibe Variant: si el nivel se descarga (salir al título) el nodo ya puede
## estar liberado cuando vence el temporizador.
func retire(target: Variant) -> void:
	if not is_instance_valid(target):
		return
	var node := target as Node
	if node == null or node.is_queued_for_deletion():
		return
	if node.has_meta(&"_retiring"):
		return
	node.set_meta(&"_retiring", true)
	_stop_emitters(node)
	if node is Node3D:
		(node as Node3D).visible = false
	for i in RETIRE_FRAMES:
		await get_tree().process_frame
	if is_instance_valid(node) and not node.is_queued_for_deletion():
		node.queue_free()


func _stop_emitters(node: Node) -> void:
	if node is GPUParticles3D or node is CPUParticles3D:
		node.set("emitting", false)
	for child in node.get_children():
		_stop_emitters(child)


## Robo de vida: un orbe carmesí vuela desde [param from] hasta [param target].
func lifesteal_orb(from: Vector3, target: Node3D, height: float = 1.2) -> void:
	var root := _world_root()
	if root == null or not is_instance_valid(target):
		return
	var scene := _magic_scene()
	if scene == null:
		return
	var orb := _cpu_only(scene.instantiate()) as Node3D
	root.add_child(orb)
	orb.global_position = from
	orb.scale = Vector3.ONE * 0.18
	var duration := 0.45
	var start := from
	var mover := func(t: float) -> void:
		if not is_instance_valid(target) or not is_instance_valid(orb):
			return
		var end := target.global_position + Vector3.UP * height
		# Arco suave hacia arriba.
		var p := start.lerp(end, t) + Vector3.UP * sin(t * PI) * 0.6
		var dir := p - orb.global_position
		orb.global_position = p
		if dir.length_squared() > 0.0001 and absf(dir.normalized().dot(Vector3.UP)) < 0.99:
			orb.look_at(p + dir, Vector3.UP)
	var tween := orb.create_tween()
	tween.tween_method(mover, 0.0, 1.0, duration).set_ease(Tween.EASE_IN)
	tween.tween_callback(retire.bind(orb))


## Aura de furia: partículas rojas que suben del cuerpo mientras dure.
## Se añade como hijo de [param parent]; ponla a [code]emitting = false[/code] para
## apagarla.
func make_enrage_aura(parent: Node3D, height: float = 2.6, radius: float = 0.9) -> CPUParticles3D:
	var embers := _particles("aura_embers", "circle_05", 40, 1.4, {
		"blend_add": true, "one_shot": false, "explosiveness": 0.0,
		"box": Vector3(radius, height * 0.5, radius), "direction": Vector3.UP, "spread": 25.0,
		"velocity": Vector2(0.6, 1.6), "gravity": Vector3(0, 0.4, 0), "scale": Vector2(0.05, 0.12),
		"colors": [Color(ENRAGE, 0.0), Color(1.0, 0.3, 0.1, 1.0), Color(ENRAGE, 0.0)],
	})
	embers.position.y = height * 0.5
	var smoke := _particles("aura_smoke", "smoke_07", 10, 2.2, {
		"one_shot": false, "explosiveness": 0.0, "box": Vector3(radius * 0.8, height * 0.4, radius * 0.8),
		"direction": Vector3.UP, "spread": 20.0, "velocity": Vector2(0.3, 0.7),
		"scale": Vector2(1.0, 1.8), "angle": true,
		"colors": [Color(SHADOW, 0.0), Color(0.25, 0.02, 0.02, 0.45), Color(SHADOW, 0.0)],
	})
	embers.add_child(smoke)
	parent.add_child(embers)
	embers.emitting = true
	smoke.emitting = true
	return embers


## Brasas que suben de una antorcha (en bucle, baratas).
func make_torch_embers(parent: Node3D, offset: Vector3) -> CPUParticles3D:
	var embers := _particles("torch_embers", "circle_05", 6, 1.6, {
		"blend_add": true, "one_shot": false, "explosiveness": 0.0,
		"box": Vector3(0.05, 0.02, 0.05), "direction": Vector3.UP, "spread": 18.0,
		"velocity": Vector2(0.35, 0.8), "gravity": Vector3(0.05, 0.25, 0), "scale": Vector2(0.015, 0.035),
		"turbulence": true,
		"colors": [Color(EMBER, 0.0), Color(1.0, 0.65, 0.25, 1.0), Color(EMBER, 0.0)],
	})
	embers.position = offset
	embers.visibility_range_end = 35.0
	parent.add_child(embers)
	embers.emitting = true
	return embers


# ---------------------------------------------------------------------------
# Piezas de los efectos
# ---------------------------------------------------------------------------

func _binbun(fx: Node3D, id: StringName, scale: float) -> float:
	var scene := _binbun_scene(id)
	if scene == null:
		return 0.0
	var node := _cpu_only(scene.instantiate()) as Node3D
	node.scale = Vector3.ONE * scale
	fx.add_child(node)
	if "one_shot" in node:
		node.set("one_shot", true)
	var anim := node.get_node_or_null(^"AnimationPlayer") as AnimationPlayer
	var length := 1.0
	if anim and anim.has_animation(&"main"):
		length = anim.get_animation(&"main").length
	if node.has_method("play"):
		node.call("play")
	return length


func _blood_burst(fx: Node3D, amount: int, strength: float) -> float:
	_particles_into(fx, "blood_drops", "circle_05", amount, 0.7, {
		"direction": Vector3.FORWARD, "spread": 55.0, "velocity": Vector2(1.5, 4.0) * strength,
		"gravity": Vector3(0, -9.0, 0), "scale": Vector2(0.05, 0.13), "sphere": 0.05, "damping": Vector2(0.5, 1.5),
		"colors": [Color(0.75, 0.06, 0.04), BLOOD_BRIGHT, Color(BLOOD, 0.0)],
	})
	_particles_into(fx, "blood_mist", "smoke_04", maxi(2, amount / 5), 0.35, {
		"direction": Vector3.FORWARD, "spread": 35.0, "velocity": Vector2(0.4, 1.2),
		"scale": Vector2(0.25, 0.45) * strength, "angle": true, "sphere": 0.05,
		"colors": [Color(0.7, 0.05, 0.04, 0.95), Color(BLOOD_BRIGHT, 0.6), Color(BLOOD, 0.0)],
	})
	return 0.8


func _sparks(fx: Node3D, amount: int) -> float:
	_particles_into(fx, "sparks", "trace_01", amount, 0.45, {
		"blend_add": true, "direction": Vector3.FORWARD, "spread": 70.0, "velocity": Vector2(2.0, 5.0),
		"gravity": Vector3(0, -6.0, 0), "scale": Vector2(0.3, 0.6), "align_velocity": true,
		"mesh_size": Vector2(0.03, 0.22), "damping": Vector2(2.0, 4.0),
		"colors": [Color(1, 0.95, 0.8), SPARK, Color(EMBER, 0.0)],
	})
	_particles_into(fx, "spark_flash", "star_06", 1, 0.12, {
		"blend_add": true, "velocity": Vector2.ZERO, "scale": Vector2(0.25, 0.35),
		"colors": [Color(1, 0.9, 0.7), Color(SPARK, 0.0)],
	})
	return 0.5


func _dust_puff(fx: Node3D, amount: int, size: float) -> float:
	_particles_into(fx, "dust_puff", "smoke_04", amount, 0.9, {
		"direction": Vector3.FORWARD, "spread": 50.0, "velocity": Vector2(0.3, 1.0),
		"scale": Vector2(size, size * 1.8), "angle": true, "damping": Vector2(1.0, 2.0),
		"colors": [Color(DUST, 0.0), Color(DUST, 0.55), Color(DUST, 0.0)], "shaded": true,
	})
	return 1.0


## Polvo que sale en anillo a ras de suelo (golpes del jefe).
func _dust_ring(fx: Node3D, amount: int, radius: float) -> float:
	var p := _particles_into(fx, "dust_ring_%d" % int(radius * 10.0), "smoke_07", amount, 1.4, {
		"ring": radius * 0.3, "direction": Vector3(1, 0.15, 0), "spread": 180.0, "flatness": 0.9,
		"velocity": Vector2(radius * 0.8, radius * 1.4), "damping": Vector2(radius, radius * 1.5),
		"gravity": Vector3(0, 0.2, 0), "scale": Vector2(1.0, 1.8), "angle": true,
		"colors": [Color(DUST, 0.0), Color(DUST.lightened(0.15), 0.85), Color(DUST, 0.0)], "shaded": true,
	})
	_level(fx, p)
	return 1.5


func _shockwave(fx: Node3D, radius: float) -> float:
	var ring := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2.ONE
	quad.orientation = PlaneMesh.FACE_Y
	ring.mesh = quad
	var mat := _draw_material("shockwave", "circle_03", true, false, false).duplicate() as StandardMaterial3D
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_DISABLED
	mat.proximity_fade_enabled = false  # va pegado al suelo: el fundido lo borraría
	mat.albedo_color = Color(1.0, 0.7, 0.4, 0.8)
	ring.material_override = mat
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fx.add_child(ring)
	ring.global_basis = Basis.IDENTITY
	ring.position.y += 0.08
	ring.scale = Vector3.ONE * 0.3
	var tween := ring.create_tween().set_parallel()
	tween.tween_property(ring, "scale", Vector3.ONE * radius * 2.0, 0.45).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.45).set_ease(Tween.EASE_IN)
	return 0.5


func _debris(fx: Node3D) -> float:
	var p := _particles_into(fx, "debris", "circle_05", 18, 1.0, {
		"direction": Vector3.UP, "spread": 40.0, "velocity": Vector2(3.0, 6.0), "gravity": Vector3(0, -12.0, 0),
		"sphere": 1.0, "scale": Vector2(0.05, 0.12), "angle": true,
		"colors": [Color(0.22, 0.2, 0.17), Color(0.18, 0.16, 0.14), Color(0.18, 0.16, 0.14, 0.0)], "shaded": true,
	})
	_level(fx, p)
	return 1.0


func _frost_burst(fx: Node3D) -> float:
	_particles_into(fx, "frost_glints", "star_07", 12, 0.9, {
		"blend_add": true, "sphere": 0.35, "direction": Vector3.UP, "spread": 180.0,
		"velocity": Vector2(0.3, 1.2), "gravity": Vector3(0, -0.6, 0), "scale": Vector2(0.08, 0.2),
		"colors": [Color(1, 1, 1, 0.0), Color(FROST, 1.0), Color(FROST, 0.0)],
	})
	_particles_into(fx, "frost_mist", "smoke_04", 4, 1.1, {
		"blend_add": true, "sphere": 0.3, "velocity": Vector2(0.1, 0.4), "scale": Vector2(0.6, 1.0), "angle": true,
		"colors": [Color(FROST, 0.0), Color(FROST, 0.25), Color(FROST, 0.0)],
	})
	return 1.2


## Curación: chispas rojas y doradas que suben alrededor del jugador.
func _heal_burst(fx: Node3D) -> float:
	_particles_into(fx, "heal_motes", "star_07", 18, 1.1, {
		"blend_add": true, "sphere": 0.55, "direction": Vector3.UP, "spread": 25.0,
		"velocity": Vector2(0.4, 1.3), "gravity": Vector3(0, 0.4, 0), "scale": Vector2(0.06, 0.16),
		"colors": [Color(1, 0.5, 0.4, 0.0), Color(1.0, 0.25, 0.2, 1.0), Color(1.0, 0.8, 0.4, 0.0)],
	})
	return 1.3


func _enrage_burst(fx: Node3D) -> float:
	var length := 1.2
	var zap_scene := load(ELECTRIC_DIR + "zap/vfx_zap_lightning_01.tscn") as PackedScene
	if zap_scene:
		for i in 2:
			var zap := _cpu_only(zap_scene.instantiate()) as Node3D
			fx.add_child(zap)
			zap.position = Vector3(randf_range(-0.8, 0.8), randf_range(0.5, 2.2), randf_range(-0.8, 0.8))
			zap.rotation = Vector3(randf() * TAU, randf() * TAU, 0.0)
			zap.scale = Vector3.ONE * 0.18
			_tint(zap, Color(1.0, 0.55, 0.45), ENRAGE, ENRAGE)
			if "one_shot" in zap:
				zap.set("one_shot", true)
			if zap.has_method("play"):
				zap.call("play")
	var burst := _particles_into(fx, "enrage_burst", "circle_05", 40, 1.0, {
		"blend_add": true, "sphere": 0.6, "direction": Vector3.UP, "spread": 180.0, "velocity": Vector2(2.0, 5.0),
		"damping": Vector2(3.0, 5.0), "gravity": Vector3(0, 1.0, 0), "scale": Vector2(0.06, 0.14),
		"colors": [Color(1, 0.6, 0.3), ENRAGE, Color(ENRAGE, 0.0)],
	})
	burst.position.y = 1.4
	var smoke := _particles_into(fx, "enrage_smoke", "smoke_07", 10, 1.6, {
		"sphere": 0.8, "velocity": Vector2(0.4, 1.2), "direction": Vector3.UP, "spread": 60.0,
		"scale": Vector2(1.4, 2.4), "angle": true,
		"colors": [Color(SHADOW, 0.0), Color(0.2, 0.01, 0.01, 0.7), Color(SHADOW, 0.0)], "shaded": true,
	})
	smoke.position.y = 1.0
	return maxf(length, 1.7)


func _death_smoke(fx: Node3D) -> float:
	var smoke := _particles_into(fx, "death_smoke", "wispy_smoke_8x8", 26, 3.2, {
		"box": Vector3(1.0, 0.6, 1.0), "direction": Vector3.UP, "spread": 25.0, "velocity": Vector2(0.4, 1.1),
		"scale": Vector2(1.8, 3.2), "angle": true, "flipbook": Vector2i(8, 8), "explosiveness": 0.6,
		"colors": [Color(SHADOW, 0.0), Color(0.09, 0.05, 0.07, 0.85), Color(SHADOW, 0.0)], "shaded": true,
	})
	smoke.position.y = 0.8
	var embers := _particles_into(fx, "death_embers", "circle_05", 30, 2.4, {
		"blend_add": true, "box": Vector3(1.0, 1.0, 1.0), "direction": Vector3.UP, "spread": 30.0,
		"velocity": Vector2(0.6, 1.8), "scale": Vector2(0.03, 0.07), "explosiveness": 0.5, "turbulence": true,
		"colors": [Color(ENRAGE, 0.0), Color(1.0, 0.35, 0.12), Color(ENRAGE, 0.0)],
	})
	embers.position.y = 1.0
	var swirl := _particles_into(fx, "death_swirl", "twirl_02", 3, 1.6, {
		"blend_add": true, "velocity": Vector2.ZERO, "scale": Vector2(2.5, 3.5), "angle": true, "spin": 180.0,
		"colors": [Color(0.4, 0.05, 0.08, 0.0), Color(0.5, 0.06, 0.1, 0.5), Color(0.4, 0.05, 0.08, 0.0)],
	})
	swirl.position.y = 1.2
	return 3.4


func _magic_burst(fx: Node3D) -> float:
	_particles_into(fx, "magic_glints", "star_07", 16, 1.1, {
		"blend_add": true, "sphere": 0.25, "direction": Vector3.UP, "spread": 180.0, "velocity": Vector2(0.5, 1.6),
		"damping": Vector2(1.0, 2.0), "scale": Vector2(0.15, 0.32),
		"colors": [Color(0.8, 0.6, 1.0, 0.0), Color(0.75, 0.55, 1.0), Color(0.5, 0.3, 1.0, 0.0)],
	})
	_particles_into(fx, "magic_ring", "magic_04", 1, 0.5, {
		"blend_add": true, "velocity": Vector2.ZERO, "scale": Vector2(1.2, 1.2),
		"colors": [Color(0.8, 0.6, 1.0), Color(0.6, 0.4, 1.0, 0.0)],
	})
	return 1.2


# ---------------------------------------------------------------------------
# Construcción de partículas (materiales compartidos por clave)
# ---------------------------------------------------------------------------

func _particles_into(fx: Node3D, key: String, texture: String, amount: int, lifetime: float, o: Dictionary) -> CPUParticles3D:
	var p := _particles(key, texture, amount, lifetime, o)
	fx.add_child(p)
	p.emitting = true
	return p


## Crea unas partículas (CPUParticles3D, ver _cpu_only). Opciones en [param o] (todas opcionales): blend_add,
## shaded, one_shot, explosiveness, direction, spread, flatness, velocity (min,max),
## gravity, damping (min,max), scale (min,max), angle, spin, sphere (radio),
## box (extensión), ring (radio), align_velocity, mesh_size, turbulence, flipbook,
## colors (degradado a lo largo de la vida).
func _particles(key: String, texture: String, amount: int, lifetime: float, o: Dictionary) -> CPUParticles3D:
	if _cpu_templates.has(key):
		return (_cpu_templates[key] as CPUParticles3D).duplicate() as CPUParticles3D
	var p := GPUParticles3D.new()
	p.amount = maxi(amount, 1)
	p.lifetime = lifetime
	p.one_shot = o.get("one_shot", true)
	p.explosiveness = o.get("explosiveness", 1.0)
	p.local_coords = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-6, -3, -6), Vector3(12, 9, 12))
	p.emitting = false
	p.process_material = _process_material(key, o)
	p.draw_pass_1 = _quad(key, texture, o)
	# Se usa solo como plantilla: se convierte a partículas por CPU (ver _cpu_only).
	var cpu := _gpu_to_cpu(p)
	p.free()
	_cpu_templates[key] = cpu
	return cpu.duplicate() as CPUParticles3D


func _process_material(key: String, o: Dictionary) -> ParticleProcessMaterial:
	if _process_mats.has(key):
		return _process_mats[key]
	var m := ParticleProcessMaterial.new()
	m.direction = o.get("direction", Vector3.UP)
	m.spread = o.get("spread", 180.0)
	m.flatness = o.get("flatness", 0.0)
	var vel: Vector2 = o.get("velocity", Vector2(0.5, 1.0))
	m.initial_velocity_min = vel.x
	m.initial_velocity_max = vel.y
	m.gravity = o.get("gravity", Vector3.ZERO)
	var damp: Vector2 = o.get("damping", Vector2.ZERO)
	m.damping_min = damp.x
	m.damping_max = damp.y
	var sc: Vector2 = o.get("scale", Vector2(0.1, 0.2))
	m.scale_min = sc.x
	m.scale_max = sc.y
	# Crecen al nacer y menguan al final.
	var curve := Curve.new()
	curve.add_point(Vector2(0.0, 0.55))
	curve.add_point(Vector2(0.2, 1.0))
	curve.add_point(Vector2(1.0, 0.75))
	var curve_tex := CurveTexture.new()
	curve_tex.curve = curve
	m.scale_curve = curve_tex
	if o.get("angle", false):
		m.angle_min = 0.0
		m.angle_max = 360.0
	if o.has("spin"):
		var spin: float = o["spin"]
		m.angular_velocity_min = spin * 0.6
		m.angular_velocity_max = spin
	if o.has("sphere"):
		m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
		m.emission_sphere_radius = o["sphere"]
	elif o.has("box"):
		m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
		m.emission_box_extents = o["box"]
	elif o.has("ring"):
		m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_RING
		m.emission_ring_axis = Vector3.UP
		m.emission_ring_radius = o["ring"]
		m.emission_ring_inner_radius = float(o["ring"]) * 0.6
		m.emission_ring_height = 0.1
		# En el anillo, cada partícula sale hacia fuera desde su posición.
		m.direction = Vector3.ZERO
		m.spread = 0.0
		m.radial_velocity_min = vel.x
		m.radial_velocity_max = vel.y
		m.initial_velocity_min = 0.0
		m.initial_velocity_max = 0.4
	if o.get("align_velocity", false):
		m.particle_flag_align_y = true
	if o.get("turbulence", false):
		m.turbulence_enabled = true
		m.turbulence_noise_strength = 0.6
		m.turbulence_noise_scale = 2.0
		m.turbulence_influence_min = 0.05
		m.turbulence_influence_max = 0.15
	if o.has("flipbook"):
		m.anim_speed_min = 1.0
		m.anim_speed_max = 1.0
	var colors: Array = o.get("colors", [Color.WHITE, Color(1, 1, 1, 0)])
	var offsets := PackedFloat32Array()
	var packed := PackedColorArray()
	for i in colors.size():
		offsets.append(float(i) / float(maxi(colors.size() - 1, 1)))
		packed.append(colors[i])
	var gradient := Gradient.new()
	gradient.offsets = offsets
	gradient.colors = packed
	var ramp := GradientTexture1D.new()
	ramp.gradient = gradient
	m.color_ramp = ramp
	_process_mats[key] = m
	return m


func _quad(key: String, texture: String, o: Dictionary) -> QuadMesh:
	if _meshes.has(key):
		return _meshes[key]
	var q := QuadMesh.new()
	q.size = o.get("mesh_size", Vector2.ONE)
	var flipbook: Vector2i = o.get("flipbook", Vector2i.ZERO)
	var mat := _draw_material(key, texture, o.get("blend_add", false), o.get("shaded", false), o.get("align_velocity", false))
	if flipbook != Vector2i.ZERO:
		mat.particles_anim_h_frames = flipbook.x
		mat.particles_anim_v_frames = flipbook.y
		mat.particles_anim_loop = false
	q.material = mat
	_meshes[key] = q
	return q


func _draw_material(key: String, texture: String, additive: bool, shaded: bool, align_velocity: bool) -> StandardMaterial3D:
	if _draw_mats.has(key):
		return _draw_mats[key]
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if additive else BaseMaterial3D.BLEND_MODE_MIX
	# Sangre y polvo reciben luz (no brillan en la oscuridad); chispas y magia sí.
	m.shading_mode = BaseMaterial3D.SHADING_MODE_PER_VERTEX if shaded else BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = _texture(texture)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y if align_velocity else BaseMaterial3D.BILLBOARD_PARTICLES
	m.billboard_keep_scale = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.disable_receive_shadows = true
	# Fundido suave donde la partícula toca el suelo o una pared: sin esto el humo y el
	# polvo se cortan en líneas rectas y se ven como cuadros.
	m.proximity_fade_enabled = true
	m.proximity_fade_distance = 0.35 if additive else 0.6
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_draw_mats[key] = m
	return m


func _texture(texture_name: String) -> Texture2D:
	if not _textures.has(texture_name):
		_textures[texture_name] = load(TEX_DIR + texture_name + ".png")
	return _textures[texture_name]


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

func _binbun_scene(id: StringName) -> PackedScene:
	if _scenes.has(id):
		return _scenes[id]
	var info: Array = BINBUN[id]
	var scene := load(HIT_DIR + info[0]) as PackedScene
	if scene:
		# Tiñe una instancia: los materiales del .tscn se comparten entre todas.
		var probe := scene.instantiate()
		_tint(probe, info[1], info[2], info[3])
		probe.free()
	_scenes[id] = scene
	return scene


func _magic_scene() -> PackedScene:
	if _scenes.has(&"lifesteal"):
		return _scenes[&"lifesteal"]
	var scene := load(MAGIC_DIR + "mprojectile_basic/mprojectile_basic_vfx_02.tscn") as PackedScene
	if scene:
		var probe := scene.instantiate()
		_tint(probe, Color(1.0, 0.55, 0.5), Color(0.75, 0.02, 0.05), Color(1.0, 0.2, 0.15))
		probe.free()
	_scenes[&"lifesteal"] = scene
	return scene


func _tint(node: Node, primary: Color, secondary: Color, light := Color(0, 0, 0, 0)) -> void:
	if "primary_color" in node:
		node.set("primary_color", primary)
	if "secondary_color" in node:
		node.set("secondary_color", secondary)
	if "tertiary_color" in node:
		node.set("tertiary_color", secondary.darkened(0.4))
	if light.a > 0.0 and "light_color" in node:
		node.set("light_color", light)


## Gira el efecto para que su "delante" (-Z) apunte en la dirección de la normal.
func _orient(fx: Node3D, normal: Vector3) -> void:
	var up := Vector3.UP if absf(normal.dot(Vector3.UP)) < 0.95 else Vector3.FORWARD
	fx.global_basis = Basis.looking_at(normal, up)


## Las partes "de suelo" ignoran la orientación del efecto.
func _level(_fx: Node3D, p: Node3D) -> void:
	p.global_basis = Basis.IDENTITY


func _world_root() -> Node:
	if warm_root and is_instance_valid(warm_root):
		return warm_root
	var scene := get_tree().current_scene
	return scene if scene else get_tree().root
