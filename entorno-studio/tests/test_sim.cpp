// Pruebas de la simulacion (sin ventana). Devuelve != 0 si algo falla.
#include "../src/water_sim.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
static int fails = 0;
#define CHECK(c, ...) do { bool ok_ = (c); printf("%s  ", ok_ ? "ok  " : "FALLA"); printf(__VA_ARGS__); printf("\n"); if (!ok_) fails++; } while (0)

int main(int argc, char** argv) {   // argumento opcional: 0-2 = un solo terreno, 3 = solo el cuenco
	int only = argc > 1 ? atoi(argv[1]) : -1;
	if (only < 0 || only == 3) {   // Un cuenco cerrado conserva el volumen y acaba con la superficie plana
		WaterSim s;
		for (int z = 0; z < s.N; z++) for (int x = 0; x < s.N; x++) { float a = s.worldX(x), b = s.worldX(z); s.ground[s.idx(x, z)] = (a * a + b * b) * 0.004f; }
		s.clearWater();
		s.brush(WaterSim::AddWater, 5, 0, 12, 3, 0);
		double v0 = s.volume(); s.step(6000); double v1 = s.volume();
		CHECK(std::fabs(v1 - v0) / v0 < 0.005, "volumen conservado: %.2f -> %.2f m3", v0, v1);
		float lo = 1e9f, hi = -1e9f;
		for (int i = 0; i < s.N * s.N; i++) if (s.depth[i] > 0.1f) { float h = s.ground[i] + s.depth[i]; lo = std::min(lo, h); hi = std::max(hi, h); }
		CHECK(hi - lo < 0.05f, "superficie en reposo plana: desnivel %.4f m", hi - lo);
	}
	for (int kind = 0; kind < 3; kind++) for (int seed : {7, 21}) {
		if (only >= 0 && only != kind) continue;
		WaterSim s; TerrainOptions o; o.kind = kind; o.seed = seed; s.generate(o);
		auto t0 = std::chrono::steady_clock::now();
		s.buildRiver(4, 0.8f);
		double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
		WaterMesh m; s.buildMesh(m);
		int wetEdge = 0; float deep = 0; bool finite = true; int wet = 0;
		for (int i = 0; i < s.N; i++) for (int j : {s.idx(i, 0), s.idx(i, s.N - 1), s.idx(0, i), s.idx(s.N - 1, i)}) wetEdge += s.depth[j] > 0.02f;
		for (int i = 0; i < s.N * s.N; i++) { deep = std::max(deep, s.depth[i]); finite &= std::isfinite(s.depth[i]) && std::isfinite(s.velX[i]); wet += s.depth[i] > 0.02f; }
		printf("%s, semilla %d: %.0f ms, celdas mojadas %d, prof. max %.2f, cascadas %zu\n", kTerrainNames[kind], seed, ms, wet, deep, m.mist.size());
		CHECK(finite, "sin NaN");
		CHECK(wetEdge > 0, "el rio llega al borde (%d celdas)", wetEdge);
		CHECK(wet < s.N * s.N / 3, "el agua no inunda el mapa");
		if (kind < 2) { CHECK(!m.mist.empty(), "hay cascada"); CHECK(deep > 1, "hay lago"); }
		double v0 = s.volume(); s.step(800); double v1 = s.volume();
		CHECK(std::fabs(v1 - v0) / v0 < 0.06, "caudal estable: %.0f -> %.0f m3", v0, v1);
	}
	printf(fails ? "\n%d FALLOS\n" : "\nTodo correcto\n", fails);
	return fails != 0;
}
