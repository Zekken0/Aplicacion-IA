//@use sky
in vec2 uv; out vec4 color;
uniform vec3 u_right, u_up, u_fwd, u_sun; uniform float u_time; uniform int u_steps;
void main() {
	vec2 q = uv * 2.0 - 1.0;
	vec3 dir = normalize(u_fwd + u_right * q.x + u_up * q.y);
	color = sky_clouds(dir, u_sun, u_time, hash21(gl_FragCoord.xy), u_steps);
}
