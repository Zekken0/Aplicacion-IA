shader_type spatial;
render_mode cull_back, depth_draw_opaque;
// Árboles y plantas de GeneradorArboles: atlas + color de vértice, viento y luz a través de las hojas.
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic;
uniform float corte : hint_range(0.0, 1.0) = 0.4;
/** Metros que se desplaza la punta. */
uniform float vaiven = 0.12;
/** Temblor de las hojas, en metros. */
uniform float aleteo = 0.02;
/** Altura a la que el vaivén es completo. */
uniform float altura = 6.0;
uniform float translucidez : hint_range(0.0, 1.0) = 0.35;
/** 1 = se ilumina como el suelo (césped); 0 = con sus propias normales. */
uniform float normal_suelo : hint_range(0.0, 1.0) = 0.0;
/** Manchas de tono claras y oscuras repartidas por el prado. */
uniform float variacion : hint_range(0.0, 1.0) = 0.0;
/** Aparece entre x e y metros y se va entre z y w, punto a punto: así no salta de golpe al cambiar de detalle. */
uniform vec4 distancias = vec4(-2.0, -1.0, 100000.0, 100001.0);
varying float tono;
varying flat vec2 mezcla;

float onda(vec2 p) { return sin(p.x) * cos(p.y * 1.3 + 0.7 * p.x); }

void vertex() {
	vec3 raiz = MODEL_MATRIX[3].xyz;
	float lejos = distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, raiz);
	mezcla = clamp(vec2((lejos - distancias.x) / (distancias.y - distancias.x), (distancias.w - lejos) / (distancias.w - distancias.z)), 0.0, 1.0);
	vec3 mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float k = clamp(VERTEX.y / altura, 0.0, 1.5);
	float fase = dot(mix(raiz.xz, mundo.xz, normal_suelo), vec2(0.17, 0.11));
	float racha = 0.6 + 0.4 * sin(TIME * 0.37 + fase * 0.5);
	vec3 mueve = vec3(sin(TIME * 1.3 + fase), 0.0, 0.6 * cos(TIME * 1.05 + fase * 1.3)) * vaiven * racha * k * k;
	mueve += vec3(sin(TIME * 5.1 + mundo.x * 3.1 + mundo.y * 2.0), sin(TIME * 4.3 + mundo.z * 2.7), cos(TIME * 4.7 + mundo.z * 3.3)) * aleteo * smoothstep(0.1, 0.5, k);
	VERTEX += transpose(mat3(MODEL_MATRIX)) * mueve / max(dot(MODEL_MATRIX[1].xyz, MODEL_MATRIX[1].xyz), 0.001);
	NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), normal_suelo));
	if (mezcla.x <= 0.0 || mezcla.y <= 0.0) VERTEX = vec3(0.0); // esta mata la dibuja otro nivel de detalle
	tono = 1.0 + variacion * (0.16 * onda(mundo.xz * 0.09) + 0.1 * onda(mundo.zx * 0.31));
}

void fragment() {
	// los puntos que deja un nivel los rellena el siguiente (como en GeneradorArboles 0.14)
	float punto = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
	if (punto >= mezcla.y || 1.0 - punto > mezcla.x) discard;
	vec4 c = texture(textura, UV);
	ALBEDO = c.rgb * COLOR.rgb * tono;
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = corte;
	ROUGHNESS = 0.9;
	SPECULAR = 0.1;
	BACKLIGHT = ALBEDO * translucidez;
}
