#include "clima.h"

Capa capaDe(int forma) {
    Capa c;
    c.forma = forma;
    c.nombre = kFormas[size_t(forma)];
    switch (forma) {
    case Gota:
        c.nombre = "Lluvia";
        c.densidad = 9000; c.area = 30; c.altura = 18; c.velocidad = 17; c.tamano = 0.012f;
        c.estiramiento = 45; c.opacidad = 0.45f; c.influencia_viento = 0.7f; c.salpicaduras = 2500;
        c.color_a = {0.80f, 0.87f, 0.95f}; c.color_b = {0.62f, 0.72f, 0.85f};
        break;
    case Disco:
        c.nombre = "Nieve fina";
        c.densidad = 9000; c.area = 30; c.velocidad = 1.6f; c.tamano = 0.04f; c.suavidad = 0.7f;
        c.vaiven = 0.4f; c.variacion_velocidad = 0.4f; c.variacion_tamano = 0.5f; c.opacidad = 0.9f;
        break;
    case Copo:
        c.nombre = "Copos";
        c.densidad = 2500; c.area = 18; c.altura = 12; c.velocidad = 1.1f; c.tamano = 0.10f; c.suavidad = 0.4f;
        c.vaiven = 0.5f; c.giro = 0.8f; c.variacion_velocidad = 0.4f; c.variacion_tamano = 0.5f; c.opacidad = 0.95f;
        break;
    case Granizo:
        c.densidad = 2500; c.area = 26; c.velocidad = 22; c.tamano = 0.05f; c.suavidad = 0.15f;
        c.estiramiento = 1.6f; c.influencia_viento = 0.4f; c.opacidad = 0.95f;
        c.salpicaduras = 900; c.salpicadura_tamano = 0.2f; c.salpicadura_duracion = 0.45f;
        c.color_a = {0.93f, 0.96f, 1}; c.color_b = {0.75f, 0.82f, 0.90f};
        break;
    case Hoja:
        c.nombre = "Hojas";
        c.densidad = 500; c.area = 24; c.altura = 12; c.velocidad = 1.3f; c.tamano = 0.20f; c.suavidad = 0.1f;
        c.vaiven = 0.9f; c.giro = 2; c.volteo = 0.9f; c.variacion_velocidad = 0.5f; c.variacion_tamano = 0.4f;
        c.opacidad = 1; c.color_a = {0.85f, 0.42f, 0.10f}; c.color_b = {0.70f, 0.16f, 0.07f};
        break;
    case Destello:
        c.nombre = "Destellos";
        c.densidad = 500; c.area = 24; c.altura = 10; c.velocidad = -0.15f; c.tamano = 0.12f; c.vaiven = 0.8f;
        c.vaiven_frecuencia = 0.5f; c.influencia_viento = 0.1f; c.brillo = 2.5f; c.parpadeo = 0.9f;
        c.aditivo = true; c.choca = false; c.opacidad = 1; c.color_a = {1, 0.84f, 0.35f}; c.color_b = {0.85f, 0.65f, 0.15f};
        break;
    case Humo:
        c.nombre = "Polvo";
        c.densidad = 350; c.area = 45; c.altura = 12; c.velocidad = 0; c.tamano = 5; c.suavidad = 1;
        c.giro = 0.15f; c.choca = false; c.opacidad = 0.16f; c.color_a = {0.80f, 0.78f, 0.75f}; c.color_b = {0.65f, 0.63f, 0.60f};
        break;
    }
    return c;
}

static std::vector<Preset> crear() {
    std::vector<Preset> r;
    auto nuevo = [&](const char* id, const char* nombre) -> Clima& {
        r.push_back({id, {}});
        r.back().clima.nombre = nombre;
        return r.back().clima;
    };
    {
        nuevo("despejado", "Despejado");
    }
    {
        Clima& c = nuevo("llovizna", "Llovizna");
        c.cielo_arriba = {0.42f, 0.49f, 0.57f}; c.cielo_horizonte = {0.68f, 0.72f, 0.76f};
        c.nubes_cobertura = 0.8f; c.nubes_suavidad = 0.5f;
        c.nubes_color_luz = {0.78f, 0.81f, 0.85f}; c.nubes_color_sombra = {0.52f, 0.56f, 0.62f};
        c.sol_energia = 0.45f; c.sol_tamano = 0; c.ambiente_energia = 0.6f;
        c.niebla_color = {0.66f, 0.70f, 0.74f}; c.niebla_densidad = 0.012f; c.niebla_cielo = 0.6f;
        Capa l = capaDe(Gota);
        l.densidad = 5000; l.velocidad = 11; l.salpicaduras = 1200; l.salpicadura_tamano = 0.07f; l.estiramiento = 25; l.opacidad = 0.35f;
        c.capas = {l};
    }
    {
        Clima& c = nuevo("tormenta", "Tormenta eléctrica");
        c.cielo_arriba = {0.09f, 0.11f, 0.15f}; c.cielo_horizonte = {0.27f, 0.31f, 0.36f}; c.cielo_suelo = {0.10f, 0.10f, 0.11f};
        c.nubes_cobertura = 0.93f; c.nubes_opacidad = 1; c.nubes_suavidad = 0.45f; c.nubes_escala = 1.5f; c.nubes_detalle = 0.58f;
        c.nubes_color_luz = {0.42f, 0.45f, 0.50f}; c.nubes_color_sombra = {0.12f, 0.13f, 0.17f};
        c.sol_energia = 0.2f; c.sol_tamano = 0; c.sol_halo = 0;
        c.ambiente_color = {0.50f, 0.57f, 0.68f}; c.ambiente_energia = 0.5f;
        c.niebla_color = {0.25f, 0.28f, 0.33f}; c.niebla_densidad = 0.018f; c.niebla_cielo = 0.5f;
        c.viento_fuerza = 11; c.rafagas = 0.6f; c.rayos_activos = true;
        Capa l = capaDe(Gota);
        l.nombre = "Aguacero"; l.densidad = 20000; l.velocidad = 24; l.salpicaduras = 6000; l.salpicadura_tamano = 0.14f; l.estiramiento = 60; l.opacidad = 0.5f; l.brillo = 0.12f;
        Capa h = capaDe(Humo);
        h.nombre = "Cortina de agua"; h.densidad = 160; h.velocidad = 5; h.opacidad = 0.10f; h.tamano = 7;
        h.color_a = {0.60f, 0.66f, 0.74f}; h.color_b = {0.50f, 0.56f, 0.64f};
        c.capas = {l, h};
    }
    {
        Clima& c = nuevo("granizada", "Granizada");
        c.cielo_arriba = {0.24f, 0.29f, 0.35f}; c.cielo_horizonte = {0.52f, 0.57f, 0.60f};
        c.nubes_cobertura = 0.88f; c.nubes_color_luz = {0.66f, 0.70f, 0.74f}; c.nubes_color_sombra = {0.28f, 0.32f, 0.38f};
        c.sol_energia = 0.4f; c.sol_tamano = 0; c.niebla_color = {0.50f, 0.55f, 0.60f}; c.niebla_densidad = 0.010f;
        c.viento_fuerza = 5;
        Capa l = capaDe(Gota);
        l.densidad = 5000; l.opacidad = 0.3f;
        c.capas = {capaDe(Granizo), l};
    }
    {
        Clima& c = nuevo("nevada", "Nevada");
        c.cielo_arriba = {0.55f, 0.62f, 0.70f}; c.cielo_horizonte = {0.80f, 0.84f, 0.88f}; c.cielo_suelo = {0.60f, 0.63f, 0.67f};
        c.nubes_cobertura = 0.85f; c.nubes_suavidad = 0.7f;
        c.nubes_color_luz = {0.86f, 0.89f, 0.93f}; c.nubes_color_sombra = {0.65f, 0.70f, 0.77f};
        c.sol_energia = 0.5f; c.sol_tamano = 0; c.ambiente_energia = 0.7f;
        c.niebla_color = {0.78f, 0.82f, 0.87f}; c.niebla_densidad = 0.014f; c.niebla_cielo = 0.6f; c.viento_fuerza = 1.2f;
        c.capas = {capaDe(Disco), capaDe(Copo)};
    }
    {
        Clima& c = nuevo("ventisca", "Ventisca");
        c.cielo_arriba = {0.50f, 0.56f, 0.63f}; c.cielo_horizonte = {0.70f, 0.75f, 0.80f}; c.cielo_suelo = {0.60f, 0.64f, 0.68f};
        c.nubes_cobertura = 1; c.nubes_suavidad = 0.9f;
        c.nubes_color_luz = {0.72f, 0.77f, 0.82f}; c.nubes_color_sombra = {0.56f, 0.61f, 0.68f};
        c.sol_energia = 0.25f; c.sol_tamano = 0; c.ambiente_energia = 0.7f;
        c.niebla_color = {0.70f, 0.75f, 0.80f}; c.niebla_densidad = 0.05f; c.niebla_cielo = 1;
        c.viento_fuerza = 17; c.rafagas = 0.5f; c.rafagas_frecuencia = 1.2f;
        Capa n = capaDe(Disco);
        n.densidad = 24000; n.velocidad = 3; n.estiramiento = 3; n.vaiven = 0.7f;
        Capa h = capaDe(Humo);
        h.nombre = "Nieve levantada"; h.densidad = 260; h.opacidad = 0.2f; h.color_a = {0.95f, 0.97f, 1}; h.color_b = {0.80f, 0.85f, 0.92f};
        c.capas = {n, h};
    }
    {
        Clima& c = nuevo("niebla", "Niebla densa");
        c.cielo_arriba = {0.58f, 0.62f, 0.65f}; c.cielo_horizonte = {0.70f, 0.73f, 0.75f}; c.cielo_suelo = {0.60f, 0.62f, 0.63f};
        c.nubes_cobertura = 0.6f; c.nubes_suavidad = 0.9f; c.sol_energia = 0.4f; c.sol_halo = 0.8f; c.sol_elevacion = 20;
        c.niebla_color = {0.70f, 0.73f, 0.75f}; c.niebla_densidad = 0.045f; c.niebla_cielo = 1;
        c.niebla_altura = 1.5f; c.niebla_densidad_altura = 0.25f; c.viento_fuerza = 0.8f;
        Capa h = capaDe(Humo);
        h.nombre = "Bancos de niebla"; h.densidad = 140; h.altura = 8; h.tamano = 8; h.opacidad = 0.12f;
        h.color_a = {0.92f, 0.94f, 0.95f}; h.color_b = {0.80f, 0.83f, 0.85f};
        c.capas = {h};
    }
    {
        Clima& c = nuevo("arena", "Tormenta de arena");
        c.cielo_arriba = {0.58f, 0.40f, 0.21f}; c.cielo_horizonte = {0.78f, 0.57f, 0.32f}; c.cielo_suelo = {0.55f, 0.39f, 0.22f};
        c.nubes_cobertura = 0.7f; c.nubes_suavidad = 0.9f; c.nubes_escala = 0.8f;
        c.nubes_color_luz = {0.80f, 0.60f, 0.36f}; c.nubes_color_sombra = {0.56f, 0.38f, 0.20f};
        c.sol_color = {1, 0.72f, 0.40f}; c.sol_energia = 0.8f; c.sol_halo = 0.9f;
        c.ambiente_color = {0.90f, 0.68f, 0.45f}; c.niebla_color = {0.74f, 0.53f, 0.30f}; c.niebla_densidad = 0.035f; c.niebla_cielo = 0.8f;
        c.viento_fuerza = 19; c.rafagas = 0.5f;
        Capa a = capaDe(Disco);
        a.nombre = "Granos de arena"; a.densidad = 16000; a.altura = 12; a.velocidad = 0.6f; a.tamano = 0.018f; a.estiramiento = 7;
        a.color_a = {0.93f, 0.74f, 0.45f}; a.color_b = {0.68f, 0.46f, 0.24f};
        Capa h = capaDe(Humo);
        h.nombre = "Nubes de polvo"; h.densidad = 300; h.opacidad = 0.24f; h.influencia_viento = 0.7f;
        h.color_a = {0.86f, 0.63f, 0.36f}; h.color_b = {0.66f, 0.45f, 0.24f};
        c.capas = {a, h};
    }
    {
        Clima& c = nuevo("otono", "Otoño ventoso");
        c.cielo_arriba = {0.32f, 0.46f, 0.64f}; c.cielo_horizonte = {0.93f, 0.76f, 0.56f};
        c.nubes_cobertura = 0.45f; c.nubes_color_luz = {1, 0.92f, 0.80f}; c.nubes_color_sombra = {0.68f, 0.56f, 0.53f};
        c.sol_color = {1, 0.78f, 0.50f}; c.sol_energia = 1.1f; c.sol_elevacion = 20;
        c.ambiente_color = {0.86f, 0.75f, 0.70f}; c.niebla_color = {0.88f, 0.72f, 0.54f}; c.niebla_densidad = 0.006f;
        c.viento_fuerza = 5; c.rafagas = 0.8f;
        c.capas = {capaDe(Hoja)};
    }
    {
        Clima& c = nuevo("volcanico", "Lluvia de ceniza");
        c.cielo_arriba = {0.10f, 0.07f, 0.07f}; c.cielo_horizonte = {0.50f, 0.18f, 0.07f}; c.cielo_suelo = {0.12f, 0.06f, 0.04f};
        c.nubes_cobertura = 0.8f; c.nubes_detalle = 0.62f; c.nubes_color_luz = {0.42f, 0.20f, 0.12f}; c.nubes_color_sombra = {0.08f, 0.06f, 0.06f};
        c.sol_color = {1, 0.42f, 0.18f}; c.sol_energia = 0.5f; c.sol_elevacion = 12; c.sol_halo = 0.7f;
        c.ambiente_color = {0.70f, 0.42f, 0.34f}; c.ambiente_energia = 0.4f;
        c.niebla_color = {0.32f, 0.14f, 0.08f}; c.niebla_densidad = 0.022f; c.niebla_cielo = 0.5f; c.viento_fuerza = 2.5f;
        Capa a = capaDe(Disco);
        a.nombre = "Ceniza"; a.densidad = 7000; a.velocidad = 0.9f; a.color_a = {0.55f, 0.52f, 0.50f}; a.color_b = {0.25f, 0.23f, 0.23f};
        Capa b = capaDe(Destello);
        b.nombre = "Brasas"; b.densidad = 900; b.velocidad = -1.4f; b.tamano = 0.07f; b.influencia_viento = 0.8f; b.brillo = 4;
        b.parpadeo = 0.6f; b.parpadeo_frecuencia = 2.5f; b.color_a = {1, 0.55f, 0.12f}; b.color_b = {1, 0.22f, 0.04f};
        c.capas = {a, b};
    }
    {
        Clima& c = nuevo("noche_magica", "Noche dorada");
        c.cielo_arriba = {0.03f, 0.03f, 0.07f}; c.cielo_horizonte = {0.20f, 0.16f, 0.15f}; c.cielo_suelo = {0.04f, 0.04f, 0.05f};
        c.estrellas = 1.2f; c.nubes_cobertura = 0.3f; c.nubes_opacidad = 0.7f;
        c.nubes_color_luz = {0.30f, 0.27f, 0.25f}; c.nubes_color_sombra = {0.08f, 0.08f, 0.11f};
        c.sol_color = {0.72f, 0.78f, 1}; c.sol_energia = 0.35f; c.sol_elevacion = 38; c.sol_tamano = 2; c.sol_halo = 0.15f;
        c.ambiente_color = {0.50f, 0.52f, 0.70f}; c.ambiente_energia = 0.22f;
        c.niebla_color = {0.13f, 0.11f, 0.12f}; c.niebla_densidad = 0.010f; c.viento_fuerza = 0.6f;
        c.capas = {capaDe(Destello)};
    }
    return r;
}

const std::vector<Preset>& presets() {
    static const std::vector<Preset> p = crear();
    return p;
}

const Preset* buscarPreset(const std::string& id) {
    for (auto& p : presets())
        if (id == p.id) return &p;
    return nullptr;
}
