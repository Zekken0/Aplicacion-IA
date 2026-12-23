// Cielo, nubes, estrellas y rayos. ClimaForge compila este mismo archivo como GLSL para su
// vista previa, así que debe ser válido en ambos. Necesita ruido.gdshaderinc. Todos los colores van en lineal.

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
uniform float cirros;
uniform float arcoiris;
uniform float aurora;
uniform vec3 aurora_color_a;
uniform vec3 aurora_color_b;
uniform float tornado;
uniform float tornado_azimut;
uniform float fase_cielo;          // animación; se repite cada 256
uniform bool luna;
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

// Las primeras octavas dan la masa; las demás, abultadas, el aspecto de coliflor.
float ruido_nubes(vec2 p, int octavas) {
	float suma = 0.0;
	float total = 0.0;
	float amp = 1.0;
	for (int i = 0; i < octavas; i++) {
		float n = ruido(p);
		if (i > 1) {
			n = 1.0 - abs(2.0 * n - 1.0) * 0.9;
		}
		suma += amp * n;
		total += amp;
		amp *= nubes_detalle;
		p = p * 2.0 + vec2(17.3, 41.7);
	}
	return clamp((suma / total - 0.22) / 0.58, 0.0, 1.0);
}

vec3 espectro(float t) {
	return clamp(vec3(1.5 - abs(4.0 * t - 3.4), 1.4 - abs(4.0 * t - 2.0), 1.4 - abs(4.0 * t - 0.8)), 0.0, 1.0);
}

vec3 color_arcoiris(vec3 dir) {
	float ang = degrees(acos(clamp(dot(dir, -sol_direccion), -1.0, 1.0)));
	vec3 c = espectro((ang - 40.0) / 2.6) * smoothstep(39.8, 40.4, ang) * (1.0 - smoothstep(42.2, 42.9, ang));
	c += 0.3 * espectro((54.0 - ang) / 3.6) * smoothstep(49.9, 50.8, ang) * (1.0 - smoothstep(53.2, 54.2, ang));
	c += vec3(0.05) * (1.0 - smoothstep(38.0, 41.0, ang)); // dentro del arco hay más luz
	return c * smoothstep(0.0, 0.08, dir.y);
}

vec3 color_aurora(vec3 dir) {
	vec3 c = vec3(0.0);
	for (int i = 0; i < 20; i++) {
		float h = (float(i) + azar2(floor(dir.xz / (dir.y + 0.3) * 700.0) + 5000.0)) / 20.0;
		vec2 p = dir.xz / (dir.y + 0.12) * (1.0 + h * 0.28) * 0.9;
		p += (vec2(ruido(p + vec2(fase_cielo, 3.0)), ruido(p + vec2(40.0, fase_cielo))) - 0.5) * 1.6;
		float cinta = 1.0 - abs(2.0 * ruido(p * vec2(0.7, 1.5) + vec2(9.0, 70.0)) - 1.0);
		float rayos = 0.45 + 0.55 * ruido(p * 7.0 + vec2(fase_cielo * 2.0, 0.0));
		c += mix(aurora_color_a, aurora_color_b, h * h) * pow(cinta, 14.0) * rayos * (1.0 - h * 0.75);
	}
	return c * 0.20 * smoothstep(0.02, 0.25, dir.y);
}

vec3 disco_luna(vec3 dir, float radio, vec3 cielo) {
	vec3 lado = normalize(cross(vec3(0.0, 1.0, 0.0001), sol_direccion));
	vec2 p = vec2(dot(dir, lado), dot(dir, cross(sol_direccion, lado))) / sin(radio);
	float r = length(p);
	float mares = smoothstep(0.35, 0.7, 0.6 * ruido(p * 1.6 + vec2(12.4, 7.7)) + 0.4 * ruido(p * 4.0 + 20.0));
	float crateres = ruido(p * 11.0 + 50.0) * 0.18;
	vec3 c = sol_color * (1.35 - 0.75 * mares - crateres) * (1.0 - 0.35 * r * r);
	return mix(cielo, c, 1.0 - smoothstep(0.96, 1.02, r));
}

// Embudo que cuelga de las nubes, con una nube de escombros en la base.
vec4 color_tornado(vec3 dir) {
	float da = mod(atan(dir.x, dir.z) - radians(tornado_azimut) + 3.14159265, 6.2831853) - 3.14159265;
	float h = dir.y / (0.42 * mix(0.7, 1.15, tornado));
	if (h < -0.03 || h > 1.15 || abs(da) > 1.2) {
		return vec4(0.0);
	}
	float hh = clamp(h, 0.0, 1.0);
	float eje = 0.05 * sin(hh * 5.0 + 6.2831853 * fase_cielo) * (1.0 - hh) + 0.05 * hh * hh;
	float ancho = tornado * (0.022 + 0.05 * hh + 0.42 * pow(hh, 5.0));
	float u = (da - eje) / ancho;
	float giro = fase_cielo * 24.0;
	float n = 0.0;
	float alfa = 0.0;
	if (abs(u) < 1.4) {
		float ang = asin(clamp(u, -1.0, 1.0));
		n = 0.6 * ruido(vec2(ang * 2.5 - giro + hh * 14.0, hh * 7.0 + 100.0)) + 0.4 * ruido(vec2(ang * 6.0 - giro * 2.0 + hh * 30.0, hh * 22.0 + 30.0));
		alfa = 1.0 - smoothstep(0.62, 1.0, abs(u) + (n - 0.5) * 0.55);
	}
	float claro = 0.25 + 0.5 * n + 0.25 * u;
	// Escombros
	float d = length(vec2(da / (0.16 * tornado), h / 0.17));
	float polvo = 0.6 * ruido(vec2(da * 30.0 - giro, h * 16.0 + 60.0)) + 0.4 * ruido(vec2(da * 70.0 - giro * 2.0, h * 40.0));
	float base = (1.0 - smoothstep(0.35, 1.0, d + (polvo - 0.5) * 0.9)) * 0.92;
	vec3 c = mix(nubes_color_sombra * 0.55, nubes_color_luz * 0.75, clamp(claro, 0.0, 1.0));
	c = mix(c, mix(cielo_suelo, nubes_color_sombra, 0.4) * (0.5 + 0.8 * polvo), base);
	c += rayos_color * destello * 0.06;
	return vec4(c, max(alfa * (1.0 - smoothstep(0.9, 1.15, h)), base));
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
		for (int i = 0; i < 2; i++) { // unas pocas grandes y muchas pequeñas
			vec3 q = dir * (i == 0 ? 70.0 : 170.0);
			vec3 celda = floor(q);
			vec2 id = celda.xy + vec2(celda.z * 37.0 + 900.0, celda.z * 91.0 + 900.0);
			float s = azar2(id);
			float d = length(fract(q) - 0.5);
			float titila = 0.75 + 0.25 * sin(6.2831853 * (fase_cielo * (3.0 + floor(s * 9973.0 - 6.0 * floor(s * 9973.0 / 6.0))) + azar2(id + 7.0)));
			vec3 tono = mix(vec3(1.0, 0.82, 0.62), vec3(0.68, 0.80, 1.0), azar2(id + 3.0));
			float corte = i == 0 ? 0.985 : 0.965;
			color += tono * estrellas * titila * smoothstep(corte, 1.0, s) * (1.0 - smoothstep(0.04, 0.32, d)) * smoothstep(0.0, 0.25, dir.y) * (i == 0 ? 1.8 : 0.9);
		}
		// Vía Láctea tenue
		float banda = dot(dir, normalize(vec3(0.55, 0.35, -0.75)));
		color += vec3(0.055, 0.060, 0.085) * estrellas * exp(-banda * banda * 14.0) * (0.25 + ruido(dir.xz * 5.0 + 40.0) * ruido(dir.xz * 13.0 + dir.y * 9.0 + 90.0) * 2.0) * smoothstep(0.0, 0.3, dir.y);
	}
	if (aurora > 0.0 && dir.y > 0.0) {
		color += color_aurora(dir) * aurora;
	}

	float lejos_rayo = mod(atan(dir.x, dir.z) - rayo_azimut + 3.14159265, 6.2831853) - 3.14159265;
	float cerca = dot(dir, sol_direccion);
	float radio = sol_tamano * 0.0174533;
	if (sol_tamano > 0.01) {
		if (luna) {
			if (cerca > cos(radio * 1.05)) {
				color = disco_luna(dir, radio, color);
			}
		} else {
			color += sol_color * 3.0 * smoothstep(cos(radio * 1.08), cos(radio), cerca);
		}
	}
	vec3 halo = sol_color * sol_halo * (0.25 * pow(max(cerca, 0.0), 6.0) + 0.6 * pow(max(cerca, 0.0), 64.0));
	color += halo;

	if (dir.y > 0.0 && cirros > 0.0) {
		vec2 p = dir.xz / (dir.y + 0.12) * 0.8 + nubes_desplazamiento;
		p.y += (ruido(p) - 0.5) * 0.5;
		float hebras = 0.45 * ruido(p * vec2(1.0, 4.0) + 5.0) + 0.3 * ruido(p * vec2(3.0, 14.0)) + 0.25 * ruido(p * vec2(7.0, 38.0) + 60.0);
		float velo = smoothstep(0.75 - 0.5 * cirros, 1.05 - 0.25 * cirros, hebras + 0.25 * ruido(p + 33.0));
		color = mix(color, nubes_color_luz * (0.95 + 0.3 * pow(max(cerca, 0.0), 8.0)) + halo * 0.6, velo * 0.75 * smoothstep(0.02, 0.3, dir.y));
	}

	if (dir.y > 0.0 && nubes_cobertura > 0.0) {
		vec2 uv = dir.xz / (dir.y + 0.07) * nubes_escala * 0.75 + nubes_desplazamiento;
		uv += (vec2(ruido(uv + 11.0), ruido(uv + 57.0)) - 0.5) * 0.45;
		float n = ruido_nubes(uv, 6);
		float s = max(nubes_suavidad * 0.5, 0.01);
		float umbral = mix(1.0 + s, -s, nubes_cobertura);
		float masa = smoothstep(umbral - s, umbral + s, n) * nubes_opacidad * smoothstep(0.0, 0.16, dir.y);
		if (masa > 0.001) {
			// Cuánta nube atraviesa la luz del sol antes de llegar a este punto
			vec2 paso = sol_direccion.xz / (abs(sol_direccion.y) + 0.45) * 0.11 + vec2(0.012);
			float espesor = 0.0;
			for (int i = 1; i <= 4; i++) {
				espesor += max(ruido_nubes(uv + paso * float(i), 3) - umbral + 0.12, 0.0);
			}
			float grosor = clamp((n - umbral) / (1.0 - min(umbral, 0.75)), 0.0, 1.0);
			float claro = exp(-espesor * 1.15) * 0.85 + 0.30 * n - 0.22 * grosor;
			// En cielos cerrados el relieve viene del propio espesor.
			claro = mix(claro, 0.15 + 0.85 * smoothstep(0.15, 0.9, n), smoothstep(0.6, 0.95, nubes_cobertura) * 0.75);
			vec3 nube = mix(nubes_color_sombra, nubes_color_luz, clamp(claro, 0.0, 1.0));
			nube += sol_color * pow(max(cerca, 0.0), 10.0) * (1.0 - grosor) * sol_halo * 0.7; // borde encendido a contraluz
			nube += halo * 0.35 + rayos_color * destello * (0.015 + 0.20 * n * exp(-lejos_rayo * lejos_rayo * 3.0));
			color = mix(color, nube, masa);
		}
	}
	if (arcoiris > 0.0) {
		color += color_arcoiris(dir) * arcoiris * 0.42;
	}

	if (destello > 0.0) {
		float da = mod(atan(dir.x, dir.z) - rayo_azimut + 3.14159265, 6.2831853) - 3.14159265;
		color += rayos_color * destello * 0.06 * exp(-da * da * 3.0) * (1.0 - 0.6 * h);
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

	if (tornado > 0.0) {
		vec4 t = color_tornado(dir);
		color = mix(color, t.rgb, t.a);
	}

	color = mix(color, cielo_suelo, 1.0 - smoothstep(-0.06, 0.0, dir.y));
	return mix(color, niebla_color, niebla_cielo * exp(-h * mix(9.0, 1.2, niebla_cielo)));
}
