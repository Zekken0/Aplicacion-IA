@tool
extends Node3D
## Dibuja muchas copias de un modelo con MultiMesh, por parcelas: cada una usa la versión que le toca según
## lo lejos que esté, y las que no se ven no gastan. Los árboles chocan con el tronco, no con las hojas.
@export var escena: PackedScene
@export var colision := false
@export var distancia := 0.0 ## 0 = siempre visible
## Tronco del modelo si su escena no trae colisión: x, z, radio, desde y hasta qué altura, por cada tramo.
@export var troncos := PackedFloat32Array()
@export var transformaciones := PackedFloat32Array()

const PARCELA := 40.0

func _ready() -> void:
	for c in get_children(true):
		if c.has_meta("tf"):
			c.free()
	if escena == null:
		return
	var parcelas := {}
	for i in range(0, transformaciones.size(), 12):
		var f := transformaciones.slice(i, i + 12)
		var t := Transform3D(Vector3(f[0], f[3], f[6]), Vector3(f[1], f[4], f[7]), Vector3(f[2], f[5], f[8]), Vector3(f[9], f[10], f[11]))
		var k := Vector2i(floori(f[9] / PARCELA), floori(f[11] / PARCELA))
		if not parcelas.has(k):
			parcelas[k] = []
		parcelas[k].append(t)
	var raiz := escena.instantiate()
	var mallas: Array[Dictionary] = []
	var formas: Array[Dictionary] = []
	_recorrer(raiz, Transform3D.IDENTITY, mallas, formas)
	raiz.free()
	if colision and formas.is_empty():
		formas = _formas_de_respaldo(mallas)
	for lista: Array in parcelas.values():
		_dibujar(lista, mallas)
		if colision and not Engine.is_editor_hint():
			_solidificar(lista, formas)


func _recorrer(n: Node, padre: Transform3D, mallas: Array[Dictionary], formas: Array[Dictionary]) -> void:
	var local := padre
	if n is Node3D:
		if not n.visible:
			return
		local = padre * (n as Node3D).transform
	if n is MeshInstance3D and n.mesh:
		var malla: Mesh = n.mesh
		var propios := false
		for i in malla.get_surface_count():
			propios = propios or n.material_override != null or n.get_surface_override_material(i) != null
		if propios:
			malla = malla.duplicate()
			for i in malla.get_surface_count():
				var m: Material = n.material_override if n.material_override else n.get_surface_override_material(i)
				if m:
					malla.surface_set_material(i, m)
		mallas.append({"malla": malla, "local": local, "desde": n.visibility_range_begin, "hasta": n.visibility_range_end, "sombra": n.cast_shadow})
	elif n is CollisionShape3D and n.shape and not n.disabled:
		formas.append({"forma": n.shape, "local": local})
	for h in n.get_children():
		_recorrer(h, local, mallas, formas)


func _dibujar(lista: Array, mallas: Array[Dictionary]) -> void:
	for d in mallas:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = d.malla
		mm.instance_count = lista.size()
		for i in lista.size():
			mm.set_instance_transform(i, lista[i] * d.local)
		var m := MultiMeshInstance3D.new()
		m.multimesh = mm
		m.cast_shadow = d.sombra
		# La distancia se mide al centro de la parcela: se amplía lo que ocupa. El cambio fino, árbol a árbol, lo hace su material.
		var radio := mm.get_aabb().size.length() * 0.5
		m.visibility_range_begin = maxf(0.0, d.desde - radio) if d.desde > 0.0 else 0.0
		var hasta: float = d.hasta
		if distancia > 0.0:
			hasta = minf(hasta, distancia) if hasta > 0.0 else distancia
		m.visibility_range_end = hasta + radio if hasta > 0.0 else 0.0
		_agregar(m)


func _solidificar(lista: Array, formas: Array[Dictionary]) -> void:
	var cuerpo := StaticBody3D.new()
	for t: Transform3D in lista:
		for f in formas:
			var c := CollisionShape3D.new()
			var total: Transform3D = t * f.local
			var escala := total.basis.get_scale()
			var mayor := maxf(escala.x, maxf(escala.y, escala.z))
			# Las cápsulas se agrandan ellas mismas: la física no lleva bien las formas escaladas.
			if f.forma is CapsuleShape3D or f.forma is CylinderShape3D:
				c.shape = f.forma.duplicate()
				c.shape.radius *= mayor
				c.shape.height *= mayor
				c.transform = total.orthonormalized()
			else:
				c.shape = f.forma
				c.transform = total
			cuerpo.add_child(c)
	_agregar(cuerpo)


func _formas_de_respaldo(mallas: Array[Dictionary]) -> Array[Dictionary]:
	var formas: Array[Dictionary] = []
	for i in range(0, troncos.size(), 5):
		var c := CylinderShape3D.new()
		c.radius = troncos[i + 2]
		c.height = troncos[i + 4] - troncos[i + 3]
		formas.append({"forma": c, "local": Transform3D(Basis.IDENTITY, Vector3(troncos[i], (troncos[i + 3] + troncos[i + 4]) * 0.5, troncos[i + 1]))})
	if not formas.is_empty():
		return formas
	for d in mallas:
		if d.desde <= 0.0 and d.sombra != GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY:
			formas.append({"forma": d.malla.create_trimesh_shape(), "local": d.local})
	return formas


func _agregar(n: Node) -> void:
	n.set_meta("tf", true)
	add_child(n, false, Node.INTERNAL_MODE_BACK)
