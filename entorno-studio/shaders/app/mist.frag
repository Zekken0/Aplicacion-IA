in vec2 v_uv; in float v_fade; out vec4 color; uniform vec3 u_color; uniform float u_amount;
void main() { float a = pow(max(1.0 - dot(v_uv, v_uv), 0.0), 2.0) * v_fade * 0.16 * u_amount; color = vec4(u_color * a, a); }
