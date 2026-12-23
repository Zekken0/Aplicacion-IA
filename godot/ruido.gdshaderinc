// Ruido compartido por el cielo y las superficies.

float azar2(vec2 p) {
	uvec2 q = uvec2(ivec2(p));
	uint x = q.x * 1597334677u ^ q.y * 3812015801u;
	x = (x ^ (x >> 15u)) * 2246822519u;
	x = (x ^ (x >> 13u)) * 3266489917u;
	x = x ^ (x >> 16u);
	return float(x >> 8u) / 16777216.0;
}

// Ruido de valor que se repite cada 256 unidades.
float ruido(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	float a = azar2(mod(i, 256.0));
	float b = azar2(mod(i + vec2(1.0, 0.0), 256.0));
	float c = azar2(mod(i + vec2(0.0, 1.0), 256.0));
	float d = azar2(mod(i + vec2(1.0, 1.0), 256.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
