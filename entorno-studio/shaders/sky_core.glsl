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
		c += moon_color * lit * spots * (1.0 - smoothstep(0.92, 1.0, md / mr)) * mix(1.6, 0.06, day_amount(sun));
	}
	return c;
}
// Ruido 3D guardado en una imagen 2D: 128 cortes en 16x8. "p" se repite cada 1 unidad.
vec3 cloud_noise3(vec3 p) {
	vec3 q = fract(p) * 128.0;
	float z = q.z - 0.5;
	float z0 = floor(z);
	float f = z - z0;
	z0 = z0 < 0.0 ? 127.0 : z0;
	float z1 = z0 > 126.5 ? 0.0 : z0 + 1.0;
	vec2 a = vec2(z0 - 16.0 * floor(z0 / 16.0), floor(z0 / 16.0));
	vec2 b = vec2(z1 - 16.0 * floor(z1 / 16.0), floor(z1 / 16.0));
	vec2 size = vec2(2080.0, 1040.0);
	return mix(cloud_tap((a * 130.0 + q.xy + vec2(1.0, 1.0)) / size).rgb, cloud_tap((b * 130.0 + q.xy + vec2(1.0, 1.0)) / size).rgb, f);
}
vec3 cloud_wind(float time) {
	float a = radians(cloud_direction);
	return vec3(sin(a), 0.0, -cos(a)) * time * cloud_speed * 0.04;
}
// h = altura dentro de la capa (0 base, 1 techo). Donde hay mas nube, la torre crece mas.
// clearing: 1 = respeta el claro sobre la camara
float cloud_density_at(vec3 p, float h, float time, float fine, float clearing) {
	if (h <= 0.0 || h >= 1.0) { return 0.0; }
	vec3 w = p + cloud_wind(time);
	vec3 bend = cloud_noise3(w / (cloud_scale * 7.0));
	vec2 m = w.xz / cloud_scale + (bend.xy - vec2(0.5, 0.5)) * 1.1;   // sin esto las siluetas salen rectas
	float cov = noise2(m * 0.42 + vec2(17.0, 3.0)) * 0.62 + noise2(m * 1.1 + vec2(3.0, 41.0)) * 0.38;
	float lo = 1.0 - cloud_cover * 1.15;
	float cell = smoothstep(lo - 0.05, lo + 0.42, cov);
	// claro sobre la camara: las nubes se levantan a lo lejos
	if (cloud_clearing > 0.05 && clearing > 0.5) { cell *= smoothstep(cloud_clearing * 0.55, cloud_clearing * 1.25, length(p.xz)); }
	if (cell <= 0.0) { return 0.0; }
	float top = mix(0.22, 1.0, cell * (1.0 - cloud_flat) + cloud_flat * 0.15);
	float x = h / top;
	if (x >= 1.0) { return 0.0; }
	float profile = smoothstep(0.0, 0.1 * top, h) * sqrt(max(1.0 - x * x, 0.0));
	vec3 q = w / (cloud_scale * 3.4);
	q.y -= time * cloud_evolve * 0.0012;   // al subir por el ruido, la nube cambia de forma
	float shape = cloud_noise3(q).x;
	float d = shape - (1.0 - profile * (0.35 + 0.65 * cell)) * 0.92;
	if (d <= 0.0) { return 0.0; }
	if (fine > 0.5) {
		vec3 e = cloud_noise3(q * 3.7 + vec3(0.0, -time * cloud_evolve * 0.002, 0.3));
		vec3 e2 = cloud_noise3(q * 11.3 + vec3(0.4, 0.1, 0.0));
		// abajo se deshilacha, arriba burbujea
		float bite = 1.0 - mix(e.y * 0.68 + e2.y * 0.32, 1.0 - e.y, 0.35 * (1.0 - smoothstep(0.0, 0.25, h)));
		d -= cloud_detail * 0.4 * bite;
	}
	if (fine < -0.5) { return d * cloud_density; }   // sin endurecer: para sombras de borde suave
	return sat1(d * mix(26.0, 2.2, sqrt(cloud_softness))) * cloud_density;
}
vec3 side_tint(vec3 c, vec3 dir) {
	// degradado de un lado al otro del horizonte
	vec2 s = vec2(sin(radians(side_direction)), -cos(radians(side_direction)));
	float k = smoothstep(-0.75, 0.95, dot(normalize(dir.xz + vec2(0.0001, 0.0)), s) * sqrt(max(1.0 - dir.y * dir.y, 0.0)));
	return mix(c, side_color * (luma(c) / max(luma(side_color), 0.05)), k * side_amount);
}
// Fondo del cielo ya tenido, sin nubes
vec3 sky_back(vec3 dir, vec3 sun, float time) {
	return side_tint(sky_background(dir, sun, time), dir);
}
// Luz del sol que llega al suelo en el punto p (metros): 1 = despejado, 0 = tapado por una nube.
// Usa las mismas nubes que se ven en el cielo, siguiendo la direccion del sol.
float cloud_shadow_at(vec3 p, vec3 sun, float time) {
	if (cloud_shadow < 0.001 || sun.y < 0.02) { return 1.0; }
	vec3 q = p * 0.001 * cloud_shadow_zoom;
	vec3 slope = sun / max(sun.y, 0.12);
	float od = 0.0;
	for (int i = 0; i < 5; i++) {
		float h = (float(i) + 0.5) * 0.16;
		vec3 c = vec3(q.x, 0.0, q.z) + slope * (cloud_height + h * cloud_thickness);
		od += cloud_density_at(c, h, time, -1.0, 0.0);
	}
	return mix(1.0, exp(-od * od * 60.0 - od * 6.0), cloud_shadow * smoothstep(0.02, 0.15, sun.y));
}
// La sombra quita sobre todo luz directa y deja un tono frio
vec3 cloud_shade_tint(float lit) { return mix(vec3(0.3, 0.36, 0.46), vec3(1.0, 1.0, 1.0), lit); }
// Estilo retro: agrupa las direcciones en cuadros
vec3 sky_pixel_dir(vec3 dir) {
	if (sky_pixel < 0.5) { return dir; }
	float n = 400.0 / sky_pixel;
	vec3 q = dir / max(max(abs(dir.x), abs(dir.y)), abs(dir.z));
	return normalize((floor(q * n) + vec3(0.5, 0.5, 0.5)) / n);
}
// Estilo cartel: reduce el numero de tonos
vec3 sky_finish(vec3 c) {
	if (sky_steps < 1.5) { return c; }
	float l = sqrt(max(luma(c), 0.00001));
	float x = l * sky_steps;
	float q = (floor(x) + smoothstep(0.42, 0.58, fract(x))) / sky_steps;
	return c * min(q * q / (l * l), 4.0);
}
// Devuelve color premultiplicado + opacidad
vec4 sky_clouds(vec3 dir, vec3 sun, float time, float dither, int steps) {
	vec4 result = vec4(0.0, 0.0, 0.0, 0.0);
	if (dir.y < 0.004) { return result; }
	float day = day_amount(sun);
	vec3 sunlight = mix(sun_transmittance(cloud_height, sun.y + 0.03), gray3(day), sky_stylize * 0.45) * sun_color;
	vec3 high_light = sun_transmittance(5.5, sun.y + 0.06) * sun_color;
	vec3 moonlight = moon_color * 0.09 * (1.0 - day);
	vec3 skylight = scatter_sky(normalize(vec3(dir.x, 0.6, dir.z)), sun) * 1.6;
	vec3 ambient = mix(cloud_shadow_color, skylight, 0.3 * (1.0 - sky_stylize)) * (0.03 + 0.72 * day) + moonlight * 0.4;
	float mu = dot(dir, sun);
	float phase = 0.8 + 1.8 * pow(sat1(mu), 12.0) * cloud_silver + 0.3 * pow(sat1(mu), 2.0);
	vec3 far_color = haze_color * (0.03 + 0.97 * day);
	if (cloud_cover > 0.001) {
		float t0 = shell_distance(0.0, dir.y, cloud_height);
		float t1 = shell_distance(0.0, dir.y, cloud_height + cloud_thickness);
		float len = min(t1 - t0, 7.0 * cloud_thickness);
		float ds = min(len / float(steps), cloud_scale * 0.045 + t0 * 0.012);
		float t = t0 + ds * dither;
		float st_max = min(len / float(steps) * 0.35, cloud_scale * 0.07 + t0 * 0.004);
		float st = st_max;
		float seek = min(0.02 + t0 * 0.0045, ds);
		float last = t0;
		float inside = 0.0;
		float empty = 0.0;
		float trans = 1.0;
		vec3 col = vec3(0.0, 0.0, 0.0);
		vec3 ls = normalize(vec3(sun.x, max(sun.y, 0.1), sun.z)) * cloud_scale * 0.075;
		for (int i = 0; i < 672; i++) {
			if (i >= steps * 7 || t > t0 + len || trans < 0.02) { break; }
			vec3 p = dir * t;
			float h = (p.y + dot(p.xz, p.xz) / 12720.0 - cloud_height) / cloud_thickness;
			if (inside < 0.5) {
				// en el aire: zancadas largas mirando solo la forma general
				if (cloud_density_at(p, h, time, 0.0, 1.0) <= 0.0) { last = t; t += ds; continue; }
				// hay una nube cerca: retroceder y buscar su borde a pasitos
				inside = 1.0;
				t = max(last, t - ds) + seek * dither;
				last = t;
				empty = 0.0;
				st = seek;
				continue;
			}
			float d = cloud_density_at(p, h, time, 1.0, 1.0);
			if (d <= 0.001) {
				last = t;
				st = seek;
				t += seek;
				empty = max(empty, 0.0) + seek;
				if (empty > ds * 1.5) { inside = 0.0; }
				continue;
			}
			if (empty >= 0.0) {
				// primer contacto: afinar el punto exacto donde empieza la nube
				empty = -1.0;
				float lo = last;
				for (int k = 0; k < 4; k++) {
					float mid = (lo + t) * 0.5;
					vec3 pm = dir * mid;
					if (cloud_density_at(pm, (pm.y + dot(pm.xz, pm.xz) / 12720.0 - cloud_height) / cloud_thickness, time, 1.0, 1.0) > 0.001) { t = mid; } else { lo = mid; }
				}
				// en la piel se avanza muy despacio (ahi esta el detalle) y luego cada vez mas deprisa
				st = min(0.01 + t * 0.001, seek);
				t += st * dither;
				continue;
			}
			vec3 uw = (p + cloud_wind(time)) / cloud_scale;
			float un = cloud_noise3(uw * 0.2).z * 0.4 + cloud_noise3(uw * 0.55 + vec3(0.2, 0.0, 0.6)).x * 0.35 + cloud_noise3(uw * 1.5 + vec3(0.7, 0.3, 0.1)).x * 0.25;
			float under = mix(0.4, 1.45, smoothstep(0.34, 0.66, un));
			// cuanta nube hay entre este punto y el sol
			float od = 0.0;
			for (int j = 1; j <= 4; j++) {
				float k = float(j) * float(j) * 0.4;
				od += cloud_density_at(p + ls * k, h + ls.y * k / cloud_thickness, time, j < 3 ? 1.0 : 0.0, 1.0) * float(j);
			}
			od *= length(ls) * 5.5;
			float beer = exp(-od * 1.3) * 0.78 + exp(-od * 0.22) * 0.22;
			if (cloud_bands > 0.5) {
				beer = mix(beer, (floor(beer * cloud_bands) + smoothstep(0.35, 0.65, fract(beer * cloud_bands))) / cloud_bands, 0.85);
			}
			vec3 lit = cloud_color * (sunlight * beer * phase * 1.05 + moonlight * beer) + ambient * mix(gray3(1.0), cloud_color, 0.5) * (0.5 + 0.5 * h) * under;
			float a = 1.0 - exp(-d * st * 22.0);
			col += lit * a * trans;
			trans *= 1.0 - a;
			t += st;
			st = min(st * 1.3, st_max);
		}
		float alpha = 1.0 - trans;
		// las nubes lejanas se funden con la bruma
		float mist = (1.0 - exp(-t0 * (0.004 + 0.05 * haze_amount)));
		col = mix(col, far_color * alpha, mist * 0.8);
		float fade = smoothstep(0.004, 0.05, dir.y);
		result = vec4(side_tint(col / max(alpha, 0.001), dir) * alpha, alpha) * fade;
	}
	// Capa alta de nubecitas (altocumulos): las primeras en encenderse al atardecer
	if (puffs_amount > 0.001 && result.w < 0.99) {
		float tc = shell_distance(0.0, dir.y, 5.0);
		vec2 q = (dir * tc + cloud_wind(time) * 0.6).xz * 0.085 / puffs_scale;
		float big = noise2(q * 3.0 + vec2(9.0, 2.0)) * 0.65 + noise2(q * 7.0) * 0.35;
		vec3 n = cloud_noise3(vec3(q.x, 0.37, q.y) * 1.6);
		vec3 f = cloud_noise3(vec3(q.x, 0.11, q.y) * 6.0);
		vec3 n2 = cloud_noise3(vec3(q.x, 0.37, q.y) * 1.6 + vec3(sun.x, 0.0, sun.z) * 0.02);
		float d = n.x * 0.75 + f.y * 0.3 - (1.12 - puffs_amount * 0.62) + (big - 0.5) * 0.55;
		float a = smoothstep(0.0, 0.2, d) * smoothstep(0.03, 0.2, dir.y);
		float shade = sat1(0.75 + (n.x - n2.x) * 3.0 - d * 0.8);
		vec3 c = cloud_color * (high_light * (0.35 + 0.9 * shade) * phase + moonlight) + ambient * 0.45;
		c = side_tint(mix(c, far_color, (1.0 - exp(-tc * 0.012)) * 0.5), dir);
		result += vec4(c * a, a) * (1.0 - result.w);
	}
	if (cirrus_amount > 0.001 && result.w < 0.99) {
		float tc = shell_distance(0.0, dir.y, 8.0);
		vec2 q = dir.xz * tc * 0.12 + vec2(time * cloud_speed * 0.0015, 0.0);
		float w = fbm2(q * 0.8);
		float n = fbm2(vec2(q.x * 1.5 + w * 2.6, q.y * 2.8 + w * 1.4));
		float a = smoothstep(0.48, 0.95, n + w * 0.25) * cirrus_amount * smoothstep(0.02, 0.25, dir.y);
		vec3 c = side_tint(cloud_color * (high_light * (0.6 + 0.4 * phase) + ambient * 0.5), dir);
		result += vec4(c * a, a) * (1.0 - result.w);
	}
	return result;
}
