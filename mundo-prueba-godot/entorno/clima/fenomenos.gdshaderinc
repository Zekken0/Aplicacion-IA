// Fenómenos del clima que se ven en el cielo: aurora, arcoíris, tornado, rayos y niebla (de ClimaForge).
// Vale igual para la aplicación (GLSL) y para Godot. Necesita ruido.gdshaderinc. Colores en lineal.
// Con todo a cero no cambia nada: así el mismo cielo sirve con clima y sin él.

uniform float arcoiris = 0.0;
uniform float aurora = 0.0;
uniform vec3 aurora_color_a = vec3(0.03, 0.89, 0.26);
uniform vec3 aurora_color_b = vec3(0.26, 0.05, 0.79);
uniform float tornado = 0.0;
uniform float tornado_azimut = 0.0; // grados: 0 = -Z, 90 = +X
uniform vec3 tornado_claro = vec3(0.2);
uniform vec3 tornado_oscuro = vec3(0.05);
uniform float fase_cielo = 0.0;     // animación; se repite cada 256
uniform vec3 niebla_color = vec3(0.0);
uniform float niebla_cielo = 0.0;
uniform vec3 rayos_color = vec3(1.0);
uniform float destello = 0.0;       // 0 cuando no hay rayo
uniform float rayo_azimut = 0.0;    // radianes: 0 = +Z, PI/2 = +X
uniform float rayo_semilla = 0.0;

vec3 espectro(float t) {
	return clamp(vec3(1.5 - abs(4.0 * t - 3.4), 1.4 - abs(4.0 * t - 2.0), 1.4 - abs(4.0 * t - 0.8)), 0.0, 1.0);
}

vec3 color_arcoiris(vec3 dir, vec3 sol) {
	float ang = degrees(acos(clamp(dot(dir, -sol), -1.0, 1.0)));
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

// Embudo que cuelga de las nubes, con una nube de escombros en la base.
vec4 color_tornado(vec3 dir) {
	float da = mod(atan(dir.x, dir.z) - radians(180.0 - tornado_azimut) + 9.42477796, 6.2831853) - 3.14159265;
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
	vec3 c = mix(tornado_oscuro, tornado_claro, clamp(claro, 0.0, 1.0));
	c = mix(c, tornado_oscuro * (0.8 + 1.2 * polvo), base);
	c += rayos_color * destello * 0.06;
	return vec4(c, max(alfa * (1.0 - smoothstep(0.9, 1.15, h)), base));
}

float camino_rayo(float h) {
	return (ruido(vec2(h * 9.0, rayo_semilla)) - 0.5) * 0.35
		+ (ruido(vec2(h * 34.0, rayo_semilla + 7.0)) - 0.5) * 0.11
		+ (ruido(vec2(h * 110.0, rayo_semilla + 13.0)) - 0.5) * 0.03;
}

// Detrás de las nubes. La aurora solo se ve si el cielo está oscuro.
vec3 clima_detras(vec3 dir) {
	if (aurora > 0.0 && dir.y > 0.0) {
		return color_aurora(dir) * aurora;
	}
	return vec3(0.0);
}

// Por delante de las nubes. "nube" es lo que tapan las nubes en ese punto (0 a 1).
vec3 clima_delante(vec3 color, vec3 dir, vec3 sol, float nube) {
	float h = max(dir.y, 0.0);
	if (arcoiris > 0.0) {
		color += color_arcoiris(dir, sol) * arcoiris * 0.42;
	}
	if (destello > 0.0) {
		float da = mod(atan(dir.x, dir.z) - rayo_azimut + 9.42477796, 6.2831853) - 3.14159265;
		float cerca = exp(-da * da * 3.0);
		// la nube se enciende por dentro alrededor del rayo
		color += rayos_color * destello * (0.05 * cerca * (1.0 - 0.6 * h) + nube * (0.012 + 0.10 * cerca)) * smoothstep(-0.02, 0.02, dir.y);
		if (dir.y > -0.02 && dir.y < 0.75) {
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
	return mix(color, niebla_color, niebla_cielo * exp(-h * mix(9.0, 1.2, niebla_cielo)));
}
