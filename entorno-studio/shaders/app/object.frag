//@use surface light
in vec3 v_local, v_world, v_nrm; out vec4 color;
void main() {
	vec3 n0 = normalize(v_nrm), v = normalize(u_eye - v_world), l = u_sun;
	vec3 p = surf_snap(v_local); if (surf_cut(p) < 0.0) discard;
	n0 = surf_facet(n0, dFdx(v_local), dFdy(v_local)); vec3 n = surf_normal(p, n0);
	float ndv = max(dot(n, v), 0.0), top = surf_top(p, n.y), wet = surf_wet(p, n0.y) * (1.0 - top), metal = metalness * (1.0 - top);
	n = normalize(mix(n, n0, wet * 0.7));
	float pat = surf_pattern(p), rough = surf_layers_rough(surf_roughness(p), top, wet);
	vec3 alb = surf_layers(surf_albedo(p, pat), top, wet, ndv);
	float sh = shadow_at(v_world, normalize(v_nrm)), nc = max(dot(n0, v), 0.0), coat = surf_coat(nc);
	vec3 c = alb * (1.0 - metal) * surf_shade(n, v, l, v_local, gl_FragCoord.xy, sh, u_time) * u_light;
	vec3 s = surf_specular(n, l, v, vec3(0.0, 1.0, 0.0), alb, rough, sh) * u_light;
	c += alb * surf_through(n, l, v) * u_light;
	vec3 f0 = mix(vec3(max(0.08 * specular_level, 0.03 * wet)), alb, metal);
	vec3 fr = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
	c += fill_light * alb * (1.0 - metal) * ambient_light(n);
	s += fill_light * env(reflect(-v, n), min(rough + brushed * 0.25, 1.0) * 6.0) * fr * u_ambient * (1.0 - 0.6 * stylize * (1.0 - metal));
	c = c * (1.0 - coat); s = s * (1.0 - coat) + coat * env(reflect(-v, n0), coat_roughness * 6.0) * u_ambient + surf_gloss(n0, l, v, p, sh) * u_light;
	c += surf_rim(ndv) + surf_emission(p, pat, u_time) + surf_burn(p);
	// los reflejos se ven aunque el material sea transparente
	float a = surf_alpha(ndv); color = vec4(c * a + s, a + (1.0 - a) * sat1(luma(s)) * 0.6);
}
