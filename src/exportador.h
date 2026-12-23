// Exportadores a motores de juego. Para añadir Unity o Unreal: implementar Exportador y
// devolverlo en exportadores(); la interfaz los lista sola.
#pragma once
#include <string>
#include <vector>
#include "clima.h"

struct OpcionesExportacion {
    bool cielo = true;   // incluir WorldEnvironment (cielo, niebla y ajuste de imagen)
    bool luces = true;   // incluir sol y luz de los rayos
    bool demo = true;    // incluir una escena de prueba
    bool sonido = true;  // incluir los WAV y el nodo que los reproduce
};

struct ResultadoExportacion {
    std::string escena;                 // ruta dentro del proyecto (res://...)
    std::string demo;                   // vacía si no se pidió
    std::vector<std::string> archivos;  // rutas en disco
};

class Exportador {
public:
    virtual ~Exportador() = default;
    virtual const char* nombre() const = 0;
    virtual bool disponible() const = 0;
    // Busca la raíz del proyecto a partir de una carpeta suya; vacía si no hay proyecto.
    virtual std::string raizProyecto(const std::string& carpeta) const = 0;
    // Escena que se escribiría, y si ya existe en el proyecto.
    virtual std::string destino(const Clima& c, const std::string& raiz, bool& existe) const = 0;
    // Lanza std::runtime_error con un mensaje para el usuario si algo falla.
    virtual ResultadoExportacion exportar(const Clima& c, const std::string& carpeta, const OpcionesExportacion& o) const = 0;
};

const std::vector<const Exportador*>& exportadores();

// Nombre apto para archivo: "Otoño ventoso" -> "otono_ventoso".
std::string nombreArchivo(const std::string& nombre);
