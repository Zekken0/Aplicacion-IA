# Creado por Aureus Fauna. Escena de prueba: abre DEMO.tscn y pulsa F6.
# Mueves la capsula naranja con WASD (Mayusculas para correr) y la camara con el raton y la rueda.
# Con N se hace de noche o de dia: unos se duermen y otros se despiertan.
# Con clic le disparas al animal que senales, y con F golpeas a los que tengas al lado: se quejan, huyen, se defienden o mueren.
# DEMO_ZONAS.tscn es lo mismo, pero los animales los ponen las zonas (granja, bosque, lago y sabana).
# Pone los animales que hayas exportado en un terreno con casa, valla, arboles, cuestas y un lago.
extends Node3D

const LADO := 90.0
const LAGO := Vector3(18, 0, 14)
const AGUA_Y := -0.6
@export var cuantos := 3
@export var con_zonas := false


class Tu extends CharacterBody3D:
	signal golpeado(cuanto: float, de_quien: Node3D)
	# Los animales que se defienden llaman a esta funcion cuando te alcanzan. Ponla igual en tu jugador.
	func herir(cuanto: float, de_quien: Node3D) -> void:
		golpeado.emit(cuanto, de_quien)


var _texto: Label
var _aviso := ""
var _aviso_resta := 0.0
var _apretado := Vector2.ZERO

var _jugador: CharacterBody3D
var _giro := 0.6
var _alza := 0.5
var _lejos := 14.0
var _camara: Camera3D
var _sol: DirectionalLight3D
var _ambiente: Environment
var _hora := 1.0  # 1 = dia, 0 = noche
var _dia := true


static func altura(x: float, z: float) -> float:
	var y := sin(x * 0.09) * 0.7 + cos(z * 0.11 + 1.0) * 0.6 + 0.4
	y += 7.0 * exp(-(pow(x + 30.0, 2) + pow(z - 26.0, 2)) / 130.0)  # colina
	var casa := exp(-(pow(x + 10.0, 2) + pow(z + 8.0, 2)) / 160.0)
	y = lerpf(y, 0.6, clampf(casa * 1.6, 0.0, 1.0))
	var lago := smoothstep(17.0, 9.0, Vector2(x - LAGO.x, z - LAGO.z).length() + sin(atan2(z - LAGO.z, x - LAGO.x) * 3.0) * 1.6)
	return lerpf(y, -4.2, lago)


func _ready() -> void:
	_mundo()
	if con_zonas:
		_zonas()
	else:
		_animales()
	_poner_jugador()
	_poner_texto()


func _mundo() -> void:
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-48, 35, 0)
	sol.shadow_enabled = true
	add_child(sol)
	_sol = sol
	var amb := WorldEnvironment.new()
	var e := Environment.new()
	var cielo := Sky.new()
	cielo.sky_material = ProceduralSkyMaterial.new()
	e.background_mode = Environment.BG_SKY
	e.sky = cielo
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	amb.environment = e
	_ambiente = e
	add_child(amb)
	# Terreno
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 90
	var paso := LADO / n
	for i in n + 1:
		for j in n + 1:
			var x := -LADO / 2 + i * paso
			var z := -LADO / 2 + j * paso
			var y := altura(x, z)
			st.set_color(Color(0.72, 0.66, 0.48) if y < AGUA_Y + 0.35 else Color(0.38, 0.50, 0.25).lerp(Color(0.50, 0.56, 0.32), 0.5 + 0.5 * sin(x * 0.7) * cos(z * 0.6)))
			st.add_vertex(Vector3(x, y, z))
	for i in n:
		for j in n:
			var a := i * (n + 1) + j
			for k in [a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2]:
				st.add_index(k)
	st.generate_normals()
	var tierra := MeshInstance3D.new()
	tierra.name = "Suelo"
	tierra.mesh = st.commit()
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.roughness = 1.0
	tierra.material_override = m
	add_child(tierra)
	tierra.create_trimesh_collision()
	# Lago: basta con el nombre
	var lago := MeshInstance3D.new()
	lago.name = "Lago"
	var plano := PlaneMesh.new()
	plano.size = Vector2(40, 40)
	lago.mesh = plano
	lago.position = Vector3(LAGO.x, AGUA_Y, LAGO.z)
	var ma := StandardMaterial3D.new()
	ma.albedo_color = Color(0.12, 0.38, 0.50, 0.62)
	ma.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ma.roughness = 0.08
	lago.material_override = ma
	add_child(lago)
	# Casa en L, para que haya un rincon donde atascarse
	_bloque(Vector3(-10, 2.0, -8), Vector3(9, 3.4, 6), Color(0.85, 0.78, 0.66))
	_bloque(Vector3(-15, 2.0, -2.5), Vector3(4, 3.4, 5.5), Color(0.82, 0.74, 0.62))
	_bloque(Vector3(-10, 3.95, -8), Vector3(9.8, 0.5, 6.8), Color(0.55, 0.24, 0.18))
	_bloque(Vector3(-15, 3.95, -2.5), Vector3(4.8, 0.5, 6.3), Color(0.55, 0.24, 0.18))
	for i in 7:  # valla
		var x := 2.0 + i * 2.0
		_bloque(Vector3(x, altura(x, -18) + 0.5, -18), Vector3(2.0, 1.1, 0.15), Color(0.45, 0.32, 0.2))
	var azar := RandomNumberGenerator.new()
	azar.seed = 7
	for i in 26:
		var x := azar.randf_range(-40, 40)
		var z := azar.randf_range(-40, 40)
		if altura(x, z) < 0.0 or Vector2(x + 11, z + 6).length() < 12.0:
			continue
		_arbol(Vector3(x, altura(x, z), z), azar.randf_range(0.8, 1.4))
	for i in 4:  # muros del borde
		var l := LADO / 2 - 0.5
		var c := StaticBody3D.new()
		var f := CollisionShape3D.new()
		var b := BoxShape3D.new()
		b.size = Vector3(LADO, 30, 1) if i < 2 else Vector3(1, 30, LADO)
		f.shape = b
		c.add_child(f)
		c.position = [Vector3(0, 0, l), Vector3(0, 0, -l), Vector3(l, 0, 0), Vector3(-l, 0, 0)][i]
		add_child(c)


func _bloque(p: Vector3, t: Vector3, color: Color) -> void:
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = t
	m.mesh = b
	m.position = p
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	m.material_override = mat
	add_child(m)
	m.create_convex_collision()


func _arbol(p: Vector3, k: float) -> void:
	var t := MeshInstance3D.new()
	var c := CylinderMesh.new()
	c.top_radius = 0.16 * k
	c.bottom_radius = 0.26 * k
	c.height = 2.6 * k
	t.mesh = c
	t.position = p + Vector3.UP * 1.2 * k
	var mt := StandardMaterial3D.new()
	mt.albedo_color = Color(0.36, 0.25, 0.17)
	t.material_override = mt
	add_child(t)
	t.create_convex_collision()
	var h := MeshInstance3D.new()
	var s := SphereMesh.new()
	s.radius = 1.5 * k
	s.height = 2.6 * k
	h.mesh = s
	h.position = p + Vector3.UP * 3.4 * k
	var mh := StandardMaterial3D.new()
	mh.albedo_color = Color(0.22, 0.40, 0.18)
	h.material_override = mh
	add_child(h)
	h.create_convex_collision()


func _animales() -> void:
	var dir: String = get_script().resource_path.get_base_dir()
	var lista := []
	for f in DirAccess.get_files_at(dir):
		f = f.trim_suffix(".remap")
		if f.ends_with("_lod.tscn") or (f.ends_with(".tscn") and not f.begins_with("DEMO") and not ResourceLoader.exists(dir + "/" + f.replace(".tscn", "_lod.tscn"))):
			lista.append(dir + "/" + f)
	var veces := cuantos if lista.size() <= 14 else 1
	var azar := RandomNumberGenerator.new()
	azar.seed = 11
	for ruta in lista:
		var escena: PackedScene = load(ruta)
		var centro := Vector3(azar.randf_range(-26, 26), 0, azar.randf_range(-30, 30))
		for i in veces:
			var a: Node3D = escena.instantiate()
			var tipo: int = a.get_node("Cerebro").tipo if a.has_node("Cerebro") else 0
			var p := centro
			for intento in 40:
				p = centro + Vector3(azar.randf_range(-4, 4), 0, azar.randf_range(-4, 4)) * (1.0 + intento * 0.25)
				p.x = clampf(p.x, -40, 40)
				p.z = clampf(p.z, -40, 40)
				if tipo == 4:
					p = LAGO + Vector3(azar.randf_range(-5, 5), 0, azar.randf_range(-5, 5))
				p.y = altura(p.x, p.z)
				if tipo == 4 or (p.y > 0.05 and Vector2(p.x + 11, p.z + 6).length() > 10.5):
					break
			if tipo == 4:
				p.y = -1.8
			elif tipo == 3:
				p.y += 8.0
			a.position = p
			a.rotation.y = azar.randf() * TAU
			if a.has_node("Cerebro"):
				a.get_node("Cerebro").barra_de_vida = true
			add_child(a)


func _zonas() -> void:
	var dir: String = get_script().resource_path.get_base_dir()
	for z in [["Granja", Vector3(22, 2, -28), Vector3(34, 20, 28), 16], ["Lago", Vector3(18, 0, 14), Vector3(40, 16, 40), 14], ["Bosque", Vector3(-26, 4, 22), Vector3(34, 30, 40), 10], ["Sabana", Vector3(-30, 2, -28), Vector3(26, 20, 28), 7]]:
		var a: Node3D = load("%s/zonas/%s.tscn" % [dir, z[0]]).instantiate()
		a.position = z[1]
		a.tamano = z[2]
		a.cuantos = z[3]
		a.reponer = 20.0
		a.barra_de_vida = true
		add_child(a)


func _poner_texto() -> void:
	var capa := CanvasLayer.new()
	_texto = Label.new()
	_texto.position = Vector2(14, 10)
	_texto.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	_texto.add_theme_constant_override("outline_size", 6)
	capa.add_child(_texto)
	add_child(capa)
	_avisar("")


func _avisar(t: String) -> void:
	_aviso = t
	_aviso_resta = 3.0
	_texto.text = "WASD mover   Mayus correr   Arrastrar mirar   Clic disparar   F golpear   N dia y noche\n" + t


func _disparar(donde: Vector2) -> void:
	var cerebros: GDScript = load(get_script().resource_path.get_base_dir() + "/cerebro.gd")
	var desde := _camara.project_ray_origin(donde)
	var hacia := _camara.project_ray_normal(donde)
	var hasta := desde + hacia * 80.0
	var pared := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(desde, hasta, 1, [_jugador.get_rid()]))
	var animal: Node3D = cerebros.apuntado(desde, hacia, 80.0, 0.12)
	if animal == null or not pared.is_empty() and pared.collider.get_parent() != animal.get_parent() and desde.distance_to(pared.position) < desde.distance_to(animal.global_position) - 1.0:
		_avisar("Fallaste")
		return
	animal.herir(25.0, _jugador)
	_contar(animal)


func _contar(animal: Node3D) -> void:
	var nombre: String = animal.especie.capitalize()
	_avisar("%s: ha muerto" % nombre if animal.muerto else "%s: le quedan %d de %d" % [nombre, ceili(animal.vida), roundi(animal.vida_maxima)])


func _poner_jugador() -> void:
	_jugador = Tu.new()
	_jugador.golpeado.connect(func(cuanto, de_quien): _avisar("%s te ha hecho %d de dano" % [de_quien.name.capitalize(), roundi(cuanto)]))
	_jugador.name = "Tu"
	_jugador.add_to_group("jugador")
	var f := CollisionShape3D.new()
	f.shape = CapsuleShape3D.new()
	f.shape.radius = 0.3
	f.shape.height = 1.7
	f.position.y = 0.85
	_jugador.add_child(f)
	var m := MeshInstance3D.new()
	m.mesh = CapsuleMesh.new()
	m.mesh.radius = 0.3
	m.mesh.height = 1.7
	m.position.y = 0.85
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.95, 0.5, 0.1)
	m.material_override = mat
	_jugador.add_child(m)
	_jugador.position = Vector3(0, altura(0, -30) + 0.2, -30)
	add_child(_jugador)
	_camara = Camera3D.new()
	add_child(_camara)
	_camara.make_current()


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo and e.physical_keycode == KEY_N:
		_dia = not _dia
	if e is InputEventKey and e.pressed and not e.echo and e.physical_keycode == KEY_F:
		var n: int = load(get_script().resource_path.get_base_dir() + "/cerebro.gd").herir_cerca(_jugador.global_position + Vector3.UP * 0.6, 2.5, 15.0, _jugador)
		_avisar("Golpeas a %d" % n)
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_apretado = e.position
		elif _apretado.distance_to(e.position) < 6.0:
			_disparar(e.position)
	if e is InputEventMouseMotion and (e.button_mask & (MOUSE_BUTTON_MASK_LEFT | MOUSE_BUTTON_MASK_RIGHT)):
		_giro -= e.relative.x * 0.006
		_alza = clampf(_alza + e.relative.y * 0.005, 0.05, 1.4)
	elif e is InputEventMouseButton and e.pressed:
		_lejos = clampf(_lejos * (0.9 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.1 if e.button_index == MOUSE_BUTTON_WHEEL_DOWN else 1.0), 2.0, 60.0)


func de_noche(si: bool) -> void:
	_dia = not si


func _process(delta: float) -> void:
	if _aviso != "":
		_aviso_resta -= delta
		if _aviso_resta <= 0.0:
			_avisar("")
	var meta := 1.0 if _dia else 0.0
	if _hora == meta:
		return
	_hora = move_toward(_hora, meta, delta / 4.0)
	_sol.rotation_degrees.x = lerpf(12.0, -48.0, _hora)
	_sol.light_energy = clampf(_hora * 1.6 - 0.3, 0.0, 1.0)
	_sol.light_color = Color(1.0, 0.72, 0.5).lerp(Color.WHITE, clampf(_hora * 1.5 - 0.4, 0.0, 1.0))
	_ambiente.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_ambiente.ambient_light_color = Color(0.20, 0.28, 0.46).lerp(Color(0.62, 0.70, 0.80), _hora)
	_ambiente.ambient_light_energy = lerpf(1.7, 0.6, _hora)
	_ambiente.background_energy_multiplier = lerpf(0.35, 1.0, _hora)


func _physics_process(delta: float) -> void:
	var x := float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT)) - float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT))
	var z := float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)) - float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP))
	var v := Vector3(x, 0, z).limit_length(1.0).rotated(Vector3.UP, _giro) * (7.0 if Input.is_physical_key_pressed(KEY_SHIFT) else 2.5)
	_jugador.velocity = Vector3(v.x, _jugador.velocity.y - 12.0 * delta, v.z)
	_jugador.move_and_slide()
	if _camara.current:
		var c := _jugador.global_position + Vector3.UP * 1.2
		_camara.look_at_from_position(c + Vector3(sin(_giro) * cos(_alza), sin(_alza), cos(_giro) * cos(_alza)) * _lejos, c)
