// Entorno Studio: cielos, materiales y agua para videojuegos.
#include "renderer.h"
#include "dialogs.h"
#include "embedded.h"
#include "exporter.h"
#include "project.h"
#include "sound.h"
#define GLFW_INCLUDE_NONE
#include <GLFW/glfw3.h>
#include "imgui.h"
#include "backends/imgui_impl_glfw.h"
#include "backends/imgui_impl_opengl3.h"
#define STB_IMAGE_IMPLEMENTATION
#include "stb_image.h"
#include "stb_image_write.h"
#include <chrono>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <functional>
#include <map>
#include <sstream>
#include <stdexcept>
#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#endif

enum Tool { SkyTool, ShaderTool, WaterTool, ExportTool };

// Galeria: cada seccion tiene una imagen con todas sus miniaturas y la lista de nombres en el mismo orden.
constexpr int kThumbW = 208, kThumbH = 132, kThumbCols = 8;
struct Gallery { GLuint tex = 0; int w = 1, h = 1; std::vector<std::string> names; int page = -1; std::string seen; };
struct Card { std::string name, category, what, when; bool stylized; };

struct App {
	ParamSet sky = makeSkyParams(), surf = makeSurfaceParams(), water = makeWaterParams();
	Weather weather;
	WaterSurface surface; std::vector<Floater> floaters; Renderer renderer;
	Sound sound; bool soundOn = true, soundReady = false;
	Tool tool = SkyTool; GLuint logo = 0; std::map<std::string, Gallery> galleries; int stylesTab = 0; bool swapShape = true;
	Camera camSky, camObj, camWater;
	float time = 0; bool paused = false;
	int shape = 0; Mesh custom; std::string customName;
	char exportDir[1024] = "", gameDir[1024] = ""; int engine = 0; std::string gameSeen = "?", doneSteps; GodotGame game;   // engine: 0 Godot, 1 Unity, 2 Unreal
	 ExportOptions exp; std::string projectPath, status; float statusTime = 0; bool statusBad = false;
	std::function<void()> pending; std::string pendingText; int pendingFrames = 0;   // tarea larga: pinta un aviso y la hace despues

	std::vector<ParamSet*> sets() { std::vector<ParamSet*> v{&sky, &surf, &water, &weather.main}; for (auto& l : weather.layers) v.push_back(&l); return v; }
	void say(const std::string& s, bool bad = false) { status = s; statusTime = bad ? 12.f : 6.f; statusBad = bad; }
	void later(const std::string& text, std::function<void()> f) { pending = std::move(f); pendingText = text; pendingFrames = 2; }
	void resetFloaters() {
		floaters.assign(4, {}); const float at[4][3] = {{1.2f, -1.5f, 0.42f}, {-1.8f, -3.2f, 0.5f}, {4.2f, -6.5f, 0.35f}, {0.3f, -5.2f, 0.5f}};
		for (int i = 0; i < 4; i++) { auto& f = floaters[i]; f.home = {at[i][0], 0, at[i][1]}; f.half = at[i][2]; f.spin = 0.12f * (i % 2 ? -1 : 1); f.yaw = i * 1.3f; f.pos = f.home; f.pos.y = surface.height(water, f.pos.x, f.pos.z, time); }
	}
	void dropFloaters() { for (auto& f : floaters) { f.pos = f.home; f.pos.y = 3.5f + 0.6f * (float)(&f - floaters.data()); f.vel = {}; f.wasAbove = true; } }
	enum Shot { FromAbove, Shore, WaterLine, Under, LookUp };
	void waterView(int k) {
		Camera& c = camWater; c = {}; c.fov = 58;
		auto look = [&](Vec3 eye, Vec3 at) { Vec3 d = at - eye; c.dist = length(d); d = normalize(d); c.pitch = -std::asin(d.y); c.yaw = std::atan2(-d.x, -d.z); c.target = at; };
		if (k == FromAbove) look({3, 4.6f, 7}, {0, -0.4f, -4}); else if (k == Shore) look({6.5f, 1.3f, 5}, {0, 0.1f, -5});
		else if (k == WaterLine) look({2.5f, surface.height(water, 2.5f, 0, time) + 0.02f, 0}, {0.5f, -0.15f, -7}); else if (k == Under) look({3.5f, -1.5f, -6.5f}, {0.8f, -2.9f, -15}); else look({0.4f, -2.2f, -10}, {1.2f, 0.3f, -4.5f});
	}
	void setShape(int s) { shape = s; renderer.setObject(s == 5 ? custom : makeShape((Shape)s)); }
	void loadModel(const std::string& p) {
		std::string err; Mesh m;
		if (!loadObj(p, m, err)) { say(err, true); return; }
		custom = std::move(m); customName = std::filesystem::u8path(p).filename().u8string(); setShape(5); say("Modelo cargado: " + customName);
	}
	void open(const std::string& p) {
		try { loadProject(p, sets()); projectPath = p; say("Proyecto abierto"); }
		catch (std::exception& e) { say(e.what(), true); }
	}
	void saveTo(const std::string& p) { try { saveProject(p, sets()); projectPath = p; say("Guardado en " + p); } catch (std::exception& e) { say(e.what(), true); } }
	void doExport() {
		exp.folder = exportDir; exp.time = time;
		try { exportAll(exp, renderer, sky, surf, water, weather); say(exp.game.empty() ? "Exportado en " + exp.folder : "Añadido a tu juego, en la carpeta \"entorno\""); }
		catch (const std::exception& e) { say(e.what(), true); doneSteps.clear(); }
	}

	void drop(const std::string& p) {
		std::string e = std::filesystem::u8path(p).extension().u8string(); for (char& c : e) c = (char)tolower((unsigned char)c);
		if (e == ".obj") { tool = ShaderTool; loadModel(p); }
		else if (e == ".entorno") open(p);
		else say("No sé abrir este tipo de archivo: " + e, true);
	}
	void update(float dt) {
		if (paused || dt <= 0) return;
		for (int i = 0; i < 4; i++) { time += dt / 4; stepFloaters(floaters, surface, water, time, dt / 4); }
		weather.update(dt);
	}
	// Se oye lo que se esta viendo: el clima en Cielo y Agua, y el agua en su seccion
	void listen(float dt, bool audible) {
		const Camera& c = tool == WaterTool ? camWater : camSky; Vec3 f = c.forward(); SoundScene s; s.surface = &surface; s.ear = c.eye(); s.right = normalize(cross(f, {0, 1, 0})); s.time = time;
		if (audible && !paused) { if (tool == WaterTool) s.water = &water; if (tool == WaterTool || tool == SkyTool) s.weather = &weather; }
		sound.update(s, dt);
	}
	View view(int w, int h) {
		View v; v.w = w; v.h = h; v.time = time; v.weather = &weather;
		if (tool == ShaderTool) { v.object = true;  v.cam = camObj; }
		else if (tool == SkyTool && sky.f("sky_altitude") > 0.01f) v.cam = camSky;   // por encima de las nubes no hay suelo
		else { v.scene = true; v.surface = &surface; v.floaters = &floaters; v.cam = tool == SkyTool ? camSky : camWater; }
		return v;
	}
	void ui(int w, int h);
	void paramsUi(ParamSet& s); void setUi(ParamSet& s); void weatherParamsUi(); void loadGalleries(); void exportUi(); void exportNow();
	std::string galleryUi(const std::string& id, const std::vector<Card>& cards, const std::string& current, bool pages);
	void viewport(ImVec2 size);
	void waterUi();
	void weatherUi();
	bool weatherTab = false;
};

static void tip(const char* t) { if (t && *t && ImGui::IsItemHovered(ImGuiHoveredFlags_DelayShort)) { ImGui::BeginTooltip(); ImGui::PushTextWrapPos(ImGui::GetFontSize() * 24); ImGui::TextUnformatted(t); ImGui::PopTextWrapPos(); ImGui::EndTooltip(); } }

void App::loadGalleries() {
	for (const char* id : {"cielo", "superficie", "agua", "clima"}) {
		const std::string base = std::string("assets/miniaturas/") + id; Gallery& g = galleries[id]; int n;
		std::istringstream l(embeddedText(base + ".txt")); for (std::string s; std::getline(l, s);) if (!s.empty()) g.names.push_back(s);
		auto& f = embeddedFile(base + ".jpg"); unsigned char* px = stbi_load_from_memory(f.data, (int)f.size, &g.w, &g.h, &n, 3); if (!px) throw std::runtime_error("No se pudieron leer las miniaturas");
		glGenTextures(1, &g.tex); glBindTexture(GL_TEXTURE_2D, g.tex); glPixelStorei(GL_UNPACK_ALIGNMENT, 1); glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB8, g.w, g.h, 0, GL_RGB, GL_UNSIGNED_BYTE, px); glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); stbi_image_free(px);
	}
}
// Dibuja las tarjetas y devuelve el nombre de la que se pulse
std::string App::galleryUi(const std::string& id, const std::vector<Card>& cards, const std::string& current, bool pages) {
	Gallery& g = galleries[id]; std::string picked; ImGui::PushID(id.c_str());
	const Card* cur = nullptr; for (auto& c : cards) if (c.name == current) cur = &c;
	const bool moved = g.seen != current; if (moved) { g.seen = current; if (cur) g.page = cur->stylized; } if (g.page < 0) g.page = 0;
	auto about = [](const Card& c) { if (!c.what.empty()) ImGui::TextWrapped("%s", c.what.c_str()); if (!c.when.empty()) { ImGui::TextColored({0.55f, 0.85f, 1, 1}, "Cuándo usarlo"); ImGui::TextWrapped("%s", c.when.c_str()); } };
	if (cur) { ImGui::SeparatorText(cur->name.c_str()); about(*cur); ImGui::Spacing(); }
	const float gap = 8, total = ImGui::GetContentRegionAvail().x, cw = std::floor((total - gap) / 2), ch = std::floor(cw * kThumbH / kThumbW), lh = ImGui::GetTextLineHeight();
	if (pages) for (int i = 0; i < 2; i++) {
		if (i) ImGui::SameLine(0, gap);
		const bool on = g.page == i; if (on) ImGui::PushStyleColor(ImGuiCol_Button, ImGui::GetStyleColorVec4(ImGuiCol_ButtonActive));
		if (ImGui::Button(i ? "Estilizados" : "Realistas", {cw, 30})) g.page = i;
		if (on) ImGui::PopStyleColor();
	}
	std::string cat; bool open = false; int col = 0;
	for (auto& c : cards) {
		if (pages && c.stylized != (g.page == 1)) continue;
		if (c.category != cat) { cat = c.category; col = 0; open = ImGui::CollapsingHeader(cat.c_str(), ImGuiTreeNodeFlags_DefaultOpen); }
		if (!open) continue;
		if (col++ % 2) ImGui::SameLine(0, gap);
		ImVec2 p = ImGui::GetCursorScreenPos(); if (ImGui::InvisibleButton(c.name.c_str(), {cw, ch + lh + 8})) picked = c.name;
		const bool sel = &c == cur, hov = ImGui::IsItemHovered(); auto* d = ImGui::GetWindowDrawList(); ImVec2 e(p.x + cw, p.y + ch + lh + 8);
		d->AddRectFilled(p, e, sel ? IM_COL32(28, 92, 128, 255) : hov ? IM_COL32(58, 68, 84, 255) : IM_COL32(38, 44, 56, 255), 6);
		size_t k = std::find(g.names.begin(), g.names.end(), c.name) - g.names.begin(); ImVec2 u0, u1;
		if (k < g.names.size()) {
			float x = (float)(k % kThumbCols) * kThumbW, y = (float)(k / kThumbCols) * kThumbH; u0 = {(x + 0.5f) / g.w, (y + 0.5f) / g.h}; u1 = {(x + kThumbW - 0.5f) / g.w, (y + kThumbH - 0.5f) / g.h};
			d->AddImageRounded((ImTextureID)(intptr_t)g.tex, p, {e.x, p.y + ch}, u0, u1, IM_COL32_WHITE, 6, ImDrawFlags_RoundCornersTop);
		}
		d->PushClipRect(p, {e.x - 4, e.y}, true); d->AddText({p.x + 7, p.y + ch + 3}, IM_COL32_WHITE, c.name.c_str()); d->PopClipRect();
		if (sel) d->AddRect(p, e, IM_COL32(110, 205, 255, 255), 6, 0, 2.5f);
		if (hov && ImGui::BeginTooltip()) {
			ImGui::PushTextWrapPos(kThumbW * 1.6f); if (k < g.names.size()) ImGui::Image((ImTextureID)(intptr_t)g.tex, {kThumbW * 1.5f, kThumbH * 1.5f}, u0, u1);
			ImGui::TextUnformatted(c.name.c_str()); ImGui::Separator(); about(c); ImGui::PopTextWrapPos(); ImGui::EndTooltip();
		}
	}
	ImGui::PopID(); return picked;
}
// Dos pestanas: elegir un estilo por su imagen, o retocar sus valores
void App::setUi(ParamSet& s) {
	if (!ImGui::BeginTabBar(("estilos" + s.id).c_str())) return;
	if (ImGui::BeginTabItem("Estilos")) {
		std::vector<Card> cards; for (auto& p : s.presets) cards.push_back({p.name, p.category, p.what, p.when, p.stylized});
		if (&s == &surf) { ImGui::Checkbox("Cambiar también el objeto de prueba", &swapShape); tip("Cada material se enseña en la forma que mejor le sienta. Si has cargado tu modelo, se queda el tuyo."); }
		std::string pick = galleryUi(s.id, cards, s.current, true);
		for (auto& p : s.presets) if (p.name == pick) { s.apply(p); if (&s == &surf && swapShape && shape != 5) setShape(p.shape); break; }
		ImGui::EndTabItem();
	}
	if (ImGui::BeginTabItem("Ajustes", nullptr, stylesTab ? ImGuiTabItemFlags_SetSelected : 0)) { stylesTab = 0; paramsUi(s); ImGui::EndTabItem(); }
	ImGui::EndTabBar();
}
void App::paramsUi(ParamSet& s) {
	ImGui::Spacing();
	std::string group; bool open = false; int n = 0;
	for (auto& p : s.items) {
		if (p.group.empty()) continue;
		if (p.group != group) { group = p.group; ImGui::SetNextItemOpen(n++ < 3, ImGuiCond_Once); open = ImGui::CollapsingHeader(group.c_str()); }
		if (!open) continue;
		ImGui::PushID(p.key.c_str());
		ImGui::TextUnformatted(p.label.c_str()); tip(p.help.c_str());
		bool changed = std::memcmp(p.v, p.def, sizeof p.v) != 0;
		if (changed) { ImGui::SameLine(ImGui::GetContentRegionMax().x - 26); if (ImGui::SmallButton("×")) std::memcpy(p.v, p.def, sizeof p.v); tip("Volver al valor inicial"); }
		ImGui::SetNextItemWidth(-1);
		switch (p.type) {
			case Param::Color: ImGui::ColorEdit3("##v", p.v); break;
			case Param::Int: { int v = (int)p.v[0]; if (ImGui::SliderInt("##v", &v, (int)p.min, (int)p.max, "%d", ImGuiSliderFlags_AlwaysClamp)) p.v[0] = (float)v; break; }
			case Param::Bool: { bool v = p.v[0] > 0.5f; if (ImGui::Checkbox("##v", &v)) p.v[0] = v; break; }
			case Param::Choice: { int v = (int)p.v[0]; if (ImGui::BeginCombo("##v", p.choices[v].c_str())) { for (int k = 0; k < (int)p.choices.size(); k++) if (ImGui::Selectable(p.choices[k].c_str(), k == v)) p.v[0] = (float)k; ImGui::EndCombo(); } break; }
			default: ImGui::SliderFloat("##v", &p.v[0], p.min, p.max, p.max - p.min < 0.1f ? "%.4f" : p.max - p.min > 50 ? "%.1f" : "%.2f", ImGuiSliderFlags_AlwaysClamp);
		}
		tip(p.help.c_str());
		ImGui::PopID();
	}
	ImGui::Spacing();
	if (!s.presets.empty() && ImGui::Button("Restablecer todo")) s.reset();
}

void App::waterUi() {
	ImGui::SeparatorText("Mirar desde");
	const char* names[] = {"Arriba", "La orilla", "Media cámara dentro", "Bajo el agua", "Hacia la superficie"};
	for (int i = 0; i < 5; i++) { if (i == 1 || i == 2 || i == 4) ImGui::SameLine(); if (ImGui::Button(names[i])) waterView(i); }
	ImGui::SeparatorText("Probar la física");
	if (ImGui::Button("Soltar objetos")) dropFloaters();
	tip("Los deja caer desde el aire: levantan gotas y ondas, se hunden y salen a flote según Flotación y Resistencia.");
	ImGui::SameLine(); ImGui::TextDisabled("o haz clic en el agua");
	setUi(water);
}

void App::weatherUi() {
	if (ImGui::RadioButton("Sin clima", !weather.on())) weather.main.at("activo").v[0] = 0;
	ImGui::SameLine(); if (ImGui::RadioButton(weather.current.empty() ? "Con clima" : weather.current.c_str(), weather.on())) { if (weather.current.empty()) weather.apply("Lluvia"); else weather.main.at("activo").v[0] = 1; }
	if (!ImGui::BeginTabBar("climas")) return;
	if (ImGui::BeginTabItem("Climas")) {
		std::vector<Card> cards; for (auto& p : weather.presets) cards.push_back({p.name, p.category, "", weatherHelp(p.category), false});
		std::string pick = galleryUi("clima", cards, weather.on() ? weather.current : "", false); if (!pick.empty()) weather.apply(pick);
		ImGui::EndTabItem();
	}
	if (ImGui::BeginTabItem("Ajustes", nullptr, stylesTab ? ImGuiTabItemFlags_SetSelected : 0)) { stylesTab = 0; if (weather.on()) weatherParamsUi(); else ImGui::TextWrapped("Elige antes un clima."); ImGui::EndTabItem(); }
	ImGui::EndTabBar();
}
void App::weatherParamsUi() {
	ImGui::Spacing(); if (ImGui::Button("Lanzar un rayo")) { Vec3 f = camSky.forward(); weather.strike(std::atan2(f.x, f.z)); }
	tip("Cae justo delante, para verlo sin esperar.");
	ImGui::PushID("ajustes"); paramsUi(weather.main); ImGui::PopID();
	ImGui::SeparatorText("Partículas");
	for (int i = 0; i < Weather::kLayers; i++) {
		auto& l = weather.layers[i]; ImGui::PushID(i); Param& on = l.at("activa"); std::string name = "Capa " + std::to_string(i + 1) + ": " + (on.v[0] > 0.5f ? l.at("forma").choices[(int)l.f("forma")] : "vacía");
		if (ImGui::CollapsingHeader((name + "###capa").c_str())) paramsUi(l);
		ImGui::PopID();
	}
}

void App::viewport(ImVec2 size) {
	View v = view(std::max(16, (int)size.x), std::max(16, (int)size.y));
	Camera& cam = tool == ShaderTool ? camObj : tool == SkyTool ? camSky : camWater;
	ImVec2 at = ImGui::GetCursorScreenPos(); ImGuiIO& io = ImGui::GetIO();
	ImGui::InvisibleButton("vista", size, ImGuiButtonFlags_MouseButtonLeft | ImGuiButtonFlags_MouseButtonRight | ImGuiButtonFlags_MouseButtonMiddle);
	bool hover = ImGui::IsItemHovered(), active = ImGui::IsItemActive();
	if (active && (io.MouseDelta.x != 0 || io.MouseDelta.y != 0)) {
		if (ImGui::IsMouseDown(ImGuiMouseButton_Right) || ImGui::IsMouseDown(ImGuiMouseButton_Left)) {
			float dir = tool == SkyTool ? -1.f : 1.f;   // en el cielo se mira alrededor; en el resto se gira el objeto
			cam.yaw -= io.MouseDelta.x * 0.006f * dir * (tool == SkyTool ? 0.6f : 1); cam.pitch = clampf(cam.pitch + io.MouseDelta.y * 0.006f * dir * (tool == SkyTool ? 0.6f : 1), -1.5f, 1.5f);
		} else if (ImGui::IsMouseDown(ImGuiMouseButton_Middle)) {
			Vec3 f = cam.forward(), r = normalize(cross(f, {0, 1, 0})), u = cross(r, f); float k = cam.dist * 0.0015f;
			cam.target = cam.target - r * (io.MouseDelta.x * k) + u * (io.MouseDelta.y * k);
		}
	}
	if (hover && io.MouseWheel != 0) { if (tool == SkyTool) cam.fov = clampf(cam.fov - io.MouseWheel * 4, 20, 100); else cam.dist = clampf(cam.dist * std::pow(0.88f, io.MouseWheel), 0.5f, 80.f); }
	// la camara no atraviesa el fondo
	if (tool == WaterTool) { Vec3 e = cam.eye(); float lift = seabed(e.x, e.z) + 0.35f - e.y; if (lift > 0) cam.target.y += lift; }
	v.cam = cam;
	if (tool == WaterTool && hover && ImGui::IsMouseReleased(ImGuiMouseButton_Left) && io.MouseDragMaxDistanceSqr[0] < 25) {
		Vec3 f = cam.forward(), r = normalize(cross(f, {0, 1, 0})), u = cross(r, f); float th = std::tan(cam.fov * kPi / 360);
		Vec3 ray = normalize(f + r * (((io.MousePos.x - at.x) / size.x * 2 - 1) * th * size.x / size.y) + u * ((1 - (io.MousePos.y - at.y) / size.y * 2) * th)), eye = cam.eye();
		float t = -eye.y / (std::fabs(ray.y) > 1e-4f ? ray.y : 1e-4f);
		if (t > 0 && t < 60) { Vec3 p = eye + ray * t; surface.splash(p.x, p.z, time, water.f("splash") * 1.5f); for (auto& b : floaters) { Vec3 k = b.pos - p; k.y = 0; float l = length(k); if (l < 3) b.vel = b.vel + normalize(k + Vec3{0.01f, 0, 0}) * (3 - l) * 1.0f + Vec3{0, (3 - l) * 0.8f, 0}; } }
	}
	renderer.render(v, weather.sky(sky), surf, water);
	ImDrawList* d = ImGui::GetWindowDrawList();
	d->AddImage((ImTextureID)(intptr_t)renderer.output(), at, ImVec2(at.x + size.x, at.y + size.y), ImVec2(0, 1), ImVec2(1, 0));
	const char* hint = tool == SkyTool ? "Arrastra para mirar alrededor · rueda: zoom" : tool == WaterTool ? "Clic: tocar el agua · arrastra: girar · rueda: acercar · botón central: desplazar" : "Arrastra para girar · rueda: acercar · botón central: desplazar";
	ImVec2 ts = ImGui::CalcTextSize(hint); d->AddRectFilled(ImVec2(at.x + 10, at.y + size.y - ts.y - 20), ImVec2(at.x + 26 + ts.x, at.y + size.y - 8), IM_COL32(0, 0, 0, 110), 6); d->AddText(ImVec2(at.x + 18, at.y + size.y - ts.y - 14), IM_COL32(255, 255, 255, 220), hint);
	if (statusTime > 0) {
		statusTime -= io.DeltaTime; float wrap = std::min(size.x - 60, 700.f); ts = ImGui::CalcTextSize(status.c_str(), nullptr, false, wrap); ImVec2 o(at.x + 14, at.y + 14);
		d->AddRectFilled(o, ImVec2(o.x + ts.x + 24, o.y + ts.y + 16), statusBad ? IM_COL32(140, 35, 30, 235) : IM_COL32(20, 75, 95, 235), 6); d->AddText(ImGui::GetFont(), ImGui::GetFontSize(), ImVec2(o.x + 12, o.y + 8), IM_COL32_WHITE, status.c_str(), nullptr, wrap);
	}
	if (pendingFrames > 0) { ts = ImGui::CalcTextSize(pendingText.c_str()); ImVec2 c(at.x + size.x / 2, at.y + size.y / 2); d->AddRectFilled(ImVec2(c.x - ts.x / 2 - 24, c.y - 24), ImVec2(c.x + ts.x / 2 + 24, c.y + 24), IM_COL32(10, 14, 20, 230), 8); d->AddText(ImVec2(c.x - ts.x / 2, c.y - ts.y / 2), IM_COL32_WHITE, pendingText.c_str()); }
}

void App::exportNow() {
	const bool godot = engine == 0, inGame = godot && !game.folder.empty(), climate = godot && exp.weather && weather.on();
	exp.godot = godot; exp.unity = engine == 1; exp.unreal = engine == 2; exp.game = inGame ? game.folder : "";
	std::string keep = exportDir; if (godot) snprintf(exportDir, sizeof exportDir, "%s", gameDir);
	const bool scene = exp.sky || exp.water || climate; int n = 1; auto step = [&](const std::string& t) { doneSteps += std::to_string(n++) + ". " + t + "\n\n"; }; doneSteps.clear();
	if (godot) {
		if (!inGame) step("Abre Godot, pulsa Importar y elige el project.godot de la carpeta \"godot\". Pulsa F5 para verlo.");
		if (inGame) step("Vuelve a Godot y abre tu escena 3D.");
		if (inGame) step("En «Sistema de Archivos», abajo a la izquierda, abre la carpeta \"entorno\".");
		if (scene) step(inGame ? "Arrastra entorno.tscn a tu escena. Lleva todo montado." : "Todo está en una sola escena: entorno/entorno.tscn.");
		if (exp.surface) step("Para el material, arrastra superficie_material.tres encima de tu objeto.");
		if (scene && exp.sky && inGame) step("Si ves un triángulo amarillo, tu escena ya tenía otro cielo u otro sol. Pasa el ratón y te dice cuál borrar.");
	} else if (engine == 1) { step("Copia la carpeta \"Entorno\" (dentro de \"unity\") en Assets."); step("Sigue el LEEME.txt: hay un menú que monta la escena."); }
	else { step("Unreal no admite estos shaders. Se exportan la imagen del cielo y los valores."); step("El LEEME.txt de la carpeta \"unreal\" explica dónde va cada uno."); }
	doExport(); snprintf(exportDir, sizeof exportDir, "%s", keep.c_str()); gameSeen = gameDir; if (!inGame && godot) game = findGodotGame(gameDir);
}
// Una pantalla por motor, con los pasos en orden. En Godot se escribe directamente dentro del juego.
void App::exportUi() {
	const char* engines[] = {"Godot 4", "Unity", "Unreal"}; const float bw = std::floor((ImGui::GetContentRegionAvail().x - 16) / 3);
	ImGui::SeparatorText("¿Para qué motor?");
	for (int i = 0; i < 3; i++) {
		if (i) ImGui::SameLine(0, 8);
		const bool on = engine == i; if (on) ImGui::PushStyleColor(ImGuiCol_Button, ImGui::GetStyleColorVec4(ImGuiCol_ButtonActive));
		if (ImGui::Button(engines[i], {bw, 32}) && !on) { engine = i; doneSteps.clear(); }
		if (on) ImGui::PopStyleColor();
	}
	const ImVec4 good(0.5f, 0.9f, 0.6f, 1), warn(1, 0.8f, 0.45f, 1);
	auto note = [](const ImVec4& c, const std::string& t) { ImGui::PushStyleColor(ImGuiCol_Text, c); ImGui::TextWrapped("%s", t.c_str()); ImGui::PopStyleColor(); };
	bool ready = true; const bool godot = engine == 0; char* dir = godot ? gameDir : exportDir; const int cap = sizeof gameDir;

	ImGui::SeparatorText(godot ? "1. La carpeta de tu juego" : "1. Dónde guardarlo");
	ImGui::SetNextItemWidth(-1); ImGui::InputTextWithHint("##dir", godot ? "Donde está tu project.godot" : "Carpeta", dir, cap);
	if (haveDialogs()) {
		if (ImGui::Button("Elegir…")) { auto p = pickFolderDialog(godot ? "Elige la carpeta de tu juego de Godot" : "Carpeta donde exportar"); if (!p.empty()) snprintf(dir, cap, "%s", p.c_str()); }
		ImGui::SameLine(); ImGui::BeginDisabled(!dir[0]); if (ImGui::Button("Abrir carpeta")) showFolder(dir); ImGui::EndDisabled();
	}
	if (godot) {
		if (gameSeen != gameDir) { gameSeen = gameDir; game = findGodotGame(gameDir); doneSteps.clear(); }
		if (!gameDir[0]) { ready = false; ImGui::TextWrapped("¿Aún no tienes juego? Elige una carpeta vacía y te creo un proyecto de prueba."); }
		else if (game.folder.empty()) note(warn, "Aquí no hay ningún juego de Godot. Si sigues, crearé un proyecto de prueba en una carpeta \"godot\".");
		else if (!game.godot4) { ready = false; note(warn, "«" + game.name + "» es de Godot 3. Hace falta Godot 4."); }
		else { note(good, "Juego encontrado: " + game.name); if (game.compatibility) note(warn, "Usa el modo Compatibility: los colores saldrán algo distintos. Forward+ se parece más a lo que ves aquí."); }
	}

	ImGui::SeparatorText("2. Qué quieres llevarte"); const bool before[] = {exp.sky, exp.surface, exp.water, exp.weather};
	ImGui::Checkbox("Cielo", &exp.sky); tip("Cielo, nubes, sol, niebla y sombra de las nubes");
	if (godot) {
		bool w = exp.weather && weather.on(); ImGui::BeginDisabled(!weather.on()); if (ImGui::Checkbox("Clima", &w)) exp.weather = w; ImGui::EndDisabled();
		ImGui::SameLine(); ImGui::TextDisabled("%s", weather.on() ? weather.current.c_str() : "(sin elegir: Cielo > Clima)");
	}
	ImGui::Checkbox("Agua", &exp.water); tip(godot ? "Agua con olas, física, salpicaduras y vista bajo el agua" : "El aspecto del agua, sin física");
	ImGui::Checkbox("Material para tus objetos", &exp.surface); tip("El de la sección Shaders");
	if (before[0] != exp.sky || before[1] != exp.surface || before[2] != exp.water || before[3] != exp.weather) doneSteps.clear();
	const bool climate = godot && exp.weather && weather.on(), any = exp.sky || exp.surface || exp.water || climate;

	ImGui::SeparatorText(godot ? "3. Añadirlo" : "3. Exportar");
	const bool inGame = godot && !game.folder.empty();
	ImGui::BeginDisabled(!ready || !dir[0] || !any);
	if (ImGui::Button(inGame ? "Añadir a mi juego" : godot ? "Crear proyecto de prueba" : "Exportar", {-1, 42})) later(inGame ? "Añadiendo a tu juego…" : "Exportando…", [this] { exportNow(); });
	ImGui::EndDisabled();
	if (inGame) tip("Solo escribe en la carpeta \"entorno\" de tu juego. No toca nada más.");
	if (!any) note(warn, "Marca al menos una cosa.");
	if (!doneSteps.empty() && pendingFrames == 0 && !pending) { ImGui::Spacing(); ImGui::SeparatorText("¡Listo! Ahora, en tu motor"); ImGui::TextWrapped("%s", doneSteps.c_str()); }
	else if (inGame && any && ready) ImGui::TextWrapped("Si ya lo habías añadido antes, se actualiza. Tu escena sigue funcionando.");

	if (exp.sky || engine == 1) if (ImGui::CollapsingHeader("Más opciones")) {
		int k = exp.panorama == 1024 ? 0 : exp.panorama == 2048 ? 1 : 2; const char* res[] = {"1024 × 512", "2048 × 1024", "4096 × 2048"};
		ImGui::TextUnformatted("Imagen 360 del cielo"); tip("Una foto fija del cielo, por si la quieres para otra cosa"); ImGui::SetNextItemWidth(-1); if (ImGui::Combo("##res", &k, res, 3)) exp.panorama = 1024 << k;
	}
}

void App::ui(int w, int h) {
	ImGuiIO& io = ImGui::GetIO();
	if (io.KeyCtrl && !io.WantTextInput) {
		if (ImGui::IsKeyPressed(ImGuiKey_S, false) && !projectPath.empty()) saveTo(projectPath);
	}
	ImGuiWindowFlags fl = ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings | ImGuiWindowFlags_NoBringToFrontOnFocus;
	const float bar = 46, side = std::min(370.f, w * 0.4f);
	ImGui::SetNextWindowPos({0, 0}); ImGui::SetNextWindowSize({(float)w, bar}); ImGui::Begin("barra", nullptr, fl);
	if (logo) { ImGui::Image((ImTextureID)(intptr_t)logo, {32, 32}); tip("Entorno Studio"); ImGui::SameLine(0, 12); }
	const char* tabs[] = {"Cielo", "Shaders", "Agua", "Exportar"};
	for (int i = 0; i < 4; i++) {
		if (i) ImGui::SameLine();
		bool on = tool == i; if (on) ImGui::PushStyleColor(ImGuiCol_Button, ImGui::GetStyleColorVec4(ImGuiCol_ButtonActive));
		if (ImGui::Button(tabs[i], {110, 30})) tool = (Tool)i;
		if (on) ImGui::PopStyleColor();
	}
	ImGui::SameLine(0, 30); if (ImGui::Button(paused ? "Reanudar" : "Pausar", {90, 30})) paused = !paused;
	ImGui::SameLine(); ImGui::BeginDisabled(!soundReady); if (ImGui::Button(soundOn && soundReady ? "Sonido: sí" : "Sonido: no", {110, 30})) soundOn = !soundOn; ImGui::EndDisabled(); tip("El agua suena en su sección, y el clima en Cielo y en Agua. Solo cambia lo que oyes aquí, no lo que exportas.");
	if (haveDialogs()) {
		ImGui::SameLine(std::max(ImGui::GetCursorPosX() + 770, w - 210.f)); if (ImGui::Button("Abrir…", {90, 30})) { auto p = openFileDialog("Abrir proyecto", "Proyecto de Entorno Studio", "*.entorno"); if (!p.empty()) open(p); }
		ImGui::SameLine(); if (ImGui::Button("Guardar…", {100, 30})) { auto p = saveFileDialog("Guardar proyecto", "Proyecto de Entorno Studio", "*.entorno", "entorno"); if (!p.empty()) saveTo(p); }
	}
	ImGui::End();

	ImGui::SetNextWindowPos({0, bar}); ImGui::SetNextWindowSize({side, h - bar}); ImGui::Begin("panel", nullptr, fl & ~ImGuiWindowFlags_NoScrollbar);
	ImGui::PushItemWidth(ImGui::GetContentRegionAvail().x * 0.58f);
	if (tool == SkyTool) {
		if (ImGui::BeginTabBar("cieloclima")) {
			ImGuiTabItemFlags pick = weatherTab ? ImGuiTabItemFlags_SetSelected : 0; weatherTab = false;
			if (ImGui::BeginTabItem("Cielo y nubes")) {
				if (weather.on() && weather.main.f("cielo_mezcla") > 0.01f) { ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 0.8f, 0.45f, 1)); ImGui::TextWrapped("El clima «%s» está cambiando este cielo. Para verlo tal cual, baja «Cuánto cambia tu cielo» en Clima.", weather.current.empty() ? "elegido" : weather.current.c_str()); ImGui::PopStyleColor(); }
				setUi(sky); ImGui::EndTabItem();
			}
			if (ImGui::BeginTabItem("Clima", nullptr, pick)) { weatherUi(); ImGui::EndTabItem(); }
			ImGui::EndTabBar();
		}
	}
	else if (tool == ShaderTool) {
		ImGui::SeparatorText("Objeto de prueba"); const char* shapes[] = {"Esfera", "Nudo", "Cubo", "Planta", "Gema"};
		for (int i = 0; i < 5; i++) { if (i && i != 3) ImGui::SameLine(); if (ImGui::RadioButton(shapes[i], shape == i)) setShape(i); }
		if (!custom.pos.empty() && ImGui::RadioButton(customName.c_str(), shape == 5)) setShape(5);
		if (haveDialogs() && ImGui::Button("Probar con mi modelo (.obj)…")) { auto p = openFileDialog("Modelo", "Modelo OBJ", "*.obj"); if (!p.empty()) loadModel(p); }
		if (ImGui::CollapsingHeader("¿Qué es un shader?")) ImGui::TextWrapped("Es la receta que le dice a la tarjeta gráfica de qué color pintar cada punto de un objeto según la luz. Tiene tres partes: el color propio (Color y dibujo), cómo rebota la luz (Reflejos y Relieve) y los efectos.\n\nEmpieza por un estilo listo y mueve \"Rugosidad\" y \"Realista → dibujo\": son los que más se notan. Deja el ratón sobre cualquier ajuste para ver qué hace. La luz es la del cielo que hayas creado.");
		setUi(surf);
	} else if (tool == WaterTool) waterUi();
	else {
		exportUi();
	}
	ImGui::PopItemWidth(); ImGui::End();

	ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, {0, 0}); ImGui::SetNextWindowPos({side, bar}); ImGui::SetNextWindowSize({w - side, h - bar}); ImGui::Begin("escena", nullptr, fl | ImGuiWindowFlags_NoScrollWithMouse);
	viewport({std::max(w - side, 16.f), std::max(h - bar, 16.f)}); ImGui::End(); ImGui::PopStyleVar();
}

static void style(float scale) {
	ImGui::StyleColorsDark(); ImGuiStyle& s = ImGui::GetStyle(); s.WindowRounding = 0; s.FrameRounding = 4; s.GrabRounding = 4; s.WindowBorderSize = 0; s.FramePadding = {8, 5}; s.ItemSpacing = {8, 6}; s.ScrollbarSize = 12;
	auto c = [&](ImGuiCol i, float r, float g, float b, float a = 1) { s.Colors[i] = {r, g, b, a}; };
	c(ImGuiCol_WindowBg, 0.09f, 0.10f, 0.12f); c(ImGuiCol_FrameBg, 0.16f, 0.18f, 0.21f); c(ImGuiCol_FrameBgHovered, 0.2f, 0.24f, 0.28f); c(ImGuiCol_FrameBgActive, 0.2f, 0.28f, 0.33f);
	c(ImGuiCol_Button, 0.18f, 0.21f, 0.25f); c(ImGuiCol_ButtonHovered, 0.2f, 0.36f, 0.45f); c(ImGuiCol_ButtonActive, 0.13f, 0.45f, 0.58f); c(ImGuiCol_Header, 0.15f, 0.18f, 0.22f); c(ImGuiCol_HeaderHovered, 0.2f, 0.3f, 0.36f); c(ImGuiCol_HeaderActive, 0.18f, 0.36f, 0.44f);
	c(ImGuiCol_SliderGrab, 0.3f, 0.7f, 0.82f); c(ImGuiCol_SliderGrabActive, 0.45f, 0.82f, 0.92f); c(ImGuiCol_CheckMark, 0.45f, 0.82f, 0.92f);
	auto& f = embeddedFile("assets/DejaVuSans.ttf"); ImFontConfig cfg; cfg.FontDataOwnedByAtlas = false; static const ImWchar ranges[] = {0x20, 0xFF, 0x2010, 0x2026, 0x2190, 0x2193, 0};
	ImGui::GetIO().Fonts->AddFontFromMemoryTTF((void*)f.data, (int)f.size, 15 * scale, &cfg, ranges); ImGui::GetIO().IniFilename = nullptr;
}
static void savePng(const std::string& p, int w, int h, const std::vector<unsigned char>& px) { if (!stbi_write_png(p.c_str(), w, h, 3, px.data(), w * 3)) throw std::runtime_error("No se pudo escribir " + p); }

// Las miniaturas se generan a mano con  --miniaturas assets/miniaturas cielo|superficie|agua|clima  cada vez que cambia algun estilo.
static void writeThumbs(App& a, const std::string& dir, const std::string& set) {
	const ParamSet sky0 = a.sky; std::vector<std::string> names; const bool wx = set == "clima"; ParamSet& s = set == "cielo" ? a.sky : set == "agua" ? a.water : a.surf;
	if (wx) for (auto& p : a.weather.presets) names.push_back(p.name); else for (auto& p : s.presets) names.push_back(p.name);
	const int rows = ((int)names.size() + kThumbCols - 1) / kThumbCols, W = kThumbW * kThumbCols; std::vector<unsigned char> px(W * kThumbH * rows * 3);
	for (size_t k = 0; k < names.size(); k++) {
		const int q = wx ? 1 : 2; View v = {}; v.w = kThumbW * q; v.h = kThumbH * q;   // la lluvia y la nieve se pierden al reducir
		if (wx) a.weather.apply(a.weather.presets[k]); else s.apply(s.presets[k]);
		if (set == "superficie") { a.setShape(s.presets[k].shape); a.tool = ShaderTool; } else a.tool = set == "agua" ? WaterTool : SkyTool;
		if (wx) for (auto& l : a.weather.layers) if (l.f("activa") > 0.5f && l.f("tamano") < 0.5f) { l.at("tamano").v[0] *= 2.2f; l.at("opacidad").v[0] = 1; }   // exagerado, para distinguirlos en pequeño
		if (wx) { for (int i = 0; i < 40; i++) a.weather.update(0.02f); a.weather.boltTime = 1e9f; a.weather.flash = 0; if (a.weather.main.f("rayos_activos") > 0.5f) { Vec3 f = a.camSky.forward(); a.weather.strike(std::atan2(f.x, f.z) + 0.1f); a.weather.update(0.03f); } }
		else if (set != "superficie") a.weather.main.at("activo").v[0] = 0;
		// lo que brilla o es transparente se entiende mejor con un cielo oscuro
		if (set != "cielo") { a.sky = sky0; const std::string& m = names[k]; if (set == "superficie" ? s.f("transparency") > 0.6f && m != "Cristal" || m == "Neón" : m == "Mágica" || m == "Bioluminiscente") a.sky.apply(std::string(set == "agua" ? "Noche inmensa" : "Ocaso en el bosque")); }
		View n = a.view(v.w, v.h); if (set == "superficie") n.cam.dist = 3.2f; else if (set == "agua") n.cam.dist *= 0.85f; else if (wx) n.cam.fov = 50;
		a.renderer.refresh(); a.renderer.render(n, a.weather.sky(a.sky), a.surf, a.water);
		auto big = a.renderer.readOutput(); int ox = (int)(k % kThumbCols) * kThumbW, oy = (int)(k / kThumbCols) * kThumbH;
		for (int y = 0; y < kThumbH; y++) for (int x = 0; x < kThumbW; x++) for (int c = 0; c < 3; c++) { int i = (y * q * n.w + x * q) * 3 + c, j = (q - 1) * 3, r = (q - 1) * n.w * 3; px[((oy + y) * W + ox + x) * 3 + c] = (unsigned char)((big[i] + big[i + j] + big[i + r] + big[i + r + j] + 2) / 4); }
	}
	a.sky = sky0; std::filesystem::create_directories(std::filesystem::u8path(dir)); const std::string base = dir + "/" + set;
	if (!stbi_write_jpg((base + ".jpg").c_str(), W, kThumbH * rows, 3, px.data(), 86)) throw std::runtime_error("No se pudo escribir " + base);
	std::ofstream l(std::filesystem::u8path(base + ".txt"), std::ios::binary); for (auto& n : names) l << n << "\n";
}

static int run(int argc, char** argv) {
	// Uso sin ventana (pruebas):  --captura cielo|shaders|agua|exportar salida.png [--ui] [--estilo "Nombre"]... [--clima "Nombre"] [--mezcla 0-1] [--rayo segundos] [--forma 0-4] [--vista 0-4] [--salpicar segundos]
	//                             --sonido salida.wav segundos   graba lo que se oye en Agua (a los 2 s suelta los objetos)
	//                             --exportar carpeta [--solo cielo,material,agua]       y opcionalmente un proyecto .entorno
	std::string wav; float wavSeconds = 0; std::string shot, out, exportTo, project, only, climate, thumbs, thumbSet; bool adjust = false; std::string gameTo; float bolt = -1, blend = -1; bool uiShot = false; std::vector<std::string> styles; int look = 0, shape = 0; float when = 20, hit = -1, zoom = 0, yaw = 1e9f, pitch = 1e9f;
	for (int i = 1; i < argc; i++) {
		std::string a = argv[i]; auto next = [&] { if (++i >= argc) throw std::runtime_error("Falta un valor después de " + a); return std::string(argv[i]); };
		if (a == "--captura") { shot = next(); out = next(); } else if (a == "--ui") uiShot = true; else if (a == "--ajustes") adjust = true; else if (a == "--sonido") { wav = next(); wavSeconds = std::stof(next()); } else if (a == "--miniaturas") { thumbs = next(); thumbSet = next(); } else if (a == "--clima") climate = next(); else if (a == "--rayo") bolt = std::stof(next()); else if (a == "--mezcla") blend = std::stof(next()); else if (a == "--estilo") styles.push_back(next()); else if (a == "--exportar") exportTo = next(); else if (a == "--solo") only = next(); else if (a == "--juego") gameTo = next();
		else if (a == "--vista") look = std::stoi(next()); else if (a == "--forma") shape = std::stoi(next());
		else if (a == "--tiempo") when = std::stof(next()); else if (a == "--salpicar") hit = std::stof(next()); else if (a == "--zoom") zoom = std::stof(next()); else if (a == "--giro") yaw = std::stof(next()); else if (a == "--inclinacion") pitch = std::stof(next());
		else project = a;
	}
	bool batch = !wav.empty() || !gameTo.empty() || !thumbs.empty() || !shot.empty() || !exportTo.empty();
	glfwSetErrorCallback([](int, const char* m) { fprintf(stderr, "GLFW: %s\n", m); });
	if (!glfwInit()) throw std::runtime_error("No se pudo iniciar la ventana");
	glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3); glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3); glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE); glfwWindowHint(GLFW_OPENGL_FORWARD_COMPAT, 1);
	glfwWindowHint(GLFW_SCALE_TO_MONITOR, 1); if (batch) glfwWindowHint(GLFW_VISIBLE, 0);
	int W = 1440, H = 860; GLFWwindow* win = glfwCreateWindow(W, H, "Entorno Studio", nullptr, nullptr);
	if (!win) throw std::runtime_error("Hace falta una tarjeta gráfica con OpenGL 3.3. Prueba a actualizar los controladores.");
	glfwMakeContextCurrent(win); glfwSwapInterval(1);
	if (!gladLoadGL(glfwGetProcAddress)) throw std::runtime_error("No se pudo cargar OpenGL");
	ImGui::CreateContext(); float sx = 1, sy = 1; glfwGetWindowContentScale(win, &sx, &sy); style(sx);

	App app;
	app.camSky.target = {3, 2.6f, 9}; app.camSky.dist = 0.01f; app.camSky.yaw = 0.25f; app.camSky.pitch = -0.32f; app.camSky.fov = 70; app.camObj.dist = 4.6f; app.camObj.fov = 40; app.camObj.pitch = 0.2f; app.camObj.yaw = 0.35f;
	snprintf(app.exportDir, sizeof app.exportDir, "%s", (std::filesystem::u8path(documentsFolder()) / "EntornoStudio").u8string().c_str());
	glfwSetWindowUserPointer(win, &app);
	glfwSetDropCallback(win, [](GLFWwindow* w, int n, const char** p) { if (n > 0) ((App*)glfwGetWindowUserPointer(w))->drop(p[0]); });
	ImGui_ImplGlfw_InitForOpenGL(win, true); ImGui_ImplOpenGL3_Init("#version 330 core");
	app.loadGalleries();
	{   // logotipo: en la barra de arriba y como icono de la ventana
		auto& f = embeddedFile("assets/logo.png"); int w, h, n; unsigned char* px = stbi_load_from_memory(f.data, (int)f.size, &w, &h, &n, 4); if (!px) throw std::runtime_error("No se pudo leer el logotipo");
#ifndef _WIN32
		GLFWimage icon{w, h, px}; glfwSetWindowIcon(win, 1, &icon);   // en Windows ya sale del .exe, con todos los tamaños
#endif
		glGenTextures(1, &app.logo); glBindTexture(GL_TEXTURE_2D, app.logo); glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, px); glGenerateMipmap(GL_TEXTURE_2D);
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); stbi_image_free(px);
	}
	app.renderer.init(app.sky, app.surf, app.water); app.resetFloaters(); app.waterView(App::FromAbove);
	if (!project.empty()) app.open(project);
	for (auto& s : styles) if (!(s.rfind("agua:", 0) == 0 ? app.water.apply(s.substr(5)) : s.rfind("material:", 0) == 0 ? app.surf.apply(s.substr(9)) : app.sky.apply(s) || app.surf.apply(s) || app.water.apply(s))) throw std::runtime_error("No existe el estilo " + s);
	app.stylesTab = adjust;
	if (!gameTo.empty() && !shot.empty()) { snprintf(app.gameDir, sizeof app.gameDir, "%s", gameTo.c_str()); app.gameSeen = app.gameDir; app.game = findGodotGame(gameTo); }
	if (shape) app.setShape(std::clamp(shape, 0, 4));

	if (!climate.empty() && !app.weather.apply(climate)) throw std::runtime_error("No existe el clima " + climate);
	if (blend >= 0) app.weather.main.at("cielo_mezcla").v[0] = blend;

	if (batch) {
		app.time = when; app.resetFloaters(); for (int i = 0; i < 60; i++) app.update(0.02f);
		if (bolt >= 0) { Vec3 f = app.camSky.forward(); app.weather.strike(std::atan2(f.x, f.z) + 0.25f); app.weather.update(bolt); } else { app.weather.boltTime = 1e9f; app.weather.update(0); }
		app.weatherTab = !climate.empty();
		if (!gameTo.empty() && !shot.empty() && adjust) app.exportNow();   // --captura exportar --juego X --ajustes: como pulsar el boton
		if (hit >= 0) app.surface.splash(1.2f, -3.6f, app.time - hit, 0.45f);
		app.waterView(std::clamp(look, 0, 4));
		if (!shot.empty()) {
			app.tool = shot == "cielo" ? SkyTool : shot == "shaders" ? ShaderTool : shot == "agua" ? WaterTool : ExportTool;
			Camera& c = app.tool == ShaderTool ? app.camObj : app.tool == SkyTool ? app.camSky : app.camWater; if (zoom > 0) c.dist = zoom; if (yaw < 1e8f) c.yaw = yaw; if (pitch < 1e8f) c.pitch = pitch;
			if (uiShot) {
				Target t; t.resize(W, H, GL_RGBA8, false);
				for (int k = 0; k < 2; k++) { ImGui_ImplOpenGL3_NewFrame(); ImGui_ImplGlfw_NewFrame(); ImGui::GetIO().DisplaySize = {(float)W, (float)H}; ImGui::NewFrame(); app.ui(W, H); ImGui::Render(); t.bind(); glClear(GL_COLOR_BUFFER_BIT); ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData()); }
				std::vector<unsigned char> px(W * H * 3), fl(px.size()); glPixelStorei(GL_PACK_ALIGNMENT, 1); glBindFramebuffer(GL_FRAMEBUFFER, t.fbo); glReadPixels(0, 0, W, H, GL_RGB, GL_UNSIGNED_BYTE, px.data()); for (int y = 0; y < H; y++) std::memcpy(&fl[y * W * 3], &px[(H - 1 - y) * W * 3], W * 3); savePng(out, W, H, fl);
			} else { View v = app.view(1100, 640); app.renderer.render(v, app.weather.sky(app.sky), app.surf, app.water); savePng(out, v.w, v.h, app.renderer.readOutput()); }
		}
		if (!wav.empty()) {
			app.tool = WaterTool; const int step = Sound::kRate / 50, n = (int)(wavSeconds * 50); std::vector<float> all(n * step * 2);
			for (int i = 0; i < n; i++) { if (i == 100) app.dropFloaters(); app.update(0.02f); app.listen(0.02f, true); app.sound.mix(&all[i * step * 2], step); }
			std::ofstream o(std::filesystem::u8path(wav), std::ios::binary); auto u32 = [&](unsigned v) { o.write((const char*)&v, 4); }; auto u16 = [&](unsigned short v) { o.write((const char*)&v, 2); }; const unsigned bytes = (unsigned)all.size() * 4;
			o << "RIFF"; u32(36 + bytes); o << "WAVEfmt "; u32(16); u16(3); u16(2); u32(Sound::kRate); u32(Sound::kRate * 8); u16(8); u16(32); o << "data"; u32(bytes); o.write((const char*)all.data(), bytes);
		}
		if (!thumbs.empty()) writeThumbs(app, thumbs, thumbSet);
		if (!only.empty()) { auto has = [&](const char* k) { return only.find(k) != std::string::npos; }; app.exp.sky = has("cielo"); app.exp.surface = has("material"); app.exp.water = has("agua"); app.exp.weather = has("clima"); }
		if (!gameTo.empty() && shot.empty()) {
			app.exp.game = findGodotGame(gameTo).folder; if (app.exp.game.empty()) app.exp.game = gameTo;
			app.exp.unity = app.exp.unreal = false; app.doExport(); printf("%s\n", app.status.c_str()); if (app.statusBad) return 1;
		}
		if (!exportTo.empty()) { snprintf(app.exportDir, sizeof app.exportDir, "%s", exportTo.c_str()); app.doExport(); printf("%s\n", app.status.c_str()); if (app.statusBad) return 1; }
	} else {
		app.soundReady = app.sound.open(); double last = glfwGetTime();
		while (!glfwWindowShouldClose(win)) {
			glfwPollEvents();
			int w, h; glfwGetWindowSize(win, &w, &h); if (w < 1 || h < 1 || glfwGetWindowAttrib(win, GLFW_ICONIFIED)) { app.listen(0.1f, false); glfwWaitEventsTimeout(0.1); last = glfwGetTime(); continue; }
			if (app.pending && app.pendingFrames == 0) { auto f = std::move(app.pending); app.pending = nullptr; f(); last = glfwGetTime(); }
			double now = glfwGetTime(); const float dt = (float)std::min(now - last, 0.1); app.update(dt); last = now;
			if (app.soundReady) app.listen(dt, app.soundOn && glfwGetWindowAttrib(win, GLFW_FOCUSED));
			ImGui_ImplOpenGL3_NewFrame(); ImGui_ImplGlfw_NewFrame(); ImGui::NewFrame(); app.ui(w, h); ImGui::Render();
			if (app.pendingFrames > 0) app.pendingFrames--;
			int fw, fh; glfwGetFramebufferSize(win, &fw, &fh); glBindFramebuffer(GL_FRAMEBUFFER, 0); glViewport(0, 0, fw, fh); glClear(GL_COLOR_BUFFER_BIT); ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData()); glfwSwapBuffers(win);
		}
	}
	ImGui_ImplOpenGL3_Shutdown(); ImGui_ImplGlfw_Shutdown(); ImGui::DestroyContext(); glfwTerminate();
	return 0;
}

int main(int argc, char** argv) {
	try { return run(argc, argv); }
	catch (std::exception& e) {
		fprintf(stderr, "Error: %s\n", e.what());
#ifdef _WIN32
		std::string s = e.what(); std::wstring w(MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0), 0); MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, w.data(), (int)w.size()); if (argc < 2) MessageBoxW(nullptr, w.c_str(), L"Entorno Studio", MB_ICONERROR);
#endif
		return 1;
	}
}
#ifdef _WIN32
// Aplicacion de escritorio sin consola: argumentos en UTF-8 y tarjeta grafica potente en portatiles
extern "C" { __declspec(dllexport) unsigned long NvOptimusEnablement = 1; __declspec(dllexport) int AmdPowerXpressRequestHighPerformance = 1; }
int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int) {
	int n = 0; LPWSTR* w = CommandLineToArgvW(GetCommandLineW(), &n); std::vector<std::string> s; std::vector<char*> p;
	for (int i = 0; i < n; i++) { int k = WideCharToMultiByte(CP_UTF8, 0, w[i], -1, nullptr, 0, nullptr, nullptr); s.emplace_back(k, '\0'); WideCharToMultiByte(CP_UTF8, 0, w[i], -1, s.back().data(), k, nullptr, nullptr); }
	for (auto& x : s) p.push_back(x.data());
	return main(n, p.data());
}
#endif
