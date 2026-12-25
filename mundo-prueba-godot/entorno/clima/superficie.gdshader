shader_type spatial;
// Cubre la pantalla y pinta nieve o agua sobre lo que ya se ha dibujado, a partir de la profundidad.
// Así funciona con cualquier escena sin tocar sus materiales.
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, depth_test_disabled, shadows_disabled, fog_disabled;

#include "ruido.gdshaderinc"
#include "alturas.gdshaderinc"
#include "mapa.gdshaderinc"
#include "superficie_comun.gdshaderinc"
#include "salida.gdshaderinc"

uniform sampler2D profundidad : hint_depth_texture, filter_nearest, repeat_disable;

vec3 en_vista(vec2 uv, float p, mat4 inversa) {
	vec4 v = inversa * vec4(uv * 2.0 - 1.0, salida_srgb ? p * 2.0 - 1.0 : p, 1.0);
	return v.xyz / v.w;
}

void vertex() {
	POSITION = vec4(VERTEX.xy * 2.0, 0.5, 1.0);
}

void fragment() {
	// La textura se lee aquí: Compatibilidad no admite leerla desde otra función.
	vec2 px = 1.0 / VIEWPORT_SIZE;
	vec3 c = en_vista(SCREEN_UV, texture(profundidad, SCREEN_UV).r, INV_PROJECTION_MATRIX);
	if (-c.z > 900.0) {
		discard; // cielo
	}
	// Normal a partir de los vecinos más cercanos en profundidad, para respetar los bordes.
	vec3 der = en_vista(SCREEN_UV + vec2(px.x, 0.0), texture(profundidad, SCREEN_UV + vec2(px.x, 0.0)).r, INV_PROJECTION_MATRIX) - c;
	vec3 izq = c - en_vista(SCREEN_UV - vec2(px.x, 0.0), texture(profundidad, SCREEN_UV - vec2(px.x, 0.0)).r, INV_PROJECTION_MATRIX);
	vec3 aba = en_vista(SCREEN_UV + vec2(0.0, px.y), texture(profundidad, SCREEN_UV + vec2(0.0, px.y)).r, INV_PROJECTION_MATRIX) - c;
	vec3 arr = c - en_vista(SCREEN_UV - vec2(0.0, px.y), texture(profundidad, SCREEN_UV - vec2(0.0, px.y)).r, INV_PROJECTION_MATRIX);
	vec3 n = cross(abs(der.z) < abs(izq.z) ? der : izq, abs(aba.z) < abs(arr.z) ? aba : arr);
	if (dot(n, c) > 0.0) {
		n = -n;
	}
	n = normalize((INV_VIEW_MATRIX * vec4(n, 0.0)).xyz);
	vec4 r = superficie_color((INV_VIEW_MATRIX * vec4(c, 1.0)).xyz, n, CAMERA_POSITION_WORLD);
	ALBEDO = a_salida(r.rgb / max(r.a, 0.0001));
	ALPHA = r.a;
}
