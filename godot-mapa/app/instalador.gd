class_name Instalador
extends RefCounted
## Escribe la escena capturadora dentro de un proyecto de Godot.

const CARPETA := "mapa_cenital"
const SCRIPT := "res://mapa_cenital/mapa_cenital.gd"
const ESCENA := """[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://mapa_cenital/mapa_cenital.gd" id="1"]

[node name="CapturadorMapa" type="Control"]
visible = %s
layout_mode = 3
anchors_preset = 1
anchor_left = 1.0
anchor_right = 1.0
offset_left = -340.0
offset_top = 20.0
offset_right = -20.0
offset_bottom = 230.0
script = ExtResource("1")
margen = %s
resolucion_captura = %d
capturar_al_cargar = true
carpeta_capturas = "res://mapa_cenital/capturas"
"""


static func es_proyecto(proyecto: String) -> bool:
	return not proyecto.is_empty() and FileAccess.file_exists(proyecto.path_join("project.godot"))


static func esta_instalado(proyecto: String) -> bool:
	return FileAccess.file_exists(proyecto.path_join(CARPETA).path_join("capturador_mapa.tscn")) \
			or FileAccess.file_exists(proyecto.path_join(CARPETA).path_join("mapa_cenital.gd"))


static func carpeta_capturas(proyecto: String) -> String:
	return proyecto.path_join(CARPETA).path_join("capturas")


## Devuelve "" o el motivo del fallo.
static func instalar(proyecto: String, resolucion: int, margen: float, minimapa: bool) -> String:
	var carpeta := proyecto.path_join(CARPETA)
	var error := DirAccess.make_dir_recursive_absolute(carpeta)
	if error != OK:
		return "No se pudo crear %s (%s)." % [carpeta, error_string(error)]
	var archivos := {
		"mapa_cenital.gd": FileAccess.get_file_as_string(SCRIPT),
		"capturador_mapa.tscn": ESCENA % [str(minimapa), "%.2f" % margen, resolucion],
	}
	for nombre: String in archivos:
		if archivos[nombre].is_empty():
			return "La aplicación está incompleta: falta %s." % nombre
		var archivo := FileAccess.open(carpeta.path_join(nombre), FileAccess.WRITE)
		if archivo == null:
			return "No se pudo escribir %s (%s)." % [nombre, error_string(FileAccess.get_open_error())]
		archivo.store_string(archivos[nombre])
	return ""
