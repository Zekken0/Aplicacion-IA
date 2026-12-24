shader_type sky;
// 0 = nubes nítidas, a resolución completa. 1 = a media resolución: más borrosas y mucho más rápidas
// (en el modo Compatibility siempre van completas).
#define NUBES_RAPIDAS @FAST@
#if NUBES_RAPIDAS == 1 && CURRENT_RENDERER != RENDERER_COMPATIBILITY
#define MEDIA_RESOLUCION
render_mode use_half_res_pass;
#endif
// Generado por Entorno Studio. Va en un ShaderMaterial dentro de un recurso Sky.

// Si está activo, el sol del cielo sigue a la primera DirectionalLight3D: gira la luz y cambia la hora.
uniform bool follow_light = true;
uniform int cloud_steps : hint_range(8, 96) = 28;
@UNIFORMS@
uniform sampler2D ruido_nubes : filter_linear, repeat_disable;
vec4 cloud_tap(vec2 uv) {
	return textureLod(ruido_nubes, uv, 0.0);
}
@CODE@
#include "clima/ruido.gdshaderinc"
#include "clima/fenomenos.gdshaderinc"
void sky() {
	vec3 sun = dir_from_angles(sun_elevation, sun_azimuth);
	if (follow_light && LIGHT0_ENABLED) {
		sun = LIGHT0_DIRECTION;
	}
	vec3 dir = sky_pixel_dir(EYEDIR);
#ifndef MEDIA_RESOLUCION
	vec4 nubes = sky_clouds(dir, sun, TIME, sky_pixel > 0.5 ? 0.5 : dither_at(FRAGCOORD.xy), AT_CUBEMAP_PASS ? 10 : cloud_steps);
	vec3 c = sky_back(dir, sun, TIME) + clima_detras(dir);
	if (!AT_CUBEMAP_PASS) {
		c += sky_discs(dir, sun);
	}
	COLOR = sky_finish(clima_delante(c * (1.0 - nubes.a) + nubes.rgb, dir, sun, nubes.a));
#else
	if (AT_HALF_RES_PASS) {
		vec4 c = sky_clouds(dir, sun, TIME, sky_pixel > 0.5 ? 0.5 : dither_at(FRAGCOORD.xy), cloud_steps);
		COLOR = c.rgb;
		ALPHA = c.a;
	} else {
		vec3 c = sky_back(dir, sun, TIME) + clima_detras(dir);
		if (!AT_CUBEMAP_PASS) {
			c += sky_discs(dir, sun);
		}
		COLOR = sky_finish(clima_delante(c * (1.0 - HALF_RES_COLOR.a) + HALF_RES_COLOR.rgb, dir, sun, HALF_RES_COLOR.a));
	}
#endif
}
