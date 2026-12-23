#include "interfaz.h"

#include <algorithm>
#include <cmath>
#include <utility>
#include <imgui.h>
#include <imgui_stdlib.h>
#include <portable-file-dialogs.h>
#include "recursos.h"

namespace {

constexpr ImVec4 kNegro{0.035f, 0.035f, 0.039f, 1}, kPanel{0.066f, 0.066f, 0.072f, 1}, kCampo{0.115f, 0.112f, 0.108f, 1};
constexpr ImVec4 kOro{0.831f, 0.686f, 0.216f, 1}, kOroClaro{0.957f, 0.827f, 0.435f, 1}, kOroOscuro{0.42f, 0.34f, 0.11f, 1};
constexpr ImVec4 kTexto{0.925f, 0.900f, 0.840f, 1}, kTenue{0.62f, 0.59f, 0.53f, 1};

ImVec4 alfa(ImVec4 c, float a) { c.w = a; return c; }
ImU32 u32(ImVec4 c) { return ImGui::ColorConvertFloat4ToU32(c); }
ImVec4 vec(const Color& c) { return {c.r, c.g, c.b, 1}; }

bool botonOro(const char* t, ImVec2 tam = {0, 0}) {
    ImGui::PushStyleColor(ImGuiCol_Button, kOro);
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, kOroClaro);
    ImGui::PushStyleColor(ImGuiCol_ButtonActive, kOro);
    ImGui::PushStyleColor(ImGuiCol_Text, kNegro);
    const bool r = ImGui::Button(t, tam);
    ImGui::PopStyleColor(4);
    return r;
}

// Dibuja un control por parámetro: nombre a la izquierda y control a la derecha.
struct Controles {
    float ancho;
    void fila(const char* id, const char* etiqueta, const char* ayuda) {
        ImGui::PushID(id);
        ImGui::AlignTextToFramePadding();
        ImGui::TextUnformatted(etiqueta);
        ImGui::SetItemTooltip("%s", ayuda);
        ImGui::SameLine(ancho * 0.46f);
        ImGui::SetNextItemWidth(-1);
    }
    void grupo(const char* t) {
        ImGui::Dummy({0, 4});
        ImGui::PushStyleColor(ImGuiCol_Text, kOro);
        ImGui::SeparatorText(t);
        ImGui::PopStyleColor();
    }
    void real(const char* id, const char* e, float& x, float a, float b, const char* t, bool log = false) {
        fila(id, e, t);
        const char* f = b <= 0.5f ? "%.4f" : b <= 1.5f ? "%.2f" : log ? "%.3f" : b < 20 ? "%.2f" : "%.1f";
        ImGui::SliderFloat("##v", &x, a, b, f, ImGuiSliderFlags_AlwaysClamp | (log ? ImGuiSliderFlags_Logarithmic : 0));
        ImGui::PopID();
    }
    void entero(const char* id, const char* e, int& x, int a, int b, const char* t, bool log = false) {
        fila(id, e, t);
        ImGui::SliderInt("##v", &x, a, b, "%d", ImGuiSliderFlags_AlwaysClamp | (log ? ImGuiSliderFlags_Logarithmic : 0));
        ImGui::PopID();
    }
    void logico(const char* id, const char* e, bool& x, const char* t) {
        fila(id, e, t);
        ImGui::Checkbox("##v", &x);
        ImGui::PopID();
    }
    void color(const char* id, const char* e, Color& c, const char* t) {
        fila(id, e, t);
        ImGui::ColorEdit3("##v", &c.r, ImGuiColorEditFlags_DisplayHex);
        ImGui::PopID();
    }
    template <class O> void opcion(const char* id, const char* e, int& x, const O& o, const char* t) {
        fila(id, e, t);
        ImGui::Combo("##v", &x, o.data(), int(o.size()));
        ImGui::PopID();
    }
};

}  // namespace

struct Interfaz::Dialogos {
    std::unique_ptr<pfd::open_file> abrir;
    std::unique_ptr<pfd::save_file> guardar;
    std::unique_ptr<pfd::select_folder> carpeta;
    bool ocupado() const { return abrir || guardar || carpeta; }
};

Interfaz::Interfaz() : clima_(buscarPreset("tormenta")->clima), dialogos_(new Dialogos) {
    guardado_ = aJson(clima_);
    historial_ = {guardado_};
}
Interfaz::~Interfaz() = default;

void Interfaz::estilo(float escala) {
    e_ = escala;
    ImGuiIO& io = ImGui::GetIO();
    const std::string& ttf = recurso("Roboto-Medium.ttf");
    ImFontConfig cfg;
    cfg.FontDataOwnedByAtlas = false;
    auto fuente = [&](float px) {
        return io.Fonts->AddFontFromMemoryTTF(const_cast<char*>(ttf.data()), int(ttf.size()), std::round(px * escala), &cfg);
    };
    io.FontDefault = fuente(15);
    grande_ = fuente(22);
    pequena_ = fuente(13);

    ImGuiStyle& s = ImGui::GetStyle();
    ImGui::StyleColorsDark();
    s.WindowPadding = {12, 10};
    s.FramePadding = {9, 5};
    s.ItemSpacing = {8, 6};
    s.SelectableTextAlign = {0, 0.5f};
    s.WindowRounding = 0;
    s.ChildRounding = 6;
    s.FrameRounding = s.GrabRounding = 5;
    s.PopupRounding = 8;
    s.TabRounding = 5;
    s.ScrollbarSize = 11;
    s.GrabMinSize = 9;
    s.WindowBorderSize = 0;
    s.ChildBorderSize = 1;
    s.SeparatorTextBorderSize = 1;
    s.SeparatorTextPadding = {0, 3};
    s.HoverFlagsForTooltipMouse = ImGuiHoveredFlags_DelayNormal | ImGuiHoveredFlags_Stationary;
    s.ScaleAllSizes(escala);

    auto* c = s.Colors;
    c[ImGuiCol_Text] = kTexto;
    c[ImGuiCol_TextDisabled] = kTenue;
    c[ImGuiCol_WindowBg] = kNegro;
    c[ImGuiCol_ChildBg] = kPanel;
    c[ImGuiCol_PopupBg] = {0.08f, 0.08f, 0.087f, 0.99f};
    c[ImGuiCol_Border] = alfa(kOro, 0.16f);
    c[ImGuiCol_FrameBg] = kCampo;
    c[ImGuiCol_FrameBgHovered] = {0.17f, 0.155f, 0.12f, 1};
    c[ImGuiCol_FrameBgActive] = {0.21f, 0.185f, 0.125f, 1};
    c[ImGuiCol_TitleBg] = c[ImGuiCol_TitleBgActive] = c[ImGuiCol_TitleBgCollapsed] = {0.09f, 0.085f, 0.07f, 1};
    c[ImGuiCol_CheckMark] = kOroClaro;
    c[ImGuiCol_SliderGrab] = kOro;
    c[ImGuiCol_SliderGrabActive] = kOroClaro;
    c[ImGuiCol_Button] = {0.135f, 0.128f, 0.112f, 1};
    c[ImGuiCol_ButtonHovered] = {0.25f, 0.21f, 0.11f, 1};
    c[ImGuiCol_ButtonActive] = kOroOscuro;
    c[ImGuiCol_Header] = alfa(kOro, 0.20f);
    c[ImGuiCol_HeaderHovered] = alfa(kOro, 0.13f);
    c[ImGuiCol_HeaderActive] = alfa(kOro, 0.30f);
    c[ImGuiCol_Separator] = alfa(kOro, 0.22f);
    c[ImGuiCol_Tab] = {0.10f, 0.098f, 0.09f, 1};
    c[ImGuiCol_TabHovered] = alfa(kOro, 0.40f);
    c[ImGuiCol_TabSelected] = {0.27f, 0.225f, 0.10f, 1};
    c[ImGuiCol_TabSelectedOverline] = kOro;
    c[ImGuiCol_ScrollbarBg] = {0, 0, 0, 0};
    c[ImGuiCol_ScrollbarGrab] = {0.24f, 0.21f, 0.14f, 1};
    c[ImGuiCol_ScrollbarGrabHovered] = kOroOscuro;
    c[ImGuiCol_ScrollbarGrabActive] = kOro;
    c[ImGuiCol_TextSelectedBg] = alfa(kOro, 0.35f);
    c[ImGuiCol_NavCursor] = kOro;
    c[ImGuiCol_ModalWindowDimBg] = {0, 0, 0, 0.65f};
}

// --- Documento ---

bool Interfaz::sinGuardar() const { return aJson(clima_) != guardado_; }

std::string Interfaz::titulo() const { return clima_.nombre + (sinGuardar() ? " *" : "") + " - ClimaForge"; }

void Interfaz::usar(const Clima& c) {
    clima_ = c;
    capa_ = 0;
}

void Interfaz::nuevo() {
    usar(Clima{});
    ruta_.clear();
    guardado_ = aJson(clima_);
}

void Interfaz::abrirRuta(const std::string& ruta) {
    try {
        usar(cargar(ruta));
        ruta_ = ruta;
        guardado_ = aJson(clima_);
    } catch (const std::exception& x) {
        error(x.what());
    }
}

void Interfaz::guardarClima(bool como) {
    if (como || ruta_.empty()) {
        if (dialogos_->ocupado()) return;
        dialogos_->guardar = std::make_unique<pfd::save_file>("Guardar clima", nombreArchivo(clima_.nombre) + ".clima",
                                                              std::vector<std::string>{"Clima (*.clima)", "*.clima"});
        return;
    }
    try {
        guardar(clima_, ruta_);
        guardado_ = aJson(clima_);
        aviso("Guardado en " + ruta_);
    } catch (const std::exception& x) {
        error(x.what());
    }
}

void Interfaz::deshacer(int paso) {
    if ((paso < 0 && posicion_ == 0) || (paso > 0 && posicion_ + 1 >= historial_.size())) return;
    posicion_ += size_t(paso);
    clima_ = desdeJson(historial_[posicion_]);
}

// Guarda un paso del historial cuando el usuario suelta el control que estaba moviendo.
void Interfaz::historial() {
    if (ImGui::IsAnyItemActive()) return;
    std::string ahora = aJson(clima_);
    if (ahora == historial_[posicion_]) return;
    historial_.resize(posicion_ + 1);
    historial_.push_back(std::move(ahora));
    if (historial_.size() > 200) historial_.erase(historial_.begin());
    posicion_ = historial_.size() - 1;
}

void Interfaz::siSeguro(std::function<void()> accion) {
    if (!sinGuardar()) return accion();
    pendiente_ = std::move(accion);
    abrirDescartar_ = true;
}

void Interfaz::pedirCierre() {
    siSeguro([this] { cerrar_ = true; });
}

// Recoge la respuesta de los diálogos del sistema sin congelar la ventana.
void Interfaz::archivos() {
    if (auto& d = dialogos_->abrir; d && d->ready(0)) {
        const auto r = d->result();
        d.reset();
        if (!r.empty()) abrirRuta(r[0]);
    }
    if (auto& d = dialogos_->guardar; d && d->ready(0)) {
        std::string r = d->result();
        d.reset();
        if (!r.empty()) {
            if (r.size() < 6 || r.compare(r.size() - 6, 6, ".clima") != 0) r += ".clima";
            ruta_ = r;
            guardarClima(false);
        }
    }
    if (auto& d = dialogos_->carpeta; d && d->ready(0)) {
        const std::string r = d->result();
        d.reset();
        if (!r.empty()) proyecto_ = r;
    }
}

void Interfaz::atajos() {
    // Con un diálogo abierto, los atajos no deben cambiar lo que hay detrás.
    if (ImGui::IsPopupOpen("", ImGuiPopupFlags_AnyPopupId | ImGuiPopupFlags_AnyPopupLevel)) return;
    const auto f = ImGuiInputFlags_RouteGlobal;
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_N, f)) siSeguro([this] { nuevo(); });
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_O, f)) siSeguro([this] {
        if (!dialogos_->ocupado()) dialogos_->abrir = std::make_unique<pfd::open_file>("Abrir clima", "", std::vector<std::string>{"Clima (*.clima)", "*.clima"});
    });
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_S, f)) guardarClima(false);
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiMod_Shift | ImGuiKey_S, f)) guardarClima(true);
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_E, f)) abrirExportar_ = true;
    if (ImGui::IsAnyItemActive()) return;
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_Z, f)) deshacer(-1);
    if (ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiKey_Y, f) || ImGui::Shortcut(ImGuiMod_Ctrl | ImGuiMod_Shift | ImGuiKey_Z, f)) deshacer(1);
}

// --- Paneles ---

// Texto sin mayúsculas ni acentos, para buscar.
static bool contiene(const std::string& texto, const std::string& busca) {
    return busca.empty() || ("_" + nombreArchivo(texto)).find(nombreArchivo(busca)) != std::string::npos;
}

// Una miniatura por fotograma: la ventana aparece al instante y se van completando.
void Interfaz::miniaturas() {
    if (minis_.size() >= presets().size()) return;
    if (minis_.empty()) vistaMini_.iniciar();
    const Clima& c = presets()[minis_.size()].clima;
    Simulacion s;
    for (int i = 0; i < 40; ++i) s.avanzar(c, 0.05f);
    if (c.rayos_activos) s.lanzarRayo(3.2f, 23);
    s.avanzar(c, 0.02f);
    Camara cam;
    cam.inclinacion = 0.16f;
    cam.campo = 38;
    vistaMini_.dibujar(c, s, cam, int(210 * e_), int(58 * e_), true);
    minis_.push_back(vistaMini_.copiar());
    if (minis_.size() == presets().size()) vistaMini_.terminar();
}

void Interfaz::terminar() {
    vista_.terminar();
    if (!minis_.empty() && minis_.size() < presets().size()) vistaMini_.terminar();
    for (unsigned t : minis_) Vista::soltarTextura(t);
}

void Interfaz::cuadro(float dt) {
    archivos();
    miniaturas();
    sim_.avanzar(clima_, pausa_ ? 0 : dt);
    if (audio_) {
        audio_->actualizar(clima_, std::hypot(sim_.viento.x, sim_.viento.z), !sonido_ || pausa_);
        if (sim_.rayos != rayosOidos_ && sonido_) audio_->trueno(clima_.sonido_truenos * clima_.sonido_volumen * clima_.intensidad);
        rayosOidos_ = sim_.rayos;
    }

    const ImGuiViewport* v = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(v->WorkPos);
    ImGui::SetNextWindowSize(v->WorkSize);
    ImGui::Begin("principal", nullptr, ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings | ImGuiWindowFlags_NoBringToFrontOnFocus);
    atajos();
    barra();
    const float izq = 232 * e_, der = std::min(490 * e_, v->WorkSize.x * 0.4f), hueco = ImGui::GetStyle().ItemSpacing.x;
    ImGui::BeginChild("climas", {izq, 0}, ImGuiChildFlags_Borders);
    panelClimas();
    ImGui::EndChild();
    ImGui::SameLine();
    ImGui::BeginChild("vista", {std::max(50.0f, ImGui::GetContentRegionAvail().x - der - hueco), 0}, ImGuiChildFlags_Borders, ImGuiWindowFlags_NoScrollbar | ImGuiWindowFlags_NoScrollWithMouse);
    panelVista(dt);
    ImGui::EndChild();
    ImGui::SameLine();
    ImGui::BeginChild("ajustes", {0, 0}, ImGuiChildFlags_Borders);
    panelAjustes();
    ImGui::EndChild();
    dialogoExportar();
    dialogoDescartar();
    dialogoError();
    ImGui::End();
    historial();
}

void Interfaz::barra() {
    ImGui::PushFont(grande_);
    ImGui::TextColored(kOro, "ClimaForge");
    ImGui::PopFont();
    ImGui::SameLine(0, 24 * e_);
    if (ImGui::Button("Nuevo")) siSeguro([this] { nuevo(); });
    ImGui::SetItemTooltip("Empezar un clima vacío (Ctrl+N)");
    ImGui::SameLine();
    ImGui::BeginDisabled(dialogos_->ocupado());
    if (ImGui::Button("Abrir")) siSeguro([this] {
        dialogos_->abrir = std::make_unique<pfd::open_file>("Abrir clima", "", std::vector<std::string>{"Clima (*.clima)", "*.clima"});
    });
    ImGui::SetItemTooltip("Ctrl+O");
    ImGui::SameLine();
    if (ImGui::Button("Guardar")) guardarClima(false);
    ImGui::SetItemTooltip("Ctrl+S. Ctrl+Mayús+S para guardar como otro archivo");
    ImGui::EndDisabled();
    ImGui::SameLine(0, 20 * e_);
    ImGui::BeginDisabled(posicion_ == 0);
    if (ImGui::Button("Deshacer")) deshacer(-1);
    ImGui::SetItemTooltip("Ctrl+Z");
    ImGui::EndDisabled();
    ImGui::SameLine();
    ImGui::BeginDisabled(posicion_ + 1 >= historial_.size());
    if (ImGui::Button("Rehacer")) deshacer(1);
    ImGui::SetItemTooltip("Ctrl+Y");
    ImGui::EndDisabled();
    ImGui::SameLine(0, 20 * e_);
    const float boton = 160 * e_;
    ImGui::SetNextItemWidth(std::clamp(ImGui::GetContentRegionAvail().x - boton - 12 * e_, 60 * e_, 320 * e_));
    ImGui::InputTextWithHint("##nombre", "Nombre del clima", &clima_.nombre);
    ImGui::SetItemTooltip("Nombre del clima. También será el nombre de la escena en Godot");
    ImGui::SameLine(ImGui::GetWindowWidth() - boton - ImGui::GetStyle().WindowPadding.x);
    if (botonOro("Exportar a Godot", {boton, 0})) abrirExportar_ = true;
    ImGui::SetItemTooltip("Ctrl+E");
    ImGui::Dummy({0, 2 * e_});
}

void Interfaz::panelClimas() {
    ImGui::TextColored(kOro, "Punto de partida");
    ImGui::SetNextItemWidth(-1);
    ImGui::InputTextWithHint("##buscar", ("Buscar entre " + std::to_string(presets().size()) + " climas").c_str(), &filtro_);
    ImGui::SetItemTooltip("Elige uno y cámbialo a tu gusto. Puedes volver atrás con Deshacer");
    ImGui::BeginChild("lista");
    const char* categoria = nullptr;
    bool abierta = false, alguno = false;
    ImDrawList* d = ImGui::GetWindowDrawList();
    for (size_t i = 0; i < presets().size(); ++i) {
        const Preset& p = presets()[i];
        const Clima& c = p.clima;
        if (!contiene(c.nombre, filtro_) && !contiene(p.categoria, filtro_)) continue;
        alguno = true;
        if (p.categoria != categoria) {
            categoria = p.categoria;
            ImGui::PushStyleColor(ImGuiCol_Text, kOro);
            abierta = ImGui::CollapsingHeader(categoria, ImGuiTreeNodeFlags_DefaultOpen);
            ImGui::PopStyleColor();
        }
        if (!abierta) continue;
        ImGui::PushID(p.id);
        const ImVec2 a = ImGui::GetCursorScreenPos(), tam{ImGui::GetContentRegionAvail().x, 56 * e_}, b{a.x + tam.x, a.y + tam.y};
        if (ImGui::InvisibleButton("p", tam)) usar(c);
        if (i < minis_.size()) {
            d->AddImage(ImTextureID(minis_[i]), a, b, {0, 1}, {1, 0});
        } else {
            const ImU32 arriba = u32(vec(c.cielo_arriba)), abajo = u32(vec(c.cielo_horizonte));
            d->AddRectFilledMultiColor(a, b, arriba, arriba, abajo, abajo);
        }
        const ImVec2 franja{a.x, b.y - 24 * e_};
        d->AddRectFilledMultiColor(franja, b, IM_COL32(0, 0, 0, 0), IM_COL32(0, 0, 0, 0), IM_COL32(0, 0, 0, 215), IM_COL32(0, 0, 0, 215));
        d->AddRect(a, b, u32(ImGui::IsItemHovered() || ImGui::IsItemFocused() ? kOroClaro : alfa(kOro, 0.25f)), 0, 0, e_);
        d->AddText({a.x + 8 * e_, b.y - ImGui::GetFontSize() - 4 * e_}, IM_COL32(255, 250, 235, 255), c.nombre.c_str());
        ImGui::PopID();
    }
    if (!alguno) ImGui::TextColored(kTenue, "Sin resultados");
    ImGui::EndChild();
}

void Interfaz::panelVista(float dt) {
    const float pie = ImGui::GetFrameHeight() + ImGui::GetStyle().ItemSpacing.y;
    ImVec2 tam = ImGui::GetContentRegionAvail();
    tam.y = std::max(20.0f, tam.y - pie);
    const ImVec2 escala = ImGui::GetIO().DisplayFramebufferScale;
    const ImVec2 pos = ImGui::GetCursorScreenPos();
    const unsigned tex = vista_.dibujar(clima_, sim_, camara_, int(tam.x * escala.x), int(tam.y * escala.y), escenario_);
    ImGui::InvisibleButton("lienzo", tam);
    ImDrawList* d = ImGui::GetWindowDrawList();
    d->AddImage(ImTextureID(tex), pos, {pos.x + tam.x, pos.y + tam.y}, {0, 1}, {1, 0});
    const ImGuiIO& io = ImGui::GetIO();
    if (ImGui::IsItemActive()) camara_.mirar(io.MouseDelta.x * 0.004f, io.MouseDelta.y * 0.004f);
    if (ImGui::IsItemHovered() && io.MouseWheel != 0) camara_.avanzar(io.MouseWheel * 1.2f);

    auto rotulo = [&](const std::string& t, float y, ImVec4 col) {
        const ImVec2 m = ImGui::CalcTextSize(t.c_str());
        const ImVec2 q{pos.x + 10 * e_, y};
        d->AddRectFilled({q.x - 6 * e_, q.y - 3 * e_}, {q.x + m.x + 6 * e_, q.y + m.y + 3 * e_}, IM_COL32(8, 8, 9, 190), 4 * e_);
        d->AddText(q, u32(col), t.c_str());
    };
    ImGui::PushClipRect(pos, {pos.x + tam.x, pos.y + tam.y}, true);
    ImGui::PushFont(pequena_);
    int total = 0;
    for (auto& c : clima_.capas)
        if (c.activa) total += int(float(c.densidad) * clima_.intensidad);
    rotulo(std::to_string(total) + " partículas  ·  " + std::to_string(int(io.Framerate + 0.5f)) + " fps", pos.y + 9 * e_, kTexto);
    if (avisoHasta_ > 0) {
        avisoHasta_ -= dt;
        rotulo(aviso_, pos.y + tam.y - 24 * e_, kOroClaro);
    } else {
        rotulo("Arrastra para mirar  ·  Rueda para avanzar", pos.y + tam.y - 24 * e_, kTenue);
    }
    ImGui::PopFont();
    ImGui::PopClipRect();

    if (ImGui::Button(pausa_ ? "Seguir" : "Pausar", {70 * e_, 0})) pausa_ = !pausa_;
    ImGui::SameLine();
    if (ImGui::Button("Lanzar rayo")) sim_.lanzarRayo(camara_.giro + 3.14159f, float(std::rand() % 200));
    ImGui::SetItemTooltip("Prueba un rayo justo delante de la cámara");
    ImGui::SameLine();
    if (ImGui::Button("Centrar")) camara_ = {};
    ImGui::SetItemTooltip("Devuelve la cámara a su sitio");
    ImGui::SameLine();
    ImGui::Checkbox("Escenario", &escenario_);
    ImGui::SetItemTooltip("Suelo y árboles de referencia. No se exportan con el clima");
    ImGui::SameLine();
    const bool hayAudio = !audio_ || audio_->disponible();
    ImGui::BeginDisabled(!hayAudio);
    ImGui::Checkbox("Sonido", &sonido_);
    ImGui::EndDisabled();
    if (ImGui::IsItemHovered(ImGuiHoveredFlags_ForTooltip | ImGuiHoveredFlags_AllowWhenDisabled))
        ImGui::SetTooltip("%s", hayAudio ? "Escuchar el clima. Cada sonido se ajusta en la pestaña Sonido" : "No se ha encontrado ninguna salida de sonido en este equipo");
    ImGui::SameLine(0, 16 * e_);
    ImGui::AlignTextToFramePadding();
    ImGui::TextColored(kOro, "Intensidad");
    ImGui::SameLine();
    ImGui::SetNextItemWidth(-1);
    ImGui::SliderFloat("##intensidad", &clima_.intensidad, 0, 1, "%.2f", ImGuiSliderFlags_AlwaysClamp);
    ImGui::SetItemTooltip("Intensidad global: partículas, niebla y rayos. En Godot puedes animarla para que el clima entre poco a poco");
}

void Interfaz::panelAjustes() {
    const float medio = ImGui::GetStyle().FramePadding.y;
    ImGui::PushStyleVar(ImGuiStyleVar_FramePadding, {4 * e_, medio});
    ImGui::PushStyleVar(ImGuiStyleVar_ItemInnerSpacing, {3 * e_, 4 * e_});
    const bool barra = ImGui::BeginTabBar("secciones", ImGuiTabBarFlags_FittingPolicyScroll);
    ImGui::PopStyleVar(2);
    if (!barra) return;
    auto pestana = [&](const char* n, int i) {
        const bool elegir = pestana_ == i;
        if (elegir) pestana_ = -1;
        ImGui::PushStyleVar(ImGuiStyleVar_FramePadding, {4 * e_, medio});
        const bool abierta = ImGui::BeginTabItem(n, nullptr, elegir ? ImGuiTabItemFlags_SetSelected : 0);
        ImGui::PopStyleVar();
        return abierta;
    };
    if (pestana("Capas", 0)) {
        ImGui::BeginChild("contenido", {0, 0}, 0);
        editorCapas();
        ImGui::EndChild();
        ImGui::EndTabItem();
    }
    for (int i = 0; i < int(kSecciones.size()); ++i)
        if (pestana(kSecciones[size_t(i)], i + 1)) {
            ImGui::BeginChild("contenido", {0, 0}, 0);
            Controles v{ImGui::GetContentRegionAvail().x};
            visitarSeccion(clima_, static_cast<Seccion>(i), v);
            if (static_cast<Seccion>(i) == Seccion::Sonido) {
                ImGui::Dummy({0, 6 * e_});
                if (ImGui::Button("Ajustar al clima", {-1, 0})) sonidoAutomatico(clima_);
                ImGui::SetItemTooltip("Elige los sonidos según las capas, el viento y los rayos que tengas puestos");
            }
            ImGui::EndChild();
            ImGui::EndTabItem();
        }
    ImGui::EndTabBar();
}

void Interfaz::editorCapas() {
    auto& capas = clima_.capas;
    ImGui::Dummy({0, 2 * e_});
    if (ImGui::Button("+ Añadir capa", {-1, 0})) ImGui::OpenPopup("nueva");
    ImGui::SetItemTooltip("Combina tantas capas como quieras: lluvia + hojas + polvo...");
    if (ImGui::BeginPopup("nueva")) {
        for (int f = 0; f < int(kFormas.size()); ++f) {
            const Capa c = capaDe(f);
            if (ImGui::MenuItem(c.nombre.c_str())) {
                capas.push_back(c);
                capa_ = int(capas.size()) - 1;
            }
        }
        ImGui::EndPopup();
    }
    if (capas.empty()) {
        ImGui::Dummy({0, 8 * e_});
        ImGui::PushStyleColor(ImGuiCol_Text, kTenue);
        ImGui::TextWrapped("Este clima no tiene partículas. Añade una capa de lluvia, nieve, hojas, polvo o lo que necesites.");
        ImGui::PopStyleColor();
        return;
    }
    capa_ = std::clamp(capa_, 0, int(capas.size()) - 1);
    ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, {ImGui::GetStyle().ItemSpacing.x, 2 * e_});
    for (int i = 0; i < int(capas.size()); ++i) {
        ImGui::PushID(i);
        ImGui::Checkbox("##activa", &capas[size_t(i)].activa);
        ImGui::SetItemTooltip("Mostrar u ocultar");
        ImGui::SameLine();
        const std::string n = (capas[size_t(i)].nombre.empty() ? "(sin nombre)" : capas[size_t(i)].nombre) + "##capa";
        if (ImGui::Selectable(n.c_str(), capa_ == i, 0, {0, ImGui::GetFrameHeight()})) capa_ = i;
        ImGui::PopID();
    }
    ImGui::PopStyleVar();

    ImGui::PushID(capa_);
    ImGui::Separator();
    ImGui::SetNextItemWidth(-1);
    ImGui::InputTextWithHint("##nombre", "Nombre de la capa", &capas[size_t(capa_)].nombre);
    const float ancho = (ImGui::GetContentRegionAvail().x - 3 * ImGui::GetStyle().ItemSpacing.x) / 4;
    const size_t k = size_t(capa_);
    int accion = 0;
    if (ImGui::Button("Duplicar", {ancho, 0})) accion = 1;
    ImGui::SameLine();
    ImGui::BeginDisabled(capa_ == 0);
    if (ImGui::Button("Subir", {ancho, 0})) accion = 2;
    ImGui::EndDisabled();
    ImGui::SameLine();
    ImGui::BeginDisabled(k + 1 == capas.size());
    if (ImGui::Button("Bajar", {ancho, 0})) accion = 3;
    ImGui::EndDisabled();
    ImGui::SameLine();
    if (ImGui::Button("Borrar", {ancho, 0})) accion = 4;
    ImGui::PushFont(pequena_);
    ImGui::TextColored(kTenue, "Ctrl+clic en un control para escribir el valor.");
    ImGui::PopFont();
    Controles v{ImGui::GetContentRegionAvail().x};
    visitarCapa(capas[k], v);
    ImGui::PopID();

    if (accion == 1) {
        Capa copia = capas[k];
        copia.nombre += " copia";
        capas.insert(capas.begin() + capa_ + 1, copia);
        ++capa_;
    } else if (accion == 2) {
        std::swap(capas[k], capas[k - 1]);
        --capa_;
    } else if (accion == 3) {
        std::swap(capas[k], capas[k + 1]);
        ++capa_;
    } else if (accion == 4) {
        capas.erase(capas.begin() + capa_);
    }
}

// --- Diálogos ---

void Interfaz::dialogoExportar() {
    if (abrirExportar_) ImGui::OpenPopup("Exportar clima");
    abrirExportar_ = false;
    ImGui::SetNextWindowSize({540 * e_, 0});
    ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(), ImGuiCond_Appearing, {0.5f, 0.5f});
    if (!ImGui::BeginPopupModal("Exportar clima", nullptr, ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoSavedSettings)) return;

    const auto& motores = exportadores();
    ImGui::TextUnformatted("Motor");
    ImGui::SetNextItemWidth(-1);
    if (ImGui::BeginCombo("##motor", motores[size_t(motor_)]->nombre())) {
        for (int i = 0; i < int(motores.size()); ++i) {
            const auto* m = motores[size_t(i)];
            const std::string n = std::string(m->nombre()) + (m->disponible() ? "" : "  (próximamente)");
            if (ImGui::Selectable(n.c_str(), i == motor_, m->disponible() ? 0 : ImGuiSelectableFlags_Disabled)) motor_ = i;
        }
        ImGui::EndCombo();
    }
    const Exportador& ex = *motores[size_t(motor_)];
    ImGui::Dummy({0, 4 * e_});
    ImGui::TextUnformatted("Carpeta de tu proyecto de Godot");
    ImGui::SetNextItemWidth(-100 * e_);
    ImGui::InputTextWithHint("##proyecto", "La carpeta que contiene project.godot", &proyecto_);
    ImGui::SameLine();
    ImGui::BeginDisabled(dialogos_->ocupado());
    if (ImGui::Button("Elegir...", {-1, 0})) dialogos_->carpeta = std::make_unique<pfd::select_folder>("Carpeta del proyecto de Godot", proyecto_);
    ImGui::EndDisabled();

    const std::string raiz = ex.raizProyecto(proyecto_);
    bool existe = false;
    const std::string destino = ex.destino(clima_, raiz, existe);
    ImGui::PushTextWrapPos(0);
    if (proyecto_.empty()) ImGui::TextColored(kTenue, "Se creará %s", destino.c_str());
    else if (raiz.empty()) ImGui::TextColored({0.95f, 0.55f, 0.35f, 1}, "Ahí no hay ningún proyecto de Godot (falta project.godot).");
    else if (existe) ImGui::TextColored(kOroClaro, "%s ya existe: se reemplazará, junto con los cambios que le hayas hecho en Godot.", destino.c_str());
    else ImGui::TextColored(kTenue, "Se creará %s", destino.c_str());
    ImGui::PopTextWrapPos();

    ImGui::Dummy({0, 4 * e_});
    ImGui::Checkbox("Incluir cielo, niebla y ajuste de imagen", &opciones_.cielo);
    ImGui::SetItemTooltip("Desmárcalo si tu escena ya tiene un WorldEnvironment: Godot solo admite uno");
    ImGui::Checkbox("Incluir sol y luz de los rayos", &opciones_.luces);
    ImGui::SetItemTooltip("Desmárcalo si tu escena ya tiene su propia luz direccional");
    ImGui::Checkbox("Incluir sonidos", &opciones_.sonido);
    ImGui::SetItemTooltip("Lluvia, viento, truenos... Ocupan unos 16 MB, compartidos por todos tus climas");
    ImGui::Checkbox("Crear también una escena de prueba", &opciones_.demo);
    ImGui::SetItemTooltip("Suelo, árboles y cámara para ver el clima al momento con F6");
    ImGui::Dummy({0, 6 * e_});
    if (ImGui::Button("Cancelar", {120 * e_, 0}) || ImGui::IsKeyPressed(ImGuiKey_Escape)) ImGui::CloseCurrentPopup();
    ImGui::SameLine(ImGui::GetWindowWidth() - 172 * e_);
    ImGui::BeginDisabled(raiz.empty());
    if (botonOro(existe ? "Reemplazar" : "Exportar", {160 * e_, 0})) {
        try {
            const auto r = ex.exportar(clima_, proyecto_, opciones_);
            aviso("Exportado: " + r.escena);
        } catch (const std::exception& x) {
            error(x.what());
        }
        ImGui::CloseCurrentPopup();
    }
    ImGui::EndDisabled();
    ImGui::EndPopup();
}

void Interfaz::dialogoDescartar() {
    if (abrirDescartar_) ImGui::OpenPopup("Cambios sin guardar");
    abrirDescartar_ = false;
    ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(), ImGuiCond_Appearing, {0.5f, 0.5f});
    if (!ImGui::BeginPopupModal("Cambios sin guardar", nullptr, ImGuiWindowFlags_AlwaysAutoResize | ImGuiWindowFlags_NoSavedSettings)) return;
    ImGui::Text("\"%s\" tiene cambios sin guardar. Si sigues, se perderán.", clima_.nombre.c_str());
    ImGui::Dummy({0, 6 * e_});
    if (botonOro("Volver", {140 * e_, 0}) || ImGui::IsKeyPressed(ImGuiKey_Escape)) {
        pendiente_ = nullptr;
        ImGui::CloseCurrentPopup();
    }
    ImGui::SameLine();
    if (ImGui::Button("Descartar cambios", {160 * e_, 0})) {
        ImGui::CloseCurrentPopup();
        if (auto f = std::exchange(pendiente_, nullptr)) f();
    }
    ImGui::EndPopup();
}

void Interfaz::dialogoError() {
    if (!error_.empty()) ImGui::OpenPopup("No se ha podido");
    ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(), ImGuiCond_Appearing, {0.5f, 0.5f});
    ImGui::SetNextWindowSize({460 * e_, 0});
    if (!ImGui::BeginPopupModal("No se ha podido", nullptr, ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoSavedSettings)) return;
    ImGui::TextWrapped("%s", error_.c_str());
    ImGui::Dummy({0, 6 * e_});
    if (botonOro("Entendido", {140 * e_, 0}) || ImGui::IsKeyPressed(ImGuiKey_Escape)) {
        error_.clear();
        ImGui::CloseCurrentPopup();
    }
    ImGui::EndPopup();
}

void Interfaz::preparar(float segundos, bool conRayo, int capa, int pestana) {
    for (float t = 0; t < segundos; t += 1 / 60.0f) sim_.avanzar(clima_, 1 / 60.0f);
    if (conRayo) sim_.lanzarRayo(3.4f, 23);
    capa_ = capa;
    pestana_ = pestana;
}
