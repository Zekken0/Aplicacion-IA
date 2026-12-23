// Pruebas del núcleo (sin ventana): guardado, carga y exportación.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <set>
#include <stdexcept>
#include "clima.h"
#include "exportador.h"
#include "recursos.h"
#include "sonido.h"

namespace fs = std::filesystem;
static int fallos = 0;
#define COMPROBAR(x) do { if (!(x)) { std::printf("FALLO %s:%d  %s\n", __FILE__, __LINE__, #x); ++fallos; } } while (0)

template <class F> static bool lanza(F f) {
    try { f(); } catch (const std::runtime_error&) { return true; }
    return false;
}
static std::string leer(const fs::path& p) {
    std::ifstream f(p, std::ios::binary);
    return {std::istreambuf_iterator<char>(f), {}};
}

// Cada parámetro debe existir en el script de Godot con el mismo nombre y rango.
struct EnGodot {
    const std::string& gd;
    void grupo(const char*) {}
    void existe(const std::string& id) {
        if (gd.find(" var " + id + " :=") == std::string::npos) { std::printf("FALLO: '%s' no existe en Godot\n", id.c_str()); ++fallos; }
    }
    template <class... A> void real(const char* id, A&&...) { existe(id); }
    template <class... A> void entero(const char* id, A&&...) { existe(id); }
    template <class... A> void logico(const char* id, A&&...) { existe(id); }
    template <class... A> void color(const char* id, A&&...) { existe(id); }
    template <class... A> void opcion(const char* id, A&&...) { existe(id); }
};

int main() {
    // Ida y vuelta de todos los climas de partida (también comprueba que respetan los rangos).
    for (auto& p : presets()) COMPROBAR(aJson(desdeJson(aJson(p.clima))) == aJson(p.clima));
    for (int f = 0; f < int(kFormas.size()); ++f) COMPROBAR(capaDe(f).forma == f);

    std::set<std::string> ids, archivos;
    for (auto& p : presets()) {
        COMPROBAR(ids.insert(p.id).second);
        COMPROBAR(archivos.insert(nombreArchivo(p.clima.nombre)).second);
    }

    // Archivos dañados o ajenos.
    COMPROBAR(lanza([] { desdeJson("esto no es json"); }));
    COMPROBAR(lanza([] { desdeJson("{\"otra\": 1}"); }));
    const Clima raro = desdeJson(R"({"formato":"climaforge","viento_fuerza":9999,"sol_color":[1,"x"],"nubes_escala":"mal",
        "capas":[5,{"densidad":-3,"forma":99,"tamano":1e300}]})");
    COMPROBAR(raro.viento_fuerza == 40);
    COMPROBAR(raro.nubes_escala == Clima{}.nubes_escala);
    COMPROBAR(raro.capas.size() == 1 && raro.capas[0].densidad == 0 && raro.capas[0].forma == int(kFormas.size()) - 1 && raro.capas[0].tamano == 12);

    COMPROBAR(nombreArchivo("Otoño ventoso") == "otono_ventoso");
    COMPROBAR(nombreArchivo("  ../ÁRBOL: 2 ") == "arbol_2");
    COMPROBAR(nombreArchivo("con") == "clima_con");
    COMPROBAR(nombreArchivo("雨") != nombreArchivo("雪"));

    // Sonidos: sin saturar, con señal y con bucles que empalman sin chasquido.
    COMPROBAR(sonidos().size() == size_t(kBucles + kTruenosCerca + kTruenosLejos));
    for (auto& s : sonidos()) {
        int pico = 0;
        double salto = 0;
        const size_t c = size_t(s.canales);
        for (size_t i = 0; i < s.muestras.size(); ++i) {
            pico = std::max(pico, std::abs(int(s.muestras[i])));
            if (i >= c) salto = std::max(salto, std::abs(double(s.muestras[i]) - s.muestras[i - c]));
        }
        COMPROBAR(pico > 3000 && pico < 32760);
        if (s.bucle) COMPROBAR(std::abs(double(s.muestras[0]) - s.muestras[s.muestras.size() - c]) < salto * 0.8);
        COMPROBAR(aWav(s).size() == s.muestras.size() * 2 + (s.bucle ? 112 : 44));
    }
    COMPROBAR(buscarPreset("tormenta")->clima.sonido_lluvia > 0.5f && buscarPreset("tormenta")->clima.sonido_truenos > 0);
    COMPROBAR(buscarPreset("despejado")->clima.sonido_lluvia == 0);

    EnGodot clima{recurso("clima.gd")}, capa{recurso("clima_capa.gd")};
    visitarClima(presets()[0].clima, clima);
    const Capa porDefecto;
    visitarCapa(porDefecto, capa);

    // Exportación, en una ruta con espacios y acentos.
    const fs::path raiz = fs::current_path() / fs::u8path("prueba exportación ñ");
    fs::remove_all(raiz);
    fs::create_directories(raiz / "sub");
    const Exportador& godot = *exportadores()[0];
    Clima c = buscarPreset("tormenta")->clima;
    c.nombre = "Mi \"tormenta\" 1/2";
    c.capas.push_back(c.capas[0]);
    COMPROBAR(godot.raizProyecto(raiz.u8string()).empty());
    COMPROBAR(lanza([&] { godot.exportar(c, raiz.u8string(), {}); }));
    std::ofstream(raiz / "project.godot") << "config_version=5\n";
    const auto r = godot.exportar(c, (raiz / "sub").u8string(), {});
    COMPROBAR(r.escena == "res://climas/mi_tormenta_1_2.tscn");
    const std::string t = leer(raiz / "climas" / "mi_tormenta_1_2.tscn");
    COMPROBAR(t.find("[node name=\"Mi _tormenta_ 1_2\"") != std::string::npos);
    COMPROBAR(t.find("[node name=\"Aguacero 2\"") != std::string::npos);
    COMPROBAR(t.find("rayos_activos = true") != std::string::npos);
    for (auto& f : r.archivos) COMPROBAR(fs::file_size(fs::u8path(f)) > 0);
    const auto s = godot.exportar(c, raiz.u8string(), {false, false, false, false});
    COMPROBAR(s.demo.empty() && leer(raiz / "climas" / "mi_tormenta_1_2.tscn").find("WorldEnvironment") == std::string::npos);

    const std::string ruta = (raiz / fs::u8path("año.clima")).u8string();
    guardar(c, ruta);
    COMPROBAR(aJson(cargar(ruta)) == aJson(c));
    fs::remove_all(raiz);

    std::printf(fallos ? "%d fallos\n" : "Todo correcto\n", fallos);
    return fallos != 0;
}
