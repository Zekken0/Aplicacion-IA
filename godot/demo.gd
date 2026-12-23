@tool
extends Node3D
## Escenario sencillo para probar el clima: suelo, árboles y una cámara que gira despacio.
## En tu juego no lo necesitas; usa solo la escena del clima.

@export var girar_camara := true


func _ready() -> void:
	var escenario := Node3D.new()
	add_child(escenario)
	var suelo := PlaneMesh.new()
	suelo.size = Vector2(400, 400)
	_pieza(escenario, suelo, Vector3.ZERO, Color(0.33, 0.36, 0.28))
	# Cobertizo, para ver que bajo techo no llueve
	var madera := Color(0.36, 0.26, 0.17)
	_pieza(escenario, _caja(Vector3(5.0, 0.2, 4.0)), Vector3(-2.6, 3.0, 0.5), madera)
	for x in [-4.9, -0.3]:
		for z in [-1.3, 2.3]:
			_pieza(escenario, _caja(Vector3(0.18, 2.9, 0.18)), Vector3(x, 1.45, z), madera)
	_pieza(escenario, _caja(Vector3(1.4, 0.7, 1.0)), Vector3(2.2, 0.35, 1.0), Color(0.42, 0.40, 0.37))
	for i in 60:
		var a := i * 2.39996
		var d := 9.0 + i * 1.3
		var e := 0.8 + fposmod(i * 0.37, 0.6)
		var pie := Vector3(cos(a) * d, 0, sin(a) * d)
		_pieza(escenario, _cono(0.18 * e, 0.18 * e, 1.2 * e), pie + Vector3.UP * 0.6 * e, Color(0.30, 0.21, 0.14))
		_pieza(escenario, _cono(0.0, 1.5 * e, 2.6 * e), pie + Vector3.UP * 2.3 * e, Color(0.16, 0.29, 0.18))
		_pieza(escenario, _cono(0.0, 1.1 * e, 2.2 * e), pie + Vector3.UP * 3.6 * e, Color(0.18, 0.33, 0.20))


func _process(delta: float) -> void:
	if girar_camara and not Engine.is_editor_hint():
		$Pivote.rotate_y(delta * 0.05)


func _caja(medidas: Vector3) -> BoxMesh:
	var m := BoxMesh.new()
	m.size = medidas
	return m


func _cono(arriba: float, abajo: float, alto: float) -> CylinderMesh:
	var m := CylinderMesh.new()
	m.top_radius = arriba
	m.bottom_radius = abajo
	m.height = alto
	m.radial_segments = 12
	return m


func _pieza(padre: Node, malla: PrimitiveMesh, donde: Vector3, color: Color) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 1.0
	m.metallic_specular = 0.0
	malla.material = m
	var n := MeshInstance3D.new()
	n.mesh = malla
	n.position = donde
	padre.add_child(n)
