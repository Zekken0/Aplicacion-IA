#include "simulacion.h"

#include <algorithm>
#include <cmath>

static constexpr float kVuelta = 6.28318530718f;

static float modulo(float a, float b) {
    const float r = std::fmod(a, b);
    return r < 0 ? r + b : r;
}

Vec3 direccion(float azimut, float elevacion) {
    const float a = azimut * kVuelta / 360, e = elevacion * kVuelta / 360;
    return {std::cos(e) * std::sin(a), std::sin(e), std::cos(e) * std::cos(a)};
}

Vec3 aLineal(const Color& c) {
    auto f = [](float x) { return x <= 0.04045f ? x / 12.92f : std::pow((x + 0.055f) / 1.055f, 2.4f); };
    return {f(c.r), f(c.g), f(c.b)};
}

void Simulacion::lanzarRayo() {
    std::uniform_real_distribution<float> u(0, 1);
    const float azimut = u(rng_) * kVuelta;
    lanzarRayo(azimut, std::floor(u(rng_) * 200));
}

void Simulacion::avanzar(const Clima& c, float dt) {
    faseRafagas_ = modulo(faseRafagas_ + c.rafagas_frecuencia * dt, kVuelta * 10);
    const float racha = 0.6f * std::sin(faseRafagas_) + 0.4f * std::sin(faseRafagas_ * 2.7f + 1.3f);
    const float fuerza = c.viento_fuerza * std::max(0.0f, 1 + c.rafagas * racha);
    const Vec3 rumbo = direccion(c.viento_direccion, 0);
    viento = {rumbo.x * fuerza, 0, rumbo.z * fuerza};
    nubesX = modulo(nubesX - viento.x * c.nubes_velocidad * 0.008f * dt, 256);
    nubesY = modulo(nubesY - viento.z * c.nubes_velocidad * 0.008f * dt, 256);

    faseCielo = modulo(faseCielo + dt * 0.1f, 256);

    // Rayos
    tiempoRayo_ += dt;
    if (c.rayos_activos && c.intensidad > 0) {
        proximoRayo_ -= dt * c.intensidad;
        if (proximoRayo_ <= 0) {
            lanzarRayo();
            proximoRayo_ = 60 / c.rayos_por_minuto * std::uniform_real_distribution<float>(0.4f, 1.6f)(rng_);
        }
    }
    destello = 0;
    if (tiempoRayo_ <= c.rayos_duracion * 2) {
        const float t = tiempoRayo_ / c.rayos_duracion;
        float pulso = std::exp(-t * 5);
        if (t > 0.45f) pulso = std::max(pulso, 0.7f * std::exp(-(t - 0.45f) * 5));
        destello = pulso * c.rayos_energia;
    }

    // Luz
    sol = direccion(c.sol_azimut, c.sol_elevacion);
    float s = std::clamp((sol.y + 0.05f) / 0.15f, 0.0f, 1.0f);
    energiaSol = c.sol_energia * s * s * (3 - 2 * s);
    const Vec3 a = aLineal(c.ambiente_color), b = aLineal(c.sol_color), r = aLineal(c.rayos_color);
    auto suma = [&](float x, float y, float z) { return x * c.ambiente_energia + y * energiaSol * 0.5f + z * destello * 0.3f; };
    luz = {suma(a.x, b.x, r.x), suma(a.y, b.y, r.y), suma(a.z, b.z, r.z)};

    auto mezcla = [](Vec3 x, Vec3 y, float t) { return Vec3{x.x + (y.x - x.x) * t, x.y + (y.y - x.y) * t, x.z + (y.z - x.z) * t}; };
    reflejoBajo = mezcla(aLineal(c.cielo_horizonte), aLineal(c.niebla_color), c.niebla_activa ? c.niebla_cielo * c.intensidad : 0);
    reflejoAlto = mezcla(aLineal(c.cielo_arriba), mezcla(aLineal(c.nubes_color_luz), aLineal(c.nubes_color_sombra), 0.5f), c.nubes_cobertura * c.nubes_opacidad);

    // Partículas
    capas.resize(c.capas.size());
    for (size_t i = 0; i < capas.size(); ++i) {
        const Capa& k = c.capas[i];
        EstadoCapa& e = capas[i];
        e.velocidad = {viento.x * k.influencia_viento, -k.velocidad, viento.z * k.influencia_viento};
        e.desplazamiento.x = modulo(e.desplazamiento.x + e.velocidad.x * dt, k.area * 32);
        e.desplazamiento.y = modulo(e.desplazamiento.y + e.velocidad.y * dt, k.altura * 32);
        e.desplazamiento.z = modulo(e.desplazamiento.z + e.velocidad.z * dt, k.area * 32);
        e.vaiven = modulo(e.vaiven + k.vaiven_frecuencia * dt, kVuelta);
        e.giro = modulo(e.giro + k.giro * dt, kVuelta);
        e.parpadeo = modulo(e.parpadeo + k.parpadeo_frecuencia * dt, kVuelta);
        e.salpicadura = modulo(e.salpicadura + dt / k.salpicadura_duracion, 1024);
    }
}
