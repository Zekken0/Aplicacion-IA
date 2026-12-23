// Movimiento y dibujo de las partículas. ClimaForge compila este mismo archivo como GLSL
// para su vista previa, así que debe ser válido en ambos. Todos los colores van en lineal.
//
// La posición de cada partícula es una función de su número y de un desplazamiento
// acumulado: no hay simulación, no necesita precalentarse y rodea siempre a la cámara.

uniform vec3 caja;             // tamaño de la zona que rodea a la cámara
uniform vec3 desplazamiento;   // recorrido acumulado; se repite cada caja * 32
uniform vec3 velocidad_total;  // caída + viento, para orientar las partículas estiradas
uniform float variacion_velocidad;
uniform float vaiven;
uniform float fase_vaiven;
uniform float fase_giro;
uniform float volteo;
uniform float tamano;
uniform float variacion_tamano;
uniform float estiramiento;
uniform int forma;
uniform float suavidad;
uniform vec3 color_a;
uniform vec3 color_b;
uniform float opacidad;
uniform float brillo;
uniform float parpadeo;
uniform float fase_parpadeo;
uniform vec3 luz;              // luz del clima
uniform float fase_salpicadura;
uniform float salpicadura_tamano;

const float VUELTA = 6.28318530718;

float azar(int id, int canal) {
	uint x = uint(id) * 16u + uint(canal);
	x = x * 747796405u + 2891336453u;
	x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
	x = (x >> 22u) ^ x;
	return float(x >> 8u) / 16777216.0;
}

// Centro de la partícula en el mundo.
vec3 particula_centro(int id, vec3 camara) {
	// Múltiplos de 1/32: así el desplazamiento puede reiniciarse sin saltos.
	float factor = max(round(mix(1.0 - variacion_velocidad, 1.0 + variacion_velocidad, azar(id, 3)) * 32.0), 1.0) / 32.0;
	vec3 p = vec3(azar(id, 0), azar(id, 1), azar(id, 2)) * caja + desplazamiento * factor;
	p.x += sin(fase_vaiven * (1.0 + floor(azar(id, 4) * 3.0)) + azar(id, 5) * VUELTA) * vaiven;
	p.z += cos(fase_vaiven * (1.0 + floor(azar(id, 6) * 3.0)) + azar(id, 7) * VUELTA) * vaiven;
	return camara + mod(p - camara, caja) - 0.5 * caja;
}

// Vértice en el mundo. esquina va de -0.5 a 0.5; metros_pixel es lo que mide un píxel a 1 m.
vec3 particula_vertice(int id, vec2 esquina, vec3 camara, vec3 derecha, vec3 arriba, float metros_pixel, out vec4 color) {
	vec3 centro = particula_centro(id, camara);
	vec3 rel = centro - camara;
	float dist = length(rel);
	color = vec4(0.0);
	if (centro.y < altura_en(centro.xz)) {
		return centro; // bajo techo o bajo el suelo
	}

	// Aparecen y desaparecen poco a poco en los bordes de la zona y muy cerca de la cámara.
	float borde = 1.0 - smoothstep(0.7, 1.0, length(rel.xz) / (0.5 * caja.x));
	borde *= 1.0 - smoothstep(0.75, 1.0, abs(rel.y) / (0.5 * caja.y));
	float t = tamano * mix(1.0 - variacion_tamano, 1.0 + variacion_tamano, azar(id, 8));
	borde *= smoothstep(0.3, 1.5 + t, dist);

	// Nunca más finas que un píxel: en su lugar se vuelven más transparentes.
	float ancho = max(t, dist * metros_pixel);
	float alfa = opacidad * borde * t / ancho;
	alfa *= mix(1.0, 0.5 + 0.5 * sin(fase_parpadeo * (1.0 + floor(azar(id, 9) * 3.0)) + azar(id, 10) * VUELTA), parpadeo);

	vec3 base = mix(color_a, color_b, azar(id, 11));
	color = vec4(base * (luz + vec3(brillo)), alfa);

	if (estiramiento > 1.01 && length(velocidad_total) > 0.001) {
		vec3 eje = normalize(velocidad_total);
		vec3 lado = cross(eje, rel);
		lado = length(lado) > 0.0001 ? normalize(lado) : derecha;
		return centro + lado * esquina.x * ancho + eje * esquina.y * max(t * estiramiento, ancho);
	}
	float vueltas = (1.0 + floor(azar(id, 12) * 2.0)) * (azar(id, 13) < 0.5 ? -1.0 : 1.0);
	float a = fase_giro * vueltas + azar(id, 14) * VUELTA;
	vec2 c = esquina * ancho;
	c.x *= mix(1.0, cos(fase_giro * (3.0 - abs(vueltas)) + azar(id, 15) * VUELTA), volteo);
	c = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
	return centro + derecha * c.x + arriba * c.y;
}

float ruido_puff(vec2 p, int id) {
	ivec2 i = ivec2(floor(p));
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	int s = id * 97 + i.x + i.y * 13;
	return mix(mix(azar(s, 0), azar(s + 1, 0), f.x), mix(azar(s + 13, 0), azar(s + 14, 0), f.x), f.y);
}

// Color final. esquina va de -0.5 a 0.5.
vec4 particula_color(vec4 color, vec2 esquina, int id) {
	vec2 p = esquina * 2.0;
	float r = length(p);
	float a = 0.0;
	float sombra = 1.0;
	if (forma == 0) { // gota
		a = (1.0 - smoothstep(1.0 - suavidad, 1.0, abs(p.x))) * (1.0 - smoothstep(0.3, 1.0, abs(p.y)));
	} else if (forma == 1) { // disco
		a = 1.0 - smoothstep(1.0 - suavidad, 1.0, r);
	} else if (forma == 2) { // copo de seis brazos
		float sector = VUELTA / 6.0;
		float ang = mod(atan(p.y, p.x) + 0.5 * sector, sector) - 0.5 * sector;
		vec2 q = r * vec2(cos(ang), abs(sin(ang)));
		float g = 0.035 + 0.10 * suavidad;
		float brazo = 1.0 - smoothstep(0.03, 0.03 + g, q.y);
		float r1 = abs((q.x - 0.45) - q.y * 0.6);
		float r2 = abs((q.x - 0.68) - q.y * 0.6);
		float ramas = (1.0 - smoothstep(0.03, 0.03 + g, min(r1, r2))) * (1.0 - smoothstep(0.18, 0.26, q.y));
		a = max(max(brazo, ramas), 1.0 - smoothstep(0.12, 0.2, r)) * (1.0 - smoothstep(0.88, 1.0, r));
	} else if (forma == 3) { // granizo
		a = 1.0 - smoothstep(1.0 - suavidad, 1.0, r);
		sombra = 0.65 + 0.35 * (1.0 - clamp(length(p - vec2(-0.3, 0.3)), 0.0, 1.0)) + 0.25 * (1.0 - smoothstep(0.1, 0.35, length(p - vec2(-0.35, 0.35))));
	} else if (forma == 4) { // hoja
		float media = 0.5 * (1.0 - p.y * p.y) * (1.0 - 0.35 * p.y);
		a = 1.0 - smoothstep(media - 0.3 * suavidad * media, media + 0.001, abs(p.x));
		a *= 1.0 - step(1.0, abs(p.y));
		float nervio = min(abs(p.x), abs(fract(p.y * 3.0 - abs(p.x) * 2.0) - 0.5) * 0.35 + 0.02);
		sombra = mix(0.65, 1.0, smoothstep(0.0, 0.06, nervio));
	} else if (forma == 5) { // destello
		a = (exp(-r * r * mix(14.0, 3.0, suavidad)) + 0.8 * exp(-r * r * 60.0)) * (1.0 - smoothstep(0.7, 1.0, r));
	} else if (forma == 7) { // pétalo
		vec2 q = vec2(p.x, p.y * 0.9 - 0.05);
		float media = 0.72 * sqrt(max(1.0 - q.y * q.y, 0.0)) * (0.62 + 0.38 * q.y);
		float muesca = smoothstep(0.0, 0.14, length(vec2(q.x * 0.8, q.y - 1.0)) - 0.12);
		a = (1.0 - smoothstep(media - 0.12 * suavidad - 0.02, media + 0.01, abs(q.x))) * muesca;
		sombra = mix(0.78, 1.08, smoothstep(-1.0, 0.8, q.y)) - 0.10 * (1.0 - smoothstep(0.0, 0.08, abs(q.x)));
	} else if (forma == 8) { // escombro: fragmento irregular
		float ang = atan(p.y, p.x) / VUELTA + 0.5;
		float lados = 5.0 + floor(azar(id, 20) * 3.0);
		float i = floor(ang * lados);
		float r0 = 0.45 + 0.5 * azar(id * 31 + int(i), 21);
		float r1 = 0.45 + 0.5 * azar(id * 31 + int(mod(i + 1.0, lados)), 21);
		float limite = mix(r0, r1, fract(ang * lados));
		a = 1.0 - smoothstep(limite - 0.25 * suavidad - 0.02, limite, r);
		sombra = 0.6 + 0.4 * azar(id * 31 + int(i), 22);
	} else { // humo o polvo
		float n = 0.65 * ruido_puff(p * 1.7 + 8.0, id) + 0.35 * ruido_puff(p * 3.9 + 8.0, id + 5);
		a = (1.0 - smoothstep(1.0 - suavidad, 1.0, r)) * smoothstep(0.15, 0.85, n + 0.35 * (1.0 - r));
	}
	return vec4(color.rgb * sombra, clamp(color.a * a, 0.0, 1.0));
}

// --- Salpicaduras: anillos sobre la superficie y gotas que rebotan ---

// Cada salpicadura vive un ciclo en un punto al azar y reaparece en otro.
vec3 salpicadura_vertice(int id, vec2 esquina, vec3 camara, vec3 derecha, float metros_pixel, out vec4 color, out float vida, out int semilla) {
	float f = fase_salpicadura + azar(id, 0);
	vida = fract(f);
	semilla = id + int(floor(f)) * 60013;
	vec2 xz = vec2(azar(semilla, 1), azar(semilla, 2)) * caja.xz;
	xz = camara.xz + mod(xz - camara.xz, caja.xz) - 0.5 * caja.xz;
	float y = altura_en(xz);
	color = vec4(0.0);
	if (y < mapa.w + 0.5 || abs(y - camara.y) > 0.5 * caja.y) {
		return camara; // ahí no hay superficie, o queda fuera de la zona de lluvia
	}
	vec3 centro = vec3(xz.x, y, xz.y);
	float dist = distance(centro, camara);
	float t = salpicadura_tamano * mix(0.6, 1.4, azar(semilla, 3));
	float ancho = max(t, 2.0 * dist * metros_pixel);
	float alfa = min(opacidad * 1.6, 1.0) * t / ancho;
	alfa *= 1.0 - smoothstep(0.7, 1.0, length(xz - camara.xz) / (0.5 * caja.x));
	color = vec4(mix(color_a, color_b, azar(semilla, 4)) * (luz + vec3(brillo)), alfa);
	if (azar(semilla, 5) < 0.5) {
		centro.y += 0.015 + 0.002 * dist;
		return centro + vec3(esquina.x, 0.0, esquina.y) * ancho * 2.0;
	}
	return centro + derecha * esquina.x * ancho * 1.5 + vec3(0.0, (esquina.y + 0.5) * ancho, 0.0);
}

vec4 salpicadura_color(vec4 color, vec2 esquina, float vida, int semilla) {
	float a = 0.0;
	if (azar(semilla, 5) < 0.5) { // anillo que se abre
		float r = length(esquina) * 2.0;
		a = (1.0 - smoothstep(0.0, 0.16, abs(r - mix(0.1, 0.84, sqrt(vida))))) * 0.7;
	} else { // gotas en parábola
		vec2 p = vec2(esquina.x * 2.0, esquina.y + 0.5);
		for (int i = 0; i < 5; i++) {
			float lado = (float(i) - 2.0) * 0.4 + (azar(semilla, 6 + i) - 0.5) * 0.3;
			float alto = mix(0.35, 0.85, azar(semilla, 11 + (i % 4)));
			vec2 gota = vec2(lado * vida, 4.0 * alto * vida * (1.0 - vida));
			a = max(a, 1.0 - smoothstep(0.03, 0.10, length((p - gota) * vec2(1.5, 1.0))));
		}
	}
	return vec4(color.rgb, clamp(color.a * a * (1.0 - vida * vida), 0.0, 1.0));
}
