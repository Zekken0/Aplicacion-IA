#pragma once
#include "renderer.h"
#include <string>
struct ExportOptions {
	std::string folder;            // UTF-8
	bool godot = true, unity = true, unreal = true;
	bool sky = true, surface = true, water = true, weather = true;   // que partes se escriben
	int panorama = 2048;
	float time = 0;
};
// Escribe <folder>/godot, /unity, /unreal. Lanza std::runtime_error si no puede.
// Solo toca los ficheros de las partes elegidas: lo que ya hubiera en la carpeta se conserva.
void exportAll(const ExportOptions& o, Renderer& r, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, const Weather& weather);
