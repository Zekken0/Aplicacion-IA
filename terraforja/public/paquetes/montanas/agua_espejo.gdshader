shader_type spatial;
// Agua tranquila que refleja las montañas y el cielo.
uniform sampler2D pantalla : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D profundidad : hint_depth_texture, filter_nearest, repeat_disable;
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
uniform vec3 color : source_color = vec3(0.05, 0.22, 0.27);
/** 0 = espejo perfecto. */
uniform float ondas : hint_range(0.0, 1.0) = 0.06;
/** Metros hasta los que se ve el fondo. */
uniform float transparencia = 3.0;
varying vec3 mundo;

float fondo_en(vec2 uv, mat4 ip) { vec4 p = ip * vec4(uv * 2.0 - 1.0, texture(profundidad, uv).r, 1.0); return p.z / p.w; }

void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	float e = 0.12;
	vec2 a = mundo.xz * 0.02 + TIME * 0.006, b = mundo.zx * vec2(0.05, 0.031) - TIME * 0.009;
	float o = texture(ruido, a).r + 0.5 * texture(ruido, b).r;
	vec2 g = vec2(texture(ruido, a + vec2(0.02 * e, 0.0) * 8.0).r + 0.5 * texture(ruido, b + vec2(0.0, 0.031 * e) * 8.0).r - o, texture(ruido, a + vec2(0.0, 0.02 * e) * 8.0).r + 0.5 * texture(ruido, b + vec2(0.05 * e, 0.0) * 8.0).r - o);
	g *= ondas * 3.0 / (1.0 + length(VERTEX) * 0.012); // de lejos, más liso
	vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	vec3 r = reflect(-VIEW, NORMAL);
	float fresnel = mix(0.06, 1.0, pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.2));
	// sigue el rayo reflejado hasta que choca con algo de la pantalla
	float paso = 0.6, visto = 0.0; vec3 p = VERTEX, antes; vec2 uv = SCREEN_UV;
	for (int i = 0; i < 44; i++) {
		antes = p; p += r * paso; paso *= 1.17;
		vec4 q = PROJECTION_MATRIX * vec4(p, 1.0); uv = q.xy / q.w * 0.5 + 0.5;
		if (q.w <= 0.0 || uv.y < 0.0 || uv.y > 1.0) break;
		uv.x = clamp(uv.x, 0.002, 0.998); // a los lados repite el borde, para no cortar el reflejo
		float f = fondo_en(uv, INV_PROJECTION_MATRIX);
		if (f > p.z && f < p.z + paso * 3.0 + 4.0) {
			for (int k = 0; k < 5; k++) { // afina el punto de choque
				vec3 m = (antes + p) * 0.5; q = PROJECTION_MATRIX * vec4(m, 1.0); uv = q.xy / q.w * 0.5 + 0.5; uv.x = clamp(uv.x, 0.002, 0.998);
				if (fondo_en(uv, INV_PROJECTION_MATRIX) > m.z) p = m; else antes = m;
			}
			visto = smoothstep(0.0, 0.06, uv.y) * smoothstep(0.0, 0.06, 1.0 - uv.y);
			break;
		}
	}
	float hondo = max(VERTEX.z - fondo_en(SCREEN_UV, INV_PROJECTION_MATRIX), 0.0);
	float claro = exp(-hondo / transparencia);
	EMISSION = texture(pantalla, uv).rgb * visto * fresnel * 0.92 + texture(pantalla, SCREEN_UV).rgb * claro * (1.0 - fresnel);
	ALBEDO = color * (1.0 - fresnel) * (1.0 - claro);
	SPECULAR = 0.5 * (1.0 - visto);
	ROUGHNESS = 0.04;
}
