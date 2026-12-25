shader_type canvas_item;
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
float capas(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * ruido(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void fragment() {
	vec2 u = UV * vec2(3.2, 1.8); float t = TIME * 0.05;
	float h = capas(u + vec2(t, 0.4 * capas(u * 1.4 - t)));
	vec2 c = UV - vec2(0.5, 0.46);
	float v = smoothstep(0.45, 0.05, dot(c, c) * 2.2);
	COLOR = vec4(vec3(0.11, 0.115, 0.115) * smoothstep(0.35, 0.85, h) * v, 1.0);
}
