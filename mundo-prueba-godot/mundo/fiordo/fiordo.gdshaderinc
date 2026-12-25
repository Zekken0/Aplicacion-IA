// Aspecto de las montañas del fiordo: bosque, pastos, roca, nieve y cascadas.
uniform sampler2D fiordo_normal : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D fiordo_mascara : filter_linear_mipmap_anisotropic, repeat_disable; // R cascadas, G arroyos, B crestas y huecos
const float FIORDO_LADO = 3200.0;

vec2 fiordo_copas(vec2 p) { // copa de árbol más cercana: distancia y tono
	vec2 b = floor(p); float d1 = 9.0, id = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = b + vec2(float(x), float(y));
		vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
		float d = length(c + h * 0.8 + 0.1 - p);
		if (d < d1) { d1 = d; id = h.x; }
	}
	return vec2(d1, id);
}

vec3 fiordo_n(vec2 p) {
	vec2 n = texture(fiordo_normal, p / FIORDO_LADO + 0.5).rg * 2.0 - 1.0;
	return normalize(vec3(n.x, sqrt(max(1.0 - dot(n, n), 0.0025)), n.y));
}

vec3 fiordo_color(vec3 pos, vec3 n, sampler2D ruido, float t, float detalle, out float mojado) {
	vec2 p = pos.xz; float h = pos.y;
	vec3 m = texture(fiordo_mascara, p / FIORDO_LADO + 0.5).rgb;
	float a = texture(ruido, p * 0.0011).r, b = texture(ruido, p * 0.0065).r, d = texture(ruido, p * 0.045).r;
	// pastos junto al agua y hierba de altura
	vec3 c = mix(vec3(0.165, 0.30, 0.055), vec3(0.27, 0.40, 0.09), smoothstep(0.35, 0.7, b)) * (0.8 + 0.4 * d);
	c = mix(c, vec3(0.20, 0.235, 0.105) * (0.75 + 0.5 * d), smoothstep(110.0, 230.0, h));
	// bosque: abetos en las laderas, con límite irregular arriba
	float linde = 205.0 + (a - 0.5) * 170.0 + (b - 0.5) * 70.0;
	vec2 copa = fiordo_copas(p / 5.2);
	float bulto = mix(0.62, 1.25 - 1.05 * copa.x, detalle);
	vec3 bosque = mix(vec3(0.012, 0.050, 0.036), vec3(0.052, 0.120, 0.042), smoothstep(0.35, 0.75, b * 0.7 + 0.3 * mix(0.5, copa.y, detalle)));
	float lleno = (1.0 - smoothstep(linde - 45.0, linde + 30.0, h + (d - 0.5) * 60.0)) * smoothstep(0.24, 0.38, n.y + (d - 0.5) * 0.1);
	lleno *= smoothstep(0.40, 0.56, a * 0.35 + b * 0.4 + d * 0.25 + 0.22 * smoothstep(5.0, 45.0, h));
	c = mix(c, bosque * (0.55 + 0.9 * bulto), lleno * 0.96);
	// roca con vetas y chorreras oscuras
	float veta = texture(ruido, vec2((p.x + p.y) * 0.004, h * 0.022)).r, chorro = texture(ruido, vec2(dot(p, normalize(vec2(-n.z, n.x) + 0.001)) * 0.03, h * 0.0018)).r;
	vec3 roca = mix(vec3(0.085, 0.105, 0.130), vec3(0.215, 0.235, 0.265), smoothstep(0.3, 0.72, veta * 0.55 + chorro * 0.45)) * (0.75 + 0.5 * d);
	c = mix(c, roca, 1.0 - smoothstep(0.36, 0.54, n.y + (b - 0.5) * 0.22 + (d - 0.5) * 0.12));
	c = mix(c, roca * 1.15, 0.5 * smoothstep(235.0, 310.0, h + (b - 0.5) * 120.0)); // cumbres peladas
	c *= mix(0.55, 1.18, m.b);
	// nieve en las cumbres; baja por los arroyos
	float nieve = smoothstep(238.0, 292.0, h + (b - 0.5) * 120.0 + (d - 0.5) * 50.0 + (0.5 - m.b) * 60.0) * smoothstep(0.44, 0.64, n.y + (d - 0.5) * 0.12);
	nieve = max(nieve, smoothstep(0.45, 0.8, m.g) * smoothstep(190.0, 285.0, h) * smoothstep(0.35, 0.55, n.y) * 0.9);
	c = mix(c, vec3(0.80, 0.85, 0.92) * (0.9 + 0.15 * d), nieve);
	// cascadas
	float cae = 0.72 + 0.28 * texture(ruido, vec2(p.x + p.y, h * 0.35 + t * 5.0) * vec2(0.05, 0.03)).r;
	float agua = smoothstep(0.12, 0.6, m.r) * smoothstep(1.0, 6.0, h);
	c = mix(c, vec3(0.86, 0.92, 0.96) * cae, agua * 0.92);
	c = mix(c, vec3(0.20, 0.20, 0.17) * (0.7 + 0.5 * d), 1.0 - smoothstep(0.5, 2.4, h + d)); // orilla
	mojado = agua;
	return c;
}
