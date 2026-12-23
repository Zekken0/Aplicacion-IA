layout(location = 0) in vec3 a_pos; layout(location = 1) in vec3 a_nrm; layout(location = 2) in vec4 a_flow;
uniform mat4 u_vp;
out vec3 v_world, v_nrm; out float v_wet;
void main() { v_world = a_pos; v_nrm = a_nrm; v_wet = a_flow.w; gl_Position = u_vp * vec4(a_pos, 1.0); }
