shader_type spatial;
render_mode cull_disabled, depth_draw_never, shadows_disabled;
// Pasada 2 del pelo: puntas y pelos finos, con mezcla suave.
#include "res://materiales/translucido.gdshaderinc"

void vertex() {
	UV = UV * escala_uv + desplazamiento_uv;
}

void fragment() {
	vec4 c = leer(UV, COLOR);
	ALBEDO = c.rgb;
	ALPHA = opacidad(c.a);
	ROUGHNESS = rugosidad;
	SPECULAR = 0.3;
}
