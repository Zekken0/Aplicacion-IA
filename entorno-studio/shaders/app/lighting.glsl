uniform sampler2D u_env;
uniform sampler2DShadow u_shadow;
uniform mat4 u_shadowVP;
uniform vec3 u_eye, u_sun, u_light;
uniform vec4 u_lowFog;   // color y densidad por metro
uniform float u_lowFogY;
uniform float u_time, u_ambient, u_fog, u_shadowBias;
vec2 env_uv(vec3 d) { return vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.14159265); }
vec3 env(vec3 d, float lod) { return textureLod(u_env, env_uv(d), lod).rgb; }
vec3 ambient_light(vec3 n) { return (env(vec3(0.0, 1.0, 0.0), 7.0) * (0.5 + 0.5 * n.y) + env(normalize(vec3(n.x, 0.25, n.z)), 6.0) * 0.5) * 0.8 * u_ambient; }
float shadow_at(vec3 p, vec3 n) {
	vec4 q = u_shadowVP * vec4(p + n * 0.15 * u_shadowBias, 1.0);
	vec3 s = q.xyz * 0.5 + 0.5;
	if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
	float r = 0.0, t = 1.0 / 2048.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) r += texture(u_shadow, vec3(s.xy + vec2(x, y) * t, s.z - 0.0008));
	return r / 9.0;
}
vec3 apply_fog(vec3 c, vec3 p) {
	vec3 d = p - u_eye;
	c = mix(env(normalize(vec3(d.x, 0.02, d.z)), 4.0), c, exp(-length(d) * u_fog));
	return mix(u_lowFog.rgb, c, exp(min(0.0, (p.y - u_lowFogY) * u_lowFog.w)));
}
