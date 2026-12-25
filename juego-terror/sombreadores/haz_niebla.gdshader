shader_type fog;
// Bancos de niebla pegados al suelo.
uniform float densidad = 0.35;
uniform vec3 color : source_color = vec3(0.36, 0.40, 0.42);
uniform sampler3D nubes : repeat_enable;
void fog() {
	float n = texture(nubes, WORLD_POSITION * vec3(0.035, 0.09, 0.035) + vec3(TIME * 0.006, 0.0, TIME * 0.004)).r;
	float alto = smoothstep(1.0, 0.1, UVW.y * 1.0) * smoothstep(0.0, 0.05, UVW.y);
	float lado = smoothstep(0.0, 0.12, UVW.x) * smoothstep(1.0, 0.88, UVW.x) * smoothstep(0.0, 0.12, UVW.z) * smoothstep(1.0, 0.88, UVW.z);
	DENSITY = densidad * smoothstep(0.42, 0.78, n) * alto * lado;
	ALBEDO = color;
}
