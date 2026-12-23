#include "renderer.h"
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
	terrain_ = loadProgram("terrain.vert", "terrain.frag", all);
	water_ = loadProgram("water.vert", "water.frag", all);
	depth_ = loadProgram("depth.vert", "depth.frag", all);
	mist_ = loadProgram("mist.vert", "mist.frag", all);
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
}

void Renderer::upload(Gpu& g, const void* v, size_t bytes, int stride, const std::vector<uint32_t>& idx, bool flow) {
	if (!g.vao) { glGenVertexArrays(1, &g.vao); glGenBuffers(1, &g.vbo); glGenBuffers(1, &g.ibo); }
	glBindVertexArray(g.vao);
	glBindBuffer(GL_ARRAY_BUFFER, g.vbo); glBufferData(GL_ARRAY_BUFFER, bytes, v, GL_DYNAMIC_DRAW);
	glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, g.ibo); glBufferData(GL_ELEMENT_ARRAY_BUFFER, idx.size() * 4, idx.data(), GL_DYNAMIC_DRAW);
	for (int i = 0; i < (flow ? 3 : 2); i++) { glEnableVertexAttribArray(i); glVertexAttribPointer(i, i == 2 ? 4 : 3, GL_FLOAT, GL_FALSE, stride, (void*)(size_t)(i * 12)); }
	g.count = (GLsizei)idx.size();
	glBindVertexArray(0);
}
void Renderer::setObject(const Mesh& m) {
	std::vector<Vec3> v; v.reserve(m.pos.size() * 2);
	for (size_t i = 0; i < m.pos.size(); i++) { v.push_back(m.pos[i]); v.push_back(m.nrm[i]); }
	upload(obj_, v.data(), v.size() * sizeof(Vec3), 24, m.index, false);
}
void Renderer::setTerrain(const WaterSim& s) {
	const int N = s.N; float dx = s.cell();
	std::vector<WaterVertex> v(N * N); std::vector<uint32_t> idx; idx.reserve((N - 1) * (N - 1) * 6);
	terHeight_ = 1;
	for (int z = 0; z < N; z++) for (int x = 0; x < N; x++) {
		int i = s.idx(x, z), l = s.idx(std::max(x - 1, 0), z), r = s.idx(std::min(x + 1, N - 1), z), t = s.idx(x, std::max(z - 1, 0)), b = s.idx(x, std::min(z + 1, N - 1));
		float wet = 0;
		for (int k : {i, l, r, t, b}) wet = std::max(wet, smoothstepf(0.01f, 0.15f, s.depth[k]));
		v[i] = {{s.worldX(x), s.ground[i], s.worldX(z)}, normalize({(s.ground[l] - s.ground[r]) / (2 * dx), 1, (s.ground[t] - s.ground[b]) / (2 * dx)}), 0, 0, 0, wet};
		terHeight_ = std::max(terHeight_, s.ground[i]);
	}
	for (int z = 0; z < N - 1; z++) for (int x = 0; x < N - 1; x++) { uint32_t a = s.idx(x, z), b = a + 1, c = a + N, d = c + 1; for (uint32_t i : {a, c, b, b, c, d}) idx.push_back(i); }
	terSize_ = s.size;
	upload(ter_, v.data(), v.size() * sizeof(WaterVertex), sizeof(WaterVertex), idx, true);
}
void Renderer::setWater(const WaterMesh& m) {
	upload(wat_, m.verts.data(), m.verts.size() * sizeof(WaterVertex), sizeof(WaterVertex), m.index, true);
	mistPos_ = m.mist; mistPower_ = m.mistPower;
}

static void drawFull(GLuint vao) { glBindVertexArray(vao); glDrawArrays(GL_TRIANGLES, 0, 3); }

void Renderer::render(const View& v, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, float snowLine) {
	SunInfo sun = computeSun(sky);
	Vec3 skySun = dirFrom(sky.f("sun_elevation"), sky.f("sun_azimuth"));
	int steps = (int)sky.f("cloud_steps");
	hdr_.resize(v.w, v.h, GL_RGBA16F, true); ldr_.resize(v.w, v.h, GL_RGBA8, false);
	int div = v.half ? 2 : 1;
	half_.resize(v.w / div, v.h / div, GL_RGBA16F, false);
	env_.resize(256, 128, GL_RGBA16F, false, true);
	glDisable(GL_BLEND); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_SCISSOR_TEST);

	// Cielo en 360 para reflejos y luz ambiente (cada pocos fotogramas)
	if (frame_++ % 6 == 0) {
		env_.bind(); equi_.use(); equi_.set(sky); equi_.set("u_sun", skySun); equi_.set("u_time", v.time); equi_.set("u_steps", std::min(steps, 20)); equi_.set("u_discs", 0.f);
		drawFull(empty_);
		glBindTexture(GL_TEXTURE_2D, env_.tex); glGenerateMipmap(GL_TEXTURE_2D);
	}
	Vec3 eye = v.cam.eye(), f = v.cam.forward();
	float aspect = v.w / float(std::max(v.h, 1)), th = std::tan(v.cam.fov * kPi / 360);
	Vec3 right = normalize(cross(f, {0, 1, 0})), up = cross(right, f);
	Mat4 vp = Mat4::perspective(v.cam.fov * kPi / 180, aspect, 0.05f, 2000) * Mat4::lookAt(eye, eye + f, {0, 1, 0});

	// Sombras
	float rad = v.terrain ? terSize_ * 0.75f : 3.f; Vec3 mid{0, v.terrain ? terHeight_ * 0.4f : 0, 0};
	Mat4 svp = Mat4::ortho(rad, rad, 0.1f, rad * 4) * Mat4::lookAt(mid + sun.dir * (rad * 2), mid, std::fabs(sun.dir.y) > 0.99f ? Vec3{1, 0, 0} : Vec3{0, 1, 0});
	glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo_); glViewport(0, 0, 2048, 2048);
	glEnable(GL_DEPTH_TEST); glDepthMask(GL_TRUE); glClear(GL_DEPTH_BUFFER_BIT);
	glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(2, 2);
	depth_.use(); depth_.set("u_vp", svp);
	auto draw = [](const Gpu& g) { if (g.count) { glBindVertexArray(g.vao); glDrawElements(GL_TRIANGLES, g.count, GL_UNSIGNED_INT, nullptr); } };
	if (v.terrain) draw(ter_);
	if (v.object) draw(obj_);
	glDisable(GL_POLYGON_OFFSET_FILL); glDisable(GL_DEPTH_TEST);

	auto camera = [&](Program& p) { p.set("u_right", right * (th * aspect)); p.set("u_up", up * th); p.set("u_fwd", f); p.set("u_sun", skySun); p.set("u_time", v.time); };
	half_.bind(); clouds_.use(); clouds_.set(sky); camera(clouds_); clouds_.set("u_steps", steps); drawFull(empty_);

	hdr_.bind(); glClear(GL_DEPTH_BUFFER_BIT);
	glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, half_.tex);
	sky_.use(); sky_.set(sky); camera(sky_); sky_.set("u_clouds", 0); drawFull(empty_);

	glEnable(GL_DEPTH_TEST);
	glBindTexture(GL_TEXTURE_2D, env_.tex);
	glActiveTexture(GL_TEXTURE1); glBindTexture(GL_TEXTURE_2D, shadowTex_); glActiveTexture(GL_TEXTURE0);
	auto lit = [&](Program& p) {
		p.use(); p.set("u_vp", vp); p.set("u_env", 0); p.set("u_shadow", 1); p.set("u_shadowVP", svp); p.set("u_eye", eye); p.set("u_sun", sun.dir); p.set("u_light", sun.light);
		p.set("u_time", v.time); p.set("u_ambient", sky.f("ambient_energy")); p.set("u_fog", v.terrain ? sky.f("fog_density") : 0.f); p.set("u_shadowBias", v.terrain ? 1.f : 0.1f);
	};
	if (v.terrain) {
		lit(terrain_); terrain_.set("snow_line", snowLine);
		glUniform4f(terrain_.at("u_brush"), v.brush.x, v.brush.y, v.brush.z, v.brushRadius);
		draw(ter_);
	}
	if (v.object) {
		glEnable(GL_CULL_FACE);
		lit(object_); object_.set(surf); object_.set("u_grow", 0.f); draw(obj_);
		if (surf.f("outline_width") > 0) {
			glCullFace(GL_FRONT); outline_.use(); outline_.set(surf); outline_.set("u_vp", vp); outline_.set("u_time", v.time); outline_.set("u_grow", surf.f("outline_width")); outline_.set("u_color", color(surf.at("outline_color")));
			draw(obj_); glCullFace(GL_BACK);
		}
		glDisable(GL_CULL_FACE);
		glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
		lit(floor_); draw(floorMesh_);
		glDisable(GL_BLEND);
	}
	if (v.water) {
		glEnable(GL_BLEND); glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA);
		lit(water_); water_.set(water); water_.set("u_showFlow", v.showFlow ? 1.f : 0.f); draw(wat_);
		float amount = water.f("mist_amount");
		if (amount > 0) {
			glDepthMask(GL_FALSE); mist_.use(); mist_.set("u_vp", vp); mist_.set("u_right", right); mist_.set("u_up", up); mist_.set("u_time", v.time); mist_.set("u_amount", amount);
			mist_.set("u_color", sun.light * 0.55f + Vec3{0.25f, 0.28f, 0.3f} * std::min(1.f, dot(sun.light, {0.5f, 0.5f, 0.5f})));
			glBindVertexArray(empty_);
			for (size_t i = 0; i < mistPos_.size(); i++) { mist_.set("u_base", mistPos_[i]); mist_.set("u_power", mistPower_[i]); glDrawArraysInstanced(GL_TRIANGLE_STRIP, 0, 4, 40); }
			glDepthMask(GL_TRUE);
		}
		glDisable(GL_BLEND);
	}
	glDisable(GL_DEPTH_TEST);
	ldr_.bind(); glBindTexture(GL_TEXTURE_2D, hdr_.tex);
	tone_.use(); tone_.set("u_hdr", 0); tone_.set("u_exposure", sky.f("exposure")); drawFull(empty_);
	glBindVertexArray(0); glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

std::vector<float> Renderer::panorama(const ParamSet& sky, int w, int h, float time, bool sunDisc) {
	pano_.resize(w, h, GL_RGBA32F, false); pano_.bind();
	glDisable(GL_BLEND); glDisable(GL_DEPTH_TEST);
	equi_.use(); equi_.set(sky); equi_.set("u_sun", dirFrom(sky.f("sun_elevation"), sky.f("sun_azimuth"))); equi_.set("u_time", time); equi_.set("u_steps", 64); equi_.set("u_discs", sunDisc ? 1.f : 0.f);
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
