extends SceneTree
# Pasa las montañas de .scn (binario) a .tscn (texto): Godot 4.5 resuelve mal las rutas relativas en los
# binarios, y los mapas exportados las necesitan para poder moverse de carpeta.
# Copia las carpetas en un proyecto vacío de Godot 4, ábrelo una vez y ejecuta:
#   godot --headless --path PROYECTO -s escenas_texto.gd
func _init() -> void:
	for f in DirAccess.get_files_at("res://montanas"):
		if f.ends_with(".scn"):
			ResourceSaver.save(load("res://montanas/" + f), "res://montanas/" + f.get_basename() + ".tscn")
	quit()
