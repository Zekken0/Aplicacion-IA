extends Node3D
## Ambientes, paseo de cámara y ayuda en pantalla.

## nombre, tecla y color de la luz ambiente que Entorno Studio calculó para el agua
const AMBIENTES := [
	["atardecer", "Atardecer", Vector3(0.323212, 0.266807, 0.257202), true],
	["dia", "Día despejado", Vector3(0.455399, 0.673424, 1.00176), false],
	["petalos", "Lluvia de pétalos", Vector3(0.457176, 0.461917, 0.701132), false],
	["aurora", "Aurora boreal", Vector3(0.032426, 0.217787, 0.130657), true],
]
## Paseo de cámara: posición y punto al que mira.
const PASEO := [
	[Vector3(-46, 64, 236), Vector3(8, 14, -80)],
	[Vector3(-12, 30, 160), Vector3(16, 8, -40)],
	[Vector3(-4, 8, 78), Vector3(26, 6, 40)],
	[Vector3(8, 4, 42), Vector3(15, 3, 10)],
	[Vector3(17, 4.5, 6), Vector3(-6, 3.5, -14)],
	[Vector3(-7, 4.6, -11), Vector3(-20, 3.5, -32)],
	[Vector3(-26, 9, -20), Vector3(-10, 8, -70)],
	[Vector3(-34, 20, -88), Vector3(10, 26, -200)],
	[Vector3(20, 30, -92), Vector3(76, 24, -140)],
	[Vector3(112, 34, -28), Vector3(80, 22, -90)],
	[Vector3(152, 22, -4), Vector3(150, 6, 60)],
	[Vector3(122, 14, 62), Vector3(60, 6, 96)],
	[Vector3(48, 22, 150), Vector3(-60, 16, 60)],
	[Vector3(-84, 34, 112), Vector3(-260, 40, 20)],
	[Vector3(-96, 44, 176), Vector3(-120, 40, -120)],
]

@export var mundo: Node3D
var ambiente := -1
var paseando := true

var _cielo: Node3D
var _clima: Node3D
var _t := 0.0
var _cambiando := false

@onready var jugador: Jugador = $Jugador
@onready var camara: Camera3D = $CamaraPaseo
@onready var velo: ColorRect = $Pantalla/Velo
@onready var titulo: Control = $Pantalla/Titulo
@onready var ayuda: Label = $Pantalla/Ayuda
@onready var aviso: Label = $Pantalla/Aviso


func _ready() -> void:
	jugador.agua = mundo.get_node("Agua")
	velo.color.a = 1.0
	_montar(0)
	camara.make_current()
	create_tween().tween_property(velo, "color:a", 0.0, 1.5)


func _process(delta: float) -> void:
	if paseando:
		_t = fposmod(_t + delta / 9.0, PASEO.size())
		mirar_paseo(_t)


func mirar_paseo(t: float) -> void:
	var n := PASEO.size()
	var i := int(t)
	var q: Array[Vector3] = []
	for c in 2:
		var p: Array[Vector3] = []
		for k in 4:
			p.append(PASEO[(i + k - 1 + n) % n][c])
		q.append(p[1].cubic_interpolate(p[2], p[0], p[3], t - i))
	camara.look_at_from_position(q[0], q[1])


func _unhandled_input(e: InputEvent) -> void:
	if titulo.visible:
		if (e is InputEventKey or e is InputEventMouseButton) and e.pressed:
			titulo.hide()
			ayuda.show()
			_explorar(true)
			get_viewport().set_input_as_handled()
		return
	if not (e is InputEventKey and e.pressed and not e.echo):
		return
	match e.physical_keycode:
		KEY_1, KEY_2, KEY_3, KEY_4:
			cambiar_ambiente(e.physical_keycode - KEY_1)
		KEY_C:
			_explorar(paseando)
		KEY_H:
			ayuda.visible = not ayuda.visible
		KEY_G:
			var v: Node3D = mundo.get_node("Vegetacion")
			v.visible = not v.visible
			_avisar("Hierba y flores: " + ("sí" if v.visible else "no"))
		KEY_F:
			_avisar("Volando" if jugador.volando else "Caminando")
		KEY_ESCAPE:
			if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
				Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			else:
				get_tree().quit()


func _explorar(si: bool) -> void:
	paseando = not si
	jugador.activo = si
	(jugador.ojos if si else camara).make_current()


func cambiar_ambiente(i: int) -> void:
	if i == ambiente or _cambiando:
		return
	_cambiando = true
	var t := create_tween()
	t.tween_property(velo, "color:a", 1.0, 0.35)
	await t.finished
	_cielo.queue_free()
	if _clima:
		_clima.queue_free()
	await get_tree().process_frame
	_montar(i)
	_avisar(AMBIENTES[i][1])
	for k in 4:
		await get_tree().process_frame
	create_tween().tween_property(velo, "color:a", 0.0, 0.8)
	_cambiando = false


# Pone el cielo y el clima exportados por Entorno Studio y ajusta el agua y las luces a ellos.
func _montar(i: int) -> void:
	ambiente = i
	var a: Array = AMBIENTES[i]
	_cielo = load("res://ambientes/%s_cielo.tscn" % a[0]).instantiate()
	add_child(_cielo)
	_clima = null
	var ruta := "res://ambientes/%s_clima.tscn" % a[0]
	if ResourceLoader.exists(ruta):
		_clima = load(ruta).instantiate()
		add_child(_clima)
	var agua: Agua = mundo.get_node("Agua")
	agua.sol = _cielo.get_node("Sol")
	for n: String in ["Superficie", "Gotas", "BajoElAgua"]:
		agua.get_node(n).material_override.set_shader_parameter("ambiente", a[2])
	for l: OmniLight3D in get_tree().get_nodes_in_group("luces_noche"):
		l.visible = a[3]


func _avisar(t: String) -> void:
	aviso.text = t
	aviso.modulate.a = 1.0
	create_tween().tween_property(aviso, "modulate:a", 0.0, 1.2).set_delay(1.4)
