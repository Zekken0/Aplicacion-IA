extends Node
## Pasa de un momento del día al siguiente mezclando cielo, sol, niebla y clima.
## Generado por TerraForja. Desde tu juego:  $CicloDia.ir_a("Tarde")   o   $CicloDia.activo = false

signal momento_cambiado(nombre: String)

@export var activo := true
## Lo que dura cada momento.
@export var segundos := 60.0
## Parte final de cada momento en la que se mezcla con el siguiente (0 a 1).
@export_range(0.05, 1.0) var cambio := 0.3
@export var inicial := 0
@export var momentos: Array[Dictionary] = []

var tiempo := 0.0

var _mundo: WorldEnvironment
var _sol: DirectionalLight3D
var _sombra: MeshInstance3D
var _clima: Node
var _ruta := ""
var _actual := -1
var _ultimo := -1.0


func _ready() -> void:
	var ambiente := get_node_or_null("../Ambiente")
	if ambiente == null or momentos.is_empty():
		set_process(false)
		return
	_mundo = ambiente.get_node("WorldEnvironment")
	_sol = ambiente.get_node("Sol")
	_sombra = ambiente.get_node_or_null("SombraNubes")
	var clima := ambiente.get_node_or_null("Clima")
	if clima:
		ambiente.remove_child(clima)
		clima.queue_free()
	# Copias: los archivos del proyecto no cambian.
	var entorno := _mundo.environment.duplicate() as Environment
	entorno.sky = entorno.sky.duplicate()
	entorno.sky.sky_material = entorno.sky.sky_material.duplicate()
	_mundo.environment = entorno
	if _sombra and _sombra.material_override:
		_sombra.material_override = _sombra.material_override.duplicate()
	tiempo = inicial * segundos
	_avanzar(true)


func _process(delta: float) -> void:
	if activo:
		tiempo += delta
	_avanzar(false)


## Salta a un momento por su nombre.
func ir_a(nombre: String) -> void:
	for i in momentos.size():
		if momentos[i].nombre == nombre:
			tiempo = i * segundos
			_avanzar(true)


func _avanzar(forzar: bool) -> void:
	var t := fposmod(tiempo / segundos, float(momentos.size()))
	var i := int(t)
	var k := smoothstep(1.0 - cambio, 1.0, t - i)
	var sig := (i + 1) % momentos.size()
	if i != _actual:
		_actual = i
		forzar = true
		momento_cambiado.emit(momentos[i].nombre)
	_poner_clima(momentos[sig].clima if k > 0.0 else momentos[i].clima)
	if forzar or absf(k - _ultimo) > 0.002:
		_ultimo = k
		_mezclar(momentos[i], momentos[sig], k)


static func _completo(m: Dictionary, base: String, encima: String) -> Dictionary:
	var d: Dictionary = m[base].duplicate()
	d.merge(m[encima], true)
	return d


func _mezclar(a: Dictionary, b: Dictionary, k: float) -> void:
	# El clima puede haber puesto su propia copia del entorno: se usa la que haya.
	var entorno := _mundo.environment
	var cielo := entorno.sky.sky_material as ShaderMaterial
	var ca := _completo(a, "cielo", "cielo_clima")
	var cb := _completo(b, "cielo", "cielo_clima")
	for p: String in ca:
		var v: Variant = _entre(ca[p], cb.get(p, ca[p]), k)
		cielo.set_shader_parameter(p, v)
		if _sombra and _sombra.material_override:
			_sombra.material_override.set_shader_parameter(p, v)
	var ea := _completo(a, "entorno", "entorno_clima")
	var eb := _completo(b, "entorno", "entorno_clima")
	for p: String in ea:
		entorno.set(p, _entre(ea[p], eb.get(p, ea[p]), k))
	_sol.light_color = a.sol_color.lerp(b.sol_color, k)
	_sol.light_energy = lerpf(a.sol_energia, b.sol_energia, k)
	_sol.basis = a.sol_base.orthonormalized().slerp(b.sol_base.orthonormalized(), k)


static func _entre(a: Variant, b: Variant, k: float) -> Variant:
	if a is Color:
		return a.lerp(b, k)
	if a is bool or a is int:
		return a if k < 0.5 else b
	return lerpf(a, b, k)


func _poner_clima(ruta: String) -> void:
	if ruta == _ruta:
		return
	_ruta = ruta
	var espera := maxf(1.0, segundos * cambio * 0.5)
	if _clima:
		var viejo := _clima
		viejo.desaparecer(espera)
		get_tree().create_timer(espera + 0.5).timeout.connect(viejo.queue_free)
		_clima = null
	if ruta.is_empty():
		return
	_clima = (load(ruta if ruta.contains("://") else (get_script() as Script).resource_path.get_base_dir().path_join(ruta)) as PackedScene).instantiate()
	# El cielo, el sol y la niebla ya los mezcla este nodo.
	_clima.cielo_clima = {}
	_clima.entorno_clima = {}
	_clima.cambia_astro = false
	add_child(_clima)
	_clima.aparecer(espera)
