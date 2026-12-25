#include "water_physics.h"

void WaterSurface::splash(float x, float z, float time, float power) {
	auto left = [&](const Drop& d) { float a = time - d.start; return a < 0 || a > 6 ? 0.f : d.power * std::exp(-a * 0.9f); };
	Drop* w = &drops[0]; for (auto& d : drops) if (left(d) < left(*w)) w = &d;
	*w = {x, z, time, power}; if (hits.size() < 32) hits.push_back(*w);
}
Vec3 WaterSurface::displace(const ParamSet& w, float x, float z, float time) const {
	Vec3 o; float size = 1; const float rad = kPi / 180, dir = w.f("wave_direction"), spread = w.f("wave_spread"), H = w.f("wave_height"), L = w.f("wave_length"), sp = w.f("wave_speed"), ch = w.f("wave_choppiness");
	for (int i = 0; i < 6; i++) {
		float a = (dir + spread * 90 * std::sin(i * 2.4f)) * rad, dx = std::sin(a), dz = -std::cos(a), k = 2 * kPi / (L * size), amp = H * 0.27f * size;
		float ph = (dx * x + dz * z) * k - std::sqrt(9.81f * k) * sp * time + i * 1.7f;
		o.y += amp * std::sin(ph); float h = amp * ch * std::cos(ph); o.x += dx * h; o.z += dz * h; size *= 0.64f;
	}
	for (auto& d : drops) {
		float age = time - d.start; if (d.power <= 0 || age < 0 || age > 6) continue;
		float r = std::hypot(x - d.x, z - d.z) - age * 1.6f;
		o.y += d.power * std::sin(r * 7) * std::exp(-r * r * 2.2f) * std::exp(-age * 0.9f) * smoothstepf(0, 0.15f, age);
	}
	return o;
}
float WaterSurface::height(const ParamSet& w, float x, float z, float time) const {
	// las olas tambien mueven el agua de lado: se busca que punto acaba en (x, z)
	float px = x, pz = z; Vec3 d;
	for (int i = 0; i < 4; i++) { d = displace(w, px, pz, time); px = x - d.x; pz = z - d.z; }
	return displace(w, px, pz, time).y;
}
Vec3 WaterSurface::normal(const ParamSet& w, float x, float z, float time) const {
	const float e = 0.25f; return normalize({height(w, x - e, z, time) - height(w, x + e, z, time), 2 * e, height(w, x, z - e, time) - height(w, x, z + e, time)});
}

static float wob(float x, float z) { return std::sin(x * 0.21f + 1.3f) * 1.6f + std::sin(z * 0.17f + x * 0.09f) * 1.3f + std::sin(x * 0.53f - z * 0.41f) * 0.5f; }
float seabed(float x, float z) {
	float t = x * 0.3f + z - 6 + wob(x, z);
	float h = t > 0 ? 4.5f * (1 - std::exp(-t * 0.035f)) : -9 * (1 - std::exp(t * 0.034f));
	return h + 0.12f * std::sin(x * 0.8f + z * 0.3f) * std::sin(z * 0.7f) * smoothstepf(0, 6, std::fabs(t));
}

void stepFloaters(std::vector<Floater>& fs, WaterSurface& s, const ParamSet& w, float time, float dt) {
	const float g = 9.81f, a = w.f("flow_direction") * kPi / 180, sp = w.f("flow_speed"); Vec3 flow{std::sin(a) * sp, 0, -std::cos(a) * sp};
	for (auto& f : fs) {
		float h = s.height(w, f.pos.x, f.pos.z, time), sub = clampf((h - (f.pos.y - f.half)) / (2 * f.half), 0, 1);
		Vec3 n = s.normal(w, f.pos.x, f.pos.z, time);
		// Arquimedes + rozamiento con el agua (que se mueve con la corriente)
		Vec3 acc{0, -g + g * w.f("buoyancy") * sub, 0};
		acc = acc + (flow - f.vel) * ((w.f("water_drag") + 0.6f * length(flow - f.vel)) * sub) + Vec3{n.x, 0, n.z} * (g * 0.5f * sub);
		Vec3 back = f.home - f.pos; back.y = 0; float d = length(back);
		if (d > 4) acc = acc + back * ((d - 4) / d * 0.8f);       // que no se vayan del escenario
		if (sub > 0 && f.wasAbove && f.vel.y < -1.2f) s.splash(f.pos.x, f.pos.z, time, std::min(w.f("splash") * (-f.vel.y) * 0.5f, 0.8f));
		// al moverse o cabecear dentro del agua va dejando ondas pequeñas
		Vec3 rel = f.vel - flow; float move = std::hypot(rel.x, rel.z) + std::fabs(rel.y) * 0.6f;
		if (sub > 0.02f && sub < 0.98f && move > 0.35f && time > f.nextRipple) { s.splash(f.pos.x, f.pos.z, time, std::min(w.f("splash") * 0.3f * move, 0.045f)); f.nextRipple = time + 0.45f; }
		f.wasAbove = sub <= 0;
		f.vel = f.vel + acc * dt; f.pos = f.pos + f.vel * dt;
		float floor = seabed(f.pos.x, f.pos.z) + f.half * 0.9f;
		if (f.pos.y < floor) { f.pos.y = floor; f.vel = {f.vel.x * 0.9f, std::fabs(f.vel.y) * 0.2f, f.vel.z * 0.9f}; }
		f.up = normalize(f.up + (n - f.up) * clampf(dt * 3 * sub, 0, 1)); f.yaw += f.spin * dt * (0.3f + sub);
	}
}
