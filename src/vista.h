// Vista previa 3D: dibuja el clima en una textura que la interfaz muestra.
#pragma once
#include <map>
#include <string>
#include <vector>
#include "clima.h"
#include "simulacion.h"

struct Camara {
    Vec3 ojo{0, 2.2f, 7};
    float giro = 0, inclinacion = 0.08f;  // radianes; giro 0 mira hacia -Z
    float campo = 65;
    void mirar(float dx, float dy);
    void avanzar(float metros);
};

class Vista {
public:
    void iniciar();   // con un contexto OpenGL 3.3 activo; lanza si un shader no compila
    void terminar();
    // Devuelve la textura con la imagen final.
    unsigned dibujar(const Clima& c, const Simulacion& s, const Camara& cam, int ancho, int alto, bool escenario);
    // Textura nueva con la última imagen dibujada; la libera quien la pide.
    unsigned copiar() const;
    std::vector<unsigned char> leer() const;  // última imagen, RGBA de abajo arriba
    static void soltarTextura(unsigned t);

private:
    struct Programa {
        unsigned id = 0;
        std::map<std::string, int> ubicacion;
        int operator[](const char* n);
    };
    static Programa compilar(const std::string& vs, const std::string& fs, const char* nombre);
    // Dibuja el escenario desde arriba y devuelve la medida del mapa (0 si nada choca).
    float dibujarMapa(const Clima& c, const Camara& cam);
    void redimensionar(int ancho, int alto);
    void soltarImagenes();

    Programa cielo_, escena_, particulas_, salpicaduras_, mapa_, final_;
    unsigned vaoVacio_ = 0, vaoEscena_ = 0, vboEscena_ = 0;
    unsigned fboMapa_ = 0, texMapa_ = 0, profMapa_ = 0;
    int vertices_ = 0;
    int ancho_ = 0, alto_ = 0;
    unsigned fboMs_ = 0, colorMs_ = 0, profMs_ = 0, fboHdr_ = 0, hdr_ = 0, fboFinal_ = 0, final_tex_ = 0;
};
