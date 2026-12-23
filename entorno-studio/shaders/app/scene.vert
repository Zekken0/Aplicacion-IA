layout(location = 0) in vec3 a_pos; layout(location = 1) in vec3 a_nrm; layout(location = 2) in vec4 a_col;
uniform mat4 u_vp, u_model;
out vec3 v_world, v_local, v_nrm; out vec4 v_col;
void main() { v_local = a_pos; vec4 w = u_model * vec4(a_pos, 1.0); v_world = w.xyz; v_nrm = mat3(u_model) * a_nrm; v_col = a_col; gl_Position = u_vp * w; }
