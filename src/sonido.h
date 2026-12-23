// Sonidos del clima, sintetizados: no dependen de grabaciones ni de licencias.
#pragma once
#include <array>
#include <cstdint>
#include <string>
#include <vector>
#include "clima.h"

inline constexpr int kFrecuencia = 32000;

enum Bucle { LluviaSuave, LluviaFuerte, Viento, GranizoSuelo, Arena, Fuego, Grillos, Pajaros, Estruendo, kBucles };

struct Sonido {
    std::string nombre;   // nombre del archivo, sin extensión
    int canales = 1;
    bool bucle = false;
    std::vector<std::int16_t> muestras;  // entrelazadas
    size_t cuadros() const { return muestras.size() / size_t(canales); }
};

inline constexpr int kTruenosCerca = 2, kTruenosLejos = 3;
// Primero los kBucles, en orden; luego los truenos cercanos y los lejanos. Tarda un momento la
// primera vez; después devuelve lo ya calculado. Se puede llamar desde varios hilos.
const std::vector<Sonido>& sonidos();
std::string aWav(const Sonido& s);

// Volumen (0 a 1) de cada bucle. fuerzaViento es la actual, con ráfagas. Igual que en sonido.gd.
std::array<float, kBucles> mezcla(const Clima& c, float fuerzaViento);
float tonoViento(const Clima& c, float fuerzaViento);
