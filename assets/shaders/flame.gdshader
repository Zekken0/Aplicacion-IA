// Llama de antorcha muy barata: un quad que mira siempre a la cámara, con forma de
// gota y parpadeo procedural. Sin texturas ni partículas.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;

uniform vec4 core_color : source_color = vec4(1.0, 0.85, 0.45, 1.0);
uniform vec4 edge_color : source_color = vec4(1.0, 0.35, 0.05, 1.0);
uniform float intensity = 2.2;
uniform float speed = 9.0;
// Desfase para que cada antorcha parpadee distinto.
instance uniform float seed = 0.0;

void vertex() {
	// Billboard en el eje Y: la llama gira hacia la cámara pero sigue vertical.
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(
			vec4(normalize(cross(vec3(0.0, 1.0, 0.0), INV_VIEW_MATRIX[2].xyz)), 0.0),
			vec4(0.0, 1.0, 0.0, 0.0),
			vec4(normalize(cross(INV_VIEW_MATRIX[0].xyz, vec3(0.0, 1.0, 0.0))), 0.0),
			MODEL_MATRIX[3]);
	MODELVIEW_NORMAL_MATRIX = mat3(MODELVIEW_MATRIX);
}

float wave(float t) {
	return sin(t) * 0.5 + sin(t * 2.3 + 1.7) * 0.3 + sin(t * 4.1 + 0.4) * 0.2;
}

void fragment() {
	float t = TIME * speed + seed * 17.0;
	vec2 p = UV * 2.0 - 1.0;  // -1..1
	p.y = -p.y;               // y hacia arriba
	// Se mece de lado más cuanto más arriba.
	float h = p.y * 0.5 + 0.5;
	p.x += wave(t + p.y * 3.0) * 0.18 * h;
	// Gota: ancha abajo, estrecha arriba.
	float width = mix(0.75, 0.05, pow(h, 0.8)) * (1.0 + wave(t * 1.3) * 0.08);
	float d = abs(p.x) / max(width, 0.01);
	float body = 1.0 - smoothstep(0.55, 1.0, d);
	body *= smoothstep(-1.0, -0.6, p.y) * (1.0 - smoothstep(0.55 + wave(t * 0.7) * 0.15, 1.0, p.y));
	float core = (1.0 - smoothstep(0.0, 0.6, d)) * (1.0 - smoothstep(-0.2, 0.4, p.y));
	vec3 col = mix(edge_color.rgb, core_color.rgb, core) * intensity;
	ALBEDO = col * body;
}
