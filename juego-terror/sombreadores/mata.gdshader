shader_type spatial;
render_mode cull_disabled;
// Matas repetidas (MultiMesh): el color del Generador de Árboles, apagado y seco, con viento.
uniform sampler2D dibujo : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 seco : source_color = vec3(0.66, 0.58, 0.42);
uniform float marchito : hint_range(0.0, 1.0) = 0.94;
uniform float viento = 0.05;
varying float tono;
void vertex() {
	vec3 s = MODEL_MATRIX[3].xyz;
	tono = 0.75 + 0.5 * fract(sin(dot(s.xz, vec2(12.98, 78.23))) * 43758.5);
	float w = TIME * 1.4 + dot(s.xz, vec2(0.35, 0.22));
	float d = VERTEX.y * VERTEX.y;
	VERTEX.xz += (vec2(0.8, 0.5) * sin(w) + vec2(0.2, -0.3) * sin(w * 3.7 + VERTEX.x * 4.0)) * viento * d * 2.0;
	NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), 0.65));
}
void fragment() {
	vec3 c = texture(dibujo, UV).rgb * COLOR.rgb; float g = dot(c, vec3(0.3, 0.59, 0.11));
	ALBEDO = mix(c, seco * min(g, 0.35) * 1.9, marchito) * tono;
	ROUGHNESS = 0.95; SPECULAR = 0.15; BACKLIGHT = ALBEDO * 0.25;
	NORMAL = normalize(FRONT_FACING ? NORMAL : mix(NORMAL, -NORMAL, 0.0));
}
