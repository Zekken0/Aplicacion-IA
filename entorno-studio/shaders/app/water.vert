//@use water
layout(location = 0) in vec3 a_pos; layout(location = 1) in vec3 a_nrm; layout(location = 2) in vec4 a_flow;
uniform mat4 u_vp; uniform float u_time;
out vec3 v_world, v_nrm; out vec4 v_flow;
void main() {
	v_world = a_pos; v_nrm = a_nrm; v_flow = a_flow;
	v_world.y += water_wave(a_pos.xz, a_flow.w, u_time);
	gl_Position = u_vp * vec4(v_world, 1.0);
}
