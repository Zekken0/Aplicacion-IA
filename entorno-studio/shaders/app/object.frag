//@use surface light
in vec3 v_local, v_world, v_nrm; out vec4 color;
void main() {
	vec3 n0 = normalize(v_nrm), v = normalize(u_eye - v_world), l = u_sun;
	vec3 p = surf_snap(v_local), n = surf_normal(p, surf_facet(n0, dFdx(v_local), dFdy(v_local)));
	float pat = surf_pattern(p), rough = surf_roughness(p);
	vec3 alb = surf_albedo(p, pat);
	float sh = shadow_at(v_world, n0);
	float ndv = max(dot(n, v), 0.0);
	vec3 c = alb * (1.0 - metalness) * surf_shade(n, v, l, v_local, gl_FragCoord.xy, sh, u_time) * u_light;
	c += surf_specular(n, l, v, alb, rough, sh) * u_light;
	c += alb * surf_through(n, l, v) * u_light;
	vec3 f0 = mix(vec3(0.08 * specular_level), alb, metalness);
	vec3 fr = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
	c += fill_light * (alb * (1.0 - metalness) * ambient_light(n) + env(reflect(-v, n), rough * 6.0) * fr * u_ambient * (1.0 - 0.6 * stylize * (1.0 - metalness)));
	c += surf_rim(ndv) + surf_emission(p, pat, u_time);
	color = vec4(c, 1.0);
}
