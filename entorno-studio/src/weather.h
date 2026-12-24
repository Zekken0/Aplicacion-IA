#pragma once
// Clima (de ClimaForge): 67 ajustes listos, capas de particulas, viento, rayos y como cambia el cielo.
#include "math3d.h"
#include "params.h"
#include <random>

struct WeatherPreset {
	using Values = std::vector<std::pair<std::string, std::vector<float>>>;
	std::string name, category; Values main; std::vector<std::pair<std::string, Values>> layers;
};
struct Weather {
	static constexpr int kLayers = 5;
	ParamSet main = makeWeatherParams(); std::vector<ParamSet> layers;
	std::vector<WeatherPreset> presets; std::string current;   // nombre del ultimo clima elegido

	Weather();
	void apply(const WeatherPreset& p);       // conserva "Cuanto cambia tu cielo"
	bool apply(const std::string& name);
	bool on() const { return main.f("activo") > 0.5f; }
	float strength() const { return on() ? main.f("intensidad") : 0.f; }
	ParamSet sky(const ParamSet& base, float strength) const;   // tu cielo, llevado hacia el del clima
	ParamSet sky(const ParamSet& base) const { return on() ? sky(base, strength()) : base; }

	// Estado de la animacion
	struct Motion { Vec3 offset, velocity; float sway = 0, spin = 0, blink = 0, splash = 0; } motion[kLayers];
	Vec3 wind; float gust = 0, skyPhase = 0, flash = 0, boltAzimuth = 2.9f, boltSeed = 4, boltTime = 1e9f, nextBolt = 2;
	void update(float dt);
	void strike(float azimuth);               // radianes, 0 = +Z
private:
	std::mt19937 rng_{7};
};
