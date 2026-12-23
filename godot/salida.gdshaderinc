// El renderizador Compatibilidad de Godot espera los colores en sRGB; los demás, en lineal.
uniform bool salida_srgb;

vec3 a_salida(vec3 c) {
	if (!salida_srgb) {
		return c;
	}
	c = max(c, vec3(0.0));
	return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
