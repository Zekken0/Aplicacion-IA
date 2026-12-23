uniform vec3 u_color; out vec4 color;
in vec3 v_local, v_world, v_nrm;
void main() { color = vec4(u_color, 1.0); }
