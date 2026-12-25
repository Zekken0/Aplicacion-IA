shader_type spatial;
// Para modelos CON textura. Basado en "BoTW Toon Shader" de NekotoArts (CC0, godotshaders.com),
// convertido a Godot 4. Cambios: una sola luz direccional pone la sombra y el borde (con varias luces
// se sumaban), el albedo se aplica una vez y, sin textura de pinceladas, usa las de Entorno Studio.
uniform sampler2D albedo_texture : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 tint : source_color = vec3(1.0);
uniform float metallic : hint_range(0.0, 1.0) = 0.0;

group_uniforms Sombra;
uniform vec3 light_tint : source_color = vec3(1.0);
uniform vec3 shadow_color : source_color = vec3(0.32, 0.34, 0.55);
uniform float shadow_size : hint_range(-1.0, 1.0) = 0.045;
uniform float shadow_blend : hint_range(0.001, 1.0) = 0.03;

group_uniforms Pinceladas;
/** Textura de normales o de ruido que rompe el borde de la sombra. */
uniform sampler2D normal_map : filter_linear_mipmap, repeat_enable;
uniform float brush_amount : hint_range(0.0, 2.0) = 0.6;
uniform float brush_tiling = 1.0;
uniform float time_scale = 0.02;
/** Luz extra desde la cámara: lo que miras queda menos en sombra. */
uniform float view_light : hint_range(0.0, 1.5) = 0.4;

group_uniforms Borde;
uniform vec3 rimlight_color : source_color = vec3(1.0, 0.95, 0.8);
uniform float rimlight_strength : hint_range(0.0, 4.0) = 0.5;
uniform float rimlight_size : hint_range(0.0, 1.0) = 0.7;
uniform float rimlight_blend : hint_range(0.001, 1.0) = 0.02;

void fragment() {
	ALBEDO = texture(albedo_texture, UV).rgb * tint;
	METALLIC = metallic;
	ROUGHNESS = 1.0;
	SPECULAR = 0.0;
}

void light() {
	vec3 paint = texture(normal_map, UV * brush_tiling + TIME * time_scale).rgb - vec3(0.5);
	vec3 n = NORMAL - paint * 2.0 * brush_amount + VIEW * view_light;
	float lit = smoothstep(shadow_size, shadow_size + shadow_blend, dot(n, LIGHT)) * ATTENUATION;
	vec3 rgb = LIGHT_COLOR / PI;
	if (LIGHT_IS_DIRECTIONAL) {
		float edge = 1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0);
		DIFFUSE_LIGHT += mix(shadow_color, light_tint, lit) * rgb;
		DIFFUSE_LIGHT += smoothstep(rimlight_size, rimlight_size + rimlight_blend, edge) * rimlight_color * rimlight_strength;
	} else {
		DIFFUSE_LIGHT += light_tint * lit * rgb;
	}
}
