#include "project.h"
#include <cmath>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <stdexcept>

void saveProject(const std::string& path, const std::vector<ParamSet*>& sets) {
	// primero a un fichero temporal: si algo falla no se pierde el proyecto anterior
	auto dst = std::filesystem::u8path(path), tmp = dst; tmp += ".tmp";
	std::ofstream f(tmp); f.precision(9);
	f << "ENTORNO 1\n";
	for (auto* s : sets) for (auto& p : s->items) f << s->id << "." << p.key << " " << p.v[0] << " " << p.v[1] << " " << p.v[2] << "\n";
	f.close();
	if (!f) throw std::runtime_error("No se pudo guardar el proyecto");
	std::filesystem::rename(tmp, dst);
}

void loadProject(const std::string& path, const std::vector<ParamSet*>& sets) {
	std::ifstream f(std::filesystem::u8path(path)); std::string line;
	if (!f || !std::getline(f, line) || line.rfind("ENTORNO 1", 0) != 0) throw std::runtime_error("No es un proyecto de Entorno Studio");
	std::vector<ParamSet> next; for (auto* s : sets) { next.push_back(*s); next.back().reset(); }   // reset() tambien olvida el estilo elegido
	while (std::getline(f, line)) {
		std::istringstream ss(line); std::string k; float v[3]; if (!(ss >> k >> v[0] >> v[1] >> v[2])) continue;
		for (auto& s : next) for (auto& p : s.items) if (k == s.id + "." + p.key)
			for (int i = 0; i < (p.type == Param::Color ? 3 : 1); i++) if (std::isfinite(v[i])) p.v[i] = std::min(std::max(v[i], p.min), p.max);
	}
	for (size_t i = 0; i < sets.size(); i++) *sets[i] = next[i];
}
