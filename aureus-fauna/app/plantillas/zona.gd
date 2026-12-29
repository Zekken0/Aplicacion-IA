@tool
# Creado por Aureus Fauna. Una zona que se llena sola de animales.
#
# Arrastra a tu mapa una de las escenas de la carpeta zonas (Bosque, Granja, Lago...) y ajusta su tamano: la caja verde
# que ves en el editor. Al acercarte aparecen los animales de ese sitio, en grupos y con sus crias; al alejarte se van,
# y los que mueren se reponen al cabo de un rato. Solo salen los animales que hayas exportado.
#
#   $Bosque.vaciar()                           quita todos
#   $Bosque.aparecio.connect(func(animal): ...)
#   $Bosque.murio.connect(func(animal, de_quien): ...)      para dar carne, puntos...
extends Node3D

signal aparecio(animal: Node3D)
signal murio(animal: Node3D, de_quien: Node3D)

enum Bioma { A_MI_GUSTO, BOSQUE, PRADERA, GRANJA, PUEBLO, LAGO, RIO, MAR, SABANA, SELVA, NIEVE, MONTANA, PANTANO }
enum Estilo { REALISTA, ANIME, LOS_DOS }

@export var bioma := Bioma.BOSQUE:
	set(v):
		bioma = v
		update_configuration_warnings()
## Ancho, alto y largo de la zona. Los animales aparecen en el suelo que haya dentro.
@export var tamano := Vector3(50, 20, 50):
	set(v):
		tamano = v.max(Vector3.ONE)
		_dibujar()
## Cuantos animales a la vez.
@export_range(1, 200, 1, "or_greater") var cuantos := 12
@export var estilo := Estilo.REALISTA:
	set(v):
		estilo = v
		update_configuration_warnings()
## Escenas tuyas, ademas de las del bioma (o en su lugar, con "A mi gusto"). Si repites una, sale mas veces.
@export var animales: Array[PackedScene] = []:
	set(v):
		animales = v
		update_configuration_warnings()
## Especies que no quieres aqui, por su nombre de archivo: lobo_gris, oso_pardo...
@export var menos := PackedStringArray()
@export_group("Cuando")
## Aparecen cuando el jugador (o la camara) esta a menos de esto del borde. 0 = siempre.
@export_range(0.0, 1000.0, 1.0, "or_greater", "suffix:m") var aparecen_a := 70.0
## Se van cuando esta a mas de esto.
@export_range(0.0, 2000.0, 1.0, "or_greater", "suffix:m") var se_van_a := 110.0
## Segundos que tarda en llegar otro cuando muere uno. 0 = no se reponen.
@export_range(0.0, 3600.0, 1.0, "or_greater", "suffix:s") var reponer := 60.0
## Que no aparezcan de golpe delante de ti.
@export var sin_que_se_vea := true
@export_group("Los que salen")
## Vida, dano y fuerza de los que salen aqui: 2 = el doble.
@export_range(0.1, 10.0, 0.05, "or_greater") var dificultad := 1.0
@export var barra_de_vida := false

# especie: cuanto sale. Las crias salen con su madre.
const QUIEN := {
	Bioma.BOSQUE: {"ciervo_rojo": 3, "cierva": 4, "corzo": 3, "venado_cola_blanca": 3, "conejo": 4, "zorro_rojo": 2, "lobo_gris": 2, "oso_pardo": 1, "buho_real": 2, "picamaderos": 2, "petirrojo": 3, "mirlo": 3, "azulejo": 2, "cuervo": 2, "raton": 2, "aguila": 1},
	Bioma.PRADERA: {"caballo": 3, "caballo_negro": 1, "caballo_blanco": 1, "conejo": 4, "conejo_gris": 2, "uapiti": 2, "corzo": 3, "zorro_rojo": 1, "coyote": 1, "gorrion": 3, "golondrina": 2, "aguila": 1, "halcon_peregrino": 1, "cuervo": 2},
	Bioma.GRANJA: {"gallina": 6, "gallina_blanca": 4, "gallo": 1, "cerdo": 4, "vaca": 2, "vaca_frisona": 2, "vaca_jersey": 1, "oveja": 4, "oveja_negra": 1, "carnero": 1, "caballo": 2, "ganso": 2, "pato": 1, "pata": 2, "perro": 1, "perro_pastor": 1, "gato": 1, "paloma": 2, "gorrion": 2, "raton": 1, "toro_angus": 1, "ganso_blanco": 1, "carnero_blanco": 1, "carnero_negro": 1},
	Bioma.PUEBLO: {"perro": 3, "perro_negro": 2, "perro_pastor": 2, "gato": 3, "gato_negro": 2, "gato_gris": 2, "paloma": 5, "gorrion": 5, "rata": 1, "golondrina": 2, "cuervo": 1, "mirlo": 2, "canario": 1, "vencejo": 1, "rata_blanca": 1},
	Bioma.LAGO: {"pato": 3, "pata": 4, "cisne_mudo": 2, "ganso": 2, "ganso_canada": 2, "garza_azulada": 2, "flamenco": 2, "martin_pescador": 2, "rana": 4, "carpa": 4, "koi": 2, "perca": 4, "lucio": 1, "siluro": 1, "lobina_negra": 2, "anade_real": 2, "cisne": 1, "pez_dorado": 1},
	Bioma.RIO: {"salmon": 5, "trucha_arcoiris": 5, "perca": 3, "lucio": 1, "anguila": 1, "martin_pescador": 2, "pata": 2, "pato": 1, "rana": 3, "oso_pardo": 1, "garza_azulada": 2},
	Bioma.MAR: {"caballa": 6, "atun": 4, "dorado_mahi": 2, "barracuda": 1, "cirujano_azul": 4, "cirujano_amarillo": 4, "pez_payaso": 4, "angel_emperador": 2, "manta": 1, "raya_aguila": 2, "tiburon_azul": 1, "tiburon_blanco": 1, "tiburon_martillo": 1, "tiburon_ballena": 1, "gaviota": 4, "albatros": 1, "pelicano": 2, "fragata": 1, "pez_vela": 1, "pez_espada": 1, "pez_leon": 2, "ballesta_payaso": 2, "pez_erizo": 1, "pez_cofre": 1, "pez_luna": 1, "morena": 1, "pargo_rojo": 3, "bacalao": 2, "caballito_de_mar": 2, "raya_latigo": 2},
	Bioma.SABANA: {"leon": 1, "leona": 3, "elefante": 3, "chital": 6, "chital_macho": 3, "flamenco": 2, "aguila": 1, "condor_andino": 1, "gorrion": 2},
	Bioma.SELVA: {"tigre": 1, "elefante": 1, "chital": 4, "guacamayo": 4, "tucan": 4, "ave_del_paraiso": 2, "colibri": 4, "arpia": 1, "pavo_real": 2, "rana_ojos_rojos": 3, "rana_dardo_azul": 3, "rana_dardo_dorada": 2, "panda": 1, "pirana": 3, "arapaima": 1, "tetra_neon": 4, "pez_disco": 2, "escalar": 2, "betta": 1},
	Bioma.NIEVE: {"oso_polar": 1, "zorro_artico": 2, "lobo_artico": 3, "reno": 5, "conejo_blanco": 4, "tigre_blanco": 1, "lechuza": 1, "alce": 2, "pinguino_rey": 3},
	Bioma.MONTANA: {"muflon": 5, "aguila": 2, "condor_andino": 2, "halcon_peregrino": 1, "oso_negro": 1, "lobo_negro": 2, "uapiti": 3, "corzo": 2, "cuervo": 2, "conejo_gris": 2},
	Bioma.PANTANO: {"cocodrilo": 2, "cocodrilo_nilo": 1, "rana": 5, "rana_bermeja": 3, "garza_azulada": 3, "flamenco": 2, "pata": 2, "siluro": 2, "anguila": 2, "rata": 1, "aligator_blanco": 1},
}
const CRIAS := {"cierva": "cervatillo", "chital": "cervatillo", "vaca": "ternero", "vaca_frisona": "ternero", "vaca_jersey": "ternero", "pata": "patito", "gallina": "pollito", "gallina_blanca": "pollito", "cerdo": "lechon", "caballo": "potro", "perro": "cachorro", "gato": "gatito", "leona": "cachorro_leon", "elefante": "cria_elefante", "oso_pardo": "osezno"}

var _carpeta := ""
var _posibles: Array = []  # [escena, cuanto sale, especie]
var _vivos: Array = []
var _faltan := 0.0
var _esperas: Array = []  # segundos que faltan para reponer cada baja
var _cerebro: GDScript
var _lleno := false
var _pedidos := false
var _caja: MeshInstance3D
var _escenas := {}


func _ready() -> void:
	_carpeta = (get_script() as Script).resource_path.get_base_dir()
	_dibujar()
	if Engine.is_editor_hint():
		set_process(false)
		return
	_cerebro = load(_carpeta + "/cerebro.gd")
	_posibles = _quienes()
	if _posibles.is_empty():
		push_warning("Aureus Fauna: la zona %s esta vacia. Exporta algun animal de ese bioma, o anade escenas en 'animales'." % name)
		set_process(false)
	_faltan = randf() * 0.3


func _escena(especie: String) -> PackedScene:
	if _escenas.has(especie):
		return _escenas[especie]
	var finales: Array = [[""], ["_anime"], ["", "_anime"]][estilo].duplicate()
	finales.shuffle()
	for f in finales + ["", "_anime"]:
		for lod in ["_lod", ""]:
			var ruta := "%s/%s%s%s.tscn" % [_carpeta, especie, f, lod]
			if ResourceLoader.exists(ruta):
				var e: PackedScene = load(ruta)
				if estilo != Estilo.LOS_DOS:
					_escenas[especie] = e
				return e
	return null


func _quienes() -> Array:
	var lista := []
	if bioma != Bioma.A_MI_GUSTO:
		for especie: String in QUIEN[bioma]:
			if especie not in menos and _hay(especie):
				lista.append([null, float(QUIEN[bioma][especie]), especie])
	for e in animales:
		if e != null:
			lista.append([e, 3.0, ""])
	return lista


func _hay(especie: String) -> bool:
	for f in ["_lod", "", "_anime_lod", "_anime"]:
		if ResourceLoader.exists("%s/%s%s.tscn" % [_carpeta, especie, f]):
			return true
	return false


func _process(delta: float) -> void:
	for i in range(_esperas.size() - 1, -1, -1):
		_esperas[i] -= delta
		if _esperas[i] <= 0.0:
			_esperas.remove_at(i)
	_faltan -= delta
	if _faltan > 0.0:
		return
	_faltan = 0.25
	_vivos = _vivos.filter(func(a): return is_instance_valid(a) and not a.is_queued_for_deletion())
	var d := _a_cuanto()
	if aparecen_a > 0.0 and d > maxf(se_van_a, aparecen_a * 1.1):
		_retirar()
		return
	if aparecen_a > 0.0 and d > aparecen_a:
		return
	if not _pedidos:  # se cargan de fondo, para no dar un tiron
		_pedidos = true
		for x in _posibles:
			for f in (["", "_anime"] if estilo == Estilo.LOS_DOS else [[""], ["_anime"]][estilo]):
				var ruta := "%s/%s%s_lod.tscn" % [_carpeta, x[2], f]
				if x[2] != "" and ResourceLoader.exists(ruta):
					ResourceLoader.load_threaded_request(ruta)
		_faltan = 0.6
		return
	_cerebro.mirar_aguas(get_tree())
	var hay := 0
	for a in _vivos:
		var c: Node = a.get_node_or_null("Cerebro")
		if c == null or not c.muerto:
			hay += 1
	if hay + _esperas.size() < cuantos:
		_sacar(cuantos - hay - _esperas.size())
	else:
		_lleno = true


# Lo lejos que esta el jugador mas cercano del borde de la zona.
func _a_cuanto() -> float:
	var sitios: Array[Vector3] = []
	for g in ["jugador", "player"]:
		for n in get_tree().get_nodes_in_group(g):
			if n is Node3D:
				sitios.append(n.global_position)
	var cam := get_viewport().get_camera_3d()
	if sitios.is_empty() and cam != null:
		sitios.append(cam.global_position)
	var mejor := INF
	for s in sitios:
		var p := to_local(s).abs() - tamano * 0.5
		mejor = minf(mejor, Vector3(maxf(p.x, 0.0), 0.0, maxf(p.z, 0.0)).length())
	return mejor


func _retirar() -> void:
	_lleno = false
	_esperas.clear()
	for a in _vivos.slice(0, 4):
		if not _se_ve(a.global_position):
			a.queue_free()


func vaciar() -> void:
	for a in _vivos:
		if is_instance_valid(a):
			a.queue_free()
	_vivos.clear()
	_esperas.clear()
	_lleno = false


func _se_ve(p: Vector3) -> bool:
	var cam := get_viewport().get_camera_3d()
	return cam != null and cam.is_position_in_frustum(p + Vector3.UP * 0.5) and cam.global_position.distance_to(p) < 90.0


# Saca un grupo: varios de la misma especie si van en manada, y a veces con una cria.
func _sacar(hueco: int) -> void:
	var total := 0.0
	for x in _posibles:
		total += x[1]
	var r := randf() * total
	var elegido: Array = _posibles[-1]
	for x in _posibles:
		r -= x[1]
		if r <= 0.0:
			elegido = x
			break
	var escena: PackedScene = elegido[0] if elegido[0] != null else _escena(elegido[2])
	if escena == null:
		_posibles.erase(elegido)
		return
	var primero: Node3D = escena.instantiate()
	var c: Node = primero.get_node_or_null("Cerebro")
	var sitio := _sitio(c, Vector3.INF, 0.0)
	if sitio == Vector3.INF:
		primero.free()
		return
	_poner(primero, sitio)
	hueco -= 1
	var manada: float = c.manada if c != null else 0.0
	var mas := mini(hueco, randi_range(1, 3) if manada > 0.0 else 0)
	for i in mas:
		var p := _sitio(c, sitio, maxf(manada * 0.6, 1.0))
		if p != Vector3.INF:
			_poner(escena.instantiate(), p)
			hueco -= 1
	var especie: String = c.especie if c != null else elegido[2]
	if hueco > 0 and CRIAS.has(especie) and CRIAS[especie] not in menos and randf() < 0.55:
		var cria := _escena(CRIAS[especie])
		if cria != null:
			for i in mini(hueco, randi_range(3, 5) if especie in ["pata", "gallina", "gallina_blanca", "cerdo"] else 1):
				var p := _sitio(c, sitio, maxf(primero.get_node("Cerebro").largo * 1.5, 0.6))
				if p != Vector3.INF:
					_poner(cria.instantiate(), p)


func _poner(a: Node3D, p: Vector3) -> void:
	var c: Node = a.get_node_or_null("Cerebro")
	if c != null:
		c.vida_maxima *= dificultad
		c.dano *= dificultad
		c.barra_de_vida = barra_de_vida
		c.territorio = clampf(minf(tamano.x, tamano.z) * 0.5, 6.0, 80.0)
		c.murio.connect(func(de_quien):
			if reponer > 0.0:
				_esperas.append(reponer * randf_range(0.7, 1.3))
			else:
				cuantos = maxi(cuantos - 1, 0)
			murio.emit(a, de_quien))
	a.rotation.y = randf() * TAU
	add_child(a)
	a.global_position = p
	_vivos.append(a)
	aparecio.emit(a)


# Un sitio donde quepa: suelo firme y seco para los de tierra, agua para los que viven o flotan en ella.
func _sitio(c: Node, cerca_de: Vector3, a_menos_de: float) -> Vector3:
	var espacio := get_world_3d().direct_space_state
	var tipo: int = c.tipo if c != null else 0
	var mascara: int = c.capas_obstaculos if c != null else 1
	var r: float = clampf(c.radio * 1.4, 0.15, 2.0) if c != null else 0.5
	for intento in 14:
		var p := to_global(Vector3(randf_range(-0.5, 0.5), 0, randf_range(-0.5, 0.5)) * tamano)
		if cerca_de != Vector3.INF:
			var giro := randf() * TAU
			p = cerca_de + Vector3(cos(giro), 0, sin(giro)) * randf_range(0.35, 1.0) * a_menos_de
		if sin_que_se_vea and _lleno and _se_ve(p):
			continue
		var techo := global_position.y + tamano.y * 0.5
		var golpe := espacio.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(p.x, techo, p.z), Vector3(p.x, techo - tamano.y - 20.0, p.z), mascara))
		var w: float = _cerebro._agua_en(Vector3(p.x, global_position.y, p.z))
		var y: float = golpe.position.y if not golpe.is_empty() else -INF
		if tipo == 4:  # peces
			var alto: float = c.alto
			if w == -INF or w - maxf(y, w - 40.0) < alto * 1.6:
				continue
			return Vector3(p.x, lerpf(maxf(y, w - 12.0) + alto, w - alto, randf()), p.z)
		if w > -INF and w > y:
			if c != null and c.agua == 2 and w - y > c.calado * 1.2:
				return Vector3(p.x, w, p.z)
			if tipo != 3:
				continue
		if golpe.is_empty():
			continue
		if tipo == 3:
			return golpe.position + Vector3.UP * randf_range(4.0, 9.0)
		if golpe.normal.y < 0.8:
			continue
		# Que no salga encima de un arbol o de un tejado: alrededor tiene que haber suelo a la misma altura.
		var llano := true
		for lado: Vector3 in [Vector3.RIGHT, Vector3.LEFT, Vector3.FORWARD, Vector3.BACK]:
			var q: Vector3 = golpe.position + lado * maxf(r, 1.2)
			var g := espacio.intersect_ray(PhysicsRayQueryParameters3D.create(q + Vector3.UP * 2.0, q - Vector3.UP * 3.0, mascara))
			if g.is_empty() or absf(g.position.y - golpe.position.y) > 1.1:
				llano = false
				break
		if not llano:
			continue
		var bola := SphereShape3D.new()
		bola.radius = r
		var cabe := PhysicsShapeQueryParameters3D.new()
		cabe.shape = bola
		cabe.collision_mask = mascara
		cabe.transform.origin = golpe.position + Vector3.UP * (r * 1.6 + 0.1)
		if not espacio.intersect_shape(cabe, 1).is_empty():
			continue
		return golpe.position + Vector3.UP * 0.05
	return Vector3.INF


# ---------------------------------------------------------------- en el editor

func _get_configuration_warnings() -> PackedStringArray:
	if _carpeta == "":
		_carpeta = (get_script() as Script).resource_path.get_base_dir()
	if _quienes().is_empty():
		return ["No hay animales exportados de este bioma. Exporta desde Aureus Fauna alguno de estos: " + ", ".join(QUIEN[bioma].keys() if QUIEN.has(bioma) else ["(anade tus escenas en 'animales')"])]
	return []


func _dibujar() -> void:
	if not Engine.is_editor_hint() or not is_inside_tree():
		return
	if _caja == null:
		_caja = MeshInstance3D.new()
		_caja.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color(0.35, 0.95, 0.45)
		_caja.material_override = m
		add_child(_caja, false, Node.INTERNAL_MODE_BACK)
	var im := ImmediateMesh.new()
	im.surface_begin(Mesh.PRIMITIVE_LINES)
	var h := tamano * 0.5
	for a in 8:
		var p := Vector3(h.x if a & 1 else -h.x, h.y if a & 2 else -h.y, h.z if a & 4 else -h.z)
		for eje in 3:
			if not a & (1 << eje):
				var q := p
				q[eje] = -q[eje]
				im.surface_add_vertex(p)
				im.surface_add_vertex(q)
	im.surface_end()
	_caja.mesh = im
