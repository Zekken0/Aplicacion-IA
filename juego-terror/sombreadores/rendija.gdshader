shader_type canvas_item;
// Lo que se ve desde dentro de un armario: tres rendijas entre tablas.
void fragment() {
	float x = UV.x + sin(UV.y * 3.0) * 0.002, luz = 0.0;
	luz = max(luz, smoothstep(0.052, 0.040, abs(x - 0.5)));
	luz = max(luz, smoothstep(0.020, 0.012, abs(x - 0.30)));
	luz = max(luz, smoothstep(0.024, 0.015, abs(x - 0.71)));
	luz *= smoothstep(0.02, 0.10, UV.y) * smoothstep(0.98, 0.90, UV.y);
	vec3 madera = vec3(0.022, 0.016, 0.012) * (0.6 + 0.6 * fract(sin(floor(x * 300.0)) * 43.0));
	COLOR = vec4(madera, 1.0 - luz);
}
