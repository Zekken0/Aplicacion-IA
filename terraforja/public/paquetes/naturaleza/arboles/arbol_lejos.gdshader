shader_type spatial;
// Imagen que sustituye al árbol cuando está muy lejos.
uniform sampler2D dibujo : source_color, filter_linear_mipmap;
uniform vec3 tinte : source_color = vec3(1.0);
uniform vec3 centro = vec3(0.0);

uniform vec4 distancias = vec4(-2.0, -1.0, 100000.0, 100001.0);
varying flat vec2 mezcla;

vec2 fundido(float lejos) {
	return clamp(vec2((lejos - distancias.x) / (distancias.y - distancias.x), (distancias.w - lejos) / (distancias.w - distancias.z)), 0.0, 1.0);
}

void vertex() {
	mezcla = fundido(distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, (MODEL_MATRIX * vec4(centro, 1.0)).xyz));
}

void fragment() {
	// Cambio suave: los puntos que deja una versión los rellena la siguiente.
	float punto = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
	if (punto >= mezcla.y || 1.0 - punto > mezcla.x) discard;
	vec4 c = texture(dibujo, UV);
	ALBEDO = c.rgb * tinte;
	ROUGHNESS = 0.9;
	BACKLIGHT = ALBEDO * 0.55; // añadido para este mundo: la luz atraviesa las hojas
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = 0.4;
}
