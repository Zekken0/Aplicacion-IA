//@use surface
layout(location = 0) in vec3 a_pos; layout(location = 1) in vec3 a_nrm;
uniform mat4 u_vp; uniform float u_time, u_grow;
out vec3 v_local, v_world, v_nrm;
void main() {
	v_local = a_pos; v_nrm = a_nrm;
	v_world = a_pos + a_nrm * u_grow + surf_wind(a_pos, u_time);
	gl_Position = u_vp * vec4(v_world, 1.0);
}
