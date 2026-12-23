// ---- AGUA ----
// flow = velocidad (m/s) en XZ, foam = espuma simulada (0..1), depth = profundidad (m)
float water_wave(vec2 p, float depth, float time) {
	float k = 6.2831 / wave_length;
	float w = sin(dot(p, vec2(0.8, 0.6)) * k + time * wave_speed)
		+ 0.6 * sin(dot(p, vec2(-0.5, 0.86)) * k * 1.7 + time * wave_speed * 1.3)
		+ 0.35 * sin(dot(p, vec2(0.95, -0.3)) * k * 2.9 + time * wave_speed * 1.9);
	return w * 0.5 * wave_height * smoothstep(0.1, 1.5, depth);
}
float water_fall(vec3 n) { return smoothstep(fall_slope, fall_slope + 0.25, 1.0 - n.y); }

float ripple_field(vec2 p, float time) {
	return noise2(p + vec2(time * 0.35, time * 0.2)) + 0.5 * noise2(p * 2.3 - vec2(time * 0.3, -time * 0.5));
}
// El truco del "flow map": dos copias de la textura arrastradas por la corriente que se
// turnan; cuando una se ha estirado demasiado, se funde con la otra y vuelve a empezar.
float ripple_flow(vec2 p, vec2 flow, float time) {
	float c = time * 0.45 + noise2(p * 0.12) ;
	float a = fract(c);
	float b = fract(c + 0.5);
	vec2 pa = (p - flow * flow_speed * (a - 0.5) * 1.6) * ripple_scale;
	vec2 pb = (p - flow * flow_speed * (b - 0.5) * 1.6) * ripple_scale + vec2(37.2, 11.7);
	return mix(ripple_field(pa, time), ripple_field(pb, time), abs(a * 2.0 - 1.0));
}
// Chorros verticales de cascada, proyectados desde los lados para que no se estiren
float fall_streaks(vec3 p, vec3 n, float time) {
	float y = p.y * 0.22 + time * fall_speed * 0.35;
	float fx = noise2(vec2(p.x * 3.0 * ripple_scale, y)) * 0.6 + noise2(vec2(p.x * 7.0 * ripple_scale, y * 2.3)) * 0.4;
	float fz = noise2(vec2(p.z * 3.0 * ripple_scale, y)) * 0.6 + noise2(vec2(p.z * 7.0 * ripple_scale, y * 2.3)) * 0.4;
	float w = abs(n.x) / (abs(n.x) + abs(n.z) + 0.0001);
	return mix(fx, fz, smoothstep(0.3, 0.7, w));
}
vec3 water_normal(vec3 p, vec3 n, vec2 flow, float depth, float time) {
	float e = 0.06 / ripple_scale;
	float h = ripple_flow(p.xz, flow, time);
	float hx = ripple_flow(p.xz + vec2(e, 0.0), flow, time);
	float hz = ripple_flow(p.xz + vec2(0.0, e), flow, time);
	float energy = ripple_strength * (0.35 + 0.65 * sat1(length(flow) * 0.6));
	vec3 g = vec3(hx - h, 0.0, hz - h) / e * energy * 0.09 / ripple_scale;
	float we = 0.15;
	float w0 = water_wave(p.xz, depth, time);
	g += vec3(water_wave(p.xz + vec2(we, 0.0), depth, time) - w0, 0.0, water_wave(p.xz + vec2(0.0, we), depth, time) - w0) / we;
	return normalize(n - g * (1.0 - water_fall(n) * 0.7));
}
// x = espuma final, y = cuanto es cascada
vec2 water_foam(vec3 p, vec3 n, vec2 flow, float foam, float depth, float time) {
	float fall = water_fall(n);
	float tex = ripple_flow(p.xz * foam_scale, flow * foam_scale, time) / 1.5;
	float shore = (1.0 - smoothstep(0.0, max(shore_foam, 0.001), depth)) * step(0.001, shore_foam);
	shore *= 0.6 + 0.4 * sin(depth * 25.0 - time * 2.0);
	float f = sat1(foam * foam_amount + shore * 0.55);
	float soft = mix(0.35, 0.05, water_stylize);
	float flat_foam = smoothstep(1.0 - f, 1.0 - f + soft, tex * 0.8 + 0.18) * smoothstep(0.0, 0.08, f);
	float s = fall_streaks(p, n, time);
	float fall_foam_v = smoothstep(1.0 - fall_foam - soft, 1.0 - fall_foam + soft, s) * 0.95;
	return vec2(sat1(mix(flat_foam, fall_foam_v, fall)), fall);
}
// Fraccion de luz del fondo que llega a la superficie
vec3 water_transmit(float path) {
	vec3 absorb = (vec3(1.0, 1.0, 1.0) - deep_color * 0.8) / max(clarity, 0.05);
	return exp(-absorb * path);
}
vec3 water_body(float path) {
	float k = 1.0 - exp(-path / max(clarity, 0.05));
	if (water_stylize > 0.01) {
		float q = floor(k * depth_steps + 0.5) / depth_steps;
		k = mix(k, q, water_stylize);
	}
	return mix(shallow_color, deep_color, k);
}
float water_fresnel(float ndv) { return 0.02 + 0.98 * pow(1.0 - sat1(ndv), 5.0); }
// Destellos del sol
float water_glint(vec3 n, vec3 l, vec3 v) {
	float ndh = max(dot(n, normalize(l + v)), 0.0);
	float real = pow(ndh, mix(900.0, 40.0, water_roughness)) * mix(14.0, 0.8, water_roughness);
	float toon = smoothstep(0.985, 0.99, ndh) * 1.5;
	return mix(real, toon, water_stylize) * sun_glints;
}
// Sombreado completo (vista previa y Unity). Devuelve color y opacidad.
vec4 water_shade(vec3 p, vec3 n, vec3 v, vec3 l, vec3 sun_rgb, vec3 ambient, vec3 mirror, vec3 nn, vec2 flow, float foam, float depth, float time) {
	vec2 fm = water_foam(p, n, flow, foam, depth, time);
	float ndv = max(dot(nn, v), 0.0);
	float path = depth / max(ndv, 0.35);
	float ndl = max(dot(nn, l), 0.0);
	vec3 light = sun_rgb * (0.25 + 0.75 * ndl) * 0.6 + ambient;
	vec3 trans = water_transmit(path);
	vec3 body = water_body(path) * light;
	float fr = water_fresnel(ndv) * reflection;
	float opac = max(1.0 - luma(trans), fm.y * 0.55);
	vec3 c = mix(body * opac, mirror, fr) + sun_rgb * water_glint(nn, l, v) * (1.0 - fm.x);
	float a = mix(opac, 1.0, fr);
	vec3 fc = foam_color * (sun_rgb * (0.35 + 0.65 * ndl) + ambient);
	c = mix(c, fc, fm.x);
	a = mix(a, 1.0, fm.x);
	return vec4(c, a) * smoothstep(0.0, 0.05, depth);
}
