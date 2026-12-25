//@use water light
// Pantalla completa: lo que se ve cuando la camara (o parte de ella) esta bajo el agua
in vec2 uv; out vec4 color;
uniform sampler2D u_scene, u_sceneDepth; uniform mat4 u_invVP; uniform vec3 u_fwd;
vec3 at(vec2 q, float z) { vec4 p = u_invVP * vec4(vec3(q, z) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
	vec3 lens = at(uv, 0.0);
	lens = u_eye + normalize(lens - u_eye) * 0.12;
	float level = water_displace(lens.xz, u_time).y, line = lens.y - level;
	vec3 plain = texture(u_scene, uv).rgb;
	if (line > 0.0) { color = vec4(plain, 1.0); return; }
	vec2 q = clamp(uv + vec2(sin(uv.y * 14.0 + u_time * 1.6), cos(uv.x * 12.0 + u_time * 1.3)) * 0.004 * under_distort, 0.001, 0.999);
	vec3 hit = at(q, texture(u_sceneDepth, q).r), dir = normalize(hit - u_eye);
	float dist = min(length(hit - u_eye), 300.0), depth = max(level - hit.y, 0.0);
	float down = max(level - u_eye.y, 0.0);
	vec3 amb = ambient_light(vec3(0.0, 1.0, 0.0)), sunl = u_light * max(u_sun.y, 0.0);
	vec3 c = texture(u_scene, q).rgb * (vec3(1.0) + water_caustics(hit, u_sun, depth, u_time, 1.0) * 1.5) * under_transmit(depth * 0.35);
	vec3 fog = under_color * (sunl * 0.42 + amb * 0.6) * mix(0.35, 1.25, smoothstep(-0.8, 0.9, dir.y)) * exp(-down * 0.6 / under_visibility);
	vec3 tr = under_transmit(dist);
	c = c * tr + fog * (1.0 - tr);
	c += (under_color * 0.6 + 0.4) * u_light * under_rays(u_eye, dir, dist, level, u_sun, u_time, dither_at(gl_FragCoord.xy)) * 0.35;
	c += glow_color * glow_strength * 0.03;
	// linea del agua en el cristal de la camara
	c = mix(c, c * 0.35, smoothstep(-0.006, 0.0, line));
	color = vec4(c, 1.0);
}
