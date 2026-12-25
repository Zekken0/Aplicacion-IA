shader_type spatial;
#include "fiordo/fiordo.gdshaderinc"
// Suelo del valle: hierba, tierra, arena, roca y sembrados, pintados a partir de una máscara.
uniform sampler2D mascara : filter_linear, repeat_disable; // R camino, G huerta, B empedrado
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
uniform sampler2D biomas : source_color, filter_linear, repeat_disable; // color del suelo de cada bioma y cuánto se nota
uniform float medida = 400.0;
uniform vec3 hierba : source_color = vec3(0.30, 0.47, 0.13);
uniform vec3 hierba_seca : source_color = vec3(0.45, 0.56, 0.17);
uniform vec3 tierra : source_color = vec3(0.72, 0.56, 0.38);
uniform vec3 huerta : source_color = vec3(0.42, 0.28, 0.18);
uniform vec3 arena : source_color = vec3(0.93, 0.83, 0.62);
uniform vec3 fondo : source_color = vec3(0.62, 0.62, 0.48);
uniform vec3 roca : source_color = vec3(0.40, 0.39, 0.37);
uniform vec3 piedra : source_color = vec3(0.66, 0.62, 0.56);
varying vec3 pos;
varying vec3 nor;

float onda(vec2 p) { return sin(p.x) * cos(p.y * 1.3 + 0.7 * p.x); }

vec2 celdas(vec2 p) { // distancia al borde de cada adoquín y su tono
	vec2 b = floor(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = b + vec2(float(x), float(y));
		vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
		float d = length(c + 0.25 + h * 0.5 - p);
		if (d < d1) { d2 = d1; d1 = d; id = h.x; } else if (d < d2) { d2 = d; }
	}
	return vec2(d2 - d1, id);
}

void vertex() { pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; nor = NORMAL; }

void fragment() {
	vec2 p = pos.xz;
	vec3 n = normalize(nor);
	float a = texture(ruido, p * 0.012).r, b = texture(ruido, p * 0.09).r, d = texture(ruido, p * 0.45).r;
	vec3 m = texture(mascara, p / medida + 0.5).rgb;
	float tono = 1.0 + 0.16 * onda(p * 0.09) + 0.1 * onda(p.yx * 0.31);
	vec3 c = mix(hierba, hierba_seca, smoothstep(0.35, 0.75, a) * 0.6) * tono * (0.85 + 0.3 * d);
	vec4 bio = texture(biomas, p / medida + 0.5);
	c = mix(c, bio.rgb * tono * (0.72 + 0.5 * d), smoothstep(0.25, 0.75, bio.a + (b - 0.5) * 0.6) * 0.9);
	float r = 0.95;
	float w = smoothstep(0.42, 0.58, m.g + (b - 0.5) * 0.35);
	c = mix(c, huerta * (0.75 + 0.45 * d) * (0.9 + 0.12 * sin(p.x * 8.0)), w);
	w = smoothstep(0.38, 0.62, m.r + (b - 0.5) * 0.7);
	c = mix(c, tierra * (0.8 + 0.35 * d), w);
	if (m.b > 0.05) {
		vec2 q = celdas(p * 1.5);
		vec3 ad = mix(tierra * 0.62, piedra * (0.82 + 0.3 * q.y) * (0.88 + 0.2 * d), smoothstep(0.04, 0.16, q.x));
		c = mix(c, ad, smoothstep(0.4, 0.6, m.b + (b - 0.5) * 0.4));
	}
	c = mix(c, arena * (0.88 + 0.2 * d), 1.0 - smoothstep(0.35, 0.95, pos.y + (b - 0.5) * 0.8));
	c = mix(c, fondo * (0.85 + 0.3 * d), 1.0 - smoothstep(-2.4, -0.7, pos.y));
	float cuesta = 1.0 - smoothstep(0.62, 0.76, n.y + (b - 0.5) * 0.16 + (a - 0.5) * 0.12);
	c = mix(c, roca * (0.62 + 0.55 * b) * (0.8 + 0.4 * a), cuesta);
	// hacia el borde se convierte en la ladera del fiordo
	float lejos = smoothstep(150.0, 192.0, max(abs(p.x), abs(p.y)));
	if (lejos > 0.0) {
		vec3 nf = fiordo_n(p);
		float mojado;
		c = mix(c, fiordo_color(pos, nf, ruido, TIME, 1.0 - smoothstep(0.8, 3.2, length(fwidth(p))), mojado), lejos);
		NORMAL = normalize((VIEW_MATRIX * vec4(mix(n, nf, lejos), 0.0)).xyz);
	}
	ALBEDO = c;
	ROUGHNESS = r;
	SPECULAR = 0.15;
}
