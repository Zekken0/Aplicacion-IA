// Avance en el tiempo de un clima. Debe hacer lo mismo que clima.gd y clima_capa.gd.
#pragma once
#include <random>
#include <vector>
#include "clima.h"

struct Vec3 { float x = 0, y = 0, z = 0; };

struct EstadoCapa {
    Vec3 desplazamiento, velocidad;
    float vaiven = 0, giro = 0, parpadeo = 0, salpicadura = 0;
};

struct Simulacion {
    std::vector<EstadoCapa> capas;
    Vec3 viento, sol, luz;       // luz: la que reciben las partículas, en lineal
    Vec3 reflejoBajo, reflejoAlto;  // lo que se ve reflejado en el agua del suelo
    float energiaSol = 0, faseCielo = 0;
    float nubesX = 0, nubesY = 0;
    int rayos = 0;               // cuántos han caído, para saber cuándo suena un trueno
    float destello = 0, rayoAzimut = 0, rayoSemilla = 0;

    void avanzar(const Clima& c, float dt);
    void lanzarRayo();
    void lanzarRayo(float azimut, float semilla) { ++rayos; tiempoRayo_ = 0; rayoAzimut = azimut; rayoSemilla = semilla; }

private:
    float faseRafagas_ = 0, tiempoRayo_ = 1e9f, proximoRayo_ = 2;
    std::mt19937 rng_{std::random_device{}()};
};

Vec3 direccion(float azimutGrados, float elevacionGrados);
Vec3 aLineal(const Color& c);
