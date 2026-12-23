shader_type spatial;
render_mode unshaded, blend_mul, depth_test_disabled, depth_draw_never, fog_disabled, shadows_disabled, cull_disabled;
// Sombra de las nubes sobre toda la escena, sea cual sea el material. Usa las mismas nubes que el cielo.
uniform sampler2D fondo : hint_depth_texture, filter_nearest, repeat_disable;
uniform sampler2D ruido_nubes : filter_linear, repeat_disable;
uniform vec3 sol_dir = vec3(0.0, 1.0, 0.0);
@UNIFORMS@
vec4 cloud_tap(vec2 uv) {
	return textureLod(ruido_nubes, uv, 0.0);
}
@CODE@

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

void fragment() {
	float z = textureLod(fondo, SCREEN_UV, 0.0).r;
	if (z < 0.0000001) {
		discard;
	}
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	z = z * 2.0 - 1.0;
#endif
	vec4 p = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, z, 1.0);
	vec3 w = (INV_VIEW_MATRIX * vec4(p.xyz / p.w, 1.0)).xyz;
	ALBEDO = cloud_shade_tint(cloud_shadow_at(w, sol_dir, TIME));
}
