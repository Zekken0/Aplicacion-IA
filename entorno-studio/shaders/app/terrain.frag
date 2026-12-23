//@use terrain light
in vec3 v_world, v_nrm; in float v_wet; out vec4 color;
uniform vec4 u_brush; // xyz centro, w radio (0 = oculto)
void main() {
	vec3 n = normalize(v_nrm);
	vec3 bump = vec3(noise2(v_world.xz * 3.0) - noise2(v_world.xz * 3.0 + vec2(0.4, 0.0)), 0.0, noise2(v_world.xz * 3.0) - noise2(v_world.xz * 3.0 + vec2(0.0, 0.4)));
	vec3 alb = terrain_wet(terrain_color(v_world, n), v_wet, noise2(v_world.xz * 6.0));
	n = normalize(n + bump * 0.5);
	vec3 c = alb * (max(dot(n, u_sun), 0.0) * shadow_at(v_world, normalize(v_nrm)) * u_light + ambient_light(n));
	c = apply_fog(c, v_world);
	if (u_brush.w > 0.0) {
		float d = length(v_world.xz - u_brush.xz);
		float w = max(fwidth(d) * 1.5, 0.02);
		c = mix(c, vec3(1.0, 0.75, 0.2), (1.0 - smoothstep(w, w * 2.0, abs(d - u_brush.w))) * 0.9);
	}
	color = vec4(c, 1.0);
}
