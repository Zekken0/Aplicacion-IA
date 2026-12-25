shader_type spatial;
// Piel cérea: venas, moratones y brillo húmedo.
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
varying vec3 q; varying vec3 nq;
void vertex() { q = VERTEX; nq = NORMAL; }
float tri(float e) { vec3 w = pow(abs(nq), vec3(4.0)); w /= w.x + w.y + w.z; return texture(ruido, q.yz * e).r * w.x + texture(ruido, q.xz * e).r * w.y + texture(ruido, q.xy * e).r * w.z; }
void fragment() {
	float a = tri(1.6), m = tri(5.5), f = tri(23.0);
	vec3 c = mix(vec3(0.56, 0.53, 0.46), vec3(0.38, 0.35, 0.32), smoothstep(0.35, 0.7, a));
	c = mix(c, vec3(0.20, 0.15, 0.19), 0.65 * smoothstep(0.035, 0.0, abs(m - 0.5)));
	c = mix(c, vec3(0.17, 0.08, 0.07), smoothstep(0.62, 0.78, a * 0.5 + m * 0.5) * 0.8);
	c *= 0.72 + 0.5 * f;
	vec3 v = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	ALBEDO = c; ROUGHNESS = 0.42 + 0.3 * f; SPECULAR = 0.45;
	SSS_STRENGTH = 0.25;
}
