shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
// Gotas que saltan cuando algo cae al agua. Todo se calcula aquí a partir de "drops": no hay partículas que configurar.
uniform float tiempo = 0.0;
uniform vec3 sol_dir = vec3(@SUN_DIR@);
uniform vec3 sol_luz = vec3(@SUN_LIGHT@);
uniform vec3 ambiente = vec3(@AMBIENT@);
uniform vec4 drops[16];
@UNIFORMS@
@CODE@
varying vec2 esquina;

void vertex() {
	esquina = VERTEX.xy;
	vec3 w = splash_corner(VERTEX, CAMERA_POSITION_WORLD, tiempo);
	VERTEX = (inverse(MODEL_MATRIX) * vec4(w, 1.0)).xyz;
}

void fragment() {
	vec2 s = splash_shape(esquina);
	if (s.x < 0.01) {
		discard;
	}
	ALBEDO = foam_color * (sol_luz * 0.45 * (0.6 + 0.4 * esquina.y) + ambiente) + sol_luz * s.y + glow_color * glow_strength * 0.5;
	ALPHA = s.x;
}
