#pragma once
#include "gl.h"
#include "meshes.h"
#include "water_physics.h"
#include "weather.h"

struct Camera {
	Vec3 target{0, 0, 0}; float yaw = 0.6f, pitch = 0.35f, dist = 5, fov = 55;
	Vec3 forward() const { return {-std::cos(pitch) * std::sin(yaw), -std::sin(pitch), -std::cos(pitch) * std::cos(yaw)}; }
	Vec3 eye() const { return target - forward() * dist; }
};
struct View {
	Camera cam; int w = 0, h = 0; float time = 0;
	bool plain = false;                         // sin suelo bajo el objeto
	bool scene = false, object = false;         // escenario con agua / objeto de prueba
	const WaterSurface* surface = nullptr; const std::vector<Floater>* floaters = nullptr;
	const Weather* weather = nullptr;           // el cielo que se pasa a render() ya debe venir de Weather::sky
};
struct SunInfo { Vec3 dir, light; };   // direccion hacia el sol (o la luna de noche) y luz en lineal
SunInfo computeSun(const ParamSet& sky);

class Renderer {
public:
	void init(const ParamSet& sky, const ParamSet& surf, const ParamSet& water);
	void setObject(const Mesh& m);
	void render(const View& v, const ParamSet& sky, const ParamSet& surf, const ParamSet& water);
	std::vector<float> panorama(const ParamSet& sky, int w, int h, float time, bool sunDisc, const Weather* weather = nullptr);   // RGB, fila superior primero
	Vec3 ambient(const ParamSet& sky, const Weather* weather = nullptr);          // luz ambiente que llega desde arriba
	void refresh() { frame_ = 0; }              // rehace ya los reflejos del cielo
	GLuint output() const { return ldr_.tex; }
	std::vector<unsigned char> readOutput();   // RGB, fila superior primero

private:
	Program sky_, clouds_, equi_, object_, outline_, floor_, scene_, water_, under_, droplet_, shade_, depth_, tone_, particle_, wet_;
	Target hdr_, copy_, half_, ldr_, env_, pano_, tops_;
	GLuint shadowFbo_ = 0, shadowTex_ = 0, empty_ = 0, noiseTex_ = 0;
	struct Gpu { GLuint vao = 0, vbo = 0, ibo = 0; GLsizei count = 0; } obj_, floorMesh_, bed_, water_g_, waterLow_, floats_[4], droplets_, quad_;
	int frame_ = 0; Vec3 skyTop_, skyLow_;      // luz del cielo arriba y en el horizonte, leida de env_
	void setWeather(Program& p, const Weather* w, const ParamSet& sky);
	void upload(Gpu& g, const void* v, size_t bytes, int stride, const std::vector<uint32_t>& idx, bool color);
	void buildScene();
};
