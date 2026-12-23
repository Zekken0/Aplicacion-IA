#pragma once
#include "gl.h"
#include "meshes.h"
#include "water_physics.h"

struct Camera {
	Vec3 target{0, 0, 0}; float yaw = 0.6f, pitch = 0.35f, dist = 5, fov = 55;
	Vec3 forward() const { return {-std::cos(pitch) * std::sin(yaw), -std::sin(pitch), -std::cos(pitch) * std::cos(yaw)}; }
	Vec3 eye() const { return target - forward() * dist; }
};
struct View {
	Camera cam; int w = 0, h = 0; float time = 0;
	bool scene = false, object = false;         // escenario con agua / objeto de prueba
	const WaterSurface* surface = nullptr; const std::vector<Floater>* floaters = nullptr;
	bool half = true;   // nubes a media resolucion
};
struct SunInfo { Vec3 dir, light; };   // direccion hacia el sol (o la luna de noche) y luz en lineal
SunInfo computeSun(const ParamSet& sky);

class Renderer {
public:
	void init(const ParamSet& sky, const ParamSet& surf, const ParamSet& water);
	void setObject(const Mesh& m);
	void render(const View& v, const ParamSet& sky, const ParamSet& surf, const ParamSet& water);
	std::vector<float> panorama(const ParamSet& sky, int w, int h, float time, bool sunDisc);   // RGB, fila superior primero
	Vec3 ambient(const ParamSet& sky);          // luz ambiente que llega desde arriba
	GLuint output() const { return ldr_.tex; }
	std::vector<unsigned char> readOutput();   // RGB, fila superior primero

private:
	Program sky_, clouds_, equi_, object_, outline_, floor_, scene_, water_, under_, droplet_, shade_, depth_, tone_;
	Target hdr_, copy_, half_, ldr_, env_, pano_;
	GLuint shadowFbo_ = 0, shadowTex_ = 0, empty_ = 0, noiseTex_ = 0;
	struct Gpu { GLuint vao = 0, vbo = 0, ibo = 0; GLsizei count = 0; } obj_, floorMesh_, bed_, water_g_, waterLow_, floats_[4], droplets_;
	int frame_ = 0;
	void upload(Gpu& g, const void* v, size_t bytes, int stride, const std::vector<uint32_t>& idx, bool color);
	void buildScene();
};
