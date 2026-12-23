shader_type spatial;
render_mode cull_disabled, depth_draw_always;
// Generado por Entorno Studio. Trabaja en coordenadas del mundo: vale para cualquier malla
// (un plano, un río, un estanque) y varias piezas juntas encajan sin costuras.
uniform sampler2D pantalla : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D fondo : hint_depth_texture, filter_nearest, repeat_disable;

group_uniforms Control_desde_agua_gd;
/** Reloj compartido con la física. Negativo = usa TIME. */
uniform float tiempo = -1.0;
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
varying vec3 v_rest;
varying vec3 v_world;

float reloj(float t) {
	return tiempo < 0.0 ? t : tiempo;
}

vec3 punto_visto(sampler2D prof, vec2 uv, mat4 inv_proj, mat4 inv_view) {
	float z = textureLod(prof, uv, 0.0).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	z = z * 2.0 - 1.0;
#endif
	vec4 p = inv_proj * vec4(uv * 2.0 - 1.0, z, 1.0);
	return (inv_view * vec4(p.xyz / p.w, 1.0)).xyz;
}

void vertex() {
	v_rest = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world = v_rest + water_displace(v_rest.xz, reloj(TIME));
	VERTEX = (inverse(MODEL_MATRIX) * vec4(v_world, 1.0)).xyz;
}

void fragment() {
	float t = reloj(TIME);
	vec2 p = water_pixel(v_rest.xz);
	vec2 flow = water_flow_dir() * flow_speed;
	vec3 eye = CAMERA_POSITION_WORLD;
	vec3 v = normalize(eye - v_world);
	float dist = length(eye - v_world);
	vec3 wn = water_wave_normal(p, t);
	if (low_poly > 0.001) {
		vec3 f = normalize(cross(dFdx(v_world), dFdy(v_world)));
		wn = normalize(mix(wn, f.y < 0.0 ? -f : f, low_poly));
	}
	wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.85 * smoothstep(40.0, 260.0, dist)));
	vec3 n = water_normal(p, wn, flow, t, smoothstep(8.0, 90.0, dist));
	float crest = (v_world.y - v_rest.y) / max(wave_height * 0.5, 0.05);
	vec2 bend = (VIEW_MATRIX * vec4(n.x, 0.0, n.z, 0.0)).xy * vec2(1.0, -1.0) * refraction * 0.11 / (1.0 + dist * 0.08);
	bool desde_abajo = v.y < 0.0 && dot(n, v) < 0.0;
	if (desde_abajo) {
		float tir = water_mirror_below(n, v);
		vec3 arriba = leer_pantalla(textureLod(pantalla, clamp(SCREEN_UV + bend * 2.0, 0.001, 0.999), 0.0).rgb);
		vec3 deep = under_color * (sol_luz * max(sol_dir.y, 0.0) * 0.35 + ambiente * 0.6);
		NORMAL = normalize((VIEW_MATRIX * vec4(-n, 0.0)).xyz);
		ALBEDO = vec3(0.0);
		SPECULAR = 0.0;
		ROUGHNESS = 1.0;
		EMISSION = mix(arriba, deep * (0.8 + 0.5 * n.x), tir);
	} else {
		vec3 hit0 = punto_visto(fondo, SCREEN_UV, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX);
		vec2 uv = clamp(SCREEN_UV + bend * smoothstep(0.0, 1.0, v_world.y - hit0.y), 0.001, 0.999);
		vec3 hit = punto_visto(fondo, uv, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX);
		if (hit.y > v_world.y || length(hit - eye) < dist) {
			uv = SCREEN_UV;
			hit = hit0;
		}
		float path = min(length(hit - v_world), 200.0);
		float depth = max(v_world.y - hit.y, 0.0);
		vec3 trans = water_transmit(path);
		vec3 caus = water_caustics(hit, sol_dir, depth, t);
		float foam = water_foam(p, flow, max(v_world.y - hit0.y, 0.0), crest, t, smoothstep(7.0, 28.0, dist));
		float fr = clamp(water_fresnel(dot(n, v)) * reflection, 0.0, 1.0);
		NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
		ALBEDO = mix(water_body(depth) * (1.0 - luma(trans)) * 0.6, foam_color * 0.9, foam);
		EMISSION = leer_pantalla(textureLod(pantalla, uv, 0.0).rgb) * (vec3(1.0) + caus) * trans * (1.0 - foam) * (1.0 - fr);
		EMISSION += shallow_color * sol_luz * water_backlight(sol_dir, v, crest) * 0.5;
		EMISSION += glow_color * glow_strength * (foam * 0.7 + luma(caus) * 0.35 * luma(trans) + glow_base);
		ROUGHNESS = mix(water_roughness, 0.95, foam);
		SPECULAR = clamp(0.5 * reflection * (1.0 - 0.7 * water_stylize), 0.0, 1.0) * (1.0 - foam);
	}
}

void light() {
	vec3 rgb = LIGHT_COLOR / PI * ATTENUATION;
	DIFFUSE_LIGHT += (0.35 + 0.65 * max(dot(NORMAL, LIGHT), 0.0)) * rgb;
	SPECULAR_LIGHT += water_glint(NORMAL, LIGHT, VIEW) * rgb * step(0.01, SPECULAR_AMOUNT);
}
