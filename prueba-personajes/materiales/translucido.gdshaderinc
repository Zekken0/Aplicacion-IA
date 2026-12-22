uniform vec4 color : source_color = vec4(1.0);
uniform sampler2D tex_color : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tex_normal : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float fuerza_normal = 1.0;
uniform float rugosidad = 0.7;
// Algunos modelos (el pelo) guardan su color en los vértices.
uniform bool color_en_vertices = false;
uniform vec2 escala_uv = vec2(1.0);
uniform vec2 desplazamiento_uv = vec2(0.0);

vec4 leer(vec2 uv, vec4 vertice) {
	return texture(tex_color, uv) * color * (color_en_vertices ? vertice : vec4(1.0));
}

// Los modelos se crearon en un visor web, que mezcla transparencias en sRGB; Godot mezcla
// en lineal y las telas oscuras quedan pálidas. Esta curva recupera la opacidad original.
float opacidad(float a) {
	return 1.0 - pow(1.0 - clamp(a, 0.0, 1.0), 2.2);
}
