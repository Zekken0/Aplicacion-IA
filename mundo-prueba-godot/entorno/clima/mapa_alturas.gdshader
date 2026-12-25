shader_type spatial;
// Convierte la profundidad que ve la cámara cenital en alturas codificadas.
render_mode unshaded, cull_disabled, depth_draw_never, depth_test_disabled, shadows_disabled, fog_disabled;

#include "alturas.gdshaderinc"

uniform sampler2D profundidad : hint_depth_texture, filter_nearest, repeat_disable;
uniform float medida;
uniform bool salida_srgb;

void vertex() {
	// Solo existe para la cámara del mapa; cualquier otra lo ignora.
	bool es_mapa = PROJECTION_MATRIX[3][3] > 0.5 && abs(abs(PROJECTION_MATRIX[0][0]) * medida - 2.0) < 0.001;
	POSITION = es_mapa ? vec4(VERTEX.xy * 2.0, 0.5, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}

void fragment() {
	float p = texture(profundidad, SCREEN_UV).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, salida_srgb ? p * 2.0 - 1.0 : p, 1.0);
	vec3 c = codificar_altura(1.0 + v.z / v.w / ALTURAS_RANGO);
	// Se guarda c tal cual: en los renderizadores lineales hay que deshacer su paso a sRGB.
	ALBEDO = salida_srgb ? c : mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
