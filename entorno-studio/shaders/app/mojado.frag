//@use suelo
// Nieve, humedad y charcos sobre lo ya dibujado, a partir de la profundidad
in vec2 uv; out vec4 color;
uniform sampler2D u_sceneDepth; uniform mat4 u_invVP; uniform vec3 u_eye;
vec3 at(vec2 q) { vec4 p = u_invVP * vec4(vec3(q, texture(u_sceneDepth, q).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
	if (texture(u_sceneDepth, uv).r >= 0.999999) discard;
	vec2 px = 1.0 / vec2(textureSize(u_sceneDepth, 0));
	vec3 c = at(uv); if (c.y < 0.02) discard;   // bajo el agua no
	vec3 r = at(uv + vec2(px.x, 0.0)) - c, l = c - at(uv - vec2(px.x, 0.0)), u = at(uv + vec2(0.0, px.y)) - c, d = c - at(uv - vec2(0.0, px.y));
	vec3 n = normalize(cross(dot(r, r) < dot(l, l) ? r : l, dot(u, u) < dot(d, d) ? u : d));
	if (dot(n, c - u_eye) > 0.0) n = -n;
	color = superficie_color(c, n, u_eye);
}
