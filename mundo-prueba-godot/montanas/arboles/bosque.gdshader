shader_type spatial;
render_mode cull_disabled;
// Bosque de las laderas: la imagen de lejos de cada árbol, repetida miles de veces.
uniform sampler2D dibujo : source_color, filter_linear_mipmap;
uniform vec3 tinte : source_color = vec3(1.0);
varying float tono;

void vertex() {
	vec3 sitio = MODEL_MATRIX[3].xyz;
	tono = 0.7 + 0.6 * fract(sin(dot(sitio.xz, vec2(12.9898, 78.233))) * 43758.5453);
}

void fragment() {
	vec4 c = texture(dibujo, UV);
	// la lámina que queda de canto no se dibuja: si no, se vería como una raya
	if (abs(dot(normalize(cross(dFdx(VERTEX), dFdy(VERTEX))), VIEW)) < 0.4) discard;
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz + VIEW * 0.45);
	ALBEDO = c.rgb * tinte * tono;
	ROUGHNESS = 1.0;
	SPECULAR = 0.05;
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = 0.35;
}
