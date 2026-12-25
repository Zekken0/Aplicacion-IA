class_name Captura
extends RefCounted
## Una captura exportada por MapaCenital: la imagen y sus datos.

var ruta: String
var datos: Dictionary
var textura: Texture2D


## Lee el JSON (o el PNG que lo acompaña). Devuelve "" o el motivo del fallo.
func cargar(ruta_archivo: String) -> String:
	ruta = ruta_archivo.get_basename() + ".json"
	if not FileAccess.file_exists(ruta):
		return "Falta el archivo de datos %s junto a la imagen." % ruta.get_file()
	var json := JSON.new()
	if json.parse(FileAccess.get_file_as_string(ruta)) != OK or not json.data is Dictionary:
		return "%s no es un JSON válido." % ruta.get_file()
	datos = json.data
	if datos.get("formato") != "mapa_cenital":
		return "%s no es una captura de mapa." % ruta.get_file()
	if datos.get("version") != 1.0:
		return "%s es de una versión que esta aplicación no conoce." % ruta.get_file()
	if not (datos.get("imagen") is Dictionary and datos.get("limites") is Dictionary \
			and datos.get("objetos") is Array):
		return "%s está incompleto." % ruta.get_file()
	var ruta_png := ruta.get_basename() + ".png"
	if not FileAccess.file_exists(ruta_png):
		return "Falta la imagen %s junto a los datos." % ruta_png.get_file()
	var imagen := Image.load_from_file(ruta_png)
	if imagen == null or imagen.is_empty():
		return "No se pudo leer la imagen %s." % ruta_png.get_file()
	textura = ImageTexture.create_from_image(imagen)
	return ""


## Pasa un píxel de la imagen a coordenadas X, Z del juego.
func a_mundo(pixel: Vector2) -> Vector2:
	var a: Array = datos.limites.min
	var b: Array = datos.limites.max
	var relativo := pixel / textura.get_size()
	return Vector2(lerpf(a[0], b[0], relativo.x), lerpf(a[2], b[2], relativo.y))
