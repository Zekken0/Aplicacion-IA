// ---- TERRENO: hierba, roca, nieve y arena segun pendiente y altura ----
vec3 terrain_color(vec3 p, vec3 n) {
	float v = fbm2(p.xz * 0.35);
	float fine = noise2(p.xz * 4.0) * 0.5 + noise2(p.xz * 11.0) * 0.5;
	vec3 grass = mix(vec3(0.075, 0.13, 0.03), vec3(0.17, 0.2, 0.06), v) * (0.75 + 0.5 * fine);
	float strata = noise2(vec2(p.y * 2.2 + v * 2.0, p.x * 0.15 + p.z * 0.15));
	vec3 rock = mix(vec3(0.13, 0.115, 0.1), vec3(0.3, 0.27, 0.23), strata) * (0.8 + 0.4 * fine);
	float steep = smoothstep(0.18, 0.34, 1.0 - n.y + (v - 0.5) * 0.12);
	vec3 c = mix(grass, rock, steep);
	float snow = smoothstep(snow_line - 2.0, snow_line + 2.0, p.y + (v - 0.5) * 8.0) * (1.0 - smoothstep(0.25, 0.5, 1.0 - n.y));
	return mix(c, vec3(0.82, 0.86, 0.92), snow);
}
// Orillas: arena/barro mojado cerca del agua (wet 0..1)
vec3 terrain_wet(vec3 c, float wet, float fine) {
	vec3 sand = mix(vec3(0.2, 0.16, 0.1), vec3(0.3, 0.25, 0.17), fine);
	return mix(c, sand * 0.75, wet * 0.8);
}
