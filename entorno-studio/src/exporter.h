#pragma once
#include "renderer.h"
#include <string>
struct ExportOptions {
	std::string folder;            // UTF-8
	std::string game;              // carpeta de un juego de Godot: escribe directamente en <game>/entorno, sin crear proyecto
	bool godot = true, unity = true, unreal = true;
	bool sky = true, surface = true, water = true, weather = true;   // que partes se escriben
	int panorama = 2048;
	float time = 0;
};
// Juego de Godot al que pertenece una carpeta (sube por las carpetas de encima hasta encontrar project.godot)
struct GodotGame { std::string folder, name; bool godot4 = false, compatibility = false; };   // folder vacio = no hay ninguno
GodotGame findGodotGame(const std::string& path);
// Escribe <folder>/godot, /unity, /unreal. Lanza std::runtime_error si no puede.
// Solo toca los ficheros de las partes elegidas: lo que ya hubiera en la carpeta se conserva.
void exportAll(const ExportOptions& o, Renderer& r, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, const Weather& weather);
