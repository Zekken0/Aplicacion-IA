#include "project.h"
#include <filesystem>
#include <fstream>
#include <sstream>
#include <stdexcept>

void saveProject(const std::string& path, const std::vector<ParamSet*>& sets, const WaterSim& sim, float snowLine) {
	std::ostringstream o; o.precision(9);
	o << "ENTORNO 1\nterreno " << sim.N << " " << sim.size << " " << snowLine << "\n";
	for (auto& s : sim.springs) o << "manantial " << s.x << " " << s.z << " " << s.rate << " " << s.radius << "\n";
	for (auto* s : sets) for (auto& p : s->items) o << s->id << "." << p.key << " " << p.v[0] << " " << p.v[1] << " " << p.v[2] << "\n";
	o << "DATOS\n";
	// primero a un fichero temporal: si algo falla no se pierde el proyecto anterior
	auto dst = std::filesystem::u8path(path), tmp = dst; tmp += ".tmp";
	std::ofstream f(tmp, std::ios::binary); std::string h = o.str(); f.write(h.data(), (std::streamsize)h.size());
	for (auto* a : {&sim.ground, &sim.depth}) f.write((const char*)a->data(), (std::streamsize)(a->size() * 4));
	f.close();
	if (!f) throw std::runtime_error("No se pudo guardar el proyecto");
	std::filesystem::rename(tmp, dst);
}

void loadProject(const std::string& path, const std::vector<ParamSet*>& sets, WaterSim& sim, float& snowLine) {
	std::ifstream f(std::filesystem::u8path(path), std::ios::binary); std::string line;
	if (!f || !std::getline(f, line) || line != "ENTORNO 1") throw std::runtime_error("No es un proyecto de Entorno Studio");
	std::vector<ParamSet> next; for (auto* s : sets) { next.push_back(*s); next.back().reset(); }
	std::vector<Spring> springs; float size = 0, snow = snowLine; bool data = false;
	while (std::getline(f, line)) {
		if (line == "DATOS") { data = true; break; }
		std::istringstream ss(line); std::string k; ss >> k;
		if (k == "terreno") { int n = 0; ss >> n >> size >> snow; if (n != sim.N || !(size > 0)) throw std::runtime_error("Tamaño de terreno no compatible"); }
		else if (k == "manantial") { Spring s{}; ss >> s.x >> s.z >> s.rate >> s.radius; springs.push_back(s); }
		else for (auto& s : next) if (k.rfind(s.id + ".", 0) == 0)
			for (auto& p : s.items) if (p.key == k.substr(s.id.size() + 1)) ss >> p.v[0] >> p.v[1] >> p.v[2];
	}
	std::vector<float> g(sim.ground.size()), d(g.size());
	for (auto* a : {&g, &d}) f.read((char*)a->data(), (std::streamsize)(a->size() * 4));
	if (!data || !f || size <= 0) throw std::runtime_error("El proyecto está incompleto o dañado");
	for (auto* a : {&g, &d}) for (float v : *a) if (!std::isfinite(v)) throw std::runtime_error("El proyecto está dañado");
	for (size_t i = 0; i < sets.size(); i++) *sets[i] = next[i];
	sim.clearWater(); sim.size = size; sim.springs = springs; snowLine = snow; sim.ground = g; sim.depth = d;
	sim.step(400);   // recupera la corriente
}
