shader_type spatial;
// Generado por Entorno Studio. Sin texturas ni UV: vale para cualquier malla.
@UNIFORMS@
@CODE@
varying vec3 v_local;
varying vec3 v_normal;

void vertex() {
	v_local = VERTEX;
	v_normal = NORMAL;
	VERTEX += surf_wind(VERTEX, TIME);
}

void fragment() {
	vec3 n = surf_normal(v_local, normalize(v_normal));
	float pat = surf_pattern(v_local);
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * n, 0.0)).xyz);
	ALBEDO = surf_albedo(v_local, pat);
	METALLIC = metalness;
	ROUGHNESS = surf_roughness(v_local);
	SPECULAR = clamp(specular_level * (1.0 - 0.6 * stylize), 0.0, 1.0);
	EMISSION = surf_rim(dot(NORMAL, VIEW)) + surf_emission(v_local, pat, TIME);
}

void light() {
	// LIGHT_COLOR llega multiplicado por PI
	vec3 rgb = LIGHT_COLOR / PI;
	DIFFUSE_LIGHT += (surf_diffuse(dot(NORMAL, LIGHT), ATTENUATION) * (1.0 - metalness) + surf_through(NORMAL, LIGHT, VIEW)) * rgb;
	SPECULAR_LIGHT += surf_specular(NORMAL, LIGHT, VIEW, ALBEDO, ROUGHNESS, ATTENUATION) * rgb;
}
