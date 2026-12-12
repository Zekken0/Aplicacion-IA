// Suelo del bosque: musgo oscuro, hierba seca, tierra en caminos y roca en pendientes.
// Sin texturas externas: todo sale de una textura de ruido y del color de vértice
// (R = camino, G = claro) que escribe ForestGenerator.
shader_type spatial;
render_mode diffuse_lambert, specular_disabled;

uniform sampler2D noise_texture : filter_linear_mipmap, repeat_enable;
uniform vec4 moss_color : source_color = vec4(0.12, 0.145, 0.085, 1.0);
uniform vec4 dry_color : source_color = vec4(0.2, 0.185, 0.115, 1.0);
uniform vec4 dirt_color : source_color = vec4(0.15, 0.12, 0.085, 1.0);
uniform vec4 rock_color : source_color = vec4(0.17, 0.17, 0.165, 1.0);
// Escalas del ruido (repeticiones por metro).
uniform float macro_scale = 0.012;
uniform float detail_scale = 0.35;
// Pendiente (1 - normal.y) a partir de la que aparece la roca.
uniform float rock_slope = 0.28;

varying vec3 world_pos;
varying vec3 world_normal;

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	world_normal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	float macro = texture(noise_texture, world_pos.xz * macro_scale).r;
	float detail = texture(noise_texture, world_pos.xz * detail_scale).r;
	float fine = texture(noise_texture, world_pos.xz * detail_scale * 4.3).r;

	vec3 ground = mix(moss_color.rgb, dry_color.rgb, smoothstep(0.35, 0.75, macro + (detail - 0.5) * 0.35));
	// Camino de tierra con bordes irregulares.
	float path = smoothstep(0.35, 0.75, COLOR.r + (detail - 0.5) * 0.5);
	ground = mix(ground, dirt_color.rgb * (0.85 + fine * 0.3), path);
	// Roca en las pendientes fuertes.
	float slope = 1.0 - world_normal.y;
	float rock = smoothstep(rock_slope, rock_slope + 0.12, slope + (detail - 0.5) * 0.12);
	ground = mix(ground, rock_color.rgb * (0.8 + fine * 0.4), rock);

	ALBEDO = ground * (0.8 + detail * 0.25 + fine * 0.15);
	ROUGHNESS = 1.0;
}
