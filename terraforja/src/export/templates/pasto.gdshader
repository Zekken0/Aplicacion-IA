shader_type spatial;
render_mode cull_disabled;
uniform vec3 base : source_color = vec3(0.25, 0.37, 0.14);
uniform vec3 punta : source_color = vec3(0.64, 0.75, 0.33);
uniform float viento = 0.12;
varying float alto;

void vertex() {
	alto = VERTEX.y;
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.x += sin(TIME * 1.8 + w.x * 0.35 + w.z * 0.2) * viento * alto * alto;
	NORMAL = vec3(0.0, 1.0, 0.0);
}

void fragment() {
	ALBEDO = mix(base, punta, alto);
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
	ROUGHNESS = 1.0;
	SPECULAR = 0.0;
}
