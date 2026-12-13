shader_type spatial;
// Animación procedural de las patas de la araña (el modelo no tiene esqueleto).
//
// Trabaja en el espacio local de la malla HuntsmanSpider: X = lados, -Y = delante,
// Z = arriba. Los vértices lejos del eje del cuerpo (|x| grande) son patas; cuanto más
// lejos, más se mueven (la cadera casi no, la punta sí).
// - gait_phase / gait_amount: paso alterno por parejas en diagonal (trote).
// - rear: levanta las patas delanteras (preparación del ataque).
// - curl: patas recogidas sobre el cuerpo (muerte).

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_disable;
uniform vec3 tint : source_color = vec3(0.92, 0.88, 0.84);
uniform float gait_phase = 0.0;
uniform float gait_amount = 0.0;
uniform float rear = 0.0;
uniform float curl = 0.0;
uniform float flash = 0.0;
uniform vec3 flash_color : source_color = vec3(1.0, 0.25, 0.15);

const float BODY_HALF = 0.0034;  // mitad del ancho del cuerpo
const float LEG_END = 0.0095;    // punta de las patas
const float SPLIT_Y = 0.0004;    // por delante de esto, patas delanteras

void vertex() {
	vec3 v = VERTEX;
	float w = smoothstep(BODY_HALF, LEG_END, abs(v.x));
	if (w > 0.0) {
		float right = step(0.0, v.x);
		float front = 1.0 - step(SPLIT_Y, v.y);
		// Parejas diagonales: (izq-delante + der-detrás) y (der-delante + izq-detrás).
		float pair = abs(right - front) * 3.14159;
		float ph = gait_phase + pair;
		v.z += w * gait_amount * max(sin(ph), 0.0) * 0.0024;
		v.y -= w * gait_amount * cos(ph) * 0.0016;
		// Ataque: las delanteras suben y se adelantan.
		v.z += w * rear * front * 0.005;
		v.y -= w * rear * front * 0.0018;
		// Muerte: patas encogidas.
		v.x = mix(v.x, v.x * 0.4, curl * w);
		v.z += curl * w * 0.0045;
	}
	VERTEX = v;
}

void fragment() {
	vec3 c = texture(albedo_tex, UV).rgb * tint;
	ALBEDO = mix(c, flash_color, flash * 0.45);
	EMISSION = flash_color * flash * 0.25;
	ROUGHNESS = 0.8;
	SPECULAR = 0.3;
}
