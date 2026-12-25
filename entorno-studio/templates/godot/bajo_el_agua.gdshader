shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, fog_disabled, shadows_disabled, cull_disabled, blend_premul_alpha;
// Pantalla completa: niebla, luz en el fondo y rayos cuando la cámara está bajo el agua.
uniform sampler2D pantalla : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D fondo : hint_depth_texture, filter_nearest, repeat_disable;
uniform float tiempo = 0.0;
uniform float nivel = 0.0;
uniform vec3 sol_dir = vec3(@SUN_DIR@);
uniform vec3 sol_luz = vec3(@SUN_LIGHT@);
uniform vec3 ambiente = vec3(@AMBIENT@);
uniform vec4 drops[16];
@UNIFORMS@
@CODE@
// En Compatibility la pantalla se guarda en sRGB; aquí se trabaja en lineal
vec3 leer_pantalla(vec3 c) {
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	return pow(max(c, vec3(0.0)), vec3(2.2));
#else
	return c;
#endif
}

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

vec3 mundo(vec2 uv, float z, mat4 inv_proj, mat4 inv_view) {
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	z = z * 2.0 - 1.0;
#endif
	vec4 p = inv_proj * vec4(uv * 2.0 - 1.0, z, 1.0);
	return (inv_view * vec4(p.xyz / p.w, 1.0)).xyz;
}

void fragment() {
	vec3 eye = CAMERA_POSITION_WORLD;
	vec3 lens = eye + normalize(mundo(SCREEN_UV, 0.5, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX) - eye) * 0.12;
	float level = nivel + water_displace(lens.xz, tiempo).y;
	float line = lens.y - level;
	if (line > 0.0) {
		discard;
	}
	vec2 q = clamp(SCREEN_UV + vec2(sin(SCREEN_UV.y * 14.0 + tiempo * 1.6), cos(SCREEN_UV.x * 12.0 + tiempo * 1.3)) * 0.004 * under_distort, 0.001, 0.999);
	vec3 hit = mundo(q, textureLod(fondo, q, 0.0).r, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX);
	vec3 dir = normalize(hit - eye);
	float dist = min(length(hit - eye), 300.0);
	// Mirando hacia arriba lo primero que se encuentra es la superficie, ya dibujada
	float to_surface = dir.y > 0.001 ? max(level - eye.y, 0.0) / dir.y : 10000.0;
	bool surface = to_surface < dist;
	dist = min(dist, to_surface);
	vec3 sun = sol_luz * max(sol_dir.y, 0.0);
	vec3 fog = under_color * (sun * 0.42 + ambiente * 0.6) * mix(0.35, 1.25, smoothstep(-0.8, 0.9, dir.y)) * exp(-max(level - eye.y, 0.0) * 0.6 / under_visibility);
	vec3 tr = under_transmit(dist);
	vec3 c = fog * (vec3(1.0) - tr);
	c += (under_color * 0.6 + vec3(0.4)) * sol_luz * under_rays(eye, dir, dist, level, sol_dir, tiempo, dither_at(FRAGCOORD.xy)) * 0.35;
	c += glow_color * glow_strength * 0.03;
	float a = 1.0 - luma(tr);
	if (!surface) {
		float depth = max(level - hit.y, 0.0);
		c += leer_pantalla(textureLod(pantalla, q, 0.0).rgb) * (vec3(1.0) + water_caustics(hit, sol_dir, depth, tiempo, 1.0) * 1.5) * under_transmit(depth * 0.35) * tr;
		a = 1.0;
	}
	float edge = smoothstep(-0.006, 0.0, line);
	ALBEDO = c * (1.0 - 0.65 * edge);
	ALPHA = mix(a, 1.0, edge * 0.65);
}
