shader_type sky;
render_mode use_half_res_pass;
// Generado por Entorno Studio. Va en un ShaderMaterial dentro de un recurso Sky.

// Si está activo, el sol del cielo sigue a la primera DirectionalLight3D: gira la luz y cambia la hora.
uniform bool follow_light = true;
uniform int cloud_steps : hint_range(8, 96) = 28;
@UNIFORMS@
@CODE@
void sky() {
	vec3 sun = dir_from_angles(sun_elevation, sun_azimuth);
	if (follow_light && LIGHT0_ENABLED) {
		sun = LIGHT0_DIRECTION;
	}
	if (AT_HALF_RES_PASS) {
		vec4 c = sky_clouds(EYEDIR, sun, TIME, hash21(FRAGCOORD.xy), cloud_steps);
		COLOR = c.rgb;
		ALPHA = c.a;
	} else {
		vec3 c = sky_background(EYEDIR, sun, TIME);
		if (!AT_CUBEMAP_PASS) {
			c += sky_discs(EYEDIR, sun);
		}
		COLOR = c * (1.0 - HALF_RES_COLOR.a) + HALF_RES_COLOR.rgb;
	}
}
