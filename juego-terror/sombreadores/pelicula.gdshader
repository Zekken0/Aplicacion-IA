shader_type canvas_item;
// Grano, viñeta y colores fríos. La tensión cierra la imagen y separa los colores en los bordes.
uniform sampler2D pantalla : hint_screen_texture, repeat_disable, filter_linear;
uniform float tension : hint_range(0.0, 1.0) = 0.0;
uniform float cansancio : hint_range(0.0, 1.0) = 0.0;
uniform float grano : hint_range(0.0, 0.2) = 0.045;

float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

void fragment() {
	vec2 c = SCREEN_UV - 0.5; float r = dot(c, c);
	float s = (0.0012 + 0.006 * tension) * r * 4.0;
	vec3 k = vec3(textureLod(pantalla, SCREEN_UV - c * s, 0.0).r, textureLod(pantalla, SCREEN_UV, 0.0).g, textureLod(pantalla, SCREEN_UV + c * s, 0.0).b);
	float g = dot(k, vec3(0.3, 0.59, 0.11));
	k = mix(vec3(g), k, 0.80 - 0.30 * tension);
	k = mix(k, k * vec3(0.90, 1.0, 1.04), 1.0 - smoothstep(0.0, 0.5, g));
	float latido = 0.5 + 0.5 * sin(TIME * 7.5);
	k *= 1.0 - smoothstep(0.10, 0.62, r * (1.0 + tension * (0.45 + 0.25 * latido) + 0.30 * cansancio)) * 0.92;
	float n = azar(floor(FRAGCOORD.xy / 1.5) + fract(TIME * 13.0) * 517.0) - 0.5;
	k += n * (grano + 0.03 * tension) * (1.1 - g);
	COLOR = vec4(max(k, vec3(0.0)), 1.0);
}
