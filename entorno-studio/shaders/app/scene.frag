//@use light
// Escenario de prueba. v_col.a: 0 = arena, 1 = roca, 2 = objeto liso, 3 = madera
in vec3 v_world, v_local, v_nrm; in vec4 v_col; out vec4 color;
void main() {
	vec3 n = normalize(v_nrm), alb = v_col.rgb; float k = v_col.a;
	if (k < 0.5) {
		float r = sin(v_world.x * 5.0 + v_world.z * 2.0 + noise2(v_world.xz * 0.7) * 7.0);
		alb *= 0.86 + 0.2 * noise2(v_world.xz * 14.0) + 0.05 * r;
		n = normalize(n + vec3(cos(v_world.x * 5.0 + v_world.z * 2.0 + noise2(v_world.xz * 0.7) * 7.0) * 0.12, 0.0, 0.0));
		alb *= mix(0.62, 1.0, smoothstep(0.02, 0.45, v_world.y));   // arena mojada
	} else if (k < 1.5) {
		float f = fbm3(v_local * 1.6); alb *= 0.6 + 0.8 * f;
		n = normalize(n + (vec3(noise3(v_local * 5.0), noise3(v_local * 5.0 + 9.0), noise3(v_local * 5.0 + 17.0)) - 0.5) * 0.7);
		alb = mix(alb, vec3(0.09, 0.14, 0.05), smoothstep(0.45, 0.9, n.y) * smoothstep(0.5, 0.0, abs(v_world.y + 0.1)) * 0.7);
	} else if (k > 2.5) alb *= 0.7 + 0.5 * noise2(vec2(v_local.y * 1.5 + v_local.x * 14.0, v_local.z * 14.0));
	vec3 c = alb * (max(dot(n, u_sun), 0.0) * shadow_at(v_world, normalize(v_nrm)) * u_light + ambient_light(n));
	if (k > 1.5 && k < 2.5) c += env(reflect(normalize(v_world - u_eye), n), 2.0) * 0.05;
	color = vec4(apply_fog(c, v_world), 1.0);
}
