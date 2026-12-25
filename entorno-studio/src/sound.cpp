#include "sound.h"
#include "embedded.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>
#define STB_VORBIS_HEADER_ONLY
#include "stb_vorbis.c"
#undef L
#undef C
#undef R
#include "audio_config.h"
#include "miniaudio.h"

Sound::Sound() { shots_.resize(8); }
Sound::~Sound() { if (device_) { ma_device_uninit((ma_device*)device_); delete (ma_device*)device_; } }
bool Sound::open() {
	ma_device_config c = ma_device_config_init(ma_device_type_playback);
	c.playback.format = ma_format_f32; c.playback.channels = 2; c.sampleRate = kRate; c.pUserData = this;
	c.dataCallback = [](ma_device* d, void* out, const void*, ma_uint32 n) { ((Sound*)d->pUserData)->mix((float*)out, (int)n); };
	auto* d = new ma_device; if (ma_device_init(nullptr, &c, d) != MA_SUCCESS) { delete d; return false; }
	if (ma_device_start(d) != MA_SUCCESS) { ma_device_uninit(d); delete d; return false; }
	device_ = d; return true;
}
// Se descomprime la primera vez que hace falta
const Sound::Clip* Sound::clip(const std::string& name) {
	auto it = clips_.find(name); if (it != clips_.end()) return &it->second;
	auto& f = embeddedFile("templates/godot/" + name + ".ogg"); int ch = 0, rate = 0; short* px = nullptr; const int n = stb_vorbis_decode_memory(f.data, (int)f.size, &ch, &rate, &px);
	Clip c; if (n > 0) { c.rate = (float)rate; c.pcm.resize(n); for (int i = 0; i < n; i++) { float s = 0; for (int k = 0; k < ch; k++) s += px[i * ch + k]; c.pcm[i] = s / (32768.f * ch); } }
	std::free(px); return &(clips_[name] = std::move(c));
}
void Sound::loop(const std::string& name, float volume, float pitch, float pan, float ease) {
	auto it = loops_.find(name); if (it == loops_.end()) { if (volume <= 0.004f) return; }
	const Clip* c = clip(name); if (c->pcm.size() < 2) return;
	std::lock_guard<std::mutex> g(lock_); Voice& v = loops_[name];
	if (!v.clip) { v.clip = c; v.loop = true; v.pos = random(0, 0.99f) * c->pcm.size(); }
	v.target += (volume - v.target) * ease; if (volume <= 0 && v.target < 0.002f) v.target = 0; v.pitch = pitch; v.pan += (pan - v.pan) * ease;
}
void Sound::shot(const std::string& name, float volume, float pitch, float pan, float wait) {
	if (volume <= 0.004f) return;
	const Clip* c = clip(name); if (c->pcm.size() < 2) return;
	std::lock_guard<std::mutex> g(lock_); Voice* v = &shots_[0];
	for (auto& s : shots_) { if (!s.clip) { v = &s; break; } if (s.pos > v->pos) v = &s; }
	*v = {c, 0, pitch, volume, volume, pan, false, (int)(wait * kRate)};
}
void Sound::mix(float* out, int frames) {
	std::fill(out, out + frames * 2, 0.f); std::lock_guard<std::mutex> g(lock_);
	auto play = [&](Voice& v) {
		if (!v.clip || (v.loop && v.gain == 0 && v.target == 0)) return;
		const auto& p = v.clip->pcm; const double n = (double)p.size(), step = v.clip->rate / kRate * v.pitch; const float dg = (v.target - v.gain) / frames, a = (v.pan + 1) * kPi / 4, l = std::cos(a) * 1.2f, r = std::sin(a) * 1.2f;
		int i = std::min(v.wait, frames); v.wait -= i;
		for (; i < frames; i++) {
			if (v.pos >= n - (v.loop ? 0 : 1)) { if (!v.loop) { v.clip = nullptr; return; } v.pos -= n; }
			size_t k = (size_t)v.pos; float t = (float)(v.pos - k), s = (p[k] + (p[k + 1 < p.size() ? k + 1 : 0] - p[k]) * t) * v.gain;
			out[i * 2] += s * l; out[i * 2 + 1] += s * r; v.pos += step; v.gain += dg;
		}
		v.gain = v.target;
	};
	for (auto& l : loops_) play(l.second);
	for (auto& s : shots_) play(s);
	for (int i = 0; i < frames; i++) for (int c = 0; c < 2; c++) {
		wet_ += (lowpass_ - wet_) * 0.0001f; state_[c] += (out[i * 2 + c] - state_[c]) * wet_;   // bajo el agua lo de fuera llega apagado
		float s = state_[c], m = std::fabs(s); out[i * 2 + c] = m < 0.7f ? s : std::copysign(0.7f + 0.3f * std::tanh((m - 0.7f) / 0.3f), s);
	}
}

void Sound::update(const SoundScene& s, float dt) {
	clock_ += dt; const float ease = 1 - std::exp(-dt / 0.25f); auto name = [](const char* n) { return std::string("sonidos/") + n; };
	auto pan = [&](Vec3 p) { Vec3 d = p - s.ear; float l = length(d); return l < 0.5f ? 0.f : clampf(dot(d, s.right) / l * 0.6f, -1, 1); };
	auto far = [&](Vec3 p) { return std::min(1.f, 7 / std::max(length(p - s.ear), 0.1f)); };

	// --- Agua (igual que templates/godot/sonido_agua.gd) ---
	float olas = 0, chap = 0, orilla = 0, corr = 0, burb = 0, magia = 0, bajo = 0, tone = 1, shorePan = 0; lowpass_ = 1;
	if (s.water) {
		auto w = [&](const char* k) { return s.water->f(k); }; const float vol = w("sonido_volumen"), H = w("wave_height"), strong = clampf(H / 1.2f, 0, 1), rad = kPi / 180; (void)rad; tone = w("sonido_tono");
		const bool under = s.ear.y < s.surface->height(*s.water, s.ear.x, s.ear.z, s.time); const float outside = under ? 0.25f : 1.f, near = 1 - smoothstepf(9, 45, std::fabs(s.ear.y)); if (under) lowpass_ = 0.09f;
		// la orilla mas cercana: donde el suelo pasa de sumergido a seco
		std::vector<Vec3> shores; const float radii[] = {0, 3, 8, 16, 28, 45};
		for (int k = 0; k < 12; k++) {
			float a = 2 * kPi * k / 12, ph = 0; Vec3 prev;
			for (int i = 0; i < 6; i++) { Vec3 p{s.ear.x + std::cos(a) * radii[i], 0, s.ear.z + std::sin(a) * radii[i]}; float h = seabed(p.x, p.z); if (i && (h > 0) != (ph > 0)) { shores.push_back(prev + (p - prev) * (ph / (ph - h))); break; } prev = p; ph = h; }
		}
		const Vec3* shore = nullptr; for (auto& p : shores) if (!shore || length(p - s.ear) < length(*shore - s.ear)) shore = &p;
		Vec3 at = shore ? *shore : Vec3{s.ear.x, 0, s.ear.z}; const float beach = shore ? 1 - smoothstepf(3, 40, length(at - s.ear)) : 0; shorePan = pan(at);
		const float y = s.surface->displace(*s.water, at.x, at.z, s.time).y; const bool top = crest_[1] > crest_[0] && crest_[1] >= y && crest_[1] > 0; if (y != crest_[1]) { crest_[0] = crest_[1]; crest_[1] = y; }
		const float wave = clampf(y / std::max(H * 0.6f, 0.01f), -1, 1);
		olas = w("sonido_olas") * near * (0.45f + 0.55f * strong) * (0.8f + 0.2f * wave) * outside * vol; chap = w("sonido_chapoteo") * near * outside * vol; orilla = w("sonido_orilla") * beach * (0.5f + 0.5f * strong) * outside * vol;
		corr = w("sonido_corriente") * near * vol; burb = w("sonido_burbujas") * near * vol; magia = w("sonido_magia") * near * vol; bajo = under ? w("sonido_bajo_agua") * vol : 0;
		if (top && shore && !under && H > 0.04f && clock_ - lastBreak_ > 2.6f) { lastBreak_ = clock_; shot(pick("rompe"), w("sonido_orilla") * clampf(0.25f + H * 0.6f, 0, 1) * vol * far(at), random(0.92f, 1.1f) * (1.15f - 0.3f * clampf(H / 2, 0, 1)), shorePan); }
		croak_ -= dt; const float frogs = w("sonido_ranas");
		if (frogs > 0 && croak_ <= 0 && !under) { croak_ = random(0.5f, 5) / (0.4f + frogs); Vec3 p = shores.empty() ? Vec3{s.ear.x + random(-14, 14), 0.2f, s.ear.z + random(-14, 14)} : shores[(size_t)random(0, shores.size() - 0.01f)]; shot(pick("rana"), frogs * random(0.35f, 0.9f) * vol * far(p), random(0.88f, 1.12f), pan(p)); }
		for (auto& h : s.surface->hits) {
			Vec3 p{h.x, 0, h.z}; const float g = w("sonido_golpes") * vol * far(p);
			if (h.power >= 0.05f) { float k = clampf(h.power / 0.5f, 0, 1); shot(pick("chapuzon"), g * (0.35f + 0.65f * k), (1.3f - 0.45f * k) * random(0.94f, 1.06f) * tone, pan(p)); }
			else if (!under && clock_ > lastTouch_) { lastTouch_ = clock_ + random(0.5f, 1.8f); shot(pick("gota"), g * (0.06f + h.power * 4), random(0.85f, 1.2f) * tone, pan(p)); }
		}
	}
	if (s.surface) s.surface->hits.clear();
	loop(name("olas"), olas, tone, 0, ease); loop(name("chapoteo"), chap, tone, 0, ease); loop(name("orilla"), orilla, tone, shorePan, ease); loop(name("corriente"), corr, tone, 0, ease);
	loop(name("burbujas"), burb, tone, 0, ease); loop(name("magia"), magia, tone, 0, ease); loop(name("bajo_agua"), bajo, tone, 0, ease);

	// --- Clima (igual que templates/godot/clima/sonido.gd) ---
	const bool on = s.weather && s.weather->on(); auto c = [&](const char* k) { return on ? s.weather->main.f(k) : 0.f; };
	const float all = on ? s.weather->strength() : 0, speed = c("viento_fuerza"), gust = on && speed > 0.01f ? length(s.weather->wind) / speed : 1, rain = c("sonido_lluvia"), heavy = smoothstepf(0.3f, 0.9f, rain), blow = clampf(0.35f + 0.5f * gust, 0, 1.25f);
	auto cl = [&](const char* n, float v, float pitch = 1) { loop(std::string("clima/sonidos/") + n, v * all, pitch, 0, ease); };
	cl("lluvia_suave", std::min(1.f, rain * 1.8f) * std::sqrt(1 - heavy)); cl("lluvia_fuerte", rain * std::sqrt(heavy)); cl("viento", c("sonido_viento") * blow, clampf(0.72f + speed * 0.008f + 0.14f * gust, 0.6f, 1.4f)); cl("granizo", c("sonido_granizo")); cl("arena", c("sonido_arena") * blow);
	cl("fuego", c("sonido_fuego")); cl("grillos", c("sonido_grillos")); cl("pajaros", c("sonido_pajaros")); cl("estruendo", c("sonido_estruendo"));
	if (on) {
		if (s.weather->boltTime < lastBolt_ && s.weather->boltTime < 1) {   // acaba de caer un rayo: el trueno llega despues
			const float away = random(0, 1); const bool close = away < 0.4f; const int n = std::uniform_int_distribution<int>(1, close ? 2 : 3)(rng_);
			shot(std::string("clima/sonidos/trueno_") + (close ? "cerca_" : "lejos_") + std::to_string(n), c("sonido_truenos") * all * (1.25f - 0.7f * away), random(0.92f, 1.06f), 0, 0.15f + 4 * away);
		}
		lastBolt_ = s.weather->boltTime;
	}
}
