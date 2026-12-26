shader_type spatial;
uniform sampler2D alturas : filter_nearest, repeat_disable;
uniform sampler2D pesos_a : filter_linear, repeat_disable;
uniform sampler2D pesos_b : filter_linear, repeat_disable;
uniform sampler2D capa0 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa1 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa2 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa3 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa4 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa5 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa6 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D capa7 : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float escalas[8];
uniform int resolucion = 513;
uniform float tamano = 512.0;
uniform float rugosidad = 0.95;
uniform float metal = 0.0;
uniform float relieve = 0.0;
uniform float brillo = 0.2;
uniform float mojado = 0.0;
uniform float charcos = 0.0;
uniform float nieve = 0.0;
varying vec2 pos;
varying vec3 arriba;

float alt(ivec2 p) { return texelFetch(alturas, clamp(p, ivec2(0), ivec2(resolucion - 1)), 0).r; }

void vertex() {
	pos = VERTEX.xz;
	ivec2 p = ivec2(round((pos / tamano + 0.5) * float(resolucion - 1)));
	VERTEX.y = alt(p);
	float c = tamano / float(resolucion - 1);
	NORMAL = normalize(vec3(alt(p - ivec2(1, 0)) - alt(p + ivec2(1, 0)), 2.0 * c, alt(p - ivec2(0, 1)) - alt(p + ivec2(0, 1))));
	arriba = NORMAL;
}

vec3 capa(sampler2D s, float t) { return mix(texture(s, pos / t).rgb, texture(s, pos.yx * 0.21 / t).rgb, 0.35); }
float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + 1.0), f.x), f.y); }

void fragment() {
	vec2 uv = (pos / tamano + 0.5) * float(resolucion - 1) / float(resolucion) + 0.5 / float(resolucion);
	vec4 a = texture(pesos_a, uv);
	vec4 b = texture(pesos_b, uv);
	vec3 c = capa(capa0, escalas[0]) * a.r + capa(capa1, escalas[1]) * a.g + capa(capa2, escalas[2]) * a.b + capa(capa3, escalas[3]) * a.a
		+ capa(capa4, escalas[4]) * b.r + capa(capa5, escalas[5]) * b.g + capa(capa6, escalas[6]) * b.b + capa(capa7, escalas[7]) * b.a;
	ALBEDO = c / max(dot(a, vec4(1.0)) + dot(b, vec4(1.0)), 0.01);
	ROUGHNESS = rugosidad;
	SPECULAR = brillo;
	METALLIC = metal;
	float llano = normalize(arriba).y;
	if (relieve > 0.0) { // relieve sacado del dibujo de la textura
		float h = dot(ALBEDO, vec3(0.299, 0.587, 0.114));
		vec3 vx = dFdx(VERTEX), vy = dFdy(VERTEX), r1 = cross(vy, NORMAL), r2 = cross(NORMAL, vx);
		float det = dot(vx, r1);
		NORMAL = normalize(abs(det) * NORMAL - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 0.25 * relieve * (1.0 - smoothstep(20.0, 90.0, -VERTEX.z)) + NORMAL * 1e-9);
	}
	if (mojado > 0.0) { float m = mojado * smoothstep(0.0, 0.7, llano); ALBEDO *= 1.0 - 0.45 * m; ROUGHNESS = mix(ROUGHNESS, 0.22, m * 0.8); SPECULAR = mix(SPECULAR, 0.5, m); }
	if (charcos > 0.0) {
		float m = smoothstep(0.0, 0.05, ruido(pos * 0.38) * 0.65 + ruido(pos * 1.3 + 5.0) * 0.35 - (0.86 - 0.34 * charcos)) * smoothstep(0.955, 0.985, llano);
		ALBEDO *= 1.0 - 0.6 * m;
		ROUGHNESS = mix(ROUGHNESS, 0.04, m);
		SPECULAR = mix(SPECULAR, 0.5, m);
		NORMAL = normalize(mix(NORMAL, (VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz, m));
	}
	if (nieve > 0.0) { float m = smoothstep(1.0 - nieve, 1.35 - nieve, llano * 0.85 + 0.15 * sin(pos.x * 0.7 + sin(pos.y * 0.9) * 2.0)); ALBEDO = mix(ALBEDO, vec3(0.88, 0.92, 0.97), m); ROUGHNESS = mix(ROUGHNESS, 0.7, m); METALLIC *= 1.0 - m; }
}
