@tool
# Creado por Aureus Fauna. Godot lo ejecuta al importar cada modelo.
# Los colores del plumaje y las aletas van en los vertices, en sRGB: asi se ven igual en Forward+, Mobile y Compatibility.
extends EditorScenePostImport

func _post_import(escena: Node) -> Object:
	for m in escena.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var mat = m.mesh.surface_get_material(i)
			if mat is BaseMaterial3D and mat.vertex_color_use_as_albedo:
				mat.vertex_color_is_srgb = true
	return escena
