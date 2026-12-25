#pragma once
// Fisica del agua en la CPU: las mismas olas que dibuja water_core.glsl, para que los objetos floten encima.
#include "math3d.h"
#include "params.h"
#include <array>
#include <vector>
struct Drop { float x = 0, z = 0, start = -100, power = 0; };

struct WaterSurface {
	std::array<Drop, 16> drops;
	std::vector<Drop> hits;       // golpes nuevos, para el sonido; quien los lee los borra
	void splash(float x, float z, float time, float power);   // ocupa el sitio de la onda que menos se nota
	Vec3 displace(const ParamSet& w, float x, float z, float time) const;
	float height(const ParamSet& w, float x, float z, float time) const;   // altura justo en ese punto
	Vec3 normal(const ParamSet& w, float x, float z, float time) const;
};
struct Floater { Vec3 pos, vel, home, up{0, 1, 0}; float half = 0.4f, spin = 0, yaw = 0; bool wasAbove = false; float nextRipple = 0; };
void stepFloaters(std::vector<Floater>& f, WaterSurface& s, const ParamSet& w, float time, float dt);
float seabed(float x, float z);     // relieve del escenario de prueba
