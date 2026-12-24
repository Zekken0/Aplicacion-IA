// Nieve acumulada, suelo mojado y charcos sobre cualquier superficie que mire hacia arriba.
// Lo comparten la vista previa y Godot. Necesita ruido.gdshaderinc y mapa.gdshaderinc.

uniform vec3 sol;
uniform vec3 luz_sol;
uniform vec3 rayo;
uniform vec3 luz_rayo;
uniform vec3 luz_ambiente;
uniform vec3 niebla;
uniform float densidad;
uniform float altura;
uniform float densidad_altura;
uniform float nieve_suelo;
uniform vec3 nieve_color;
uniform float humedad;
uniform float charcos;
uniform vec3 reflejo_bajo;
uniform vec3 reflejo_alto;

// Las mismas fórmulas que la niebla de Godot.
float cantidad_niebla(vec3 mundo, vec3 camara) {
	float f = 1.0 - exp(-distance(mundo, camara) * densidad);
	return max(f, 1.0 - exp(min(0.0, (mundo.y - altura) * densidad_altura)));
}

float al_descubierto(vec3 p) {
	float suma = 0.0;
	vec2 q = p.xz + (vec2(ruido(p.xz * 5.0), ruido(p.xz * 5.0 + 70.0)) - 0.5) * 0.35; // borde irregular
	for (int i = 0; i < 9; i++) {
		vec2 d = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.14;
		suma += altura_en(q + d) > p.y + 0.3 ? 0.0 : 1.0;
	}
	return smoothstep(0.0, 1.0, suma / 9.0);
}

// Color (ya multiplicado por alfa) y alfa que se pone encima de la superficie.
vec4 superficie_color(vec3 mundo, vec3 n, vec3 camara) {
	float arriba = smoothstep(0.35, 0.7, n.y);
	if (arriba <= 0.0) {
		return vec4(0.0);
	}
	float cielo = arriba * al_descubierto(mundo);
	vec2 p = mundo.xz;
	float manchas = 0.55 * ruido(p * 0.5 + 64.0) + 0.3 * ruido(p * 2.0) + 0.15 * ruido(p * 8.0);

	// Mojado: más oscuro y con reflejo del cielo
	float agua = humedad * cielo;
	float umbral = 1.0 - charcos;
	float charco = smoothstep(umbral, umbral + 0.08, 0.7 * ruido(p * 0.35 + 90.0) + 0.3 * ruido(p * 1.3)) * step(0.001, charcos) * smoothstep(0.9, 0.98, n.y);
	vec3 v = normalize(camara - mundo);
	vec3 nr = normalize(n + vec3(manchas - 0.5, 0.0, ruido(p * 3.0 + 31.0) - 0.5) * 0.25 * (1.0 - charco));
	float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(dot(v, nr), 0.0, 1.0), 5.0);
	float brillo_agua = clamp(fresnel * mix(0.35, 1.0, charco) + 0.10 * charco, 0.0, 1.0) * agua;
	vec3 r = reflect(-v, nr);
	vec3 reflejo = mix(reflejo_bajo, reflejo_alto, sqrt(clamp(r.y, 0.0, 1.0)));
	reflejo += luz_sol * pow(max(dot(r, sol), 0.0), 180.0) * 2.0 + luz_rayo * 0.25;
	vec3 color = reflejo * brillo_agua;
	float alfa = brillo_agua + (1.0 - brillo_agua) * agua * mix(0.35, 0.6, charco);

	// Nieve
	float borde = 1.0 - nieve_suelo * 1.4;
	float nieve = smoothstep(borde, borde + 0.3, manchas) * cielo * step(0.001, nieve_suelo);
	vec3 luz_total = luz_ambiente + luz_sol * max(dot(n, sol), 0.0) + luz_rayo * max(dot(n, rayo), 0.0);
	float grano = 0.90 + 0.10 * ruido(p * 5.0) + 0.05 * (ruido(p * 40.0) - 0.5);
	vec3 color_nieve = nieve_color * luz_total * grano * (0.9 + 0.1 * manchas);
	color = mix(color, color_nieve, nieve);
	alfa = mix(alfa, 1.0, nieve);

	return vec4(mix(color, niebla * alfa, cantidad_niebla(mundo, camara)), alfa);
}
