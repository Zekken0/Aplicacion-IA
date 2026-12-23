// Consulta del mapa de alturas. Necesita alturas.gdshaderinc.

uniform sampler2D mapa_alturas; // ver alturas.gdshaderinc
uniform vec4 mapa;              // centro x, centro z, medida (0 = sin choques), altura base

// Altura de lo más alto que hay en ese punto; muy baja si no hay mapa.
float altura_en(vec2 xz) {
	vec2 uv = (xz - mapa.xy) / max(mapa.z, 0.001) + 0.5;
	if (mapa.z <= 0.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x >= 1.0 || uv.y >= 1.0) {
		return -1000000.0;
	}
	ivec2 celda = ivec2(uv * vec2(textureSize(mapa_alturas, 0)));
	return mapa.w + decodificar_altura(texelFetch(mapa_alturas, celda, 0).rgb) * ALTURAS_RANGO;
}
