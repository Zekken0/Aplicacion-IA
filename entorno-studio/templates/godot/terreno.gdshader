shader_type spatial;
// Generado por Entorno Studio.
uniform sampler2D mapa_corriente : filter_linear, repeat_disable;
uniform float snow_line = 30.0;
@CODE@
varying vec3 v_pos;
varying vec3 v_normal;

void vertex() {
	v_pos = VERTEX;
	v_normal = NORMAL;
}

void fragment() {
	vec3 n = normalize(v_normal);
	float wet = smoothstep(0.03, 0.15, texture(mapa_corriente, UV).a);
	ALBEDO = terrain_wet(terrain_color(v_pos, n), wet, noise2(v_pos.xz * 6.0));
	float h = noise2(v_pos.xz * 3.0);
	vec3 bump = vec3(h - noise2(v_pos.xz * 3.0 + vec2(0.4, 0.0)), 0.0, h - noise2(v_pos.xz * 3.0 + vec2(0.0, 0.4)));
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * normalize(n + bump * 0.5), 0.0)).xyz);
	ROUGHNESS = mix(0.95, 0.45, wet);
	SPECULAR = 0.3;
}
