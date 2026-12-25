shader_type spatial;
// Suelo de monte: hierba muerta, hojarasca y camino de barro. COLOR.r = camino, COLOR.g = empedrado.
uniform sampler2D hierba : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D hierba_relieve : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D piedra : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D piedra_relieve : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
uniform vec3 color_hierba : source_color = vec3(0.50, 0.45, 0.33);
uniform vec3 color_barro : source_color = vec3(0.33, 0.255, 0.18);
uniform float charcos : hint_range(0.0, 1.0) = 0.5;
varying vec3 mundo;
varying vec3 nm;
void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; nm = NORMAL; }
void fragment() {
	vec2 p = mundo.xz;
	float a = texture(ruido, p * 0.021).r, m = texture(ruido, p * 0.13).r, f = texture(ruido, p * 0.9).r, x = texture(ruido, p * 3.7).r;
	vec3 h = texture(hierba, p / 2.4).rgb; float gris = dot(h, vec3(0.33));
	h = mix(vec3(gris), h, 0.35) * color_hierba * 2.0;
	h = mix(h, vec3(0.13, 0.085, 0.045) * (0.6 + 0.9 * x), smoothstep(0.48, 0.66, m * 0.6 + f * 0.4)); // hojarasca
	vec3 barro = color_barro * (0.45 + 0.55 * f + 0.45 * x) * (0.8 + 0.4 * m);
	float cam = smoothstep(0.32, 0.62, COLOR.r + (m - 0.5) * 0.55 + (f - 0.5) * 0.25);
	float emp = smoothstep(0.35, 0.6, COLOR.g + (m - 0.5) * 0.5 + (f - 0.5) * 0.2);
	vec3 pi = texture(piedra, p / 3.1).rgb * vec3(0.52, 0.50, 0.46);
	vec3 c = mix(mix(h, barro, cam), pi * (0.55 + 0.6 * m), emp);
	float agua = smoothstep(0.60, 0.68, a * 0.35 + m * 0.65 + (charcos - 0.5) * 0.2) * cam * (1.0 - 0.45 * emp);
	ALBEDO = mix(c, c * 0.35, agua) * (0.95 + 0.5 * a);
	ROUGHNESS = mix(mix(0.96, 0.74, cam), 0.05, agua); SPECULAR = 0.4;
	vec3 n1 = texture(hierba_relieve, p / 2.4).xyz * 2.0 - 1.0, n2 = texture(piedra_relieve, p / 3.1).xyz * 2.0 - 1.0;
	float e = 0.004; vec2 g = vec2(texture(ruido, (p + vec2(0.012, 0.0)) * 3.7).r - x, texture(ruido, (p + vec2(0.0, 0.012)) * 3.7).r - x) * 2.2 + vec2(texture(ruido, (p + vec2(0.05, 0.0)) * 0.9).r - f, texture(ruido, (p + vec2(0.0, 0.05)) * 0.9).r - f) * 0.9;
	vec2 k = mix(mix(n1.xy * 0.8, -g, cam), n2.xy * 1.2, emp) * (1.0 - agua);
	vec3 nw = normalize(nm + vec3(k.x, 0.0, k.y));
	NORMAL = normalize((VIEW_MATRIX * vec4(nw, 0.0)).xyz);
}
