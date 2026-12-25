#pragma once
// Sonido de la aplicacion: el mismo del agua y del clima que se exporta a Godot.
// La mezcla es independiente de la tarjeta de sonido, asi se puede escribir en un WAV para comprobarla.
#include "params.h"
#include "water_physics.h"
#include "weather.h"
#include <map>
#include <memory>
#include <mutex>
#include <random>
#include <string>
#include <vector>

struct SoundScene {
	const ParamSet* water = nullptr;        // nulo = no se oye el agua
	const Weather* weather = nullptr;       // nulo = no se oye el clima
	WaterSurface* surface = nullptr;
	Vec3 ear, right{1, 0, 0}; float time = 0;
};
class Sound {
public:
	static constexpr int kRate = 48000;
	Sound(); ~Sound();
	bool open();                                       // abre la tarjeta de sonido; false si no hay
	void update(const SoundScene& s, float dt);        // una vez por imagen
	void mix(float* out, int frames);                  // estereo
private:
	struct Clip { std::vector<float> pcm; float rate = kRate; };
	struct Voice { const Clip* clip = nullptr; double pos = 0; float pitch = 1, gain = 0, target = 0, pan = 0; bool loop = false; int wait = 0; };
	const Clip* clip(const std::string& name);
	void loop(const std::string& name, float volume, float pitch, float pan, float ease);
	void shot(const std::string& name, float volume, float pitch, float pan, float wait = 0);
	float random(float a, float b) { return std::uniform_real_distribution<float>(a, b)(rng_); }
	std::string pick(const char* name) { return std::string("sonidos/") + name + "_" + std::to_string(std::uniform_int_distribution<int>(1, 3)(rng_)); }
	std::map<std::string, Clip> clips_; std::map<std::string, Voice> loops_; std::vector<Voice> shots_;
	std::mutex lock_; std::mt19937 rng_{5}; void* device_ = nullptr;
	float lowpass_ = 1, wet_ = 1, state_[2] = {0, 0}, croak_ = 1, lastBreak_ = -10, lastTouch_ = -10, clock_ = 0, crest_[2] = {0, 0}, lastBolt_ = 1e9f;
};
