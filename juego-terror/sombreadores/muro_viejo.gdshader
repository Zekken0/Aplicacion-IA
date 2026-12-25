shader_type spatial;
// Muro castigado, proyectado en las medidas del mundo: revoco que se cae y deja ver la obra, humedad y chorreones.
uniform sampler2D obra : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D obra_relieve : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float obra_metros = 2.0;
uniform sampler2D revoco : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D revoco_relieve : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float revoco_metros = 2.2;
uniform vec3 color_obra : source_color = vec3(1.0);
uniform vec3 color_revoco : source_color = vec3(0.72, 0.68, 0.60);
/** Color del zócalo pintado. */
uniform vec3 color_zocalo : source_color = vec3(0.30, 0.38, 0.34);
/** Altura del zócalo sobre «suelo_y». 0 = sin zócalo. */
uniform float zocalo = 0.0;
uniform float suelo_y = 0.0;
/** 0 = revoco entero, 1 = casi todo caído. */
uniform float desconchado : hint_range(0.0, 1.0) = 0.45;
uniform float humedad : hint_range(0.0, 1.0) = 0.5;
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
varying vec3 mundo;
varying vec3 nmundo;

void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; nmundo = normalize(MODEL_NORMAL_MATRIX * NORMAL); }

void fragment() {
	vec3 n = normalize(nmundo), a = abs(n);
	vec2 uv; vec3 t, b;
	if (a.y > a.x && a.y > a.z) { uv = mundo.xz; t = vec3(1, 0, 0); b = vec3(0, 0, 1); }
	else if (a.x > a.z) { uv = vec2(mundo.z, -mundo.y); t = vec3(0, 0, 1); b = vec3(0, -1, 0); }
	else { uv = vec2(mundo.x, -mundo.y); t = vec3(1, 0, 0); b = vec3(0, -1, 0); }
	float g = texture(ruido, uv * 0.085).r, m = texture(ruido, uv * 0.31 + 0.37).r, f = texture(ruido, uv * 1.7).r;
	float h = mundo.y - suelo_y;
	float vida = g * 0.55 + m * 0.32 + f * 0.13 + 0.10 * smoothstep(1.2, 0.0, h) * -1.0;
	float corte = mix(0.24, 0.72, desconchado);
	float queda = smoothstep(corte - 0.012, corte + 0.012, vida);
	float canto = smoothstep(corte - 0.05, corte, vida) * (1.0 - queda);
	vec3 co = texture(obra, uv / obra_metros).rgb * color_obra;
	vec3 cr = texture(revoco, uv / revoco_metros).rgb * color_revoco;
	float franja = step(h, zocalo) * step(0.001, zocalo);
	cr = mix(cr, texture(revoco, uv / revoco_metros).rgb * color_zocalo, franja * smoothstep(corte + 0.02, corte + 0.05, vida));
	cr *= 1.0 - 0.5 * smoothstep(0.02, 0.0, abs(h - zocalo)) * step(0.001, zocalo);
	vec3 c = mix(co * (1.0 - 0.55 * canto), cr, queda);
	// humedad que sube del suelo y chorrea de arriba
	float chorro = texture(ruido, vec2(uv.x * 0.42, uv.y * 0.035)).r;
	float moja = humedad * clamp(smoothstep(0.52, 0.78, chorro) + smoothstep(1.0 + g, 0.0, h) * 0.8, 0.0, 1.0);
	c = mix(c, c * vec3(0.36, 0.36, 0.30), moja * 0.85);
	c = mix(c, vec3(0.045, 0.055, 0.035), moja * smoothstep(0.55, 0.75, m) * 0.6);
	c *= 0.72 + 0.5 * f;
	ALBEDO = c;
	vec3 no = texture(obra_relieve, uv / obra_metros).xyz * 2.0 - 1.0, nr = texture(revoco_relieve, uv / revoco_metros).xyz * 2.0 - 1.0;
	vec3 nm = normalize(mix(no * vec3(1.3, 1.3, 1.0), nr, queda));
	vec3 nw = normalize(t * nm.x + b * nm.y + n * nm.z);
	NORMAL = normalize((VIEW_MATRIX * vec4(nw, 0.0)).xyz);
	ROUGHNESS = mix(0.95, 0.50, moja * 0.8); SPECULAR = 0.35;
	AO = 1.0 - 0.5 * canto; AO_LIGHT_AFFECT = 0.6;
}
