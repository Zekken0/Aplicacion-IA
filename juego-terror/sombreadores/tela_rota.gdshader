shader_type spatial;
render_mode cull_disabled, depth_prepass_alpha, specular_disabled;
// Tela de luto: trama, polvo y bajos deshilachados que se mueven. «encaje» la vuelve velo.
uniform vec3 color : source_color = vec3(0.018, 0.017, 0.019);
uniform float encaje : hint_range(0.0, 1.0) = 0.0;
uniform float rotos : hint_range(0.0, 1.0) = 0.4;
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
uniform vec2 bajos = vec2(0.0, 0.55); // alturas entre las que se deshace
varying vec3 q;
void vertex() {
	q = VERTEX;
	float suelto = smoothstep(bajos.y + 0.3, bajos.x, VERTEX.y);
	VERTEX += NORMAL * sin(TIME * 1.7 + VERTEX.x * 9.0 + VERTEX.y * 5.0) * 0.012 * (0.3 + suelto);
}
void fragment() {
	vec2 u = vec2(atan(q.x, q.z) * 0.6, q.y);
	float a = texture(ruido, u * 0.7).r, m = texture(ruido, u * 2.6).r, f = texture(ruido, u * vec2(16.0, 9.0)).r;
	float trama = 0.75 + 0.25 * sin(u.x * 700.0) * sin(u.y * 700.0) * (1.0 - smoothstep(0.2, 1.0, length(fwidth(u)) * 300.0));
	float suelto = smoothstep(bajos.y, bajos.x, q.y + (m - 0.5) * 0.35);
	float al = 1.0 - step(0.60 - 0.42 * suelto * rotos, m * 0.55 + f * 0.45) * smoothstep(0.1, 0.35, suelto);
	if (encaje > 0.0) {
		vec2 r = abs(fract(u * vec2(520.0, 340.0)) - 0.5); float malla = smoothstep(0.25, 0.45, max(r.x, r.y));
		malla = mix(malla, 0.5, smoothstep(0.15, 0.6, length(fwidth(u)) * 400.0));
		float flor = smoothstep(0.50, 0.60, texture(ruido, u * 3.1).r);
		al *= mix(1.0, max(0.52 + 0.22 * malla, flor * 0.96), encaje);
	}
	ALBEDO = mix(color, vec3(0.05, 0.045, 0.038), 0.5 * smoothstep(0.45, 0.8, a) + 0.35 * suelto) * trama;
	ROUGHNESS = 0.95; SPECULAR = 0.15; ALPHA = al;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
