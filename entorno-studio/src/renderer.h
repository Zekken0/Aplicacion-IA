#pragma once
#include "gl.h"
#include "meshes.h"
#include "water_sim.h"

struct Camera {
	Vec3 target{0, 0, 0}; float yaw = 0.6f, pitch = 0.35f, dist = 5, fov = 55;
	Vec3 forward() const { return {-std::cos(pitch) * std::sin(yaw), -std::sin(pitch), -std::cos(pitch) * std::cos(yaw)}; }
	Vec3 eye() const { return target - forward() * dist; }
};
struct View {
	Camera cam; int w = 0, h = 0; float time = 0;
	bool terrain = false, water = false, object = false, showFlow = false;
	Vec3 brush; float brushRadius = 0;
	bool half = true;   // nubes a media resolucion
};
struct SunInfo { Vec3 dir, light; };   // direccion hacia el sol (o la luna de noche) y luz en lineal
SunInfo computeSun(const ParamSet& sky);

class Renderer {
public:
	void init(const ParamSet& sky, const ParamSet& surf, const ParamSet& water);
	void setObject(const Mesh& m);
	void setTerrain(const WaterSim& s);
	void setWater(const WaterMesh& m);
	void render(const View& v, const ParamSet& sky, const ParamSet& surf, const ParamSet& water, float snowLine);
	std::vector<float> panorama(const ParamSet& sky, int w, int h, float time, bool sunDisc);   // RGB, fila superior primero
	GLuint output() const { return ldr_.tex; }
	std::vector<unsigned char> readOutput();   // RGB, fila superior primero

private:
	Program sky_, clouds_, equi_, object_, outline_, floor_, terrain_, water_, depth_, mist_, tone_;
	Target hdr_, half_, ldr_, env_, pano_;
	GLuint shadowFbo_ = 0, shadowTex_ = 0, empty_ = 0;
	struct Gpu { GLuint vao = 0, vbo = 0, ibo = 0; GLsizei count = 0; } obj_, floorMesh_, ter_, wat_;
	std::vector<Vec3> mistPos_; std::vector<float> mistPower_;
	float terSize_ = 100, terHeight_ = 40;
	int frame_ = 0;
	void upload(Gpu& g, const void* v, size_t bytes, int stride, const std::vector<uint32_t>& idx, bool flow);
};
