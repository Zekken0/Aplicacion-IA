shader_type canvas_item;
// Panel de cristal: difumina lo que haya detrás y lo tiñe con el color del panel.
uniform sampler2D pantalla : hint_screen_texture, repeat_disable, filter_linear;
uniform float radio = 8.0;
uniform float opacidad = 0.3;
uniform float gris = 0.0;
uniform bool activo = true;

void fragment() {
	if (activo) {
		vec3 suma = texture(pantalla, SCREEN_UV).rgb;
		float peso = 1.0;
		for (int i = 0; i < 40; i++) {
			// Espiral de puntos repartidos por igual en un disco.
			float r = sqrt((float(i) + 0.5) / 40.0) * radio * 3.0;
			float a = float(i) * 2.39996;
			suma += texture(pantalla, SCREEN_UV + vec2(cos(a), sin(a)) * r * SCREEN_PIXEL_SIZE).rgb;
			peso += 1.0;
		}
		float cubre = clamp(COLOR.a / max(opacidad, 0.02), 0.0, 1.0);
		vec3 atras = suma / peso;
		atras = mix(atras, vec3(dot(atras, vec3(0.2126, 0.7152, 0.0722))), gris);
		COLOR = vec4(mix(atras, COLOR.rgb, COLOR.a), cubre);
	}
}
