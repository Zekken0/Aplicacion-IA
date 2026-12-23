// ---- SUPERFICIE: material configurable de estilizado a realista ----
// "p" es la posicion del objeto (espacio local), asi no hacen falta texturas ni UV.
// Dibujo pixelado: todo un cuadrito comparte el mismo punto
vec3 surf_snap(vec3 p) {
	if (texel_size < 0.005) { return p; }
	return (floor(p / texel_size + gray3(0.013)) + gray3(0.5)) * texel_size;
}
// Caras planas. dx y dy = cuanto cambia p entre pixeles vecinos
vec3 surf_facet(vec3 n, vec3 dx, vec3 dy) {
	if (facets < 0.001) { return n; }
	vec3 f = cross(dx, dy);
	f = f / max(length(f), 0.0000000001);
	return normalize(mix(n, dot(f, n) < 0.0 ? -f : f, facets));
}
float surf_pattern(vec3 p) {
	vec3 q = p * pattern_scale;
	float v = 0.0;
	if (pattern_type < 0.5) { return 0.0; }
	if (pattern_type < 1.5) { v = fbm3(q); }
	else if (pattern_type < 2.5) { v = 0.5 + 0.5 * sin(q.y * 6.2831 + pattern_warp * 6.0 * (fbm3(q) - 0.5)); }
	else if (pattern_type < 3.5) {
		float w = fbm3(q + gray3(pattern_warp * 2.0 * fbm3(q * 1.7)));
		v = 1.0 - sat1(abs(w - 0.5) * 9.0);
	}
	else if (pattern_type < 4.5) {
		vec3 c = floor(q + gray3(0.001));
		v = c.x + c.y + c.z;
		v = v - 2.0 * floor(v * 0.5);
	}
	else {
		// ladrillos / placas: 1 en las juntas
		vec3 b = q;
		float row = floor(b.y * 2.0);
		b.x += 0.5 * (row - 2.0 * floor(row * 0.5));
		vec2 f = vec2(fract(b.x + b.z), fract(b.y * 2.0));
		vec2 e = min(f, vec2(1.0, 1.0) - f) * vec2(2.0, 1.0);
		v = 1.0 - smoothstep(0.03, 0.09, min(e.x, e.y));
	}
	return sat1((v - 0.5) * pattern_contrast + 0.5);
}
vec3 surf_albedo(vec3 p, float pat) {
	vec3 c = mix(base_color, second_color, pat);
	c = mix(c, gradient_color, gradient_amount * smoothstep(0.0, 1.0, 0.5 - p.y / gradient_height));
	return c * (1.0 + color_variation * (noise3(p * 3.1) - 0.5));
}
float surf_height(vec3 p) {
	return fbm3(p * bump_scale) + surf_pattern(p) * pattern_relief;
}
// Perturba la normal con el gradiente de un campo de altura 3D (relieve sin texturas)
vec3 surf_normal(vec3 p, vec3 n) {
	if (bump_strength < 0.001) { return n; }
	float e = 0.02 / max(bump_scale * 0.25, 1.0);
	float h = surf_height(p);
	vec3 g = vec3(surf_height(p + vec3(e, 0.0, 0.0)) - h,
		surf_height(p + vec3(0.0, e, 0.0)) - h,
		surf_height(p + vec3(0.0, 0.0, e)) - h) / e;
	g -= n * dot(g, n);
	return normalize(n - g * bump_strength * 0.12);
}
float surf_roughness(vec3 p) {
	return clamp(surface_roughness + roughness_variation * (noise3(p * bump_scale * 0.7) - 0.5), 0.04, 1.0);
}
// Luz difusa: de Lambert (realista) a bandas (dibujo). "light" ya incluye la sombra.
// ink = trama de puntos o rayas (0..1); solo se usa si shade_pattern esta activo
vec3 surf_diffuse(float ndl, float light, float ink) {
	float real = max(ndl, 0.0) * light;
	float w = sat1((ndl + light_wrap) / (1.0 + light_wrap)) * light;
	float x = w * band_count;
	float s = max(band_softness, 0.01) * 0.5;
	float toon = sat1((floor(x) + smoothstep(0.5 - s, 0.5 + s, fract(x))) / band_count);
	if (shade_pattern > 0.5) { toon = smoothstep(ink - 0.1, ink + 0.1, w * 1.7); }
	return mix(gray3(real), mix(shadow_color, vec3(1.0, 1.0, 1.0), toon), stylize);
}
// Trama en pantalla: 1 puntos de comic, 2 rayas, 3 lapiz cruzado
float surf_ink(vec2 px) {
	if (shade_pattern < 0.5) { return 0.0; }
	vec2 q = vec2(px.x * 0.7071 + px.y * 0.7071, px.y * 0.7071 - px.x * 0.7071) / max(shade_size, 2.0);
	if (shade_pattern < 1.5) { return 1.0 - length(fract(q) - vec2(0.5, 0.5)) * 1.4142; }
	if (shade_pattern < 2.5) { return 0.95 - abs(fract(q.y) - 0.5) * 1.8; }
	q += vec2(noise2(px * 0.035), noise2(px * 0.035 + vec2(9.0, 4.0))) * 1.2;
	float a = 1.0 - abs(fract(q.y) - 0.5) * 2.0;
	float b = 1.0 - abs(fract(q.x * 0.9) - 0.5) * 2.0;
	return max(a, b * 0.5) * (0.7 + 0.45 * noise2(px * 0.3));
}
// Luz sobre el material. Las pinceladas (idea de "BoTW Toon Shader", NekotoArts, CC0) mueven
// la direccion de la superficie con un ruido, y asi el borde de la sombra parece pintado.
vec3 surf_shade(vec3 n, vec3 v, vec3 l, vec3 p, vec2 px, float light, float time) {
	vec3 m = n + v * view_light;
	if (brush_strength > 0.001) {
		vec3 q = vec3(p.x + p.y * 0.35, p.y * 2.4, p.z - p.y * 0.35) * brush_scale + gray3(time * brush_speed);
		m -= (vec3(noise3(q), noise3(q + vec3(17.0, 5.0, 3.0)), noise3(q + vec3(4.0, 31.0, 11.0))) - gray3(0.5)) * 2.0 * brush_strength;
	}
	return surf_diffuse(clamp(dot(m, l) - shadow_size, -1.0, 1.0), light, surf_ink(px));
}
// Brillo: GGX (realista) o mancha nitida (dibujo)
vec3 surf_specular(vec3 n, vec3 l, vec3 v, vec3 albedo, float rough, float light) {
	vec3 h = normalize(l + v);
	float ndl = max(dot(n, l), 0.0);
	float ndv = max(dot(n, v), 0.001);
	float ndh = max(dot(n, h), 0.0);
	float a = max(rough * rough, 0.002);
	float a2 = a * a;
	float dd = ndh * ndh * (a2 - 1.0) + 1.0;
	float k = (rough + 1.0) * (rough + 1.0) * 0.125;
	float vis = 0.25 / ((ndl * (1.0 - k) + k) * (ndv * (1.0 - k) + k));
	vec3 f0 = mix(gray3(0.08 * specular_level), albedo, metalness);
	vec3 fr = f0 + (vec3(1.0, 1.0, 1.0) - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
	vec3 real = fr * min(a2 * vis / (dd * dd), 60.0) * ndl;
	float cut = 1.0 - toon_highlight * 0.12;
	vec3 toon = mix(vec3(1.0, 1.0, 1.0), albedo, metalness) * smoothstep(cut - 0.004, cut + 0.004, ndh) * specular_level * step(0.001, toon_highlight);
	return mix(real, toon * step(0.0, ndl), stylize) * light;
}
vec3 surf_rim(float ndv) {
	float r = pow(1.0 - sat1(ndv), rim_power);
	r = mix(r, smoothstep(0.45, 0.5, r), stylize);
	vec3 c = rim_color * r * rim_strength;
	if (iridescence > 0.001) {
		// colores de pompa de jabon segun el angulo
		vec3 a = vec3(ndv * 1.3, ndv * 1.3 + 0.33, ndv * 1.3 + 0.67) * 6.2831853;
		c += (gray3(0.5) + 0.5 * vec3(cos(a.x), cos(a.y), cos(a.z))) * iridescence * (1.0 - 0.6 * sat1(ndv)) * 0.6;
	}
	return c;
}
vec3 surf_emission(vec3 p, float pat, float time) {
	float pulse = 1.0 - emission_pulse * (0.5 + 0.5 * sin(time * 2.5));
	return emission_color * emission_strength * mix(1.0, pat, emission_pattern) * pulse;
}
// Luz que atraviesa el objeto (hojas, cera, piel, cristal)
vec3 surf_through(vec3 n, vec3 l, vec3 v) {
	float b = pow(sat1(dot(v, -normalize(l + n * 0.4))), 3.0);
	return through_color * through_strength * (b + 0.15 * sat1(-dot(n, l) + 0.3));
}
vec3 surf_wind(vec3 p, float time) {
	float bend = max(p.y + 0.5, 0.0) * wind_strength;
	return vec3(sin(time * wind_speed + p.x * 1.3 + p.z) * bend * 0.25, 0.0,
		cos(time * wind_speed * 0.8 + p.z * 1.7) * bend * 0.12);
}
