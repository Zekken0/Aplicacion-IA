#include "renderer.h"
#include "cloud_noise.h"
#include <cstring>

static Vec3 color(const Param& p) { return {srgbToLinear(p.v[0]), srgbToLinear(p.v[1]), srgbToLinear(p.v[2])}; }
static Vec3 dirFrom(float elev, float azim) {
	float e = elev * kPi / 180, a = azim * kPi / 180;
	return {std::cos(e) * std::sin(a), std::sin(e), -std::cos(e) * std::cos(a)};
}
// Misma cuenta que sun_transmittance() en sky_core.glsl
static Vec3 transmittance(const ParamSet& s, float up) {
	float vis = smoothstepf(-0.06f, 0.02f, up), u = std::max(up, 0.f);
	float b = 6360 * u, c = 60 * 12780.f, len = c / (b + std::sqrt(b * b + c));
	float r = 0, m = 0, o = 0;
	for (int i = 0; i < 6; i++) {
		float a0 = i / 6.f, a1 = (i + 1) / 6.f, d = len * 0.5f * (a0 * a0 + a1 * a1), h = d * u + d * d / 12720, w = len * (a1 * a1 - a0 * a0);
		r += std::exp(-h / 8) * w; m += std::exp(-h / 1.2f) * w; o += std::max(0.f, 1 - std::fabs(h - 25) / 15) * w;
	}
	r *= s.f("rayleigh"); m *= s.f("mie"); o *= s.f("ozone");
	auto f = [&](float br, float bo) { return std::exp(-(br * r + 0.0044f * m + bo * o)) * vis; };
	return {f(0.0058f, 0.00065f), f(0.0135f, 0.00188f), f(0.0331f, 0.00008f)};
}
SunInfo computeSun(const ParamSet& s) {
	SunInfo r; r.dir = dirFrom(s.f("sun_elevation"), s.f("sun_azimuth"));
	float energy = s.f("light_energy");
	if (r.dir.y > -0.05f) {
		r.light = color(s.at("sun_color")) * transmittance(s, r.dir.y) * energy;
		// en el estilo pintado la luz no se apaga tanto al atardecer
		float k = s.f("sky_stylize") * 0.5f * smoothstepf(-0.05f, 0.1f, r.dir.y);
		Vec3 paint = color(s.at("sun_color")) * energy;
		r.light = r.light * (1 - k) + paint * k;
	} else {   // de noche ilumina la luna
		r.dir = dirFrom(std::max(s.f("moon_elevation"), 5.f), s.f("moon_azimuth"));
		r.light = color(s.at("moon_color")) * (energy * 0.16f * (1.2f - s.f("moon_phase")));
	}
	return r;
}

void Renderer::init(const ParamSet& sky, const ParamSet& surf, const ParamSet& water) {
	std::vector<const ParamSet*> all{&sky, &surf, &water};
	sky_ = loadProgram("fullscreen.vert", "sky.frag", all);
	clouds_ = loadProgram("fullscreen.vert", "clouds.frag", all);
	equi_ = loadProgram("fullscreen.vert", "equirect.frag", all);
	tone_ = loadProgram("fullscreen.vert", "tonemap.frag", all);
	object_ = loadProgram("object.vert", "object.frag", all);
	outline_ = loadProgram("object.vert", "flatcolor.frag", all);
	floor_ = loadProgram("object.vert", "floor.frag", all);
	scene_ = loadProgram("scene.vert", "scene.frag", all);
	under_ = loadProgram("fullscreen.vert", "underwater.frag", all);
	water_ = loadProgram("water.vert", "water.frag", all);
	droplet_ = loadProgram("droplet.vert", "droplet.frag", all);
	shade_ = loadProgram("fullscreen.vert", "shade.frag", all);
	depth_ = loadProgram("depth.vert", "depth.frag", all);
	particle_ = loadProgram("particula.vert", "particula.frag", all);
	wet_ = loadProgram("fullscreen.vert", "mojado.frag", all);
	glGenTextures(1, &noiseTex_); glActiveTexture(GL_TEXTURE4); glBindTexture(GL_TEXTURE_2D, noiseTex_); glActiveTexture(GL_TEXTURE0);
	glBindTexture(GL_TEXTURE_2D, noiseTex_);
	glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, kCloudAtlasW, kCloudAtlasH, 0, GL_RGBA, GL_UNSIGNED_BYTE, cloudNoiseAtlas().data());
	for (GLenum f : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, f, GL_LINEAR);
	glGenVertexArrays(1, &empty_);
	glGenFramebuffers(1, &shadowFbo_); glGenTextures(1, &shadowTex_);
	glBindTexture(GL_TEXTURE_2D, shadowTex_);
	glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, 2048, 2048, 0, GL_DEPTH_COMPONENT, GL_FLOAT, nullptr);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_MODE, GL_COMPARE_REF_TO_TEXTURE);
	glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo_);
	glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, shadowTex_, 0);
	glDrawBuffer(GL_NONE); glReadBuffer(GL_NONE);
	float y = -1.05f;
	std::vector<Vec3> q{{-10, y, -10}, {0, 1, 0}, {10, y, -10}, {0, 1, 0}, {-10, y, 10}, {0, 1, 0}, {10, y, 10}, {0, 1, 0}};
	upload(floorMesh_, q.data(), q.size() * sizeof(Vec3), 24, {0, 2, 1, 1, 2, 3}, false);
	setObject(makeShape(Shape::Sphere));
	const Vec3 qv[] = {{-0.5f, -0.5f, 0}, {}, {0.5f, -0.5f, 0}, {}, {-0.5f, 0.5f, 0}, {}, {0.5f, 0.5f, 0}, {}};
	upload(quad_, qv, sizeof qv, 24, {0, 1, 2, 1, 3, 2}, false);
	buildScene();
}

// Aurora, arcoiris, tornado, rayo y niebla del cielo. Sin clima, todo a cero.
void Renderer::setWeather(Program& p, const Weather* w, const ParamSet& sky) {
	const float k = w ? w->strength() : 0; if (k <= 0) { for (const char* n : {"arcoiris", "aurora", "tornado", "niebla_cielo", "destello"}) p.set(n, 0.f); return; }
	auto& m = w->main; const float day = smoothstepf(-0.1f, 0.15f, std::sin(sky.f("sun_elevation") * kPi / 180));
	for (const char* n : {"arcoiris", "aurora", "tornado"}) p.set(n, m.f(n) * k);
	for (const char* n : {"aurora_color_a", "aurora_color_b", "rayos_color"}) p.set(n, color(m.at(n)));
	const float lum = 0.12f + 0.88f * day;
	p.set("tornado_claro", color(m.at("nubes_color_luz")) * (0.6f * lum)); p.set("tornado_oscuro", color(m.at("nubes_color_sombra")) * (0.4f * lum)); p.set("tornado_azimut", m.f("tornado_azimut"));
	p.set("niebla_color", color(m.at("niebla_color")) * lum); p.set("niebla_cielo", m.f("niebla_activa") > 0.5f ? m.f("niebla_cielo") * k : 0.f);
	p.set("fase_cielo", w->skyPhase); p.set("destello", w->flash); p.set("rayo_azimut", w->boltAzimuth); p.set("rayo_semilla", w->boltSeed);
}

void Renderer::upload(Gpu& g, const void* v, size_t bytes, int stride, const std::vector<uint32_t>& idx, bool color) {
	if (!g.vao) { glGenVertexArrays(1, &g.vao); glGenBuffers(1, &g.vbo); glGenBuffers(1, &g.ibo); }
	glBindVertexArray(g.vao);
	glBindBuffer(GL_ARRAY_BUFFER, g.vbo); glBufferData(GL_ARRAY_BUFFER, bytes, v, GL_DYNAMIC_DRAW);
	glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, g.ibo); glBufferData(GL_ELEMENT_ARRAY_BUFFER, idx.size() * 4, idx.data(), GL_DYNAMIC_DRAW);
	for (int i = 0; i < (color ? 3 : 2); i++) { glEnableVertexAttribArray(i); glVertexAttribPointer(i, i == 2 ? 4 : 3, GL_FLOAT, GL_FALSE, stride, (void*)(size_t)(i * 12)); }
	g.count = (GLsizei)idx.size();
	glBindVertexArray(0);
}
void Renderer::setObject(const Mesh& m) {
	std::vector<Vec3> v; v.reserve(m.pos.size() * 2);
	for (size_t i = 0; i < m.pos.size(); i++) { v.push_back(m.pos[i]); v.push_back(m.nrm[i]); }
	upload(obj_, v.data(), v.size() * sizeof(Vec3), 24, m.index, false);
}

namespace {
struct Vtx { Vec3 p, n; float r, g, b, kind; };
struct Builder {
	std::vector<Vtx> v; std::vector<uint32_t> i;
	void add(const Mesh& m, Vec3 at, Vec3 scale, Vec3 col, float kind, float turn = 0) {
		uint32_t base = (uint32_t)v.size(); float c = std::cos(turn), s = std::sin(turn);
		for (size_t k = 0; k < m.pos.size(); k++) {
			Vec3 p = m.pos[k] * scale, n = normalize({m.nrm[k].x / scale.x, m.nrm[k].y / scale.y, m.nrm[k].z / scale.z});
			v.push_back({Vec3{p.x * c + p.z * s, p.y, p.z * c - p.x * s} + at, {n.x * c + n.z * s, n.y, n.z * c - n.x * s}, col.x, col.y, col.z, kind});
		}
		for (uint32_t k : m.index) i.push_back(base + k);
	}
};
float h1(float n) { float s = std::sin(n * 91.345f) * 47453.5453f; return s - std::floor(s); }
Mesh rock(int seed) {
	Mesh m = makeShape(Shape::Sphere);
	for (auto& p : m.pos) {
		float a = seed * 3.1f, d = 0.8f + 0.16f * std::sin(p.x * 1.9f + a) * std::cos(p.z * 2.3f + a * 2) + 0.07f * std::sin(p.y * 3.1f + p.x * 2.4f + a) + 0.025f * std::sin(p.z * 8 + p.y * 6 + a);
		p = p * d;
	}
	std::vector<Vec3> n(m.pos.size());
	for (size_t t = 0; t < m.index.size(); t += 3) { Vec3 f = cross(m.pos[m.index[t + 1]] - m.pos[m.index[t]], m.pos[m.index[t + 2]] - m.pos[m.index[t]]); for (int k = 0; k < 3; k++) n[m.index[t + k]] = n[m.index[t + k]] + f; }
	for (int r = 0; r <= 64; r++) { Vec3 e = n[r * 97] + n[r * 97 + 96]; n[r * 97] = n[r * 97 + 96] = e; }   // costura
	for (size_t k = 0; k < n.size(); k++) m.nrm[k] = normalize(n[k]);
	return m;
}
Mesh cylinder() {
	Mesh m; const int n = 28;
	for (int j = 0; j < 2; j++) for (int k = 0; k <= n; k++) { float a = k * 2 * kPi / n; m.pos.push_back({std::cos(a), j ? 1.f : -1.f, std::sin(a)}); m.nrm.push_back({std::cos(a), 0, std::sin(a)}); }
	for (uint32_t k = 0; k < (uint32_t)n; k++) for (uint32_t i : {k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2}) m.index.push_back(i);
	for (float y : {-1.f, 1.f}) { uint32_t c = (uint32_t)m.pos.size(); m.pos.push_back({0, y, 0}); m.nrm.push_back({0, y, 0});
		for (int k = 0; k <= n; k++) { float a = k * 2 * kPi / n; m.pos.push_back({std::cos(a), y, std::sin(a)}); m.nrm.push_back({0, y, 0}); }
		for (uint32_t k = 1; k <= (uint32_t)n; k++) { m.index.push_back(c); m.index.push_back(y > 0 ? c + k + 1 : c + k); m.index.push_back(y > 0 ? c + k : c + k + 1); } }
	return m;
}
// Rejilla muy fina cerca y gruesa lejos, hasta el horizonte
float graded(int k, int n, float near) { float u = 2.f * k / n - 1; return near * u + (600 - near) * u * u * u * u * u; }
}

void Renderer::buildScene() {
	Builder b; const int n = 280;
	for (int z = 0; z <= n; z++) for (int x = 0; x <= n; x++) {
		float px = graded(x, n, 40), pz = graded(z, n, 40), e = 0.15f, h = seabed(px, pz), grass = smoothstepf(1.7f, 2.8f, h + 0.5f * std::sin(px * 0.9f) * std::sin(pz * 0.7f));
		Vec3 nr = normalize({seabed(px - e, pz) - seabed(px + e, pz), 2 * e, seabed(px, pz - e) - seabed(px, pz + e)});
		Vec3 c = Vec3{0.62f, 0.5f, 0.34f} * (1 - grass) + Vec3{0.12f, 0.2f, 0.05f} * grass;
		b.v.push_back({{px, h, pz}, nr, c.x, c.y, c.z, 0});
	}
	for (uint32_t z = 0; z < (uint32_t)n; z++) for (uint32_t x = 0; x < (uint32_t)n; x++) { uint32_t a = z * (n + 1) + x, d = a + n + 1; for (uint32_t i : {a, d, a + 1, a + 1, d, d + 1}) b.i.push_back(i); }
	Mesh rocks[3] = {rock(1), rock(2), rock(5)}, cube = makeShape(Shape::Cube), cyl = cylinder();
	const float rk[][3] = {{7.5f, -2, 1.7f}, {9.6f, -3.6f, 1.1f}, {6.2f, -4.4f, 0.8f}, {-10, 0.5f, 1.5f}, {-12, -2.4f, 2.1f}, {12.5f, -9, 2.8f}, {2.5f, -7.5f, 0.7f}, {-2.5f, -10, 1.2f}, {0.5f, -13, 1.6f}, {15, -1, 0.9f}, {4, 2.2f, 0.45f}, {-15, -13, 3}, {22, -18, 4.5f}, {-26, -24, 5}, {8, -17, 2}};
	int k = 0;
	for (auto& r : rk) { float t = h1((float)++k); b.add(rocks[k % 3], {r[0], seabed(r[0], r[1]) + r[2] * 0.25f, r[1]}, {r[2] * 1.2f, r[2] * (0.75f + 0.4f * t), r[2]}, Vec3{0.2f, 0.185f, 0.17f} * (0.8f + 0.4f * t), 1, t * 6); }
	// muelle de madera
	Vec3 wood{0.32f, 0.2f, 0.11f};
	for (int j = 0; j < 7; j++) for (float side : {-0.8f, 0.8f}) { float x = -5.f + side, z = 3.f - j * 2.f; float y = seabed(x, z); b.add(cyl, {x, (y + 1.1f) * 0.5f - 0.2f, z}, {0.13f, (1.1f - y) * 0.5f + 0.2f, 0.13f}, wood * 0.8f, 3); }
	for (int j = 0; j < 38; j++) b.add(cube, {-5, 0.92f, 4.f - j * 0.36f}, {1.2f, 0.05f, 0.18f}, wood * (0.8f + 0.5f * h1(j + 40.f)), 3);
	// ruinas sumergidas
	Vec3 marble{0.55f, 0.53f, 0.47f};
	for (int j = 0; j < 6; j++) { float x = -1.5f + (j % 3) * 3.2f, z = -15.f - (j / 3) * 3.6f, y = seabed(x, z), hh = j == 4 ? 0.8f : 1.7f + 0.5f * h1(j + 3.f); b.add(cyl, {x, y + hh, z}, {0.42f, hh, 0.42f}, marble, 1); b.add(cube, {x, y + 0.12f, z}, {0.75f, 0.2f, 0.75f}, marble, 1); if (j != 4) b.add(cube, {x, y + hh * 2, z}, {0.68f, 0.16f, 0.68f}, marble, 1); }
	upload(bed_, b.v.data(), b.v.size() * sizeof(Vtx), sizeof(Vtx), b.i, true);

	for (bool low : {false, true}) {
		Builder w; int m = low ? 170 : 400; float near = low ? 90.f : 22.f;
		for (int z = 0; z <= m; z++) for (int x = 0; x <= m; x++) w.v.push_back({{graded(x, m, near), 0, graded(z, m, near) - 3}, {0, 1, 0}, 0, 0, 0, 0});
		for (uint32_t z = 0; z < (uint32_t)m; z++) for (uint32_t x = 0; x < (uint32_t)m; x++) { uint32_t a = z * (m + 1) + x, d = a + m + 1; for (uint32_t i : {a, d, a + 1, a + 1, d, d + 1}) w.i.push_back(i); }
		upload(low ? waterLow_ : water_g_, w.v.data(), w.v.size() * sizeof(Vtx), sizeof(Vtx), w.i, true);
	}
	Builder dr;   // 16 ondas x 48 gotas, cada una un cuadrado
	for (uint32_t k = 0; k < 16 * 48; k++) { uint32_t a = (uint32_t)dr.v.size(); for (int c = 0; c < 4; c++) dr.v.push_back({{c & 1 ? 1.f : -1.f, c & 2 ? 1.f : -1.f, (float)k}, {0, 1, 0}, 0, 0, 0, 0}); for (uint32_t i : {a, a + 1, a + 2, a + 1, a + 3, a + 2}) dr.i.push_back(i); }
	upload(droplets_, dr.v.data(), dr.v.size() * sizeof(Vtx), sizeof(Vtx), dr.i, true);
	// objetos que flotan: pelota, caja, boya y barril
	Builder f[4];
	f[0].add(makeShape(Shape::Sphere), {}, {0.42f, 0.42f, 0.42f}, {1, 1, 1}, 2);
	for (auto& v : f[0].v) { int s = (int)std::floor((std::atan2(v.p.z, v.p.x) / kPi + 1) * 3); const Vec3 c[3] = {{0.85f, 0.08f, 0.06f}, {0.85f, 0.85f, 0.82f}, {0.05f, 0.22f, 0.7f}}; Vec3 q = c[((s % 3) + 3) % 3]; v.r = q.x; v.g = q.y; v.b = q.z; }
	f[1].add(cube, {}, {0.5f, 0.5f, 0.5f}, wood * 1.5f, 3); for (float y : {-0.36f, 0.36f}) f[1].add(cube, {0, y, 0}, {0.54f, 0.08f, 0.54f}, wood * 0.9f, 3);
	f[2].add(cyl, {0, -0.1f, 0}, {0.5f, 0.22f, 0.5f}, {0.8f, 0.12f, 0.04f}, 2); f[2].add(cyl, {0, 0.5f, 0}, {0.2f, 0.45f, 0.2f}, {0.85f, 0.85f, 0.82f}, 2); f[2].add(makeShape(Shape::Sphere), {0, 1.05f, 0}, {0.17f, 0.17f, 0.17f}, {0.9f, 0.6f, 0.05f}, 2);
	f[3].add(cyl, {}, {0.36f, 0.5f, 0.36f}, wood * 1.2f, 3); for (float y : {-0.32f, 0.32f}) f[3].add(cyl, {0, y, 0}, {0.38f, 0.04f, 0.38f}, {0.12f, 0.12f, 0.13f}, 2);
	for (int j = 0; j < 4; j++) upload(floats_[j], f[j].v.data(), f[j].v.size() * sizeof(Vtx), sizeof(Vtx), f[j].i, true);
}
static Mat4 floaterMatrix(const Floater& f) {
	Vec3 fw{std::sin(f.yaw), 0, std::cos(f.yaw)}, x = normalize(cross(f.up, fw)), z = cross(x, f.up); Mat4 m;
	const Vec3 c[4] = {x, f.up, z, f.pos}; for (int i = 0; i < 4; i++) { m.m[i * 4] = c[i].x; m.m[i * 4 + 1] = c[i].y; m.m[i * 4 + 2] = c[i].z; }
	return m;
}

static void drawFull(GLuint vao) { glBindVertexArray(vao); glDrawArrays(GL_TRIANGLES, 0, 3); }

void Renderer::render(const View& v, const ParamSet& sky, const ParamSet& surf, const ParamSet& water) {
	SunInfo sun = computeSun(sky);
	const Weather* wx = v.weather && v.weather->strength() > 0 && !v.object ? v.weather : nullptr; const float wk = wx ? wx->strength() : 0, flash = wx ? wx->flash : 0;
	const Vec3 bolt = wx ? color(wx->main.at("rayos_color")) * flash : Vec3{};
	Vec3 skySun = dirFrom(sky.f("sun_elevation"), sky.f("sun_azimuth"));
	int steps = (int)sky.f("cloud_steps");
	hdr_.resize(v.w, v.h, GL_RGBA16F, true); ldr_.resize(v.w, v.h, GL_RGBA8, false); if (v.scene) copy_.resize(v.w, v.h, GL_RGBA16F, true);
	const bool sharp = sky.f("cloud_hd") > 0.5f; int div = sharp ? 1 : 2;
	half_.resize(v.w / div, v.h / div, GL_RGBA16F, false);
	env_.resize(256, 128, GL_RGBA16F, false, true);
	glDisable(GL_BLEND); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_SCISSOR_TEST);

	// Cielo en 360 para reflejos y luz ambiente (cada pocos fotogramas)
	if (frame_++ % 6 == 0) {
		env_.bind(); equi_.use(); equi_.set(sky); equi_.set("cloud_noise", 4); equi_.set("u_sun", skySun); equi_.set("u_time", v.time); equi_.set("u_steps", std::min(steps, 20)); equi_.set("u_discs", 0.f); setWeather(equi_, v.weather, sky); if (v.weather) equi_.set("destello", 0.f);
		drawFull(empty_);
		glBindTexture(GL_TEXTURE_2D, env_.tex); glGenerateMipmap(GL_TEXTURE_2D);
		float px[8 * 4 * 4]; glGetTexImage(GL_TEXTURE_2D, 5, GL_RGBA, GL_FLOAT, px); skyTop_ = skyLow_ = {};   // 8 x 4: filas 2 y 3 = medio cielo de arriba
		for (int i = 0; i < 8; i++) { const float *a = px + (24 + i) * 4, *b = px + (16 + i) * 4; skyTop_ = skyTop_ + Vec3{a[0], a[1], a[2]} * 0.125f; skyLow_ = skyLow_ + Vec3{b[0], b[1], b[2]} * 0.125f; }
	}
	Vec3 eye = v.cam.eye(), f = v.cam.forward();
	float aspect = v.w / float(std::max(v.h, 1)), th = std::tan(v.cam.fov * kPi / 360);
	Vec3 right = normalize(cross(f, {0, 1, 0})), up = cross(right, f);
	Mat4 vp = Mat4::perspective(v.cam.fov * kPi / 180, aspect, 0.05f, 1500) * Mat4::lookAt(eye, eye + f, {0, 1, 0});

	// Sombras
	float rad = v.scene ? 24.f : 3.f; Vec3 mid{0, 0, v.scene ? -6.f : 0.f};
	Mat4 svp = Mat4::ortho(rad, rad, 0.1f, rad * 4) * Mat4::lookAt(mid + sun.dir * (rad * 2), mid, std::fabs(sun.dir.y) > 0.99f ? Vec3{1, 0, 0} : Vec3{0, 1, 0});
	glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo_); glViewport(0, 0, 2048, 2048);
	glEnable(GL_DEPTH_TEST); glDepthMask(GL_TRUE); glClear(GL_DEPTH_BUFFER_BIT);
	glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(2, 2);
	depth_.use(); depth_.set("u_vp", svp); depth_.set("u_model", Mat4{});
	auto draw = [](const Gpu& g) { if (g.count) { glBindVertexArray(g.vao); glDrawElements(GL_TRIANGLES, g.count, GL_UNSIGNED_INT, nullptr); } };
	auto floaters = [&](Program& p) { if (v.floaters) for (size_t i = 0; i < v.floaters->size() && i < 4; i++) { p.set("u_model", floaterMatrix((*v.floaters)[i])); draw(floats_[i]); } };
	if (v.scene) { draw(bed_); floaters(depth_); }
	if (v.object && surf.f("transparency") < 0.5f) draw(obj_);
	glDisable(GL_POLYGON_OFFSET_FILL);
	// Alturas vistas desde arriba, alrededor de la camara: donde choca la lluvia y donde no nieva
	float map[4] = {0, 0, 0, 0};
	if (wx && v.scene) {
		float area = 40; for (auto& l : wx->layers) if (l.f("activa") > 0.5f && l.f("choca") > 0.5f) area = std::max(area, l.f("area"));
		area += 4; float cell = area / 1024, x = std::round(eye.x / cell) * cell, z = std::round(eye.z / cell) * cell;
		map[0] = x; map[1] = z; map[2] = area; map[3] = -100;
		tops_.resize(1024, 1024, GL_RGBA8, true); tops_.bind(); glClear(GL_DEPTH_BUFFER_BIT);
		depth_.set("u_vp", Mat4::ortho(area / 2, area / 2, 0.f, 200) * Mat4::lookAt({x, 100, z}, {x, 0, z}, {0, 0, -1})); depth_.set("u_model", Mat4{}); draw(bed_); floaters(depth_);
	}
	glDisable(GL_DEPTH_TEST);

	auto camera = [&](Program& p) { p.set("u_right", right * (th * aspect)); p.set("u_up", up * th); p.set("u_fwd", f); p.set("u_sun", skySun); p.set("u_time", v.time); };
	half_.bind(); clouds_.use(); clouds_.set(sky); clouds_.set("cloud_noise", 4); camera(clouds_); clouds_.set("u_steps", steps); drawFull(empty_);

	hdr_.bind(); glClear(GL_DEPTH_BUFFER_BIT);
	glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, half_.tex);
	sky_.use(); sky_.set(sky); sky_.set("cloud_noise", 4); camera(sky_); sky_.set("u_clouds", 0); sky_.set("u_soften", sharp ? 0.f : 0.75f); setWeather(sky_, wx, sky); drawFull(empty_);

	glEnable(GL_DEPTH_TEST);
	glBindTexture(GL_TEXTURE_2D, env_.tex);
	glActiveTexture(GL_TEXTURE1); glBindTexture(GL_TEXTURE_2D, shadowTex_); glActiveTexture(GL_TEXTURE0);
	auto lit = [&](Program& p) {
		p.use(); p.set("u_vp", vp); p.set("u_env", 0); p.set("u_shadow", 1); p.set("u_shadowVP", svp); p.set("u_eye", eye); p.set("u_sun", sun.dir); p.set("u_light", sun.light);
		p.set("u_time", v.time); p.set("u_ambient", sky.f("ambient_energy")); p.set("u_fog", v.scene ? sky.f("fog_density") : 0.f); p.set("u_shadowBias", v.scene ? 0.4f : 0.1f);
		const bool low = wx && v.scene && wx->main.f("niebla_activa") > 0.5f && wx->main.f("niebla_densidad_altura") > 0; Vec3 lc = low ? color(wx->main.at("niebla_color")) * (0.12f + 0.88f * smoothstepf(-0.1f, 0.15f, skySun.y)) : Vec3{};
		glUniform4f(p.at("u_lowFog"), lc.x, lc.y, lc.z, low ? wx->main.f("niebla_densidad_altura") * wk : 0.f); p.set("u_lowFogY", low ? wx->main.f("niebla_altura") : -1000.f); if (flash > 0) p.set("u_light", sun.light + bolt * 0.35f);
	};
	if (v.scene) { lit(scene_); scene_.set("u_model", Mat4{}); draw(bed_); floaters(scene_); }
	if (v.object) {
		if (!v.plain) { glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA); lit(floor_); draw(floorMesh_); }
		const bool clear = surf.f("transparency") > 0; if (clear) { glEnable(GL_BLEND); glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA); } else glDisable(GL_BLEND);
		glEnable(GL_CULL_FACE);
		lit(object_); object_.set(surf); object_.set("u_grow", 0.f); draw(obj_);
		if (surf.f("outline_width") > 0) {
			glCullFace(GL_FRONT); outline_.use(); outline_.set(surf); outline_.set("u_vp", vp); outline_.set("u_time", v.time); outline_.set("u_grow", surf.f("outline_width")); outline_.set("u_color", color(surf.at("outline_color")));
			draw(obj_); glCullFace(GL_BACK);
		}
		glDisable(GL_CULL_FACE);
		glDisable(GL_BLEND);
	}
	if (v.scene) {
		Mat4 inv = inverse(vp);
		// El agua lee una copia de lo ya dibujado para refractarlo y saber cuanto fondo hay
		auto copyScene = [&] {
			glBindFramebuffer(GL_READ_FRAMEBUFFER, hdr_.fbo); glBindFramebuffer(GL_DRAW_FRAMEBUFFER, copy_.fbo);
			glBlitFramebuffer(0, 0, v.w, v.h, 0, 0, v.w, v.h, GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT, GL_NEAREST);
			hdr_.bind(); glActiveTexture(GL_TEXTURE2); glBindTexture(GL_TEXTURE_2D, copy_.tex); glActiveTexture(GL_TEXTURE3); glBindTexture(GL_TEXTURE_2D, copy_.depth); glActiveTexture(GL_TEXTURE0);
		};
		auto wet = [&](Program& p) {
			lit(p); p.set(water); p.set("u_scene", 2); p.set("u_sceneDepth", 3); p.set("u_invVP", inv);
			float d[64] = {}; if (v.surface) for (int i = 0; i < 16; i++) { auto& q = v.surface->drops[i]; d[i * 4] = q.x; d[i * 4 + 1] = q.z; d[i * 4 + 2] = q.start; d[i * 4 + 3] = q.power; }
			glUniform4fv(p.at("drops[0]"), 16, d);
		};
		if (wx && (wx->main.f("nieve_suelo") > 0 || wx->main.f("humedad") > 0)) {
			copyScene(); glDisable(GL_DEPTH_TEST); glEnable(GL_BLEND); glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA); wet_.use(); auto& m = wx->main; const bool fog = m.f("niebla_activa") > 0.5f;
			wet_.set("u_sceneDepth", 3); wet_.set("u_invVP", inv); wet_.set("u_eye", eye); wet_.set("sol", sun.dir); wet_.set("luz_sol", sun.light); wet_.set("rayo", Vec3{0.3f, 0.9f, 0.3f}); wet_.set("luz_rayo", bolt * 0.35f); wet_.set("luz_ambiente", skyTop_ * (1.2f * sky.f("ambient_energy")));
			wet_.set("niebla", skyLow_); wet_.set("densidad", sky.f("fog_density")); wet_.set("altura", m.f("niebla_altura")); wet_.set("densidad_altura", fog ? m.f("niebla_densidad_altura") * wk : 0.f);
			wet_.set("nieve_suelo", m.f("nieve_suelo") * wk); wet_.set("nieve_color", color(m.at("nieve_color"))); wet_.set("humedad", m.f("humedad") * wk); wet_.set("charcos", m.f("charcos") * wk); wet_.set("reflejo_bajo", skyLow_); wet_.set("reflejo_alto", skyTop_);
			glActiveTexture(GL_TEXTURE5); glBindTexture(GL_TEXTURE_2D, tops_.depth); glActiveTexture(GL_TEXTURE0); wet_.set("mapa_alturas", 5); glUniform4fv(wet_.at("mapa"), 1, map); drawFull(empty_);
			glDisable(GL_BLEND); glEnable(GL_DEPTH_TEST);
		}
		copyScene(); wet(water_); draw(water.f("low_poly") > 0.001f ? waterLow_ : water_g_);
		if (v.surface && water.f("splash_drops") > 0) { glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA); glDepthMask(GL_FALSE); wet(droplet_); draw(droplets_); glDepthMask(GL_TRUE); glDisable(GL_BLEND); }
		if (sky.f("cloud_shadow") > 0) {
			copyScene(); glDisable(GL_DEPTH_TEST); glEnable(GL_BLEND); glBlendFunc(GL_ZERO, GL_SRC_COLOR);
			shade_.use(); shade_.set(sky); shade_.set("cloud_noise", 4); shade_.set("u_sceneDepth", 3); shade_.set("u_invVP", inv); shade_.set("u_eye", eye); shade_.set("u_sun", skySun); shade_.set("u_time", v.time);
			drawFull(empty_); glDisable(GL_BLEND); glEnable(GL_DEPTH_TEST);
		}
		if (v.surface && eye.y < v.surface->height(water, eye.x, eye.z, v.time) + 0.2f) {
			copyScene(); glDisable(GL_DEPTH_TEST); wet(under_); drawFull(empty_);
		}
	}
	if (wx && (!v.scene || !v.surface || eye.y > v.surface->height(water, eye.x, eye.z, v.time))) {   // bajo el agua no llueve
		glEnable(GL_DEPTH_TEST); glDepthMask(GL_FALSE); glEnable(GL_BLEND); particle_.use(); auto& p = particle_;
		p.set("u_vp", vp); p.set("u_eye", eye); p.set("u_dx", right); p.set("u_dy", up); p.set("u_pixel", 2 * th / std::max(v.h, 1)); glActiveTexture(GL_TEXTURE5); glBindTexture(GL_TEXTURE_2D, tops_.depth); glActiveTexture(GL_TEXTURE0); p.set("mapa_alturas", 5);
		p.set("luz", (skyTop_ + skyLow_) * (0.6f * sky.f("ambient_energy")) + sun.light * 0.2f + bolt * 0.15f); glBindVertexArray(quad_.vao);
		for (int i = 0; i < Weather::kLayers; i++) {
			auto& l = wx->layers[i]; auto& q = wx->motion[i]; if (l.f("activa") < 0.5f) continue;
			const bool hit = l.f("choca") > 0.5f && map[2] > 0; const float none[4] = {0, 0, 0, 0}; glUniform4fv(p.at("mapa"), 1, hit ? map : none);
			p.set("caja", Vec3{l.f("area"), l.f("altura"), l.f("area")}); p.set("desplazamiento", q.offset); p.set("velocidad_total", q.velocity); p.set("fase_vaiven", q.sway); p.set("fase_giro", q.spin); p.set("fase_parpadeo", q.blink); p.set("fase_salpicadura", q.splash); p.set("forma", (int)l.f("forma"));
			for (const char* n : {"variacion_velocidad", "vaiven", "volteo", "tamano", "variacion_tamano", "estiramiento", "suavidad", "opacidad", "brillo", "parpadeo", "salpicadura_tamano"}) p.set(n, l.f(n));
			p.set("color_a", color(l.at("color_a"))); p.set("color_b", color(l.at("color_b")));
			glBlendFunc(GL_SRC_ALPHA, l.f("aditivo") > 0.5f ? GL_ONE : GL_ONE_MINUS_SRC_ALPHA);
			p.set("u_splash", 0.f); glDrawElementsInstanced(GL_TRIANGLES, 6, GL_UNSIGNED_INT, nullptr, (int)(l.f("densidad") * wk));
			if (hit && l.f("salpicaduras") > 0) { p.set("u_splash", 1.f); glDrawElementsInstanced(GL_TRIANGLES, 6, GL_UNSIGNED_INT, nullptr, (int)(l.f("salpicaduras") * wk)); }
		}
		glDisable(GL_BLEND); glDepthMask(GL_TRUE);
	}
	glDisable(GL_DEPTH_TEST);
	ldr_.bind(); glBindTexture(GL_TEXTURE_2D, hdr_.tex);
	tone_.use(); tone_.set("u_hdr", 0); tone_.set("u_exposure", sky.f("exposure")); drawFull(empty_);
	glBindVertexArray(0); glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

std::vector<float> Renderer::panorama(const ParamSet& sky, int w, int h, float time, bool sunDisc, const Weather* weather) {
	pano_.resize(w, h, GL_RGBA32F, false); pano_.bind();
	glDisable(GL_BLEND); glDisable(GL_DEPTH_TEST);
	equi_.use(); equi_.set(sky); equi_.set("cloud_noise", 4); equi_.set("u_sun", dirFrom(sky.f("sun_elevation"), sky.f("sun_azimuth"))); equi_.set("u_time", time); equi_.set("u_steps", 64); equi_.set("u_discs", sunDisc ? 1.f : 0.f); setWeather(equi_, weather, sky); equi_.set("destello", 0.f);
	// por franjas, para que una tarjeta lenta no se bloquee
	glEnable(GL_SCISSOR_TEST);
	for (int y = 0; y < h; y += 64) { glScissor(0, y, w, 64); drawFull(empty_); glFinish(); }
	glDisable(GL_SCISSOR_TEST);
	std::vector<float> px(w * h * 3), flip(w * h * 3);
	glPixelStorei(GL_PACK_ALIGNMENT, 1); glReadPixels(0, 0, w, h, GL_RGB, GL_FLOAT, px.data());
	for (int y = 0; y < h; y++) std::memcpy(&flip[y * w * 3], &px[(h - 1 - y) * w * 3], w * 3 * sizeof(float));
	glBindFramebuffer(GL_FRAMEBUFFER, 0);
	return flip;
}
std::vector<unsigned char> Renderer::readOutput() {
	int w = ldr_.w, h = ldr_.h; std::vector<unsigned char> px(w * h * 3), flip(w * h * 3);
	glBindFramebuffer(GL_FRAMEBUFFER, ldr_.fbo); glPixelStorei(GL_PACK_ALIGNMENT, 1); glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, px.data());
	for (int y = 0; y < h; y++) std::memcpy(&flip[y * w * 3], &px[(h - 1 - y) * w * 3], w * 3);
	glBindFramebuffer(GL_FRAMEBUFFER, 0);
	return flip;
}
Vec3 Renderer::ambient(const ParamSet& sky, const Weather* weather) {
	// igual que ambient_light(vec3(0,1,0)) en lighting.glsl, promediando el cielo
	auto px = panorama(sky, 64, 32, 0, false, weather); Vec3 s; float w = 0;
	for (int y = 0; y < 16; y++) for (int x = 0; x < 64; x++) { float k = std::sin((y + 0.5f) / 32 * kPi); const float* p = &px[(y * 64 + x) * 3]; s = s + Vec3{p[0], p[1], p[2]} * k; w += k; }
	return s * (1.2f / w * sky.f("ambient_energy"));
}
