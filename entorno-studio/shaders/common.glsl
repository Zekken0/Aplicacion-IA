// Ruido y utilidades. Este fichero se escribe en un "dialecto comun" que vale a la vez
// para GLSL, Godot y HLSL (Unity): constructores con todos los argumentos, sin matrices.
float hash21(vec2 p) {
	vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031);
	q += dot(q, q.yzx + vec3(33.33, 33.33, 33.33));
	return fract((q.x + q.y) * q.z);
}
float hash31(vec3 p) {
	vec3 q = fract(p * 0.1031);
	q += dot(q, q.zyx + vec3(31.32, 31.32, 31.32));
	return fract((q.x + q.y) * q.z);
}
float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (vec2(3.0, 3.0) - 2.0 * f);
	float a = mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x);
	float b = mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x);
	return mix(a, b, f.y);
}
float noise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (vec3(3.0, 3.0, 3.0) - 2.0 * f);
	float a = mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x);
	float b = mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x);
	float c = mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x);
	float d = mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x);
	return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float fbm2(vec2 p) {
	float s = noise2(p) * 0.5;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.25;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.125;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.0625;
	return s / 0.9375;
}
float fbm3(vec3 p) {
	float s = noise3(p) * 0.5;
	p = p.yzx * 2.03 + vec3(1.7, 9.2, 4.1);
	s += noise3(p) * 0.25;
	p = p.yzx * 2.01 + vec3(8.3, 2.8, 5.5);
	s += noise3(p) * 0.125;
	return s / 0.875;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float sat1(float x) { return clamp(x, 0.0, 1.0); }
vec3 gray3(float x) { return vec3(x, x, x); }
// Tramado regular: al promediar pixeles vecinos desaparece
float dither_at(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
