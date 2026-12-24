//@use particulas
layout(location = 0) in vec3 a_pos;
uniform mat4 u_vp; uniform vec3 u_eye, u_dx, u_dy; uniform float u_pixel, u_splash;
out vec4 v_color; out vec3 v_form; flat out int v_id;
void main() {
	vec2 k = a_pos.xy; vec3 w; float life = 0.0; int id = gl_InstanceID;
	if (u_splash > 0.5) w = salpicadura_vertice(gl_InstanceID, k, u_eye, u_dx, u_pixel, v_color, life, id);
	else w = particula_vertice(gl_InstanceID, k, u_eye, u_dx, u_dy, u_pixel, v_color);
	v_form = vec3(k, life); v_id = id; gl_Position = u_vp * vec4(w, 1.0);
}
