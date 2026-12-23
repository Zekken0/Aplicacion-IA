// Entorno Studio: cielos, materiales y agua para videojuegos.
#include "renderer.h"
#include "dialogs.h"
#include "embedded.h"
#include "exporter.h"
#include "project.h"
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
#include <stdexcept>
#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#endif

enum Tool { SkyTool, ShaderTool, WaterTool, ExportTool };
enum BrushMode { BrushNone, BrushSpring, BrushRaise, BrushLower, BrushSmooth, BrushFlatten, BrushRain, BrushDry };

struct App {
	ParamSet sky = makeSkyParams(), surf = makeSurfaceParams(), water = makeWaterParams();
	WaterSim sim; WaterMesh mesh; Renderer renderer; TerrainOptions terrain;
	Tool tool = SkyTool;
	Camera camSky, camObj, camWater;
	float time = 0, snowLine = 30;
	bool simulating = true, showFlow = false, dirtyTerrain = true, dirtyWater = true, dirtyWet = false, paused = false;
	int brush = BrushNone; float brushRadius = 5, brushStrength = 0.5f, flattenTo = 0;
	float riverWidth = 4, riverBed = 0.8f, springRate = 3;
	int shape = 0; Mesh custom; std::string customName;
	char exportDir[1024] = ""; ExportOptions exp; std::string projectPath, status; float statusTime = 0; bool statusBad = false;
	int simFrame = 0;
	struct Undo { std::vector<float> ground, depth; std::vector<Spring> springs; float size; };
	std::vector<Undo> undo;
	std::function<void()> pending; std::string pendingText; int pendingFrames = 0;   // tarea larga: pinta un aviso y la hace despues
	char pathInput[1024] = "";

	std::vector<ParamSet*> sets() { return {&sky, &surf, &water}; }
	void say(const std::string& s, bool bad = false) { status = s; statusTime = bad ? 12.f : 6.f; statusBad = bad; }
	void later(const std::string& text, std::function<void()> f) { pending = std::move(f); pendingText = text; pendingFrames = 2; }
	void pushUndo() { if (undo.size() >= 24) undo.erase(undo.begin()); undo.push_back({sim.ground, sim.depth, sim.springs, sim.size}); }
	void popUndo() {
		if (undo.empty()) return;
		auto& u = undo.back(); sim.clearWater(); sim.size = u.size; sim.ground = u.ground; sim.depth = u.depth; sim.springs = u.springs; undo.pop_back();
		sim.step(60); dirtyTerrain = dirtyWater = true;
	}
	void river(bool carve) {
		if (sim.springs.empty()) { say("Coloca antes un manantial: es de donde nace el agua.", true); return; }
		sim.buildRiver(riverWidth, riverBed, carve); dirtyTerrain = dirtyWater = true;
	}
	void frameTerrain() {
		float top = *std::max_element(sim.ground.begin(), sim.ground.end());
		snowLine = top * 0.82f;
		camWater.target = {0, top * 0.35f, 0}; camWater.dist = sim.size * 0.95f; camWater.yaw = 0.25f; camWater.pitch = 0.6f;
		float x = sim.size * 0.2f, z = sim.size * 0.42f; float y = sim.sample(sim.ground, x, z);
		for (int i = 0; i < sim.N * sim.N; i++) if (std::hypot(sim.worldX(i % sim.N) - x, sim.worldX(i / sim.N) - z) < 6) y = std::max(y, sim.ground[i]);
		camSky.target = {x, y + 5, z};
	}
	void newTerrain() { sim.generate(terrain); if (!sim.springs.empty()) sim.buildRiver(riverWidth, riverBed); frameTerrain(); dirtyTerrain = dirtyWater = true; }
	void setShape(int s) { shape = s; renderer.setObject(s == 4 ? custom : makeShape((Shape)s)); }
	void loadModel(const std::string& p) {
		std::string err; Mesh m;
		if (!loadObj(p, m, err)) { say(err, true); return; }
		custom = std::move(m); customName = std::filesystem::u8path(p).filename().u8string(); setShape(4); say("Modelo cargado: " + customName);
	}
	void loadHeights(const std::string& p) {
		std::ifstream f(std::filesystem::u8path(p), std::ios::binary); std::vector<unsigned char> bytes((std::istreambuf_iterator<char>(f)), {});
		int w = 0, h = 0, c = 0; std::vector<float> v; std::string ext = std::filesystem::u8path(p).extension().u8string(); for (char& ch : ext) ch = (char)tolower((unsigned char)ch);
		if (ext == ".r16" || ext == ".raw") {
			w = h = (int)std::lround(std::sqrt(bytes.size() / 2.0)); if (w < 2 || (size_t)w * h * 2 != bytes.size()) { say("El RAW debe ser cuadrado y de 16 bits", true); return; }
			for (size_t i = 0; i < bytes.size(); i += 2) v.push_back((bytes[i] | bytes[i + 1] << 8) / 65535.f);
		} else {
			stbi_us* d = bytes.empty() ? nullptr : stbi_load_16_from_memory(bytes.data(), (int)bytes.size(), &w, &h, &c, 1);
			if (!d) { say("No se pudo leer la imagen: " + p, true); return; }
			v.resize((size_t)w * h); for (size_t i = 0; i < v.size(); i++) v[i] = d[i] / 65535.f; stbi_image_free(d);
			if (w < 2 || h < 2) { say("La imagen es demasiado pequeña", true); return; }
		}
		pushUndo(); sim.setHeights(v, w, h, terrain.height); frameTerrain(); dirtyTerrain = dirtyWater = true; brush = BrushSpring;
		say("Relieve importado. Haz clic en la montaña para poner el manantial y pulsa Crear río.");
	}
	void open(const std::string& p) {
		try { loadProject(p, sets(), sim, snowLine); projectPath = p; float s = snowLine; frameTerrain(); snowLine = s; dirtyTerrain = dirtyWater = true; undo.clear(); say("Proyecto abierto"); }
		catch (std::exception& e) { say(e.what(), true); }
	}
	void saveTo(const std::string& p) { try { saveProject(p, sets(), sim, snowLine); projectPath = p; say("Guardado en " + p); } catch (std::exception& e) { say(e.what(), true); } }
	void doExport() {
		exp.folder = exportDir; exp.snowLine = snowLine; exp.time = time; sim.buildMesh(mesh);
		try { exportAll(exp, renderer, sky, surf, water, sim, mesh); say("Exportado en " + exp.folder + ". Lee el LEEME.txt de cada carpeta."); }
		catch (std::exception& e) { say(e.what(), true); }
	}
	void drop(const std::string& p) {
		std::string e = std::filesystem::u8path(p).extension().u8string(); for (char& c : e) c = (char)tolower((unsigned char)c);
		if (e == ".obj") { tool = ShaderTool; loadModel(p); }
		else if (e == ".entorno") open(p);
		else if (e == ".png" || e == ".jpg" || e == ".r16" || e == ".raw") { tool = WaterTool; loadHeights(p); }
		else say("No sé abrir este tipo de archivo: " + e, true);
	}
	void update(float dt) {
		if (!paused) time += dt;
		bool needed = tool != ShaderTool;
		if (simulating && needed && !paused) { sim.step(6); dirtyWater = true; }
		if (dirtyTerrain || (simulating && needed && ++simFrame % 20 == 0)) { renderer.setTerrain(sim); dirtyTerrain = false; }
		if (dirtyWater) { sim.buildMesh(mesh); renderer.setWater(mesh); dirtyWater = false; }
	}
	View view(int w, int h) {
		View v; v.w = w; v.h = h; v.time = time;
		if (tool == ShaderTool) { v.object = true; v.cam = camObj; }
		else { v.terrain = v.water = true; v.cam = tool == SkyTool ? camSky : camWater; v.showFlow = tool == WaterTool && showFlow; }
		return v;
	}
	void ui(int w, int h);
	void paramsUi(ParamSet& s);
	void viewport(ImVec2 size);
	void waterUi();
};

static void tip(const char* t) { if (t && *t && ImGui::IsItemHovered(ImGuiHoveredFlags_DelayShort)) { ImGui::BeginTooltip(); ImGui::PushTextWrapPos(ImGui::GetFontSize() * 24); ImGui::TextUnformatted(t); ImGui::PopTextWrapPos(); ImGui::EndTooltip(); } }

void App::paramsUi(ParamSet& s) {
	ImGui::SeparatorText("Estilos listos");
	float right = ImGui::GetContentRegionMax().x;
	for (size_t i = 0; i < s.presets.size(); i++) {
		float bw = ImGui::CalcTextSize(s.presets[i].name.c_str()).x + ImGui::GetStyle().FramePadding.x * 2;
		if (i && ImGui::GetItemRectMax().x - ImGui::GetWindowPos().x + bw + 8 < right) ImGui::SameLine();
		if (ImGui::Button(s.presets[i].name.c_str())) s.apply(s.presets[i]);
	}
	std::string group; bool open = false; int n = 0;
	for (auto& p : s.items) {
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
	if (ImGui::Button("Restablecer todo")) s.reset();
}

void App::waterUi() {
	ImVec2 full(-1, 0);
	if (ImGui::CollapsingHeader("1. Terreno", ImGuiTreeNodeFlags_DefaultOpen)) {
		ImGui::SetNextItemWidth(-1); ImGui::Combo("##tipo", &terrain.kind, kTerrainNames, 4);
		ImGui::SliderFloat("Altura (m)", &terrain.height, 5, 120, "%.0f"); ImGui::SliderFloat("Rocoso", &terrain.roughness, 0, 1); 
		ImGui::SliderFloat("Lado (m)", &sim.size, 30, 400, "%.0f", ImGuiSliderFlags_AlwaysClamp); tip("Tamaño del terreno en metros. Genera o crea el río otra vez después de cambiarlo.");
		if (ImGui::IsItemEdited()) { sim.step(1); dirtyTerrain = dirtyWater = true; }
		if (ImGui::Button("Generar")) { pushUndo(); later("Generando el terreno y dejando correr el agua…", [this] { newTerrain(); }); }
		ImGui::SameLine(); if (ImGui::Button("Otro distinto")) { pushUndo(); terrain.seed++; later("Generando el terreno y dejando correr el agua…", [this] { newTerrain(); }); }
		if (haveDialogs() && ImGui::Button("Importar mi relieve…", full)) { auto p = openFileDialog("Mapa de alturas", "Imagen o RAW de 16 bits", "*.png;*.jpg;*.r16;*.raw"); if (!p.empty()) loadHeights(p); }
		tip("Mapa de alturas en blanco y negro de tu montaña (blanco = alto). Usa la altura de arriba. También puedes arrastrar el archivo a la ventana.");
	}
	if (ImGui::CollapsingHeader("2. Pincel", ImGuiTreeNodeFlags_DefaultOpen)) {
		const char* names[] = {"Mover cámara", "Poner manantial", "Subir terreno", "Bajar terreno", "Suavizar", "Aplanar", "Echar agua", "Quitar agua"};
		const char* help[] = {"Arrastra para girar la vista", "Haz clic donde quieras que nazca el río", "", "Sirve para excavar un lago", "", "Iguala a la altura donde empiezas a arrastrar", "", ""};
		for (int i = 0; i < 8; i++) { if (i % 2) ImGui::SameLine(ImGui::GetContentRegionMax().x * 0.5f); ImGui::RadioButton(names[i], &brush, i); tip(help[i]); }
		ImGui::SliderFloat("Radio (m)", &brushRadius, 1, 30, "%.1f"); ImGui::SliderFloat("Fuerza", &brushStrength, 0.05f, 2);
		ImGui::BeginDisabled(undo.empty()); if (ImGui::Button("Deshacer (Ctrl+Z)")) popUndo(); ImGui::EndDisabled();
	}
	if (ImGui::CollapsingHeader("3. Río, lago y cascada", ImGuiTreeNodeFlags_DefaultOpen)) {
		ImGui::SliderFloat("Ancho (m)", &riverWidth, 1, 20, "%.1f"); ImGui::SliderFloat("Hondo (m)", &riverBed, 0.1f, 4); 
		if (ImGui::SliderFloat("Caudal (m³/s)", &springRate, 0.1f, 30, "%.1f")) for (auto& s : sim.springs) s.rate = springRate;
		ImGui::Text("Manantiales: %d", (int)sim.springs.size()); if (!sim.springs.empty()) { ImGui::SameLine(); if (ImGui::SmallButton("Quitar todos")) { pushUndo(); sim.springs.clear(); } }
		ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.13f, 0.45f, 0.62f, 1));
		if (ImGui::Button("Crear río", ImVec2(-1, 32))) { pushUndo(); later("El agua está bajando por la montaña…", [this] { river(true); }); }
		ImGui::PopStyleColor(); tip("Busca por dónde bajaría el agua, talla el cauce, llena los lagos y la deja correr hasta que se estabiliza.");
		if (ImGui::Button("Solo soltar el agua, sin tallar", full)) { pushUndo(); later("El agua está bajando por la montaña…", [this] { river(false); }); }
		if (ImGui::Button("Vaciar", full)) { pushUndo(); sim.clearWater(); dirtyWater = dirtyTerrain = true; }
		ImGui::Checkbox("Agua en movimiento", &simulating); tip("Sigue simulando mientras esculpes: abre una presa o tapa el río y mira qué pasa.");
		ImGui::Checkbox("Ver la corriente", &showFlow); tip("Flechas y colores: azul lento, rojo rápido. Es lo que se exporta como mapa de corriente.");
	}
	ImGui::SeparatorText("Aspecto del agua");
	paramsUi(water);
}

void App::viewport(ImVec2 size) {
	View v = view(std::max(16, (int)size.x), std::max(16, (int)size.y));
	Camera& cam = tool == ShaderTool ? camObj : tool == SkyTool ? camSky : camWater;
	ImVec2 at = ImGui::GetCursorScreenPos(); ImGuiIO& io = ImGui::GetIO();
	ImGui::InvisibleButton("vista", size, ImGuiButtonFlags_MouseButtonLeft | ImGuiButtonFlags_MouseButtonRight | ImGuiButtonFlags_MouseButtonMiddle);
	bool hover = ImGui::IsItemHovered(), active = ImGui::IsItemActive();
	bool brushing = tool == WaterTool && brush != BrushNone;
	if (active && (io.MouseDelta.x != 0 || io.MouseDelta.y != 0)) {
		if (ImGui::IsMouseDown(ImGuiMouseButton_Right) || (ImGui::IsMouseDown(ImGuiMouseButton_Left) && !brushing)) {
			float dir = tool == SkyTool ? -1.f : 1.f;   // en el cielo se mira alrededor; en el resto se gira el objeto
			cam.yaw -= io.MouseDelta.x * 0.006f * dir * (tool == SkyTool ? 0.6f : 1); cam.pitch = clampf(cam.pitch + io.MouseDelta.y * 0.006f * dir * (tool == SkyTool ? 0.6f : 1), tool == WaterTool ? 0.03f : -1.5f, 1.5f);
		} else if (ImGui::IsMouseDown(ImGuiMouseButton_Middle)) {
			Vec3 f = cam.forward(), r = normalize(cross(f, {0, 1, 0})), u = cross(r, f); float k = cam.dist * 0.0015f;
			cam.target = cam.target - r * (io.MouseDelta.x * k) + u * (io.MouseDelta.y * k);
		}
	}
	if (hover && io.MouseWheel != 0) { if (tool == SkyTool) cam.fov = clampf(cam.fov - io.MouseWheel * 4, 20, 100); else cam.dist = clampf(cam.dist * std::pow(0.88f, io.MouseWheel), 1.5f, sim.size * 4); }
	v.cam = cam;
	if (brushing && hover) {
		Vec3 f = cam.forward(), r = normalize(cross(f, {0, 1, 0})), u = cross(r, f); float th = std::tan(cam.fov * kPi / 360), asp = size.x / size.y;
		float mx = ((io.MousePos.x - at.x) / size.x * 2 - 1) * th * asp, my = (1 - (io.MousePos.y - at.y) / size.y * 2) * th; Vec3 hit;
		if (sim.raycast(cam.eye(), normalize(f + r * mx + u * my), hit)) {
			v.brush = hit; v.brushRadius = brush == BrushSpring ? 1.6f : brushRadius;
			if (ImGui::IsMouseClicked(ImGuiMouseButton_Left)) {
				pushUndo(); flattenTo = hit.y;
				if (brush == BrushSpring) { sim.springs.push_back({hit.x, hit.z, springRate, 1.6f}); say("Manantial puesto. Pulsa Crear río para que el agua baje."); }
			}
			if (active && ImGui::IsMouseDown(ImGuiMouseButton_Left) && brush >= BrushRaise) {
				static const WaterSim::Brush map[] = {WaterSim::Raise, WaterSim::Lower, WaterSim::Smooth, WaterSim::Flatten, WaterSim::AddWater, WaterSim::RemoveWater};
				float k = std::min(io.DeltaTime, 0.05f) * (brush == BrushSmooth || brush == BrushFlatten ? 12.f : 8.f);
				sim.brush(map[brush - BrushRaise], hit.x, hit.z, brushRadius, brushStrength * k, flattenTo); dirtyTerrain = dirtyWater = true;
			}
		}
	}
	renderer.render(v, sky, surf, water, snowLine);
	ImDrawList* d = ImGui::GetWindowDrawList();
	d->AddImage((ImTextureID)(intptr_t)renderer.output(), at, ImVec2(at.x + size.x, at.y + size.y), ImVec2(0, 1), ImVec2(1, 0));
	const char* hint = tool == SkyTool ? "Arrastra para mirar alrededor · rueda: zoom" : brushing ? "Clic: usar el pincel · botón derecho: girar · rueda: acercar" : "Arrastra para girar · rueda: acercar · botón central: desplazar";
	ImVec2 ts = ImGui::CalcTextSize(hint); d->AddRectFilled(ImVec2(at.x + 10, at.y + size.y - ts.y - 20), ImVec2(at.x + 26 + ts.x, at.y + size.y - 8), IM_COL32(0, 0, 0, 110), 6); d->AddText(ImVec2(at.x + 18, at.y + size.y - ts.y - 14), IM_COL32(255, 255, 255, 220), hint);
	if (statusTime > 0) {
		statusTime -= io.DeltaTime; float wrap = std::min(size.x - 60, 700.f); ts = ImGui::CalcTextSize(status.c_str(), nullptr, false, wrap); ImVec2 o(at.x + 14, at.y + 14);
		d->AddRectFilled(o, ImVec2(o.x + ts.x + 24, o.y + ts.y + 16), statusBad ? IM_COL32(140, 35, 30, 235) : IM_COL32(20, 75, 95, 235), 6); d->AddText(ImGui::GetFont(), ImGui::GetFontSize(), ImVec2(o.x + 12, o.y + 8), IM_COL32_WHITE, status.c_str(), nullptr, wrap);
	}
	if (pendingFrames > 0) { ts = ImGui::CalcTextSize(pendingText.c_str()); ImVec2 c(at.x + size.x / 2, at.y + size.y / 2); d->AddRectFilled(ImVec2(c.x - ts.x / 2 - 24, c.y - 24), ImVec2(c.x + ts.x / 2 + 24, c.y + 24), IM_COL32(10, 14, 20, 230), 8); d->AddText(ImVec2(c.x - ts.x / 2, c.y - ts.y / 2), IM_COL32_WHITE, pendingText.c_str()); }
}

void App::ui(int w, int h) {
	ImGuiIO& io = ImGui::GetIO();
	if (io.KeyCtrl && !io.WantTextInput) {
		if (ImGui::IsKeyPressed(ImGuiKey_Z, false)) popUndo();
		if (ImGui::IsKeyPressed(ImGuiKey_S, false) && !projectPath.empty()) saveTo(projectPath);
	}
	ImGuiWindowFlags fl = ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings | ImGuiWindowFlags_NoBringToFrontOnFocus;
	const float bar = 46, side = std::min(370.f, w * 0.4f);
	ImGui::SetNextWindowPos({0, 0}); ImGui::SetNextWindowSize({(float)w, bar}); ImGui::Begin("barra", nullptr, fl);
	const char* tabs[] = {"Cielo", "Shaders", "Agua", "Exportar"};
	for (int i = 0; i < 4; i++) {
		if (i) ImGui::SameLine();
		bool on = tool == i; if (on) ImGui::PushStyleColor(ImGuiCol_Button, ImGui::GetStyleColorVec4(ImGuiCol_ButtonActive));
		if (ImGui::Button(tabs[i], {110, 30})) tool = (Tool)i;
		if (on) ImGui::PopStyleColor();
	}
	ImGui::SameLine(0, 30); if (ImGui::Button(paused ? "Reanudar" : "Pausar", {90, 30})) paused = !paused;
	if (haveDialogs()) {
		ImGui::SameLine(std::max(ImGui::GetCursorPosX() + 600, w - 210.f)); if (ImGui::Button("Abrir…", {90, 30})) { auto p = openFileDialog("Abrir proyecto", "Proyecto de Entorno Studio", "*.entorno"); if (!p.empty()) open(p); }
		ImGui::SameLine(); if (ImGui::Button("Guardar…", {100, 30})) { auto p = saveFileDialog("Guardar proyecto", "Proyecto de Entorno Studio", "*.entorno", "entorno"); if (!p.empty()) saveTo(p); }
	}
	ImGui::End();

	ImGui::SetNextWindowPos({0, bar}); ImGui::SetNextWindowSize({side, h - bar}); ImGui::Begin("panel", nullptr, fl & ~ImGuiWindowFlags_NoScrollbar);
	ImGui::PushItemWidth(ImGui::GetContentRegionAvail().x * 0.58f);
	if (tool == SkyTool) paramsUi(sky);
	else if (tool == ShaderTool) {
		ImGui::SeparatorText("Objeto de prueba"); const char* shapes[] = {"Esfera", "Nudo", "Cubo", "Planta"};
		for (int i = 0; i < 4; i++) { if (i) ImGui::SameLine(); if (ImGui::RadioButton(shapes[i], shape == i)) setShape(i); }
		if (!custom.pos.empty() && ImGui::RadioButton(customName.c_str(), shape == 4)) setShape(4);
		if (haveDialogs() && ImGui::Button("Probar con mi modelo (.obj)…")) { auto p = openFileDialog("Modelo", "Modelo OBJ", "*.obj"); if (!p.empty()) loadModel(p); }
		if (ImGui::CollapsingHeader("¿Qué es un shader?")) ImGui::TextWrapped("Es la receta que le dice a la tarjeta gráfica de qué color pintar cada punto de un objeto según la luz. Tiene tres partes: el color propio (Color y dibujo), cómo rebota la luz (Reflejos y Relieve) y los efectos.\n\nEmpieza por un estilo listo y mueve \"Rugosidad\" y \"Realista → dibujo\": son los que más se notan. Deja el ratón sobre cualquier ajuste para ver qué hace. La luz es la del cielo que hayas creado.");
		paramsUi(surf);
	} else if (tool == WaterTool) waterUi();
	else {
		ImGui::SeparatorText("Motores"); ImGui::Checkbox("Godot 4", &exp.godot); tip("Escenas listas para arrastrar, con física"); ImGui::Checkbox("Unity", &exp.unity); tip("Shaders, modelos y un menú que monta la escena"); ImGui::Checkbox("Unreal Engine 5", &exp.unreal); tip("Imagen del cielo, relieve, modelo y mapa de corriente, con los pasos para montarlo");
		ImGui::SeparatorText("Imagen 360 del cielo"); int k = exp.panorama == 1024 ? 0 : exp.panorama == 2048 ? 1 : 2; const char* res[] = {"1024 × 512", "2048 × 1024", "4096 × 2048"}; ImGui::SetNextItemWidth(-1); if (ImGui::Combo("##res", &k, res, 3)) exp.panorama = 1024 << k;
		ImGui::SeparatorText("Carpeta"); ImGui::SetNextItemWidth(-1); ImGui::InputText("##dir", exportDir, sizeof exportDir);
		if (haveDialogs()) { if (ImGui::Button("Elegir…")) { auto p = pickFolderDialog("Carpeta donde exportar"); if (!p.empty()) snprintf(exportDir, sizeof exportDir, "%s", p.c_str()); } ImGui::SameLine(); if (ImGui::Button("Abrir carpeta")) showFolder(exportDir); }
		ImGui::Spacing(); ImGui::BeginDisabled(!exportDir[0] || !(exp.godot || exp.unity || exp.unreal));
		if (ImGui::Button("Exportar", {-1, 38})) later("Exportando…", [this] { doExport(); });
		ImGui::EndDisabled(); ImGui::Spacing();
		ImGui::TextWrapped("Se exporta el cielo, el material y el agua con su terreno, tal como están ahora. Los archivos con el mismo nombre se sustituyen.\n\nEn Godot: Importar, elige el project.godot de la carpeta \"godot\" y pulsa F5. Para usarlo en tu juego, copia la carpeta \"entorno\" a la raíz de tu proyecto.");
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

static int run(int argc, char** argv) {
	// Uso sin ventana (pruebas):  --captura cielo|shaders|agua|exportar salida.png [--ui] [--estilo "Nombre"]... [--terreno 0-3] [--forma 0-3] [--corriente]
	//                             --exportar carpeta       y opcionalmente un proyecto .entorno
	std::string shot, out, exportTo, project; bool uiShot = false; std::vector<std::string> styles; int terrain = 0, shape = 0; bool flowView = false; float zoom = 0, yaw = 1e9f, pitch = 1e9f;
	for (int i = 1; i < argc; i++) {
		std::string a = argv[i]; auto next = [&] { if (++i >= argc) throw std::runtime_error("Falta un valor después de " + a); return std::string(argv[i]); };
		if (a == "--captura") { shot = next(); out = next(); } else if (a == "--ui") uiShot = true; else if (a == "--estilo") styles.push_back(next()); else if (a == "--exportar") exportTo = next();
		else if (a == "--terreno") terrain = std::stoi(next()); else if (a == "--forma") shape = std::stoi(next()); else if (a == "--corriente") flowView = true;
		else if (a == "--zoom") zoom = std::stof(next()); else if (a == "--giro") yaw = std::stof(next()); else if (a == "--inclinacion") pitch = std::stof(next());
		else project = a;
	}
	bool batch = !shot.empty() || !exportTo.empty();
	glfwSetErrorCallback([](int, const char* m) { fprintf(stderr, "GLFW: %s\n", m); });
	if (!glfwInit()) throw std::runtime_error("No se pudo iniciar la ventana");
	glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3); glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3); glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE); glfwWindowHint(GLFW_OPENGL_FORWARD_COMPAT, 1);
	glfwWindowHint(GLFW_SCALE_TO_MONITOR, 1); if (batch) glfwWindowHint(GLFW_VISIBLE, 0);
	int W = 1440, H = 860; GLFWwindow* win = glfwCreateWindow(W, H, "Entorno Studio", nullptr, nullptr);
	if (!win) throw std::runtime_error("Hace falta una tarjeta gráfica con OpenGL 3.3. Prueba a actualizar los controladores.");
	glfwMakeContextCurrent(win); glfwSwapInterval(1);
	if (!gladLoadGL(glfwGetProcAddress)) throw std::runtime_error("No se pudo cargar OpenGL");
	ImGui::CreateContext(); float sx = 1, sy = 1; glfwGetWindowContentScale(win, &sx, &sy); style(sx);

	App app; app.terrain.kind = std::clamp(terrain, 0, 3);
	app.camSky.dist = 0.01f; app.camSky.yaw = -0.45f; app.camSky.pitch = -0.2f; app.camSky.fov = 70; app.camObj.dist = 4.6f; app.camObj.fov = 40; app.camObj.pitch = 0.2f; app.camObj.yaw = 0.35f; app.camWater.fov = 50;
	snprintf(app.exportDir, sizeof app.exportDir, "%s", (std::filesystem::u8path(documentsFolder()) / "EntornoStudio").u8string().c_str());
	glfwSetWindowUserPointer(win, &app);
	glfwSetDropCallback(win, [](GLFWwindow* w, int n, const char** p) { if (n > 0) ((App*)glfwGetWindowUserPointer(w))->drop(p[0]); });
	ImGui_ImplGlfw_InitForOpenGL(win, true); ImGui_ImplOpenGL3_Init("#version 330 core");
	app.renderer.init(app.sky, app.surf, app.water); app.newTerrain();
	if (!project.empty()) app.open(project);
	for (auto& s : styles) if (!app.sky.apply(s) && !app.surf.apply(s) && !app.water.apply(s)) throw std::runtime_error("No existe el estilo " + s);
	if (shape) app.setShape(std::clamp(shape, 0, 3));

	if (batch) {
		app.time = 20;
		if (!shot.empty()) {
			app.tool = shot == "cielo" ? SkyTool : shot == "shaders" ? ShaderTool : shot == "agua" ? WaterTool : ExportTool; app.showFlow = flowView;
			Camera& c = app.tool == ShaderTool ? app.camObj : app.tool == SkyTool ? app.camSky : app.camWater; if (zoom > 0) c.dist = zoom; if (yaw < 1e8f) c.yaw = yaw; if (pitch < 1e8f) c.pitch = pitch;
			app.update(0);
			if (uiShot) {
				Target t; t.resize(W, H, GL_RGBA8, false);
				for (int k = 0; k < 2; k++) { ImGui_ImplOpenGL3_NewFrame(); ImGui_ImplGlfw_NewFrame(); ImGui::GetIO().DisplaySize = {(float)W, (float)H}; ImGui::NewFrame(); app.ui(W, H); ImGui::Render(); t.bind(); glClear(GL_COLOR_BUFFER_BIT); ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData()); }
				std::vector<unsigned char> px(W * H * 3), fl(px.size()); glPixelStorei(GL_PACK_ALIGNMENT, 1); glBindFramebuffer(GL_FRAMEBUFFER, t.fbo); glReadPixels(0, 0, W, H, GL_RGB, GL_UNSIGNED_BYTE, px.data()); for (int y = 0; y < H; y++) std::memcpy(&fl[y * W * 3], &px[(H - 1 - y) * W * 3], W * 3); savePng(out, W, H, fl);
			} else { View v = app.view(1100, 640); app.renderer.render(v, app.sky, app.surf, app.water, app.snowLine); savePng(out, v.w, v.h, app.renderer.readOutput()); }
		}
		if (!exportTo.empty()) { snprintf(app.exportDir, sizeof app.exportDir, "%s", exportTo.c_str()); app.doExport(); printf("%s\n", app.status.c_str()); if (app.statusBad) return 1; }
	} else {
		double last = glfwGetTime();
		while (!glfwWindowShouldClose(win)) {
			glfwPollEvents();
			int w, h; glfwGetWindowSize(win, &w, &h); if (w < 1 || h < 1 || glfwGetWindowAttrib(win, GLFW_ICONIFIED)) { glfwWaitEventsTimeout(0.1); last = glfwGetTime(); continue; }
			if (app.pending && app.pendingFrames == 0) { auto f = std::move(app.pending); app.pending = nullptr; f(); last = glfwGetTime(); }
			double now = glfwGetTime(); app.update((float)std::min(now - last, 0.1)); last = now;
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
