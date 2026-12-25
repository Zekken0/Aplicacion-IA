#include "exporter.h"
#include "cloud_noise.h"
#include "embedded.h"
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <map>
#include <sstream>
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
// Quita del texto los bloques {{a+b}} ... {{fin}} si no esta presente ninguna de las partes nombradas
std::string sections(const std::string& text, bool sky, bool surface, bool water, bool weather = false) {
	std::string o, line; bool keep = true; std::istringstream in(text);
	while (std::getline(in, line)) {
		if (line.rfind("{{", 0) == 0) {
			auto has = [&](const char* k) { return line.find(k) != std::string::npos; };
			keep = has("fin") || (has("cielo") && sky) || (has("material") && surface) || (has("agua") && water) || (has("clima") && weather); continue;
		}
		if (keep) o += line + "\n";
	}
	return o;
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

void toString(void* ctx, void* data, int n) { ((std::string*)ctx)->append((const char*)data, n); }
}

GodotGame findGodotGame(const std::string& path) {
	GodotGame g; if (path.empty()) return g;
	std::error_code ec; fs::path d = fs::absolute(fs::u8path(path), ec); if (ec) return g;
	if (d.filename() == "project.godot") d = d.parent_path();
	for (;; d = d.parent_path()) {
		if (fs::is_regular_file(d / "project.godot", ec)) break;
		if (!d.has_parent_path() || d.parent_path() == d) return g;
	}
	g.folder = d.u8string(); g.name = d.filename().u8string();
	std::ifstream in(d / "project.godot", std::ios::binary); std::string l;
	while (std::getline(in, l)) {
		if (!l.empty() && l.back() == '\r') l.pop_back();
		if (l.rfind("config_version=", 0) == 0) g.godot4 = std::atoi(l.c_str() + 15) >= 5;
		else if (l.rfind("config/name=\"", 0) == 0 && l.size() > 14) g.name = l.substr(13, l.size() - 14);
		else if (l.rfind("renderer/rendering_method=\"gl_compatibility\"", 0) == 0) g.compatibility = true;
	}
	return g;
}

void exportAll(const ExportOptions& o, Renderer& renderer, const ParamSet& base, const ParamSet& surf, const ParamSet& water, const Weather& weather) {
	// El cielo que se ve, con el clima encima. En Godot, si va el clima aparte, "cielo.tscn" es el tuyo y el clima lo cambia al aparecer.
	const ParamSet sky = weather.sky(base); const bool climate = o.godot && o.weather && weather.on(); const ParamSet& still = climate ? base : sky;
	fs::path root = fs::u8path(o.folder);
	SunInfo sun = computeSun(sky);
	float energy = std::max({sun.light.x, sun.light.y, sun.light.z, 1e-4f});
	Vec3 lin = sun.light * (1 / energy), srgb{linearToSrgb(lin.x), linearToSrgb(lin.y), linearToSrgb(lin.z)};
	bool day = sky.f("sun_elevation") > -2.8f;
	Vec3 amb = o.water || climate ? renderer.ambient(sky, &weather) : Vec3{};

	// --- Datos comunes ---
	std::string hdr, noise;
	if (o.sky || o.unity) {   // en Unity los materiales reflejan esta imagen
	auto px = renderer.panorama(sky, o.panorama, o.panorama / 2, o.time, true, &weather);
	for (float& v : px) v = clampf(v, 0, 60);
	stbi_write_hdr_to_func(toString, &hdr, o.panorama, o.panorama / 2, 3, px.data());

	}
	if (o.sky) stbi_write_png_to_func(toString, &noise, kCloudAtlasW, kCloudAtlasH, 4, cloudNoiseAtlas().data(), kCloudAtlasW * 4);

	if (o.godot) {
		const bool inGame = !o.game.empty(); fs::path g = inGame ? fs::u8path(o.game) : root / "godot", e = g / "entorno";
		if (inGame) {   // no pisar una carpeta "entorno" que sea del juego y no nuestra
			if (!fs::exists(g / "project.godot")) throw std::runtime_error("En esa carpeta no hay ningún juego de Godot (falta project.godot)");
			bool ours = false; for (const char* n : {"cielo.gdshader", "superficie.gdshader", "agua.gd", "camara_libre.gd"}) ours = ours || fs::exists(e / n);
			if (fs::exists(e) && !fs::is_empty(e) && !ours) throw std::runtime_error("Tu juego ya tiene una carpeta \"entorno\" con otras cosas. Cámbiale el nombre para no mezclarlas.");
		}
		auto script = [&](const char* f) { save(e / f, embeddedText(std::string("templates/godot/") + f)); };
		if (o.sky) {
		const ParamSet& sky = still; const SunInfo sun = computeSun(sky); const bool day = sky.f("sun_elevation") > -2.8f;
		const float energy = std::max({sun.light.x, sun.light.y, sun.light.z, 1e-4f}); const Vec3 lin = sun.light * (1 / energy), srgb{linearToSrgb(lin.x), linearToSrgb(lin.y), linearToSrgb(lin.z)};
		for (const char* n : {"ruido", "fenomenos"}) save(e / "clima" / (std::string(n) + ".gdshaderinc"), embeddedText(std::string("shaders/clima/") + n + ".gdshaderinc"));
		script("sombra_nubes.gd");
		save(e / "cielo.gdshader", fill("godot/cielo.gdshader", {{"FAST", sky.f("cloud_hd") > 0.5f ? "0" : "1"}, {"UNIFORMS", godotUniforms(sky)}, {"CODE", code("sky")}}));
		save(e / "cielo_panorama.hdr", hdr); save(e / "ruido_nubes.png", noise);

		const Param& haze = sky.at("haze_color");
		save(e / "sombra_nubes.gdshader", fill("godot/sombra_nubes.gdshader", {{"UNIFORMS", godotUniforms(sky)}, {"CODE", code("sky")}}));
		save(e / "sombra_nubes_material.tres", "[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/sombra_nubes.gdshader\" id=\"1\"]\n[ext_resource type=\"Texture2D\" path=\"res://entorno/ruido_nubes.png\" id=\"2\"]\n\n[resource]\nrender_priority = 50\nshader = ExtResource(\"1\")\nshader_parameter/ruido_nubes = ExtResource(\"2\")\n" + godotValues(sky));
		save(e / "cielo_environment.tres", "[gd_resource type=\"Environment\" load_steps=4 format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/cielo.gdshader\" id=\"1\"]\n[ext_resource type=\"Texture2D\" path=\"res://entorno/ruido_nubes.png\" id=\"2\"]\n\n"
			"[sub_resource type=\"ShaderMaterial\" id=\"mat\"]\nshader = ExtResource(\"1\")\nshader_parameter/ruido_nubes = ExtResource(\"2\")\nshader_parameter/follow_light = " + std::string(day ? "true" : "false") + "\nshader_parameter/cloud_steps = " + std::to_string((int)sky.f("cloud_steps")) + "\n" + godotValues(sky) +
			"\n[sub_resource type=\"Sky\" id=\"sky\"]\nsky_material = SubResource(\"mat\")\nprocess_mode = 2\nradiance_size = 2\n\n[resource]\nbackground_mode = 2\nsky = SubResource(\"sky\")\nambient_light_source = 3\nambient_light_sky_contribution = 1.0\nambient_light_energy = " + num(sky.f("ambient_energy")) +
			"\ntonemap_mode = 3\ntonemap_exposure = " + num(sky.f("exposure")) + "\ntonemap_white = 16.0\n" +
			(sky.f("fog_density") > 0 ? "fog_enabled = true\nfog_light_color = Color(" + list({haze.v[0], haze.v[1], haze.v[2], 1}) + ")\nfog_light_energy = " + num(day ? 0.8f : 0.05f) + "\nfog_sky_affect = 0.0\nfog_density = " + num(sky.f("fog_density")) + "\n" : ""));
		// La luz mira hacia -Z local, asi que el eje Z local apunta al sol
		Vec3 zz = sun.dir, xx = normalize(cross(std::fabs(zz.y) > 0.99f ? Vec3{0, 0, 1} : Vec3{0, 1, 0}, zz)), yy = cross(zz, xx);
		save(e / "cielo.tscn", "[gd_scene format=3]\n\n[ext_resource type=\"Environment\" path=\"res://entorno/cielo_environment.tres\" id=\"1\"]\n[ext_resource type=\"Material\" path=\"res://entorno/sombra_nubes_material.tres\" id=\"2\"]\n[ext_resource type=\"Script\" path=\"res://entorno/sombra_nubes.gd\" id=\"3\"]\n\n[sub_resource type=\"QuadMesh\" id=\"pantalla\"]\nsize = Vector2(2, 2)\n\n[node name=\"Cielo\" type=\"Node3D\"]\n\n[node name=\"WorldEnvironment\" type=\"WorldEnvironment\" parent=\".\"]\nenvironment = ExtResource(\"1\")\n\n"
			"[node name=\"Sol\" type=\"DirectionalLight3D\" parent=\".\"]\ntransform = Transform3D(" + list({xx.x, yy.x, zz.x, xx.y, yy.y, zz.y, xx.z, yy.z, zz.z, 0, 50, 0}) + ")\nlight_color = Color(" + list({srgb.x, srgb.y, srgb.z, 1}) + ")\nlight_energy = " + num(energy) + "\nshadow_enabled = true\ndirectional_shadow_max_distance = 200.0\n\n[node name=\"SombraNubes\" type=\"MeshInstance3D\" parent=\".\" node_paths=PackedStringArray(\"sol\")]\nvisible = " + (day && sky.f("cloud_shadow") > 0 ? "true" : "false") + "\nmaterial_override = ExtResource(\"2\")\ncast_shadow = 0\nextra_cull_margin = 16384.0\nmesh = SubResource(\"pantalla\")\nscript = ExtResource(\"3\")\nsol = NodePath(\"../Sol\")\n");
		}

		if (o.surface) {
		save(e / "superficie.gdshader", fill("godot/superficie.gdshader", {{"CUT", surf.f("dissolve_amount") > 0 ? "	if (surf_cut(p) < 0.0) {\n		discard;\n	}\n" : ""}, {"EXTRA", std::string(surf.f("transparency") > 0 ? "	ALPHA = surf_alpha(ndv);\n" : "") + (surf.f("coat_strength") > 0 ? "	CLEARCOAT = coat_strength;\n	CLEARCOAT_ROUGHNESS = coat_roughness;\n" : "")}, {"UNIFORMS", godotUniforms(surf)}, {"CODE", code("surface")}}));
		bool outline = surf.f("outline_width") > 0; const Param& oc = surf.at("outline_color");
		if (outline) save(e / "contorno.gdshader", embeddedText("templates/godot/contorno.gdshader"));
		save(e / "superficie_material.tres", std::string("[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/superficie.gdshader\" id=\"1\"]\n") +
			(outline ? "[ext_resource type=\"Shader\" path=\"res://entorno/contorno.gdshader\" id=\"2\"]\n\n[sub_resource type=\"ShaderMaterial\" id=\"line\"]\nshader = ExtResource(\"2\")\nshader_parameter/outline_width = " + num(surf.f("outline_width")) + "\nshader_parameter/outline_color = Color(" + list({oc.v[0], oc.v[1], oc.v[2], 1}) + ")\nshader_parameter/wind_strength = " + num(surf.f("wind_strength")) + "\nshader_parameter/wind_speed = " + num(surf.f("wind_speed")) + "\n" : "") +
			"\n[resource]\nshader = ExtResource(\"1\")\n" + (outline ? "next_pass = SubResource(\"line\")\n" : "") + godotValues(surf));

		auto col = [&](const char* k) { auto& c = surf.at(k); return "Color(" + list({c.v[0], c.v[1], c.v[2], 1}) + ")\n"; };
		save(e / "aventura_textura.gdshader", embeddedText("templates/godot/aventura_textura.gdshader"));
		save(e / "aventura_textura_material.tres", "[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/aventura_textura.gdshader\" id=\"1\"]\n\n[sub_resource type=\"FastNoiseLite\" id=\"n\"]\nfrequency = 0.012\n\n[sub_resource type=\"NoiseTexture2D\" id=\"t\"]\nseamless = true\nas_normal_map = true\nbump_strength = 24.0\nnoise = SubResource(\"n\")\n\n[resource]\nshader = ExtResource(\"1\")\nshader_parameter/normal_map = SubResource(\"t\")\n"
			"shader_parameter/shadow_color = " + col("shadow_color") + "shader_parameter/rimlight_color = " + col("rim_color") + "shader_parameter/rimlight_strength = " + num(surf.f("rim_strength")) + "\nshader_parameter/shadow_size = " + num(surf.f("shadow_size")) + "\nshader_parameter/view_light = " + num(surf.f("view_light")) + "\nshader_parameter/brush_amount = " + num(surf.f("brush_strength")) + "\n");
		}

		if (o.water) {
		script("agua.gd"); script("sonido_agua.gd");
		for (const char* n : {"olas", "chapoteo", "orilla", "corriente", "burbujas", "magia", "bajo_agua", "rompe_1", "rompe_2", "rompe_3", "chapuzon_1", "chapuzon_2", "chapuzon_3", "gota_1", "gota_2", "gota_3", "rana_1", "rana_2", "rana_3"}) { std::string s = std::string(n) + ".ogg"; auto& f = embeddedFile("templates/godot/sonidos/" + s); save(e / "sonidos" / s, f.data, f.size); }
		std::string sound; for (auto& p : water.items) if (p.key.rfind("sonido_", 0) == 0) sound += p.key.substr(7) + " = " + num(p.v[0]) + "\n";
		Tokens wt{{"UNIFORMS", godotUniforms(water)}, {"CODE", code("water")}, {"SUN_DIR", list({sun.dir.x, sun.dir.y, sun.dir.z})}, {"SUN_LIGHT", list({sun.light.x, sun.light.y, sun.light.z})}, {"AMBIENT", list({amb.x, amb.y, amb.z})}};
		for (std::string n : {"agua", "bajo_el_agua", "salpicadura"}) {
			save(e / (n + ".gdshader"), fill("godot/" + n + ".gdshader", wt));
			save(e / (n + "_material.tres"), "[gd_resource type=\"ShaderMaterial\" format=3]\n\n[ext_resource type=\"Shader\" path=\"res://entorno/" + n + ".gdshader\" id=\"1\"]\n\n[resource]\nrender_priority = " + (n == "agua" ? "0" : n == "salpicadura" ? "1" : "100") + "\nshader = ExtResource(\"1\")\n" + godotValues(water));
		}
		const float detail = water.f("low_poly") > 0.001f ? 1.2f : 0.2f;
		save(e / "agua.tscn", "[gd_scene format=3]\n\n[ext_resource type=\"Script\" path=\"res://entorno/agua.gd\" id=\"1\"]\n[ext_resource type=\"Material\" path=\"res://entorno/agua_material.tres\" id=\"2\"]\n[ext_resource type=\"Material\" path=\"res://entorno/bajo_el_agua_material.tres\" id=\"3\"]\n[ext_resource type=\"Material\" path=\"res://entorno/salpicadura_material.tres\" id=\"4\"]\n[ext_resource type=\"Script\" path=\"res://entorno/sonido_agua.gd\" id=\"5\"]\n\n[sub_resource type=\"QuadMesh\" id=\"pantalla\"]\nsize = Vector2(2, 2)\n\n"
			"[node name=\"Agua\" type=\"Area3D\"]\nscript = ExtResource(\"1\")\ndetalle = " + num(detail) + "\nflotacion = " + num(water.f("buoyancy")) + "\nresistencia = " + num(water.f("water_drag")) + "\nsalpicadura = " + num(water.f("splash")) +
			"\n\n[node name=\"Superficie\" type=\"MeshInstance3D\" parent=\".\"]\nmaterial_override = ExtResource(\"2\")\ncast_shadow = 0\nextra_cull_margin = " + num(water.f("wave_height") + 1) + "\n\n[node name=\"Zona\" type=\"CollisionShape3D\" parent=\".\"]\n\n[node name=\"Gotas\" type=\"MeshInstance3D\" parent=\".\"]\nmaterial_override = ExtResource(\"4\")\ncast_shadow = 0\nextra_cull_margin = 5.0\n\n[node name=\"BajoElAgua\" type=\"MeshInstance3D\" parent=\".\"]\nvisible = false\nmaterial_override = ExtResource(\"3\")\ncast_shadow = 0\nextra_cull_margin = 16384.0\nmesh = SubResource(\"pantalla\")\n\n[node name=\"Sonido\" type=\"Node3D\" parent=\".\"]\nscript = ExtResource(\"5\")\n" + sound);
		}

		if (climate) {
			auto basis = [](Vec3 z) { Vec3 x = normalize(cross(std::fabs(z.y) > 0.99f ? Vec3{0, 0, 1} : Vec3{0, 1, 0}, z)), y = cross(z, x); return "Basis(" + list({x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z}) + ")"; };
			auto vec = [](Vec3 v) { return "Vector3(" + list({v.x, v.y, v.z}) + ")"; };
			auto value = [](const Param& p) { return p.type == Param::Color ? "Color(" + list({p.v[0], p.v[1], p.v[2], 1}) + ")" : p.type == Param::Bool ? (p.v[0] > 0.5f ? "true" : "false") : p.type == Param::Int || p.type == Param::Choice ? std::to_string((int)p.v[0]) : num(p.v[0]); };
			fs::path c = e / "clima";
			for (const char* n : {"clima.gd", "clima_capa.gd", "sonido.gd", "alturas.gdshaderinc", "mapa.gdshaderinc", "salida.gdshaderinc", "particulas.gdshader", "particulas_aditivas.gdshader", "salpicaduras.gdshader", "superficie.gdshader", "mapa_alturas.gdshader"}) save(c / n, embeddedText(std::string("templates/godot/clima/") + n));
			for (const char* n : {"ruido", "particulas_comun", "superficie_comun"}) save(c / (std::string(n) + ".gdshaderinc"), embeddedText(std::string("shaders/clima/") + n + ".gdshaderinc"));
			for (const char* n : {"lluvia_suave", "lluvia_fuerte", "viento", "granizo", "arena", "fuego", "grillos", "pajaros", "estruendo", "trueno_cerca_1", "trueno_cerca_2", "trueno_lejos_1", "trueno_lejos_2", "trueno_lejos_3"}) { std::string s = std::string(n) + ".ogg"; auto& f = embeddedFile("templates/godot/clima/sonidos/" + s); save(c / "sonidos" / s, f.data, f.size); }
			// Valores a plena intensidad: la intensidad elegida va aparte y se puede animar
			const ParamSet full = weather.sky(base, 1); const SunInfo fs1 = computeSun(full), bs = computeSun(base); const bool fday = full.f("sun_elevation") > -2.8f, bday = base.f("sun_elevation") > -2.8f;
			const float fe = std::max({fs1.light.x, fs1.light.y, fs1.light.z, 1e-4f}); const Vec3 fl1 = fs1.light * (1 / fe);
			std::string sk; for (size_t i = 0; i < full.items.size(); i++) { auto &a = base.items[i], &b = full.items[i]; if (!b.shader || (a.v[0] == b.v[0] && a.v[1] == b.v[1] && a.v[2] == b.v[2]) || b.key == "cloud_speed" || b.key == "cloud_direction") continue; sk += (sk.empty() ? "" : ", ") + ("\"" + b.key + "\": ") + (b.type == Param::Color ? "Color(" + list({b.v[0], b.v[1], b.v[2], 1}) + ")" : num(b.v[0])); }
			const Param& hz = full.at("haze_color"); const float lum = 0.12f + 0.88f * smoothstepf(-0.1f, 0.15f, std::sin(full.f("sun_elevation") * kPi / 180));
			auto low = renderer.panorama(sky, 32, 16, o.time, false, &weather); Vec3 hor; for (int x = 0; x < 32; x++) for (int y = 5; y < 8; y++) { const float* q = &low[(y * 32 + x) * 3]; hor = hor + Vec3{q[0], q[1], q[2]} * (1 / 96.f); }
			auto& m = weather.main; auto lin3 = [&](const char* k, float g) { auto& p = m.at(k); return Vec3{srgbToLinear(p.v[0]), srgbToLinear(p.v[1]), srgbToLinear(p.v[2])} * (g * lum); };
			std::string t = "[gd_scene format=3]\n\n[ext_resource type=\"Script\" path=\"res://entorno/clima/clima.gd\" id=\"1\"]\n[ext_resource type=\"Script\" path=\"res://entorno/clima/clima_capa.gd\" id=\"2\"]\n[ext_resource type=\"Script\" path=\"res://entorno/clima/sonido.gd\" id=\"3\"]\n\n[node name=\"Clima\" type=\"Node3D\"]\nscript = ExtResource(\"1\")\n";
			t += "cielo_clima = {" + sk + "}\nentorno_clima = {\"tonemap_exposure\": " + num(full.f("exposure")) + ", \"fog_density\": " + num(full.f("fog_density")) + ", \"fog_light_color\": Color(" + list({hz.v[0], hz.v[1], hz.v[2], 1}) + "), \"fog_light_energy\": " + num(fday ? 0.8f : 0.05f) + "}\n";
			t += "sol_color = Color(" + list({linearToSrgb(fl1.x), linearToSrgb(fl1.y), linearToSrgb(fl1.z), 1}) + ")\nsol_energia = " + num(fe) + "\nsol_base = " + basis(fs1.dir) + "\ncambia_astro = " + (fday != bday ? "true" : "false") + "\nclaridad = " + num(lum) + "\ntornado_claro = " + vec(lin3("nubes_color_luz", 0.6f)) + "\ntornado_oscuro = " + vec(lin3("nubes_color_sombra", 0.4f)) + "\nluz_arriba = " + vec(amb * (1 / 1.2f)) + "\nluz_horizonte = " + vec(hor) + "\n";
			for (auto& p : m.items) { auto is = [&](const char* k) { return p.key.rfind(k, 0) == 0; }; if (is("activo") || is("cielo_") || is("nubes_") || is("cirros") || is("estrellas") || is("luna") || is("sol_") || is("ambiente_")) continue; t += p.key + " = " + value(p) + "\n"; }
			t += "\n[node name=\"LuzRayo\" type=\"DirectionalLight3D\" parent=\".\"]\nvisible = false\nsky_mode = 1\n\n[node name=\"Sonido\" type=\"Node\" parent=\".\"]\nscript = ExtResource(\"3\")\n";
			for (int i = 0; i < Weather::kLayers; i++) { auto& l = weather.layers[i]; if (l.f("activa") < 0.5f) continue; t += "\n[node name=\"Particulas" + std::to_string(i + 1) + "\" type=\"MultiMeshInstance3D\" parent=\".\"]\nscript = ExtResource(\"2\")\n"; for (auto& p : l.items) t += p.key + " = " + value(p) + "\n"; }
			save(e / "clima.tscn", t);
		}

		// Una sola escena con lo elegido, y una demo que la usa. Lo de exportaciones anteriores se queda en la carpeta, pero no entra aqui.
		script("camara_libre.gd");
		const bool hasSky = o.sky, hasSurf = o.surface, hasWater = o.water, hasWeather = climate, whole = hasSky || hasWater || hasWeather;
		if (whole) {
			script("entorno.gd"); std::string x = "[gd_scene format=3]\n\n[ext_resource type=\"Script\" path=\"res://entorno/entorno.gd\" id=\"0\"]\n", n = "\n[node name=\"Entorno\" type=\"Node3D\"]\nscript = ExtResource(\"0\")\n";
			auto part = [&](bool on, const char* file, const char* name) { if (!on) return; x += std::string("[ext_resource type=\"PackedScene\" path=\"res://entorno/") + file + ".tscn\" id=\"" + file + "\"]\n"; n += std::string("\n[node name=\"") + name + "\" parent=\".\" instance=ExtResource(\"" + file + "\")]\n"; };
			part(hasSky, "cielo", "Cielo"); part(hasWeather, "clima", "Clima"); part(hasWater, "agua", "Agua"); save(e / "entorno.tscn", x + n);
		}
		if (hasSurf) save(e / "objeto.tscn", "[gd_scene format=3]\n\n[ext_resource type=\"Material\" path=\"res://entorno/superficie_material.tres\" id=\"1\"]\n\n[sub_resource type=\"SphereMesh\" id=\"m\"]\n\n[node name=\"Objeto\" type=\"MeshInstance3D\"]\nmesh = SubResource(\"m\")\nmaterial_override = ExtResource(\"1\")\n");
		save((inGame ? e : g) / "LEEME.txt", sections(embeddedText("templates/godot/LEEME.txt"), hasSky, hasSurf, hasWater, hasWeather));
		if (hasWater) script("fondo_demo.gd");
		save(g / "LEEME.txt", sections(embeddedText("templates/godot/LEEME.txt"), hasSky, hasSurf, hasWater, hasWeather));
		Vec3 at{0, hasWater ? -0.4f : 0.6f, hasWater ? -4.f : -3.f}, eye{3, 3.6f, 8}, cz = normalize(eye - at), cx = normalize(cross({0, 1, 0}, cz)), cy = cross(cz, cx);
		std::string objects; const char* shapes[] = {"esfera", "caja"}; const float at2[][2] = {{0, -3}, {-2.5f, -5}, {2.5f, -7}, {1, -10}};
		for (int k = 0; k < 4; k++) {
			std::string id = std::to_string(k + 1), sh = shapes[k % 2];
			objects += "\n[node name=\"Objeto" + id + "\" type=\"RigidBody3D\" parent=\".\"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, " + list({at2[k][0], hasWater ? 3.f + k : 0.5f, at2[k][1]}) + ")\n" + (hasWater ? "" : "freeze = true\n") +
				"\n[node name=\"Forma\" type=\"CollisionShape3D\" parent=\"Objeto" + id + "\"]\nshape = SubResource(\"f_" + sh + "\")\n\n[node name=\"Malla\" type=\"MeshInstance3D\" parent=\"Objeto" + id + "\"]\nmesh = SubResource(\"m_" + sh + "\")\nmaterial_override = " + (hasSurf ? "ExtResource(\"3\")" : "SubResource(\"liso\")") + "\n";
		}
		std::string demo = "[gd_scene format=3]\n\n";
		if (whole) demo += "[ext_resource type=\"PackedScene\" path=\"res://entorno/entorno.tscn\" id=\"1\"]\n";
		if (hasWater) demo += "[ext_resource type=\"Script\" path=\"res://entorno/fondo_demo.gd\" id=\"5\"]\n";
		if (hasSurf) demo += "[ext_resource type=\"Material\" path=\"res://entorno/superficie_material.tres\" id=\"3\"]\n";
		demo += "[ext_resource type=\"Script\" path=\"res://entorno/camara_libre.gd\" id=\"4\"]\n\n"
			"[sub_resource type=\"SphereShape3D\" id=\"f_esfera\"]\n\n[sub_resource type=\"SphereMesh\" id=\"m_esfera\"]\n\n[sub_resource type=\"BoxShape3D\" id=\"f_caja\"]\n\n[sub_resource type=\"BoxMesh\" id=\"m_caja\"]\n\n[sub_resource type=\"StandardMaterial3D\" id=\"arena\"]\nalbedo_color = Color(" + std::string(hasWater ? "0.81, 0.74, 0.62" : "0.36, 0.4, 0.33") + ", 1)\n\n";
		if (!hasSurf) demo += "[sub_resource type=\"StandardMaterial3D\" id=\"liso\"]\nalbedo_color = Color(0.75, 0.42, 0.3, 1)\n\n";
		if (!hasWater) demo += "[sub_resource type=\"PlaneMesh\" id=\"suelo\"]\nsize = Vector2(200, 200)\n\n";
		if (!hasSky) demo += "[sub_resource type=\"ProceduralSkyMaterial\" id=\"azul\"]\n\n[sub_resource type=\"Sky\" id=\"cielo\"]\nsky_material = SubResource(\"azul\")\n\n[sub_resource type=\"Environment\" id=\"aire\"]\nbackground_mode = 2\nsky = SubResource(\"cielo\")\ntonemap_mode = 3\ntonemap_white = 16.0\n\n";
		demo += "[node name=\"Demo\" type=\"Node3D\"]\n\n";
		if (whole) demo += "[node name=\"Entorno\" parent=\".\" instance=ExtResource(\"1\")]\n\n";
		if (!hasSky) demo += "[node name=\"Aire\" type=\"WorldEnvironment\" parent=\".\"]\nenvironment = SubResource(\"aire\")\n\n[node name=\"Sol\" type=\"DirectionalLight3D\" parent=\".\"]\ntransform = Transform3D(0.7, -0.4, 0.59, 0, 0.83, 0.56, -0.71, -0.39, 0.58, 0, 50, 0)\nlight_energy = 1.0\nshadow_enabled = true\n\n";
		demo += std::string("[node name=\"Fondo\" type=\"MeshInstance3D\" parent=\".\"]\nmaterial_override = SubResource(\"arena\")\n") + (hasWater ? "script = ExtResource(\"5\")\n\n" : "mesh = SubResource(\"suelo\")\n\n");
		save(e / "demo.tscn", demo + "[node name=\"Camara\" type=\"Camera3D\" parent=\".\"]\ntransform = Transform3D(" + list({cx.x, cy.x, cz.x, cx.y, cy.y, cz.y, cx.z, cy.z, cz.z, eye.x, eye.y, eye.z}) + ")\nscript = ExtResource(\"4\")\nfov = 58.0\nfar = 2000.0\n" + objects);
		if (!inGame) save(g / "project.godot", "config_version=5\n\n[application]\n\nconfig/name=\"Entorno exportado\"\nrun/main_scene=\"res://entorno/demo.tscn\"\nconfig/features=PackedStringArray(\"4.3\", \"Forward Plus\")\n");
	}

	if (o.unity) {
		fs::path u = root / "unity", e = u / "Entorno";
		save(e / "Comun.cginc", embeddedText("templates/unity/Comun.cginc")); save(e / "Luz.cginc", embeddedText("templates/unity/Luz.cginc"));
		if (o.sky) save(e / "Cielo.shader", fill("unity/Cielo.shader", {{"PROPERTIES", unityProps(sky)}, {"UNIFORMS", unityUniforms(sky)}, {"CODE", code("sky")}, {"STEPS", std::to_string((int)sky.f("cloud_steps"))}}));
		if (o.surface) {
		const Param& oc = surf.at("outline_color");
		// ForwardBase lo dibuja Built-in y UniversalForward lo dibuja URP
		std::string pass; if (surf.f("outline_width") > 0) for (const char* m : {"ForwardBase", "UniversalForward"}) pass += fill("unity/Contorno.txt", {{"LIGHTMODE", m}});
		save(e / "Superficie.shader", fill("unity/Superficie.shader", {{"KIND", surf.f("transparency") > 0 ? "Transparent" : "Opaque"}, {"QUEUE", surf.f("transparency") > 0 ? "Transparent" : "Geometry"}, {"BLEND", surf.f("transparency") > 0 ? "			Blend One OneMinusSrcAlpha\n			ZWrite Off\n" : ""}, {"PROPERTIES", unityProps(surf)}, {"UNIFORMS", unityUniforms(surf)}, {"CODE", code("surface")}, {"OUTLINE_WIDTH", num(surf.f("outline_width"))}, {"OUTLINE_COLOR", "(" + list({oc.v[0], oc.v[1], oc.v[2], 1}) + ")"}, {"OUTLINE_PASS", pass}}));
		}
		if (o.water) save(e / "Agua.shader", fill("unity/Agua.shader", {{"PROPERTIES", unityProps(water)}, {"UNIFORMS", unityUniforms(water)}, {"CODE", code("water")}}));
		save(e / "SolEntorno.cs", embeddedText("templates/unity/SolEntorno.cs"));
		auto fl = [](std::initializer_list<float> v) { std::string s; for (float x : v) s += (s.empty() ? "" : ", ") + num(x) + "f"; return s; };
		// sin cielo nuevo se respetan el sol y la imagen de una exportacion anterior
		if (o.sky || !fs::exists(e / "Editor" / "MontarEntorno.cs")) save(e / "Editor" / "MontarEntorno.cs", fill("unity/MontarEntorno.cs", {{"LIGHT_FORWARD", fl({sun.dir.x, -sun.dir.y, -sun.dir.z})}, {"LIGHT_COLOR", fl({srgb.x, srgb.y, srgb.z})}, {"LIGHT_ENERGY", num(energy)}, {"AMBIENT", num(sky.f("ambient_energy"))}}));
		if (o.sky || !fs::exists(e / "cielo_panorama.hdr")) save(e / "cielo_panorama.hdr", hdr);
		if (o.sky) save(e / "ruido_nubes.png", noise);
		save(u / "LEEME.txt", sections(embeddedText("templates/unity/LEEME.txt"), fs::exists(e / "Cielo.shader"), fs::exists(e / "Superficie.shader"), fs::exists(e / "Agua.shader")));
	}

	if (o.unreal) {
		fs::path u = root / "unreal"; if (o.sky) save(u / "cielo_panorama.hdr", hdr);
		auto rgb = [&](const Param& p) { return "(" + list({srgbToLinear(p.v[0]), srgbToLinear(p.v[1]), srgbToLinear(p.v[2])}) + ")"; };
		auto values = [&](bool on, const ParamSet& s, const char* file) { if (!on) return; std::string all; for (auto& p : s.items) if (p.key.rfind("sonido_", 0) != 0) all += p.group + " / " + p.label + ": " + (p.type == Param::Color ? rgb(p) + " lineal" : p.type == Param::Choice ? p.choices[(int)p.v[0]] : num(p.v[0])) + "\n"; save(u / file, all); };
		values(o.sky, sky, "valores_cielo.txt"); values(o.surface, surf, "valores_material.txt"); values(o.water, water, "valores_agua.txt");
		save(u / "LEEME.txt", sections(fill("unreal/LEEME.txt", {{"PITCH", num(-std::asin(sun.dir.y) * 180 / kPi)}, {"YAW", num(std::atan2(-sun.dir.z, -sun.dir.x) * 180 / kPi)}, {"LIN", "(" + list({lin.x, lin.y, lin.z}) + ")"}, {"ENERGY", num(energy)},
			{"SHALLOW", rgb(water.at("shallow_color"))}, {"DEEP", rgb(water.at("deep_color"))}, {"UNDER", rgb(water.at("under_color"))}, {"VIS", num(water.f("under_visibility"))}, {"CLARITY", num(water.f("clarity"))}, {"WAVE_H", num(water.f("wave_height"))}, {"WAVE_L", num(water.f("wave_length"))}, {"WAVE_D", num(water.f("wave_direction"))}}), fs::exists(u / "valores_cielo.txt"), fs::exists(u / "valores_material.txt"), fs::exists(u / "valores_agua.txt")));
	}
}
