shader_type spatial;
// Generado por Entorno Studio. Sin texturas ni UV: vale para cualquier malla.
@UNIFORMS@
@CODE@
varying vec3 v_local;
varying vec3 v_normal;
varying vec3 v_eje;

void vertex() {
	v_local = VERTEX;
	v_normal = NORMAL;
	v_eje = normalize(MODELVIEW_NORMAL_MATRIX * vec3(0.0, 1.0, 0.0));
	VERTEX += surf_wind(VERTEX, TIME);
}

void fragment() {
	vec3 p = surf_snap(v_local);
@CUT@	vec3 n0 = surf_facet(normalize(v_normal), dFdx(v_local), dFdy(v_local));
	vec3 n = surf_normal(p, n0);
	float top = surf_top(p, normalize(MODEL_NORMAL_MATRIX * n).y);
	float wet = surf_wet(p, normalize(MODEL_NORMAL_MATRIX * n0).y) * (1.0 - top);
	n = normalize(mix(n, n0, wet * 0.7));
	float pat = surf_pattern(p);
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * n, 0.0)).xyz);
	float ndv = max(dot(NORMAL, VIEW), 0.0);
	ALBEDO = surf_layers(surf_albedo(p, pat), top, wet, ndv);
	METALLIC = metalness * (1.0 - top);
	ROUGHNESS = surf_layers_rough(surf_roughness(p), top, wet);
@EXTRA@
	SPECULAR = clamp(specular_level * (1.0 - 0.6 * stylize), 0.0, 1.0);
	AO = fill_light;
	AO_LIGHT_AFFECT = 0.0;
	EMISSION = surf_rim(dot(NORMAL, VIEW)) + surf_emission(p, pat, TIME) + surf_burn(p);
}

void light() {
	// LIGHT_COLOR llega multiplicado por PI
	vec3 rgb = LIGHT_COLOR / PI;
	DIFFUSE_LIGHT += (surf_shade(NORMAL, VIEW, LIGHT, v_local, FRAGCOORD.xy, ATTENUATION, TIME) * (1.0 - METALLIC) + surf_through(NORMAL, LIGHT, VIEW)) * rgb;
	SPECULAR_LIGHT += (surf_specular(NORMAL, LIGHT, VIEW, v_eje, ALBEDO, ROUGHNESS, ATTENUATION) + surf_gloss(NORMAL, LIGHT, VIEW, surf_snap(v_local), ATTENUATION)) * rgb;
}
