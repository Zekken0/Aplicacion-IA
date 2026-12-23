//@use water
layout(location = 0) in vec3 a_pos;
uniform mat4 u_vp; uniform float u_time;
out vec2 v_rest; out vec3 v_world;
void main() {
	v_rest = a_pos.xz;
	v_world = a_pos + water_displace(a_pos.xz, u_time);
	gl_Position = u_vp * vec4(v_world, 1.0);
}
