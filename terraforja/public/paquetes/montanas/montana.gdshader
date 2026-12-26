shader_type spatial;
// Montaña suelta: bosque, pastos, roca, nieve y cascadas según la altura y la pendiente. Ajusta los valores en el inspector.
uniform float lado = 1600.0; // metros que abarcan las imágenes de relieve
/** Altura a la que empieza la nieve. 9999 = sin nieve. */
uniform float nieve_desde = 240.0;
/** Altura hasta la que hay bosque. */
uniform float bosque_hasta = 205.0;
/** 0 = casi todo pasto; 1 = todo bosque. */
uniform float bosque_cantidad : hint_range(0.0, 1.0) = 0.5;
uniform vec3 color_bosque : source_color = vec3(0.19, 0.31, 0.21);
uniform vec3 color_pasto : source_color = vec3(0.50, 0.62, 0.29);
uniform vec3 color_roca : source_color = vec3(0.44, 0.46, 0.49);
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
uniform sampler2D normal : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D mascara : filter_linear_mipmap_anisotropic, repeat_disable; // R cascadas, G arroyos, B crestas y huecos
varying vec3 pos;

vec2 copas(vec2 p) { // copa de árbol más cercana: distancia y tono
	vec2 b = floor(p); float d1 = 9.0, id = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = b + vec2(float(x), float(y));
		vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
		float d = length(c + h * 0.8 + 0.1 - p);
		if (d < d1) { d1 = d; id = h.x; }
	}
	return vec2(d1, id);
}

vec3 normal_en(vec2 p) {
	vec2 n = texture(normal, p / lado + 0.5).rg * 2.0 - 1.0;
	return normalize(vec3(n.x, sqrt(max(1.0 - dot(n, n), 0.0025)), n.y));
}

vec3 pinta(vec3 n, float t, float detalle) {
	vec2 p = pos.xz; float h = pos.y;
	vec3 m = texture(mascara, p / lado + 0.5).rgb;
	float a = texture(ruido, p * 0.0011).r, b = texture(ruido, p * 0.0065).r, d = texture(ruido, p * 0.045).r;
	// pastos junto al agua y hierba de altura
	vec3 c = mix(color_pasto * vec3(0.70, 0.82, 0.70), color_pasto * vec3(1.15, 1.1, 1.2), smoothstep(0.35, 0.7, b)) * (0.8 + 0.4 * d);
	c = mix(c, vec3(0.20, 0.235, 0.105) * (0.75 + 0.5 * d), smoothstep(nieve_desde - 130.0, nieve_desde - 10.0, h));
	// bosque: abetos en las laderas, con límite irregular arriba
	float linde = bosque_hasta + (a - 0.5) * 170.0 + (b - 0.5) * 70.0;
	vec2 copa = copas(p / 5.2);
	float bulto = mix(0.62, 1.25 - 1.05 * copa.x, detalle);
	vec3 bosque = mix(color_bosque * vec3(0.5, 0.65, 1.0), color_bosque * vec3(1.9, 1.6, 1.1), smoothstep(0.35, 0.75, b * 0.7 + 0.3 * mix(0.5, copa.y, detalle)));
	float lleno = (1.0 - smoothstep(linde - 45.0, linde + 30.0, h + (d - 0.5) * 60.0)) * smoothstep(0.24, 0.38, n.y + (d - 0.5) * 0.1);
	lleno *= smoothstep(0.65 - 0.5 * bosque_cantidad, 0.81 - 0.5 * bosque_cantidad, a * 0.35 + b * 0.4 + d * 0.25 + 0.22 * smoothstep(5.0, 45.0, h));
	c = mix(c, bosque * (0.55 + 0.9 * bulto), lleno * 0.96);
	// roca con vetas y chorreras oscuras
	float veta = texture(ruido, vec2((p.x + p.y) * 0.004, h * 0.022)).r, chorro = texture(ruido, vec2(dot(p, normalize(vec2(-n.z, n.x) + 0.001)) * 0.03, h * 0.0018)).r;
	vec3 roca = mix(color_roca * vec3(0.52, 0.60, 0.67), color_roca * vec3(1.35), smoothstep(0.3, 0.72, veta * 0.55 + chorro * 0.45)) * (0.75 + 0.5 * d);
	c = mix(c, roca, 1.0 - smoothstep(0.36, 0.54, n.y + (b - 0.5) * 0.22 + (d - 0.5) * 0.12));
	c = mix(c, roca * 1.15, 0.5 * smoothstep(nieve_desde - 5.0, nieve_desde + 70.0, h + (b - 0.5) * 120.0)); // cumbres peladas
	c *= mix(0.55, 1.18, m.b);
	// nieve en las cumbres; baja por los arroyos
	float nieve = smoothstep(nieve_desde, nieve_desde + 54.0, h + (b - 0.5) * 120.0 + (d - 0.5) * 50.0 + (0.5 - m.b) * 60.0) * smoothstep(0.44, 0.64, n.y + (d - 0.5) * 0.12);
	nieve = max(nieve, smoothstep(0.45, 0.8, m.g) * smoothstep(nieve_desde - 50.0, nieve_desde + 45.0, h) * smoothstep(0.35, 0.55, n.y) * 0.9);
	c = mix(c, vec3(0.80, 0.85, 0.92) * (0.9 + 0.15 * d), nieve);
	// cascadas
	float cae = 0.72 + 0.28 * texture(ruido, vec2(p.x + p.y, h * 0.35 + t * 5.0) * vec2(0.05, 0.03)).r;
	float agua = smoothstep(0.12, 0.6, m.r) * smoothstep(1.0, 6.0, h);
	c = mix(c, vec3(0.86, 0.92, 0.96) * cae, agua * 0.92);
	c = mix(c, vec3(0.20, 0.20, 0.17) * (0.7 + 0.5 * d), 1.0 - smoothstep(0.5, 2.4, h + d)); // orilla
	return c;
}

void vertex() { pos = VERTEX; } // en medidas propias: puedes mover, girar y escalar la montaña

void fragment() {
	vec3 n = normal_en(pos.xz);
	ALBEDO = pinta(n, TIME, 1.0 - smoothstep(0.8, 3.2, length(fwidth(pos.xz))));
	NORMAL = normalize(mat3(VIEW_MATRIX) * (MODEL_NORMAL_MATRIX * n));
	ROUGHNESS = 0.95;
	SPECULAR = 0.12;
}
