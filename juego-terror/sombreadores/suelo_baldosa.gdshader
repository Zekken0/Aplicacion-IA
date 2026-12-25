shader_type spatial;
// Baldosa hidráulica sucia, con piezas rotas y charcos.
uniform float lado = 0.33;
uniform vec3 claro : source_color = vec3(0.42, 0.40, 0.34);
uniform vec3 oscuro : source_color = vec3(0.13, 0.15, 0.14);
uniform float charcos : hint_range(0.0, 1.0) = 0.5;
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
varying vec3 mundo;
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = mundo.xz / lado, i = floor(p), f = fract(p);
	float ancho = length(fwidth(p)), r = azar(i);
	float d = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
	float junta = smoothstep(0.012, 0.03 + ancho, d);
	float a = texture(ruido, mundo.xz * 0.07).r, m = texture(ruido, mundo.xz * 0.33).r, q = texture(ruido, mundo.xz * 1.9).r;
	float rota = step(0.93, r + 0.12 * (m - 0.5));
	vec3 c = mix(claro, oscuro, mod(i.x + i.y, 2.0)) * (0.82 + 0.3 * r);
	c = mix(c, vec3(0.16, 0.14, 0.115), rota);
	c = mix(vec3(0.05, 0.047, 0.04), c, junta);
	float mugre = smoothstep(0.35, 0.75, a * 0.5 + m * 0.35 + q * 0.15);
	c = mix(c, vec3(0.085, 0.075, 0.055), mugre * 0.78) * (0.75 + 0.45 * q);
	float agua = smoothstep(0.60, 0.67, a * 0.72 + m * 0.28 + (charcos - 0.5) * 0.16) * step(0.01, charcos);
	ALBEDO = mix(c, c * 0.45, agua);
	ROUGHNESS = mix(mix(0.48, 0.92, mugre), 0.06, agua);
	SPECULAR = 0.5;
	vec2 k = (vec2(texture(ruido, mundo.xz * 1.9 + vec2(0.01, 0.0)).r, texture(ruido, mundo.xz * 1.9 + vec2(0.0, 0.01)).r) - q) * 2.2 * (1.0 - agua);
	k += (azar(i + 3.0) - 0.5) * 0.05 * (1.0 - agua);
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(-k.x, 1.0, -k.y)), 0.0)).xyz);
}
