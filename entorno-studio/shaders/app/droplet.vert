//@use water
// Gotas de las salpicaduras: a_pos = esquina (x, y) y numero de gota (z)
layout(location = 0) in vec3 a_pos;
uniform mat4 u_vp; uniform float u_time; uniform vec3 u_eye;
out vec2 q; out vec3 v_world;
void main() {
	q = a_pos.xy;
	v_world = splash_corner(a_pos, u_eye, u_time);
	gl_Position = u_vp * vec4(v_world, 1.0);
}
