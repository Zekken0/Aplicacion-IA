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
varying vec2 pos;

float alt(ivec2 p) { return texelFetch(alturas, clamp(p, ivec2(0), ivec2(resolucion - 1)), 0).r; }

void vertex() {
	pos = VERTEX.xz;
	ivec2 p = ivec2(round((pos / tamano + 0.5) * float(resolucion - 1)));
	VERTEX.y = alt(p);
	float c = tamano / float(resolucion - 1);
	NORMAL = normalize(vec3(alt(p - ivec2(1, 0)) - alt(p + ivec2(1, 0)), 2.0 * c, alt(p - ivec2(0, 1)) - alt(p + ivec2(0, 1))));
}

vec3 capa(sampler2D s, float t) { return mix(texture(s, pos / t).rgb, texture(s, pos.yx * 0.21 / t).rgb, 0.35); }

void fragment() {
	vec2 uv = (pos / tamano + 0.5) * float(resolucion - 1) / float(resolucion) + 0.5 / float(resolucion);
	vec4 a = texture(pesos_a, uv);
	vec4 b = texture(pesos_b, uv);
	vec3 c = capa(capa0, escalas[0]) * a.r + capa(capa1, escalas[1]) * a.g + capa(capa2, escalas[2]) * a.b + capa(capa3, escalas[3]) * a.a
		+ capa(capa4, escalas[4]) * b.r + capa(capa5, escalas[5]) * b.g + capa(capa6, escalas[6]) * b.b + capa(capa7, escalas[7]) * b.a;
	ALBEDO = c / max(dot(a, vec4(1.0)) + dot(b, vec4(1.0)), 0.01);
	ROUGHNESS = 0.95;
	SPECULAR = 0.2;
}
