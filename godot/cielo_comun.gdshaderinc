// Cielo, nubes, estrellas y rayos. ClimaForge compila este mismo archivo como GLSL para su
// vista previa, así que debe ser válido en ambos. Todos los colores van en lineal.

uniform vec3 cielo_arriba;
uniform vec3 cielo_horizonte;
uniform vec3 cielo_suelo;
uniform float estrellas;
uniform float nubes_cobertura;
uniform float nubes_opacidad;
uniform float nubes_suavidad;
uniform float nubes_escala;
uniform float nubes_detalle;
uniform vec3 nubes_color_luz;
uniform vec3 nubes_color_sombra;
uniform vec2 nubes_desplazamiento; // se repite cada 256
uniform vec3 sol_direccion;
uniform vec3 sol_color;
uniform float sol_tamano;
uniform float sol_halo;
uniform vec3 niebla_color;
uniform float niebla_cielo;
uniform vec3 rayos_color;
uniform float destello;            // 0 cuando no hay rayo
uniform float rayo_azimut;
uniform float rayo_semilla;
uniform float rayo_visible;

float azar2(vec2 p) {
	uvec2 q = uvec2(ivec2(p));
	uint x = q.x * 1597334677u ^ q.y * 3812015801u;
	x = (x ^ (x >> 15u)) * 2246822519u;
	x = (x ^ (x >> 13u)) * 3266489917u;
	x = x ^ (x >> 16u);
	return float(x >> 8u) / 16777216.0;
}

// Ruido de valor que se repite cada 256 unidades.
float ruido(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	float a = azar2(mod(i, 256.0));
	float b = azar2(mod(i + vec2(1.0, 0.0), 256.0));
	float c = azar2(mod(i + vec2(0.0, 1.0), 256.0));
	float d = azar2(mod(i + vec2(1.0, 1.0), 256.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float ruido_nubes(vec2 p) {
	float suma = 0.0;
	float total = 0.0;
	float amp = 1.0;
	for (int i = 0; i < 6; i++) {
		suma += amp * ruido(p);
		total += amp;
		amp *= nubes_detalle;
		p = p * 2.0 + vec2(17.3, 41.7);
	}
	return clamp((suma / total - 0.2) / 0.6, 0.0, 1.0);
}

float camino_rayo(float h) {
	return (ruido(vec2(h * 9.0, rayo_semilla)) - 0.5) * 0.35
		+ (ruido(vec2(h * 34.0, rayo_semilla + 7.0)) - 0.5) * 0.11
		+ (ruido(vec2(h * 110.0, rayo_semilla + 13.0)) - 0.5) * 0.03;
}

vec3 color_cielo(vec3 dir) {
	float h = max(dir.y, 0.0);
	vec3 color = mix(cielo_horizonte, cielo_arriba, 1.0 - pow(1.0 - h, 3.0));

	if (estrellas > 0.0 && dir.y > 0.0) {
		vec3 q = dir * 90.0;
		vec3 celda = floor(q);
		float s = azar2(celda.xy + vec2(celda.z * 37.0 + 500.0, celda.z * 91.0 + 500.0));
		float d = length(fract(q) - 0.5);
		color += vec3(estrellas * smoothstep(0.985, 1.0, s) * (1.0 - smoothstep(0.05, 0.28, d)) * smoothstep(0.0, 0.25, dir.y));
	}

	float cerca = dot(dir, sol_direccion);
	float radio = sol_tamano * 0.0174533;
	if (sol_tamano > 0.01) {
		color += sol_color * 3.0 * smoothstep(cos(radio * 1.08), cos(radio), cerca);
	}
	vec3 halo = sol_color * sol_halo * (0.25 * pow(max(cerca, 0.0), 6.0) + 0.6 * pow(max(cerca, 0.0), 64.0));
	color += halo;

	if (dir.y > 0.0 && nubes_cobertura > 0.0) {
		vec2 uv = dir.xz / (dir.y + 0.18) * nubes_escala + nubes_desplazamiento;
		float n = ruido_nubes(uv);
		float s = max(nubes_suavidad * 0.5, 0.01);
		float umbral = mix(1.0 + s, -s, nubes_cobertura);
		float masa = smoothstep(umbral - s, umbral + s, n) * nubes_opacidad * smoothstep(0.0, 0.12, dir.y);
		float hacia_sol = ruido_nubes(uv + sol_direccion.xz * 0.35 + vec2(0.05));
		float claro = clamp(0.55 + (n - hacia_sol) * 1.6 - (n - umbral) * 0.45, 0.0, 1.0);
		vec3 nube = mix(nubes_color_sombra, nubes_color_luz, claro) + halo * 0.5;
		nube += rayos_color * destello * (0.12 + 0.5 * claro) * 0.35;
		color = mix(color, nube, masa);
	}

	if (destello > 0.0) {
		float da = mod(atan(dir.x, dir.z) - rayo_azimut + 3.14159265, 6.2831853) - 3.14159265;
		color += rayos_color * destello * 0.10 * exp(-da * da * 2.5) * (1.0 - 0.6 * h);
		if (rayo_visible > 0.5 && dir.y > -0.02 && dir.y < 0.75) {
			float d = abs(da - camino_rayo(dir.y));
			float linea = 0.0022 / (d + 0.0006) * (1.0 - smoothstep(0.05, 0.3, d));
			float inicio = 0.12 + 0.3 * fract(rayo_semilla * 0.37);
			if (dir.y < inicio) { // rama
				float baja = inicio - dir.y;
				float rama = abs(da - camino_rayo(inicio) - baja * (fract(rayo_semilla * 0.71) - 0.5) * 3.0 - camino_rayo(dir.y + 3.0) + camino_rayo(inicio + 3.0));
				linea += 0.0010 / (rama + 0.0006) * (1.0 - smoothstep(0.03, 0.15, rama)) * smoothstep(0.0, 0.06, dir.y);
			}
			color += rayos_color * linea * min(destello, 2.0) * (1.0 - smoothstep(0.45, 0.75, dir.y));
		}
	}

	color = mix(color, cielo_suelo, 1.0 - smoothstep(-0.06, 0.0, dir.y));
	return mix(color, niebla_color, niebla_cielo * exp(-h * mix(9.0, 1.2, niebla_cielo)));
}
