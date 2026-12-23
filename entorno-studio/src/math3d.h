#pragma once
// Matematicas minimas: vectores y matrices 4x4 (columna-mayor, como OpenGL).
#include <algorithm>
#include <cmath>
#include <utility>

constexpr float kPi = 3.14159265358979f;

struct Vec2 { float x = 0, y = 0; };
struct Vec3 { float x = 0, y = 0, z = 0; };
inline Vec3 operator+(Vec3 a, Vec3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline Vec3 operator*(Vec3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec3 operator*(Vec3 a, Vec3 b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float length(Vec3 a) { return std::sqrt(dot(a, a)); }
inline Vec3 normalize(Vec3 a) { float l = length(a); return l > 1e-9f ? a * (1.f / l) : Vec3{0, 1, 0}; }
inline float clampf(float v, float a, float b) { return std::min(std::max(v, a), b); }
inline float lerpf(float a, float b, float t) { return a + (b - a) * t; }
inline float smoothstepf(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
inline float srgbToLinear(float c) { return c <= 0.04045f ? c / 12.92f : std::pow((c + 0.055f) / 1.055f, 2.4f); }
inline float linearToSrgb(float c) { return c <= 0.0031308f ? c * 12.92f : 1.055f * std::pow(c, 1.f / 2.4f) - 0.055f; }

struct Mat4 {
	float m[16] = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1};
	static Mat4 perspective(float fovy, float aspect, float zn, float zf) {
		Mat4 r; float f = 1.f / std::tan(fovy * 0.5f);
		for (float& v : r.m) v = 0;
		r.m[0] = f / aspect; r.m[5] = f; r.m[10] = (zf + zn) / (zn - zf); r.m[11] = -1; r.m[14] = 2 * zf * zn / (zn - zf);
		return r;
	}
	static Mat4 ortho(float w, float h, float zn, float zf) {
		Mat4 r; r.m[0] = 1 / w; r.m[5] = 1 / h; r.m[10] = -2 / (zf - zn); r.m[14] = -(zf + zn) / (zf - zn);
		return r;
	}
	static Mat4 lookAt(Vec3 eye, Vec3 at, Vec3 up) {
		Vec3 f = normalize(at - eye), s = normalize(cross(f, up)), u = cross(s, f);
		Mat4 r;
		r.m[0] = s.x; r.m[4] = s.y; r.m[8] = s.z; r.m[1] = u.x; r.m[5] = u.y; r.m[9] = u.z;
		r.m[2] = -f.x; r.m[6] = -f.y; r.m[10] = -f.z;
		r.m[12] = -dot(s, eye); r.m[13] = -dot(u, eye); r.m[14] = dot(f, eye);
		return r;
	}
};
inline Mat4 operator*(const Mat4& a, const Mat4& b) {
	Mat4 r;
	for (int c = 0; c < 4; c++) for (int i = 0; i < 4; i++) {
		r.m[c * 4 + i] = 0;
		for (int k = 0; k < 4; k++) r.m[c * 4 + i] += a.m[k * 4 + i] * b.m[c * 4 + k];
	}
	return r;
}
inline Mat4 inverse(const Mat4& a) {   // Gauss-Jordan con pivote
	double m[4][8]{};
	for (int r = 0; r < 4; r++) { for (int c = 0; c < 4; c++) m[r][c] = a.m[c * 4 + r]; m[r][4 + r] = 1; }
	for (int i = 0; i < 4; i++) {
		int p = i; for (int r = i + 1; r < 4; r++) if (std::fabs(m[r][i]) > std::fabs(m[p][i])) p = r;
		std::swap(m[i], m[p]);
		double d = m[i][i]; for (double& v : m[i]) v /= d;
		for (int r = 0; r < 4; r++) if (r != i) { double k = m[r][i]; for (int c = 0; c < 8; c++) m[r][c] -= k * m[i][c]; }
	}
	Mat4 o; for (int r = 0; r < 4; r++) for (int c = 0; c < 4; c++) o.m[c * 4 + r] = (float)m[r][4 + c];
	return o;
}
