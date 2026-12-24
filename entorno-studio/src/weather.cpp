#include "weather.h"
#include "embedded.h"
#include <sstream>

Weather::Weather() {
	for (int i = 0; i < kLayers; i++) layers.push_back(makeLayerParams(i + 1));
	std::istringstream in(embeddedText("assets/climas.txt")); std::string line; WeatherPreset::Values* to = nullptr;
	while (std::getline(in, line)) {
		if (line.empty() || line[0] == '#') continue;
		if (line[0] == '@') { size_t c = line.find('|'); presets.push_back({line.substr(1, c - 1), line.substr(c + 1), {}, {}}); to = &presets.back().main; }
		else if (line[0] == '+') { presets.back().layers.push_back({line.substr(1), {}}); to = &presets.back().layers.back().second; }
		else { std::istringstream s(line); std::string k; s >> k; std::vector<float> v; for (float x; s >> x;) v.push_back(x); to->push_back({k, v}); }
	}
}
static void put(ParamSet& s, const WeatherPreset::Values& v) { for (auto& [k, x] : v) { Param& p = s.at(k); for (size_t i = 0; i < x.size() && i < 3; i++) p.v[i] = x[i]; } }
void Weather::apply(const WeatherPreset& p) {
	float mix = main.f("cielo_mezcla"); main.reset(); put(main, p.main); main.at("activo").v[0] = 1; main.at("cielo_mezcla").v[0] = mix;
	for (int i = 0; i < kLayers; i++) { layers[i].reset(); if (i < (int)p.layers.size()) put(layers[i], p.layers[i].second); }
	current = p.name; boltTime = 1e9f; nextBolt = 1.5f; flash = 0;
}
bool Weather::apply(const std::string& name) { for (auto& p : presets) if (p.name == name) { apply(p); return true; } return false; }

ParamSet Weather::sky(const ParamSet& base, float strength) const {
	ParamSet s = base; const float k = strength * main.f("cielo_mezcla"); auto m = [&](const char* n) { return main.f(n); };
	auto to = [&](const char* key, float v, float w = 1) { float& x = s.at(key).v[0]; x = lerpf(x, v, k * w); };
	auto col = [&](const char* key, const char* from, float gain = 1) { for (int i = 0; i < 3; i++) { float& x = s.at(key).v[i]; x = lerpf(x, std::min(main.at(from).v[i] * gain, 1.f), k); } };
	const bool night = m("luna") > 0.5f || (m("estrellas") > 0.2f && m("sol_energia") < 0.5f); const float cover = m("nubes_cobertura") * m("nubes_opacidad"), closed = smoothstepf(0.55f, 0.85f, cover);
	to("sky_stylize", 1); col("zenith_color", "cielo_arriba"); col("horizon_color", "cielo_horizonte"); col("sunset_color", "cielo_horizonte");
	to("sky_saturation", 1); for (int i = 0; i < 3; i++) { float& t = s.at("sky_tint").v[i]; t = lerpf(t, 1, k); } to("side_amount", 0); to("sun_halo", m("sol_halo") * 1.2f);
	// el sol solo se mueve cuando el clima depende de el
	if (night) { to("sun_elevation", -18); to("moon_elevation", std::max(m("sol_elevacion"), 8.f)); to("moon_azimuth", m("sol_azimut")); to("moon_size", std::max(m("sol_tamano") * 1.3f, 0.3f)); col("moon_color", "sol_color"); col("night_color", "cielo_arriba", 2.6f); to("star_brightness", m("estrellas") * 2); to("exposure", 2.4f); to("milky_way", m("estrellas") * 1.5f); to("sky_beams", 0); }
	else {
		col("sun_color", "sol_color");
		if (m("arcoiris") > 0 || m("sol_elevacion") < 15) { to("sun_elevation", m("sol_elevacion")); float a = s.f("sun_azimuth"), d = std::fmod(m("sol_azimut") - a + 540, 360.f) - 180; s.at("sun_azimuth").v[0] = std::fmod(a + d * k + 540, 360.f) - 180; }
		else if (s.f("sun_elevation") < 15) to("sun_elevation", 28);   // un clima de dia sobre un cielo de noche o de ocaso
	}
	to("light_energy", night ? std::max(m("sol_energia") * 6, 1.6f) : m("sol_energia") * 2.4f);
	to("cloud_cover", cover < 0.03f ? 0 : 0.3f + 0.46f * cover + 0.16f * closed); to("cloud_softness", 0.08f + 0.3f * m("nubes_suavidad")); to("cloud_scale", clampf(2.9f / std::max(m("nubes_escala"), 0.3f), 1, 5));
	to("cloud_clearing", 0, closed); to("cloud_thickness", 2.6f, closed); to("tower_amount", 0, closed); to("sky_beams", 0, closed); to("cloud_rim", 0, closed); to("cloud_glow", 0, closed); to("cloud_ink", 0, closed); to("sun_eclipse", 0, closed); to("vortex_amount", 0, closed); to("puffs_amount", 0, closed);
	col("cloud_color", "nubes_color_luz", 1.12f + 0.4f * closed); col("cloud_shadow_color", "nubes_color_sombra", 1 + 0.75f * closed); to("cloud_mid", 0); to("cirrus_amount", m("cirros"));
	to("haze_amount", 0.15f + 0.5f * closed); col("haze_color", "niebla_color", 1 + 0.3f * closed);
	to("fog_density", m("niebla_activa") > 0.5f ? m("niebla_densidad") : 0);
	to("cloud_speed", std::max(1.f, m("viento_fuerza") * 0.45f)); to("cloud_direction", m("viento_direccion"));
	return s;
}

void Weather::strike(float a) { boltTime = 0; boltAzimuth = a; boltSeed = std::floor(std::uniform_real_distribution<float>(0, 200)(rng_)); }
void Weather::update(float dt) {
	auto m = [&](const char* n) { return main.f(n); }; const float tau = 2 * kPi; auto wrap = [](float x, float n) { x = std::fmod(x, n); return x < 0 ? x + n : x; };
	gust = wrap(gust + m("rafagas_frecuencia") * dt, tau * 10); skyPhase = wrap(skyPhase + dt * 0.1f, 256);
	float g = 0.6f * std::sin(gust) + 0.4f * std::sin(gust * 2.7f + 1.3f), a = m("viento_direccion") * kPi / 180;
	wind = Vec3{std::sin(a), 0, -std::cos(a)} * (m("viento_fuerza") * std::max(0.f, 1 + m("rafagas") * g));
	for (int i = 0; i < kLayers; i++) {
		auto& l = layers[i]; auto& q = motion[i]; q.velocity = wind * l.f("influencia_viento") + Vec3{0, -l.f("velocidad"), 0};
		q.offset = q.offset + q.velocity * dt; float w = l.f("area") * 32, h = l.f("altura") * 32; q.offset = {wrap(q.offset.x, w), wrap(q.offset.y, h), wrap(q.offset.z, w)};
		q.sway = wrap(q.sway + l.f("vaiven_frecuencia") * dt, tau); q.spin = wrap(q.spin + l.f("giro") * dt, tau); q.blink = wrap(q.blink + l.f("parpadeo_frecuencia") * dt, tau); q.splash = wrap(q.splash + dt / l.f("salpicadura_duracion"), 1024);
	}
	boltTime += dt;
	if (on() && m("rayos_activos") > 0.5f && strength() > 0) {
		nextBolt -= dt * strength();
		if (nextBolt <= 0) { strike(std::uniform_real_distribution<float>(0, tau)(rng_)); nextBolt = 60 / m("rayos_por_minuto") * std::uniform_real_distribution<float>(0.4f, 1.6f)(rng_); }
	}
	float t = boltTime / m("rayos_duracion"); flash = 0;
	if (t < 2) { flash = std::exp(-t * 5); if (t > 0.45f) flash = std::max(flash, 0.7f * std::exp(-(t - 0.45f) * 5)); flash *= m("rayos_energia"); }
	if (!on()) flash = 0;
}
