// Generado por tools/entorno.py a partir de Entorno Studio: no editar a mano.
uniform vec3 sol_dir;
uniform vec3 sol_luz;
uniform vec3 ambiente;
uniform vec3 shallow_color;
uniform vec3 deep_color;
uniform float clarity;
uniform float color_depth;
uniform float refraction;
uniform float reflection;
uniform float water_roughness;
uniform float sun_glints;
uniform float wave_glow;
uniform float water_stylize;
uniform float depth_steps;
uniform float low_poly;
uniform float pixel_size;
uniform float glow_strength;
uniform float glow_base;
uniform vec3 glow_color;
uniform float wave_height;
uniform float wave_length;
uniform float wave_direction;
uniform float wave_spread;
uniform float wave_choppiness;
uniform float wave_speed;
uniform float ripple_strength;
uniform float ripple_scale;
uniform float flow_speed;
uniform float flow_direction;
uniform vec3 foam_color;
uniform float shore_foam;
uniform float crest_foam;
uniform float foam_scale;
uniform float foam_lines;
uniform float foam_bubbles;
uniform float shore_wash;
uniform float splash_drops;
uniform float splash_height;
uniform float caustic_strength;
uniform float caustic_scale;
uniform float caustic_speed;
uniform float caustic_dispersion;
uniform vec3 under_color;
uniform float under_visibility;
uniform float ray_strength;
uniform float under_distort;
uniform float lod_distance;
uniform vec4 drops[16];
uniform int uGolpes;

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
		if (i >= uGolpes) { break; }
		vec4 d = drops[i];
		float age = time - d.z;
		if (d.w <= 0.0 || age < 0.0 || age > 6.0) { continue; }
		float x = distance(p, d.xy) - age * 1.6;
		h += d.w * sin(x * 7.0) * exp(-x * x * 2.2) * exp(-age * 0.9) * smoothstep(0.0, 0.15, age);
	}
	return h;
}
// 0 = cerca, con todo el detalle; 1 = lejos, version barata. El paso es gradual para que no se note.
float water_far(float dist) { return smoothstep(lod_distance, lod_distance * 2.0, dist); }
// Olas de Gerstner: cada punto se mueve en circulo, por eso las crestas salen afiladas.
// cell = tamano de lo que se dibuja (malla o pixel): las olas que no caben en el no se calculan. 0 = todas
vec3 water_waves(vec2 p, float time, float cell) {
	vec3 o = vec3(0.0, 0.0, 0.0);
	float size = 1.0;
	for (int i = 0; i < 6; i++) {
		float keep = cell < 0.001 ? 1.0 : smoothstep(cell * 3.0, cell * 6.0, wave_length * size);
		if (keep <= 0.0) { break; }
		float n = float(i);
		float a = radians(wave_direction + wave_spread * 90.0 * sin(n * 2.4));
		vec2 d = vec2(sin(a), -cos(a));
		float k = 6.2831853 / (wave_length * size);
		float amp = wave_height * 0.27 * size * keep;
		float ph = dot(d, p) * k - sqrt(9.81 * k) * wave_speed * time + n * 1.7;
		o.y += amp * sin(ph);
		o += vec3(d.x, 0.0, d.y) * (amp * wave_choppiness * cos(ph));
		size *= 0.64;
	}
	return o;
}
vec3 water_displace(vec2 p, float time) {
	vec3 o = water_waves(p, time, 0.0);
	o.y += water_drops(p, time);
	return o;
}
// xyz = hacia donde mira la ola; w = su altura. Se calcula en cada pixel, asi no depende de lo fina que sea la malla
vec4 water_wave(vec2 p, float time, float dist) {
	float height = 0.0;
	vec3 b = vec3(1.0, 0.0, 0.0);
	vec3 c = vec3(0.0, 0.0, 1.0);
	float cell = dist * 0.003;
	float size = 1.0;
	for (int i = 0; i < 6; i++) {
		float keep = smoothstep(cell * 2.0, cell * 4.0, wave_length * size);
		if (keep <= 0.0) { break; }
		float n = float(i);
		float a = radians(wave_direction + wave_spread * 90.0 * sin(n * 2.4));
		vec2 d = vec2(sin(a), -cos(a));
		float k = 6.2831853 / (wave_length * size);
		float slope = wave_height * 0.27 * size * keep * k;
		float ph = dot(d, p) * k - sqrt(9.81 * k) * wave_speed * time + n * 1.7;
		height += slope / k * sin(ph);
		float up = slope * cos(ph);
		float side = slope * wave_choppiness * sin(ph);
		b += vec3(-d.x * d.x * side, d.x * up, -d.x * d.y * side);
		c += vec3(-d.x * d.y * side, d.y * up, -d.y * d.y * side);
		size *= 0.64;
	}
	float far = water_far(dist);
	if (far < 1.0) {
		float e = 0.06;
		float h = water_drops(p, time);
		height += h * (1.0 - far);
		b.y += (water_drops(p + vec2(e, 0.0), time) - h) / e * (1.0 - far);
		c.y += (water_drops(p + vec2(0.0, e), time) - h) / e * (1.0 - far);
	}
	vec3 up = normalize(cross(c, b));
	return vec4(up.x, up.y, up.z, height);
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
// Ondas para lo lejano: una sola copia del dibujo que se arrastra
float ripple_simple(vec2 p, vec2 flow, float time) {
	vec2 q = (p - flow * time) * ripple_scale;
	return ripple_layer(q, time);
}
// Las ondas se suavizan con la distancia para que no parpadeen
vec3 water_normal(vec2 p, vec3 wave_n, vec2 flow, float time, float dist) {
	float e = 0.05 / ripple_scale;
	float far = water_far(dist);
	vec2 g = vec2(0.0, 0.0);
	if (far < 1.0) {
		float h = ripple_flow(p, flow, time);
		g += vec2(ripple_flow(p + vec2(e, 0.0), flow, time) - h, ripple_flow(p + vec2(0.0, e), flow, time) - h) * (1.0 - far);
	}
	if (far > 0.0) {
		float s = ripple_simple(p, flow, time);
		g += vec2(ripple_simple(p + vec2(e, 0.0), flow, time) - s, ripple_simple(p + vec2(0.0, e), flow, time) - s) * far;
	}
	g *= ripple_strength * 0.075 / ripple_scale * (1.0 - smoothstep(8.0, 90.0, dist) * 0.85) / e;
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
// Luz concentrada por las olas sobre el punto p, que esta "depth" metros bajo el agua.
// seen = cuanto se llega a ver (0..1); con 0 no se calcula
vec3 water_caustics(vec3 p, vec3 sun, float depth, float time, float seen) {
	if (caustic_strength < 0.001 || depth <= 0.0 || seen < 0.004) { return vec3(0.0, 0.0, 0.0); }
	vec2 q = p.xz + sun.xz / max(sun.y + 0.6, 0.35) * depth;
	q = water_pixel(q) * caustic_scale;
	float t = time * caustic_speed;
	float s = caustic_dispersion * 0.06;
	vec3 c = gray3(caustic_net(q, t));
	if (s > 0.001) {
		c.x = caustic_net(q + vec2(s, s), t);
		c.z = caustic_net(q - vec2(s, s), t);
	}
	return c * sat1(seen * 20.0) * caustic_strength * smoothstep(0.0, 0.35, depth) * exp(-depth / (under_visibility * 0.8)) * smoothstep(0.0, 0.25, sun.y);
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
		if (i >= uGolpes) { break; }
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
// La espuma solo se calcula donde puede haberla: en mar abierto casi todo se salta.
// depth = metros de agua bajo este punto; crest = altura relativa de la ola (-1..1)
float water_foam(vec2 p, vec2 flow, float depth, float crest, float time, float dist) {
	float far = smoothstep(7.0, 28.0, dist);   // burbujas y encaje fino: de lejos solo serian ruido
	float gone = water_far(dist);
	float cap = smoothstep(1.0 - crest_foam * 0.9, 1.5 - crest_foam * 0.9, crest) * step(0.001, crest_foam) * mix(0.62, 0.85, water_stylize);
	float hit = gone < 1.0 ? splash_foam(p, time) * (1.0 - gone) : 0.0;
	float foam = 0.0;
	if (cap > 0.0 || hit > 0.0 || (shore_foam > 0.001 && depth < shore_foam * 1.7)) {
		vec2 q = p * foam_scale;
		float fl = ripple_flow(q / max(ripple_scale, 0.01), flow * foam_scale / max(ripple_scale, 0.01), time) / 1.83;
		float cells = 1.0 - smoothstep(0.02, 0.28, water_cells(q * 0.8 + vec2(fl, -fl) * 0.9 - flow * time * 0.4 * foam_scale, time * 0.6));
		float tex = mix(fl * 0.75 + cells * 0.35, cells, water_stylize * 0.75);
		// encaje fino: la espuma real esta llena de huecos
		if (far < 1.0) { tex -= (noise2(q * 7.0 - flow * time * 5.0) * 0.55 + noise2(q * 17.0 - flow * time * 12.0) * 0.45) * 0.62 * (1.0 - water_stylize) * (1.0 - far); }
		float shore = 0.0;
		if (shore_foam > 0.001) {
			// el agua sube y baja por la orilla
			float wash = 1.0 + shore_wash * 0.65 * sin(time * 1.1 + noise2(p * 0.22) * 9.0);
			float x = sat1(depth / (shore_foam * wash));
			// franjas que llegan a la orilla
			float band = 0.5 + 0.5 * sin(x * 9.0 + time * 1.3 + fl * 3.0);
			shore = (1.0 - x) * (0.55 + 0.45 * band) + (1.0 - smoothstep(0.0, 0.12, x)) * 0.5;
		}
		float f = sat1(shore + cap + hit * 0.85);
		float soft = mix(0.4, 0.04, max(water_stylize, 0.0));
		foam = smoothstep(1.0 - f, 1.0 - f + soft, tex * 0.85 + 0.12) * smoothstep(0.0, 0.1, f);
	}
	if (foam_lines > 0.001) {
		// red de lineas blancas, como el mar de los dibujos. Sale a zonas: donde no toca, no se calcula
		float zone = smoothstep(0.3, 0.55, noise2(p * 0.16 + vec2(time * 0.04, 8.0)));
		if (zone > 0.0) {
			vec2 w = p * foam_scale * 0.75 - flow * time * 0.75 * foam_scale;
			w += vec2(noise2(w * 1.7 + vec2(time * 0.15, 0.0)), noise2(w * 1.7 + vec2(7.0, time * 0.13))) * 0.6;
			float net = water_cells(w, time * 0.5);
			float thick = 0.035 + 0.075 * noise2(p * 0.35 + vec2(3.0, time * 0.1));
			foam = max(foam, (1.0 - smoothstep(thick * 0.55, thick, net)) * foam_lines * zone);
		}
	}
	if (foam_bubbles > 0.001 && far < 0.99) {
		float zone = shore_foam > 0.001 ? (1.0 - smoothstep(0.2, 1.0, depth / (shore_foam * 1.8))) * smoothstep(0.25, 0.6, noise2(p * 0.9 + vec2(time * 0.05, 0.0))) : 0.0;
		zone = max(zone, sat1(hit * 1.6) + cap * 0.5);
		vec2 b = (p - flow * time) * 6.5 * foam_scale;
		if (zone > 0.0) { foam = max(foam, max(water_bubbles(b, zone * foam_bubbles, time), 0.8 * water_bubbles(b * 1.9 + vec2(7.3, 1.9), zone * foam_bubbles, time)) * (1.0 - far)); }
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

