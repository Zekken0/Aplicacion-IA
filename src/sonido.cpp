#include "sonido.h"

#include <algorithm>
#include <cmath>
#include <random>

namespace {

constexpr float kPi = 3.14159265359f, kFs = float(kFrecuencia);
using Onda = std::vector<float>;

struct Azar {
    std::mt19937 g;
    explicit Azar(unsigned s) : g(s) {}
    // Sin std::uniform_real_distribution: así los archivos salen iguales en todos los sistemas.
    float uno() { return float(g() >> 8) / 16777216.0f; }
    float entre(float a, float b) { return a + (b - a) * uno(); }
    float ruido() { return uno() * 2 - 1; }
};

// Filtro bicuadrático (recetas de R. Bristow-Johnson).
struct Filtro {
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    void poner(int tipo, float f, float q) {
        const float w = 2 * kPi * std::clamp(f, 10.0f, kFs * 0.45f) / kFs, c = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;
        if (tipo == 0) { b0 = b2 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; }            // paso bajo
        else if (tipo == 1) { b0 = b2 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; }      // paso alto
        else { b0 = al / a0; b1 = 0; b2 = -al / a0; }                                // paso banda
        a1 = -2 * c / a0;
        a2 = (1 - al) / a0;
    }
    float operator()(float x) {
        const float y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
};
Filtro bajo(float f, float q = 0.707f) { Filtro r; r.poner(0, f, q); return r; }
Filtro alto(float f, float q = 0.707f) { Filtro r; r.poner(1, f, q); return r; }
Filtro banda(float f, float q) { Filtro r; r.poner(2, f, q); return r; }

struct Rosa {  // ruido rosa (P. Kellet)
    float a = 0, b = 0, c = 0;
    float operator()(float w) {
        a = 0.99765f * a + w * 0.0990460f;
        b = 0.96300f * b + w * 0.2965164f;
        c = 0.57000f * c + w * 1.0526913f;
        return (a + b + c + w * 0.1848f) * 0.25f;
    }
};

// Valor que vaga despacio y sin repetirse entre 0 y 1.
struct Vaiven {
    Azar& r;
    float periodo, desde, hasta, t = 0;
    Vaiven(Azar& z, float segundos) : r(z), periodo(segundos * kFs), desde(z.uno()), hasta(z.uno()) {}
    float operator()() {
        if (++t >= periodo) { t = 0; desde = hasta; hasta = r.uno(); }
        const float x = t / periodo;
        return desde + (hasta - desde) * x * x * (3 - 2 * x);
    }
};

constexpr float kCruce = 0.6f;  // segundos que se funden el final y el principio

struct Estereo {
    Onda c[2];
    explicit Estereo(float segundos) { c[0].resize(size_t(segundos * kFs)); c[1] = c[0]; }
    size_t n() const { return c[0].size(); }
    void sumar(size_t i, float x, float lado) {  // lado: 0 izquierda, 1 derecha
        if (i >= n()) return;
        c[0][i] += x * std::sqrt(1 - lado);
        c[1][i] += x * std::sqrt(lado);
    }
};

// Impacto breve: una resonancia que se apaga, con un golpe de ruido al empezar.
void golpe(Estereo& e, Azar& r, size_t donde, float frec, float caida, float vol, float ruido, float lado) {
    const auto largo = size_t(caida * 6 * kFs);
    const float baja = r.entre(0.75f, 1.0f);
    float fase = 0;
    for (size_t i = 0; i < largo; ++i) {
        const float t = float(i) / kFs, env = std::exp(-t / caida) * std::min(1.0f, float(i) / 12);
        fase += 2 * kPi * frec * (baja + (1 - baja) * std::exp(-t * 300)) / kFs;
        e.sumar(donde + i, vol * env * (std::sin(fase) * (1 - ruido) + r.ruido() * ruido), lado);
    }
}

void gotas(Estereo& e, Azar& r, float porSegundo, float vol, float fMin, float fMax) {
    const int n = int(porSegundo * float(e.n()) / kFs);
    for (int i = 0; i < n; ++i) {
        const float u = r.uno(), v = vol * (0.08f + u * u * u * u);  // muchas lejanas, pocas cercanas
        golpe(e, r, size_t(r.uno() * float(e.n())), fMin * std::pow(fMax / fMin, r.uno()), r.entre(0.0012f, 0.005f), v, r.entre(0.25f, 0.8f), r.uno());
    }
}

void lluviaSuave(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa;
        Filtro a = alto(700), b = bajo(9000);
        Vaiven v(r, 1.3f);
        for (float& x : c) x += b(a(rosa(r.ruido()))) * (0.20f + 0.06f * v());
    }
    gotas(e, r, 420, 0.42f, 1300, 6500);
    gotas(e, r, 9, 0.30f, 500, 1300);
}

void lluviaFuerte(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa, grave;
        Filtro a = alto(350), b = bajo(11000), cuerpo = banda(620, 0.6f), g = bajo(190);
        Vaiven v(r, 0.9f), w(r, 2.1f);
        for (float& x : c) x += b(a(rosa(r.ruido()))) * (0.55f + 0.14f * v()) + cuerpo(rosa(r.ruido())) * 0.4f + g(grave(r.ruido())) * (0.4f + 0.3f * w());
    }
    gotas(e, r, 1500, 0.35f, 900, 7000);
    gotas(e, r, 40, 0.35f, 350, 1000);
}

void vientoSonido(Estereo& e, Azar& r) {
    // Soplo común a los dos canales, con un detalle distinto en cada uno.
    Vaiven centro(r, 2.3f), fuerza(r, 1.7f), silbido(r, 1.9f), tono(r, 2.9f);
    Rosa rosas[4];
    Filtro cuerpo[2], pito[2], grave[2] = {bajo(140), bajo(140)}, aire[2] = {alto(1500), alto(1500)}, aire2[2] = {bajo(5000), bajo(5000)};
    for (size_t i = 0; i < e.n(); ++i) {
        const float f = fuerza(), k = centro(), s = silbido(), t = tono();
        if (i % 32 == 0)
            for (int c = 0; c < 2; ++c) {
                // cambia el coeficiente, no la memoria del filtro
                cuerpo[c].poner(2, 230 + 420 * k * (0.5f + 0.5f * f) + 25.0f * float(c), 1.3f);
                pito[c].poner(2, 620 + 700 * t + 40.0f * float(c), 14);
            }
        const float comun = r.ruido();
        for (int c = 0; c < 2; ++c) {
            const float q = rosas[c](0.5f * comun + 0.8f * r.ruido());
            e.c[c][i] += cuerpo[c](q) * (1.0f + 1.6f * f) + pito[c](q) * s * s * f * 1.8f
                       + grave[c](rosas[c + 2](r.ruido())) * (0.4f + 0.7f * f) + aire2[c](aire[c](q)) * 0.10f * (0.3f + f);
        }
    }
}

void granizo(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa;
        Filtro a = alto(900), b = bajo(8000);
        for (float& x : c) x += b(a(rosa(r.ruido()))) * 0.10f;
    }
    const int n = int(130 * float(e.n()) / kFs);
    for (int i = 0; i < n; ++i) {
        const auto d = size_t(r.uno() * float(e.n()));
        const float u = r.uno(), v = 0.05f + 0.55f * u * u * u, lado = r.uno();
        golpe(e, r, d, r.entre(1800, 5200), r.entre(0.002f, 0.006f), v, 0.35f, lado);
        golpe(e, r, d, r.entre(260, 700), r.entre(0.006f, 0.016f), v * 0.7f, 0.15f, lado);
        if (u > 0.5f) golpe(e, r, d + size_t(r.entre(0.05f, 0.14f) * kFs), r.entre(2200, 5600), 0.003f, v * 0.3f, 0.35f, lado);  // rebote
    }
}

void arena(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Filtro a = alto(2600), b = bajo(9500), g = banda(480, 0.8f);
        Rosa rosa;
        Vaiven lento(r, 1.1f), rapido(r, 0.06f);
        for (float& x : c) {
            const float l = lento(), k = rapido();
            x += b(a(r.ruido())) * (0.06f + 0.20f * l) * (0.45f + 0.55f * k) + g(rosa(r.ruido())) * 0.5f * (0.4f + l);
        }
    }
}

void fuego(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa, otra;
        Filtro g = bajo(260), h = banda(900, 0.5f);
        Vaiven v(r, 0.16f), w(r, 0.7f);
        for (float& x : c) x += g(rosa(r.ruido())) * (0.5f + 0.6f * v()) + h(otra(r.ruido())) * 0.16f * (0.4f + w());
    }
    size_t i = 0;
    while (i < e.n()) {  // chasquidos, a menudo en ráfagas
        i += size_t(-std::log(1 - r.uno() * 0.999f) * 0.11f * kFs);
        const int racha = r.uno() < 0.25f ? 2 + int(r.uno() * 6) : 1;
        for (int k = 0; k < racha; ++k) {
            const float u = r.uno();
            golpe(e, r, i + size_t(float(k) * r.entre(0.008f, 0.03f) * kFs), r.entre(900, 4800), r.entre(0.0006f, 0.004f), 0.10f + 0.75f * u * u * u, 0.75f, r.entre(0.2f, 0.8f));
        }
    }
}

void grillos(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa;
        Filtro a = alto(300), b = bajo(2500);
        for (float& x : c) x += b(a(rosa(r.ruido()))) * 0.025f;
    }
    struct Grillo { float frec, periodo, lado, vol; int pulsos; };
    for (const Grillo& g : {Grillo{4250, 0.62f, 0.25f, 0.20f, 3}, Grillo{4680, 0.71f, 0.80f, 0.12f, 4}, Grillo{3920, 0.93f, 0.55f, 0.07f, 3}, Grillo{5150, 0.54f, 0.05f, 0.05f, 4}}) {
        for (float t = r.uno() * g.periodo; t * kFs < float(e.n()); t += g.periodo * r.entre(0.96f, 1.05f)) {
            if (r.uno() < 0.08f) continue;
            const float vol = g.vol * r.entre(0.75f, 1), f = g.frec * r.entre(0.995f, 1.005f);
            for (int p = 0; p < g.pulsos; ++p) {
                const auto d = size_t((t + float(p) * 0.036f) * kFs), largo = size_t(0.024f * kFs);
                for (size_t i = 0; i < largo; ++i) {
                    const float x = float(i) / float(largo), env = std::sin(kPi * x) * std::sin(kPi * x) * (0.6f + 0.4f * float(p + 1) / float(g.pulsos));
                    const float w = 2 * kPi * f * float(i) / kFs * (1 - 0.01f * x);
                    e.sumar(d + i, vol * env * (std::sin(w) + 0.12f * std::sin(2 * w)), g.lado);
                }
            }
        }
    }
}

void pajaros(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa rosa;
        Filtro a = alto(250), b = bajo(3000);
        Vaiven v(r, 2);
        for (float& x : c) x += b(a(rosa(r.ruido()))) * (0.015f + 0.02f * v());
    }
    for (float t = 0.5f; t * kFs < float(e.n()); t += r.entre(0.7f, 2.4f)) {
        const float lado = r.uno(), vol = 0.05f + 0.22f * r.uno() * r.uno(), base = r.entre(2300, 4700), salto = r.entre(-0.28f, 0.28f), trino = r.uno() < 0.4f ? r.entre(18, 34) : 0;
        const int notas = 2 + int(r.uno() * 5);
        const float dura = r.entre(0.05f, 0.13f), hueco = r.entre(0.03f, 0.10f);
        float ini = t;
        for (int k = 0; k < notas; ++k) {
            const float f0 = base * r.entre(0.92f, 1.08f), f1 = f0 * (1 + salto * r.entre(0.6f, 1.3f));
            const auto d = size_t(ini * kFs), largo = size_t(dura * kFs);
            float fase = 0;
            for (size_t i = 0; i < largo; ++i) {
                const float x = float(i) / float(largo), env = std::pow(std::sin(kPi * x), 1.5f);
                const float f = (f0 + (f1 - f0) * x) * (1 + 0.05f * std::sin(2 * kPi * trino * float(i) / kFs));
                fase += 2 * kPi * f / kFs;
                const float s = vol * env * (std::sin(fase) + 0.08f * std::sin(2 * fase));
                e.sumar(d + i, s, lado);
                e.sumar(d + i + size_t(0.083f * kFs), s * 0.18f, 1 - lado);  // eco del bosque
                e.sumar(d + i + size_t(0.171f * kFs), s * 0.09f, lado);
            }
            ini += dura + hueco;
        }
    }
}

void estruendo(Estereo& e, Azar& r) {
    for (auto& c : e.c) {
        Rosa a, b;
        Filtro g1 = bajo(110, 1), g2 = bajo(300), m = banda(420, 0.7f);
        Vaiven v(r, 0.17f), w(r, 1.1f);
        for (float& x : c) {
            const float q = v(), k = w(), z = a(r.ruido());
            x += g1(z) * (1.2f + 1.4f * q) + g2(b(r.ruido())) * (0.6f + 0.6f * k) + m(z) * 0.5f * (0.4f + q);
        }
    }
}

void trueno(Estereo& e, Azar& r, bool cerca) {
    const float dur = float(e.n()) / kFs;
    // El retumbar: golpes que llegan desde distintas partes del rayo, cada vez más graves.
    struct Eco { float t, vol, caida; };
    std::vector<Eco> ecos;
    if (cerca) ecos.push_back({0.02f, 1.5f, 0.45f});
    for (float t = cerca ? 0.15f : 0.05f; t < dur * 0.62f; t += r.entre(0.12f, 0.6f)) ecos.push_back({t, r.entre(0.25f, 1) * std::exp(-t / dur * 1.6f), r.entre(0.25f, 0.9f)});
    for (auto& c : e.c) {
        Rosa a, b;
        Filtro f = bajo(300), g = bajo(90, 0.9f);
        for (size_t i = 0; i < c.size(); ++i) {
            const float t = float(i) / kFs;
            float env = 0;
            for (auto& k : ecos)
                if (t > k.t) env += k.vol * std::min(1.0f, (t - k.t) / (cerca ? 0.012f : 0.09f)) * std::exp(-(t - k.t) / k.caida);
            if (i % 64 == 0) f.poner(0, (cerca ? 2600 : 420) * std::exp(-t * (cerca ? 1.5f : 0.5f)) + 90, 0.707f);
            const float cola = std::min(1.0f, (dur - t) / (dur * 0.35f));
            c[i] += (f(a(r.ruido())) + 1.4f * g(b(r.ruido()))) * env * cola * cola;
        }
    }
    if (cerca) {  // el chasquido inicial, a desgarrones
        float t = 0.004f;
        for (int k = 0; k < 26; ++k) {
            golpe(e, r, size_t(t * kFs), r.entre(700, 3800), r.entre(0.002f, 0.016f), 0.9f * std::exp(-t * 7), 0.85f, r.entre(0.3f, 0.7f));
            t += r.entre(0.002f, 0.028f);
        }
    }
}

Sonido terminar(const char* nombre, Estereo& e, bool bucle, int canales, float eficaz) {
    if (canales == 1)
        for (size_t i = 0; i < e.n(); ++i) e.c[0][i] = (e.c[0][i] + e.c[1][i]) * 0.7071f;
    size_t n = e.n();
    if (bucle) {
        const auto x = size_t(kCruce * kFs);
        n -= x;
        for (int c = 0; c < canales; ++c)
            for (size_t i = 0; i < x; ++i) {
                const float k = float(i) / float(x);  // fundido de igual potencia
                e.c[c][i] = e.c[c][i] * std::sqrt(k) + e.c[c][n + i] * std::sqrt(1 - k);
            }
    }
    double suma = 0;
    for (int c = 0; c < canales; ++c) {
        // Quita la componente continua, que solo resta margen.
        double media = 0;
        for (size_t i = 0; i < n; ++i) media += e.c[c][i];
        for (size_t i = 0; i < n; ++i) { e.c[c][i] -= float(media / double(n)); suma += double(e.c[c][i]) * e.c[c][i]; }
    }
    const float g = eficaz / float(std::sqrt(suma / double(n * size_t(canales))));
    Sonido s;
    s.nombre = nombre;
    s.canales = canales;
    s.bucle = bucle;
    s.muestras.reserve(n * size_t(canales));
    for (size_t i = 0; i < n; ++i)
        for (int c = 0; c < canales; ++c) {
            const float x = e.c[c][i] * g;
            // Lineal hasta 0.7 y luego se comprime con suavidad: nunca satura.
            const float a = std::fabs(x), y = a < 0.7f ? a : 0.7f + 0.28f * std::tanh((a - 0.7f) / 0.28f);
            s.muestras.push_back(std::int16_t(std::lround(std::copysign(y, x) * 32767)));
        }
    return s;
}

}  // namespace

const std::vector<Sonido>& sonidos() {
    static const std::vector<Sonido> todos = [] {
        struct Receta { const char* nombre; void (*f)(Estereo&, Azar&); float segundos; int canales; float eficaz; };
        const Receta recetas[] = {
            {"lluvia_suave", lluviaSuave, 9, 2, 0.085f}, {"lluvia_fuerte", lluviaFuerte, 9, 2, 0.16f}, {"viento", vientoSonido, 14, 2, 0.14f},
            {"granizo", granizo, 8, 2, 0.11f}, {"arena", arena, 8, 2, 0.10f}, {"fuego", fuego, 10, 2, 0.10f},
            {"grillos", grillos, 10, 2, 0.05f}, {"pajaros", pajaros, 16, 2, 0.04f}, {"estruendo", estruendo, 9, 1, 0.20f}};
        std::vector<Sonido> r;
        unsigned semilla = 100;
        for (auto& x : recetas) {
            Estereo e(x.segundos + kCruce);
            Azar azar(++semilla);
            x.f(e, azar);
            r.push_back(terminar(x.nombre, e, true, x.canales, x.eficaz));
        }
        for (int i = 0; i < kTruenosCerca + kTruenosLejos; ++i) {
            const bool cerca = i < kTruenosCerca;
            Estereo e(cerca ? 6.5f : 7.5f);
            Azar azar(++semilla);
            trueno(e, azar, cerca);
            const std::string n = cerca ? "trueno_cerca_" + std::to_string(i + 1) : "trueno_lejos_" + std::to_string(i - kTruenosCerca + 1);
            r.push_back(terminar(n.c_str(), e, false, 2, cerca ? 0.17f : 0.13f));
        }
        return r;
    }();
    return todos;
}

std::string aWav(const Sonido& s) {
    std::string r;
    auto n = [&](std::uint32_t x, int bytes) { for (int i = 0; i < bytes; ++i) r += char((x >> (8 * i)) & 255); };
    const auto datos = std::uint32_t(s.muestras.size() * 2), canales = std::uint32_t(s.canales);
    r += "RIFF"; n(36 + datos + (s.bucle ? 68 : 0), 4); r += "WAVEfmt ";
    n(16, 4); n(1, 2); n(canales, 2); n(kFrecuencia, 4); n(kFrecuencia * canales * 2, 4); n(canales * 2, 2); n(16, 2);
    if (s.bucle) {  // puntos de bucle: Godot los reconoce al importar
        r += "smpl"; n(60, 4);
        for (std::uint32_t x : {0u, 0u, 1000000000u / kFrecuencia, 60u, 0u, 0u, 0u, 1u, 0u, 0u, 0u, 0u, std::uint32_t(s.cuadros() - 1), 0u, 0u}) n(x, 4);
    }
    r += "data"; n(datos, 4);
    for (auto m : s.muestras) n(std::uint16_t(m), 2);
    return r;
}

std::array<float, kBucles> mezcla(const Clima& c, float fuerza) {
    std::array<float, kBucles> v{};
    const float k = c.sonido_volumen * c.intensidad;
    float f = std::clamp((c.sonido_lluvia - 0.3f) / 0.6f, 0.0f, 1.0f);
    f = f * f * (3 - 2 * f);  // de suave a fuerte
    v[LluviaSuave] = std::min(1.0f, c.sonido_lluvia * 1.8f) * std::sqrt(1 - f);
    v[LluviaFuerte] = c.sonido_lluvia * std::sqrt(f);
    const float racha = c.viento_fuerza > 0.01f ? fuerza / c.viento_fuerza : 1;
    v[Viento] = c.sonido_viento * std::clamp(0.35f + 0.5f * racha, 0.0f, 1.25f);
    v[GranizoSuelo] = c.sonido_granizo;
    v[Arena] = c.sonido_arena * std::clamp(0.35f + 0.5f * racha, 0.0f, 1.25f);
    v[Fuego] = c.sonido_fuego;
    v[Grillos] = c.sonido_grillos;
    v[Pajaros] = c.sonido_pajaros;
    v[Estruendo] = c.sonido_estruendo;
    for (float& x : v) x *= k;
    return v;
}

float tonoViento(const Clima& c, float fuerza) {
    const float racha = c.viento_fuerza > 0.01f ? fuerza / c.viento_fuerza : 1;
    return std::clamp(0.72f + c.viento_fuerza * 0.008f + 0.14f * racha, 0.6f, 1.4f);
}

void sonidoAutomatico(Clima& c) {
    c.sonido_lluvia = c.sonido_granizo = c.sonido_arena = c.sonido_fuego = c.sonido_grillos = c.sonido_pajaros = c.sonido_estruendo = 0;
    bool precipita = c.nieve_suelo > 0;
    for (auto& k : c.capas) {
        if (!k.activa || k.densidad <= 0) continue;
        const auto d = float(k.densidad);
        if (k.forma == Gota && k.velocidad > 4 && !k.aditivo) c.sonido_lluvia = std::max(c.sonido_lluvia, std::min(1.0f, std::pow(d / 22000, 0.6f)));
        if (k.forma == Granizo) c.sonido_granizo = std::max(c.sonido_granizo, std::min(1.0f, 0.35f + d / 8000 + k.tamano * 3));
        if (k.forma == Disco && k.estiramiento >= 3) c.sonido_arena = std::max(c.sonido_arena, std::min(0.8f, d / 24000));
        if (k.forma == Destello && k.brillo >= 3.5f && k.velocidad < 0) c.sonido_fuego = std::max(c.sonido_fuego, std::min(0.9f, 0.4f + d / 4000));
        precipita |= k.forma == Gota || k.forma == Copo || k.forma == Granizo || k.forma == Escombro;
    }
    c.sonido_viento = c.viento_fuerza < 1 ? 0.05f : std::min(1.0f, 0.10f + std::pow(c.viento_fuerza / 28, 0.8f));
    c.sonido_truenos = c.rayos_activos ? 0.9f : 0;
    if (c.tornado > 0.35f) c.sonido_estruendo = std::min(1.0f, c.tornado * 0.9f);
    else if (c.viento_fuerza > 25) c.sonido_estruendo = 0.4f;
    const bool calma = !precipita && !c.rayos_activos && c.viento_fuerza < 6 && c.sonido_fuego == 0;
    const bool deNoche = c.luna || c.estrellas > 0.2f;
    if (calma && deNoche) c.sonido_grillos = 0.6f;
    if (calma && !deNoche && c.sol_energia > 0.6f && c.nubes_cobertura < 0.65f && c.niebla_densidad < 0.013f) c.sonido_pajaros = 0.5f;
}
