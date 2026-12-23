#include "meshes.h"
#include <filesystem>
#include <fstream>
#include <sstream>

static void smoothNormals(Mesh& m) {
	m.nrm.assign(m.pos.size(), {});
	for (size_t t = 0; t + 2 < m.index.size(); t += 3) {
		uint32_t a = m.index[t], b = m.index[t + 1], c = m.index[t + 2];
		Vec3 n = cross(m.pos[b] - m.pos[a], m.pos[c] - m.pos[a]);
		for (uint32_t i : {a, b, c}) m.nrm[i] = m.nrm[i] + n;
	}
	for (auto& n : m.nrm) n = normalize(n);
}
template <class F> static void grid(Mesh& m, int nu, int nv, F f) {
	uint32_t base = (uint32_t)m.pos.size();
	for (int v = 0; v <= nv; v++) for (int u = 0; u <= nu; u++) {
		Vec3 p, n; f(u / float(nu), v / float(nv), p, n); m.pos.push_back(p); m.nrm.push_back(n);
	}
	for (int v = 0; v < nv; v++) for (int u = 0; u < nu; u++) {
		uint32_t a = base + v * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1;
		for (uint32_t i : {a, c, b, b, c, d}) m.index.push_back(i);
	}
}
Mesh makeShape(Shape s) {
	Mesh m;
	if (s == Shape::Sphere) {
		grid(m, 96, 64, [](float u, float v, Vec3& p, Vec3& n) { float a = -u * 2 * kPi, t = v * kPi; n = {std::sin(t) * std::cos(a), std::cos(t), std::sin(t) * std::sin(a)}; p = n; });
	} else if (s == Shape::Gem) {   // pocas caras, para el estilo low poly
		grid(m, 10, 6, [](float u, float v, Vec3& p, Vec3& n) { float a = -(u + (int(v * 6 + 0.5f) % 2) * 0.05f) * 2 * kPi, t = v * kPi; n = {std::sin(t) * std::cos(a), std::cos(t), std::sin(t) * std::sin(a)}; p = n * (1 + 0.09f * std::sin(t) * std::sin(std::cos(a) * 3 + v * 9)); });
	} else if (s == Shape::Knot) {
		auto c = [](float t) { float r = 0.75f + 0.3f * std::cos(3 * t); return Vec3{r * std::cos(2 * t), r * std::sin(2 * t), 0.42f * std::sin(3 * t)}; };
		grid(m, 32, 260, [&](float u, float v, Vec3& p, Vec3& n) {
			float t = v * 2 * kPi; Vec3 q = c(t), tg = normalize(c(t + 0.01f) - q), si = normalize(cross(tg, normalize(q + Vec3{0, 0, 0.6f}))), up = cross(si, tg);
			float a = u * 2 * kPi; n = si * std::cos(a) + up * std::sin(a); p = q + n * 0.23f;
		});
	} else if (s == Shape::Cube) {
		// cubo con cantos redondeados
		for (int f = 0; f < 6; f++) grid(m, 24, 24, [f](float u, float v, Vec3& p, Vec3& n) {
			float a = u * 2 - 1, b = v * 2 - 1; Vec3 q;
			switch (f) { case 0: q = {a, 1, b}; break; case 1: q = {a, -1, -b}; break; case 2: q = {a, -b, 1}; break; case 3: q = {-a, -b, -1}; break; case 4: q = {1, -b, -a}; break; default: q = {-1, -b, a}; }
			float r = 0.12f, in = 0.85f - r; q = q * 0.85f;
			Vec3 k{clampf(q.x, -in, in), clampf(q.y, -in, in), clampf(q.z, -in, in)}; n = normalize(q - k); p = k + n * r;
		});
	} else {
		// planta de hojas curvas, para probar viento y luz a traves (dos caras por hoja)
		for (int k = 0; k < 26; k++) for (int side = 0; side < 2; side++) {
			float a = k * 2.399f, len = 1.1f + 0.7f * std::fabs(std::sin(k * 3.7f)), lean = 0.35f + 0.6f * std::fabs(std::cos(k * 2.1f));
			Vec3 d{std::cos(a), 0, std::sin(a)}, w{-d.z, 0, d.x};
			grid(m, 4, 14, [&](float u, float v, Vec3& p, Vec3& n) {
				float x = (side ? 1 - u : u) - 0.5f, wd = 0.3f * std::pow(std::sin(clampf(v * 0.93f + 0.05f, 0, 1) * kPi), 0.7f);
				p = d * (lean * v * v * len + 0.06f) + w * (x * wd) + Vec3{0, len * (v - 0.35f * lean * v * v) - 1.f + std::fabs(x) * 0.12f, 0};
				Vec3 tg = normalize(d * (2 * lean * v) + Vec3{0, 1 - 0.7f * lean * v, 0}); n = normalize(cross(w, tg) * -1.f + w * (x * 0.8f)); if (side) n = n * -1.f;
			});
		}
	}
	return m;
}

bool loadObj(const std::string& path, Mesh& out, std::string& error) {
	std::ifstream f(std::filesystem::u8path(path));
	if (!f) { error = "No se pudo abrir " + path; return false; }
	Mesh m; std::string line;
	while (std::getline(f, line)) {
		std::istringstream ss(line); std::string t; ss >> t;
		if (t == "v") { Vec3 p; ss >> p.x >> p.y >> p.z; m.pos.push_back(p); }
		else if (t == "f") {
			std::vector<uint32_t> ids;
			while (ss >> t) {
				long i = std::strtol(t.c_str(), nullptr, 10);
				if (i < 0) i += (long)m.pos.size() + 1;
				if (i < 1 || i > (long)m.pos.size()) { error = "El OBJ tiene caras con vértices que no existen"; return false; }
				ids.push_back((uint32_t)i - 1);
			}
			for (size_t k = 2; k < ids.size(); k++) for (uint32_t i : {ids[0], ids[k - 1], ids[k]}) m.index.push_back(i);
		}
	}
	if (m.index.empty()) { error = "El archivo no contiene un modelo OBJ válido"; return false; }
	Vec3 lo = m.pos[0], hi = lo;
	for (auto& p : m.pos) { lo = {std::min(lo.x, p.x), std::min(lo.y, p.y), std::min(lo.z, p.z)}; hi = {std::max(hi.x, p.x), std::max(hi.y, p.y), std::max(hi.z, p.z)}; }
	Vec3 c = (lo + hi) * 0.5f; float s = 2.f / std::max({hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, 1e-6f});
	for (auto& p : m.pos) p = (p - c) * s;
	smoothNormals(m); out = std::move(m); return true;
}
