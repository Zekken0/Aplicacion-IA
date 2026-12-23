//@use water light
in vec3 v_world, v_nrm; in vec4 v_flow; out vec4 color;
uniform float u_showFlow;
void main() {
	if (v_flow.w <= 0.004) discard;
	vec3 n = normalize(v_nrm), v = normalize(u_eye - v_world);
	vec3 nn = water_normal(v_world, n, v_flow.xy, v_flow.w, u_time);
	vec3 r = reflect(-v, nn); r.y = abs(r.y);
	float sh = shadow_at(v_world, n);
	color = water_shade(v_world, n, v, u_sun, u_light * sh, ambient_light(nn), env(r, water_roughness * 6.0) * u_ambient, nn, v_flow.xy, v_flow.z, v_flow.w, u_time);
	color.rgb = mix(apply_fog(color.rgb / max(color.a, 0.001), v_world) * color.a, color.rgb, 0.0);
	if (u_showFlow > 0.5) {
		// flechas de corriente
		float sp = length(v_flow.xy);
		vec2 d = v_flow.xy / max(sp, 0.001), cell = fract(v_world.xz / 1.6) - 0.5;
		float along = dot(cell, d), side = abs(dot(cell, vec2(-d.y, d.x)));
		float arrow = step(side, along < 0.1 ? 0.05 : max(0.32 - along, 0.0) * 0.7) * step(-0.35, along) * step(0.03, sp);
		vec3 heat = mix(vec3(0.05, 0.2, 0.9), mix(vec3(0.1, 0.9, 0.3), vec3(1.0, 0.2, 0.05), smoothstep(1.0, 3.5, sp)), smoothstep(0.0, 1.0, sp));
		color = vec4(mix(heat * 0.5, vec3(1.0), arrow), 0.9); color.rgb *= color.a;
	}
}
