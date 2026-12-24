//@use particulas
in vec4 v_color; in vec3 v_form; flat in int v_id; out vec4 color; uniform float u_splash;
void main() { color = u_splash > 0.5 ? salpicadura_color(v_color, v_form.xy, v_form.z, v_id) : particula_color(v_color, v_form.xy, v_id); }
