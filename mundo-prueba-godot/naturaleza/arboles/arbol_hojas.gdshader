shader_type spatial;
render_mode cull_disabled;
uniform sampler2D dibujo : source_color, filter_linear_mipmap, repeat_enable;
uniform float rugosidad = 0.9;
uniform float corte = 0.4;
uniform float claridad = 1.0; // añadido para este mundo: aclara las especies realistas, que de lejos se veían negras
uniform vec3 centro = vec3(0.0);

uniform vec4 distancias = vec4(-2.0, -1.0, 100000.0, 100001.0);
varying flat vec2 mezcla;

vec2 fundido(float lejos) {
	return clamp(vec2((lejos - distancias.x) / (distancias.y - distancias.x), (distancias.w - lejos) / (distancias.w - distancias.z)), 0.0, 1.0);
}

uniform vec3 viento_lento;
uniform vec3 viento_rapido;

// El viento se calcula aquí: sin animaciones, sin memoria extra y sin trabajo para el procesador.
void vertex() {
	mezcla = fundido(distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, (MODEL_MATRIX * vec4(centro, 1.0)).xyz));
	vec3 sitio = MODEL_MATRIX[3].xyz;
	float w = TIME * 1.5707963;
	float f = dot(VERTEX, vec3(0.5, 0.3, 0.4)) + dot(sitio.xz, vec2(0.23, 0.31)); // cada árbol a su aire
	vec3 mueve = viento_lento * (sin(w + f) * UV2.x) + viento_rapido * (sin(5.0 * w + 7.0 * f) * UV2.y);
	VERTEX += mueve * mat3(MODEL_MATRIX) / length(MODEL_MATRIX[0].xyz);
}

void fragment() {
	// Cambio suave: los puntos que deja una versión los rellena la siguiente.
	float punto = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
	if (punto >= mezcla.y || 1.0 - punto > mezcla.x) discard;
	vec3 color = COLOR.rgb;
	if (OUTPUT_IS_SRGB) color = pow(color, vec3(0.4545)); // el modo Compatibilidad trabaja en otra escala
	vec4 c = texture(dibujo, UV);
	ALBEDO = c.rgb * color * claridad;
	ROUGHNESS = rugosidad;
	BACKLIGHT = ALBEDO * 0.55; // añadido para este mundo: la luz atraviesa las hojas
	NORMAL = FRONT_FACING ? NORMAL : -NORMAL; // las dos caras con la misma luz
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = corte;
}
