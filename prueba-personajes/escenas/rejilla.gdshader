shader_type spatial;
// Suelo con rejilla de 1 m (fina) y 5 m (gruesa), útil para juzgar escala y pasos.
uniform vec3 color_base : source_color = vec3(0.42, 0.43, 0.42);
uniform vec3 color_linea : source_color = vec3(0.27, 0.28, 0.28);
uniform float rugosidad = 0.85;
varying vec3 mundo;

void vertex() {
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float linea(vec2 p, float ancho) {
	vec2 w = fwidth(p);
	vec2 d = abs(fract(p - 0.5) - 0.5);
	vec2 l = 1.0 - smoothstep(vec2(ancho), vec2(ancho) + w * 1.5, d);
	return max(l.x, l.y) * clamp(1.0 - max(w.x, w.y) * 2.0, 0.0, 1.0);
}

void fragment() {
	vec2 p = mundo.xz;
	vec2 c = floor(p);
	float tono = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
	float g = max(linea(p, 0.008) * 0.55, linea(p / 5.0, 0.005));
	ALBEDO = mix(color_base * (0.95 + 0.1 * tono), color_linea, g);
	ROUGHNESS = rugosidad;
}
