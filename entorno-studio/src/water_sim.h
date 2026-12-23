#pragma once
// Terreno (mapa de alturas) + simulacion de agua con el metodo de "tuberias virtuales"
// (O'Brien 1995, Mei 2007): cada celda es una columna de agua conectada con sus 4 vecinas.
#include "math3d.h"
#include <cstdint>
#include <string>
#include <vector>

struct Spring { float x, z, rate, radius; };  // manantial: posicion (m), caudal (m3/s), radio (m)

struct TerrainOptions {
	int kind = 0;            // 0 montaña con lago y cascada, 1 cascadas escalonadas, 2 valle, 3 llano
	int seed = 7;
	float height = 38;       // altura total (m)
	float roughness = 0.5f;
};
extern const char* const kTerrainNames[4];

struct WaterVertex { Vec3 pos, normal; float vx, vz, foam, depth; };
struct WaterMesh {
	std::vector<WaterVertex> verts;     // uno por celda (N*N), en orden de filas
	std::vector<uint32_t> index;        // solo triangulos mojados
	std::vector<Vec3> mist;             // pies de cascada
	std::vector<float> mistPower;       // altura de la caida (m)
};

class WaterSim {
public:
	static constexpr int N = 256;
	float size = 100;                    // lado del terreno (m), centrado en el origen
	std::vector<float> ground, depth, velX, velZ, foam;
	std::vector<Spring> springs;
	float wetLimit = 0.02f;              // profundidad minima que se dibuja

	WaterSim();
	float cell() const { return size / (N - 1); }
	int idx(int x, int z) const { return z * N + x; }
	float worldX(int x) const { return x * cell() - size * 0.5f; }
	int gridX(float wx) const { return std::clamp((int)std::lround((wx + size * 0.5f) / cell()), 0, N - 1); }
	float sample(const std::vector<float>& f, float wx, float wz) const;

	void generate(const TerrainOptions& o);
	void setHeights(const std::vector<float>& src, int w, int h, float height);  // src en 0..1
	void clearWater();
	void step(int count = 1);
	float timeStep() const;
	double volume() const;

	// Terreno relleno hasta que el agua rebosa (priority-flood). parent = por donde sale el agua.
	void flood(std::vector<float>& filled, std::vector<int>& parent) const;
	std::vector<Vec2> findCourse(const Spring& s, std::vector<int>& raw) const;  // recorrido natural hasta el borde
	void carveRiver(const Spring& s, float width, float bed); // talla el cauce por ese recorrido
	void fillLakes();                                         // llena los lagos por los que pasa agua
	// Todo junto: tallar, llenar y simular hasta que se estabiliza
	void buildRiver(float width, float bed, bool carve = true, int steps = 4000);

	enum Brush { Raise, Lower, Smooth, Flatten, AddWater, RemoveWater };
	void brush(Brush b, float wx, float wz, float radius, float strength, float target);
	bool raycast(Vec3 origin, Vec3 dir, Vec3& hit) const;

	void buildMesh(WaterMesh& out) const;

private:
	std::vector<float> fl_[4], next_, avgD_, avgX_, avgZ_;
	int wetA_[N], wetB_[N], runA_[N], runB_[N], oldA_[N], oldB_[N];   // tramo activo de cada fila
	void resetFlow();
};
