shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled;
// Contorno de dibujo: segunda pasada (next_pass) con la malla un poco más grande y del revés.
uniform float outline_width : hint_range(0.0, 0.2) = 0.02;
uniform vec3 outline_color : source_color = vec3(0.0);
uniform float wind_strength = 0.0;
uniform float wind_speed = 1.0;

void vertex() {
	float bend = max(VERTEX.y + 0.5, 0.0) * wind_strength;
	vec3 wind = vec3(sin(TIME * wind_speed + VERTEX.x * 1.3 + VERTEX.z) * bend * 0.25, 0.0, cos(TIME * wind_speed * 0.8 + VERTEX.z * 1.7) * bend * 0.12);
	VERTEX += wind + NORMAL * outline_width;
}

void fragment() {
	ALBEDO = outline_color;
}
