//@use sky clima
// Panorama 360: el centro de la imagen mira a -Z
in vec2 uv; out vec4 color;
uniform vec3 u_sun; uniform float u_time; uniform int u_steps; uniform float u_discs;
void main() {
	float a = (uv.x - 0.5) * 6.2831853, t = (1.0 - uv.y) * 3.14159265;
	vec3 dir = vec3(sin(t) * sin(a), cos(t), -sin(t) * cos(a));
	dir = sky_pixel_dir(dir);
	vec4 c = sky_clouds(dir, u_sun, u_time, u_steps > 40 ? 0.5 : dither_at(gl_FragCoord.xy), u_steps);
	vec3 s = (sky_back(dir, u_sun, u_time) + sky_discs(dir, u_sun) * u_discs + clima_detras(dir)) * (1.0 - c.a) + c.rgb;
	color = vec4(sky_finish(clima_delante(s, dir, u_sun, c.a)), 1.0);
}
