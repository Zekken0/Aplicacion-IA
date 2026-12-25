@tool
# Creado por Aureus Fauna. Godot lo ejecuta al importar cada modelo.
# Los colores del plumaje y las aletas van en los vertices, en sRGB: asi se ven igual en Forward+, Mobile y Compatibility.
# En los modelos anime (los que traen contorno, y sus versiones lejanas) pone la sombra en dos tonos.
extends EditorScenePostImport

func _post_import(escena: Node) -> Object:
	for m in escena.find_children("*", "MeshInstance3D", true, false):
		var materiales := []
		for i in m.mesh.get_surface_count():
			materiales.append(m.mesh.surface_get_material(i))
		var anime := materiales.any(func(t): return t != null and (t.resource_name.begins_with("linea") or t.resource_name == "lejos_anime"))
		for mat in materiales:
			if not mat is BaseMaterial3D:
				continue
			if mat.vertex_color_use_as_albedo:
				mat.vertex_color_is_srgb = true
			if anime and mat.shading_mode != BaseMaterial3D.SHADING_MODE_UNSHADED:
				mat.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
				mat.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
				mat.metallic = 0.0
				mat.roughness = 0.02
	return escena
