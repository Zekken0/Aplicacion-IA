// Fondo del menú: la escena del juego desenfocada, apagada y oscurecida,
// con viñeta. Así el menú se lee bien sin perder de vista dónde estás.
shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform float blur_lod = 3.0;
uniform vec3 tint : source_color = vec3(0.05, 0.043, 0.036);
uniform float darkness = 0.7;
uniform float saturation = 0.35;

void fragment() {
	vec3 c = textureLod(screen_tex, SCREEN_UV, blur_lod).rgb;
	float l = dot(c, vec3(0.3, 0.59, 0.11));
	c = mix(vec3(l), c, saturation);
	c = mix(c, tint, darkness);
	float v = smoothstep(0.95, 0.25, length(UV - 0.5));
	c *= mix(0.45, 1.0, v);
	COLOR = vec4(c, 1.0);
}
