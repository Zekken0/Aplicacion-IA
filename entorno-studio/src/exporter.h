#pragma once
#include "renderer.h"
#include <string>
struct ExportOptions {
	std::string folder;            // UTF-8
	bool godot = true, unity = true, unreal = true;
	int panorama = 2048;
	float snowLine = 30;
	float time = 0;
};
// Escribe <folder>/godot, /unity, /unreal. Lanza std::runtime_error si no puede.
void exportAll(const ExportOptions& o, Renderer& r, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, const WaterSim& sim, const WaterMesh& mesh);
