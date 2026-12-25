@tool
class_name Agua
extends Area3D
## Agua lista para usar: olas, flotación, corriente, ondas y gotas al caer algo, y vista desde dentro.
## El sonido está en el nodo hijo "Sonido".
## Cambia "tamano" y "profundidad" para adaptarla a tu lago, piscina o mar.
## Puede medir kilómetros: cerca de la cámara tiene todo el detalle y a lo lejos se simplifica sola.
## Hasta dónde llega el detalle se cambia en el material: "lod_distance".

## Algo ha golpeado el agua. Con fuerza menor de 0.05 es solo una onda.
signal golpe(punto: Vector3, fuerza: float)

@export var tamano := Vector2(60, 60):
	set(v):
		tamano = v.max(Vector2.ONE)
		_construir()
## Metros de agua por debajo de la superficie donde hay física y vista submarina.
@export var profundidad := 12.0:
	set(v):
		profundidad = maxf(v, 0.1)
		_construir()
## Separación entre puntos de la malla junto a la cámara. Más pequeño = olas más finas y más coste.
@export var detalle := 0.3:
	set(v):
		detalle = clampf(v, 0.05, 10.0)
		_construir()
## Malla propia (por ejemplo un río hecho por ti). Vacío = una rejilla del tamaño indicado que se adapta
## a la distancia. La tuya se dibuja siempre entera, aunque sus píxeles lejanos también se abaratan.
@export var malla: Mesh:
	set(v):
		malla = v
		_construir()
## Vacío = usa la primera DirectionalLight3D de la escena.
@export var sol: DirectionalLight3D

@export_group("Física")
## 1 = queda sumergido justo, 2 = medio cuerpo fuera, menos de 1 = se hunde.
@export var flotacion := 2.0
@export var resistencia := 1.5
## Tamaño de las ondas cuando algo cae al agua.
@export var salpicadura := 0.12
## Lo que flota a más metros de la cámara usa una física sencilla: se mantiene a flote, pero no sigue cada ola.
@export var distancia_fisica := 80.0

const MITAD := 40   # puntos de la rejilla desde el centro hasta el borde de cada anillo

# El reloj y los golpes son comunes a todas las aguas: así varios lagos pueden compartir material
static var _tiempo := 0.0
static var _fotograma := -1
static var _gotas := PackedVector4Array()
static var _rejillas := {}

var _material: ShaderMaterial
var _bajo: ShaderMaterial
var _gotas_material: ShaderMaterial
var _olas: Array[PackedFloat32Array] = []
var _filo := 0.0
var _ultimo_golpe := -100.0


func _ready() -> void:
	_gotas.resize(16)
	$BajoElAgua.visible = false
	$Gotas.visible = false
	_material = $Superficie.material_override
	_bajo = $BajoElAgua.material_override
	_gotas_material = $Gotas.material_override
	_construir()
	leer_olas()
	if not Engine.is_editor_hint():
		body_entered.connect(_al_entrar)


func _construir() -> void:
	if not is_node_ready():
		return
	if malla:
		$Superficie.mesh = malla
	else:
		$Superficie.mesh = _malla_rejilla()
	var alto := 2.0 + (_valor(&"wave_height") if _material else 0.0)
	$Superficie.custom_aabb = AABB() if malla else AABB(Vector3(-tamano.x * 0.5 - alto, -alto, -tamano.y * 0.5 - alto), Vector3(tamano.x + alto * 2.0, alto * 2.0, tamano.y + alto * 2.0))
	$Gotas.mesh = _malla_gotas()
	var caja := BoxShape3D.new()
	caja.size = Vector3(tamano.x, profundidad + 2.0, tamano.y)
	$Zona.shape = caja
	$Zona.position.y = 1.0 - profundidad * 0.5


# Rejilla de anillos centrada en la cámara. Cada anillo mide el doble que el anterior y tiene los puntos
# el doble de separados, así un mar de kilómetros gasta casi lo mismo que un lago. La coloca agua.gdshader.
func _malla_rejilla() -> ArrayMesh:
	var anillos := 1
	while MITAD * detalle * pow(2.0, anillos - 1) < maxf(tamano.x, tamano.y) + detalle * 16.0:
		anillos += 1
	if not _rejillas.has(anillos):
		_rejillas[anillos] = _hacer_rejilla(anillos)
	var puntos: PackedVector3Array = _rejillas[anillos][0]
	var medidas := PackedFloat32Array([tamano.x * 0.5, tamano.y * 0.5, detalle, 0.0])
	while medidas.size() < puntos.size() * 4:
		medidas.append_array(medidas.duplicate())
	medidas.resize(puntos.size() * 4)
	var datos := []
	datos.resize(Mesh.ARRAY_MAX)
	datos[Mesh.ARRAY_VERTEX] = puntos
	datos[Mesh.ARRAY_CUSTOM0] = medidas
	datos[Mesh.ARRAY_INDEX] = _rejillas[anillos][1]
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, datos, [], {}, Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	return m


# x, z = sitio en la rejilla; y = separación entre puntos en ese anillo
static func _hacer_rejilla(anillos: int) -> Array:
	var puntos := PackedVector3Array()
	var idx := PackedInt32Array()
	var borde := {}   # puntos del filo exterior del anillo anterior, para coser los dos sin rendijas
	for a in anillos:
		var paso := 1 << a
		var hueco := MITAD / 2 if a > 0 else 0
		var fila := {}
		var filo := {}
		for z in range(-MITAD, MITAD + 1):
			for x in range(-MITAD, MITAD + 1):
				if maxi(absi(x), absi(z)) < hueco:
					continue
				var clave := Vector2i(x, z) * paso
				if a > 0 and maxi(absi(x), absi(z)) == hueco:
					fila[clave] = borde[clave]
					continue
				fila[clave] = puntos.size()
				if maxi(absi(x), absi(z)) == MITAD:
					filo[clave] = puntos.size()
				puntos.append(Vector3(clave.x, paso, clave.y))
		for z in range(-MITAD, MITAD):
			for x in range(-MITAD, MITAD):
				if x >= -hueco and x < hueco and z >= -hueco and z < hueco:
					continue
				# contorno del cuadro, con el punto medio en los lados que tocan el anillo fino
				var esquinas: Array[Vector2i] = [Vector2i(x, z) * paso, Vector2i(x + 1, z) * paso, Vector2i(x + 1, z + 1) * paso, Vector2i(x, z + 1) * paso]
				var vuelta := PackedInt32Array()
				var primero := 0
				for k in 4:
					vuelta.append(fila[esquinas[k]])
					var medio := (esquinas[k] + esquinas[(k + 1) % 4]) / 2
					if a > 0 and borde.has(medio) and borde.has(esquinas[k]) and borde.has(esquinas[(k + 1) % 4]):
						primero = vuelta.size()
						vuelta.append(borde[medio])
				for k in range(1, vuelta.size() - 1):
					idx.append_array([vuelta[primero], vuelta[(primero + k) % vuelta.size()], vuelta[(primero + k + 1) % vuelta.size()]])
		borde = filo
	return [puntos, idx]


# Las mallas se rehacen solas al abrir la escena: no hace falta guardarlas en el archivo
func _notification(que: int) -> void:
	if que == NOTIFICATION_EDITOR_PRE_SAVE:
		$Superficie.mesh = malla
		$Gotas.mesh = null
	elif que == NOTIFICATION_EDITOR_POST_SAVE:
		_construir()


# 16 golpes x 48 gotas. Cada vértice lleva su esquina (x, y) y el número de gota (z); el shader las coloca.
func _malla_gotas() -> ArrayMesh:
	var v := PackedVector3Array()
	var idx := PackedInt32Array()
	for k in 16 * 48:
		var a := v.size()
		v.append_array([Vector3(-1, -1, k), Vector3(1, -1, k), Vector3(-1, 1, k), Vector3(1, 1, k)])
		idx.append_array([a, a + 1, a + 2, a + 1, a + 3, a + 2])
	var datos := []
	datos.resize(Mesh.ARRAY_MAX)
	datos[Mesh.ARRAY_VERTEX] = v
	datos[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, datos)
	m.custom_aabb = AABB(Vector3(-tamano.x * 0.5, -2, -tamano.y * 0.5), Vector3(tamano.x, 6, tamano.y))
	return m


## Llámala si cambias por código los ajustes de olas del material.
func leer_olas() -> void:
	_olas.clear()
	var alto: float = _valor(&"wave_height")
	_filo = _valor(&"wave_choppiness")
	var largo: float = _valor(&"wave_length")
	var tam := 1.0
	for i in 6:
		var a := deg_to_rad(_valor(&"wave_direction") + _valor(&"wave_spread") * 90.0 * sin(i * 2.4))
		var k := TAU / (largo * tam)
		_olas.append(PackedFloat32Array([sin(a), -cos(a), k, sqrt(9.81 * k) * _valor(&"wave_speed"), alto * 0.27 * tam, i * 1.7]))
		tam *= 0.64


func _valor(nombre: StringName) -> float:
	var v: Variant = _material.get_shader_parameter(nombre)
	return 0.0 if v == null else v


func _mover(p: Vector2) -> Vector3:
	var o := Vector3.ZERO
	for w in _olas:
		var ph := (w[0] * p.x + w[1] * p.y) * w[2] - w[3] * _tiempo + w[5]
		var lado := w[4] * _filo * cos(ph)
		o += Vector3(w[0] * lado, w[4] * sin(ph), w[1] * lado)
	for g in _gotas:
		var edad := _tiempo - g.z
		if g.w <= 0.0 or edad < 0.0 or edad > 6.0:
			continue
		var x := p.distance_to(Vector2(g.x, g.y)) - edad * 1.6
		o.y += g.w * sin(x * 7.0) * exp(-x * x * 2.2) * exp(-edad * 0.9) * smoothstep(0.0, 0.15, edad)
	return o


## Altura del agua (en el mundo) en ese punto, con olas incluidas.
func altura_en(punto: Vector3) -> float:
	var q := Vector2(punto.x, punto.z)
	var d := Vector3.ZERO
	for i in 3:
		d = _mover(q)
		q = Vector2(punto.x - d.x, punto.z - d.z)
	return global_position.y + _mover(q).y


## Velocidad de la corriente. Para tu personaje: velocity += agua.corriente() * delta
func corriente() -> Vector3:
	var a := deg_to_rad(_valor(&"flow_direction"))
	return Vector3(sin(a), 0.0, -cos(a)) * _valor(&"flow_speed")


func esta_dentro(punto: Vector3) -> bool:
	var l := to_local(punto)
	return absf(l.x) < tamano.x * 0.5 and absf(l.z) < tamano.y * 0.5 and l.y > -profundidad and punto.y < altura_en(punto)


## Golpea el agua en ese punto: anillos, gotas y espuma. Con fuerza menor de 0.05 solo hay ondas.
func salpicar(punto: Vector3, fuerza := salpicadura) -> void:
	# ocupa el sitio de la onda que menos se nota
	var peor := 0
	var menos := INF
	for i in 16:
		var edad := _tiempo - _gotas[i].z
		var queda := 0.0 if edad > 6.0 else _gotas[i].w * exp(-edad * 0.9)
		if queda < menos:
			menos = queda
			peor = i
	_gotas[peor] = Vector4(punto.x, punto.z, _tiempo, fuerza)
	if fuerza >= 0.05:
		_ultimo_golpe = _tiempo
	golpe.emit(punto, fuerza)


func _process(_delta: float) -> void:
	if _material == null:
		return
	if Engine.is_editor_hint():
		_tiempo = Time.get_ticks_msec() * 0.001
	if sol == null or not sol.is_inside_tree():
		sol = _buscar_sol(get_tree().edited_scene_root if Engine.is_editor_hint() else get_tree().root)
	$Gotas.visible = _tiempo - _ultimo_golpe < 3.0
	for m: ShaderMaterial in [_material, _bajo, _gotas_material]:
		m.set_shader_parameter(&"tiempo", _tiempo)
		m.set_shader_parameter(&"drops", _gotas)
		if sol:
			var c := sol.light_color.srgb_to_linear() * sol.light_energy
			m.set_shader_parameter(&"sol_dir", sol.global_basis.z)
			m.set_shader_parameter(&"sol_luz", Vector3(c.r, c.g, c.b))
	var cam := get_viewport().get_camera_3d()
	var ver := false
	if cam and not Engine.is_editor_hint():
		var l := to_local(cam.global_position)
		ver = absf(l.x) < tamano.x * 0.5 and absf(l.z) < tamano.y * 0.5 and l.y > -profundidad and l.y < 12.0 and cam.global_position.y < altura_en(cam.global_position) + 0.2
		if ver:
			_bajo.set_shader_parameter(&"nivel", global_position.y)
	$BajoElAgua.visible = ver


func _buscar_sol(n: Node) -> DirectionalLight3D:
	if n == null:
		return null
	if n is DirectionalLight3D:
		return n
	for h in n.get_children():
		var s := _buscar_sol(h)
		if s:
			return s
	return null


func _al_entrar(b: Node3D) -> void:
	if _velocidad(b).y < -1.0:
		b.set_meta(&"cayendo", true)


func _velocidad(b: Node3D) -> Vector3:
	return b.linear_velocity if b is RigidBody3D else (b.velocity if b is CharacterBody3D else Vector3.ZERO)


# Lo que cae salpica; lo que se mueve por la superficie va dejando ondas pequeñas
func _agitar(b: Node3D, agua: Vector3) -> void:
	var v := _velocidad(b)
	var alto := altura_en(b.global_position)
	var medio := _medidas(b).y
	if b.has_meta(&"cayendo"):
		if b.global_position.y - medio < alto:
			b.remove_meta(&"cayendo")
			salpicar(b.global_position, minf(salpicadura * maxf(-v.y, 1.0) * 0.5, 0.8))
		return
	if absf(b.global_position.y - alto) > medio or _tiempo < b.get_meta(&"proxima_onda", 0.0):
		return
	var r := v - agua
	var mueve := Vector2(r.x, r.z).length() + absf(r.y) * 0.6
	if mueve > 0.35:
		salpicar(b.global_position, minf(salpicadura * 0.3 * mueve, 0.045))
		b.set_meta(&"proxima_onda", _tiempo + 0.45)


func _physics_process(delta: float) -> void:
	if Engine.is_editor_hint() or _material == null:
		return
	if _fotograma != Engine.get_physics_frames():
		_fotograma = Engine.get_physics_frames()
		_tiempo += delta
	if not has_overlapping_bodies():
		return
	var cam := get_viewport().get_camera_3d()
	var g: float = ProjectSettings.get_setting("physics/3d/default_gravity")
	var agua := corriente()
	for cuerpo in get_overlapping_bodies():
		var lejos := cam != null and cuerpo.global_position.distance_squared_to(cam.global_position) > distancia_fisica * distancia_fisica
		if not lejos and (cuerpo is RigidBody3D or cuerpo is CharacterBody3D):
			_agitar(cuerpo, agua)
		var b := cuerpo as RigidBody3D
		if b == null or b.freeze:
			continue
		b.sleeping = false
		var m := _medidas(b)
		if lejos:
			# sin olas: un solo empuje hacia la superficie en calma
			var dentro := clampf((global_position.y - (b.global_position.y - m.y)) / (2.0 * m.y), 0.0, 1.0)
			var frena := agua - b.linear_velocity
			b.apply_central_force((Vector3.UP * g * flotacion + frena * (resistencia + 0.6 * frena.length())) * dentro * b.mass)
			b.apply_torque(-b.angular_velocity * b.mass * resistencia * dentro * 0.2)
			continue
		# Cuatro puntos de apoyo: así el objeto se inclina con la ola
		for s: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]:
			var brazo := b.global_basis * Vector3(m.x * s.x * 0.6, 0.0, m.z * s.y * 0.6)
			var p := b.global_position + brazo
			var hundido := clampf((altura_en(p) - (p.y - m.y)) / (2.0 * m.y), 0.0, 1.0)
			if hundido <= 0.0:
				continue
			var vel := b.linear_velocity + b.angular_velocity.cross(brazo)
			var roce := agua - vel
			var f := Vector3.UP * g * flotacion * hundido + roce * (resistencia + 0.6 * roce.length()) * hundido
			b.apply_force(f * b.mass * 0.25, brazo)


func _medidas(b: Node3D) -> Vector3:
	if not b.has_meta(&"medidas"):
		var m := Vector3.ONE * 0.5
		for c in b.get_children():
			if c is CollisionShape3D and c.shape:
				m = (c.shape.get_debug_mesh().get_aabb().size * 0.5).max(Vector3.ONE * 0.02)
				break
		b.set_meta(&"medidas", m)
	return b.get_meta(&"medidas")
