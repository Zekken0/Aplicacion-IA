@tool
extends EditorScenePostImport
## Se ejecuta al importar cada personaje (Importar > Import Script):
## cambia los materiales transparentes con textura por versiones que se ven bien en Godot.

const TELA := preload("res://materiales/tela.gdshader")
const PELO_NUCLEO := preload("res://materiales/pelo_nucleo.gdshader")
const PELO_PUNTAS := preload("res://materiales/pelo_puntas.gdshader")


func _post_import(escena: Node) -> Object:
	for malla: MeshInstance3D in escena.find_children("*", "MeshInstance3D", true, false):
		var es_pelo := "hair" in malla.name.to_lower() and not "brow" in malla.name.to_lower()
		for i in malla.mesh.get_surface_count():
			var original := malla.mesh.surface_get_material(i) as BaseMaterial3D
			if original == null or original.albedo_texture == null \
					or original.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED:
				continue
			var nuevo := _convertir(original, PELO_NUCLEO if es_pelo else TELA)
			if es_pelo:
				nuevo.next_pass = _convertir(original, PELO_PUNTAS)
			malla.mesh.surface_set_material(i, nuevo)
	return escena


func _convertir(original: BaseMaterial3D, shader: Shader) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.resource_name = original.resource_name
	m.shader = shader
	m.set_shader_parameter("color", original.albedo_color)
	m.set_shader_parameter("tex_color", original.albedo_texture)
	m.set_shader_parameter("color_en_vertices", original.vertex_color_use_as_albedo)
	m.set_shader_parameter("rugosidad", original.roughness)
	m.set_shader_parameter("escala_uv", Vector2(original.uv1_scale.x, original.uv1_scale.y))
	m.set_shader_parameter("desplazamiento_uv", Vector2(original.uv1_offset.x, original.uv1_offset.y))
	if original.normal_enabled and original.normal_texture:
		m.set_shader_parameter("tex_normal", original.normal_texture)
		m.set_shader_parameter("fuerza_normal", original.normal_scale)
	return m
