extends SceneTree
## Convierte lo que exporta GeneradorArboles en recursos ligeros para el mundo:
## una malla .res por nivel de detalle y UNA sola textura por especie (en los GLB va repetida en cada nivel).
##
## Uso: exporta con «Niveles de detalle» y «Un solo material (atlas)» a naturaleza/originales y ejecuta
##   godot --headless --path . --script herramientas/preparar_naturaleza.gd
##   godot --headless --path . --import

const ORIGEN := "res://naturaleza/originales/"
const MALLAS := "res://naturaleza/mallas/"
const TEXTURAS := "res://naturaleza/texturas/"


func _init() -> void:
	for f in DirAccess.get_files_at(ORIGEN):
		if f.get_extension() != "glb":
			continue
		var nombre := f.get_basename()
		var doc := GLTFDocument.new()
		var estado := GLTFState.new()
		if doc.append_from_file(ORIGEN + f, estado) != OK:
			push_error("No se pudo leer " + f)
			continue
		var origen := estado.meshes[0].mesh.get_mesh()
		var malla := ArrayMesh.new()
		malla.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, origen.surface_get_arrays(0), [], {}, Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
		ResourceSaver.save(malla, MALLAS + nombre.to_lower() + ".res", ResourceSaver.FLAG_COMPRESS)
		if not nombre.contains("_LOD"):
			var mat: BaseMaterial3D = origen.surface_get_material(0)
			var img := mat.albedo_texture.get_image()
			if img.is_compressed():
				img.decompress()
			img.clear_mipmaps()
			img.save_png(TEXTURAS + nombre.to_lower() + ".png")
		print(nombre)
	quit()
