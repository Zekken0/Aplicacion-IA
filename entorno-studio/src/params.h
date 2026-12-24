#pragma once
// Tabla unica de parametros. De aqui salen los controles de la interfaz, los uniforms
// de la vista previa, el guardado del proyecto y los materiales exportados.
#include <string>
#include <vector>

struct Param {
	enum Type { Float, Int, Bool, Choice, Color };
	Type type;
	std::string key, label, help, group;
	float v[3] = {0, 0, 0}, def[3] = {0, 0, 0};
	float min = 0, max = 1;
	bool shader = true;                // false: solo lo usa la aplicacion / la escena
	std::vector<std::string> choices;  // solo Choice
};

struct Preset {
	std::string name;
	std::vector<std::pair<std::string, std::vector<float>>> values;
	bool stylized = false;          // solo para agruparlos en la interfaz
};

struct ParamSet {
	std::string id;
	std::vector<Param> items;
	std::vector<Preset> presets;

	Param& at(const std::string& key);
	const Param& at(const std::string& key) const;
	float f(const std::string& key) const { return at(key).v[0]; }
	void markStylized(std::initializer_list<const char*> names) { for (auto n : names) for (auto& p : presets) if (p.name == n) p.stylized = true; }
	void reset();
	void apply(const Preset& p);       // vuelve a los valores por defecto y aplica el preset
	bool apply(const std::string& name);
};

ParamSet makeSkyParams();
ParamSet makeSurfaceParams();
ParamSet makeWaterParams();
ParamSet makeWeatherParams();             // clima: viento, niebla, rayos, suelo, sonido...
ParamSet makeLayerParams(int n);          // una capa de particulas del clima
