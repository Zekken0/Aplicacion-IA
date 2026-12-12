// Fondo del mapa: pergamino envejecido con relieve sombreado, curvas de nivel y
// las tierras sin explorar rayadas. Se dibuja una sola vez al hornear el mapa.
shader_type canvas_item;

// R = altura normalizada, G = claro (1 = dentro).
uniform sampler2D data_tex : filter_linear, repeat_disable;
uniform float height_min = -5.0;
uniform float height_span = 40.0;
// Rectángulo del mundo que cubre el mapa: x, z mínimos y tamaño.
uniform vec4 world_rect = vec4(-100.0, -100.0, 200.0, 200.0);
uniform float boundary_radius = 84.0;
uniform float contour_step = 1.5;
uniform vec3 paper_light : source_color = vec3(0.76, 0.68, 0.53);
uniform vec3 paper_dark : source_color = vec3(0.57, 0.49, 0.36);
uniform vec3 hill_color : source_color = vec3(0.52, 0.42, 0.30);
uniform vec3 ink : source_color = vec3(0.17, 0.12, 0.08);
uniform vec3 wild_color : source_color = vec3(0.33, 0.28, 0.22);

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 5; i++) {
		v += noise(p) * a;
		p *= 2.03;
		a *= 0.5;
	}
	return v;
}

float height_at(vec2 uv) {
	return texture(data_tex, uv).r * height_span + height_min;
}

void fragment() {
	vec2 world = world_rect.xy + UV * world_rect.zw;
	vec2 texel = 1.0 / vec2(textureSize(data_tex, 0));
	float h = height_at(UV);
	float clearing = texture(data_tex, UV).g;

	// Papel: manchas grandes y grano fino.
	float stains = fbm(world * 0.035);
	float grain = noise(world * 3.5) * 0.5 + noise(world * 9.0) * 0.5;
	vec3 col = mix(paper_dark, paper_light, smoothstep(0.25, 0.75, stains));

	// Relieve sombreado: luz desde el noroeste (arriba a la izquierda).
	float cell = world_rect.z * texel.x;
	float hl = height_at(UV - vec2(texel.x, 0.0));
	float hr = height_at(UV + vec2(texel.x, 0.0));
	float hu = height_at(UV - vec2(0.0, texel.y));
	float hd = height_at(UV + vec2(0.0, texel.y));
	vec3 n = normalize(vec3(hl - hr, 2.0 * cell, hu - hd));
	float shade = dot(n, normalize(vec3(-0.6, 0.9, -0.6)));
	col *= 0.72 + 0.4 * shade;
	col = mix(col, hill_color, smoothstep(1.5, 22.0, h) * 0.45);

	// Claros: algo más luminosos.
	col = mix(col, paper_light, clearing * 0.18);

	// Curvas de nivel (solo en las colinas; el llano queda limpio).
	float c = h / contour_step;
	float line = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), 0.0001);
	float contour = 1.0 - min(line, 1.0);
	float major = 1.0 - min(abs(fract(c / 5.0 - 0.5) - 0.5) * 5.0 / max(fwidth(c), 0.0001), 1.0);
	float on_hills = smoothstep(0.8, 3.0, abs(h));
	col = mix(col, ink, (contour * 0.18 + major * 0.22) * on_hills);

	// Tierras sin explorar: más allá del límite, oscuro y rayado en diagonal.
	float r = length(world);
	float wild = smoothstep(boundary_radius - 1.0, boundary_radius + 5.0, r + (fbm(world * 0.12) - 0.5) * 6.0);
	float hatch = smoothstep(0.32, 0.45, abs(fract((world.x - world.y) / 2.4) - 0.5));
	col = mix(col, mix(wild_color, wild_color * 0.7, hatch), wild * 0.85);

	col *= 0.93 + 0.09 * grain;

	// Bordes de la hoja quemados.
	float edge = min(min(UV.x, 1.0 - UV.x), min(UV.y, 1.0 - UV.y));
	edge += (fbm(world * 0.09) - 0.5) * 0.04;
	col *= mix(0.35, 1.0, smoothstep(0.0, 0.07, edge));
	COLOR = vec4(col, 1.0);
}
