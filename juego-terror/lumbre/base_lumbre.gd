extends RefCounted
## Catálogo generado por Lumbre: objetos, y fichas de historia, misiones, etc.
##   const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
##   var espada = BaseLumbre.objeto("espada_del_alba")

const DATOS: JSON = preload("res://lumbre/objetos.json")
const FICHAS: JSON = preload("res://lumbre/fichas.json")
static var _objetos: Dictionary = {}
static var _fichas: Dictionary = {}

static func objeto(id: String) -> Dictionary:
	if _objetos.is_empty():
		for o in DATOS.data.objetos:
			_objetos[o.id] = o
	return _objetos.get(id, {})

static func todos() -> Array:
	return DATOS.data.objetos

static func ficha(id: String) -> Dictionary:
	if _fichas.is_empty():
		for f in FICHAS.data.fichas:
			_fichas[f.id] = f
	return _fichas.get(id, {})

static func todas_las_fichas() -> Array:
	return FICHAS.data.fichas

## Crea una instancia 3D del modelo, o null si el objeto no tiene.
static func modelo(id: String) -> Node3D:
	var o := objeto(id)
	if o.is_empty() or o.modelo == "":
		return null
	return load("res://lumbre/" + o.modelo).instantiate()
