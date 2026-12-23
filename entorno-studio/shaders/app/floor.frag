//@use light
in vec3 v_local, v_world, v_nrm; out vec4 color;
void main() {
	vec3 n = vec3(0.0, 1.0, 0.0);
	vec2 q = floor(v_world.xz); float k = mod(q.x + q.y, 2.0);
	float d = length(v_world.xz);
	vec3 alb = vec3(mix(0.17, 0.22, k));
	vec3 c = alb * (max(u_sun.y, 0.0) * shadow_at(v_world, n) * u_light + ambient_light(n));
	color = vec4(c, 1.0 - smoothstep(4.0, 9.0, d));
}
