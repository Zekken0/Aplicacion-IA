//@use sky
// Sombra de las nubes sobre lo ya dibujado: el resultado se multiplica
in vec2 uv; out vec4 color;
uniform sampler2D u_sceneDepth; uniform mat4 u_invVP; uniform vec3 u_eye, u_sun; uniform float u_time;
void main() {
	float z = texture(u_sceneDepth, uv).r;
	if (z >= 0.999999) discard;
	vec4 p = u_invVP * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); p.xyz /= p.w;
	color = vec4(cloud_shade_tint(cloud_shadow_at(p.xyz, u_sun, u_time)), 1.0);
}
