// Material mate con cuadrícula procedural en espacio mundo (triplanar).
// - Sin texturas: cero memoria de VRAM y cero tiempo de carga.
// - La cuadrícula ayuda a medir distancias y alturas en la arena de pruebas.
// - Ligera variación de tono por celda para un aspecto de losas de piedra.
shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

uniform vec3 base_color : source_color = vec3(0.30, 0.28, 0.25);
uniform vec3 line_color : source_color = vec3(0.14, 0.13, 0.12);
uniform float cell_size = 1.0;          // tamaño de celda en metros
uniform float line_width = 0.015;       // grosor de línea (fracción de celda)
uniform float cell_variation = 0.08;    // variación de brillo entre celdas
uniform float surface_roughness : hint_range(0.0, 1.0) = 0.95;

varying vec3 world_pos;
varying vec3 world_normal;

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	world_normal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

// Líneas antialiasadas usando derivadas de pantalla.
float grid_lines(vec2 uv) {
	vec2 d = fwidth(uv);
	vec2 g = abs(fract(uv - 0.5) - 0.5);
	vec2 l = 1.0 - smoothstep(vec2(line_width), vec2(line_width) + d * 1.5, g);
	// Desvanece las líneas a lo lejos para evitar moiré.
	float fade = 1.0 - clamp(max(d.x, d.y) * 2.0, 0.0, 1.0);
	return max(l.x, l.y) * fade;
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void fragment() {
	vec3 p = world_pos / cell_size;
	vec3 w = pow(abs(world_normal), vec3(4.0));
	w /= (w.x + w.y + w.z);

	float lines = grid_lines(p.zy) * w.x + grid_lines(p.xz) * w.y + grid_lines(p.xy) * w.z;
	float tint = hash(floor(p.zy)) * w.x + hash(floor(p.xz)) * w.y + hash(floor(p.xy)) * w.z;

	vec3 col = base_color * (1.0 + (tint - 0.5) * 2.0 * cell_variation);
	ALBEDO = mix(col, line_color, lines);
	ROUGHNESS = surface_roughness;
	SPECULAR = 0.3;
}
