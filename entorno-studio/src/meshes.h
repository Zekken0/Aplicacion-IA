#pragma once
#include "math3d.h"
#include <cstdint>
#include <string>
#include <vector>
struct Mesh { std::vector<Vec3> pos, nrm; std::vector<uint32_t> index; };
enum class Shape { Sphere, Knot, Cube, Plant, Gem, Custom };
Mesh makeShape(Shape s);
bool loadObj(const std::string& path, Mesh& out, std::string& error);   // centrado y escalado a ~2 m
