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
	vec3 p = surf_snap(v_local);
	vec3 n = surf_normal(p, surf_facet(normalize(v_normal), dFdx(v_local), dFdy(v_local)));
	float pat = surf_pattern(p);
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * n, 0.0)).xyz);
	ALBEDO = surf_albedo(p, pat);
	METALLIC = metalness;
	ROUGHNESS = surf_roughness(p);
	SPECULAR = clamp(specular_level * (1.0 - 0.6 * stylize), 0.0, 1.0);
	AO = fill_light;
	AO_LIGHT_AFFECT = 0.0;
	EMISSION = surf_rim(dot(NORMAL, VIEW)) + surf_emission(p, pat, TIME);
}

void light() {
	// LIGHT_COLOR llega multiplicado por PI
	vec3 rgb = LIGHT_COLOR / PI;
	DIFFUSE_LIGHT += (surf_shade(NORMAL, VIEW, LIGHT, v_local, FRAGCOORD.xy, ATTENUATION, TIME) * (1.0 - metalness) + surf_through(NORMAL, LIGHT, VIEW)) * rgb;
	SPECULAR_LIGHT += surf_specular(NORMAL, LIGHT, VIEW, ALBEDO, ROUGHNESS, ATTENUATION) * rgb;
}
