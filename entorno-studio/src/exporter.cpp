#include "exporter.h"
#include "embedded.h"
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <map>
#include <stdexcept>
#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"
namespace fs = std::filesystem;

namespace {
std::string num(float v) {
	char b[32]; snprintf(b, sizeof b, "%.6g", v);
	std::string s = b;
	if (s.find_first_of(".e") == std::string::npos) s += ".0";
	return s;
}
std::string list(std::initializer_list<float> v) { std::string s; for (float x : v) s += (s.empty() ? "" : ", ") + num(x); return s; }
void save(const fs::path& p, const void* d, size_t n) {
	fs::create_directories(p.parent_path());
	std::ofstream f(p, std::ios::binary); f.write((const char*)d, (std::streamsize)n); f.close();
	if (!f) throw std::runtime_error("No se pudo escribir " + p.u8string());
}
void save(const fs::path& p, const std::string& s) { save(p, s.data(), s.size()); }

using Tokens = std::map<std::string, std::string>;
std::string fill(const std::string& file, const Tokens& t) {
	std::string s = embeddedText("templates/" + file);
	for (auto& [k, v] : t) {
		std::string key = "@" + k + "@"; size_t p = 0;
		while ((p = s.find(key, p)) != std::string::npos) { s.replace(p, key.size(), v); p += v.size(); }
	}
	return s;
}
std::string code(const char* core) { return embeddedText("shaders/common.glsl") + embeddedText(std::string("shaders/") + core + "_core.glsl"); }

std::string godotUniforms(const ParamSet& s) {
	std::string o, group;
	for (auto& p : s.items) {
		if (!p.shader) continue;
		if (p.group != group) { group = p.group; std::string id; for (unsigned char c : group) if (c < 128) id += isalnum(c) ? (char)c : '_'; o += "group_uniforms " + id + ";\n"; }
		if (!p.help.empty()) o += "/** " + p.label + ". " + p.help + " */\n"; else o += "/** " + p.label + " */\n";
		if (p.type == Param::Color) o += "uniform vec3 " + p.key + " : source_color = vec3(" + list({p.v[0], p.v[1], p.v[2]}) + ");\n";
		else o += "uniform float " + p.key + " : hint_range(" + num(p.min) + ", " + num(p.max) + ") = " + num(p.v[0]) + ";\n";
	}
	return o + "group_uniforms;\n";
}
std::string godotValues(const ParamSet& s) {
	std::string o;
	for (auto& p : s.items) if (p.shader) o += "shader_parameter/" + p.key + " = " + (p.type == Param::Color ? "Color(" + list({p.v[0], p.v[1], p.v[2], 1}) + ")" : num(p.v[0])) + "\n";
	return o;
}
std::string unityProps(const ParamSet& s) {
	std::string o;
	for (auto& p : s.items) if (p.shader) {
		std::string l; for (char c : p.label) if (c != '"') l += c;
		o += "\t\t" + p.key + " (\"" + l + "\", ";
		if (p.type == Param::Color) o += "Color) = (" + list({p.v[0], p.v[1], p.v[2], 1}) + ")\n";
		else o += "Range(" + num(p.min) + ", " + num(p.max) + ")) = " + num(p.v[0]) + "\n";
	}
	return o;
}
std::string unityUniforms(const ParamSet& s) {
	std::string o; for (auto& p : s.items) if (p.shader) o += std::string("\t\t\tfloat") + (p.type == Param::Color ? "3 " : " ") + p.key + ";\n"; return o;
}

std::string obj(const std::string& name, const std::vector<Vec3>& pos, const std::vector<Vec3>& nrm, const std::vector<uint32_t>& index, int N) {
	std::vector<int> map(pos.size(), 0); int n = 0;
	std::string v = "# Entorno Studio (metros, Y arriba)\no " + name + "\n", t, k, f; char b[160];
	for (uint32_t i : index) if (!map[i]) {
		map[i] = ++n;
		snprintf(b, sizeof b, "v %.4f %.4f %.4f\n", pos[i].x, pos[i].y, pos[i].z); v += b;
		snprintf(b, sizeof b, "vt %.6f %.6f\n", (i % N + 0.5f) / N, 1 - (i / N + 0.5f) / N); t += b;
		snprintf(b, sizeof b, "vn %.4f %.4f %.4f\n", nrm[i].x, nrm[i].y, nrm[i].z); k += b;
	}
	for (size_t i = 0; i + 2 < index.size(); i += 3) {
		int a = map[index[i]], c = map[index[i + 1]], d = map[index[i + 2]];
		snprintf(b, sizeof b, "f %d/%d/%d %d/%d/%d %d/%d/%d\n", a, a, a, c, c, c, d, d, d); f += b;
	}
	return v + t + k + f;
}
void toString(void* ctx, void* data, int n) { ((std::string*)ctx)->append((const char*)data, n); }
}

void exportAll(const ExportOptions& o, Renderer& renderer, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, const WaterSim& sim, const WaterMesh& mesh) {
	const int N = sim.N; fs::path root = fs::u8path(o.folder);
	SunInfo sun = computeSun(sky);
	float energy = std::max({sun.light.x, sun.light.y, sun.light.z, 1e-4f});
	Vec3 lin = sun.light * (1 / energy), srgb{linearToSrgb(lin.x), linearToSrgb(lin.y), linearToSrgb(lin.z)};
	bool day = sky.f("sun_elevation") > -2.8f;
	bool hasWater = !mesh.index.empty();

	// --- Datos comunes ---
	auto px = renderer.panorama(sky, o.panorama, o.panorama / 2, o.time, true);
	for (float& v : px) v = clampf(v, 0, 60);
	std::string hdr; stbi_write_hdr_to_func(toString, &hdr, o.panorama, o.panorama / 2, 3, px.data());

	float flowMax = 0.5f, depthMax = 0.5f;
	for (auto& v : mesh.verts) { flowMax = std::max({flowMax, std::fabs(v.vx), std::fabs(v.vz)}); depthMax = std::max(depthMax, v.depth); }
	std::vector<unsigned char> flow(N * N * 4);
	for (int i = 0; i < N * N; i++) {
		auto& v = mesh.verts[i];
		flow[i * 4] = (unsigned char)std::lround(128 + v.vx / flowMax * 127); flow[i * 4 + 1] = (unsigned char)std::lround(128 + v.vz / flowMax * 127);
		flow[i * 4 + 2] = (unsigned char)std::lround(clampf(v.foam, 0, 1) * 255); flow[i * 4 + 3] = (unsigned char)std::lround(std::sqrt(v.depth / depthMax) * 255);
	}
	std::string png; stbi_write_png_to_func(toString, &png, N, N, 4, flow.data(), N * 4);

	std::vector<Vec3> wp(N * N), wn(N * N), tp(N * N), tn(N * N); std::vector<uint32_t> ti;
	float top = 0.01f, dx = sim.cell();
	for (int z = 0; z < N; z++) for (int x = 0; x < N; x++) {
		int i = sim.idx(x, z), l = sim.idx(std::max(x - 1, 0), z), r = sim.idx(std::min(x + 1, N - 1), z), t = sim.idx(x, std::max(z - 1, 0)), b = sim.idx(x, std::min(z + 1, N - 1));
		wp[i] = mesh.verts[i].pos; wn[i] = mesh.verts[i].normal;
		tp[i] = {sim.worldX(x), sim.ground[i], sim.worldX(z)};
		tn[i] = normalize({(sim.ground[l] - sim.ground[r]) / (2 * dx), 1, (sim.ground[t] - sim.ground[b]) / (2 * dx)});
		top = std::max(top, sim.ground[i]);
		if (x < N - 1 && z < N - 1) for (int k : {i, i + N, i + 1, i + 1, i + N, i + N + 1}) ti.push_back((uint32_t)k);
	}
	std::string terrainObj = obj("Terreno", tp, tn, ti, N), waterObj = hasWater ? obj("Agua", wp, wn, mesh.index, N) : "";

	if (o.godot) {
		fs::path g = root / "godot", e = g / "entorno";
		save(e / "cielo.gdshader", fill("godot/cielo.gdshader", {{"UNIFORMS", godotUniforms(sky)}, {"CODE", code("sky")}}));
		save(e / "superficie.gdshader", fill("godot/superficie.gdshader", {{"UNIFORMS", godotUniforms(surf)}, {"CODE", code("surface")}}));
		save(e / "terreno.gdshader", fill("godot/terreno.gdshader", {{"CODE", code("terrain")}}));
		for (const char* f : {"terreno.gd", "camara_libre.gd"}) save(e / f, embeddedText(std::string("templates/godot/") + f));
		save(g / "LEEME.txt", embeddedText("templates/godot/LEEME.txt"));
		save(e / "cielo_panorama.hdr", hdr); save(e / "terreno.obj", terrainObj); save(e / "agua_corriente.png", png);

		const Param& haze = sky.at("haze_color");
		save(e / "cielo_environment.tres", "[gd_resource type=\"Environment\" load_steps=4 format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/cielo.gdshader\" id=\"1\"]\n\n"
			"[sub_resource type=\"ShaderMaterial\" id=\"mat\"]\nshader = ExtResource(\"1\")\nshader_parameter/follow_light = " + std::string(day ? "true" : "false") + "\nshader_parameter/cloud_steps = " + std::to_string((int)sky.f("cloud_steps")) + "\n" + godotValues(sky) +
			"\n[sub_resource type=\"Sky\" id=\"sky\"]\nsky_material = SubResource(\"mat\")\nprocess_mode = 2\nradiance_size = 2\n\n[resource]\nbackground_mode = 2\nsky = SubResource(\"sky\")\nambient_light_source = 3\nambient_light_sky_contribution = 1.0\nambient_light_energy = " + num(sky.f("ambient_energy")) +
			"\ntonemap_mode = 3\ntonemap_exposure = " + num(sky.f("exposure")) + "\ntonemap_white = 16.0\n" +
			(sky.f("fog_density") > 0 ? "fog_enabled = true\nfog_light_color = Color(" + list({haze.v[0], haze.v[1], haze.v[2], 1}) + ")\nfog_light_energy = " + num(day ? 0.8f : 0.05f) + "\nfog_sky_affect = 0.0\nfog_density = " + num(sky.f("fog_density")) + "\n" : ""));
		// La luz mira hacia -Z local, asi que el eje Z local apunta al sol
		Vec3 zz = sun.dir, xx = normalize(cross(std::fabs(zz.y) > 0.99f ? Vec3{0, 0, 1} : Vec3{0, 1, 0}, zz)), yy = cross(zz, xx);
		save(e / "cielo.tscn", "[gd_scene load_steps=2 format=3]\n\n[ext_resource type=\"Environment\" path=\"res://entorno/cielo_environment.tres\" id=\"1\"]\n\n[node name=\"Cielo\" type=\"Node3D\"]\n\n[node name=\"WorldEnvironment\" type=\"WorldEnvironment\" parent=\".\"]\nenvironment = ExtResource(\"1\")\n\n"
			"[node name=\"Sol\" type=\"DirectionalLight3D\" parent=\".\"]\ntransform = Transform3D(" + list({xx.x, yy.x, zz.x, xx.y, yy.y, zz.y, xx.z, yy.z, zz.z, 0, 50, 0}) + ")\nlight_color = Color(" + list({srgb.x, srgb.y, srgb.z, 1}) + ")\nlight_energy = " + num(energy) + "\nshadow_enabled = true\ndirectional_shadow_max_distance = 200.0\n");

		bool outline = surf.f("outline_width") > 0; const Param& oc = surf.at("outline_color");
		if (outline) save(e / "contorno.gdshader", embeddedText("templates/godot/contorno.gdshader"));
		save(e / "superficie_material.tres", std::string("[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/superficie.gdshader\" id=\"1\"]\n") +
			(outline ? "[ext_resource type=\"Shader\" path=\"res://entorno/contorno.gdshader\" id=\"2\"]\n\n[sub_resource type=\"ShaderMaterial\" id=\"line\"]\nshader = ExtResource(\"2\")\nshader_parameter/outline_width = " + num(surf.f("outline_width")) + "\nshader_parameter/outline_color = Color(" + list({oc.v[0], oc.v[1], oc.v[2], 1}) + ")\nshader_parameter/wind_strength = " + num(surf.f("wind_strength")) + "\nshader_parameter/wind_speed = " + num(surf.f("wind_speed")) + "\n" : "") +
			"\n[resource]\nshader = ExtResource(\"1\")\n" + (outline ? "next_pass = SubResource(\"line\")\n" : "") + godotValues(surf));

		std::string flowTex = "[ext_resource type=\"Texture2D\" path=\"res://entorno/agua_corriente.png\" id=\"2\"]\n";
		save(e / "terreno_material.tres", "[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/terreno.gdshader\" id=\"1\"]\n" + flowTex + "\n[resource]\nshader = ExtResource(\"1\")\nshader_parameter/mapa_corriente = ExtResource(\"2\")\nshader_parameter/snow_line = " + num(o.snowLine) + "\n");

		std::string ext = "[ext_resource type=\"ArrayMesh\" path=\"res://entorno/terreno.obj\" id=\"1\"]\n[ext_resource type=\"Material\" path=\"res://entorno/terreno_material.tres\" id=\"2\"]\n[ext_resource type=\"Script\" path=\"res://entorno/terreno.gd\" id=\"3\"]\n";
		std::string sub, nodes = "[node name=\"Agua\" type=\"Node3D\"]\n\n[node name=\"Terreno\" type=\"MeshInstance3D\" parent=\".\"]\nmaterial_override = ExtResource(\"2\")\nmesh = ExtResource(\"1\")\nscript = ExtResource(\"3\")\n";
		std::string balls;
		if (hasWater) {
			save(e / "agua.obj", waterObj);
			save(e / "agua.gdshader", fill("godot/agua.gdshader", {{"UNIFORMS", [&] { ParamSet s = water; for (auto& p : s.items) if (p.key == "refraction") p.shader = false; return godotUniforms(s); }()}, {"CODE", code("water")}}));
			for (const char* f : {"datos_agua.gd", "fisica_agua.gd"}) save(e / f, embeddedText(std::string("templates/godot/") + f));
			save(e / "agua_material.tres", "[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/agua.gdshader\" id=\"1\"]\n" + flowTex + "\n[resource]\nshader = ExtResource(\"1\")\nshader_parameter/mapa_corriente = ExtResource(\"2\")\nshader_parameter/flow_max = " + num(flowMax) + "\nshader_parameter/depth_max = " + num(depthMax) + "\n" + godotValues(water));
			const int R = 128; std::string su, fl;
			for (int z = 0; z < R; z++) for (int x = 0; x < R; x++) {
				auto& v = mesh.verts[sim.idx((int)std::lround(x * (N - 1) / float(R - 1)), (int)std::lround(z * (N - 1) / float(R - 1)))];
				char b[64]; snprintf(b, sizeof b, "%s%.3g", su.empty() ? "" : ", ", v.depth > 0 ? 0.0 : -10000.0);
				if (v.depth > 0) snprintf(b, sizeof b, "%s%.3f", su.empty() ? "" : ", ", v.pos.y);
				su += b; snprintf(b, sizeof b, "%s%.3f, %.3f", fl.empty() ? "" : ", ", v.vx, v.vz); fl += b;
			}
			save(e / "agua_datos.tres", "[gd_resource type=\"Resource\" script_class=\"DatosAgua\" format=3]\n\n[ext_resource type=\"Script\" path=\"res://entorno/datos_agua.gd\" id=\"1\"]\n\n[resource]\nscript = ExtResource(\"1\")\ntamano = " + num(sim.size) + "\nresolucion = " + std::to_string(R) + "\nsuperficie = PackedFloat32Array(" + su + ")\ncorriente = PackedVector2Array(" + fl + ")\n");
			ext += "[ext_resource type=\"ArrayMesh\" path=\"res://entorno/agua.obj\" id=\"4\"]\n[ext_resource type=\"Material\" path=\"res://entorno/agua_material.tres\" id=\"5\"]\n[ext_resource type=\"Script\" path=\"res://entorno/fisica_agua.gd\" id=\"6\"]\n[ext_resource type=\"Resource\" path=\"res://entorno/agua_datos.tres\" id=\"7\"]\n";
			sub += "[sub_resource type=\"BoxShape3D\" id=\"caja\"]\nsize = Vector3(" + list({sim.size, top + 4, sim.size}) + ")\n\n";
			nodes += "\n[node name=\"Superficie\" type=\"MeshInstance3D\" parent=\".\"]\nmaterial_override = ExtResource(\"5\")\ncast_shadow = 0\nmesh = ExtResource(\"4\")\n\n[node name=\"Fisica\" type=\"Area3D\" parent=\".\"]\nscript = ExtResource(\"6\")\ndatos = ExtResource(\"7\")\nflotacion = " + num(water.f("buoyancy")) + "\narrastre = " + num(water.f("current_force")) +
				"\n\n[node name=\"Zona\" type=\"CollisionShape3D\" parent=\"Fisica\"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, " + num((top + 4) * 0.5f - 1) + ", 0)\nshape = SubResource(\"caja\")\n";
			float amount = water.f("mist_amount");
			if (amount > 0 && !mesh.mist.empty()) {
				sub += "[sub_resource type=\"Gradient\" id=\"grad\"]\noffsets = PackedFloat32Array(0, 1)\ncolors = PackedColorArray(1, 1, 1, 1, 1, 1, 1, 0)\n\n[sub_resource type=\"GradientTexture2D\" id=\"mancha\"]\ngradient = SubResource(\"grad\")\nwidth = 64\nheight = 64\nfill = 1\nfill_from = Vector2(0.5, 0.5)\nfill_to = Vector2(1, 0.5)\n\n"
					"[sub_resource type=\"Gradient\" id=\"vida\"]\noffsets = PackedFloat32Array(0, 0.2, 1)\ncolors = PackedColorArray(1, 1, 1, 0, 1, 1, 1, " + num(std::min(0.16f * amount, 1.f)) + ", 1, 1, 1, 0)\n\n[sub_resource type=\"GradientTexture1D\" id=\"rampa\"]\ngradient = SubResource(\"vida\")\n\n"
					"[sub_resource type=\"StandardMaterial3D\" id=\"bruma\"]\ntransparency = 1\nvertex_color_use_as_albedo = true\nalbedo_texture = SubResource(\"mancha\")\nroughness = 1.0\nmetallic_specular = 0.0\nbillboard_mode = 3\nbillboard_keep_scale = true\nproximity_fade_enabled = true\nproximity_fade_distance = 0.8\n\n";
				for (size_t i = 0; i < mesh.mist.size(); i++) {
					float s = std::sqrt(mesh.mistPower[i]); std::string id = std::to_string(i + 1); Vec3 p = mesh.mist[i];
					sub += "[sub_resource type=\"ParticleProcessMaterial\" id=\"p" + id + "\"]\nemission_shape = 1\nemission_sphere_radius = " + num(s * 0.6f) + "\ndirection = Vector3(0, 1, 0)\nspread = 60.0\ninitial_velocity_min = " + num(s * 0.25f) + "\ninitial_velocity_max = " + num(s * 0.6f) + "\ngravity = Vector3(0, -0.2, 0)\nscale_min = 0.6\nscale_max = 1.4\ncolor_ramp = SubResource(\"rampa\")\n\n"
						"[sub_resource type=\"QuadMesh\" id=\"q" + id + "\"]\nmaterial = SubResource(\"bruma\")\nsize = Vector2(" + list({s * 1.2f, s * 1.2f}) + ")\n\n";
					nodes += "\n[node name=\"Bruma" + id + "\" type=\"GPUParticles3D\" parent=\".\"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, " + list({p.x, p.y, p.z}) + ")\ncast_shadow = 0\namount = 32\nlifetime = 3.0\npreprocess = 3.0\nvisibility_aabb = AABB(" + list({-3 * s, -s, -3 * s, 6 * s, 5 * s, 6 * s}) + ")\nprocess_material = SubResource(\"p" + id + "\")\ndraw_pass_1 = SubResource(\"q" + id + "\")\n";
				}
			}
			// Pelotas de prueba, a lo largo del agua, desde la mas alta
			std::vector<int> wet; for (int i = 0; i < N * N; i++) if (mesh.verts[i].depth > 0.35f) wet.push_back(i);
			std::sort(wet.begin(), wet.end(), [&](int a, int b) { return mesh.verts[a].pos.y > mesh.verts[b].pos.y; });
			for (int k = 0; k < 6 && !wet.empty(); k++) { Vec3 p = mesh.verts[wet[wet.size() * (k * 2 + 1) / 12]].pos;
				balls += "\n[node name=\"Pelota" + std::to_string(k + 1) + "\" type=\"RigidBody3D\" parent=\".\"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, " + list({p.x, p.y + 1, p.z}) + ")\n\n[node name=\"Forma\" type=\"CollisionShape3D\" parent=\"Pelota" + std::to_string(k + 1) + "\"]\nshape = SubResource(\"forma\")\n\n[node name=\"Malla\" type=\"MeshInstance3D\" parent=\"Pelota" + std::to_string(k + 1) + "\"]\nmesh = SubResource(\"bola\")\nmaterial_override = ExtResource(\"3\")\n"; }
		}
		save(e / "agua.tscn", "[gd_scene format=3]\n\n" + ext + "\n" + sub + nodes);

		// Escena de demostracion: camara mirando la bajada del agua
		Vec3 at{0, top * 0.35f, 0}; Vec3 eye{sim.size * 0.12f, top * 1.05f, sim.size * 0.62f}; Vec3 cz = normalize(eye - at), cx = normalize(cross({0, 1, 0}, cz)), cy = cross(cz, cx);
		save(e / "demo.tscn", "[gd_scene format=3]\n\n[ext_resource type=\"PackedScene\" path=\"res://entorno/cielo.tscn\" id=\"1\"]\n[ext_resource type=\"PackedScene\" path=\"res://entorno/agua.tscn\" id=\"2\"]\n[ext_resource type=\"Material\" path=\"res://entorno/superficie_material.tres\" id=\"3\"]\n[ext_resource type=\"Script\" path=\"res://entorno/camara_libre.gd\" id=\"4\"]\n\n"
			"[sub_resource type=\"SphereShape3D\" id=\"forma\"]\n\n[sub_resource type=\"SphereMesh\" id=\"bola\"]\n\n[node name=\"Demo\" type=\"Node3D\"]\n\n[node name=\"Cielo\" parent=\".\" instance=ExtResource(\"1\")]\n\n[node name=\"Agua\" parent=\".\" instance=ExtResource(\"2\")]\n\n"
			"[node name=\"Camara\" type=\"Camera3D\" parent=\".\"]\ntransform = Transform3D(" + list({cx.x, cy.x, cz.x, cx.y, cy.y, cz.y, cx.z, cy.z, cz.z, eye.x, eye.y, eye.z}) + ")\nscript = ExtResource(\"4\")\nfov = 55.0\nfar = 2000.0\n" + balls);
		save(g / "project.godot", "config_version=5\n\n[application]\n\nconfig/name=\"Entorno exportado\"\nrun/main_scene=\"res://entorno/demo.tscn\"\nconfig/features=PackedStringArray(\"4.3\", \"Forward Plus\")\n");
	}

	if (o.unity) {
		fs::path u = root / "unity", e = u / "Entorno";
		save(e / "Comun.cginc", embeddedText("templates/unity/Comun.cginc")); save(e / "Luz.cginc", embeddedText("templates/unity/Luz.cginc"));
		save(e / "Cielo.shader", fill("unity/Cielo.shader", {{"PROPERTIES", unityProps(sky)}, {"UNIFORMS", unityUniforms(sky)}, {"CODE", code("sky")}, {"STEPS", std::to_string((int)sky.f("cloud_steps"))}}));
		const Param& oc = surf.at("outline_color");
		// ForwardBase lo dibuja Built-in y UniversalForward lo dibuja URP
		std::string pass; if (surf.f("outline_width") > 0) for (const char* m : {"ForwardBase", "UniversalForward"}) pass += fill("unity/Contorno.txt", {{"LIGHTMODE", m}});
		save(e / "Superficie.shader", fill("unity/Superficie.shader", {{"PROPERTIES", unityProps(surf)}, {"UNIFORMS", unityUniforms(surf)}, {"CODE", code("surface")}, {"OUTLINE_WIDTH", num(surf.f("outline_width"))}, {"OUTLINE_COLOR", "(" + list({oc.v[0], oc.v[1], oc.v[2], 1}) + ")"}, {"OUTLINE_PASS", pass}}));
		save(e / "Agua.shader", fill("unity/Agua.shader", {{"PROPERTIES", unityProps(water)}, {"UNIFORMS", unityUniforms(water)}, {"CODE", code("water")}, {"FLOW_MAX", num(flowMax)}, {"DEPTH_MAX", num(depthMax)}}));
		save(e / "Terreno.shader", fill("unity/Terreno.shader", {{"CODE", code("terrain")}, {"SNOW", num(o.snowLine)}}));
		save(e / "SolEntorno.cs", embeddedText("templates/unity/SolEntorno.cs"));
		auto fl = [](std::initializer_list<float> v) { std::string s; for (float x : v) s += (s.empty() ? "" : ", ") + num(x) + "f"; return s; };
		save(e / "Editor" / "MontarEntorno.cs", fill("unity/MontarEntorno.cs", {{"LIGHT_FORWARD", fl({sun.dir.x, -sun.dir.y, -sun.dir.z})}, {"LIGHT_COLOR", fl({srgb.x, srgb.y, srgb.z})}, {"LIGHT_ENERGY", num(energy)}, {"AMBIENT", num(sky.f("ambient_energy"))}}));
		save(e / "cielo_panorama.hdr", hdr); save(e / "terreno.obj", terrainObj); save(e / "agua_corriente.png", png);
		if (hasWater) save(e / "agua.obj", waterObj);
		save(u / "LEEME.txt", embeddedText("templates/unity/LEEME.txt"));
	}

	if (o.unreal) {
		fs::path u = root / "unreal"; const int R = 505;   // tamaño valido para Landscape
		std::vector<uint16_t> r16(R * R);
		for (int z = 0; z < R; z++) for (int x = 0; x < R; x++) r16[z * R + x] = (uint16_t)std::lround(clampf(sim.sample(sim.ground, (x / float(R - 1) - 0.5f) * sim.size, (z / float(R - 1) - 0.5f) * sim.size) / top, 0, 1) * 65535);
		save(u / ("terreno_" + std::to_string(R) + ".r16"), r16.data(), r16.size() * 2);
		save(u / "cielo_panorama.hdr", hdr); save(u / "agua_corriente.png", png); if (hasWater) save(u / "agua.obj", waterObj);
		auto rgb = [&](const Param& p) { return "(" + list({srgbToLinear(p.v[0]), srgbToLinear(p.v[1]), srgbToLinear(p.v[2])}) + ")"; };
		save(u / "LEEME.txt", fill("unreal/LEEME.txt", {{"N", std::to_string(R)}, {"SCALEXY", num(sim.size * 100 / (R - 1))}, {"SCALEZ", num(top * 100 / 512)}, {"PITCH", num(-std::asin(sun.dir.y) * 180 / kPi)}, {"YAW", num(std::atan2(-sun.dir.z, -sun.dir.x) * 180 / kPi)},
			{"LIN", "(" + list({lin.x, lin.y, lin.z}) + ")"}, {"ENERGY", num(energy)}, {"FLOW", num(flowMax)}, {"DEPTH", num(depthMax)}, {"SHALLOW", rgb(water.at("shallow_color"))}, {"DEEP", rgb(water.at("deep_color"))}}));
	}
}
