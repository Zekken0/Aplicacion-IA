// Mapa de alturas visto desde arriba. La altura (0 a 1) se reparte en 3 dígitos de 5 bits, uno
// por canal: así sobrevive a texturas de 8 bits y a la conversión sRGB de cualquier renderizador.
const float ALTURAS_RANGO = 200.0; // metros que abarca en vertical

vec3 codificar_altura(float v) {
	float n = floor(clamp(v, 0.0, 1.0) * 32767.0 + 0.5);
	return vec3(floor(n / 1024.0), floor(mod(n, 1024.0) / 32.0), mod(n, 32.0)) / 31.0;
}

float decodificar_altura(vec3 c) {
	vec3 d = floor(c * 31.0 + 0.5);
	return (d.r * 1024.0 + d.g * 32.0 + d.b) / 32767.0;
}
