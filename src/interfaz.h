#pragma once
#include <functional>
#include <memory>
#include <string>
#include "audio.h"
#include "clima.h"
#include "exportador.h"
#include "simulacion.h"
#include "vista.h"

struct ImFont;

class Interfaz {
public:
    Interfaz();
    ~Interfaz();
    void estilo(float escala);          // colores, fuentes y tamaños; una vez, al empezar
    void iniciar(bool conSonido) {
        vista_.iniciar();
        if (conSonido) audio_ = std::make_unique<Audio>();
    }
    void terminar();
    void cuadro(float dt);              // dibuja un fotograma completo
    void abrirRuta(const std::string& ruta);
    void soltarArchivo(const std::string& ruta) { siSeguro([this, ruta] { abrirRuta(ruta); }); }
    void usar(const Clima& c);          // sustituye el clima (se puede deshacer)
    void pedirCierre();
    bool cerrar() const { return cerrar_; }
    std::string titulo() const;
    // Para capturas automáticas
    void preparar(float segundos, bool conRayo, int capa, int pestana);

private:
    void barra();
    void panelClimas();
    void panelVista(float dt);
    void panelAjustes();
    void editorCapas();
    void dialogoExportar();
    void dialogoDescartar();
    void dialogoError();
    void atajos();
    void archivos();
    void historial();

    void nuevo();
    void guardarClima(bool como);
    void deshacer(int paso);
    void siSeguro(std::function<void()> accion);
    bool sinGuardar() const;
    void error(const std::string& t) { error_ = t; }
    void aviso(const std::string& t) { aviso_ = t; avisoHasta_ = 5; }

    Clima clima_;
    Simulacion sim_;
    Vista vista_;
    std::unique_ptr<Audio> audio_;      // vacío en las capturas automáticas
    bool sonido_ = true;
    int rayosOidos_ = 0;
    void miniaturas();
    Vista vistaMini_;                   // aparte, para no cambiar el tamaño de la principal
    std::vector<unsigned> minis_;
    std::string filtro_;
    Camara camara_;
    int capa_ = 0, pestana_ = -1;
    bool pausa_ = false, escenario_ = true, cerrar_ = false;

    std::string ruta_, guardado_;       // archivo actual y su contenido
    std::vector<std::string> historial_;
    size_t posicion_ = 0;

    std::function<void()> pendiente_;   // acción que espera a confirmar el descarte
    bool abrirDescartar_ = false, abrirExportar_ = false;
    std::string error_, aviso_;
    float avisoHasta_ = 0;

    int motor_ = 0;
    std::string proyecto_;
    OpcionesExportacion opciones_;

    struct Dialogos;
    std::unique_ptr<Dialogos> dialogos_;
    ImFont* grande_ = nullptr;
    ImFont* pequena_ = nullptr;
    float e_ = 1;                       // escala de la pantalla
};
