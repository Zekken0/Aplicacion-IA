#include "exportador.h"

#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <locale>
#include <set>
#include <sstream>
#include <stdexcept>
#include "recursos.h"
#include "sonido.h"

namespace fs = std::filesystem;

namespace {

std::string numero(double x) {
    std::ostringstream s;
    s.imbue(std::locale::classic());  // siempre punto decimal
    s.precision(7);
    s << x;
    std::string t = s.str();
    if (t.find_first_of(".e") == std::string::npos) t += ".0";
    return t;
}

std::string cadena(const std::string& s) {
    std::string r = "\"";
    for (char ch : s) {
        if (ch == '"' || ch == '\\') r += '\\';
        r += ch == '\n' || ch == '\r' ? ' ' : ch;
    }
    return r + "\"";
}

struct EscritorTscn {
    std::ostream& o;
    void grupo(const char*) {}
    void real(const char* id, const char*, const float& x, float, float, const char*, bool = false) { o << id << " = " << numero(x) << "\n"; }
    void entero(const char* id, const char*, const int& x, int, int, const char*, bool = false) { o << id << " = " << x << "\n"; }
    void logico(const char* id, const char*, const bool& x, const char*) { o << id << " = " << (x ? "true" : "false") << "\n"; }
    void color(const char* id, const char*, const Color& c, const char*) {
        o << id << " = Color(" << numero(c.r) << ", " << numero(c.g) << ", " << numero(c.b) << ", 1)\n";
    }
    template <class O> void opcion(const char* id, const char*, const int& x, const O&, const char*) { o << id << " = " << x << "\n"; }
};

// Godot no admite . : @ / " % ni caracteres de control en los nombres de nodo.
std::string nombreNodo(const std::string& s, const std::string& defecto) {
    std::string r;
    for (char ch : s)
        r += std::string(".:@/\"%\\").find(ch) != std::string::npos || static_cast<unsigned char>(ch) < 32 ? '_' : ch;
    const auto a = r.find_first_not_of(' '), b = r.find_last_not_of(' ');
    return a == std::string::npos ? defecto : r.substr(a, b - a + 1);
}

void escribir(const fs::path& p, const std::string& texto) {
    std::ofstream f(p, std::ios::binary);
    f << texto;
    f.close();
    if (!f) throw std::runtime_error("No se pudo escribir " + p.u8string());
}

class ExportadorGodot : public Exportador {
public:
    const char* nombre() const override { return "Godot 4"; }
    bool disponible() const override { return true; }

    std::string raizProyecto(const std::string& carpeta) const override {
        std::error_code e;
        if (carpeta.empty()) return "";
        fs::path p = fs::absolute(fs::u8path(carpeta), e).lexically_normal();
        while (!e) {
            if (fs::exists(p / "project.godot", e)) return p.u8string();
            if (!p.has_parent_path() || p.parent_path() == p) break;
            p = p.parent_path();
        }
        return "";
    }

    std::string destino(const Clima& c, const std::string& raiz, bool& existe) const override {
        const std::string rel = "climas/" + nombreArchivo(c.nombre) + ".tscn";
        std::error_code e;
        existe = !raiz.empty() && fs::exists(fs::u8path(raiz) / rel, e);
        return "res://" + rel;
    }

    ResultadoExportacion exportar(const Clima& c, const std::string& carpeta, const OpcionesExportacion& op) const override {
        const std::string raiz = raizProyecto(carpeta);
        if (raiz.empty())
            throw std::runtime_error("En esa carpeta no hay ningún proyecto de Godot (falta project.godot).");
        const fs::path climas = fs::u8path(raiz) / "climas", base = climas / "_base";
        std::error_code e;
        fs::create_directories(base, e);
        if (e) throw std::runtime_error("No se pudo crear " + base.u8string());

        ResultadoExportacion r;
        auto poner = [&](const fs::path& p, const std::string& t) {
            escribir(p, t);
            r.archivos.push_back(p.u8string());
        };
        for (const char* n : {"clima.gd", "clima_capa.gd", "cielo.gdshader", "cielo_comun.gdshaderinc",
                              "particulas.gdshader", "particulas_aditivas.gdshader", "particulas_comun.gdshaderinc", "salida.gdshaderinc",
                              "salpicaduras.gdshader", "alturas.gdshaderinc", "mapa.gdshaderinc", "ruido.gdshaderinc",
                              "superficie.gdshader", "superficie_comun.gdshaderinc", "mapa_alturas.gdshader"})
            poner(base / n, recurso(n));

        const std::string id = nombreArchivo(c.nombre);
        r.escena = "res://climas/" + id + ".tscn";
        poner(climas / (id + ".tscn"), escena(c, op));
        if (op.sonido) {
            poner(base / "sonido.gd", recurso("sonido.gd"));
            fs::create_directories(base / "sonidos", e);
            if (e) throw std::runtime_error("No se pudo crear " + (base / "sonidos").u8string());
            for (auto& s : sonidos()) {
                const fs::path p = base / "sonidos" / (s.nombre + ".wav");
                const std::string wav = aWav(s);
                // Si no han cambiado no se tocan, para que Godot no los vuelva a importar.
                std::ifstream f(p, std::ios::binary);
                if (f && std::string(std::istreambuf_iterator<char>(f), {}) == wav) r.archivos.push_back(p.u8string());
                else poner(p, wav);
            }
        }
        if (op.demo) {
            poner(base / "demo.gd", recurso("demo.gd"));
            r.demo = "res://climas/" + id + "_demo.tscn";
            poner(climas / (id + "_demo.tscn"), escenaDemo(r.escena));
        }
        return r;
    }

private:
    static std::string escena(const Clima& c, const OpcionesExportacion& op) {
        std::ostringstream o;
        o.imbue(std::locale::classic());
        o << "[gd_scene load_steps=3 format=3]\n\n"
             "[ext_resource type=\"Script\" path=\"res://climas/_base/clima.gd\" id=\"1\"]\n"
             "[ext_resource type=\"Script\" path=\"res://climas/_base/clima_capa.gd\" id=\"2\"]\n"
          << (op.sonido ? "[ext_resource type=\"Script\" path=\"res://climas/_base/sonido.gd\" id=\"3\"]\n\n" : "\n")
          << "[node name=" << cadena(nombreNodo(c.nombre, "Clima")) << " type=\"Node3D\"]\nscript = ExtResource(\"1\")\n";
        EscritorTscn v{o};
        visitarClima(c, v);
        std::set<std::string> usados;
        if (op.cielo) o << "\n[node name=\"Entorno\" type=\"WorldEnvironment\" parent=\".\"]\n";
        if (op.luces)
            o << "\n[node name=\"Sol\" type=\"DirectionalLight3D\" parent=\".\"]\nsky_mode = 1\n"
                 "\n[node name=\"LuzRayo\" type=\"DirectionalLight3D\" parent=\".\"]\nvisible = false\nsky_mode = 1\n";
        if (op.sonido) o << "\n[node name=\"Sonido\" type=\"Node\" parent=\".\"]\nscript = ExtResource(\"3\")\n";
        usados = {"Entorno", "Sol", "LuzRayo", "Sonido"};
        for (auto& capa : c.capas) {
            const std::string b = nombreNodo(capa.nombre, "Capa");
            std::string n = b;
            for (int i = 2; !usados.insert(n).second; ++i) n = b + " " + std::to_string(i);
            o << "\n[node name=" << cadena(n) << " type=\"MultiMeshInstance3D\" parent=\".\"]\nscript = ExtResource(\"2\")\n";
            visitarCapa(capa, v);
        }
        return o.str();
    }

    static std::string escenaDemo(const std::string& escena) {
        return "[gd_scene load_steps=3 format=3]\n\n"
               "[ext_resource type=\"Script\" path=\"res://climas/_base/demo.gd\" id=\"1\"]\n"
               "[ext_resource type=\"PackedScene\" path=\"" + escena + "\" id=\"2\"]\n\n"
               "[node name=\"Demo\" type=\"Node3D\"]\nscript = ExtResource(\"1\")\n\n"
               "[node name=\"Clima\" parent=\".\" instance=ExtResource(\"2\")]\n\n"
               "[node name=\"Pivote\" type=\"Node3D\" parent=\".\"]\n\n"
               "[node name=\"Camara\" type=\"Camera3D\" parent=\"Pivote\"]\n"
               "transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2.2, 7)\ncurrent = true\nfov = 65.0\n";
    }
};

class Pendiente : public Exportador {
public:
    explicit Pendiente(const char* n) : n_(n) {}
    const char* nombre() const override { return n_; }
    bool disponible() const override { return false; }
    std::string raizProyecto(const std::string&) const override { return ""; }
    std::string destino(const Clima&, const std::string&, bool& existe) const override { existe = false; return ""; }
    ResultadoExportacion exportar(const Clima&, const std::string&, const OpcionesExportacion&) const override {
        throw std::runtime_error(std::string(n_) + " todavía no está disponible.");
    }
private:
    const char* n_;
};

}  // namespace

std::string nombreArchivo(const std::string& nombre) {
    // Vocales acentuadas y eñe en UTF-8 (prefijo 0xC3), mayúsculas y minúsculas.
    auto acento = [](unsigned char x) -> char {
        x |= 0x20;
        if (x >= 0xA0 && x <= 0xA5) return 'a';
        if (x == 0xA7) return 'c';
        if (x >= 0xA8 && x <= 0xAB) return 'e';
        if (x >= 0xAC && x <= 0xAF) return 'i';
        if (x == 0xB1) return 'n';
        if (x >= 0xB2 && x <= 0xB6) return 'o';
        if (x >= 0xB9 && x <= 0xBC) return 'u';
        return '_';
    };
    std::string r;
    auto poner = [&](char ch) { if (ch != '_' || (!r.empty() && r.back() != '_')) r += ch; };
    for (size_t i = 0; i < nombre.size(); ++i) {
        const auto ch = static_cast<unsigned char>(nombre[i]);
        if (ch == 0xC3 && i + 1 < nombre.size()) poner(acento(static_cast<unsigned char>(nombre[++i])));
        else if (ch >= 'A' && ch <= 'Z') poner(char(ch + 32));
        else if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) poner(char(ch));
        else poner('_');
    }
    while (!r.empty() && r.back() == '_') r.pop_back();
    if (r.empty()) {  // p. ej. un nombre en japonés: que climas distintos no se pisen
        std::uint32_t h = 2166136261u;
        for (unsigned char ch : nombre) h = (h ^ ch) * 16777619u;
        r = "clima_" + std::to_string(h);
    }
    // Nombres de dispositivo que Windows no admite como archivo.
    static const std::set<std::string> reservados = {"con", "prn", "aux", "nul"};
    const bool puerto = r.size() == 4 && (r.compare(0, 3, "com") == 0 || r.compare(0, 3, "lpt") == 0);
    if (reservados.count(r) || puerto) r = "clima_" + r;
    return r;
}

const std::vector<const Exportador*>& exportadores() {
    static const ExportadorGodot godot;
    static const Pendiente unity("Unity"), unreal("Unreal Engine");
    static const std::vector<const Exportador*> v = {&godot, &unity, &unreal};
    return v;
}
