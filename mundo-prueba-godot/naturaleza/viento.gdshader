shader_type spatial;
render_mode cull_back, depth_prepass_alpha;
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
varying float tono;

float onda(vec2 p) { return sin(p.x) * cos(p.y * 1.3 + 0.7 * p.x); }

void vertex() {
	vec3 raiz = MODEL_MATRIX[3].xyz;
	vec3 mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float k = clamp(VERTEX.y / altura, 0.0, 1.5);
	float fase = dot(mix(raiz.xz, mundo.xz, normal_suelo), vec2(0.17, 0.11));
	float racha = 0.6 + 0.4 * sin(TIME * 0.37 + fase * 0.5);
	vec3 mueve = vec3(sin(TIME * 1.3 + fase), 0.0, 0.6 * cos(TIME * 1.05 + fase * 1.3)) * vaiven * racha * k * k;
	mueve += vec3(sin(TIME * 5.1 + mundo.x * 3.1 + mundo.y * 2.0), sin(TIME * 4.3 + mundo.z * 2.7), cos(TIME * 4.7 + mundo.z * 3.3)) * aleteo * smoothstep(0.1, 0.5, k);
	VERTEX += transpose(mat3(MODEL_MATRIX)) * mueve / max(dot(MODEL_MATRIX[1].xyz, MODEL_MATRIX[1].xyz), 0.001);
	NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), normal_suelo));
	tono = 1.0 + variacion * (0.16 * onda(mundo.xz * 0.09) + 0.1 * onda(mundo.zx * 0.31));
}

void fragment() {
	vec4 c = texture(textura, UV);
	ALBEDO = c.rgb * COLOR.rgb * tono;
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = corte;
	ROUGHNESS = 0.9;
	SPECULAR = 0.1;
	BACKLIGHT = ALBEDO * translucidez;
}
