shader_type spatial;
render_mode cull_disabled;
// Telas transparentes: encaje, medias, mangas.
#include "res://materiales/translucido.gdshaderinc"

void vertex() {
	UV = UV * escala_uv + desplazamiento_uv;
}

void fragment() {
	vec4 c = leer(UV, COLOR);
	ALBEDO = c.rgb;
	ALPHA = opacidad(c.a);
	ROUGHNESS = rugosidad;
	NORMAL_MAP = texture(tex_normal, UV).rgb;
	NORMAL_MAP_DEPTH = fuerza_normal;
}
