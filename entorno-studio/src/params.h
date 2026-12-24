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
	bool stylized = false;          // de aqui abajo, lo pone organize() segun catalog.cpp
	std::string category, what, when;   // grupo de la galeria, que es y por que funciona, y cuando usarlo
	int shape = 0;                  // objeto que mejor lo ensena en la galeria (Shape)
};

struct ParamSet {
	std::string id;
	std::vector<Param> items;
	std::vector<Preset> presets;
	std::string current;            // ultimo estilo elegido

	Param& at(const std::string& key);
	const Param& at(const std::string& key) const;
	float f(const std::string& key) const { return at(key).v[0]; }
	void reset();
	void apply(const Preset& p);       // vuelve a los valores por defecto y aplica el preset
	bool apply(const std::string& name);
};

void organize(ParamSet& s);              // ordena los estilos y les pone categoria y descripcion (catalog.cpp)
const char* weatherHelp(const std::string& category);   // cuando usar cada familia de climas
ParamSet makeSkyParams();
ParamSet makeSurfaceParams();
ParamSet makeWaterParams();
ParamSet makeWeatherParams();             // clima: viento, niebla, rayos, suelo, sonido...
ParamSet makeLayerParams(int n);          // una capa de particulas del clima
