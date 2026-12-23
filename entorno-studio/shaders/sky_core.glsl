// ---- CIELO: dispersion atmosferica, nubes volumetricas, sol, luna y estrellas ----
// Distancias en kilometros. "sun" apunta HACIA el sol.
vec3 dir_from_angles(float elev_deg, float azim_deg) {
	float e = radians(elev_deg);
	float a = radians(azim_deg);
	return vec3(cos(e) * sin(a), sin(e), -cos(e) * cos(a));
}
// Densidades (rayleigh, mie, ozono) a una altura h
vec3 air_density(float h) {
	return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0));
}
vec3 air_extinction(vec3 depth) {
	return exp(-(vec3(0.0058, 0.0135, 0.0331) * rayleigh * depth.x
		+ gray3(0.0044 * mie * depth.y)
		+ vec3(0.00065, 0.00188, 0.00008) * ozone * depth.z));
}
float shell_distance(float h0, float up, float h1) {
	// distancia desde altura h0 hasta la capa a altura h1 (planeta de 6360 km)
	float r = 6360.0 + h0;
	float b = r * up;
	float c = (h1 - h0) * (12720.0 + h0 + h1);
	float disc = sqrt(max(b * b + c, 0.0));
	return b >= 0.0 ? c / max(b + disc, 0.001) : disc - b;
}
vec3 sun_transmittance(float h0, float up) {
	// el sol se apaga suavemente al cruzar el horizonte
	float vis = smoothstep(-0.06, 0.02, up);
	float u = max(up, 0.0);
	float len = shell_distance(h0, u, 60.0);
	vec3 depth = vec3(0.0, 0.0, 0.0);
	for (int i = 0; i < 6; i++) {
		// muestreo cuadratico: mas detalle cerca del suelo
		float a = float(i) / 6.0;
		float b = float(i + 1) / 6.0;
		float s = len * 0.5 * (a * a + b * b);
		float h = h0 + s * u + s * s / 12720.0;
		depth += air_density(h) * len * (b * b - a * a);
	}
	return air_extinction(depth) * vis;
}
vec3 scatter_sky(vec3 dir, vec3 sun) {
	float up = max(dir.y, 0.0);
	float len = shell_distance(0.0, up, 60.0);
	float mu = dot(dir, sun);
	float ph_r = 0.0597 * (1.0 + mu * mu);
	float g = mie_focus;
	float ph_m = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(max(1.0 + g * g - 2.0 * g * mu, 0.0001), 1.5));
	vec3 depth = vec3(0.0, 0.0, 0.0);
	vec3 sum_r = vec3(0.0, 0.0, 0.0);
	vec3 sum_m = vec3(0.0, 0.0, 0.0);
	for (int i = 0; i < 12; i++) {
		float a = float(i) / 12.0;
		float b = float(i + 1) / 12.0;
		float s = len * 0.5 * (a * a + b * b);
		float ds = len * (b * b - a * a);
		float h = up * s + s * s / 12720.0;
		vec3 dens = air_density(h) * ds;
		depth += dens * 0.5;
		// altura del sol vista desde ese punto (curvatura)
		float sun_up = sun.y + s * (dot(dir.xz, sun.xz)) / 6360.0;
		vec3 light = sun_transmittance(h, sun_up) * air_extinction(depth);
		sum_r += light * dens.x;
		sum_m += light * dens.y;
		depth += dens * 0.5;
	}
	vec3 beta = vec3(0.0058, 0.0135, 0.0331) * rayleigh;
	// el segundo termino aproxima la luz que rebota varias veces en el aire
	return sun_intensity * (sum_r * beta * (ph_r + 0.03) + sum_m * 0.004 * mie * (ph_m + 0.02));
}
float day_amount(vec3 sun) { return smoothstep(-0.12, 0.12, sun.y); }

vec3 painted_sky(vec3 dir, vec3 sun) {
	float up = sat1(dir.y);
	vec3 c = mix(horizon_color, zenith_color, pow(up, 0.55));
	float low = 1.0 - smoothstep(0.02, 0.45, abs(sun.y));
	float near_sun = 0.35 + 0.65 * pow(sat1(dot(dir, sun) * 0.5 + 0.5), 2.0);
	c = mix(c, sunset_color, low * near_sun * pow(1.0 - up, 3.0));
	return c * day_amount(sun);
}
vec3 night_sky(vec3 dir, vec3 sun, float time) {
	float dark = 1.0 - smoothstep(-0.18, 0.05, sun.y);
	float up = sat1(dir.y);
	vec3 c = night_color * (0.35 + 0.65 * pow(1.0 - up, 2.0)) * 0.4;
	// estrellas: una por celda de una rejilla 3D sobre la esfera
	vec3 p = dir * 140.0;
	vec3 id = floor(p);
	float h = hash31(id);
	vec3 off = vec3(hash31(id + gray3(7.0)), hash31(id + gray3(13.0)), hash31(id + gray3(29.0)));
	float dist = length(fract(p) - (off * 0.6 + gray3(0.2)));
	float star = step(1.0 - star_density * 0.03, h) * (1.0 - smoothstep(0.02, 0.16, dist));
	star *= 1.0 - star_twinkle * (0.5 + 0.5 * sin(time * (2.0 + 5.0 * off.x) + off.y * 40.0));
	c += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.65), off.z) * star * star_brightness * smoothstep(0.0, 0.2, dir.y);
	// via lactea
	float band = 1.0 - abs(dot(dir, normalize(vec3(0.6, 0.35, -0.7)))) * 2.6;
	if (band > 0.0) {
		float neb = fbm3(dir * 5.0) * fbm3(dir * 11.0 + gray3(5.0));
		c += milky_way * band * band * neb * mix(night_color, vec3(0.8, 0.75, 1.0), 0.6) * 0.25 * up;
	}
	return c * dark;
}
vec3 sky_background(vec3 dir, vec3 sun, float time) {
	vec3 d = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z));
	vec3 c = scatter_sky(d, sun);
	c = mix(c, painted_sky(d, sun), sky_stylize);
	c = mix(gray3(luma(c)), c, sky_saturation) * sky_tint;
	c += night_sky(d, sun, time);
	// bruma del horizonte
	vec3 haze = haze_color * (0.03 + 0.97 * day_amount(sun));
	c = mix(c, haze, haze_amount * exp(-d.y * 9.0));
	// suelo por debajo del horizonte
	vec3 ground = ground_color * (0.02 + 0.6 * day_amount(sun));
	return mix(ground, c, smoothstep(-0.12 - 0.3 * haze_amount, 0.0, dir.y));
}
vec3 sky_discs(vec3 dir, vec3 sun) {
	if (dir.y < -0.02) { return vec3(0.0, 0.0, 0.0); }
	vec3 c = vec3(0.0, 0.0, 0.0);
	float ang = acos(clamp(dot(dir, sun), -1.0, 1.0));
	float r = radians(sun_size) * 0.5;
	vec3 tint = sun_color * sun_transmittance(0.0, sun.y);
	float disc = 1.0 - smoothstep(r * 0.92, r * 1.05, ang);
	c += tint * disc * 25.0;
	c += tint * sun_halo * 0.35 * exp(-ang / (r * 3.0 + 0.02));
	// luna con fase simple y manchas
	vec3 m = dir_from_angles(moon_elevation, moon_azimuth);
	float mr = radians(moon_size) * 0.5;
	float md = acos(clamp(dot(dir, m), -1.0, 1.0));
	if (md < mr && m.y > -0.05) {
		vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), m));
		vec3 top = cross(m, side);
		vec2 q = vec2(dot(dir, side), dot(dir, top)) / sin(mr);
		float z = sqrt(max(1.0 - dot(q, q), 0.0));
		float ph = radians(moon_phase * 180.0);
		float lit = smoothstep(-0.05, 0.15, q.x * sin(ph) + z * cos(ph));
		float spots = 0.65 + 0.35 * smoothstep(0.3, 0.6, fbm2(q * 2.5 + vec2(4.0, 4.0)));
		c += moon_color * lit * spots * (1.0 - smoothstep(0.92, 1.0, md / mr)) * mix(1.6, 0.25, day_amount(sun));
	}
	return c;
}
float cloud_density_at(vec3 p, float h, float time, float want_detail) {
	float profile = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.35, 1.0, h));
	if (profile <= 0.0) { return 0.0; }
	float a = radians(cloud_direction);
	vec3 wind = vec3(sin(a), 0.0, -cos(a)) * time * cloud_speed * 0.02;
	vec3 q = (p + wind) * (0.9 / cloud_scale);
	float n = fbm3(q);
	float big = noise2(q.xz * 0.23 + vec2(17.0, 3.0));
	float thr = mix(0.86, 0.22, cloud_cover) + (0.5 - big) * 0.35;
	float d = n - thr - (1.0 - profile) * 0.32;
	if (d <= 0.0) { return 0.0; }
	if (want_detail > 0.5) {
		d -= cloud_detail * 0.42 * fbm3(q * 4.3 + vec3(0.0, -time * cloud_speed * 0.01, 0.0)) * (1.0 - sat1(d * 2.0));
	}
	return sat1(d * mix(12.0, 3.0, cloud_softness)) * cloud_density;
}
// Devuelve color premultiplicado + opacidad
vec4 sky_clouds(vec3 dir, vec3 sun, float time, float dither, int steps) {
	vec4 result = vec4(0.0, 0.0, 0.0, 0.0);
	if (dir.y < 0.005) { return result; }
	vec3 sunlight = sun_transmittance(cloud_height, sun.y + 0.03) * sun_color;
	float day = day_amount(sun);
	vec3 moonlight = moon_color * 0.09 * (1.0 - day);
	vec3 ambient = mix(cloud_shadow_color, scatter_sky(normalize(vec3(dir.x, 0.6, dir.z)), sun) * 1.6, 0.35 * (1.0 - sky_stylize));
	ambient = ambient * (0.03 + 0.95 * day) + moonlight * 0.4;
	float mu = dot(dir, sun);
	float phase = 0.75 + 1.8 * pow(sat1(mu), 12.0) * cloud_silver + 0.35 * pow(sat1(mu), 2.0);
	if (cloud_cover > 0.001) {
		float t0 = shell_distance(0.0, dir.y, cloud_height);
		float t1 = shell_distance(0.0, dir.y, cloud_height + cloud_thickness);
		float len = min(t1 - t0, 9.0 * cloud_thickness);
		float ds = len / float(steps);
		float t = t0 + ds * dither;
		float trans = 1.0;
		vec3 col = vec3(0.0, 0.0, 0.0);
		for (int i = 0; i < 96; i++) {
			if (i >= steps || trans < 0.02) { break; }
			vec3 p = dir * t;
			float h = (p.y + dot(p.xz, p.xz) / 12720.0 - cloud_height) / cloud_thickness;
			float d = cloud_density_at(p, h, time, 1.0);
			if (d > 0.001) {
				// cuanta nube hay entre este punto y el sol
				float od = 0.0;
				vec3 ls = normalize(vec3(sun.x, max(sun.y, 0.12), sun.z)) * cloud_thickness * 0.16;
				for (int j = 1; j <= 3; j++) {
					float k = float(j) * float(j) * 0.5;
					od += cloud_density_at(p + ls * k, h + ls.y * k / cloud_thickness, time, 0.0) * float(j);
				}
				od *= cloud_thickness * 0.16 * 7.0;
				float beer = exp(-od) * 0.75 + exp(-od * 0.25) * 0.25;
				if (cloud_bands > 0.5) {
					beer = mix(beer, (floor(beer * cloud_bands) + smoothstep(0.35, 0.65, fract(beer * cloud_bands))) / cloud_bands, 0.85);
				}
				vec3 lit = cloud_color * (sunlight * beer * phase * 1.15 + ambient * (0.55 + 0.45 * h) + moonlight * beer);
				float a = 1.0 - exp(-d * ds * 9.0);
				col += lit * a * trans;
				trans *= 1.0 - a;
			}
			t += ds;
		}
		float fade = exp(-t0 * 0.022) * smoothstep(0.005, 0.07, dir.y);
		result = vec4(col * fade, (1.0 - trans) * fade);
	}
	if (cirrus_amount > 0.001) {
		float tc = shell_distance(0.0, dir.y, 8.0);
		vec2 q = dir.xz * tc * 0.12 + vec2(time * cloud_speed * 0.0015, 0.0);
		float w = fbm2(q * 0.8);
		float n = fbm2(vec2(q.x * 0.7 + w * 2.0, q.y * 3.2 + w));
		float a = smoothstep(0.48, 0.95, n + w * 0.25) * cirrus_amount * smoothstep(0.02, 0.25, dir.y);
		vec3 c = cloud_color * (sunlight * (0.6 + 0.4 * phase) + ambient * 0.5);
		result += vec4(c * a, a) * (1.0 - result.w);
	}
	return result;
}
