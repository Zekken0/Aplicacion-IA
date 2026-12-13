// Textura proyectada en tres ejes del mundo (triplanar): sirve para mallas generadas
// por código sin UV (muro de la aldea, montaña y cueva). Al usar coordenadas del
// mundo, piezas contiguas encajan sin costuras aunque estén escaladas.
shader_type spatial;
render_mode diffuse_lambert, specular_disabled;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_enable;
// Repeticiones de la textura por metro.
uniform float tex_scale = 0.35;
// Zona de la textura que se usa (x, y, ancho, alto), por si es un atlas.
uniform vec4 uv_rect = vec4(0.0, 0.0, 1.0, 1.0);
uniform vec4 tint : source_color = vec4(1.0);
uniform float saturation : hint_range(0.0, 1.5) = 1.0;
// Cuánto se nota cada eje al mezclar (más alto = transiciones más duras).
uniform float blend_sharpness = 4.0;
// Musgo en las caras que miran hacia arriba (0 = nada).
uniform vec4 moss_color : source_color = vec4(0.14, 0.16, 0.09, 1.0);
uniform float moss_amount : hint_range(0.0, 1.0) = 0.0;
// Por debajo de esta altura (m) se oscurece hacia la profundidad (cuevas).
uniform float depth_start = 1000.0;
uniform float depth_darken : hint_range(0.0, 1.0) = 0.0;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform float noise_scale = 0.08;

varying vec3 world_pos;
varying vec3 world_normal;

vec3 sample_rect(vec2 uv) {
	vec2 f = fract(uv);
	return texture(albedo_tex, uv_rect.xy + f * uv_rect.zw).rgb;
}

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	world_normal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	vec3 w = pow(abs(world_normal), vec3(blend_sharpness));
	w /= (w.x + w.y + w.z);
	vec3 p = world_pos * tex_scale;
	vec3 c = sample_rect(p.zy) * w.x + sample_rect(p.xz) * w.y + sample_rect(p.xy) * w.z;
	float grey = dot(c, vec3(0.299, 0.587, 0.114));
	c = mix(vec3(grey), c, saturation) * tint.rgb;
	float n = texture(noise_tex, world_pos.xz * noise_scale + world_pos.y * 0.05).r;
	// Musgo irregular en lo que mira hacia arriba.
	float up = smoothstep(0.55, 0.85, world_normal.y) * smoothstep(0.35, 0.65, n);
	c = mix(c, moss_color.rgb * (0.8 + n * 0.4), up * moss_amount);
	// Más oscuro cuanto más hondo.
	float depth = clamp((depth_start - world_pos.y) / 10.0, 0.0, 1.0);
	c *= 1.0 - depth * depth_darken;
	c *= 0.85 + n * 0.3;
	ALBEDO = c;
	ROUGHNESS = 0.95;
}
