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
    case Petalo:
        c.nombre = "Pétalos";
        c.densidad = 700; c.area = 24; c.altura = 12; c.velocidad = 0.9f; c.tamano = 0.10f; c.suavidad = 0.2f;
        c.vaiven = 0.7f; c.giro = 1.6f; c.volteo = 0.9f; c.variacion_velocidad = 0.5f; c.variacion_tamano = 0.35f;
        c.opacidad = 1; c.color_a = {1, 0.80f, 0.87f}; c.color_b = {0.97f, 0.62f, 0.75f};
        break;
    case Escombro:
        c.nombre = "Escombros";
        c.densidad = 500; c.area = 32; c.altura = 14; c.velocidad = 0.8f; c.tamano = 0.13f; c.suavidad = 0.1f;
        c.vaiven = 1.2f; c.vaiven_frecuencia = 2; c.giro = 7; c.volteo = 0.8f; c.variacion_velocidad = 0.6f; c.variacion_tamano = 0.8f;
        c.opacidad = 1; c.color_a = {0.34f, 0.27f, 0.20f}; c.color_b = {0.20f, 0.18f, 0.16f};
        break;
    }
    return c;
}

namespace {

// --- Piezas para componer climas ---

Capa lluvia(int densidad, float velocidad, float estirar, float opacidad, int salpicaduras) {
    Capa c = capaDe(Gota);
    c.densidad = densidad; c.velocidad = velocidad; c.estiramiento = estirar; c.opacidad = opacidad; c.salpicaduras = salpicaduras;
    c.salpicadura_tamano = 0.05f + velocidad * 0.004f;
    return c;
}

Capa nieve(int densidad, float velocidad, float tamano) {
    Capa c = capaDe(Disco);
    c.densidad = densidad; c.velocidad = velocidad; c.tamano = tamano;
    return c;
}

Capa bruma(const char* nombre, int densidad, float opacidad, Color a, Color b) {
    Capa c = capaDe(Humo);
    c.nombre = nombre; c.densidad = densidad; c.opacidad = opacidad; c.color_a = a; c.color_b = b;
    return c;
}

Capa tenida(Capa c, const char* nombre, Color a, Color b) {
    c.nombre = nombre; c.color_a = a; c.color_b = b;
    return c;
}

void niebla(Clima& c, Color color, float densidad, float cielo) {
    c.niebla_color = color; c.niebla_densidad = densidad; c.niebla_cielo = cielo;
}

void mojado(Clima& c, float humedad, float charcos) { c.humedad = humedad; c.charcos = charcos; }

void viento(Clima& c, float fuerza, float rafagas, float ritmo = 0.6f) {
    c.viento_fuerza = fuerza; c.rafagas = rafagas; c.rafagas_frecuencia = ritmo;
}

// Cielo gris cerrado. claro: 0 = casi negro, 1 = blanco lechoso.
void cubierto(Clima& c, float claro, float cobertura = 0.9f) {
    auto gris = [&](float a, float b, float azul) {
        const float g = a + (b - a) * claro;
        return Color{g * (1 - azul), g, g * (1 + azul)};
    };
    c.cielo_arriba = gris(0.07f, 0.64f, 0.10f);
    c.cielo_horizonte = gris(0.20f, 0.82f, 0.06f);
    c.cielo_suelo = gris(0.08f, 0.50f, 0.03f);
    c.nubes_cobertura = cobertura; c.nubes_opacidad = 1; c.nubes_suavidad = 0.5f; c.nubes_escala = 1.3f; c.nubes_detalle = 0.55f;
    c.nubes_color_luz = gris(0.34f, 0.90f, 0.04f);
    c.nubes_color_sombra = gris(0.08f, 0.62f, 0.09f);
    c.sol_energia = 0.10f + 0.45f * claro; c.sol_tamano = 0; c.sol_halo = 0;
    c.ambiente_color = {0.70f, 0.77f, 0.88f}; c.ambiente_energia = 0.30f + 0.55f * claro;
    niebla(c, gris(0.18f, 0.78f, 0.06f), 0.012f, 0.45f);
}

void noche(Clima& c, float estrellas = 1) {
    c.cielo_arriba = {0.025f, 0.035f, 0.085f}; c.cielo_horizonte = {0.10f, 0.13f, 0.21f}; c.cielo_suelo = {0.03f, 0.035f, 0.05f};
    c.estrellas = estrellas; c.luna = true;
    c.nubes_cobertura = 0.2f; c.nubes_opacidad = 0.85f;
    c.nubes_color_luz = {0.30f, 0.34f, 0.44f}; c.nubes_color_sombra = {0.05f, 0.06f, 0.10f};
    c.sol_color = {0.72f, 0.80f, 1}; c.sol_energia = 0.30f; c.sol_elevacion = 28; c.sol_azimut = 200; c.sol_tamano = 2.6f; c.sol_halo = 0.12f;
    c.ambiente_color = {0.40f, 0.50f, 0.78f}; c.ambiente_energia = 0.22f;
    niebla(c, {0.07f, 0.09f, 0.15f}, 0.006f, 0.25f);
}

void ocaso(Clima& c, float elevacion, float azimut) {
    c.cielo_arriba = {0.20f, 0.27f, 0.50f}; c.cielo_horizonte = {0.98f, 0.60f, 0.32f}; c.cielo_suelo = {0.24f, 0.17f, 0.16f};
    c.nubes_cobertura = 0.42f; c.nubes_suavidad = 0.3f; c.cirros = 0.45f;
    c.nubes_color_luz = {1, 0.70f, 0.45f}; c.nubes_color_sombra = {0.46f, 0.32f, 0.42f};
    c.sol_color = {1, 0.60f, 0.28f}; c.sol_energia = 1.1f; c.sol_elevacion = elevacion; c.sol_azimut = azimut; c.sol_tamano = 1.6f; c.sol_halo = 0.9f;
    c.ambiente_color = {0.68f, 0.58f, 0.72f}; c.ambiente_energia = 0.42f;
    niebla(c, {0.88f, 0.56f, 0.38f}, 0.006f, 0.35f);
}

std::vector<Preset> crear() {
    std::vector<Preset> r;
    const char* categoria = "";
    auto nuevo = [&](const char* id, const char* nombre) -> Clima& {
        r.push_back({id, categoria, {}});
        r.back().clima.nombre = nombre;
        return r.back().clima;
    };
    const Color blanco{1, 1, 1}, grisClaro{0.86f, 0.89f, 0.93f}, polvoA{0.86f, 0.63f, 0.36f}, polvoB{0.62f, 0.42f, 0.22f};

    categoria = "Cielo";
    { Clima& c = nuevo("despejado", "Despejado"); c.nubes_cobertura = 0.12f; c.niebla_densidad = 0.002f; }
    { Clima& c = nuevo("poco_nuboso", "Poco nuboso"); c.nubes_cobertura = 0.40f; c.cirros = 0.25f; }
    { Clima& c = nuevo("intervalos_nubosos", "Intervalos nubosos"); c.nubes_cobertura = 0.58f; c.nubes_suavidad = 0.3f; c.sol_energia = 0.85f; c.viento_fuerza = 4; }
    { nuevo("nublado", "Nublado"); cubierto(r.back().clima, 0.72f, 0.82f); }
    { nuevo("cubierto", "Cubierto"); cubierto(r.back().clima, 0.55f, 1); }
    { Clima& c = nuevo("cirros", "Nubes altas (cirros)"); c.nubes_cobertura = 0; c.cirros = 0.9f; c.sol_halo = 0.6f; }
    { Clima& c = nuevo("ola_calor", "Ola de calor");
      c.cielo_arriba = {0.36f, 0.52f, 0.68f}; c.cielo_horizonte = {0.95f, 0.84f, 0.62f}; c.nubes_cobertura = 0;
      c.sol_color = {1, 0.88f, 0.62f}; c.sol_energia = 1.7f; c.sol_elevacion = 40; c.sol_halo = 1.4f; c.sol_tamano = 1.5f;
      c.ambiente_color = {0.95f, 0.85f, 0.70f}; c.ambiente_energia = 0.55f; niebla(c, {0.92f, 0.80f, 0.58f}, 0.011f, 0.55f); viento(c, 0.8f, 0.2f);
      Capa p = capaDe(Disco); p.nombre = "Polvo en suspensión"; p.densidad = 900; p.velocidad = 0.05f; p.tamano = 0.012f; p.vaiven = 0.8f; p.opacidad = 0.5f;
      p.color_a = {1, 0.9f, 0.7f}; p.color_b = {0.9f, 0.75f, 0.5f}; c.capas = {p}; }
    { Clima& c = nuevo("amanecer", "Amanecer"); ocaso(c, 6, 200);
      c.cielo_arriba = {0.33f, 0.45f, 0.68f}; c.cielo_horizonte = {1, 0.74f, 0.58f}; c.nubes_color_luz = {1, 0.80f, 0.70f}; c.nubes_color_sombra = {0.62f, 0.52f, 0.64f};
      c.sol_color = {1, 0.72f, 0.48f}; niebla(c, {0.96f, 0.76f, 0.66f}, 0.012f, 0.45f); c.niebla_altura = 0.8f; c.niebla_densidad_altura = 0.35f; c.humedad = 0.25f; }
    { Clima& c = nuevo("atardecer", "Atardecer"); ocaso(c, 5, 165); }
    { Clima& c = nuevo("arcoiris", "Arcoíris"); c.nubes_cobertura = 0.55f; c.nubes_color_sombra = {0.42f, 0.47f, 0.56f};
      c.cielo_arriba = {0.26f, 0.38f, 0.56f}; c.cielo_horizonte = {0.62f, 0.72f, 0.80f};
      c.sol_elevacion = 16; c.sol_azimut = 8; c.sol_color = {1, 0.88f, 0.70f}; c.sol_energia = 1.2f; c.arcoiris = 1; mojado(c, 0.8f, 0.5f);
      c.capas = {lluvia(1500, 10, 22, 0.28f, 400)}; }

    categoria = "Noche";
    { nuevo("noche_estrellada", "Noche estrellada"); Clima& c = r.back().clima; noche(c, 1.5f); c.nubes_cobertura = 0; c.sol_elevacion = 60; c.sol_azimut = 40; c.sol_energia = 0.15f; }
    { nuevo("luna_llena", "Luna llena"); Clima& c = r.back().clima; noche(c, 0.7f); c.sol_tamano = 4.5f; c.sol_energia = 0.55f; c.sol_elevacion = 24; c.sol_azimut = 190; c.sol_halo = 0.25f; c.nubes_cobertura = 0.38f; }
    { nuevo("noche_nublada", "Noche nublada"); Clima& c = r.back().clima; noche(c, 0.3f); c.nubes_cobertura = 0.82f; c.nubes_suavidad = 0.5f; c.sol_tamano = 0; c.sol_energia = 0.12f; }
    { nuevo("aurora", "Aurora boreal"); Clima& c = r.back().clima; noche(c, 1.1f); c.nubes_cobertura = 0; c.aurora = 1.6f; c.sol_elevacion = 50; c.sol_azimut = 20; c.sol_energia = 0.2f;
      c.ambiente_color = {0.35f, 0.75f, 0.60f}; c.ambiente_energia = 0.28f; c.nieve_suelo = 1; }
    { nuevo("noche_magica", "Noche dorada"); Clima& c = r.back().clima; noche(c, 1.2f); c.cielo_horizonte = {0.22f, 0.17f, 0.14f}; niebla(c, {0.13f, 0.11f, 0.11f}, 0.010f, 0.25f); viento(c, 0.6f, 0.3f); c.capas = {capaDe(Destello)}; }

    categoria = "Lluvia";
    { Clima& c = nuevo("llovizna", "Llovizna"); cubierto(c, 0.75f); mojado(c, 0.6f, 0.15f); viento(c, 1.5f, 0.3f);
      Capa l = lluvia(6000, 7, 12, 0.35f, 700); l.tamano = 0.008f; c.capas = {l}; }
    { Clima& c = nuevo("lluvia_ligera", "Lluvia ligera"); cubierto(c, 0.66f); mojado(c, 0.8f, 0.3f); c.capas = {lluvia(5000, 12, 28, 0.38f, 1600)}; }
    { Clima& c = nuevo("lluvia", "Lluvia"); cubierto(c, 0.5f, 0.95f); mojado(c, 1, 0.45f); viento(c, 3, 0.3f); c.niebla_densidad = 0.016f; c.capas = {lluvia(10000, 17, 42, 0.42f, 3500)}; }
    { Clima& c = nuevo("aguacero", "Aguacero"); cubierto(c, 0.36f, 0.97f); mojado(c, 1, 0.7f); viento(c, 5, 0.5f); c.niebla_densidad = 0.03f; c.niebla_cielo = 0.7f;
      c.capas = {lluvia(24000, 23, 55, 0.45f, 9000), bruma("Cortina de agua", 180, 0.10f, grisClaro, {0.6f, 0.66f, 0.72f})}; }
    { Clima& c = nuevo("chubasco_sol", "Chubasco con sol"); c.nubes_cobertura = 0.5f; c.nubes_color_sombra = {0.45f, 0.5f, 0.6f}; c.sol_elevacion = 28; c.sol_azimut = 160; c.sol_halo = 0.8f; c.sol_color = {1, 0.88f, 0.68f};
      mojado(c, 0.9f, 0.45f); Capa l = lluvia(8000, 15, 35, 0.4f, 2500); l.brillo = 0.25f; l.color_a = {1, 0.95f, 0.85f}; c.capas = {l}; }
    { Clima& c = nuevo("lluvia_helada", "Lluvia helada"); cubierto(c, 0.6f); mojado(c, 1, 0.85f); c.ambiente_color = {0.66f, 0.80f, 0.98f}; viento(c, 3, 0.4f); c.nieve_suelo = 0.25f;
      c.capas = {tenida(lluvia(8000, 14, 30, 0.45f, 2200), "Lluvia helada", {0.85f, 0.94f, 1}, {0.65f, 0.80f, 0.95f})}; }
    { Clima& c = nuevo("monzon", "Monzón"); cubierto(c, 0.42f, 1); mojado(c, 1, 0.95f); viento(c, 8, 0.4f); niebla(c, {0.48f, 0.53f, 0.50f}, 0.038f, 0.8f); c.ambiente_color = {0.78f, 0.85f, 0.76f};
      Capa l = lluvia(32000, 24, 60, 0.45f, 13000); l.salpicadura_tamano = 0.17f; c.capas = {l, bruma("Cortina de agua", 240, 0.12f, grisClaro, {0.6f, 0.66f, 0.64f})}; }
    { Clima& c = nuevo("lluvia_nocturna", "Lluvia nocturna"); noche(c, 0); c.nubes_cobertura = 0.95f; c.sol_tamano = 0; mojado(c, 1, 0.6f); viento(c, 3, 0.4f); niebla(c, {0.08f, 0.10f, 0.15f}, 0.018f, 0.5f);
      Capa l = lluvia(11000, 18, 45, 0.5f, 3500); l.brillo = 0.12f; c.capas = {l}; }

    categoria = "Tormentas";
    auto tormenta = [&](Clima& c, float claro) {
        cubierto(c, claro, 0.95f); c.nubes_detalle = 0.6f; c.nubes_suavidad = 0.4f; c.rayos_activos = true;
        mojado(c, 1, 0.6f); viento(c, 10, 0.6f); niebla(c, {0.25f, 0.28f, 0.33f}, 0.018f, 0.45f);
    };
    { Clima& c = nuevo("tormenta", "Tormenta eléctrica"); tormenta(c, 0.16f);
      Capa l = lluvia(20000, 24, 60, 0.5f, 7000); l.nombre = "Aguacero"; l.brillo = 0.12f;
      c.capas = {l, bruma("Cortina de agua", 160, 0.10f, {0.60f, 0.66f, 0.74f}, {0.50f, 0.56f, 0.64f})}; }
    { Clima& c = nuevo("tormenta_seca", "Tormenta seca"); tormenta(c, 0.22f); mojado(c, 0, 0); c.nubes_color_luz = {0.50f, 0.42f, 0.40f}; c.nubes_color_sombra = {0.16f, 0.12f, 0.15f};
      c.cielo_horizonte = {0.55f, 0.38f, 0.30f}; niebla(c, {0.42f, 0.31f, 0.27f}, 0.010f, 0.35f); c.rayos_por_minuto = 14; c.rayos_color = {0.90f, 0.82f, 1};
      Capa p = bruma("Polvo", 160, 0.10f, polvoA, polvoB); c.capas = {p}; }
    { Clima& c = nuevo("tormenta_nocturna", "Tormenta nocturna"); tormenta(c, 0.0f); noche(c, 0); c.nubes_cobertura = 0.95f; c.sol_tamano = 0; c.sol_energia = 0.1f; c.nubes_color_luz = {0.20f, 0.22f, 0.30f}; c.nubes_color_sombra = {0.04f, 0.045f, 0.07f};
      c.rayos_por_minuto = 14; c.rayos_energia = 5; c.rayos_color = {0.72f, 0.72f, 1}; Capa l = lluvia(18000, 24, 60, 0.5f, 6000); l.brillo = 0.10f; c.capas = {l}; }
    { Clima& c = nuevo("supercelula", "Supercélula"); tormenta(c, 0.12f); c.nubes_escala = 0.75f; c.nubes_detalle = 0.52f; c.cielo_horizonte = {0.55f, 0.62f, 0.45f}; c.nubes_color_luz = {0.46f, 0.50f, 0.46f}; c.nubes_color_sombra = {0.08f, 0.11f, 0.11f};
      niebla(c, {0.38f, 0.44f, 0.36f}, 0.008f, 0.35f); c.ambiente_color = {0.66f, 0.80f, 0.66f}; viento(c, 14, 0.7f); c.rayos_por_minuto = 18; c.capas = {lluvia(4000, 20, 45, 0.35f, 1200), capaDe(Escombro)}; c.capas[1].densidad = 120; }
    { Clima& c = nuevo("turbonada", "Turbonada"); tormenta(c, 0.3f); c.rayos_por_minuto = 4; viento(c, 24, 0.8f, 1.2f); Capa h = capaDe(Hoja); h.densidad = 250; h.color_a = {0.40f, 0.45f, 0.18f}; h.color_b = {0.35f, 0.25f, 0.12f};
      c.capas = {lluvia(16000, 20, 50, 0.45f, 4500), h, bruma("Agua pulverizada", 200, 0.12f, grisClaro, {0.6f, 0.65f, 0.7f})}; }
    { Clima& c = nuevo("huracan", "Huracán"); tormenta(c, 0.24f); c.nubes_cobertura = 1; c.nubes_velocidad = 3; viento(c, 36, 0.5f, 1.6f); c.rayos_por_minuto = 3; mojado(c, 1, 1); niebla(c, {0.36f, 0.40f, 0.43f}, 0.045f, 0.85f);
      Capa e = capaDe(Escombro); e.densidad = 450; c.capas = {lluvia(34000, 18, 65, 0.42f, 10000), e, bruma("Agua pulverizada", 340, 0.16f, grisClaro, {0.55f, 0.6f, 0.64f})}; }
    { Clima& c = nuevo("tornado", "Tornado"); tormenta(c, 0.26f); c.tornado = 1; c.tornado_azimut = 168; mojado(c, 0.4f, 0.1f); c.cielo_horizonte = {0.62f, 0.62f, 0.50f}; niebla(c, {0.46f, 0.46f, 0.39f}, 0.007f, 0.3f); c.ambiente_color = {0.75f, 0.80f, 0.68f};
      viento(c, 18, 0.7f, 1.3f); c.rayos_por_minuto = 6; Capa e = capaDe(Escombro); e.densidad = 900; c.capas = {e, bruma("Polvo", 220, 0.13f, {0.62f, 0.52f, 0.40f}, {0.42f, 0.36f, 0.29f})}; }
    { Clima& c = nuevo("tromba", "Tromba marina"); cubierto(c, 0.5f, 0.85f); c.tornado = 0.45f; c.tornado_azimut = 172; c.cielo_horizonte = {0.62f, 0.72f, 0.74f}; mojado(c, 1, 1); viento(c, 9, 0.5f); niebla(c, {0.55f, 0.63f, 0.66f}, 0.010f, 0.35f);
      c.capas = {lluvia(5000, 14, 32, 0.35f, 1500), bruma("Agua pulverizada", 160, 0.12f, blanco, grisClaro)}; }

    categoria = "Nieve y hielo";
    auto nevado = [&](Clima& c, float claro, float suelo) {
        cubierto(c, claro); c.nubes_suavidad = 0.7f; c.nieve_suelo = suelo; viento(c, 1.2f, 0.3f); c.ambiente_energia = 0.55f + 0.4f * claro;
        c.niebla_densidad = 0.014f; c.niebla_cielo = 0.55f;
    };
    { Clima& c = nuevo("copos_dispersos", "Copos dispersos"); nevado(c, 0.85f, 0.45f); c.niebla_densidad = 0.008f; Capa k = capaDe(Copo); k.densidad = 700; c.capas = {k, nieve(1500, 1.2f, 0.035f)}; }
    { Clima& c = nuevo("nevada", "Nevada"); nevado(c, 0.8f, 0.9f); c.capas = {capaDe(Disco), capaDe(Copo)}; }
    { Clima& c = nuevo("gran_nevada", "Gran nevada"); nevado(c, 0.72f, 1); c.niebla_densidad = 0.034f; c.niebla_cielo = 0.85f; Capa k = capaDe(Copo); k.densidad = 5000; k.tamano = 0.13f; c.capas = {nieve(24000, 1.9f, 0.05f), k}; }
    { Clima& c = nuevo("ventisca", "Ventisca"); nevado(c, 0.68f, 1); viento(c, 17, 0.5f, 1.2f); c.niebla_densidad = 0.05f; c.niebla_cielo = 1; Capa n = nieve(26000, 3, 0.04f); n.estiramiento = 3; n.vaiven = 0.7f; c.capas = {n, bruma("Nieve levantada", 260, 0.2f, {0.95f, 0.97f, 1}, {0.80f, 0.85f, 0.92f})}; }
    { Clima& c = nuevo("ventisca_baja", "Ventisca baja"); c.nubes_cobertura = 0.15f; c.cirros = 0.4f; c.cielo_arriba = {0.28f, 0.46f, 0.72f}; c.sol_elevacion = 14; c.nieve_suelo = 1; viento(c, 13, 0.6f, 1); niebla(c, {0.86f, 0.90f, 0.96f}, 0.006f, 0.3f); c.niebla_altura = 0.9f; c.niebla_densidad_altura = 0.8f;
      Capa n = nieve(14000, 0.4f, 0.025f); n.altura = 7; n.estiramiento = 5; Capa h = bruma("Nieve arrastrada", 220, 0.14f, blanco, {0.85f, 0.90f, 0.97f}); h.altura = 5; h.tamano = 3.5f; c.capas = {n, h}; }
    { Clima& c = nuevo("aguanieve", "Aguanieve"); nevado(c, 0.6f, 0.35f); mojado(c, 0.9f, 0.5f); viento(c, 4, 0.4f); c.capas = {lluvia(6000, 13, 26, 0.38f, 1500), nieve(6000, 3.5f, 0.045f)}; }
    { Clima& c = nuevo("cinarra", "Cinarra"); nevado(c, 0.78f, 0.6f); Capa n = nieve(12000, 2.4f, 0.016f); n.vaiven = 0.1f; n.suavidad = 0.3f; c.capas = {n}; }
    { Clima& c = nuevo("nieve_granulada", "Nieve granulada"); nevado(c, 0.65f, 0.55f); viento(c, 3, 0.4f); Capa g = capaDe(Granizo); g.nombre = "Nieve granulada"; g.densidad = 5000; g.velocidad = 6; g.tamano = 0.035f; g.estiramiento = 1; g.suavidad = 0.5f; g.color_a = blanco; g.color_b = grisClaro; g.salpicaduras = 500; g.salpicadura_tamano = 0.08f; c.capas = {g}; }
    { Clima& c = nuevo("hielo_granulado", "Hielo granulado"); cubierto(c, 0.55f); c.nieve_suelo = 0.4f; mojado(c, 0.6f, 0.2f); viento(c, 3, 0.4f); Capa g = capaDe(Granizo); g.nombre = "Hielo granulado"; g.densidad = 7000; g.velocidad = 11; g.tamano = 0.022f; g.opacidad = 0.8f; g.salpicaduras = 1500; g.salpicadura_tamano = 0.12f; c.capas = {g}; }
    { Clima& c = nuevo("granizada", "Granizada"); cubierto(c, 0.36f, 0.93f); c.nieve_suelo = 0.3f; mojado(c, 0.9f, 0.4f); viento(c, 5, 0.5f); c.capas = {capaDe(Granizo), lluvia(5000, 17, 42, 0.3f, 1200)}; }
    { Clima& c = nuevo("granizo_gigante", "Granizo gigante"); tormenta(c, 0.2f); c.nieve_suelo = 0.35f; c.rayos_por_minuto = 5; Capa g = capaDe(Granizo); g.densidad = 1800; g.velocidad = 32; g.tamano = 0.12f; g.salpicaduras = 700; g.salpicadura_tamano = 0.4f; c.capas = {g, lluvia(9000, 22, 50, 0.35f, 2500)}; }
    { Clima& c = nuevo("polvo_diamante", "Polvo de diamante"); c.cielo_arriba = {0.30f, 0.50f, 0.80f}; c.cielo_horizonte = {0.88f, 0.90f, 0.95f}; c.nubes_cobertura = 0; c.cirros = 0.3f; c.sol_elevacion = 16; c.sol_azimut = 190; c.sol_halo = 1.2f; c.nieve_suelo = 1; niebla(c, {0.86f, 0.90f, 0.96f}, 0.008f, 0.4f); viento(c, 0.4f, 0.3f);
      Capa d = capaDe(Destello); d.nombre = "Cristales de hielo"; d.densidad = 6000; d.velocidad = 0.15f; d.tamano = 0.035f; d.brillo = 2.5f; d.parpadeo = 1; d.parpadeo_frecuencia = 4; d.color_a = blanco; d.color_b = {0.75f, 0.88f, 1}; d.vaiven = 0.4f; c.capas = {d}; }
    { Clima& c = nuevo("helada", "Helada"); c.cielo_arriba = {0.42f, 0.56f, 0.76f}; c.cielo_horizonte = {0.95f, 0.82f, 0.78f}; c.nubes_cobertura = 0.1f; c.cirros = 0.5f; c.sol_elevacion = 8; c.sol_color = {1, 0.80f, 0.64f}; c.nieve_suelo = 0.55f; c.nieve_color = {0.82f, 0.90f, 1}; c.ambiente_color = {0.68f, 0.80f, 1}; niebla(c, {0.86f, 0.84f, 0.90f}, 0.012f, 0.4f); c.niebla_altura = 0.7f; c.niebla_densidad_altura = 0.3f; viento(c, 0.3f, 0.2f); }
    { Clima& c = nuevo("nevada_nocturna", "Nevada nocturna"); noche(c, 0.2f); c.nubes_cobertura = 0.75f; c.sol_tamano = 0; c.sol_energia = 0.4f; c.ambiente_energia = 0.3f; c.nieve_suelo = 1; niebla(c, {0.13f, 0.16f, 0.24f}, 0.018f, 0.5f); viento(c, 1, 0.3f); Capa a = capaDe(Disco), b = capaDe(Copo); a.brillo = b.brillo = 0.12f; c.capas = {a, b}; }

    categoria = "Niebla";
    { Clima& c = nuevo("neblina", "Neblina"); cubierto(c, 0.9f, 0.5f); c.cielo_arriba = {0.52f, 0.62f, 0.72f}; c.sol_energia = 0.7f; niebla(c, {0.80f, 0.84f, 0.88f}, 0.016f, 0.6f); c.humedad = 0.3f; c.viento_fuerza = 0.8f; }
    { Clima& c = nuevo("niebla", "Niebla densa"); cubierto(c, 0.8f, 0.7f); niebla(c, {0.72f, 0.75f, 0.77f}, 0.055f, 1); c.niebla_altura = 1.5f; c.niebla_densidad_altura = 0.25f; c.viento_fuerza = 0.8f; c.humedad = 0.4f;
      Capa h = bruma("Bancos de niebla", 140, 0.12f, {0.92f, 0.94f, 0.95f}, {0.80f, 0.83f, 0.85f}); h.altura = 8; h.tamano = 8; c.capas = {h}; }
    { Clima& c = nuevo("niebla_baja", "Niebla baja"); ocaso(c, 9, 195); c.cielo_arriba = {0.40f, 0.52f, 0.70f}; c.cielo_horizonte = {0.95f, 0.82f, 0.70f}; c.sol_color = {1, 0.82f, 0.62f}; niebla(c, {0.90f, 0.86f, 0.82f}, 0.006f, 0.3f); c.niebla_altura = 1.6f; c.niebla_densidad_altura = 1.1f; c.viento_fuerza = 0.5f;
      Capa h = bruma("Jirones", 150, 0.13f, {1, 0.97f, 0.93f}, {0.85f, 0.84f, 0.84f}); h.altura = 4; h.tamano = 5; c.capas = {h}; }
    { Clima& c = nuevo("niebla_helada", "Niebla helada"); cubierto(c, 0.92f, 0.6f); niebla(c, {0.82f, 0.88f, 0.94f}, 0.045f, 1); c.nieve_suelo = 0.65f; c.nieve_color = {0.86f, 0.93f, 1}; c.viento_fuerza = 0.5f; Capa d = capaDe(Destello); d.nombre = "Cristales"; d.densidad = 1200; d.tamano = 0.03f; d.brillo = 1; d.color_a = blanco; d.color_b = {0.8f, 0.9f, 1}; c.capas = {d}; }
    { Clima& c = nuevo("noche_niebla", "Niebla nocturna"); noche(c, 0); c.nubes_cobertura = 0.6f; c.sol_tamano = 3; c.sol_halo = 0.7f; niebla(c, {0.12f, 0.15f, 0.20f}, 0.045f, 0.8f); c.humedad = 0.5f; c.viento_fuerza = 0.6f; c.capas = {bruma("Bancos de niebla", 150, 0.14f, {0.75f, 0.82f, 0.92f}, {0.5f, 0.58f, 0.7f})}; }

    categoria = "Polvo y humo";
    auto polvo = [&](Clima& c, float densidad, float cielo) {
        c.cielo_arriba = {0.58f, 0.42f, 0.24f}; c.cielo_horizonte = {0.80f, 0.60f, 0.36f}; c.cielo_suelo = {0.55f, 0.39f, 0.22f};
        c.nubes_cobertura = 0.6f; c.nubes_suavidad = 0.9f; c.nubes_escala = 0.8f; c.nubes_color_luz = {0.84f, 0.65f, 0.42f}; c.nubes_color_sombra = {0.60f, 0.42f, 0.24f};
        c.sol_color = {1, 0.74f, 0.44f}; c.sol_energia = 0.8f; c.sol_halo = 0.9f; c.ambiente_color = {0.90f, 0.70f, 0.48f}; niebla(c, {0.76f, 0.56f, 0.33f}, densidad, cielo);
    };
    { Clima& c = nuevo("calima", "Calima"); polvo(c, 0.016f, 0.85f); c.cielo_arriba = {0.66f, 0.58f, 0.46f}; c.cielo_horizonte = {0.86f, 0.74f, 0.56f}; niebla(c, {0.84f, 0.72f, 0.54f}, 0.016f, 0.8f); c.nubes_cobertura = 0; c.sol_tamano = 1.6f; viento(c, 1.5f, 0.3f); Capa p = capaDe(Disco); p.nombre = "Polvo fino"; p.densidad = 2500; p.velocidad = 0.1f; p.tamano = 0.012f; p.opacidad = 0.5f; p.color_a = polvoA; p.color_b = polvoB; c.capas = {p}; }
    { Clima& c = nuevo("polvareda", "Polvareda"); polvo(c, 0.012f, 0.4f); c.cielo_arriba = {0.38f, 0.48f, 0.60f}; viento(c, 9, 0.8f); c.capas = {bruma("Polvo levantado", 240, 0.17f, polvoA, polvoB)}; c.capas[0].altura = 7; }
    { Clima& c = nuevo("arena", "Tormenta de arena"); polvo(c, 0.035f, 0.8f); viento(c, 19, 0.5f); Capa a = capaDe(Disco); a.nombre = "Granos de arena"; a.densidad = 16000; a.altura = 12; a.velocidad = 0.6f; a.tamano = 0.018f; a.estiramiento = 7; a.color_a = {0.93f, 0.74f, 0.45f}; a.color_b = {0.68f, 0.46f, 0.24f};
      Capa h = bruma("Nubes de polvo", 300, 0.24f, polvoA, polvoB); h.influencia_viento = 0.7f; c.capas = {a, h}; }
    { Clima& c = nuevo("haboob", "Muro de polvo (haboob)"); polvo(c, 0.085f, 1); c.cielo_arriba = {0.42f, 0.24f, 0.11f}; c.cielo_horizonte = {0.56f, 0.32f, 0.14f}; niebla(c, {0.54f, 0.31f, 0.14f}, 0.085f, 1); c.sol_energia = 0.35f; c.ambiente_energia = 0.42f; viento(c, 26, 0.6f, 1.2f);
      Capa a = capaDe(Disco); a.nombre = "Arena"; a.densidad = 22000; a.velocidad = 0.5f; a.tamano = 0.02f; a.estiramiento = 9; a.color_a = {0.82f, 0.55f, 0.28f}; a.color_b = {0.52f, 0.30f, 0.13f}; Capa e = capaDe(Escombro); e.densidad = 200; c.capas = {a, bruma("Nubes de polvo", 420, 0.3f, {0.74f, 0.46f, 0.22f}, {0.46f, 0.26f, 0.12f}), e}; }
    { Clima& c = nuevo("remolino_polvo", "Remolino de polvo"); polvo(c, 0.006f, 0.25f); c.cielo_arriba = {0.26f, 0.44f, 0.68f}; c.cielo_horizonte = {0.86f, 0.76f, 0.58f}; c.nubes_cobertura = 0.1f; c.nubes_color_luz = {0.95f, 0.74f, 0.48f}; c.nubes_color_sombra = {0.70f, 0.50f, 0.30f}; c.tornado = 0.28f; c.tornado_azimut = 172; viento(c, 6, 0.8f); Capa e = capaDe(Escombro); e.densidad = 100; e.tamano = 0.07f; c.capas = {bruma("Polvo", 120, 0.12f, polvoA, polvoB), e}; }
    { Clima& c = nuevo("humo_incendio", "Humo de incendio"); polvo(c, 0.03f, 0.85f); c.cielo_arriba = {0.42f, 0.26f, 0.17f}; c.cielo_horizonte = {0.82f, 0.42f, 0.18f}; c.nubes_color_luz = {0.62f, 0.40f, 0.28f}; c.nubes_color_sombra = {0.25f, 0.17f, 0.14f}; c.nubes_cobertura = 0.8f; c.sol_color = {1, 0.36f, 0.14f}; c.sol_elevacion = 24; c.sol_azimut = 190; c.sol_tamano = 1.8f; niebla(c, {0.56f, 0.33f, 0.20f}, 0.03f, 0.7f); viento(c, 3, 0.5f);
      Capa b = tenida(capaDe(Destello), "Pavesas", {1, 0.55f, 0.12f}, {1, 0.25f, 0.05f}); b.densidad = 500; b.velocidad = -1; b.tamano = 0.05f; b.brillo = 4; b.influencia_viento = 0.8f; Capa a = nieve(2500, 0.7f, 0.03f); c.capas = {bruma("Humo", 240, 0.24f, {0.55f, 0.42f, 0.35f}, {0.28f, 0.23f, 0.21f}), tenida(a, "Ceniza", {0.5f, 0.47f, 0.45f}, {0.25f, 0.23f, 0.22f}), b}; }
    { Clima& c = nuevo("esmog", "Esmog"); cubierto(c, 0.62f, 0.5f); c.cielo_arriba = {0.55f, 0.54f, 0.46f}; c.cielo_horizonte = {0.72f, 0.67f, 0.52f}; niebla(c, {0.67f, 0.63f, 0.50f}, 0.030f, 0.9f); c.sol_color = {1, 0.80f, 0.55f}; c.sol_tamano = 1.4f; c.sol_halo = 0.4f; c.saturacion = 0.8f; c.viento_fuerza = 0.6f; c.capas = {bruma("Bruma sucia", 120, 0.10f, {0.72f, 0.68f, 0.55f}, {0.55f, 0.51f, 0.42f})}; }
    { Clima& c = nuevo("volcanico", "Lluvia de ceniza"); c.cielo_arriba = {0.10f, 0.07f, 0.07f}; c.cielo_horizonte = {0.50f, 0.18f, 0.07f}; c.cielo_suelo = {0.12f, 0.06f, 0.04f}; c.nubes_cobertura = 0.85f; c.nubes_detalle = 0.62f; c.nubes_color_luz = {0.42f, 0.20f, 0.12f}; c.nubes_color_sombra = {0.08f, 0.06f, 0.06f};
      c.sol_color = {1, 0.42f, 0.18f}; c.sol_energia = 0.5f; c.sol_elevacion = 12; c.sol_halo = 0.7f; c.ambiente_color = {0.70f, 0.42f, 0.34f}; c.ambiente_energia = 0.4f; niebla(c, {0.32f, 0.14f, 0.08f}, 0.022f, 0.5f); viento(c, 2.5f, 0.3f); c.nieve_suelo = 0.75f; c.nieve_color = {0.42f, 0.40f, 0.40f}; c.rayos_activos = true; c.rayos_por_minuto = 3; c.rayos_color = {1, 0.6f, 0.45f};
      Capa b = tenida(capaDe(Destello), "Brasas", {1, 0.55f, 0.12f}, {1, 0.22f, 0.04f}); b.densidad = 900; b.velocidad = -1.4f; b.tamano = 0.07f; b.influencia_viento = 0.8f; b.brillo = 4; b.parpadeo = 0.6f; b.parpadeo_frecuencia = 2.5f;
      c.capas = {tenida(nieve(7000, 0.9f, 0.04f), "Ceniza", {0.55f, 0.52f, 0.50f}, {0.25f, 0.23f, 0.23f}), b}; }

    categoria = "Viento y estaciones";
    { Clima& c = nuevo("brisa", "Brisa de primavera"); c.nubes_cobertura = 0.35f; c.sol_elevacion = 35; c.sol_color = {1, 0.93f, 0.80f}; viento(c, 2.5f, 0.6f); Capa d = capaDe(Disco); d.nombre = "Polen"; d.densidad = 900; d.velocidad = 0.05f; d.tamano = 0.022f; d.vaiven = 0.8f; d.suavidad = 0.8f; d.brillo = 0.2f; d.color_a = {1, 0.97f, 0.80f}; d.color_b = {1, 0.90f, 0.55f}; c.capas = {d}; }
    { Clima& c = nuevo("petalos", "Pétalos de cerezo"); c.cielo_arriba = {0.36f, 0.54f, 0.80f}; c.cielo_horizonte = {0.96f, 0.86f, 0.88f}; c.nubes_cobertura = 0.4f; c.nubes_color_luz = {1, 0.96f, 0.96f}; c.nubes_color_sombra = {0.76f, 0.70f, 0.80f}; c.sol_elevacion = 30; c.sol_color = {1, 0.90f, 0.82f}; niebla(c, {0.94f, 0.84f, 0.88f}, 0.006f, 0.35f); viento(c, 2.2f, 0.7f); c.capas = {capaDe(Petalo)}; }
    { Clima& c = nuevo("otono", "Otoño ventoso"); c.cielo_arriba = {0.32f, 0.46f, 0.64f}; c.cielo_horizonte = {0.93f, 0.76f, 0.56f}; c.nubes_cobertura = 0.48f; c.nubes_color_luz = {1, 0.92f, 0.80f}; c.nubes_color_sombra = {0.62f, 0.52f, 0.52f}; c.sol_color = {1, 0.78f, 0.50f}; c.sol_energia = 1.1f; c.sol_elevacion = 20; c.ambiente_color = {0.86f, 0.75f, 0.70f}; niebla(c, {0.88f, 0.72f, 0.54f}, 0.006f, 0.3f); viento(c, 5, 0.8f); c.capas = {capaDe(Hoja)}; }
    { Clima& c = nuevo("vendaval", "Vendaval"); cubierto(c, 0.58f, 0.75f); c.nubes_velocidad = 3; viento(c, 22, 0.8f, 1.1f); Capa h = capaDe(Hoja); h.densidad = 700; h.color_a = {0.50f, 0.48f, 0.20f}; h.color_b = {0.42f, 0.28f, 0.13f}; Capa e = capaDe(Escombro); e.densidad = 150; e.tamano = 0.06f; c.capas = {h, e, bruma("Polvo", 90, 0.09f, {0.7f, 0.66f, 0.58f}, {0.55f, 0.5f, 0.43f})}; }

    categoria = "Fantasía";
    { Clima& c = nuevo("tormenta_arcana", "Tormenta arcana"); tormenta(c, 0.05f); c.cielo_arriba = {0.10f, 0.04f, 0.20f}; c.cielo_horizonte = {0.42f, 0.16f, 0.58f}; c.nubes_color_luz = {0.50f, 0.26f, 0.72f}; c.nubes_color_sombra = {0.09f, 0.04f, 0.17f}; niebla(c, {0.26f, 0.11f, 0.38f}, 0.014f, 0.45f); c.ambiente_color = {0.62f, 0.42f, 0.90f}; c.ambiente_energia = 0.45f; c.rayos_color = {0.80f, 0.45f, 1}; c.rayos_por_minuto = 18;
      Capa d = tenida(capaDe(Destello), "Energía", {0.75f, 0.35f, 1}, {0.35f, 0.65f, 1}); d.densidad = 1200; d.velocidad = -1.2f; c.capas = {d}; }
    { Clima& c = nuevo("lluvia_acida", "Lluvia ácida"); cubierto(c, 0.35f, 0.95f); c.cielo_arriba = {0.16f, 0.24f, 0.09f}; c.cielo_horizonte = {0.48f, 0.60f, 0.20f}; c.nubes_color_luz = {0.46f, 0.55f, 0.24f}; c.nubes_color_sombra = {0.12f, 0.18f, 0.07f}; niebla(c, {0.36f, 0.46f, 0.16f}, 0.022f, 0.6f); c.ambiente_color = {0.66f, 0.88f, 0.42f}; mojado(c, 1, 0.7f);
      Capa l = tenida(lluvia(11000, 16, 40, 0.55f, 4000), "Lluvia ácida", {0.70f, 1, 0.25f}, {0.45f, 0.85f, 0.15f}); l.brillo = 0.4f; c.capas = {l, bruma("Vapores", 120, 0.13f, {0.60f, 0.78f, 0.28f}, {0.38f, 0.52f, 0.16f})}; }
    { Clima& c = nuevo("lluvia_sangre", "Lluvia de sangre"); cubierto(c, 0.15f, 0.95f); c.cielo_arriba = {0.18f, 0.03f, 0.04f}; c.cielo_horizonte = {0.52f, 0.10f, 0.08f}; c.nubes_color_luz = {0.48f, 0.13f, 0.12f}; c.nubes_color_sombra = {0.10f, 0.02f, 0.03f}; niebla(c, {0.32f, 0.06f, 0.06f}, 0.020f, 0.5f); c.ambiente_color = {0.90f, 0.45f, 0.42f}; mojado(c, 1, 0.7f);
      Capa l = tenida(lluvia(12000, 17, 42, 0.65f, 4500), "Sangre", {0.80f, 0.06f, 0.05f}, {0.50f, 0.02f, 0.03f}); l.brillo = 0.25f; c.capas = {l}; }
    { Clima& c = nuevo("esporas", "Bosque de esporas"); noche(c, 0.3f); c.cielo_horizonte = {0.08f, 0.24f, 0.25f}; c.sol_tamano = 0; c.ambiente_color = {0.32f, 0.80f, 0.78f}; c.ambiente_energia = 0.35f; niebla(c, {0.05f, 0.20f, 0.21f}, 0.026f, 0.6f); c.niebla_altura = 1.2f; c.niebla_densidad_altura = 0.4f; viento(c, 0.5f, 0.5f);
      Capa d = tenida(capaDe(Destello), "Esporas", {0.25f, 1, 0.80f}, {0.45f, 0.65f, 1}); d.densidad = 1400; d.velocidad = -0.2f; c.capas = {d, bruma("Vaho", 110, 0.10f, {0.25f, 0.7f, 0.65f}, {0.15f, 0.4f, 0.45f})}; }
    { Clima& c = nuevo("lluvia_estrellas", "Lluvia de estrellas"); noche(c, 1.6f); c.nubes_cobertura = 0; c.sol_tamano = 0; c.sol_energia = 0.15f; c.viento_direccion = 125; viento(c, 26, 0);
      Capa m = capaDe(Gota); m.nombre = "Estrellas fugaces"; m.densidad = 28; m.area = 150; m.altura = 75; m.velocidad = 20; m.influencia_viento = 1; m.tamano = 0.11f; m.estiramiento = 100; m.suavidad = 0.9f; m.opacidad = 1; m.brillo = 5; m.aditivo = true; m.salpicaduras = 0; m.parpadeo = 1; m.parpadeo_frecuencia = 0.9f; m.color_a = {1, 0.95f, 0.8f}; m.color_b = {0.7f, 0.85f, 1}; c.capas = {m}; }
    { Clima& c = nuevo("infierno", "Infierno"); c.cielo_arriba = {0.16f, 0.02f, 0.01f}; c.cielo_horizonte = {0.92f, 0.28f, 0.05f}; c.cielo_suelo = {0.20f, 0.04f, 0.02f}; c.nubes_cobertura = 0.8f; c.nubes_detalle = 0.62f; c.nubes_color_luz = {0.85f, 0.26f, 0.07f}; c.nubes_color_sombra = {0.12f, 0.02f, 0.02f}; c.sol_tamano = 0; c.sol_color = {1, 0.4f, 0.15f}; c.sol_energia = 0.7f; c.sol_elevacion = 15; c.ambiente_color = {1, 0.42f, 0.25f}; c.ambiente_energia = 0.45f; niebla(c, {0.52f, 0.12f, 0.03f}, 0.024f, 0.45f); viento(c, 3, 0.6f);
      Capa b = tenida(capaDe(Destello), "Brasas", {1, 0.60f, 0.15f}, {1, 0.22f, 0.04f}); b.densidad = 2600; b.velocidad = -2.4f; b.tamano = 0.08f; b.brillo = 4; b.influencia_viento = 0.7f; c.capas = {b, bruma("Humo", 170, 0.2f, {0.35f, 0.16f, 0.12f}, {0.14f, 0.07f, 0.06f})}; }
    for (auto& p : r) sonidoAutomatico(p.clima);
    return r;
}

}  // namespace

const std::vector<Preset>& presets() {
    static const std::vector<Preset> p = crear();
    return p;
}

const Preset* buscarPreset(const std::string& id) {
    for (auto& p : presets())
        if (id == p.id) return &p;
    return nullptr;
}
