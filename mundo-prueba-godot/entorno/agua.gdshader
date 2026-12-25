shader_type spatial;
render_mode cull_disabled, depth_draw_always;
// Generado por Entorno Studio. Trabaja en coordenadas del mundo: vale para cualquier malla
// (un plano, un río, un estanque) y varias piezas juntas encajan sin costuras.
uniform sampler2D pantalla : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D fondo : hint_depth_texture, filter_nearest, repeat_disable;

group_uniforms Control_desde_agua_gd;
/** Reloj compartido con la física. Negativo = usa TIME. */
uniform float tiempo = -1.0;
uniform vec3 sol_dir = vec3(0.207405, 0.0697565, -0.975765);
uniform vec3 sol_luz = vec3(1.60587, 0.597608, 0.10592);
uniform vec3 ambiente = vec3(0.323212, 0.266807, 0.257202);
uniform vec4 drops[16];
group_uniforms Color_y_transparencia;
/** Color en lo poco profundo. Tono del agua cuando hay poco fondo. */
uniform vec3 shallow_color : source_color = vec3(0.36, 0.88, 0.95);
/** Color en lo profundo. Tono donde ya no se ve el fondo. */
uniform vec3 deep_color : source_color = vec3(0.07, 0.42, 0.8);
/** Transparencia (m). Cuántos metros de agua atraviesa la luz. 0,3 = barro, 5 = lago, 20 = piscina. */
uniform float clarity : hint_range(0.1, 30.0) = 5.0;
/** Paso a color profundo (m). A qué profundidad cambia del primer color al segundo. */
uniform float color_depth : hint_range(0.2, 20.0) = 3.5;
/** Refracción. Cuánto se deforma lo que está debajo. */
uniform float refraction : hint_range(0.0, 2.0) = 0.5;
/** Reflejo. Cuánto refleja el cielo, sobre todo mirando de lado. */
uniform float reflection : hint_range(0.0, 1.5) = 1.0;
/** Rugosidad. 0 = espejo perfecto. */
uniform float water_roughness : hint_range(0.01, 1.0) = 0.05;
/** Destellos del sol. Brillos del sol en la superficie. */
uniform float sun_glints : hint_range(0.0, 4.0) = 1.0;
/** Luz a través de la ola. Las crestas se iluminan cuando el sol queda detrás. */
uniform float wave_glow : hint_range(0.0, 3.0) = 0.5;
group_uniforms Estilo;
/** Realista → dibujo. 0 = agua real. 1 = colores planos, espuma nítida y brillos recortados. */
uniform float water_stylize : hint_range(0.0, 1.0) = 1.0;
/** Escalones de color. Franjas de color según la profundidad (solo en modo dibujo). */
uniform float depth_steps : hint_range(1.0, 8.0) = 3.0;
/** Caras planas (low poly). Superficie a triángulos, estilo low poly. */
uniform float low_poly : hint_range(0.0, 1.0) = 0.0;
/** Tamaño de píxel (m). Más de 0 = agua pixelada, estilo retro. */
uniform float pixel_size : hint_range(0.0, 0.5) = 0.0;
/** Brillo propio. Agua mágica: la espuma y las líneas de luz brillan solas. */
uniform float glow_strength : hint_range(0.0, 6.0) = 0.0;
/** Brillo en todo el líquido. 0 = solo brillan la espuma y las líneas. Alto = lava o líquido radiactivo. */
uniform float glow_base : hint_range(0.0, 1.0) = 0.06;
/** Color del brillo */
uniform vec3 glow_color : source_color = vec3(0.2, 0.95, 1.0);
group_uniforms Olas;
/** Altura (m). Altura de las olas grandes. 0 = agua quieta. */
uniform float wave_height : hint_range(0.0, 4.0) = 0.22;
/** Distancia entre olas (m). Olas largas = mar abierto. Cortas = viento sobre un lago. */
uniform float wave_length : hint_range(1.0, 80.0) = 9.0;
/** Dirección (°). Hacia dónde avanzan. */
uniform float wave_direction : hint_range(-180.0, 180.0) = 25.0;
/** Desorden. 0 = todas en la misma dirección, 1 = mar revuelto. */
uniform float wave_spread : hint_range(0.0, 1.0) = 0.55;
/** Crestas afiladas. 0 = redondas, 1 = picudas. */
uniform float wave_choppiness : hint_range(0.0, 1.0) = 0.7;
/** Velocidad. 1 = la velocidad que tendrían en la realidad. */
uniform float wave_speed : hint_range(0.0, 3.0) = 1.0;
group_uniforms Ondas_y_corriente;
/** Fuerza de las ondas. Rizado pequeño de la superficie. */
uniform float ripple_strength : hint_range(0.0, 4.0) = 0.35;
/** Escala de las ondas. Más alto = ondas más pequeñas. */
uniform float ripple_scale : hint_range(0.2, 8.0) = 1.5;
/** Corriente (m/s). 0 = lago, 1-3 = río. Arrastra las ondas, la espuma y los objetos. */
uniform float flow_speed : hint_range(0.0, 5.0) = 0.15;
/** Dirección de la corriente (°) */
uniform float flow_direction : hint_range(-180.0, 180.0) = 60.0;
group_uniforms Espuma;
/** Color */
uniform vec3 foam_color : source_color = vec3(1.0, 1.0, 1.0);
/** En orillas y objetos (m). Profundidad hasta la que aparece espuma alrededor de lo que toca el agua. */
uniform float shore_foam : hint_range(0.0, 3.0) = 0.7;
/** En las crestas. Borreguillos blancos en lo alto de las olas. */
uniform float crest_foam : hint_range(0.0, 1.0) = 0.25;
/** Escala. Más alto = espuma y burbujas más pequeñas. */
uniform float foam_scale : hint_range(0.2, 6.0) = 0.9;
/** Líneas en la superficie. Red de líneas blancas sobre el agua, como en los dibujos. */
uniform float foam_lines : hint_range(0.0, 1.0) = 0.0;
/** Burbujas. Burbujitas que se forman y estallan en la orilla, en las crestas y donde cae algo. */
uniform float foam_bubbles : hint_range(0.0, 1.0) = 0.6;
/** Vaivén en la orilla. La espuma avanza y se retira, como cuando rompe una ola pequeña. */
uniform float shore_wash : hint_range(0.0, 1.0) = 0.6;
group_uniforms Salpicaduras;
/** Gotas. Cuántas gotas saltan. 0 = solo ondas. Cuanto más fuerte es el golpe, más gotas. */
uniform float splash_drops : hint_range(0.0, 1.0) = 0.85;
/** Altura de las gotas. Lo alto que salta el agua. */
uniform float splash_height : hint_range(0.0, 3.0) = 1.0;
group_uniforms Luz_en_el_fondo__custicas_;
/** Fuerza. Líneas de luz que bailan en el fondo, como en una piscina. */
uniform float caustic_strength : hint_range(0.0, 5.0) = 0.7;
/** Escala. Más alto = red más fina. */
uniform float caustic_scale : hint_range(0.1, 4.0) = 0.5;
/** Velocidad */
uniform float caustic_speed : hint_range(0.0, 4.0) = 1.0;
/** Arcoíris. Separa los colores en los bordes de la luz. */
uniform float caustic_dispersion : hint_range(0.0, 2.0) = 0.35;
group_uniforms Bajo_el_agua;
/** Color. Color que lo envuelve todo cuando la cámara está dentro. */
uniform vec3 under_color : source_color = vec3(0.1, 0.55, 0.85);
/** Visibilidad (m). Hasta dónde se ve buceando. */
uniform float under_visibility : hint_range(1.0, 80.0) = 24.0;
/** Rayos de luz. Haces de sol que bajan desde la superficie. */
uniform float ray_strength : hint_range(0.0, 4.0) = 1.0;
/** Ondulación de la vista. La imagen se mueve un poco, como al abrir los ojos bajo el agua. */
uniform float under_distort : hint_range(0.0, 2.0) = 0.35;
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
// ---- AGUA: olas, ondas, espuma, color, luz en el fondo y vista desde dentro ----
// "drops" son hasta 16 ondas circulares: x, z, momento en que empiezan, fuerza.

vec2 water_pixel(vec2 p) {
	if (pixel_size < 0.005) { return p; }
	return (floor(p / pixel_size) + vec2(0.5, 0.5)) * pixel_size;
}
float water_drops(vec2 p, float time) {
	float h = 0.0;
	for (int i = 0; i < 16; i++) {
		vec4 d = drops[i];
		float age = time - d.z;
		if (d.w <= 0.0 || age < 0.0 || age > 6.0) { continue; }
		float x = distance(p, d.xy) - age * 1.6;
		h += d.w * sin(x * 7.0) * exp(-x * x * 2.2) * exp(-age * 0.9) * smoothstep(0.0, 0.15, age);
	}
	return h;
}
// Olas de Gerstner: cada punto se mueve en circulo, por eso las crestas salen afiladas.
vec3 water_displace(vec2 p, float time) {
	vec3 o = vec3(0.0, 0.0, 0.0);
	float size = 1.0;
	for (int i = 0; i < 6; i++) {
		float n = float(i);
		float a = radians(wave_direction + wave_spread * 90.0 * sin(n * 2.4));
		vec2 d = vec2(sin(a), -cos(a));
		float k = 6.2831853 / (wave_length * size);
		float amp = wave_height * 0.27 * size;
		float ph = dot(d, p) * k - sqrt(9.81 * k) * wave_speed * time + n * 1.7;
		o.y += amp * sin(ph);
		o += vec3(d.x, 0.0, d.y) * (amp * wave_choppiness * cos(ph));
		size *= 0.64;
	}
	o.y += water_drops(p, time);
	return o;
}
vec3 water_wave_normal(vec2 p, float time) {
	float e = 0.06;
	vec3 a = water_displace(p, time);
	vec3 b = water_displace(p + vec2(e, 0.0), time) - a + vec3(e, 0.0, 0.0);
	vec3 c = water_displace(p + vec2(0.0, e), time) - a + vec3(0.0, 0.0, e);
	return normalize(cross(c, b));
}
vec2 water_flow_dir() {
	float a = radians(flow_direction);
	return vec2(sin(a), -cos(a));
}
float ripple_layer(vec2 p, float time) {
	return noise2(p + vec2(time * 0.45, time * 0.2)) + 0.55 * noise2(vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.1 - vec2(time * 0.35, -time * 0.55))
		+ 0.28 * noise2(vec2(p.x * 0.42 + p.y * 0.91, p.y * 0.42 - p.x * 0.91) * 4.7 + vec2(-time * 0.6, time * 0.75));
}
// La corriente arrastra dos copias del dibujo que se turnan, para que nunca se estire.
float ripple_flow(vec2 p, vec2 flow, float time) {
	float c = time * 0.4 + noise2(p * 0.1);
	float a = fract(c);
	float b = fract(c + 0.5);
	vec2 pa = (p - flow * (a - 0.5) * 2.5) * ripple_scale;
	vec2 pb = (p - flow * (b - 0.5) * 2.5) * ripple_scale + vec2(37.2, 11.7);
	return mix(ripple_layer(pa, time), ripple_layer(pb, time), abs(a * 2.0 - 1.0));
}
// far (0..1) suaviza las ondas lejanas para que no parpadeen
vec3 water_normal(vec2 p, vec3 wave_n, vec2 flow, float time, float far) {
	float e = 0.05 / ripple_scale;
	float h = ripple_flow(p, flow, time);
	vec2 g = vec2(ripple_flow(p + vec2(e, 0.0), flow, time) - h, ripple_flow(p + vec2(0.0, e), flow, time) - h) / e;
	g *= ripple_strength * 0.075 / ripple_scale * (1.0 - far * 0.85);
	return normalize(wave_n + vec3(-g.x, 0.0, -g.y));
}
// Distancia al borde entre celdas de Voronoi animadas: red de lineas de luz o de espuma
float water_cells(vec2 p, float time) {
	vec2 c = floor(p);
	vec2 f = fract(p);
	float d1 = 8.0;
	float d2 = 8.0;
	for (int y = -1; y <= 1; y++) {
		for (int x = -1; x <= 1; x++) {
			vec2 g = vec2(float(x), float(y));
			float h = hash21(c + g);
			vec2 o = vec2(0.5, 0.5) + 0.42 * vec2(sin(time + h * 6.28), cos(time * 0.9 + h * 17.0));
			float d = length(g + o - f);
			if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
		}
	}
	return d2 - d1;
}
float caustic_net(vec2 p, float time) {
	vec2 w = vec2(noise2(p * 1.3 + vec2(time * 0.3, 0.0)), noise2(p * 1.3 + vec2(5.0, time * 0.25))) * 0.7;
	float a = water_cells(p + w, time);
	float b = water_cells(vec2(p.y, -p.x) * 1.37 + w + vec2(7.3, 2.1), time * 1.2);
	float la = 1.0 - smoothstep(0.0, 0.32, a);
	float lb = 1.0 - smoothstep(0.0, 0.32, b);
	if (water_stylize > 0.5) { return smoothstep(0.45, 0.55, max(la, lb * 0.6)); }
	return la * la * 0.75 + lb * lb * 0.45 + la * lb * 1.6;
}
// Luz concentrada por las olas sobre el punto p, que esta "depth" metros bajo el agua
vec3 water_caustics(vec3 p, vec3 sun, float depth, float time) {
	if (caustic_strength < 0.001 || depth <= 0.0) { return vec3(0.0, 0.0, 0.0); }
	vec2 q = p.xz + sun.xz / max(sun.y + 0.6, 0.35) * depth;
	q = water_pixel(q) * caustic_scale;
	float t = time * caustic_speed;
	float s = caustic_dispersion * 0.06;
	vec3 c = gray3(caustic_net(q, t));
	if (s > 0.001) {
		c.x = caustic_net(q + vec2(s, s), t);
		c.z = caustic_net(q - vec2(s, s), t);
	}
	return c * caustic_strength * smoothstep(0.0, 0.35, depth) * exp(-depth / (under_visibility * 0.8)) * smoothstep(0.0, 0.25, sun.y);
}
vec3 water_absorb() { return (vec3(1.04, 1.04, 1.04) - deep_color * 0.75) / max(clarity, 0.05); }
vec3 water_transmit(float path) { return exp(-water_absorb() * path); }
vec3 water_body(float depth) {
	float k = 1.0 - exp(-max(depth, 0.0) / max(color_depth, 0.05));
	float q = floor(k * depth_steps + 0.5) / depth_steps;
	return mix(shallow_color, deep_color, mix(k, q, water_stylize));
}
float water_fresnel(float ndv) {
	float real = 0.02 + 0.98 * pow(1.0 - sat1(ndv), 5.0);
	return mix(real, smoothstep(0.55, 0.62, 1.0 - sat1(ndv)) * 0.35, water_stylize * 0.8);
}
float water_glint(vec3 n, vec3 l, vec3 v) {
	float ndh = max(dot(n, normalize(l + v)), 0.0);
	float real = pow(ndh, mix(1400.0, 30.0, sqrt(water_roughness))) * mix(22.0, 0.5, sqrt(water_roughness));
	float toon = smoothstep(0.988, 0.992, ndh) * 1.6;
	return mix(real, toon, water_stylize) * sun_glints;
}
// --- Salpicaduras: 48 gotas por cada onda fuerte ---
// Posicion de una gota (xyz) y su radio (w; 0 = no existe). Sale despedida y cae por su peso.
vec4 splash_droplet(float id, float time) {
	int i = int(floor((id + 0.5) / 48.0));
	float k = id - float(i) * 48.0;
	vec4 d = drops[i];
	float age = time - d.z;
	if (d.w < 0.05 || age < 0.0 || age > 3.0 || (k + 0.5) / 48.0 > sat1(d.w * 4.0) * splash_drops) { return vec4(0.0, 0.0, 0.0, 0.0); }
	float seed = fract(d.z * 0.37) * 50.0 + float(i);
	float h1 = hash21(vec2(k * 1.7 + 0.3, seed));
	float h2 = hash21(vec2(k * 2.3 + 9.1, seed + 3.0));
	float h3 = hash21(vec2(k * 3.1 + 4.7, seed + 7.0));
	float v = sqrt(d.w) * 5.5 * splash_height;
	float a = 6.2831853 * h1;
	float side = v * (0.12 + 0.38 * h2);
	float up = v * (0.45 + 0.6 * h3);
	float from = 0.1 + 0.4 * d.w;
	if (fract(k / 6.0) < 0.1) {
		// chorrito central: el hueco se cierra y lanza agua hacia arriba
		age -= 0.22 + 0.1 * h2;
		side *= 0.15;
		up = v * (0.8 + 0.5 * h3);
		from = 0.03;
	}
	float y = up * age - 4.905 * age * age;
	if (age < 0.0 || y < -0.15) { return vec4(0.0, 0.0, 0.0, 0.0); }
	vec2 p = d.xy + vec2(cos(a), sin(a)) * (from + side * age);
	float r = (0.01 + 0.034 * h2 * h2) * (0.7 + d.w) * mix(1.0, 1.9, water_stylize);
	return vec4(p.x, water_displace(d.xy, d.z).y + y, p.y, max(r, pixel_size * 0.4));
}
// Esquina del cuadrado que dibuja la gota: mira a la camara y se estira en la direccion en que vuela
vec3 splash_corner(vec3 c, vec3 eye, float time) {
	vec4 a = splash_droplet(c.z, time);
	if (a.w <= 0.0) { return vec3(0.0, -10000.0, 0.0); }
	vec3 go = a.xyz - splash_droplet(c.z, time - 0.012).xyz;
	float len = length(go);
	if (len > 0.3 || len < 0.0001) { go = vec3(0.0, 1.0, 0.0); len = 0.0; }
	go = pixel_size > 0.005 ? vec3(0.0, 1.0, 0.0) : normalize(go);
	vec3 right = normalize(cross(go, eye - a.xyz) + vec3(0.00001, 0.0, 0.0));
	return a.xyz + right * (c.x * a.w) + go * (c.y * (a.w + (pixel_size > 0.005 ? 0.0 : len * 0.5)));
}
// Devuelve opacidad y brillo dentro del cuadrado (q de -1 a 1)
vec2 splash_shape(vec2 q) {
	if (pixel_size > 0.005) { return vec2(1.0, 0.0); }
	float d = length(q);
	float edge = 1.0 - smoothstep(mix(0.75, 0.92, water_stylize), 1.0, d);
	float real = 0.45 + 0.5 * smoothstep(0.3, 0.9, d);
	return vec2(edge * mix(real, 1.0, water_stylize), (1.0 - smoothstep(0.1, 0.3, length(q - vec2(-0.3, 0.35)))) * 0.8);
}
// Mancha de espuma que queda donde ha caido algo
float splash_foam(vec2 p, float time) {
	float s = 0.0;
	for (int i = 0; i < 16; i++) {
		vec4 d = drops[i];
		float age = time - d.z;
		if (d.w < 0.05 || age < 0.0 || age > 6.0) { continue; }
		float r = (0.25 + 1.5 * sqrt(d.w) * (1.0 - exp(-age * 2.5)));
		s = max(s, (1.0 - smoothstep(r * 0.35, r, distance(p, d.xy))) * exp(-age * 0.75) * sat1(d.w * 5.0));
	}
	return s * sat1(splash_drops * 1.5);
}
// Burbujas redondas que crecen y estallan. amount (0..1) = cuantas hay
float water_bubbles(vec2 p, float amount, float time) {
	if (amount < 0.01) { return 0.0; }
	vec2 c = floor(p);
	vec2 f = fract(p);
	float s = 0.0;
	for (int y = -1; y <= 1; y++) {
		for (int x = -1; x <= 1; x++) {
			vec2 g = vec2(float(x), float(y));
			float h = hash21(c + g + vec2(11.0, 5.0));
			float life = time * (0.2 + 0.3 * h) + h * 17.0;
			float k = hash21(c + g + vec2(floor(life) * 3.0, 29.0));
			if (k > amount) { continue; }
			vec2 o = vec2(0.25, 0.25) + 0.5 * vec2(fract(k * 37.0), fract(h * 53.0));
			float r = (0.16 + 0.3 * fract(h * 91.0)) * smoothstep(0.0, 0.35, fract(life)) * (1.0 - smoothstep(0.96, 1.0, fract(life)));
			vec2 q = (f - g - o) / max(r, 0.01);
			float d = length(q);
			if (d > 1.0) { continue; }
			float rim = smoothstep(0.55, 0.85, d) * (1.0 - smoothstep(0.92, 1.0, d));
			s = max(s, max(0.18 + 0.75 * rim, 1.0 - smoothstep(0.12, 0.25, length(q - vec2(-0.35, 0.35)))));
		}
	}
	return s;
}
// far (0..1) quita las burbujas lejanas, que solo se verian como ruido
// depth = metros de agua bajo este punto; crest = altura relativa de la ola (-1..1)
float water_foam(vec2 p, vec2 flow, float depth, float crest, float time, float far) {
	vec2 q = p * foam_scale;
	float fl = ripple_flow(q / max(ripple_scale, 0.01), flow * foam_scale / max(ripple_scale, 0.01), time) / 1.83;
	float cells = 1.0 - smoothstep(0.02, 0.28, water_cells(q * 0.8 + vec2(fl, -fl) * 0.9 - flow * time * 0.4 * foam_scale, time * 0.6));
	float tex = mix(fl * 0.75 + cells * 0.35, cells, water_stylize * 0.75);
	// encaje fino: la espuma real esta llena de huecos
	tex -= (noise2(q * 7.0 - flow * time * 5.0) * 0.55 + noise2(q * 17.0 - flow * time * 12.0) * 0.45) * 0.62 * (1.0 - water_stylize) * (1.0 - far);
	float shore = 0.0;
	if (shore_foam > 0.001) {
		// el agua sube y baja por la orilla
		float wash = 1.0 + shore_wash * 0.65 * sin(time * 1.1 + noise2(p * 0.22) * 9.0);
		float x = sat1(depth / (shore_foam * wash));
		// franjas que llegan a la orilla
		float band = 0.5 + 0.5 * sin(x * 9.0 + time * 1.3 + fl * 3.0);
		shore = (1.0 - x) * (0.55 + 0.45 * band) + (1.0 - smoothstep(0.0, 0.12, x)) * 0.5;
	}
	float cap = smoothstep(1.0 - crest_foam * 0.9, 1.5 - crest_foam * 0.9, crest) * step(0.001, crest_foam) * mix(0.62, 0.85, water_stylize);
	float hit = splash_foam(p, time);
	float f = sat1(shore + cap + hit * 0.85);
	float soft = mix(0.4, 0.04, max(water_stylize, 0.0));
	float foam = smoothstep(1.0 - f, 1.0 - f + soft, tex * 0.85 + 0.12) * smoothstep(0.0, 0.1, f);
	if (foam_lines > 0.001) {
		// red de lineas blancas, como el mar de los dibujos
		vec2 w = p * foam_scale * 0.75 - flow * time * 0.75 * foam_scale;
		w += vec2(noise2(w * 1.7 + vec2(time * 0.15, 0.0)), noise2(w * 1.7 + vec2(7.0, time * 0.13))) * 0.6;
		float net = water_cells(w, time * 0.5);
		float thick = 0.035 + 0.075 * noise2(p * 0.35 + vec2(3.0, time * 0.1));
		foam = max(foam, (1.0 - smoothstep(thick * 0.55, thick, net)) * foam_lines * smoothstep(0.3, 0.55, noise2(p * 0.16 + vec2(time * 0.04, 8.0))));
	}
	if (foam_bubbles > 0.001 && far < 0.99) {
		float zone = shore_foam > 0.001 ? (1.0 - smoothstep(0.2, 1.0, depth / (shore_foam * 1.8))) * smoothstep(0.25, 0.6, noise2(p * 0.9 + vec2(time * 0.05, 0.0))) : 0.0;
		zone = max(zone, sat1(hit * 1.6) + cap * 0.5);
		vec2 b = (p - flow * time) * 6.5 * foam_scale;
		float s = max(water_bubbles(b, zone * foam_bubbles, time), 0.8 * water_bubbles(b * 1.9 + vec2(7.3, 1.9), zone * foam_bubbles, time));
		foam = max(foam, s * (1.0 - far));
	}
	return foam;
}
// Luz del sol que atraviesa la cresta de la ola a contraluz
float water_backlight(vec3 l, vec3 v, float crest) {
	return wave_glow * pow(sat1(dot(v, -normalize(vec3(l.x, l.y * 0.3, l.z)))), 3.0) * sat1(crest * 0.6 + 0.4);
}
// 1 = desde abajo la superficie es un espejo (fuera de la "ventana de Snell")
float water_mirror_below(vec3 n, vec3 v) {
	float c = abs(dot(n, v));
	return smoothstep(0.92, 1.04, 1.77 * (1.0 - c * c));
}
// --- Dentro del agua ---
vec3 under_transmit(float dist) {
	vec3 tint = (vec3(1.05, 1.05, 1.05) - under_color) * 1.6 + gray3(0.35);
	return exp(-tint * dist * 1.5 / under_visibility);
}
// Rayos de luz: se recorre la mirada y se suma la luz que baja por cada punto
float under_rays(vec3 eye, vec3 dir, float dist, float level, vec3 sun, float time, float dither) {
	if (ray_strength < 0.001) { return 0.0; }
	float len = min(dist, under_visibility);
	float s = 0.0;
	for (int i = 0; i < 12; i++) {
		float t = len * (float(i) + dither) / 12.0;
		vec3 p = eye + dir * t;
		float d = level - p.y;
		if (d < 0.0) { continue; }
		vec2 q = (p.xz + sun.xz / max(sun.y + 0.6, 0.35) * d) * caustic_scale * 0.45;
		float n = noise2(q * 2.0 + vec2(time * 0.25, 0.0)) * noise2(q * 3.1 - vec2(0.0, time * 0.3));
		s += smoothstep(0.28, 0.62, n) * exp(-(t + d) * 1.6 / under_visibility);
	}
	float ahead = 0.35 + 0.65 * pow(sat1(dot(dir, normalize(vec3(sun.x, max(sun.y, 0.3), sun.z)))), 2.0);
	return s / 12.0 * ray_strength * ahead * smoothstep(0.0, 0.25, sun.y) * min(len * 0.4, 1.6);
}

// En Compatibility la pantalla se guarda en sRGB; aquí se trabaja en lineal
vec3 leer_pantalla(vec3 c) {
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	return pow(max(c, vec3(0.0)), vec3(2.2));
#else
	return c;
#endif
}
varying vec3 v_rest;
varying vec3 v_world;

float reloj(float t) {
	return tiempo < 0.0 ? t : tiempo;
}

vec3 punto_visto(sampler2D prof, vec2 uv, mat4 inv_proj, mat4 inv_view) {
	float z = textureLod(prof, uv, 0.0).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	z = z * 2.0 - 1.0;
#endif
	vec4 p = inv_proj * vec4(uv * 2.0 - 1.0, z, 1.0);
	return (inv_view * vec4(p.xyz / p.w, 1.0)).xyz;
}

void vertex() {
	v_rest = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world = v_rest + water_displace(v_rest.xz, reloj(TIME));
	VERTEX = (inverse(MODEL_MATRIX) * vec4(v_world, 1.0)).xyz;
}

void fragment() {
	float t = reloj(TIME);
	vec2 p = water_pixel(v_rest.xz);
	vec2 flow = water_flow_dir() * flow_speed;
	vec3 eye = CAMERA_POSITION_WORLD;
	vec3 v = normalize(eye - v_world);
	float dist = length(eye - v_world);
	vec3 wn = water_wave_normal(p, t);
	if (low_poly > 0.001) {
		vec3 f = normalize(cross(dFdx(v_world), dFdy(v_world)));
		wn = normalize(mix(wn, f.y < 0.0 ? -f : f, low_poly));
	}
	wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.85 * smoothstep(40.0, 260.0, dist)));
	vec3 n = water_normal(p, wn, flow, t, smoothstep(8.0, 90.0, dist));
	float crest = (v_world.y - v_rest.y) / max(wave_height * 0.5, 0.05);
	vec2 bend = (VIEW_MATRIX * vec4(n.x, 0.0, n.z, 0.0)).xy * vec2(1.0, -1.0) * refraction * 0.11 / (1.0 + dist * 0.08);
	bool desde_abajo = v.y < 0.0 && dot(n, v) < 0.0;
	if (desde_abajo) {
		float tir = water_mirror_below(n, v);
		vec3 arriba = leer_pantalla(textureLod(pantalla, clamp(SCREEN_UV + bend * 2.0, 0.001, 0.999), 0.0).rgb);
		vec3 deep = under_color * (sol_luz * max(sol_dir.y, 0.0) * 0.35 + ambiente * 0.6);
		NORMAL = normalize((VIEW_MATRIX * vec4(-n, 0.0)).xyz);
		ALBEDO = vec3(0.0);
		SPECULAR = 0.0;
		ROUGHNESS = 1.0;
		EMISSION = mix(arriba, deep * (0.8 + 0.5 * n.x), tir);
	} else {
		vec3 hit0 = punto_visto(fondo, SCREEN_UV, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX);
		vec2 uv = clamp(SCREEN_UV + bend * smoothstep(0.0, 1.0, v_world.y - hit0.y), 0.001, 0.999);
		vec3 hit = punto_visto(fondo, uv, INV_PROJECTION_MATRIX, INV_VIEW_MATRIX);
		if (hit.y > v_world.y || length(hit - eye) < dist) {
			uv = SCREEN_UV;
			hit = hit0;
		}
		float path = min(length(hit - v_world), 200.0);
		float depth = max(v_world.y - hit.y, 0.0);
		vec3 trans = water_transmit(path);
		vec3 caus = water_caustics(hit, sol_dir, depth, t);
		float foam = water_foam(p, flow, max(v_world.y - hit0.y, 0.0), crest, t, smoothstep(7.0, 28.0, dist));
		float fr = clamp(water_fresnel(dot(n, v)) * reflection, 0.0, 1.0);
		NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
		ALBEDO = mix(water_body(depth) * (1.0 - luma(trans)) * 0.6, foam_color * 0.9, foam);
		EMISSION = leer_pantalla(textureLod(pantalla, uv, 0.0).rgb) * (vec3(1.0) + caus) * trans * (1.0 - foam) * (1.0 - fr);
		EMISSION += shallow_color * sol_luz * water_backlight(sol_dir, v, crest) * 0.5;
		EMISSION += glow_color * glow_strength * (foam * 0.7 + luma(caus) * 0.35 * luma(trans) + glow_base);
		ROUGHNESS = mix(water_roughness, 0.95, foam);
		SPECULAR = clamp(0.5 * reflection * (1.0 - 0.7 * water_stylize), 0.0, 1.0) * (1.0 - foam);
	}
}

void light() {
	vec3 rgb = LIGHT_COLOR / PI * ATTENUATION;
	DIFFUSE_LIGHT += (0.35 + 0.65 * max(dot(NORMAL, LIGHT), 0.0)) * rgb;
	SPECULAR_LIGHT += water_glint(NORMAL, LIGHT, VIEW) * rgb * step(0.01, SPECULAR_AMOUNT);
}
