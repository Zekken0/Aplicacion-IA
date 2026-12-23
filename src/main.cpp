#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <stdexcept>
#include <vector>
// Antes que windows.h, que redefine sprintf
#define STB_IMAGE_WRITE_IMPLEMENTATION
#include <stb_image_write.h>
#include <glad/gl.h>
#define GLFW_INCLUDE_NONE
#include <GLFW/glfw3.h>
#include <imgui.h>
#include <imgui_impl_glfw.h>
#include <imgui_impl_opengl3.h>
#include <portable-file-dialogs.h>
#include "interfaz.h"

static const char* kAyuda =
    "ClimaForge [archivo.clima]\n"
    "  --preset ID          empezar con un clima de partida\n"
    "  --exportar CARPETA   exportar al proyecto de Godot, sin abrir ventana\n"
    "  --captura ARCHIVO    guardar una captura PNG de la ventana y salir\n"
    "  --catalogo ARCHIVO   guardar una lámina PNG con todos los climas y salir\n"
    "    --rayo --capa N --pestana N --tamano ANCHOxALTO\n";

static void fatal(const std::string& t) {
    std::fprintf(stderr, "%s\n", t.c_str());
#ifdef _WIN32
    pfd::message("ClimaForge", t, pfd::choice::ok, pfd::icon::error).result();
#endif
}

static void capturar(GLFWwindow* v, const std::string& ruta) {
    int w, h;
    glfwGetFramebufferSize(v, &w, &h);
    std::vector<unsigned char> px(size_t(w) * size_t(h) * 4);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, px.data());
    for (size_t i = 3; i < px.size(); i += 4) px[i] = 255;
    stbi_flip_vertically_on_write(1);
    if (!stbi_write_png(ruta.c_str(), w, h, 4, px.data(), w * 4)) throw std::runtime_error("No se pudo escribir " + ruta);
}

// Lámina con todos los climas de partida, en filas de cinco.
static void catalogo(const std::string& ruta) {
    const int w = 480, h = 300, columnas = 5, n = int(presets().size()), filas = (n + columnas - 1) / columnas;
    std::vector<unsigned char> lamina(size_t(w * columnas) * size_t(h * filas) * 3);
    Vista vista;
    vista.iniciar();
    for (int i = 0; i < n; ++i) {
        const Clima& c = presets()[size_t(i)].clima;
        Simulacion s;
        for (int k = 0; k < 60; ++k) s.avanzar(c, 0.05f);
        if (c.rayos_activos) s.lanzarRayo(3.3f, 23);
        s.avanzar(c, 0.02f);
        Camara cam;
        cam.inclinacion = 0.12f;
        vista.dibujar(c, s, cam, w, h, true);
        const auto px = vista.leer();
        for (int y = 0; y < h; ++y)
            for (int x = 0; x < w; ++x)
                for (int k = 0; k < 3; ++k)
                    lamina[(size_t(i / columnas * h + h - 1 - y) * size_t(w * columnas) + size_t(i % columnas * w + x)) * 3 + size_t(k)] = px[(size_t(y) * size_t(w) + size_t(x)) * 4 + size_t(k)];
    }
    vista.terminar();
    stbi_flip_vertically_on_write(0);
    if (!stbi_write_png(ruta.c_str(), w * columnas, h * filas, 3, lamina.data(), w * columnas * 3)) throw std::runtime_error("No se pudo escribir " + ruta);
}

int main(int argc, char** argv) try {
    std::string archivo, preset, proyecto, captura, lamina;
    bool rayo = false;
    int capa = 0, pestana = 0, ancho = 1440, alto = 860;
#ifdef _WIN32
    // argv llega en la codificación local de Windows; la aplicación trabaja en UTF-8.
    auto texto = [](const char* a) { return std::filesystem::path(a).u8string(); };
#else
    auto texto = [](const char* a) { return std::string(a); };
#endif
    for (int i = 1; i < argc; ++i) {
        const std::string a = argv[i];
        auto valor = [&]() -> std::string {
            if (++i >= argc) throw std::runtime_error("Falta el valor de " + a);
            return texto(argv[i]);
        };
        if (a == "--preset") preset = valor();
        else if (a == "--exportar") proyecto = valor();
        else if (a == "--captura") captura = valor();
        else if (a == "--catalogo") lamina = valor();
        else if (a == "--rayo") rayo = true;
        else if (a == "--capa") capa = std::atoi(valor().c_str());
        else if (a == "--pestana") pestana = std::atoi(valor().c_str());
        else if (a == "--tamano") {
            if (std::sscanf(valor().c_str(), "%dx%d", &ancho, &alto) != 2) throw std::runtime_error("--tamano espera ANCHOxALTO");
        }
        else if (a.rfind("--", 0) == 0) { std::printf("%s", kAyuda); return a == "--ayuda" || a == "--help" ? 0 : 1; }
        else archivo = texto(argv[i]);
    }
    const Preset* p = preset.empty() ? nullptr : buscarPreset(preset);
    if (!preset.empty() && !p) throw std::runtime_error("No existe el clima de partida " + preset);

    if (!proyecto.empty()) {
        const Clima c = !archivo.empty() ? cargar(archivo) : (p ? *p : presets()[0]).clima;
        for (auto& f : exportadores()[0]->exportar(c, proyecto, {}).archivos) std::printf("%s\n", f.c_str());
        return 0;
    }

    glfwSetErrorCallback([](int, const char* t) { std::fprintf(stderr, "GLFW: %s\n", t); });
    if (!glfwInit()) throw std::runtime_error("No se pudo iniciar el sistema de ventanas.");
    glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3);
    glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3);
    glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);
    glfwWindowHint(GLFW_OPENGL_FORWARD_COMPAT, GLFW_TRUE);
    glfwWindowHint(GLFW_SCALE_TO_MONITOR, GLFW_TRUE);
    GLFWwindow* ventana = glfwCreateWindow(ancho, alto, "ClimaForge", nullptr, nullptr);
    if (!ventana) throw std::runtime_error("ClimaForge necesita una tarjeta gráfica con OpenGL 3.3. Prueba a actualizar sus controladores.");
    glfwSetWindowSizeLimits(ventana, 900, 560, GLFW_DONT_CARE, GLFW_DONT_CARE);
    glfwMakeContextCurrent(ventana);
    glfwSwapInterval(1);
    if (!gladLoadGL(glfwGetProcAddress)) throw std::runtime_error("No se pudo cargar OpenGL.");

    if (!lamina.empty()) {
        catalogo(lamina);
        glfwTerminate();
        return 0;
    }

    ImGui::CreateContext();
    ImGui::GetIO().IniFilename = nullptr;
    ImGui::GetIO().ConfigFlags |= ImGuiConfigFlags_NavEnableKeyboard;
    ImGui_ImplGlfw_InitForOpenGL(ventana, true);
    ImGui_ImplOpenGL3_Init("#version 330 core");
    {
        Interfaz ui;
        float ex = 1, ey = 1;
#ifndef __APPLE__  // en macOS las coordenadas ya vienen escaladas
        glfwGetWindowContentScale(ventana, &ex, &ey);
#endif
        ui.estilo(std::clamp(ex, 1.0f, 4.0f));
        ui.iniciar(captura.empty());
        if (p) ui.usar(p->clima);
        if (!archivo.empty()) ui.abrirRuta(archivo);
        if (!captura.empty()) ui.preparar(3, rayo, capa, pestana);
        glfwSetWindowUserPointer(ventana, &ui);
        glfwSetDropCallback(ventana, [](GLFWwindow* v, int n, const char** r) {
            if (n > 0) static_cast<Interfaz*>(glfwGetWindowUserPointer(v))->soltarArchivo(r[0]);
        });

        std::string titulo;
        double antes = glfwGetTime();
        for (int cuadro = 0; !ui.cerrar(); ++cuadro) {
            glfwPollEvents();
            if (glfwWindowShouldClose(ventana)) {
                glfwSetWindowShouldClose(ventana, GLFW_FALSE);
                ui.pedirCierre();
            }
            const double ahora = glfwGetTime();
            // Tras una pausa larga (ventana minimizada) no se salta de golpe.
            const float dt = captura.empty() ? float(std::min(ahora - antes, 0.1)) : 1 / 60.0f;
            antes = ahora;
            int w, h;
            glfwGetFramebufferSize(ventana, &w, &h);
            if (w == 0 || h == 0) {
                glfwWaitEventsTimeout(0.1);
                continue;
            }
            ImGui_ImplOpenGL3_NewFrame();
            ImGui_ImplGlfw_NewFrame();
            ImGui::NewFrame();
            ui.cuadro(dt);
            ImGui::Render();
            glViewport(0, 0, w, h);
            glClearColor(0, 0, 0, 1);
            glClear(GL_COLOR_BUFFER_BIT);
            ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData());
            if (!captura.empty() && cuadro == int(presets().size()) + 3) {
                capturar(ventana, captura);
                break;
            }
            glfwSwapBuffers(ventana);
            if (const std::string t = ui.titulo(); t != titulo) glfwSetWindowTitle(ventana, (titulo = t).c_str());
        }
        ui.terminar();
    }
    ImGui_ImplOpenGL3_Shutdown();
    ImGui_ImplGlfw_Shutdown();
    ImGui::DestroyContext();
    glfwDestroyWindow(ventana);
    glfwTerminate();
    return 0;
} catch (const std::exception& e) {
    fatal(e.what());
    return 1;
}
