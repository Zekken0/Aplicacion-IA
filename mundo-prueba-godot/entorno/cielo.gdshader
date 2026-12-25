shader_type sky;
// 0 = nubes nítidas, a resolución completa. 1 = a media resolución: más borrosas y mucho más rápidas
// (en el modo Compatibility siempre van completas).
#define NUBES_RAPIDAS 0
#if NUBES_RAPIDAS == 1 && CURRENT_RENDERER != RENDERER_COMPATIBILITY
#define MEDIA_RESOLUCION
render_mode use_half_res_pass;
#endif
// Generado por Entorno Studio. Va en un ShaderMaterial dentro de un recurso Sky.

// Si está activo, el sol del cielo sigue a la primera DirectionalLight3D: gira la luz y cambia la hora.
uniform bool follow_light = true;
uniform int cloud_steps : hint_range(8, 96) = 28;
group_uniforms Sol;
/** Altura del sol (°). 0 = en el horizonte (amanecer/atardecer), 90 = mediodía, negativo = noche. */
uniform float sun_elevation : hint_range(-20.0, 90.0) = 4.0;
/** Dirección del sol (°). Hacia qué lado sale el sol, girando alrededor. */
uniform float sun_azimuth : hint_range(-180.0, 180.0) = 12.0;
/** Tamaño del disco. El sol real mide 0,53°. Los estilos de dibujo quedan mejor con 4 o más. */
uniform float sun_size : hint_range(0.2, 16.0) = 1.2;
/** Color del sol. Color de partida. La atmósfera lo vuelve naranja al bajar el sol. */
uniform vec3 sun_color : source_color = vec3(1.0, 0.96, 0.9);
/** Halo. Resplandor alrededor del disco. */
uniform float sun_halo : hint_range(0.0, 4.0) = 0.6;
group_uniforms Atmsfera;
/** Brillo del cielo. Cantidad total de luz que se dispersa en el aire. */
uniform float sun_intensity : hint_range(0.0, 60.0) = 20.0;
/** Azul del aire (Rayleigh). Dispersión de las moléculas de aire: hace azul el día y rojo el atardecer. */
uniform float rayleigh : hint_range(0.0, 4.0) = 1.0;
/** Polvo y humedad (Mie). Partículas en suspensión. Sube para un aire denso y blanquecino. */
uniform float mie : hint_range(0.0, 8.0) = 1.8;
/** Concentración junto al sol. Alto = el brillo del polvo se concentra junto al sol. */
uniform float mie_focus : hint_range(0.0, 0.95) = 0.78;
/** Ozono. Mantiene el azul profundo al anochecer. */
uniform float ozone : hint_range(0.0, 4.0) = 1.0;
/** Tinte. Multiplica el color de todo el cielo. */
uniform vec3 sky_tint : source_color = vec3(1.0, 1.0, 1.0);
/** Saturación. Viveza de los colores. */
uniform float sky_saturation : hint_range(0.0, 2.0) = 1.0;
/** Suelo lejano. Color por debajo del horizonte. */
uniform vec3 ground_color : source_color = vec3(0.42, 0.46, 0.48);
group_uniforms Estilo_de_dibujo;
/** Realista → pintado. 0 usa física real; 1 usa los tres colores de abajo. */
uniform float sky_stylize : hint_range(0.0, 1.0) = 0.0;
/** Color arriba. Color en lo más alto del cielo. */
uniform vec3 zenith_color : source_color = vec3(0.16, 0.42, 0.86);
/** Color en el horizonte. Color a ras de suelo. */
uniform vec3 horizon_color : source_color = vec3(0.66, 0.86, 0.97);
/** Tonos (cartel). 0 = degradado suave. 4-8 = franjas de color planas, como un póster o un cómic. */
uniform float sky_steps : hint_range(0.0, 16.0) = 0.0;
/** Pixelado. 0 = sin píxeles. 3-8 = cielo retro. */
uniform float sky_pixel : hint_range(0.0, 12.0) = 0.0;
/** Color del atardecer. Aparece cuando el sol está bajo. */
uniform vec3 sunset_color : source_color = vec3(1.0, 0.5, 0.25);
/** Segundo color, a un lado. Tiñe un lado del horizonte: por ejemplo morado a la izquierda y turquesa a la derecha. */
uniform vec3 side_color : source_color = vec3(0.55, 0.35, 0.68);
/** Fuerza del segundo color */
uniform float side_amount : hint_range(0.0, 1.0) = 0.0;
/** Lado del segundo color (°). Hacia dónde queda ese color. */
uniform float side_direction : hint_range(-180.0, 180.0) = -70.0;
group_uniforms Nubes;
/** Cantidad. 0 = despejado, 1 = cubierto. */
uniform float cloud_cover : hint_range(0.0, 1.0) = 0.42;
/** Densidad. Lo opacas que son. */
uniform float cloud_density : hint_range(0.05, 4.0) = 1.0;
/** Tamaño. Tamaño de cada nube. */
uniform float cloud_scale : hint_range(0.4, 8.0) = 2.4;
/** Altura (km). Altura de la base. */
uniform float cloud_height : hint_range(0.4, 6.0) = 1.2;
/** Grosor (km). Cuánto crecen hacia arriba. */
uniform float cloud_thickness : hint_range(0.2, 12.0) = 2.4;
/** Suavidad. 0 = bordes definidos, 1 = difusas como niebla. */
uniform float cloud_softness : hint_range(0.0, 1.0) = 0.15;
/** Detalle. Rizos pequeños en los bordes. */
uniform float cloud_detail : hint_range(0.0, 1.5) = 0.7;
/** Bandas de dibujo. 0 = luz suave. Con 2-4 la sombra va a escalones, como en el anime. */
uniform float cloud_bands : hint_range(0.0, 6.0) = 0.0;
/** Borde brillante. Brillo del contorno cuando el sol queda detrás. */
uniform float cloud_silver : hint_range(0.0, 4.0) = 1.0;
/** Color. Color de la nube iluminada. */
uniform vec3 cloud_color : source_color = vec3(1.0, 1.0, 1.0);
/** Color de la sombra. Color de la parte de abajo. */
uniform vec3 cloud_shadow_color : source_color = vec3(0.5, 0.45, 0.6);
/** Cielo abierto encima (km). Deja un claro sobre la cámara para que las nubes se levanten a lo lejos. */
uniform float cloud_clearing : hint_range(0.0, 30.0) = 0.0;
/** Aplastadas. 0 = torres altas de algodón, 1 = capa baja y plana. */
uniform float cloud_flat : hint_range(0.0, 1.0) = 0.0;
/** Nubes altas (cirros). Velos finos a gran altura. */
uniform float cirrus_amount : hint_range(0.0, 1.0) = 0.35;
group_uniforms Luz_en_las_nubes;
/** Luz por detrás. Las partes finas se encienden cuando el sol queda detrás, como en un atardecer real. */
uniform float cloud_glow : hint_range(0.0, 3.0) = 0.0;
/** Borde encendido. Filo de luz en el lado que mira al sol. */
uniform float cloud_rim : hint_range(0.0, 1.0) = 0.0;
/** Color del borde */
uniform vec3 cloud_rim_color : source_color = vec3(1.0, 0.55, 0.15);
/** Rayos de sol. Haces de luz que se abren por el cielo desde detrás de las nubes. */
uniform float sky_beams : hint_range(0.0, 2.0) = 0.0;
/** Tercer color. Añade un color intermedio entre la luz y la sombra: por ejemplo rosa entre amarillo y violeta. */
uniform float cloud_mid : hint_range(0.0, 1.0) = 0.0;
/** Color intermedio */
uniform vec3 cloud_mid_color : source_color = vec3(1.0, 0.5, 0.55);
/** Contorno de tinta. Línea oscura en los bordes, como en el anime dibujado a mano. */
uniform float cloud_ink : hint_range(0.0, 1.0) = 0.0;
group_uniforms Torre_de_nubes;
/** Torre gigante. Una nube enorme que domina el cielo. Sube también el Grosor de las nubes: es lo alta que llega. */
uniform float tower_amount : hint_range(0.0, 1.0) = 0.0;
/** Dirección (°) */
uniform float tower_direction : hint_range(-180.0, 180.0) = 8.0;
/** Distancia (km). Más cerca = más imponente. */
uniform float tower_distance : hint_range(4.0, 40.0) = 14.0;
/** Anchura (km) */
uniform float tower_size : hint_range(2.0, 20.0) = 8.0;
group_uniforms Sobre_las_nubes;
/** Altura de la cámara (km). 0 = en el suelo. Ponla por encima de la base de las nubes para ver un mar de nubes a tus pies (ideal para islas flotantes). */
uniform float sky_altitude : hint_range(0.0, 12.0) = 0.0;
group_uniforms Cielo_inmenso__muy_alto_;
/** Copos altos. Muchas nubes pequeñas a gran altura, hasta el horizonte. Son las que hacen que el cielo parezca enorme. */
uniform float puffs_amount : hint_range(0.0, 1.0) = 0.0;
/** Tamaño de los copos. Cuanto más pequeños, más alto y grande parece el cielo. */
uniform float puffs_scale : hint_range(0.3, 5.0) = 1.0;
/** Altura de los copos (km). Más alto = se ven más pequeños y se juntan más hacia el horizonte. */
uniform float puffs_height : hint_range(3.0, 16.0) = 8.0;
/** Agrupados en bancos. 0 = repartidos por todo el cielo, 1 = en grupos con claros grandes. */
uniform float puffs_group : hint_range(0.0, 1.0) = 0.35;
/** Contraste de los copos. Alto = borde encendido y centro oscuro, como en el anime. */
uniform float puffs_contrast : hint_range(0.0, 1.0) = 0.5;
/** Remolino alrededor del sol. Anillos gigantes de nubes que rodean el sol (o la luna, de noche). */
uniform float vortex_amount : hint_range(0.0, 1.0) = 0.0;
/** Anillos del remolino. Cuántos anillos se ven. */
uniform float vortex_rings : hint_range(1.0, 8.0) = 3.0;
/** Eclipse. 1 = un disco oscuro tapa el sol y deja un anillo de fuego. No oscurece la escena: para eso baja la fuerza de la luz. */
uniform float sun_eclipse : hint_range(0.0, 1.0) = 0.0;
/** Pinceladas. Trazos largos de pincel que giran alrededor del sol. */
uniform float sky_brush : hint_range(0.0, 1.0) = 0.0;
group_uniforms Movimiento_y_sombras;
/** Viento. Velocidad a la que pasan las nubes. */
uniform float cloud_speed : hint_range(0.0, 20.0) = 1.0;
/** Dirección del viento (°). Hacia dónde se mueven. */
uniform float cloud_direction : hint_range(-180.0, 180.0) = 60.0;
/** Cambio de forma. Las nubes crecen y se deshacen mientras pasan. 0 = solo se desplazan. */
uniform float cloud_evolve : hint_range(0.0, 10.0) = 1.0;
/** Sombra de las nubes. Cuando una nube tapa el sol, oscurece el suelo y el agua por donde pasa. */
uniform float cloud_shadow : hint_range(0.0, 1.0) = 0.75;
/** Sombras más pequeñas. 1 = tamaño real (una nube cubre cientos de metros). Más alto = manchas pequeñas, para mapas pequeños. */
uniform float cloud_shadow_zoom : hint_range(1.0, 100.0) = 30.0;
group_uniforms Noche;
/** Color de la noche. Tono del cielo sin sol. */
uniform vec3 night_color : source_color = vec3(0.1, 0.16, 0.34);
/** Brillo de estrellas */
uniform float star_brightness : hint_range(0.0, 6.0) = 1.0;
/** Cantidad de estrellas */
uniform float star_density : hint_range(0.0, 1.0) = 0.5;
/** Tamaño de estrellas */
uniform float star_size : hint_range(0.5, 4.0) = 1.0;
/** Estrellas antes de la noche. 0 = solo de noche. Más alto = también se ven al atardecer o de día. */
uniform float star_dusk : hint_range(0.0, 1.0) = 0.0;
/** Parpadeo */
uniform float star_twinkle : hint_range(0.0, 1.0) = 0.4;
/** Vía láctea. Banda de luz que cruza el cielo. */
uniform float milky_way : hint_range(0.0, 4.0) = 1.0;
/** Altura de la luna (°) */
uniform float moon_elevation : hint_range(-20.0, 90.0) = 38.0;
/** Dirección de la luna (°) */
uniform float moon_azimuth : hint_range(-180.0, 180.0) = -30.0;
/** Tamaño de la luna. La real mide 0,5°. */
uniform float moon_size : hint_range(0.3, 20.0) = 2.5;
/** Fase. 0 = llena, 1 = nueva. */
uniform float moon_phase : hint_range(0.0, 1.0) = 0.25;
/** Color de la luna */
uniform vec3 moon_color : source_color = vec3(0.86, 0.9, 1.0);
group_uniforms Bruma_y_ambiente;
/** Bruma en el horizonte. Funde el horizonte con el color de la bruma. */
uniform float haze_amount : hint_range(0.0, 1.0) = 0.12;
/** Color de la bruma */
uniform vec3 haze_color : source_color = vec3(0.95, 0.62, 0.42);
group_uniforms;

uniform sampler2D ruido_nubes : filter_linear, repeat_disable;
vec4 cloud_tap(vec2 uv) {
	return textureLod(ruido_nubes, uv, 0.0);
}
// Ruido y utilidades. Este fichero se escribe en un "dialecto comun" que vale a la vez
// para GLSL, Godot y HLSL (Unity): constructores con todos los argumentos, sin matrices.
float hash21(vec2 p) {
	vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031);
	q += dot(q, q.yzx + vec3(33.33, 33.33, 33.33));
	return fract((q.x + q.y) * q.z);
}
float hash31(vec3 p) {
	vec3 q = fract(p * 0.1031);
	q += dot(q, q.zyx + vec3(31.32, 31.32, 31.32));
	return fract((q.x + q.y) * q.z);
}
float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (vec2(3.0, 3.0) - 2.0 * f);
	float a = mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x);
	float b = mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x);
	return mix(a, b, f.y);
}
float noise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (vec3(3.0, 3.0, 3.0) - 2.0 * f);
	float a = mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x);
	float b = mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x);
	float c = mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x);
	float d = mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x);
	return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float fbm2(vec2 p) {
	float s = noise2(p) * 0.5;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.25;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.125;
	p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 1.7);
	s += noise2(p) * 0.0625;
	return s / 0.9375;
}
float fbm3(vec3 p) {
	float s = noise3(p) * 0.5;
	p = p.yzx * 2.03 + vec3(1.7, 9.2, 4.1);
	s += noise3(p) * 0.25;
	p = p.yzx * 2.01 + vec3(8.3, 2.8, 5.5);
	s += noise3(p) * 0.125;
	return s / 0.875;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float sat1(float x) { return clamp(x, 0.0, 1.0); }
vec3 gray3(float x) { return vec3(x, x, x); }
// Tramado regular: al promediar pixeles vecinos desaparece
float dither_at(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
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
// Una estrella por celda de una rejilla 3D sobre la esfera
vec3 star_layer(vec3 dir, float grid, float chance, float size, float time) {
	vec3 p = dir * grid;
	vec3 id = floor(p);
	if (hash31(id) < 1.0 - chance * 2.0 * star_density) { return vec3(0.0, 0.0, 0.0); }
	vec3 off = vec3(hash31(id + gray3(7.0)), hash31(id + gray3(13.0)), hash31(id + gray3(29.0)));
	// se proyecta el centro sobre la esfera para que todas salgan redondas y enteras
	vec3 star = normalize(id + off * 0.5 + gray3(0.25)) * grid;
	float dist = length(p - star) / (size * (0.6 + 0.8 * off.x) * star_size);
	float v = exp(-dist * dist * 2.0) + 0.12 * exp(-dist * 1.3);
	v *= smoothstep(0.0, 0.12, 0.5 - max(max(abs(fract(p.x) - 0.5), abs(fract(p.y) - 0.5)), abs(fract(p.z) - 0.5)));
	v *= 1.0 - star_twinkle * (0.5 + 0.5 * sin(time * (1.5 + 4.0 * off.x) + off.y * 40.0));
	return mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.82, 0.6), off.z * off.z) * v * (0.35 + 0.65 * off.y);
}
vec3 night_sky(vec3 dir, vec3 sun, float time) {
	float dark = 1.0 - smoothstep(-0.18, 0.05, sun.y);
	float up = sat1(dir.y);
	vec3 c = night_color * (0.35 + 0.65 * pow(1.0 - up, 2.0)) * 0.4;
	// estrellas en tres tamaños: pocas grandes con resplandor, y muchas diminutas
	vec3 stars = star_layer(dir, 48.0, 0.006, 0.085, time) * 2.6 + star_layer(dir, 95.0, 0.013, 0.11, time) * 1.2 + star_layer(dir, 170.0, 0.05, 0.2, time) * 0.55;
	stars *= star_brightness * smoothstep(0.0, 0.16, dir.y);
	// via lactea
	float band = 1.0 - abs(dot(dir, normalize(vec3(0.6, 0.35, -0.7)))) * 2.6;
	if (band > 0.0) {
		float neb = fbm3(dir * 5.0) * fbm3(dir * 11.0 + gray3(5.0));
		c += milky_way * band * band * neb * mix(night_color, vec3(0.8, 0.75, 1.0), 0.6) * 0.25 * up;
	}
	return c * dark + stars * max(dark, star_dusk);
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
// 1 donde el disco oscuro tapa el sol
float eclipse_mask(vec3 dir, vec3 sun) {
	if (sun_eclipse < 0.001) { return 0.0; }
	float r = radians(sun_size) * 0.5;
	vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0001), sun));
	vec3 m = normalize(sun + (side + cross(sun, side) * 0.4) * (1.0 - sun_eclipse) * r * 2.0);
	return 1.0 - smoothstep(r * 0.86, r * 0.92, acos(clamp(dot(dir, m), -1.0, 1.0)));
}
vec3 sky_discs(vec3 dir, vec3 sun) {
	if (dir.y < -0.02) { return vec3(0.0, 0.0, 0.0); }
	vec3 c = vec3(0.0, 0.0, 0.0);
	float ang = acos(clamp(dot(dir, sun), -1.0, 1.0));
	float r = radians(sun_size) * 0.5;
	vec3 tint = sun_color * sun_transmittance(0.0, sun.y);
	float disc = 1.0 - smoothstep(r * 0.92, r * 1.05, ang);
	float hidden = eclipse_mask(dir, sun);
	c += tint * disc * 25.0 * (1.0 - hidden);
	// corona del eclipse
	c += tint * sun_eclipse * (1.0 - hidden) * (2.2 * exp(-max(ang - r, 0.0) / (r * 0.35)) + 0.5 * exp(-max(ang - r, 0.0) / (r * 1.6)));
	c += tint * sun_halo * 0.35 * exp(-ang / (r * 3.0 + 0.02)) * (1.0 - hidden * 0.8);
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
	return vec3(-sin(a), 0.0, cos(a)) * time * cloud_speed * 0.04;
}
// Torre gigante: 1 en el corazon, 0 fuera. Se queda quieta a "tower_distance" km de la camara.
float tower_shape(vec3 p, float h) {
	float a = radians(tower_direction);
	vec2 q = p.xz - vec2(sin(a), -cos(a)) * tower_distance;
	float sway = sin(h * 5.0 + 1.0) * 0.16 + sin(h * 11.0) * 0.07;
	q += vec2(cos(a), sin(a)) * sway * tower_size * 0.5;
	// ancha abajo, con cinturas, y cabeza redonda
	float width = tower_size * 0.5 * (1.12 - 0.5 * h + 0.13 * sin(h * 17.0 + 0.6)) * sqrt(max(1.0 - pow(h, 7.0), 0.0));
	return 1.0 - length(q) / max(width, 0.01);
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
	float low = 1.0;
	if (cloud_clearing > 0.05 && clearing > 0.5) {
		float away = smoothstep(cloud_clearing * 0.55, cloud_clearing * 1.25, length(p.xz));
		// con la camara por encima no se abre un hueco: las nubes cercanas se quedan mas bajas
		if (sky_altitude > 0.01) { low = 0.5 + 0.5 * away; } else { cell *= away; }
	}
	if (sky_altitude > 0.01) { cell = max(cell, cloud_cover * 0.55); }
	float tower = -1.0;
	if (tower_amount > 0.001) {
		tower = tower_shape(p, h) - (1.0 - tower_amount);
		// las demas nubes quedan bajas a su alrededor
		if (cell <= 0.0 && tower < -0.6) { return 0.0; }
	}
	else if (cell <= 0.0) { return 0.0; }
	float top = mix(0.22, 1.0, cell * (1.0 - cloud_flat) + cloud_flat * 0.15) * (1.0 - 0.82 * tower_amount) * low;
	float x = h / top;
	if (x >= 1.0 && tower < -0.6) { return 0.0; }
	float profile = cell > 0.0 ? smoothstep(0.0, 0.1 * top, h) * sqrt(max(1.0 - x * x, 0.0)) : 0.0;
	float body = profile * (0.35 + 0.65 * cell);
	if (tower > -0.6) { body = max(body, sat1(0.48 + tower * 1.5) * smoothstep(0.0, 0.03, h)); }
	vec3 q = w / (cloud_scale * 3.4);
	q.y -= time * cloud_evolve * 0.0012;   // al subir por el ruido, la nube cambia de forma
	float shape = cloud_noise3(q).x;
	float d = shape - (1.0 - body) * 0.92;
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
// Densidad con detalle en un punto cualquiera (kilometros, camara en x = z = 0)
float cloud_density_near(vec3 p, float time) {
	return cloud_density_at(p, (p.y + dot(p.xz, p.xz) / 12720.0 - cloud_height) / cloud_thickness, time, 1.0, 1.0);
}
vec3 side_tint(vec3 c, vec3 dir) {
	// degradado de un lado al otro del horizonte
	vec2 s = vec2(sin(radians(side_direction)), -cos(radians(side_direction)));
	float k = smoothstep(-0.75, 0.95, dot(normalize(dir.xz + vec2(0.0001, 0.0)), s) * sqrt(max(1.0 - dir.y * dir.y, 0.0)));
	return mix(c, side_color * (luma(c) / max(luma(side_color), 0.05)), k * side_amount);
}
// El remolino y las pinceladas giran alrededor del sol, o de la luna si es de noche
vec3 swirl_center(vec3 sun) {
	if (sun.y > 0.0) { return sun; }
	return dir_from_angles(moon_elevation, moon_azimuth);
}
// xy = hacia que lado del centro queda "dir", z = logaritmo de la distancia, w = distancia (radianes)
vec4 swirl_coords(vec3 dir, vec3 center) {
	vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0001), center));
	vec2 e = vec2(dot(dir, side), dot(dir, cross(center, side)));
	float ang = acos(clamp(dot(dir, center), -1.0, 1.0));
	return vec4(e / max(length(e), 0.0001), log(ang + 0.03), ang);
}
// Pinceladas largas que siguen el giro: multiplica el color
float sky_strokes(vec3 dir, vec3 sun, float time) {
	if (sky_brush < 0.001) { return 1.0; }
	vec4 k = swirl_coords(dir, swirl_center(sun));
	vec3 bend = cloud_noise3(dir * 0.35 + vec3(0.0, time * 0.0006, 0.0)) - gray3(0.5);
	vec2 e = k.xy + bend.xy * 0.9;
	float u = k.z + bend.z * 1.1;
	float a = cloud_noise3(vec3(e * 0.22, u * 0.9)).x - 0.5;
	float b = cloud_noise3(vec3(e * 0.55 + vec2(0.3, 0.7), u * 2.6)).x - 0.5;
	return max(1.0 + sky_brush * (a * 1.5 + b * 1.1), 0.15);
}
// Haces de luz que salen del sol (o de detras de la torre) y se abren por el cielo
vec3 sun_beams(vec3 dir, vec3 sun, float time) {
	if (sky_beams < 0.001) { return vec3(0.0, 0.0, 0.0); }
	vec4 k = swirl_coords(dir, swirl_center(sun));
	float drift = time * 0.0012;
	float a = cloud_noise3(vec3(k.xy * 0.55, 0.31 + drift)).x;
	float b = cloud_noise3(vec3(k.xy * 1.7 + vec2(0.4, 0.1), 0.77 - drift)).x;
	float ray = smoothstep(0.46, 0.62, a * 0.6 + b * 0.4);
	float day = day_amount(sun);
	vec3 tint = mix(moon_color * 0.12, mix(sun_color, zenith_color * 2.2, smoothstep(0.1, 1.1, k.w) * sky_stylize * 0.75), day);
	return tint * ray * sky_beams * (0.75 * exp(-k.w * 1.1) + 0.12) * smoothstep(0.02, 0.2, k.w) * smoothstep(-0.05, 0.1, dir.y + sky_altitude * 0.1);
}
// Anillos de nubes alrededor del sol, encendidos por dentro
vec4 sky_vortex(vec3 dir, vec3 sun, float time, float day) {
	vec3 center = swirl_center(sun);
	float power = min(abs(2.0 * day - 1.0) * 1.6, 1.0);
	vec4 k = swirl_coords(dir, center);
	float spin = time * cloud_speed * 0.004;
	vec2 e = vec2(k.x * cos(spin) - k.y * sin(spin), k.x * sin(spin) + k.y * cos(spin));
	float u = k.z - time * cloud_speed * 0.003;
	vec3 slow = cloud_noise3(vec3(e * 0.16 + vec2(0.4, 0.6), u * 0.13)) - gray3(0.5);
	vec3 p = vec3(e * 0.42 + slow.xy * 0.2, u * 0.4 + slow.z * 0.2);
	vec3 n = cloud_noise3(p);
	vec3 f = cloud_noise3(p * 2.3 + vec3(0.2, 0.5, 0.0));
	vec3 g = cloud_noise3(p * 6.1 + vec3(0.6, 0.1, 0.3));
	float lump = (n.x - 0.5) * 0.9 + (f.y - 0.5) * 0.45 + (g.y - 0.5) * 0.28 * cloud_detail;
	// por cada anillo: 0 = borde de dentro, 1 = borde de fuera
	float x = u * vortex_rings * 0.62 + slow.x * 1.6 + (n.x - 0.5) * 0.5;
	float ring = x - floor(x);
	float width = min(0.4 + 0.5 * vortex_amount + slow.y * 1.2, 0.84);
	float d = min(width + lump * 0.5 - ring, (ring - 0.03) * 2.5 + lump * 0.4);
	float soft = 0.02 + 0.3 * cloud_softness;
	float a = smoothstep(0.0, soft, d) * power * smoothstep(0.0, 0.25, vortex_amount);
	float r = radians(sun_size) * 0.5;
	a *= smoothstep(r * 1.2, r * 3.0 + 0.03, k.w) * (1.0 - smoothstep(1.7, 2.5, k.w));
	a *= smoothstep(0.0, 0.09, dir.y);
	// relieve: se compara el ruido un poco mas cerca del sol
	vec3 p2 = p - vec3(0.0, 0.0, 0.03);
	float toward = cloud_noise3(p2).x * 0.55 + cloud_noise3(p2 * 2.3 + vec3(0.2, 0.5, 0.0)).y * 0.45;
	float relief = sat1(0.5 + (n.x * 0.55 + f.y * 0.45 - toward) * 2.6 + (g.y - 0.5) * 0.35);
	// el lado que mira al sol se enciende; el de fuera queda en sombra
	float inner = 1.0 - smoothstep(0.0, 0.75, ring);
	float glow = exp(-k.w * 1.7);
	float lit = sat1(glow * 0.62 + inner * 0.42 * exp(-k.w * 0.8) + (relief - 0.5) * 0.55 * (0.35 + glow));
	if (cloud_bands > 0.5) { lit = mix(lit, (floor(lit * cloud_bands) + smoothstep(0.35, 0.65, fract(lit * cloud_bands))) / cloud_bands, 0.8); }
	vec3 cold = cloud_shadow_color * (0.28 + 0.4 * relief);
	vec3 c = mix(cold, sunset_color * 0.62, smoothstep(0.1, 0.5, lit));
	c = mix(c, mix(sunset_color, sun_color, 0.6) * 1.35, smoothstep(0.5, 1.0, lit)) * day;
	c += mix(cloud_shadow_color * 0.1, moon_color * 0.5, lit) * (1.0 - day);
	return vec4(c, a);
}
// Copos a gran altura. q = posicion en "tamaños de copo", h = altura dentro de la capa (0-1)
float puff_density(vec2 q, float h, float fine) {
	vec2 g = q * 0.17;
	float big = noise2(g + vec2(9.0, 2.0)) * 0.6 + noise2(g * 2.7 + vec2(31.0, 7.0)) * 0.4;
	vec2 b = q + vec2(noise2(q * 0.31), noise2(q * 0.31 + vec2(50.0, 11.0))) * 2.2;   // rompe la repeticion del ruido
	float n = cloud_noise3(vec3(b.x * 0.23, 0.37 + h * 0.07, b.y * 0.23)).x * 0.6;
	n += cloud_noise3(vec3(b.x * 0.139 + b.y * 0.101, 0.71 + h * 0.05, b.y * 0.139 - b.x * 0.101) * 1.37).x * 0.4;
	float d = (n - 0.5) * (0.6 + 0.65 * fine) + (big - 0.5) * (0.25 + 1.9 * puffs_group) + (puffs_amount - 0.5) * 0.95;
	float up = h * 1.5 - 0.4;
	d -= up * up * 0.75;   // redondeadas: panza abajo y borde fino
	if (fine > 0.0 && d > -0.25) {
		vec3 e = cloud_noise3(vec3(b.x, h * 0.5, b.y) * 0.83);
		vec3 e2 = cloud_noise3(vec3(b.x, h * 0.6 + 0.3, b.y) * 2.3);
		d -= (1.0 - (e.y * 0.65 + e2.y * 0.35)) * fine * (0.12 + 0.36 * cloud_detail);
	}
	return d;
}
// Fondo del cielo ya tenido, sin nubes
vec3 sky_back(vec3 dir, vec3 sun, float time) {
	vec3 c = side_tint(sky_background(dir, sun, time), dir) * sky_strokes(dir, sun, time) + sun_beams(dir, sun, time);
	return mix(c, sunset_color * 0.35 * day_amount(sun), eclipse_mask(dir, sun) * 0.9);
}
// Luz del sol que llega al suelo en el punto p (metros): 1 = despejado, 0 = tapado por una nube.
// Usa las mismas nubes que se ven en el cielo, siguiendo la direccion del sol.
float cloud_shadow_at(vec3 p, vec3 sun, float time) {
	if (cloud_shadow < 0.001 || sun.y < 0.02 || sky_altitude > 0.01) { return 1.0; }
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
// Tramo del rayo dentro de la capa entre las alturas h0 y h1, con la camara a la altura "a": (entrada, salida)
vec2 layer_span(float a, float up, float h0, float h1) {
	if (a < h0) {
		if (up < 0.0) { return vec2(0.0, 0.0); }
		return vec2(shell_distance(a, up, h0), shell_distance(a, up, h1));
	}
	float b = (6360.0 + a) * up;
	// corte mas cercano con una capa que queda por debajo, si el rayo baja lo suficiente
	float c0 = (h0 - a) * (12720.0 + a + h0);
	float q0 = b * b + c0;
	float low = (up < 0.0 && q0 > 0.0) ? -c0 / (sqrt(q0) - b) : -1.0;
	if (a <= h1) {
		return vec2(0.0, low > 0.0 ? low : shell_distance(a, up, h1));
	}
	float c1 = (h1 - a) * (12720.0 + a + h1);
	float q1 = b * b + c1;
	if (up >= 0.0 || q1 <= 0.0) { return vec2(0.0, 0.0); }
	return vec2(-c1 / (sqrt(q1) - b), low > 0.0 ? low : sqrt(q1) - b);
}
// Devuelve color premultiplicado + opacidad
vec4 sky_clouds(vec3 dir, vec3 sun, float time, float dither, int steps) {
	vec4 result = vec4(0.0, 0.0, 0.0, 0.0);
	if (dir.y < 0.004 && sky_altitude < 0.01) { return result; }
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
		vec2 span = layer_span(sky_altitude, dir.y, cloud_height, cloud_height + cloud_thickness);
		float t0 = span.x;
		float len = min(span.y - t0, sky_altitude > 0.01 ? 90.0 : 7.0 * cloud_thickness + tower_amount * 14.0);
		float first = -1.0;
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
			p.y += sky_altitude;
			if (sky_altitude > 0.01) {
				// mirando a lo largo de la capa: pasos mas largos cuanto mas lejos
				ds = cloud_scale * 0.05 + t * 0.022;
				seek = min(0.02 + t * 0.006, ds);
				st_max = cloud_scale * 0.07 + t * 0.006;
			}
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
					pm.y += sky_altitude;
					if (cloud_density_at(pm, (pm.y + dot(pm.xz, pm.xz) / 12720.0 - cloud_height) / cloud_thickness, time, 1.0, 1.0) > 0.001) { t = mid; } else { lo = mid; }
				}
				// en la piel se avanza muy despacio (ahi esta el detalle) y luego cada vez mas deprisa
				st = min(0.01 + t * 0.001, seek);
				if (first < 0.0) { first = t; }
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
			vec3 tone = cloud_color;
			if (cloud_mid > 0.001) { tone = mix(tone, cloud_mid_color, cloud_mid * (1.0 - smoothstep(0.3, 0.85, beer))); }
			vec3 lit = tone * (sunlight * beer * phase * 1.05 + moonlight * beer) + ambient * mix(gray3(1.0), cloud_color, 0.5) * (0.5 + 0.5 * h) * under;
			float a = 1.0 - exp(-d * st * 22.0);
			col += lit * a * trans;
			trans *= 1.0 - a;
			t += st;
			st = min(st * 1.3, st_max);
		}
		float alpha = 1.0 - trans;
		if (first > 0.0 && (cloud_rim > 0.001 || cloud_ink > 0.001 || cloud_glow > 0.001)) {
			// Contorno: desde el primer punto tocado se mira un poco al lado y hacia el fondo. Si ahi ya no hay
			// nube, estamos en un borde (tambien en los bordes de una bola por delante de otra).
			vec3 p = dir * first;
			p.y += sky_altitude;
			vec3 toward = sun - dir * mu;
			toward /= max(length(toward), 0.05);
			vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.0001)));
			vec3 over = cross(side, dir);
			float wide = 0.02 * cloud_scale + first * 0.0065;
			vec3 light = mix(moonlight * 6.0, sunset_color * 0.6 + sun_color * 0.4, day);
			if (cloud_glow > 0.001) {
				// las partes finas dejan pasar la luz cuando el sol esta detras
				float deep = cloud_density_near(p + dir * cloud_scale * 0.16, time) + cloud_density_near(p + dir * cloud_scale * 0.36, time);
				float open = cloud_density_near(p + toward * cloud_scale * 0.12, time);
				float thin = exp(-deep * 1.1) * 0.65 + exp(-open * 3.0) * 0.35;
				col += light * thin * cloud_glow * (0.25 * pow(sat1(mu * 0.5 + 0.5), 3.0) + 1.6 * pow(sat1(mu), 14.0)) * alpha;
			}
			if (cloud_rim > 0.001) {
				float e = 1.0 - sat1(cloud_density_near(p + toward * wide + dir * wide * 9.0, time) * 3.0);
				float e2 = 1.0 - sat1(cloud_density_near(p + toward * wide * 0.45 + dir * wide * 5.0, time) * 3.0);
				col = mix(col, (cloud_rim_color * (0.08 + 1.5 * day) + moonlight * 2.0) * alpha, sat1((e * 0.35 + e2 * 0.75) * cloud_rim) * smoothstep(-0.7, 0.2, mu));
			}
			if (cloud_ink > 0.001) {
				float w = first * 0.0016 * (0.5 + cloud_ink);
				vec3 back = dir * w * 11.0;
				float n = min(min(cloud_density_near(p + side * w + back, time), cloud_density_near(p - side * w + back, time)), min(cloud_density_near(p + over * w + back, time), cloud_density_near(p - over * w + back, time)));
				float stroke = (1.0 - smoothstep(0.0, 0.25, n)) * exp(-first * 0.012);
				col = mix(col, cloud_shadow_color * 0.05 * alpha, stroke * sat1(cloud_ink * 1.6) * smoothstep(0.0, 0.12, (p.y - cloud_height) / cloud_thickness));
			}
		}
		// las nubes lejanas se funden con la bruma
		float mist = (1.0 - exp(-(sky_altitude > 0.01 ? max(first, 0.0) : t0) * (0.004 + 0.05 * haze_amount)));
		col = mix(col, far_color * alpha, mist * 0.8);
		float fade = sky_altitude > 0.01 ? 1.0 : smoothstep(0.004, 0.05, dir.y);
		result = vec4(side_tint(col / max(alpha, 0.001), dir) * alpha, alpha) * fade;
	}
	// Capa alta de copos (altocumulos): miles de nubes pequeñas que se pierden en el horizonte
	if (puffs_amount > 0.001 && result.w < 0.99 && dir.y > 0.004) {
		float size = 0.85 * puffs_scale;
		float thick = size * 0.42;
		float tc = shell_distance(0.0, dir.y, max(puffs_height - sky_altitude, 1.0));
		float span = min(shell_distance(0.0, dir.y, max(puffs_height - sky_altitude, 1.0) + thick) - tc, thick * 5.0);
		// a lo lejos el detalle seria mas fino que un pixel
		float fine = 1.0 / (1.0 + tc * tc * 0.00012 / (size * size));
		vec3 wind = cloud_wind(time) * 0.6;
		vec3 toward = normalize(vec3(sun.x, max(sun.y, 0.25), sun.z)) * 0.55;
		float hard = mix(9.0, 1.6, sqrt(cloud_softness));
		float trans = 1.0;
		float light = 0.0;
		for (int i = 0; i < 12; i++) {
			if (trans < 0.03) { break; }
			float h = (float(i) + dither) / 12.0;
			vec3 p = (dir * (tc + span * h) + wind) / size;
			float d = puff_density(p.xz, h, fine);
			if (d <= 0.0) { continue; }
			// grosor de la nube en ese punto: el borde fino se enciende y el centro queda en sombra
			float core = max(puff_density(p.xz, 0.27, fine), 0.0);
			float side = max(puff_density(p.xz + toward.xz, 0.27, fine * 0.5), 0.0);
			float od = core * 0.5 + side * 1.1 + max(core - d, 0.0) * 0.3;
			float a = 1.0 - exp(-d * hard * span / thick * 1.2);
			light += exp(-od * od * (2.0 + 45.0 * puffs_contrast) - od) * a * trans;
			trans *= 1.0 - a;
		}
		float a = 1.0 - trans;
		if (a > 0.001) {
			float lit = light / a;
			if (cloud_bands > 0.5) { lit = mix(lit, (floor(lit * cloud_bands) + smoothstep(0.35, 0.65, fract(lit * cloud_bands))) / cloud_bands, 0.8); }
			vec3 mq = (dir * (tc + span * 0.3) + wind) / size;
			float mottle = 0.55 + 0.9 * cloud_noise3(vec3(mq.x, 0.5, mq.z) * 0.61).x;   // manchas en la panza de la nube
			vec3 c = cloud_color * (mix(high_light, gray3(luma(high_light)) * sun_color, sky_stylize * 0.5) * 1.15 * lit * phase + moonlight * (0.06 + 1.3 * lit)) + ambient * mix(1.0 - 0.3 * puffs_contrast, 0.25, lit) * mottle;
			c = side_tint(mix(c, far_color, (1.0 - exp(-tc * (0.002 + 0.02 * haze_amount))) * 0.75), dir);
			a *= smoothstep(0.004, 0.09, dir.y);
			result += vec4(c * a, a) * (1.0 - result.w);
		}
	}
	if (vortex_amount > 0.001 && result.w < 0.99) {
		vec4 v = sky_vortex(dir, sun, time, day);
		result += vec4(v.rgb * v.w, v.w) * (1.0 - result.w);
	}
	if (cirrus_amount > 0.001 && result.w < 0.99 && dir.y > 0.004) {
		float tc = shell_distance(0.0, dir.y, 8.0);
		vec2 q = dir.xz * tc * 0.12 + vec2(time * cloud_speed * 0.0015, 0.0);
		float w = fbm2(q * 0.8);
		float n = fbm2(vec2(q.x * 1.5 + w * 2.6, q.y * 2.8 + w * 1.4));
		float a = smoothstep(0.48, 0.95, n + w * 0.25) * cirrus_amount * smoothstep(0.02, 0.25, dir.y);
		vec3 c = side_tint(cloud_color * (high_light * (0.6 + 0.4 * phase) + ambient * 0.5), dir);
		result += vec4(c * a, a) * (1.0 - result.w);
	}
	return vec4(result.rgb * sky_strokes(dir, sun, time), result.w);
}

#include "clima/ruido.gdshaderinc"
#include "clima/fenomenos.gdshaderinc"
void sky() {
	vec3 sun = dir_from_angles(sun_elevation, sun_azimuth);
	if (follow_light && LIGHT0_ENABLED) {
		sun = LIGHT0_DIRECTION;
	}
	vec3 dir = sky_pixel_dir(EYEDIR);
#ifndef MEDIA_RESOLUCION
	vec4 nubes = sky_clouds(dir, sun, TIME, sky_pixel > 0.5 ? 0.5 : dither_at(FRAGCOORD.xy), AT_CUBEMAP_PASS ? 10 : cloud_steps);
	vec3 c = sky_back(dir, sun, TIME) + clima_detras(dir);
	if (!AT_CUBEMAP_PASS) {
		c += sky_discs(dir, sun);
	}
	COLOR = sky_finish(clima_delante(c * (1.0 - nubes.a) + nubes.rgb, dir, sun, nubes.a));
#else
	if (AT_HALF_RES_PASS) {
		vec4 c = sky_clouds(dir, sun, TIME, sky_pixel > 0.5 ? 0.5 : dither_at(FRAGCOORD.xy), cloud_steps);
		COLOR = c.rgb;
		ALPHA = c.a;
	} else {
		vec3 c = sky_back(dir, sun, TIME) + clima_detras(dir);
		if (!AT_CUBEMAP_PASS) {
			c += sky_discs(dir, sun);
		}
		COLOR = sky_finish(clima_delante(c * (1.0 - HALF_RES_COLOR.a) + HALF_RES_COLOR.rgb, dir, sun, HALF_RES_COLOR.a));
	}
#endif
}
