// Hojas y hierba: textura con recorte alfa, tinte oscuro y balanceo por viento.
// Pensado para MultiMesh: el desfase del viento sale de la posición de cada instancia.
shader_type spatial;
render_mode cull_disabled;

uniform sampler2D albedo_texture : source_color, filter_linear_mipmap_anisotropic;
uniform vec4 tint : source_color = vec4(1.0);
// 0 = gris, 1 = colores originales (los del pack son muy vivos).
uniform float saturation : hint_range(0.0, 1.5) = 1.0;
// Mezcla con el color de vértice del modelo (sombreado de las hojas).
uniform float vertex_color_amount : hint_range(0.0, 1.0) = 1.0;
uniform bool use_alpha = true;
uniform float alpha_cutoff : hint_range(0.0, 1.0) = 0.35;
// Viento.
uniform float wind_strength = 0.1;
uniform float wind_speed = 1.3;
// Altura (en el modelo) a partir de la cual el balanceo es completo.
uniform float sway_height = 1.0;
// Normales hacia arriba: la hierba se ilumina como el suelo (sin parches oscuros).
uniform float up_normal_amount : hint_range(0.0, 1.0) = 0.0;

void vertex() {
	vec3 origin = MODEL_MATRIX[3].xyz;
	float h = clamp(VERTEX.y / sway_height, 0.0, 1.0);
	h *= h;
	float phase = TIME * wind_speed + dot(origin.xz, vec2(0.13, 0.21));
	float gust = 0.65 + 0.35 * sin(TIME * 0.37 + origin.x * 0.02);
	VERTEX.x += sin(phase) * wind_strength * gust * h;
	VERTEX.z += cos(phase * 0.83) * wind_strength * 0.6 * gust * h;
	NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), up_normal_amount));
}

void fragment() {
	vec4 tex = texture(albedo_texture, UV);
	vec3 base = tex.rgb * mix(vec3(1.0), COLOR.rgb, vertex_color_amount);
	base = mix(vec3(dot(base, vec3(0.299, 0.587, 0.114))), base, saturation);
	ALBEDO = base * tint.rgb;
	if (use_alpha) {
		ALPHA = tex.a;
		ALPHA_SCISSOR_THRESHOLD = alpha_cutoff;
	}
	ROUGHNESS = 1.0;
	SPECULAR = 0.15;
}
