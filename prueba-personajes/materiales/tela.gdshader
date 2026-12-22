shader_type spatial;
render_mode cull_disabled;
// Telas transparentes: encaje, medias, mangas.
// Separa un poco la tela del cuerpo para que la piel no la atraviese al doblar las piernas.
uniform float separacion : hint_range(0.0, 0.01) = 0.002;
#include "res://materiales/translucido.gdshaderinc"

void vertex() {
	UV = UV * escala_uv + desplazamiento_uv;
	VERTEX += NORMAL * separacion;
}

void fragment() {
	vec4 c = leer(UV, COLOR);
	ALBEDO = c.rgb;
	ALPHA = opacidad(c.a);
	ROUGHNESS = rugosidad;
	NORMAL_MAP = texture(tex_normal, UV).rgb;
	NORMAL_MAP_DEPTH = fuerza_normal;
}
