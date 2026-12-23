//@use water light
in vec2 q; in vec3 v_world; out vec4 color;
void main() {
	vec2 s = splash_shape(q);
	if (s.x < 0.01) discard;
	vec3 amb = ambient_light(vec3(0.0, 1.0, 0.0));
	vec3 c = foam_color * (u_light * 0.45 * (0.6 + 0.4 * q.y) + amb) + u_light * s.y + glow_color * glow_strength * 0.5;
	color = vec4(apply_fog(c, v_world), s.x);
}
