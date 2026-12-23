#include "clima.h"

#include <algorithm>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <stdexcept>
#include <nlohmann/json.hpp>

using json = nlohmann::ordered_json;

namespace {

struct Escritor {
    json& j;
    void grupo(const char*) {}
    void real(const char* id, const char*, const float& x, float, float, const char*, bool = false) {
        // Redondeo para que el archivo sea legible (0.3 y no 0.30000001192).
        j[id] = std::round(double(x) * 1e6) / 1e6;
    }
    void entero(const char* id, const char*, const int& x, int, int, const char*, bool = false) { j[id] = x; }
    void logico(const char* id, const char*, const bool& x, const char*) { j[id] = x; }
    void color(const char* id, const char*, const Color& c, const char*) {
        auto r = [](float x) { return std::round(double(x) * 1e4) / 1e4; };
        j[id] = {r(c.r), r(c.g), r(c.b)};
    }
    template <class O> void opcion(const char* id, const char*, const int& x, const O&, const char*) { j[id] = x; }
};

struct Lector {
    const json& j;
    const json* campo(const char* id) const {
        auto it = j.find(id);
        return it == j.end() ? nullptr : &*it;
    }
    void grupo(const char*) {}
    void real(const char* id, const char*, float& x, float a, float b, const char*, bool = false) {
        if (auto* f = campo(id); f && f->is_number()) x = float(std::clamp(f->get<double>(), double(a), double(b)));
    }
    void entero(const char* id, const char*, int& x, int a, int b, const char*, bool = false) {
        if (auto* f = campo(id); f && f->is_number()) x = int(std::clamp(f->get<double>(), double(a), double(b)));
    }
    void logico(const char* id, const char*, bool& x, const char*) {
        if (auto* f = campo(id); f && f->is_boolean()) x = f->get<bool>();
    }
    void color(const char* id, const char*, Color& c, const char*) {
        auto* f = campo(id);
        if (!f || !f->is_array() || f->size() != 3) return;
        float* dst[] = {&c.r, &c.g, &c.b};
        for (int i = 0; i < 3; ++i)
            if ((*f)[i].is_number()) *dst[i] = std::clamp((*f)[i].get<float>(), 0.0f, 1.0f);
    }
    template <class O> void opcion(const char* id, const char* e, int& x, const O& o, const char* t) {
        entero(id, e, x, 0, int(o.size()) - 1, t);
    }
};

std::string textoDe(const json& j, const char* id, const std::string& defecto) {
    auto it = j.find(id);
    return it != j.end() && it->is_string() ? it->get<std::string>() : defecto;
}

}  // namespace

std::string aJson(const Clima& c) {
    json j;
    j["formato"] = "climaforge";
    j["version"] = 1;
    j["nombre"] = c.nombre;
    Escritor e{j};
    visitarClima(c, e);
    j["capas"] = json::array();
    for (auto& capa : c.capas) {
        json k;
        k["nombre"] = capa.nombre;
        Escritor ek{k};
        visitarCapa(capa, ek);
        j["capas"].push_back(std::move(k));
    }
    return j.dump(2, ' ', false, json::error_handler_t::replace) + "\n";
}

Clima desdeJson(const std::string& texto) {
    json j = json::parse(texto, nullptr, false);
    if (!j.is_object() || textoDe(j, "formato", "") != "climaforge")
        throw std::runtime_error("El archivo no es un clima de ClimaForge.");
    Clima c;
    c.nombre = textoDe(j, "nombre", c.nombre);
    Lector l{j};
    visitarClima(c, l);
    if (auto it = j.find("capas"); it != j.end() && it->is_array())
        for (auto& k : *it) {
            if (!k.is_object()) continue;
            Capa capa;
            capa.nombre = textoDe(k, "nombre", capa.nombre);
            Lector lk{k};
            visitarCapa(capa, lk);
            c.capas.push_back(std::move(capa));
        }
    return c;
}

void guardar(const Clima& c, const std::string& ruta) {
    std::ofstream f(std::filesystem::u8path(ruta), std::ios::binary);
    f << aJson(c);
    f.close();
    if (!f) throw std::runtime_error("No se pudo escribir " + ruta);
}

Clima cargar(const std::string& ruta) {
    std::ifstream f(std::filesystem::u8path(ruta), std::ios::binary);
    if (!f) throw std::runtime_error("No se pudo abrir " + ruta);
    return desdeJson({std::istreambuf_iterator<char>(f), {}});
}
