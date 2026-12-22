shader_type spatial;
render_mode cull_disabled;
// Pasada 1 del pelo: mechones densos, opacos y con profundidad (se ordenan bien).
#include "res://materiales/translucido.gdshaderinc"

void vertex() {
	UV = UV * escala_uv + desplazamiento_uv;
}

void fragment() {
	vec4 c = leer(UV, COLOR);
	if (c.a < 0.5) {
		discard;
	}
	ALBEDO = c.rgb;
	ROUGHNESS = rugosidad;
	SPECULAR = 0.3;
}
