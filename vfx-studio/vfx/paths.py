"""Trayectorias: curvas que recorren las cintas, las cadenas de cubos y el dragón.

`LIB` es código de sombreador válido tanto en GLSL como en Godot; `point` es la misma
función en Python, para medir la curva. Si cambias una, cambia la otra (hay una prueba).
"""
import math
from functools import lru_cache

PATHS = ("Ninguna", "Círculo", "Infinito", "Vuelo en círculo", "Espiral", "Ataque", "Salida", "Tallo", "Reptar", "Trampa", "Arco de plasma")
CLOSED = {"Círculo", "Infinito", "Vuelo en círculo"}
# Puntos de control de «Ataque», para radio 1: carrera a ras de suelo, giro, subida y picado.
ATTACK = ((-2.6, .16, -.55), (-1.5, .12, -.75), (-.35, .12, -.72), (.75, .20, -.50), (1.38, .42, .02), (1.05, .78, .50), (.15, 1.12, .62),
          (-.72, 1.46, .38), (-1.12, 1.72, -.12), (-.62, 1.86, -.52), (.10, 1.66, -.42), (.62, 1.34, -.06))
_N = len(ATTACK)

LIB = f"""
const vec3 ATTACK[{_N}] = vec3[{_N}]({", ".join("vec3(%s)" % ", ".join(f"{float(v)}" for v in p) for p in ATTACK)});
vec3 curve_raw(int kind, float s) {{
	float a = s * 6.28318530718;
	if (kind == 1) return vec3(cos(a), 0.0, sin(a));
	if (kind == 2) return vec3(cos(a), 0.5 * sin(2.0 * a), sin(a));
	if (kind == 3) return vec3(cos(a), 0.22 * sin(3.0 * a), sin(a));
	if (kind == 4) {{ float r = mix(1.0, 0.62, s); return vec3(cos(a * 2.25) * r, s * 2.3, sin(a * 2.25) * r); }}
	if (kind == 5) {{
		float t = clamp(s, 0.0, 0.99999) * {float(_N - 1)};
		int i = int(t);
		float f = t - float(i);
		vec3 p1 = ATTACK[i];
		vec3 p2 = ATTACK[i + 1];
		vec3 p0 = i > 0 ? ATTACK[i - 1] : 2.0 * p1 - p2;
		vec3 p3 = i < {_N - 2} ? ATTACK[i + 2] : 2.0 * p2 - p1;
		return 0.5 * (2.0 * p1 + (p2 - p0) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f * f + (3.0 * p1 - p0 - 3.0 * p2 + p3) * f * f * f);
	}}
	if (kind == 7) return vec3(0.16 * sin(s * 5.2) * s + 0.55 * s * s * s, 2.1 * s - 0.55 * s * s * s * s, 0.14 * sin(s * 4.3 + 1.0) * s);
	if (kind == 8) return vec3(s * 4.0, 0.62 * sin(s * 11.0) * smoothstep(0.0, 0.08, s) - 0.10, 0.30 * sin(s * 7.4 + 0.6));
	if (kind == 9) {{ float r = mix(1.0, 0.40, smoothstep(0.0, 0.55, s)); return vec3(cos(a * 3.1) * r, s * 1.9 - 0.04, sin(a * 3.1) * r); }}
	if (kind == 10) return vec3(-0.5 * cos(a * 0.5) * (1.0 + 0.35 * sin(a * 0.5)), 1.15 * sin(a * 0.5), 0.06 * sin(a));
	float w = smoothstep(0.0, 0.25, s);
	return vec3(s * 4.0, 0.30 * sin(s * 7.5) * w, 0.45 * sin(s * 6.0) * w);
}}
bool curve_closed(int kind) {{ return kind >= 1 && kind <= 3; }}
// Avance de la cabeza: las curvas abiertas frenan al llegar al final.
float curve_head(int kind, float elapsed, float rate, float offset) {{
	if (curve_closed(kind)) return elapsed * rate + offset;
	float x = clamp(elapsed * abs(rate) - offset * 0.12, 0.0, 1.0);
	return 1.0 - pow(1.0 - x, 1.7);
}}
// Ondulación del cuerpo: viaja de la cabeza a la cola.
vec3 curve_at(int kind, float s, float radius, float swell, float freq, float phase) {{
	vec3 p = curve_raw(kind, s);
	float q = s * 6.28318530718 * freq - phase;
	return (p + vec3(0.35 * sin(q * 0.7 + 1.0), sin(q), 0.75 * cos(q * 0.85 + 0.6)) * swell * 0.16) * radius;
}}
void curve_frame(int kind, float s, float radius, float swell, float freq, float phase, out vec3 p, out vec3 t, out vec3 b, out vec3 n) {{
	p = curve_at(kind, s, radius, swell, freq, phase);
	t = normalize(curve_at(kind, s + 0.004, radius, swell, freq, phase) - curve_at(kind, s - 0.004, radius, swell, freq, phase) + vec3(1e-6, 0.0, 0.0));
	b = (kind == 7 || kind == 10) ? normalize(cross(t, vec3(0.0, 0.0, 1.0)) + vec3(1e-5, 0.0, 0.0)) : normalize(cross(t, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-5));   // los tallos suben: su referencia es otra
	n = cross(b, t);
}}
// Ruido suave y periódico en g (0-1): sin costura en curvas cerradas.
float curve_fold(float g, float f, float phase, float seed) {{
	return 0.50 * sin(6.28318530718 * f * g + phase + seed * 17.0) + 0.32 * sin(6.28318530718 * (f * 2.0 + 1.0) * g - phase * 1.3 + seed * 31.0)
		+ 0.18 * sin(6.28318530718 * (f * 3.0 + 2.0) * g + phase * 0.7 + seed * 53.0);
}}
// Cinta: across va de 0 (borde interior, casi quieto) a 1 (borde exterior). Devuelve el brillo.
float curve_ribbon(int kind, float part, float across, float width, float radius, float len, float head, float angle, float swell, float freq, float phase, float seed, out vec3 p) {{
	float s = head - part * len;
	float g = part * len;
	bool closed = curve_closed(kind);
	float f = closed ? max(1.0, floor(freq + 0.5)) : freq;
	vec3 c;
	vec3 t;
	vec3 b;
	vec3 n;
	curve_frame(kind, s, radius, 0.0, 1.0, 0.0, c, t, b, n);
	float free = 0.12 + 0.88 * across;
	float n1 = curve_fold(g, f, phase, seed);
	float n2 = curve_fold(g + 0.13 * across, f + 1.0, -phase * 0.8, seed + 0.37);
	float n3 = curve_fold(g, f * 2.0, phase * 1.7 + across * 3.0, seed + 0.71);
	float pinch = mix(1.0, mix(0.16, 1.45, smoothstep(-0.55, 0.45, n2)), min(swell, 1.0));
	vec3 d = n * sin(angle) - b * cos(angle);
	vec3 q = n * cos(angle) + b * sin(angle);
	p = c + d * width * (across * pinch + (n1 * 0.22 + n3 * 0.07) * swell * free) + q * width * swell * free * (n2 * 0.38 + n3 * 0.14);
	float glow = min(2.4, 1.0 / sqrt(pinch));
	if (!closed) glow *= smoothstep(0.0, 0.03, s);
	if (len < 0.999 || !closed) glow *= smoothstep(0.0, 0.18, part) * smoothstep(1.0, 0.72, part);
	return glow;
}}
// Perfil del tornado a la altura h (0-1): apertura, escalones y arrugas.
float tornado_radius(float h, float a, float mouth, float curl, float swell, float freq, float phase) {{
	float r = mix(1.0, mouth, pow(h, curl));
	float steps = fract(h * freq + phase * 0.12);
	float ripple = 0.5 * sin(h * freq * 14.0 + phase * 1.3 + a) + 0.5 * sin(a * 2.0 + h * 9.0 - phase);
	return r * (1.0 + swell * (0.26 * (steps - 0.5) + 0.10 * ripple));
}}
// Balanceo del eje: más amplio cuanto más arriba.
vec2 tornado_axis(float h, float swell, float phase) {{
	return vec2(sin(h * 3.1 + phase * 0.33), cos(h * 2.6 + phase * 0.27) - 0.9) * h * swell * 0.34;
}}
"""


def point(kind, s):
    a = s * math.tau
    if kind == "Círculo":
        return math.cos(a), 0.0, math.sin(a)
    if kind == "Infinito":
        return math.cos(a), .5 * math.sin(2 * a), math.sin(a)
    if kind == "Vuelo en círculo":
        return math.cos(a), .22 * math.sin(3 * a), math.sin(a)
    if kind == "Espiral":
        r = 1 - .38 * s
        return math.cos(a * 2.25) * r, s * 2.3, math.sin(a * 2.25) * r
    if kind == "Ataque":
        t = min(max(s, 0), .99999) * (_N - 1)
        i, f = int(t), t - int(t)
        p1, p2 = ATTACK[i], ATTACK[i + 1]
        p0 = ATTACK[i - 1] if i else [2 * x - y for x, y in zip(p1, p2)]
        p3 = ATTACK[i + 2] if i < _N - 2 else [2 * y - x for x, y in zip(p1, p2)]
        return tuple(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3) for a, b, c, d in zip(p0, p1, p2, p3))
    step = lambda a, b: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, (s - a) / (b - a))))
    if kind == "Tallo":
        return .16 * math.sin(s * 5.2) * s + .55 * s ** 3, 2.1 * s - .55 * s ** 4, .14 * math.sin(s * 4.3 + 1) * s
    if kind == "Reptar":
        return s * 4, .62 * math.sin(s * 11) * step(0, .08) - .10, .30 * math.sin(s * 7.4 + .6)
    if kind == "Trampa":
        r = 1 - .60 * step(0, .55)
        return math.cos(a * 3.1) * r, s * 1.9 - .04, math.sin(a * 3.1) * r
    if kind == "Arco de plasma":
        return -.5 * math.cos(a / 2) * (1 + .35 * math.sin(a / 2)), 1.15 * math.sin(a / 2), .06 * math.sin(a)
    w = min(1, max(0, s / .25))
    w = w * w * (3 - 2 * w)
    return s * 4, .30 * math.sin(s * 7.5) * w, .45 * math.sin(s * 6) * w


@lru_cache(maxsize=None)
def length(kind):
    """Longitud de la curva con radio 1."""
    p = [point(kind, i / 400) for i in range(401)]
    return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


def kind_of(layer):
    """Recorrido que usa de verdad una capa: los objetos fijos no siguen ninguno."""
    from .properties import MODELS
    if layer["render"] == "Modelo 3D" and MODELS[layer["model"]][1] == 2:
        return "Ninguna"
    return layer["path"] if layer["path"] != "Ninguna" or layer["render"] == "Cubo" else "Círculo"
