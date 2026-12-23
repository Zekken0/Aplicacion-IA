// Una particula por instancia, colocada solo con su numero y el tiempo
uniform mat4 u_vp; uniform vec3 u_right, u_up, u_base; uniform float u_time, u_power;
out vec2 v_uv; out float v_fade;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
	float id = float(gl_InstanceID), life = fract(u_time * (0.25 + 0.2 * h(id)) + h(id + 7.0));
	float a = h(id + 3.0) * 6.2831, r = sqrt(h(id + 5.0));
	float s = sqrt(u_power);
	vec3 c = u_base + vec3(cos(a) * r * s * (0.5 + life), life * s * (0.5 + 0.5 * h(id + 9.0)) , sin(a) * r * s * (0.5 + life));
	v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
	float size = s * (0.25 + 0.65 * life);
	v_fade = smoothstep(0.0, 0.2, life) * (1.0 - life);
	gl_Position = u_vp * vec4(c + (normalize(u_right) * v_uv.x + normalize(u_up) * v_uv.y) * size, 1.0);
}
