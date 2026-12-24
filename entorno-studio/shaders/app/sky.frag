//@use sky clima
in vec2 uv; out vec4 color;
uniform vec3 u_right, u_up, u_fwd, u_sun; uniform float u_time; uniform sampler2D u_clouds; uniform float u_soften;
void main() {
	vec2 q = uv * 2.0 - 1.0;
	vec3 dir = sky_pixel_dir(normalize(u_fwd + u_right * q.x + u_up * q.y));
	// filtro pequeño para quitar el grano de las nubes a media resolucion
	vec2 px = u_soften / vec2(textureSize(u_clouds, 0));
	vec4 c = 0.25 * (texture(u_clouds, uv + px) + texture(u_clouds, uv - px) + texture(u_clouds, uv + vec2(px.x, -px.y)) + texture(u_clouds, uv + vec2(-px.x, px.y)));
	vec3 s = (sky_back(dir, u_sun, u_time) + sky_discs(dir, u_sun) + clima_detras(dir)) * (1.0 - c.a) + c.rgb;
	color = vec4(sky_finish(clima_delante(s, dir, u_sun, c.a)), 1.0);
}
