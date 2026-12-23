shader_type spatial;
render_mode cull_disabled, depth_draw_always;
// Generado por Entorno Studio.
// mapa_corriente: R,G = velocidad X,Z; B = espuma; A = profundidad. Se lee con las UV de agua.obj.
uniform sampler2D mapa_corriente : filter_linear, repeat_disable;
uniform sampler2D pantalla : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform float flow_max = 8.0;
uniform float depth_max = 5.0;
uniform float refraction : hint_range(0.0, 1.5) = 0.35;
@UNIFORMS@
@CODE@
varying vec3 v_pos;
varying vec3 v_normal;

vec4 read_flow(vec4 t) {
	return vec4((t.rg * 255.0 - 128.0) / 127.0 * flow_max, t.b, t.a * t.a * depth_max);
}

void vertex() {
	v_pos = VERTEX;
	v_normal = NORMAL;
	float d = read_flow(textureLod(mapa_corriente, UV, 0.0)).w;
	VERTEX.y += water_wave(VERTEX.xz, d, TIME);
}

void fragment() {
	vec4 f = read_flow(texture(mapa_corriente, UV));
	vec3 n = normalize(v_normal);
	vec3 nn = water_normal(v_pos, n, f.xy, f.w, TIME);
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * nn, 0.0)).xyz);
	vec2 foam = water_foam(v_pos, n, f.xy, f.z, f.w, TIME);
	float path = f.w / max(dot(NORMAL, VIEW), 0.35);
	vec3 trans = water_transmit(path) * (1.0 - foam.y * 0.55);
	vec3 flat_view = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * n, 0.0)).xyz);
	vec2 bend = (NORMAL.xy - flat_view.xy) * refraction * 0.25 * clamp(f.w, 0.0, 1.0);
	vec3 behind = textureLod(pantalla, SCREEN_UV + bend, 0.0).rgb;
	float fr = water_fresnel(dot(NORMAL, VIEW)) * reflection;
	ALBEDO = mix(water_body(path) * (1.0 - luma(trans)), foam_color, foam.x);
	EMISSION = behind * trans * (1.0 - foam.x) * (1.0 - clamp(fr, 0.0, 1.0));
	ROUGHNESS = mix(water_roughness, 0.95, foam.x);
	SPECULAR = clamp(0.5 * reflection, 0.0, 1.0) * (1.0 - foam.x);
	ALPHA = smoothstep(0.0, 0.05, f.w);
}
