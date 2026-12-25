shader_type canvas_item;
// Hoja vieja: manchas de humedad, dobleces y bordes comidos.
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
float capas(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * ruido(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void fragment() {
	vec2 u = UV * vec2(1.0, 1.25);
	float borde = min(min(UV.x, 1.0 - UV.x), min(UV.y, 1.0 - UV.y) * 1.25);
	float roto = borde - 0.012 * capas(u * 26.0) - 0.006 * ruido(u * 90.0);
	vec3 c = mix(vec3(0.80, 0.73, 0.58), vec3(0.62, 0.52, 0.36), capas(u * 3.0));
	c *= 0.90 + 0.16 * capas(u * 60.0);
	float cerco = capas(u * 2.2 + 4.0);
	c = mix(c, vec3(0.42, 0.31, 0.18), 0.35 * smoothstep(0.02, 0.0, abs(cerco - 0.52)) + 0.22 * smoothstep(0.52, 0.62, cerco));
	c *= 1.0 - 0.14 * smoothstep(0.004, 0.0, abs(UV.y - 0.5)) - 0.10 * smoothstep(0.004, 0.0, abs(UV.x - 0.5));
	c *= mix(0.55, 1.0, smoothstep(0.0, 0.10, borde));
	COLOR = vec4(c, smoothstep(0.0, 0.003, roto));
}
