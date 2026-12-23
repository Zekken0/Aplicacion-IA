#include "water_sim.h"
#include <queue>

const char* const kTerrainNames[4] = {"Montaña con lago y cascada", "Cascadas escalonadas", "Valle con río", "Llano (para esculpir)"};

namespace {
constexpr float kGravity = 9.81f;

float hash(int x, int y, int seed) {
	uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)seed * 2246822519u;
	h = (h ^ (h >> 13)) * 1274126177u;
	return ((h ^ (h >> 16)) & 0xffffff) / 16777215.f;
}
float noise(float x, float y, int seed) {
	int xi = (int)std::floor(x), yi = (int)std::floor(y);
	float fx = x - xi, fy = y - yi;
	fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
	return lerpf(lerpf(hash(xi, yi, seed), hash(xi + 1, yi, seed), fx), lerpf(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), fx), fy);
}
float fbm(float x, float y, int seed, int oct = 5) {
	float s = 0, a = 0.5f, n = 0;
	for (int i = 0; i < oct; i++) { s += a * noise(x, y, seed + i * 17); n += a; x *= 2.03f; y *= 2.03f; a *= 0.5f; }
	return s / n;
}
float ridged(float x, float y, int seed) {
	float s = 0, a = 0.5f;
	for (int i = 0; i < 5; i++) { float v = 1 - std::fabs(noise(x, y, seed + i * 31) * 2 - 1); s += a * v * v; x *= 2.1f; y *= 2.1f; a *= 0.5f; }
	return s;
}
}

WaterSim::WaterSim() {
	size_t n = N * N;
	for (auto* f : {&ground, &depth, &velX, &velZ, &foam, &next_, &avgD_, &avgX_, &avgZ_}) f->assign(n, 0.f);
	for (auto& f : fl_) f.assign(n, 0.f);
	resetFlow();
}
void WaterSim::resetFlow() {
	for (auto& f : fl_) std::fill(f.begin(), f.end(), 0.f);
	for (auto* f : {&velX, &velZ, &foam, &avgX_, &avgZ_}) std::fill(f->begin(), f->end(), 0.f);
	avgD_ = depth;
	// tras un cambio externo se revisa el mapa entero una vez
	std::fill(oldA_, oldA_ + N, 0); std::fill(oldB_, oldB_ + N, N - 1);
}
void WaterSim::clearWater() { std::fill(depth.begin(), depth.end(), 0.f); resetFlow(); }

float WaterSim::sample(const std::vector<float>& f, float wx, float wz) const {
	float gx = clampf((wx + size * 0.5f) / cell(), 0, N - 1.001f), gz = clampf((wz + size * 0.5f) / cell(), 0, N - 1.001f);
	int x = (int)gx, z = (int)gz; float fx = gx - x, fz = gz - z;
	return lerpf(lerpf(f[idx(x, z)], f[idx(x + 1, z)], fx), lerpf(f[idx(x, z + 1)], f[idx(x + 1, z + 1)], fx), fz);
}

void WaterSim::generate(const TerrainOptions& o) {
	springs.clear();
	float H = o.height;
	float ph = hash(o.seed, 3, 9) * 6.28f;
	// linea central por la que baja el valle (v = 0 arriba, 1 abajo)
	auto center = [&](float v) { return 0.5f + 0.11f * std::sin(v * 7.5f + ph) * smoothstepf(0.0f, 0.25f, v) + 0.03f * std::sin(v * 19 + ph * 2); };
	auto bump = [](float dx, float dy, float rx, float ry) { return std::exp(-(dx * dx / (rx * rx) + dy * dy / (ry * ry))); };
	for (int z = 0; z < N; z++) for (int x = 0; x < N; x++) {
		float u = x / float(N - 1), v = z / float(N - 1);
		float n = fbm(u * 5, v * 5, o.seed) - 0.5f, r = ridged(u * 3.2f, v * 3.2f, o.seed + 50) - 0.45f;
		float wob = (fbm(u * 9, 1.7f, o.seed + 5, 3) - 0.5f) * 0.05f;   // los cortados no son rectos
		float d = std::fabs(u - center(v)), h = 0;
		if (o.kind == 0) {
			h = lerpf(1.05f, 0.62f, smoothstepf(0.02f, 0.2f, v));
			h = lerpf(h, 0.44f, smoothstepf(0.38f, 0.58f, v));
			h = lerpf(h, 0.13f, smoothstepf(0.60f, 0.622f, v + wob));   // cortado de la cascada
			h -= 0.12f * smoothstepf(0.72f, 1.0f, v);
			h += (0.5f * smoothstepf(0.05f, 0.5f, d) + 0.25f * smoothstepf(0.1f, 0.22f, d)) * lerpf(1.f, 0.55f, v);
			h -= 0.11f * bump(u - center(0.27f), v - 0.27f, 0.13f, 0.07f);   // lago alto
			h -= 0.07f * bump(u - center(0.70f), v - 0.70f, 0.10f, 0.05f);   // poza
			h += (0.16f * r + 0.10f * n) * o.roughness * 2 * smoothstepf(0.02f, 0.2f, d) + 0.012f * n;
		} else if (o.kind == 1) {
			h = 1;
			for (int k = 0; k < 4; k++) {
				float at = 0.2f + k * 0.2f;
				h -= 0.2f * smoothstepf(at, at + 0.02f, v + wob);
				h -= 0.05f * bump(u - center(at + 0.07f), v - at - 0.07f, 0.09f, 0.035f);
			}
			h -= 0.08f * v;
			h += 0.4f * smoothstepf(0.06f, 0.45f, d) + (0.12f * r + 0.08f * n) * o.roughness * 2 * smoothstepf(0.03f, 0.2f, d);
		} else if (o.kind == 2) {
			h = 0.3f - 0.24f * v + 0.55f * smoothstepf(0.06f, 0.42f, d);
			h -= 0.05f * bump(u - center(0.55f), v - 0.55f, 0.12f, 0.09f);
			h += (0.18f * r + 0.10f * n) * o.roughness * 2 * smoothstepf(0.04f, 0.3f, d) + 0.01f * n;
		} else {
			h = 0.15f + (0.08f * n + 0.04f * r) * o.roughness;
		}
		ground[idx(x, z)] = h * H;
	}
	float lo = *std::min_element(ground.begin(), ground.end());
	for (float& g : ground) g -= lo;
	clearWater();
	if (o.kind < 3) {
		float v = 0.1f;
		springs.push_back({(center(v) - 0.5f) * size, (v - 0.5f) * size, 3.f, 1.6f});
	}
}

void WaterSim::setHeights(const std::vector<float>& src, int w, int h, float height) {
	for (int z = 0; z < N; z++) for (int x = 0; x < N; x++) {
		float gx = x / float(N - 1) * (w - 1), gz = z / float(N - 1) * (h - 1);
		int x0 = std::min((int)gx, std::max(w - 2, 0)), z0 = std::min((int)gz, std::max(h - 2, 0));
		int x1 = std::min(x0 + 1, w - 1), z1 = std::min(z0 + 1, h - 1);
		float fx = gx - x0, fz = gz - z0;
		ground[idx(x, z)] = height * lerpf(lerpf(src[z0 * w + x0], src[z0 * w + x1], fx), lerpf(src[z1 * w + x0], src[z1 * w + x1], fx), fz);
	}
	springs.clear();
	clearWater();
}

// Limite de estabilidad del oscilador columna-tuberia: dt < sqrt(dx / 2g)
float WaterSim::timeStep() const { return 0.4f * std::sqrt(cell() / (2 * kGravity)); }
double WaterSim::volume() const { double s = 0; for (float d : depth) s += d; return s * cell() * cell(); }

void WaterSim::step(int count) {
	const float dx = cell(), dt = timeStep(), area = dx * dx, damp = std::exp(-0.2f * dt);
	static const int ox[4] = {-1, 1, 0, 0}, oz[4] = {0, 0, -1, 1};
	for (int it = 0; it < count; it++) {
		for (auto& s : springs) {
			int r = std::max(1, (int)(s.radius / dx)), cx = gridX(s.x), cz = gridX(s.z), n = 0;
			auto each = [&](auto fn) {
				for (int z = std::max(cz - r, 0); z <= std::min(cz + r, N - 1); z++) for (int x = std::max(cx - r, 0); x <= std::min(cx + r, N - 1); x++)
					if ((x - cx) * (x - cx) + (z - cz) * (z - cz) <= r * r) fn(idx(x, z));
			};
			each([&](int) { n++; });
			each([&](int i) { depth[i] += s.rate * dt / (n * area); });
		}
		// Solo se recorre, fila a fila, el tramo con agua (mas un margen de una celda)
		for (int z = 0; z < N; z++) {
			int a = N, b = -1;
			const float* d = &depth[z * N];
			for (int x = 0; x < N; x++) if (d[x] > 0) { a = x; break; }
			if (a < N) for (int x = N - 1; x >= a; x--) if (d[x] > 0) { b = x; break; }
			wetA_[z] = a; wetB_[z] = b;
		}
		for (int z = 0; z < N; z++) {
			int a = N, b = -1;
			for (int k = std::max(z - 1, 0); k <= std::min(z + 1, N - 1); k++) { a = std::min(a, wetA_[k] - 1); b = std::max(b, wetB_[k] + 1); }
			if (b <= 0) { a = N; b = -1; }
			a = std::max(a, 0); b = std::min(b, N - 1);
			runA_[z] = std::min(a, oldA_[z]); runB_[z] = std::max(b, oldB_[z]);
			oldA_[z] = a; oldB_[z] = b;
		}
		// 1) presion -> caudal hacia cada vecina. Fuera del mapa el agua cae y desaparece.
		for (int z = 0; z < N; z++) for (int x = runA_[z]; x <= runB_[z]; x++) {
			int i = idx(x, z);
			float h = ground[i] + depth[i], sum = 0;
			if (depth[i] <= 0) { for (auto& f : fl_) f[i] = 0; continue; }
			// el rozamiento con el fondo frena mas cuanta menos agua hay
			float fric = damp / (1.f + dt * 0.035f / (depth[i] + 0.02f));
			for (int k = 0; k < 4; k++) {
				int nx = x + ox[k], nz = z + oz[k];
				bool out = nx < 0 || nz < 0 || nx >= N || nz >= N;
				float hn = out ? ground[i] - 0.05f : ground[idx(nx, nz)] + depth[idx(nx, nz)];
				float f = std::max(0.f, fl_[k][i] * fric + dt * kGravity * dx * std::min(h - hn, 4.f));
				fl_[k][i] = f; sum += f;
			}
			float room = depth[i] * area;
			if (sum * dt > room) { float k = room / (sum * dt); for (auto& f : fl_) f[i] *= k; }
		}
		// 2) mover el agua y sacar la velocidad del caudal que cruza la celda
		for (int z = 0; z < N; z++) for (int x = runA_[z]; x <= runB_[z]; x++) {
			int i = idx(x, z);
			float inL = x > 0 ? fl_[1][i - 1] : 0, inR = x < N - 1 ? fl_[0][i + 1] : 0;
			float inT = z > 0 ? fl_[3][i - N] : 0, inB = z < N - 1 ? fl_[2][i + N] : 0;
			float d0 = depth[i], d1 = std::max(0.f, d0 + dt * (inL + inR + inT + inB - fl_[0][i] - fl_[1][i] - fl_[2][i] - fl_[3][i]) / area);
			float dm = 0.5f * (d0 + d1);
			depth[i] = d1;
			if (dm > 0.004f) {
				velX[i] = clampf(0.5f * (inL - fl_[0][i] + fl_[1][i] - inR) / (dx * dm), -8, 8);
				velZ[i] = clampf(0.5f * (inT - fl_[2][i] + fl_[3][i] - inB) / (dx * dm), -8, 8);
			} else velX[i] = velZ[i] = 0;
		}
		// 3) espuma: nace donde el agua frena de golpe o cae, viaja con la corriente y se deshace
		for (int z = 1; z < N - 1; z++) for (int x = std::max(runA_[z], 1); x <= std::min(runB_[z], N - 2); x++) {
			int i = idx(x, z);
			if (depth[i] < 0.005f) { next_[i] = 0; continue; }
			float sp = std::sqrt(velX[i] * velX[i] + velZ[i] * velZ[i]);
			float conv = std::max(0.f, -(velX[i + 1] - velX[i - 1] + velZ[i + N] - velZ[i - N]) / (2 * dx));
			float drop = 0;
			for (int k : {i - 1, i + 1, i - N, i + N}) drop = std::max(drop, (ground[k] + (depth[k] > 0.01f ? depth[k] : -1e3f)) - (ground[i] + depth[i]));
			float src = 0.3f * std::max(0.f, conv - 1.0f) + 1.6f * smoothstepf(0.5f, 1.4f, drop / dx) + 0.12f * std::max(0.f, sp - 3.0f);
			float old = sample(foam, worldX(x) - velX[i] * dt, worldX(z) - velZ[i] * dt);
			next_[i] = clampf(old * std::exp(-0.55f * dt) + src * dt, 0, 1);
		}
		for (int z = 1; z < N - 1; z++) for (int x = std::max(runA_[z], 1); x <= std::min(runB_[z], N - 2); x++) foam[idx(x, z)] = next_[idx(x, z)];
		// 4) promedio en el tiempo para dibujar sin temblores
		const float k = 0.06f;
		for (int i = 0; i < N * N; i++) {
			avgD_[i] += (depth[i] - avgD_[i]) * k; avgX_[i] += (velX[i] - avgX_[i]) * k; avgZ_[i] += (velZ[i] - avgZ_[i]) * k;
		}
	}
}

void WaterSim::flood(std::vector<float>& filled, std::vector<int>& parent) const {
	const float kUnseen = -1e30f;
	filled.assign(N * N, kUnseen); parent.assign(N * N, -1);
	using Q = std::pair<float, int>;
	std::priority_queue<Q, std::vector<Q>, std::greater<Q>> q;
	for (int i = 0; i < N; i++) for (int j : {idx(i, 0), idx(i, N - 1), idx(0, i), idx(N - 1, i)})
		if (filled[j] == kUnseen) { filled[j] = ground[j]; q.push({ground[j], j}); }
	while (!q.empty()) {
		auto [h, i] = q.top(); q.pop();
		int x = i % N, z = i / N;
		for (int dz = -1; dz <= 1; dz++) for (int dxx = -1; dxx <= 1; dxx++) {
			int nx = x + dxx, nz = z + dz;
			if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
			int j = idx(nx, nz);
			if (filled[j] != kUnseen) continue;
			filled[j] = std::max(ground[j], h); parent[j] = i;
			q.push({filled[j], j});
		}
	}
}

std::vector<Vec2> WaterSim::findCourse(const Spring& s, std::vector<int>& raw) const {
	std::vector<float> filled; std::vector<int> parent; flood(filled, parent);
	std::vector<Vec2> path;
	raw.clear();
	for (int i = idx(gridX(s.x), gridX(s.z)); i >= 0; i = parent[i]) { raw.push_back(i); path.push_back({worldX(i % N), worldX(i / N)}); }
	for (int it = 0; it < 8 && path.size() > 2; it++) {   // suavizar los zigzags de la rejilla
		auto p = path;
		for (size_t i = 1; i + 1 < p.size(); i++) path[i] = {(p[i - 1].x + 2 * p[i].x + p[i + 1].x) / 4, (p[i - 1].y + 2 * p[i].y + p[i + 1].y) / 4};
	}
	return path;
}

void WaterSim::carveRiver(const Spring& s, float width, float bed) {
	std::vector<float> filled; std::vector<int> parent; flood(filled, parent);
	std::vector<int> raw; auto path = findCourse(s, raw);
	const std::vector<float> orig = ground;
	const float dx = cell(), rad = std::max(width * 0.5f, dx * 1.5f), outer = rad * 2.2f;
	// Cada celda copia el perfil del tramo de rio mas cercano: asi el cortado de una cascada
	// queda entero en vez de comerse el cauce de arriba.
	std::vector<float> nearest(N * N, 1e9f), level(N * N, 0.f);
	float prev = 1e9f;
	const int r = (int)std::ceil(outer / dx);
	for (size_t n = 0; n < path.size(); n++) {
		Vec2 p = path[n];
		int cx = gridX(p.x), cz = gridX(p.y), c = raw[n];
		bool lake = filled[c] - orig[c] > 0.08f;
		prev = std::min(prev, lake ? filled[c] - bed * 0.4f : orig[c] - bed);
		for (int z = std::max(cz - r, 0); z <= std::min(cz + r, N - 1); z++) for (int x = std::max(cx - r, 0); x <= std::min(cx + r, N - 1); x++) {
			int i = idx(x, z);
			float d = std::hypot(worldX(x) - p.x, worldX(z) - p.y);
			if (d < nearest[i]) { nearest[i] = d; level[i] = lake ? 1e9f : prev; }   // en un lago no se talla
		}
	}
	for (int i = 0; i < N * N; i++) {
		if (nearest[i] > outer || level[i] > 1e8f) continue;
		float d = nearest[i] / rad, h = d < 1 ? level[i] + d * d * bed * 0.6f : level[i] + bed * 0.6f + (d - 1) * rad * 0.7f;
		if (d > 0.7f && ground[i] - h > 5) continue;                 // no tocar paredes altas
		ground[i] = std::min(ground[i], h);
		// orilla: evita que el agua se escape por el lado bajo de la ladera
		if (d >= 1 && ground[i] > level[i] - 2.5f) ground[i] = std::max(ground[i], level[i] + bed * lerpf(1.0f, 0.2f, clampf((d - 1.4f) / 0.8f, 0, 1)));
	}
}

void WaterSim::fillLakes() {
	std::vector<float> filled; std::vector<int> parent; flood(filled, parent);
	std::vector<char> seen(N * N, 0);
	std::vector<int> stack;
	for (auto& s : springs)
		for (int i = idx(gridX(s.x), gridX(s.z)); i >= 0; i = parent[i])
			if (filled[i] - ground[i] > 0.01f && !seen[i]) {
				seen[i] = 1; stack.push_back(i);
				while (!stack.empty()) {
					int c = stack.back(); stack.pop_back();
					depth[c] = std::max(depth[c], filled[c] - ground[c]);
					int x = c % N, z = c / N;
					for (int k = 0; k < 4; k++) {
						int nx = x + (k == 0) - (k == 1), nz = z + (k == 2) - (k == 3);
						if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
						int j = idx(nx, nz);
						if (!seen[j] && filled[j] - ground[j] > 0.01f) { seen[j] = 1; stack.push_back(j); }
					}
				}
			}
	avgD_ = depth;
}

void WaterSim::buildRiver(float width, float bed, bool carve, int steps) {
	clearWater();
	if (carve) for (auto& s : springs) carveRiver(s, width, bed);
	fillLakes();
	step(steps);
}

void WaterSim::brush(Brush b, float wx, float wz, float radius, float strength, float target) {
	int cx = gridX(wx), cz = gridX(wz), r = (int)std::ceil(radius / cell());
	std::vector<float> old;
	if (b == Smooth) old = ground;
	for (int z = std::max(cz - r, 0); z <= std::min(cz + r, N - 1); z++) for (int x = std::max(cx - r, 0); x <= std::min(cx + r, N - 1); x++) {
		float d = std::hypot(worldX(x) - wx, worldX(z) - wz) / radius;
		if (d >= 1) continue;
		float w = (1 - d * d) * (1 - d * d) * strength;
		int i = idx(x, z);
		switch (b) {
			case Raise: ground[i] += w; break;
			case Lower: ground[i] = std::max(0.f, ground[i] - w); break;
			case Smooth: {
				float s = 0; int n = 0;
				for (int dz = -1; dz <= 1; dz++) for (int dd = -1; dd <= 1; dd++) {
					int nx = x + dd, nz = z + dz;
					if (nx >= 0 && nz >= 0 && nx < N && nz < N) { s += old[idx(nx, nz)]; n++; }
				}
				ground[i] = lerpf(ground[i], s / n, clampf(w * 4, 0, 1)); break;
			}
			case Flatten: ground[i] = lerpf(ground[i], target, clampf(w, 0, 1)); break;
			case AddWater: depth[i] += w; break;
			case RemoveWater: depth[i] = std::max(0.f, depth[i] - w * 3); break;
		}
	}
}

bool WaterSim::raycast(Vec3 o, Vec3 d, Vec3& hit) const {
	float half = size * 0.5f, t = 0, stepLen = cell() * 0.7f;
	for (int i = 0; i < 4000; i++, t += stepLen) {
		Vec3 p = o + d * t;
		if (std::fabs(p.x) > half || std::fabs(p.z) > half) { if (t > size * 6) return false; continue; }
		if (p.y <= sample(ground, p.x, p.z)) { hit = {p.x, sample(ground, p.x, p.z), p.z}; return true; }
	}
	return false;
}

void WaterSim::buildMesh(WaterMesh& m) const {
	m.verts.resize(N * N); m.index.clear(); m.mist.clear(); m.mistPower.clear();
	auto wet = [&](int i) { return avgD_[i] > wetLimit; };
	for (int z = 0; z < N; z++) for (int x = 0; x < N; x++) {
		int i = idx(x, z);
		WaterVertex& v = m.verts[i];
		v = {{worldX(x), ground[i] + avgD_[i], worldX(z)}, {0, 1, 0}, avgX_[i], avgZ_[i], foam[i], avgD_[i]};
		if (!wet(i)) {
			// Celda seca: prolonga la superficie vecina para que se meta en la orilla
			float s = 0, vx = 0, vz = 0, fo = 0; int n = 0;
			for (int dz = -1; dz <= 1; dz++) for (int dd = -1; dd <= 1; dd++) {
				int nx = x + dd, nz = z + dz;
				if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
				int j = idx(nx, nz);
				if (wet(j)) { s += ground[j] + avgD_[j]; vx += avgX_[j]; vz += avgZ_[j]; fo += foam[j]; n++; }
			}
			float y = ground[i] - 0.06f;
			if (n) { y = std::min(y, s / n); v.vx = vx / n; v.vz = vz / n; v.foam = fo / n; }
			v.pos.y = y; v.depth = 0;
		}
	}
	for (int z = 0; z < N - 1; z++) for (int x = 0; x < N - 1; x++) {
		int a = idx(x, z), b = a + 1, c = a + N, d = c + 1;
		if (!wet(a) && !wet(b) && !wet(c) && !wet(d)) continue;
		for (int i : {a, c, b, b, c, d}) m.index.push_back((uint32_t)i);
	}
	// Normales a partir de la superficie; en seco se usa la del vecino mojado
	std::vector<Vec3> acc(N * N);
	for (size_t t = 0; t < m.index.size(); t += 3) {
		uint32_t i0 = m.index[t], i1 = m.index[t + 1], i2 = m.index[t + 2];
		Vec3 n = cross(m.verts[i1].pos - m.verts[i0].pos, m.verts[i2].pos - m.verts[i0].pos);
		for (uint32_t i : {i0, i1, i2}) acc[i] = acc[i] + n;
	}
	const float dx = cell();
	for (int i = 0; i < N * N; i++) {
		m.verts[i].normal = normalize(acc[i]);
		// La cascada se despega un poco de la pared
		Vec3 n = m.verts[i].normal; float steep = smoothstepf(0.35f, 0.7f, 1 - n.y);
		if (steep > 0 && wet(i)) m.verts[i].pos = m.verts[i].pos + Vec3{n.x, 0.12f, n.z} * (steep * dx * 0.7f);
	}
	// Pies de cascada: seguir el agua desde cada celda empinada hasta que deja de caer
	std::vector<int> hits(N * N, 0); std::vector<float> top(N * N, 0);
	for (int z = 2; z < N - 2; z++) for (int x = 2; x < N - 2; x++) {
		int i = idx(x, z);
		if (!wet(i) || m.verts[i].normal.y > 0.55f) continue;
		float start = ground[i];
		for (int g = 0; g < 40; g++) {
			int best = i;
			for (int k : {i - 1, i + 1, i - N, i + N, i - N - 1, i - N + 1, i + N - 1, i + N + 1}) if (k >= 0 && k < N * N && ground[k] + avgD_[k] < ground[best] + avgD_[best]) best = k;
			if (ground[i] + avgD_[i] - ground[best] - avgD_[best] < dx * 0.5f) break;
			i = best;
		}
		if (start - ground[i] - avgD_[i] > 1.2f) { hits[i]++; top[i] = std::max(top[i], start - ground[i] - avgD_[i]); }
	}
	for (;;) {   // agrupar: un emisor cada pocos metros
		int best = -1;
		for (int i = 0; i < N * N; i++) if (hits[i] > 0 && (best < 0 || top[i] > top[best])) best = i;
		if (best < 0 || m.mist.size() >= 24) break;
		int bx = best % N, bz = best / N, r = std::max(2, (int)(2.5f / dx));
		float power = top[best];
		m.mist.push_back({worldX(bx), ground[best] + avgD_[best] + 0.1f, worldX(bz)}); m.mistPower.push_back(power);
		for (int z = std::max(bz - r, 0); z <= std::min(bz + r, N - 1); z++) for (int x = std::max(bx - r, 0); x <= std::min(bx + r, N - 1); x++) hits[idx(x, z)] = 0;
	}
}
