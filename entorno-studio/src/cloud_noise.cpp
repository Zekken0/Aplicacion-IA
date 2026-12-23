#include "cloud_noise.h"
#include "math3d.h"
#include <cstdint>
#include <thread>

namespace {
constexpr int R = 128;
uint32_t hash(int x, int y, int z, int s) {
	uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + (uint32_t)s * 1274126177u;
	h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 15)) * 2246822519u; return h ^ (h >> 16);
}
float unit(uint32_t h) { return (h & 0xffffff) / 16777215.f; }
int wrap(int a, int n) { return ((a % n) + n) % n; }
// 1 en el centro de cada burbuja, 0 en los huecos
float bubbles(Vec3 p, int n, int seed) {
	p = p * (float)n; int xi = (int)std::floor(p.x), yi = (int)std::floor(p.y), zi = (int)std::floor(p.z); float best = 9;
	for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		int cx = xi + x, cy = yi + y, cz = zi + z; uint32_t h = hash(wrap(cx, n), wrap(cy, n), wrap(cz, n), seed);
		float dx = cx + unit(h) - p.x, dy = cy + unit(h * 1664525u + 1013904223u) - p.y, dz = cz + unit(h * 22695477u + 12345u) - p.z;
		best = std::min(best, dx * dx + dy * dy + dz * dz);
	}
	return clampf(1 - std::sqrt(best), 0, 1);
}
float smooth(Vec3 p, int n, int seed) {
	p = p * (float)n; int x = (int)std::floor(p.x), y = (int)std::floor(p.y), z = (int)std::floor(p.z); float f[3] = {p.x - x, p.y - y, p.z - z}; for (float& v : f) v = v * v * (3 - 2 * v);
	auto h = [&](int a, int b, int c) { return unit(hash(wrap(x + a, n), wrap(y + b, n), wrap(z + c, n), seed)); };
	auto l = [&](int c) { return lerpf(lerpf(h(0, 0, c), h(1, 0, c), f[0]), lerpf(h(0, 1, c), h(1, 1, c), f[0]), f[1]); };
	return lerpf(l(0), l(1), f[2]);
}
}

const std::vector<unsigned char>& cloudNoiseAtlas() {
	static std::vector<unsigned char> atlas = [] {
		std::vector<unsigned char> vox(R * R * R * 4), out(kCloudAtlasW * kCloudAtlasH * 4, 255);
		auto work = [&](int from, int to) {
			for (int z = from; z < to; z++) for (int y = 0; y < R; y++) for (int x = 0; x < R; x++) {
				Vec3 p{(x + 0.5f) / R, (y + 0.5f) / R, (z + 0.5f) / R};
				float s = smooth(p, 4, 1) * 0.55f + smooth(p, 8, 2) * 0.3f + smooth(p, 16, 3) * 0.1f + smooth(p, 32, 4) * 0.05f;
				float b = bubbles(p, 4, 10) * 0.6f + bubbles(p, 8, 11) * 0.26f + bubbles(p, 16, 12) * 0.1f + bubbles(p, 32, 13) * 0.04f;
				float d = bubbles(p, 5, 20) * 0.58f + bubbles(p, 10, 21) * 0.25f + bubbles(p, 20, 22) * 0.11f + bubbles(p, 40, 23) * 0.06f;
				float v[3] = {clampf((b * 0.72f + s * 0.45f - 0.2f) / 0.72f, 0, 1), clampf((d - 0.12f) / 0.62f, 0, 1), s};
				unsigned char* o = &vox[((z * R + y) * R + x) * 4]; for (int k = 0; k < 3; k++) o[k] = (unsigned char)std::lround(v[k] * 255); o[3] = 255;
			}
		};
		std::vector<std::thread> t; const int n = (int)std::max(2u, std::min(16u, std::thread::hardware_concurrency())); for (int i = 0; i < n; i++) t.emplace_back(work, i * R / n, (i + 1) * R / n); for (auto& h : t) h.join();
		for (int z = 0; z < R; z++) for (int y = -1; y <= R; y++) for (int x = -1; x <= R; x++) {
			const unsigned char* s = &vox[((z * R + wrap(y, R)) * R + wrap(x, R)) * 4]; int px = (z % 16) * (R + 2) + x + 1, py = (z / 16) * (R + 2) + y + 1;
			for (int k = 0; k < 4; k++) out[(py * kCloudAtlasW + px) * 4 + k] = s[k];
		}
		return out;
	}();
	return atlas;
}
