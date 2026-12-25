shader_type spatial;
// Generado por Entorno Studio. Sin texturas ni UV: vale para cualquier malla.
group_uniforms Estilo;
/** Realista → dibujo. 0 = la luz se comporta como en la realidad. 1 = la luz va por bandas, como en un cómic. */
uniform float stylize : hint_range(0.0, 1.0) = 0.0;
/** Número de bandas. Cuántos escalones hay entre luz y sombra. */
uniform float band_count : hint_range(1.0, 6.0) = 2.0;
/** Suavidad de las bandas. 0 = corte seco, 1 = casi degradado. */
uniform float band_softness : hint_range(0.01, 1.0) = 0.12;
/** Color de la sombra. En dibujo la sombra no es negra: un tono frío queda muy bien. */
uniform vec3 shadow_color : source_color = vec3(0.32, 0.34, 0.55);
/** Luz envolvente. Deja que la luz pase un poco al lado oscuro. */
uniform float light_wrap : hint_range(0.0, 1.0) = 0.15;
/** Color de la zona con luz. Tiñe la parte iluminada en modo dibujo. Un tono cálido junto a una sombra fría da volumen (técnica Gooch). */
uniform vec3 lit_color : source_color = vec3(1.0, 1.0, 1.0);
/** Tamaño de la sombra. Más alto = la sombra ocupa más parte del objeto. */
uniform float shadow_size : hint_range(-0.6, 0.8) = 0.0;
/** Luz desde la cámara. La parte que miras se queda menos en sombra. */
uniform float view_light : hint_range(0.0, 1.2) = 0.0;
/** Luz de relleno. Luz del cielo que aclara las sombras. Bájala para tintas y cómic de mucho contraste. */
uniform float fill_light : hint_range(0.0, 1.0) = 1.0;
group_uniforms Pinceladas_y_tramas;
/** Pinceladas en la sombra. El borde entre luz y sombra se rompe como si estuviera pintado. Se nota con "Realista → dibujo" alto. */
uniform float brush_strength : hint_range(0.0, 1.5) = 0.0;
/** Tamaño del trazo. Más alto = trazos más pequeños. */
uniform float brush_scale : hint_range(0.5, 15.0) = 3.0;
/** Trazo animado. Las pinceladas se mueven despacio, como en un dibujo vivo. */
uniform float brush_speed : hint_range(0.0, 2.0) = 0.0;
/** Trama en la sombra. Dibuja la sombra con puntos o rayas en vez de color liso (solo en modo dibujo). */
uniform float shade_pattern : hint_range(0.0, 3.0) = 0.0;
/** Tamaño de la trama (píxeles) */
uniform float shade_size : hint_range(3.0, 40.0) = 8.0;
/** Caras planas (low poly). Cada triángulo se ve plano. Pruébalo con la Gema o con tu modelo. */
uniform float facets : hint_range(0.0, 1.0) = 0.0;
/** Tamaño de píxel. Más de 0 = dibujo a cuadritos, estilo bloques. */
uniform float texel_size : hint_range(0.0, 0.5) = 0.0;
group_uniforms Color_y_dibujo;
/** Color principal. El color del objeto (albedo): lo que se ve con luz blanca. */
uniform vec3 base_color : source_color = vec3(0.72, 0.36, 0.24);
/** Color secundario. Se mezcla según el patrón. */
uniform vec3 second_color : source_color = vec3(0.3, 0.16, 0.12);
/** Degradado hacia abajo. Tiñe la parte baja: musgo en una piedra, tierra en un bloque... */
uniform float gradient_amount : hint_range(0.0, 1.0) = 0.0;
/** Color de abajo */
uniform vec3 gradient_color : source_color = vec3(0.3, 0.35, 0.5);
/** Altura del degradado. Altura del objeto, en metros. */
uniform float gradient_height : hint_range(0.2, 20.0) = 2.0;
/** Patrón. Dibujo generado por fórmula; no necesita texturas ni UV. */
uniform float pattern_type : hint_range(0.0, 8.0) = 1.0;
/** Escala del patrón. Más alto = dibujo más pequeño. */
uniform float pattern_scale : hint_range(0.2, 20.0) = 2.5;
/** Contraste. Alto = bordes nítidos entre los dos colores. */
uniform float pattern_contrast : hint_range(0.2, 8.0) = 1.6;
/** Deformación. Retuerce franjas y vetas para que parezcan naturales. */
uniform float pattern_warp : hint_range(0.0, 3.0) = 0.6;
/** Variación de tono. Pequeños cambios de brillo que quitan aspecto de plástico. */
uniform float color_variation : hint_range(0.0, 1.0) = 0.15;
group_uniforms Reflejos;
/** Metal. 0 = madera, piedra, plástico. 1 = metal: refleja con su propio color. Evita valores intermedios. */
uniform float metalness : hint_range(0.0, 1.0) = 0.0;
/** Rugosidad. 0 = espejo, 1 = mate como la tiza. Es el ajuste que más cambia un material. */
uniform float surface_roughness : hint_range(0.02, 1.0) = 0.65;
/** Variación de rugosidad. Zonas más pulidas y más gastadas. */
uniform float roughness_variation : hint_range(0.0, 1.0) = 0.15;
/** Fuerza del brillo. 0,5 vale para casi todo lo que no es metal. */
uniform float specular_level : hint_range(0.0, 1.5) = 0.5;
/** Brillo de dibujo. Tamaño de la mancha blanca en modo dibujo. */
uniform float toon_highlight : hint_range(0.0, 1.0) = 0.3;
/** Cepillado. Estira el brillo en una dirección: acero cepillado, seda, discos de metal. */
uniform float brushed : hint_range(0.0, 1.0) = 0.0;
group_uniforms Capas_encima;
/** Barniz. Capa transparente y brillante sobre el material: pintura de coche, madera barnizada, uñas, cerámica. */
uniform float coat_strength : hint_range(0.0, 1.0) = 0.0;
/** Rugosidad del barniz. 0 = recién pulido. */
uniform float coat_roughness : hint_range(0.0, 1.0) = 0.05;
/** Purpurina. Partículas que centellean: pintura metalizada, nieve al sol, arena. */
uniform float flake_strength : hint_range(0.0, 2.0) = 0.0;
/** Finura de la purpurina */
uniform float flake_scale : hint_range(10.0, 300.0) = 90.0;
/** Color de la purpurina */
uniform vec3 flake_color : source_color = vec3(1.0, 1.0, 1.0);
/** Pelusa de tela. La tela se aclara al mirarla de lado: terciopelo, algodón, melocotón. */
uniform float sheen_strength : hint_range(0.0, 1.5) = 0.0;
/** Color de la pelusa */
uniform vec3 sheen_color : source_color = vec3(1.0, 0.95, 0.9);
/** Nieve, musgo o polvo. Cubre lo que mira hacia arriba, aunque gires el objeto. */
uniform float top_amount : hint_range(0.0, 1.0) = 0.0;
/** Color de esa capa. Blanco = nieve, verde = musgo, ocre = polvo. */
uniform vec3 top_color : source_color = vec3(0.92, 0.95, 1.0);
/** Mojado. Oscurece el color y lo hace reflejar, como tras la lluvia. */
uniform float wetness : hint_range(0.0, 1.0) = 0.0;
group_uniforms Transparencia_y_disolver;
/** Transparencia. 0 = sólido. En Godot los objetos transparentes cuestan más: úsala solo donde haga falta. */
uniform float transparency : hint_range(0.0, 1.0) = 0.0;
/** Bordes visibles. El contorno se ve más que el centro, como en una burbuja. */
uniform float edge_opacity : hint_range(0.0, 1.0) = 0.7;
/** Disolver. Hace desaparecer el objeto a trozos. En tu juego, anima este valor de 0 a 1. */
uniform float dissolve_amount : hint_range(0.0, 1.0) = 0.0;
/** Tamaño de los trozos. Más alto = trozos más pequeños. */
uniform float dissolve_scale : hint_range(0.5, 15.0) = 3.0;
/** Color del borde quemado */
uniform vec3 dissolve_color : source_color = vec3(1.0, 0.45, 0.1);
group_uniforms Relieve;
/** Fuerza. Simula bultos cambiando la normal (hacia dónde 'mira' cada punto). */
uniform float bump_strength : hint_range(0.0, 4.0) = 0.5;
/** Escala. Más alto = grano más fino. */
uniform float bump_scale : hint_range(0.5, 40.0) = 7.0;
/** Relieve del patrón. Hunde (negativo) o levanta el patrón: por ejemplo, las juntas del ladrillo. */
uniform float pattern_relief : hint_range(-2.0, 2.0) = 0.0;
group_uniforms Efectos_de_luz;
/** Luz de borde. Ilumina el contorno (fresnel). Separa al personaje del fondo. */
uniform float rim_strength : hint_range(0.0, 4.0) = 0.0;
/** Finura del borde. Más alto = línea más fina. */
uniform float rim_power : hint_range(0.5, 10.0) = 3.0;
/** Color del borde */
uniform vec3 rim_color : source_color = vec3(0.8, 0.9, 1.0);
/** Tornasol. Colores que cambian con el ángulo: pompas, cristal, nácar. */
uniform float iridescence : hint_range(0.0, 2.0) = 0.0;
/** Luz propia. El material brilla solo: lava, neones, magia. */
uniform float emission_strength : hint_range(0.0, 12.0) = 0.0;
/** Color de la luz propia */
uniform vec3 emission_color : source_color = vec3(1.0, 0.4, 0.08);
/** Solo en el patrón. 1 = brilla solo donde está el color secundario. */
uniform float emission_pattern : hint_range(0.0, 1.0) = 1.0;
/** Latido. Hace que la luz suba y baje. */
uniform float emission_pulse : hint_range(0.0, 1.0) = 0.0;
/** Luz a través. Luz que atraviesa: hojas, cera, piel, cristal fino. */
uniform float through_strength : hint_range(0.0, 3.0) = 0.0;
/** Color a través */
uniform vec3 through_color : source_color = vec3(0.9, 0.5, 0.3);
/** Luz bajo la superficie. La luz entra y sale por otro lado y suaviza las sombras: piel, cera, leche, jade. */
uniform float scatter_amount : hint_range(0.0, 1.0) = 0.0;
/** Color bajo la superficie. En la piel, rojo: es el color de la sangre. */
uniform vec3 scatter_color : source_color = vec3(1.0, 0.35, 0.2);
group_uniforms Movimiento;
/** Viento. Dobla la parte alta del objeto. Para hierba, hojas y telas. */
uniform float wind_strength : hint_range(0.0, 1.0) = 0.0;
/** Velocidad */
uniform float wind_speed : hint_range(0.0, 8.0) = 1.8;
group_uniforms;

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
// Celulas: distancia al borde entre las dos piezas mas cercanas (0 en la junta)
float surf_cells(vec3 q) {
	vec3 i = floor(q);
	vec3 f = fract(q);
	float d1 = 9.0;
	float d2 = 9.0;
	for (int z = -1; z <= 1; z++) {
		for (int y = -1; y <= 1; y++) {
			for (int x = -1; x <= 1; x++) {
				vec3 g = vec3(float(x), float(y), float(z));
				vec3 k = i + g;
				vec3 r = g + 0.8 * vec3(hash31(k), hash31(k + vec3(31.0, 7.0, 3.0)), hash31(k + vec3(5.0, 19.0, 41.0))) + gray3(0.1) - f;
				float d = dot(r, r);
				if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
			}
		}
	}
	return sqrt(d2) - sqrt(d1);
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
	else if (pattern_type < 5.5) {
		// ladrillos / placas: 1 en las juntas
		vec3 b = q;
		float row = floor(b.y * 2.0);
		b.x += 0.5 * (row - 2.0 * floor(row * 0.5));
		vec2 f = vec2(fract(b.x + b.z), fract(b.y * 2.0));
		vec2 e = min(f, vec2(1.0, 1.0) - f) * vec2(2.0, 1.0);
		v = 1.0 - smoothstep(0.03, 0.09, min(e.x, e.y));
	}
	else if (pattern_type < 6.5) {
		// madera: anillos del tronco vistos a lo largo, mas la fibra fina
		vec2 c = vec2(q.x, q.z + 0.35) + vec2(noise3(vec3(q.x, q.y * 0.25, q.z)), noise3(vec3(q.z + 7.0, q.y * 0.25, q.x))) * pattern_warp * 0.7;
		float ring = fract(length(c) * 2.2 + q.y * 0.08);
		v = ring * ring * (1.0 - smoothstep(0.88, 1.0, ring)) * 0.9 + 0.45 * (noise3(vec3(q.x * 16.0, q.y * 0.9, q.z * 16.0)) - 0.3);
	}
	else if (pattern_type < 7.5) {
		// tejido: hilos que pasan por encima y por debajo
		vec2 c = vec2(q.x + q.z, q.y) * 4.0;
		vec2 k = floor(c);
		float over = k.x + k.y;
		over = over - 2.0 * floor(over * 0.5);
		vec2 h = sin(fract(c) * 3.14159);
		v = 1.0 - mix(h.x * (0.55 + 0.45 * h.y), h.y * (0.55 + 0.45 * h.x), over);
	}
	else {
		v = 1.0 - smoothstep(0.02, 0.2, surf_cells(q + gray3(pattern_warp * 0.5 * (noise3(q * 2.0) - 0.5))));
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
// ---- Capas que se ponen encima del material ----
// Nieve, musgo o polvo en lo que mira hacia arriba. up = componente vertical de la normal en el mundo
float surf_top(vec3 p, float up) {
	if (top_amount < 0.001) { return 0.0; }
	float edge = 1.0 - top_amount * 1.5;
	return smoothstep(edge, edge + 0.22, up + (fbm3(p * 4.5) - 0.5) * 0.7);
}
// Agua en la superficie: se queda sobre todo en lo horizontal, a manchas
float surf_wet(vec3 p, float up) {
	if (wetness < 0.001) { return 0.0; }
	return sat1(wetness * (0.55 + 0.45 * sat1(up)) + (wetness - 0.5) * 0.3 + (fbm3(p * 2.2) - 0.5) * 1.6 * wetness * (1.0 - wetness * 0.5));
}
vec3 surf_layers(vec3 c, float top, float wet, float ndv) {
	c = mix(c * mix(1.0, 0.45, wet), top_color, top);
	// pelusa: la tela se aclara al mirarla de lado
	return c + sheen_color * sheen_strength * pow(1.0 - sat1(ndv), 2.5);
}
float surf_layers_rough(float r, float top, float wet) { return mix(mix(r, 0.07, wet), 0.85, top); }
// Barniz: cuanto refleja la capa transparente de encima segun el angulo
float surf_coat(float ndv) { return coat_strength * (0.04 + 0.96 * pow(1.0 - sat1(ndv), 5.0)); }
float surf_alpha(float ndv) { return 1.0 - transparency * (1.0 - edge_opacity * pow(1.0 - sat1(ndv), 2.5)); }
// Disolver: negativo = ya ha desaparecido
float surf_cut(vec3 p) {
	if (dissolve_amount < 0.001) { return 1.0; }
	return sat1((fbm3(p * dissolve_scale) - 0.2) / 0.6) - dissolve_amount * 1.02;
}
vec3 surf_burn(vec3 p) {
	if (dissolve_amount < 0.001) { return vec3(0.0, 0.0, 0.0); }
	float e = 1.0 - smoothstep(0.0, 0.09, surf_cut(p));
	return dissolve_color * e * e * 7.0;
}
// Luz difusa: de Lambert (realista) a bandas (dibujo). "light" ya incluye la sombra.
// ink = trama de puntos o rayas (0..1); solo se usa si shade_pattern esta activo
vec3 surf_diffuse(float ndl, float light, float ink) {
	// la luz que entra y sale por otro lado (piel, cera) tine y suaviza el borde de la sombra
	vec3 sc = scatter_color * scatter_amount * 0.7;
	vec3 real = clamp((gray3(ndl) + sc) / (gray3(1.0) + sc), 0.0, 1.0) * light;
	float w = sat1((ndl + light_wrap) / (1.0 + light_wrap)) * light;
	float x = w * band_count;
	float s = max(band_softness, 0.01) * 0.5;
	float toon = sat1((floor(x) + smoothstep(0.5 - s, 0.5 + s, fract(x))) / band_count);
	if (shade_pattern > 0.5) { toon = smoothstep(ink - 0.1, ink + 0.1, w * 1.7); }
	return mix(real, mix(shadow_color, lit_color, toon), stylize);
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
// Brillo del barniz y de las particulas de la pintura. n0 = normal lisa; p = punto del objeto
vec3 surf_gloss(vec3 n0, vec3 l, vec3 v, vec3 p, float light) {
	vec3 h = normalize(l + v);
	float ndl = max(dot(n0, l), 0.0);
	vec3 c = vec3(0.0, 0.0, 0.0);
	if (coat_strength > 0.001) {
		float a = max(coat_roughness * coat_roughness, 0.0025);
		float ndh = max(dot(n0, h), 0.0);
		float dd = ndh * ndh * (a * a - 1.0) + 1.0;
		float f = 0.04 + 0.96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
		c += gray3(min(a * a / (dd * dd), 400.0) * 0.25 * f * ndl * coat_strength);
	}
	if (flake_strength > 0.001) {
		vec3 k = floor(p * flake_scale);
		vec3 r = vec3(hash31(k), hash31(k + vec3(9.0, 2.0, 5.0)), hash31(k + vec3(3.0, 8.0, 1.0))) - gray3(0.5);
		c += flake_color * pow(max(dot(normalize(n0 + r * 1.1), h), 0.0), 60.0) * flake_strength * 5.0 * sqrt(ndl);
	}
	return c * light;
}
// Brillo: GGX (realista) o mancha nitida (dibujo). axis = eje vertical del objeto, para el metal cepillado
vec3 surf_specular(vec3 n, vec3 l, vec3 v, vec3 axis, vec3 albedo, float rough, float light) {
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
	float lobe = a2 / (dd * dd);
	if (brushed > 0.001) {
		// el cepillado estira el brillo a lo largo del objeto
		vec3 t = cross(axis, n);
		t = t / max(length(t), 0.001);
		vec3 b = cross(n, t);
		float at = max(a * (1.0 - 0.75 * brushed), 0.003);
		float ab = min(a * (1.0 + 5.0 * brushed), 1.0);
		float x = dot(t, h) / at;
		float y = dot(b, h) / ab;
		float e = x * x + y * y + ndh * ndh;
		lobe = 1.0 / (at * ab * e * e) * a2 / (a2 + 0.02);
	}
	vec3 real = fr * min(lobe * vis, 60.0) * ndl;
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

varying vec3 v_local;
varying vec3 v_normal;
varying vec3 v_eje;

void vertex() {
	v_local = VERTEX;
	v_normal = NORMAL;
	v_eje = normalize(MODELVIEW_NORMAL_MATRIX * vec3(0.0, 1.0, 0.0));
	VERTEX += surf_wind(VERTEX, TIME);
}

void fragment() {
	vec3 p = surf_snap(v_local);
	vec3 n0 = surf_facet(normalize(v_normal), dFdx(v_local), dFdy(v_local));
	vec3 n = surf_normal(p, n0);
	float top = surf_top(p, normalize(MODEL_NORMAL_MATRIX * n).y);
	float wet = surf_wet(p, normalize(MODEL_NORMAL_MATRIX * n0).y) * (1.0 - top);
	n = normalize(mix(n, n0, wet * 0.7));
	float pat = surf_pattern(p);
	NORMAL = normalize((VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * n, 0.0)).xyz);
	float ndv = max(dot(NORMAL, VIEW), 0.0);
	ALBEDO = surf_layers(surf_albedo(p, pat), top, wet, ndv);
	METALLIC = metalness * (1.0 - top);
	ROUGHNESS = surf_layers_rough(surf_roughness(p), top, wet);

	SPECULAR = clamp(specular_level * (1.0 - 0.6 * stylize), 0.0, 1.0);
	AO = fill_light;
	AO_LIGHT_AFFECT = 0.0;
	EMISSION = surf_rim(dot(NORMAL, VIEW)) + surf_emission(p, pat, TIME) + surf_burn(p);
}

void light() {
	// LIGHT_COLOR llega multiplicado por PI
	vec3 rgb = LIGHT_COLOR / PI;
	DIFFUSE_LIGHT += (surf_shade(NORMAL, VIEW, LIGHT, v_local, FRAGCOORD.xy, ATTENUATION, TIME) * (1.0 - METALLIC) + surf_through(NORMAL, LIGHT, VIEW)) * rgb;
	SPECULAR_LIGHT += (surf_specular(NORMAL, LIGHT, VIEW, v_eje, ALBEDO, ROUGHNESS, ATTENUATION) + surf_gloss(NORMAL, LIGHT, VIEW, surf_snap(v_local), ATTENUATION)) * rgb;
}
