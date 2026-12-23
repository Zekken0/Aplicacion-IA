// Pruebas sin ventana de la fisica del agua y de los proyectos.
#include "../src/project.h"
#include "../src/water_physics.h"
#include <cstdio>
#include <filesystem>
static int fails = 0;
#define CHECK(c, ...) do { bool ok_ = (c); printf("%s  ", ok_ ? "ok   " : "FALLA"); printf(__VA_ARGS__); printf("\n"); if (!ok_) fails++; } while (0)

static Floater settle(ParamSet& w, float buoy) {
	w.at("buoyancy").v[0] = buoy; WaterSurface s; std::vector<Floater> f(1);
	f[0].half = 0.5f; f[0].home = {0, 0, -12}; f[0].pos = {0, 3, -12};
	for (int i = 0; i < 6000; i++) stepFloaters(f, s, w, i * 0.005f, 0.005f);
	return f[0];
}
int main() {
	ParamSet w = makeWaterParams(); w.at("wave_height").v[0] = 0; w.at("flow_speed").v[0] = 0;
	Floater a = settle(w, 2); CHECK(std::fabs(a.pos.y) < 0.02f && length(a.vel) < 0.02f, "flotacion 2: medio cuerpo fuera (y = %.3f)", a.pos.y);
	Floater b = settle(w, 4); CHECK(std::fabs(b.pos.y - 0.25f) < 0.02f, "flotacion 4: tres cuartos fuera (y = %.3f)", b.pos.y);
	Floater c = settle(w, 0.5f); CHECK(c.pos.y < seabed(c.pos.x, c.pos.z) + 0.6f, "flotacion 0.5: se hunde hasta el fondo (y = %.2f)", c.pos.y);
	for (auto& p : w.presets) {
		w.apply(p); WaterSurface s; s.splash(0, -8, 0, 0.3f); std::vector<Floater> f(4); bool ok = true; float gap = 0;
		for (int i = 0; i < 4; i++) f[i].home = f[i].pos = {i * 2.f - 3, 0, -9};
		for (int i = 0; i < 4000; i++) {
			float t = i * 0.01f; stepFloaters(f, s, w, t, 0.01f);
			for (auto& q : f) { ok &= std::isfinite(q.pos.y) && length(q.pos - q.home) < 25; if (i > 1000 && i % 10 == 0) gap = std::max(gap, std::fabs(q.pos.y - s.height(w, q.pos.x, q.pos.z, t))); }
		}
		CHECK(ok && gap < 1.0f, "estilo %s: los objetos siguen la ola (separacion max. %.2f m)", p.name.c_str(), gap);
	}
	ParamSet x = makeSkyParams(), y = makeWaterParams(); x.apply("Atardecer"); y.apply("Anime");
	auto path = (std::filesystem::temp_directory_path() / "prueba.entorno").u8string();
	saveProject(path, {&x, &y});
	ParamSet x2 = makeSkyParams(), y2 = makeWaterParams(); loadProject(path, {&x2, &y2}); bool same = true;
	for (size_t i = 0; i < x.items.size(); i++) for (int k = 0; k < 3; k++) same &= x.items[i].v[k] == x2.items[i].v[k];
	for (size_t i = 0; i < y.items.size(); i++) for (int k = 0; k < 3; k++) same &= y.items[i].v[k] == y2.items[i].v[k];
	CHECK(same, "guardar y abrir un proyecto conserva todos los valores"); std::filesystem::remove(path);
	printf(fails ? "\n%d FALLOS\n" : "\nTodo correcto\n", fails); return fails != 0;
}
