shader_type spatial;
// Techo de escayola con cercos de agua y trozos caídos.
uniform vec3 color : source_color = vec3(0.50, 0.48, 0.42);
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
varying vec3 mundo;
void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = mundo.xz; float a = texture(ruido, p * 0.09).r, m = texture(ruido, p * 0.4).r, f = texture(ruido, p * 2.3).r;
	float v = a * 0.6 + m * 0.3 + f * 0.1;
	vec3 c = color * (0.8 + 0.3 * f);
	c = mix(c, vec3(0.20, 0.13, 0.07), 0.8 * smoothstep(0.03, 0.0, abs(v - 0.56)) + 0.45 * smoothstep(0.55, 0.62, v));
	float hueco = smoothstep(0.655, 0.665, v);
	c = mix(c, vec3(0.06, 0.045, 0.03) * (0.5 + step(0.5, fract(p.x * 14.0)) * 0.7), hueco);
	ALBEDO = c; ROUGHNESS = 0.95; SPECULAR = 0.2;
}
