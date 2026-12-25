//@use water light
in vec2 v_rest; in vec3 v_world; out vec4 color;
uniform sampler2D u_scene, u_sceneDepth; uniform mat4 u_vp, u_invVP;
vec3 world_at(vec2 uv) { vec4 p = u_invVP * vec4(vec3(uv, texture(u_sceneDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
	vec2 screen = gl_FragCoord.xy / vec2(textureSize(u_scene, 0)), p = water_pixel(v_rest), flow = water_flow_dir() * flow_speed;
	vec3 v = normalize(u_eye - v_world), l = u_sun;
	float dist = length(u_eye - v_world);
	vec4 wave = water_wave(p, u_time, dist);
	vec3 wn = wave.xyz;
	if (low_poly > 0.001) { vec3 f = normalize(cross(dFdx(v_world), dFdy(v_world))); wn = normalize(mix(wn, f.y < 0.0 ? -f : f, low_poly)); }
	wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.85 * smoothstep(40.0, 260.0, dist)));
	vec3 n = water_normal(p, wn, flow, u_time, dist);
	bool below = !gl_FrontFacing;
	float crest = wave.w / max(wave_height * 0.5, 0.05);
	vec2 bend = (mat3(u_vp) * vec3(n.x, 0.0, n.z)).xy * (1.0 - water_far(dist)) * refraction * 0.09 / (1.0 + dist * 0.08);
	vec3 amb = ambient_light(vec3(0.0, 1.0, 0.0));
	if (below) {
		float tir = water_mirror_below(n, v);
		vec3 up = texture(u_scene, clamp(screen + bend * 2.0, 0.001, 0.999)).rgb;
		vec3 deep = under_color * (u_light * max(l.y, 0.0) * 0.35 + amb * 0.6);
		color = vec4(mix(up + u_light * water_glint(-n, reflect(l, n), v) * 0.2, deep * (0.8 + 0.5 * n.x), tir), 1.0);
		return;
	}
	vec3 hit0 = world_at(screen);
	vec2 uv = clamp(screen + bend * smoothstep(0.0, 1.0, v_world.y - hit0.y), 0.001, 0.999);
	vec3 hit = world_at(uv);
	if (hit.y > v_world.y || length(hit - u_eye) < dist) { uv = screen; hit = hit0; }   // no refractar lo que esta delante
	float path = min(length(hit - v_world), 200.0), depth = max(v_world.y - hit.y, 0.0), depth0 = max(v_world.y - hit0.y, 0.0);
	float sh = shadow_at(v_world, vec3(0.0, 1.0, 0.0));
	vec3 trans = water_transmit(path);
	vec3 caus = water_caustics(hit, l, depth, u_time, (1.0 - water_far(dist)) * luma(trans));
	vec3 refr = texture(u_scene, uv).rgb * (vec3(1.0) + caus) * trans;
	vec3 sunlit = u_light * sh * (0.35 + 0.65 * max(dot(n, l), 0.0));
	vec3 body = water_body(depth) * (sunlit * 0.45 + amb * 0.75) * (1.0 - luma(trans));
	body += shallow_color * u_light * water_backlight(l, v, crest) * 0.5;
	vec3 r = reflect(-v, n); r.y = abs(r.y);
	float fr = clamp(water_fresnel(dot(n, v)) * reflection, 0.0, 1.0);
	vec3 c = mix(refr + body, env(r, water_roughness * 6.0) * u_ambient, fr) + u_light * sh * water_glint(n, l, v);
	float foam = water_foam(p, flow, depth0, crest, u_time, dist);
	c = mix(c, foam_color * (sunlit * 0.8 + amb), foam);
	c += glow_color * glow_strength * (foam * 0.7 + luma(caus) * 0.35 * luma(trans) + glow_base);
	color = vec4(apply_fog(c, v_world), 1.0);
}
