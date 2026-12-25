shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, skip_vertex_transform, shadows_disabled, fog_disabled;

#include "alturas.gdshaderinc"
#include "mapa.gdshaderinc"
#include "particulas_comun.gdshaderinc"
#include "salida.gdshaderinc"

varying vec4 v_color;
varying vec2 v_esquina;
varying flat int v_id;

void vertex() {
	float metros_pixel = 2.0 / (abs(PROJECTION_MATRIX[1][1]) * VIEWPORT_SIZE.y);
	vec4 color;
	vec3 mundo = particula_vertice(INSTANCE_ID, VERTEX.xy, CAMERA_POSITION_WORLD,
			INV_VIEW_MATRIX[0].xyz, INV_VIEW_MATRIX[1].xyz, metros_pixel, color);
	v_color = color;
	v_esquina = VERTEX.xy;
	v_id = INSTANCE_ID;
	VERTEX = (VIEW_MATRIX * vec4(mundo, 1.0)).xyz;
	NORMAL = vec3(0.0, 0.0, 1.0);
}

void fragment() {
	vec4 c = particula_color(v_color, v_esquina, v_id);
	ALBEDO = a_salida(c.rgb);
	ALPHA = c.a;
}
