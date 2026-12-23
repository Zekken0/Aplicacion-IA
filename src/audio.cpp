#include "audio.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <future>
#include <mutex>
#include <random>
#include <thread>
#define MA_NO_ENCODING
#define MA_NO_DECODING
#define MA_NO_GENERATION
#define MA_NO_RESOURCE_MANAGER
#define MA_NO_NODE_GRAPH
#define MA_NO_ENGINE
#define MINIAUDIO_IMPLEMENTATION
#include <miniaudio.h>
#include "sonido.h"

struct Audio::Motor {
    struct Trueno { const Sonido* s; double pos; float vol; };  // pos negativa: aún no ha llegado

    ma_device dispositivo{};
    bool abierto = false;
    std::thread preparar;                                  // sintetiza sin retrasar la ventana
    std::atomic<const std::vector<Sonido>*> listos{nullptr};
    std::array<std::atomic<float>, kBucles> objetivo{};
    std::atomic<float> tono{1}, general{0};
    std::mutex cerrojo;
    std::vector<Trueno> nuevos;                            // protegido por cerrojo
    std::mt19937 azar{std::random_device{}()};

    // Solo los usa el hilo de audio.
    std::array<double, kBucles> pos{};
    std::array<float, kBucles> vol{};
    float volGeneral = 0;
    std::vector<Trueno> activos;

    static void leer(const Sonido& s, double p, float& izq, float& der) {
        const size_t n = s.cuadros(), i = size_t(p) % n, j = s.bucle ? (i + 1) % n : std::min(i + 1, n - 1), c = size_t(s.canales);
        const auto f = float(p - std::floor(p));
        auto en = [&](size_t canal) { return (float(s.muestras[i * c + canal]) * (1 - f) + float(s.muestras[j * c + canal]) * f) / 32768; };
        izq = en(0);
        der = en(c - 1);
    }

    void mezclar(float* salida, unsigned cuadros) {
        std::fill(salida, salida + size_t(cuadros) * 2, 0.0f);
        const auto* s = listos.load(std::memory_order_acquire);
        if (!s) return;
        if (std::unique_lock<std::mutex> l(cerrojo, std::try_to_lock); l) {
            for (auto& t : nuevos)
                if (activos.size() < activos.capacity()) activos.push_back(t);
            nuevos.clear();
        }
        const float suave = 1 - std::exp(-1 / (0.15f * float(kFrecuencia)));  // sin saltos de volumen
        const float g = general.load();
        std::array<float, kBucles> meta;
        for (size_t b = 0; b < kBucles; ++b) meta[b] = objetivo[b].load();
        const double velViento = tono.load();
        for (unsigned i = 0; i < cuadros; ++i) {
            volGeneral += (g - volGeneral) * suave;
            float x[2] = {0, 0}, a, b;
            for (size_t k = 0; k < kBucles; ++k) {
                vol[k] += (meta[k] - vol[k]) * suave;
                if (vol[k] < 1e-4f) continue;
                leer((*s)[k], pos[k], a, b);
                x[0] += a * vol[k];
                x[1] += b * vol[k];
                pos[k] = std::fmod(pos[k] + (k == Viento ? velViento : 1.0), double((*s)[k].cuadros()));
            }
            for (auto& t : activos) {
                if (t.pos >= 0) {
                    leer(*t.s, t.pos, a, b);
                    x[0] += a * t.vol;
                    x[1] += b * t.vol;
                }
                t.pos += 1;
            }
            activos.erase(std::remove_if(activos.begin(), activos.end(), [](const Trueno& t) { return t.pos >= double(t.s->cuadros()); }), activos.end());
            for (int c = 0; c < 2; ++c) salida[i * 2 + unsigned(c)] = std::tanh(x[c] * volGeneral);
        }
    }
};

Audio::Audio() : m_(new Motor) {
    m_->activos.reserve(12);
    ma_device_config cfg = ma_device_config_init(ma_device_type_playback);
    cfg.playback.format = ma_format_f32;
    cfg.playback.channels = 2;
    cfg.sampleRate = kFrecuencia;
    cfg.pUserData = m_.get();
    cfg.dataCallback = [](ma_device* d, void* salida, const void*, ma_uint32 n) { static_cast<Motor*>(d->pUserData)->mezclar(static_cast<float*>(salida), n); };
    if (ma_device_init(nullptr, &cfg, &m_->dispositivo) != MA_SUCCESS) return;
    m_->abierto = true;
    Motor* m = m_.get();
    m->preparar = std::thread([m] { m->listos.store(&sonidos(), std::memory_order_release); });
    ma_device_start(&m->dispositivo);
}

Audio::~Audio() {
    if (m_->preparar.joinable()) m_->preparar.join();
    if (m_->abierto) ma_device_uninit(&m_->dispositivo);
}

bool Audio::disponible() const {
    // Sin tarjeta de sonido, miniaudio recurre a un dispositivo que no suena.
    return m_->abierto && m_->dispositivo.pContext->backend != ma_backend_null;
}

void Audio::actualizar(const Clima& c, float fuerzaViento, bool silencio) {
    const auto v = mezcla(c, fuerzaViento);
    for (size_t i = 0; i < kBucles; ++i) m_->objetivo[i] = v[i];
    m_->tono = tonoViento(c, fuerzaViento);
    m_->general = silencio ? 0.0f : 1.0f;
}

// Como en sonido.gd: cuanto más lejos cae, más tarda en oírse, más flojo y más grave.
void Audio::trueno(float volumen) {
    const auto* s = m_->listos.load(std::memory_order_acquire);
    if (!s || volumen <= 0) return;
    std::uniform_real_distribution<float> u(0, 1);
    const float lejania = u(m_->azar);
    const bool cerca = lejania < 0.4f;
    const int cuantos = cerca ? kTruenosCerca : kTruenosLejos;
    const int cual = std::min(int(u(m_->azar) * float(cuantos)), cuantos - 1);
    const Sonido& t = (*s)[size_t(kBucles + (cerca ? 0 : kTruenosCerca) + cual)];
    std::lock_guard<std::mutex> l(m_->cerrojo);
    m_->nuevos.push_back({&t, -double(0.15f + 4.0f * lejania) * kFrecuencia, volumen * (1.25f - 0.7f * lejania)});
}
