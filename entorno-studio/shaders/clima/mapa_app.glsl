// Lo mismo que mapa.gdshaderinc de Godot, pero leyendo directamente la profundidad vista desde arriba
uniform sampler2D mapa_alturas;
uniform vec4 mapa;   // centro x, centro z, medida (0 = sin choques), altura base
float altura_en(vec2 xz) {
	vec2 uv = (xz - mapa.xy) / max(mapa.z, 0.001) + 0.5;
	if (mapa.z <= 0.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return -1000000.0;
	return max(mapa.w + (1.0 - texture(mapa_alturas, vec2(uv.x, 1.0 - uv.y)).r) * 200.0, 0.0);   // el agua esta en 0
}
