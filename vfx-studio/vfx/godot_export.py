"""Exporta un efecto como escena de Godot 4.3+ (.tscn) con sus texturas.

Cada capa se convierte en un GPUParticles3D con un sombreador propio que
reproduce núcleo caliente, erosión, distorsión, fresnel y desplazamiento.
"""
import math
import shutil
from pathlib import Path

from .model import slug, validate, write_atomic
from .properties import FLIPBOOKS
from .renderer import _FIXED_FRAMES

SCRIPT = '''extends Node3D
## Reproduce un efecto creado con VFX Studio.
## Llama a play() cuando quieras lanzarlo, por ejemplo al recibir un golpe.

signal finished

@export var autoplay := true
@export var loop := true
@export var duration := %s
@export var free_when_finished := false

var _run := 0


func _ready() -> void:
	if autoplay:
		play()


func play() -> void:
	_run += 1
	var run := _run
	for layer in get_children():
		if layer is GPUParticles3D and not layer.one_shot:
			_start(layer, run)
	while run == _run:
		for layer in get_children():
			if layer is GPUParticles3D and layer.one_shot:
				_start(layer, run)
		await get_tree().create_timer(duration).timeout
		if not loop:
			break
	if run == _run:
		stop()
		finished.emit()
		if free_when_finished:
			queue_free()


func stop() -> void:
	_run += 1
	for layer in get_children():
		if layer is GPUParticles3D:
			layer.emitting = false


func _start(layer: GPUParticles3D, run: int) -> void:
	var delay: float = layer.get_meta("delay", 0.0)
	if delay > 0.0:
		await get_tree().create_timer(delay).timeout
	if run != _run or not is_instance_valid(layer):
		return
	if layer.one_shot:
		layer.restart()
	layer.emitting = true


func _process(delta: float) -> void:
	for layer in get_children():
		var orbit: float = layer.get_meta("orbit", 0.0)
		if orbit != 0.0:
			layer.rotate_object_local(Vector3.UP, orbit * TAU * delta)
'''

_SHADER = '''shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, %(blend)s%(trails)s;
uniform sampler2D tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform float emission_power = 1.0;
uniform float core = 0.0;
uniform float erosion = 0.0;
uniform float erosion_soft = 0.25;
uniform float distortion = 0.0;
uniform float fresnel = 0.0;
uniform float soft_ends = 0.0;
uniform float flicker = 0.0;
uniform float flipbook = 0.0;
uniform float flip_mix = 0.0;
uniform float lift = 0.0;
uniform vec2 scroll = vec2(0.0);
uniform vec2 tile = vec2(1.0);
varying float age;
varying float rnd;

void vertex() {
	age = clamp(INSTANCE_CUSTOM.y / max(INSTANCE_CUSTOM.w, 0.001), 0.0, 1.0);
	rnd = INSTANCE_CUSTOM.z;
%(vertex)s}

vec4 pick(vec2 p) { return texture(tex, vec2(p.x, 1.0 - p.y)); }
vec4 frame(vec2 p, float f) {
	float i = mod(floor(f), 16.0);
	vec2 q = (vec2(mod(i, 4.0), 3.0 - floor(i / 4.0)) + clamp(p, 0.004, 0.996)) * 0.25;
	return textureLod(tex, vec2(q.x, 1.0 - q.y), 0.0);
}

void fragment() {
	vec2 p = vec2(UV.x, 1.0 - UV.y%(uvfix)s);
	float h = p.y;
	vec2 q = p * tile - scroll * TIME;
	if (distortion > 0.0) {
		q += (vec2(texture(noise, p * 0.7 + vec2(rnd, TIME * 0.35)).a, texture(noise, p * 0.7 + vec2(TIME * 0.13, rnd + TIME * 0.27)).a) - 0.5) * distortion * 0.6;
	}
%(sample)s
	float a = t.a;
	if (erosion > 0.0) {
		float th = erosion * age * (1.0 + erosion_soft) - erosion_soft;
		a *= smoothstep(th, th + erosion_soft, texture(noise, p * 0.8 + vec2(rnd, rnd * 3.7)).a);
	}
%(mesh)s	float body = a;
	float fl = 0.5 + 0.5 * sin(TIME * 23.0 + rnd * 50.0) * sin(TIME * 37.0 + rnd * 70.0 + 1.0);
	vec3 c = pow(COLOR.rgb, vec3(2.2));
	c = mix(c, vec3(1.0), core * smoothstep(0.45, 1.0, body) * (1.0 - age * 0.6));
	ALBEDO = c * t.r * emission_power;
	ALPHA = clamp(a * COLOR.a * (1.0 - flicker * fl), 0.0, 1.0);
}
'''
_BILLBOARD = '''	mat4 w = mat4(normalize(INV_VIEW_MATRIX[0]), normalize(INV_VIEW_MATRIX[1]), normalize(INV_VIEW_MATRIX[2]), MODEL_MATRIX[3]);
	float s = sin(INSTANCE_CUSTOM.x);
	float k = cos(INSTANCE_CUSTOM.x);
	w = w * mat4(vec4(k, s, 0.0, 0.0), vec4(-s, k, 0.0, 0.0), vec4(0.0, 0.0, 1.0, 0.0), vec4(0.0, 0.0, 0.0, 1.0));
	MODELVIEW_MATRIX = VIEW_MATRIX * w * mat4(vec4(length(MODEL_MATRIX[0].xyz), 0.0, 0.0, 0.0), vec4(0.0, length(MODEL_MATRIX[1].xyz), 0.0, 0.0), vec4(0.0, 0.0, length(MODEL_MATRIX[2].xyz), 0.0), vec4(0.0, 0.0, 0.0, 1.0));
'''
_SPIN_Y = '''	float s = sin(INSTANCE_CUSTOM.x);
	float k = cos(INSTANCE_CUSTOM.x);
	VERTEX.xz = vec2(k * VERTEX.x + s * VERTEX.z, -s * VERTEX.x + k * VERTEX.z);
	NORMAL.xz = vec2(k * NORMAL.x + s * NORMAL.z, -s * NORMAL.x + k * NORMAL.z);
	VERTEX.y += lift;
'''
_MESH = '''	float facing = abs(dot(normalize(NORMAL), normalize(VIEW)));
	a *= fresnel >= 0.0 ? mix(1.0, pow(1.0 - clamp(facing, 0.0, 1.0), 2.2) + 0.06, fresnel) : mix(1.0, pow(clamp(facing, 0.0, 1.0), 1.6), -fresnel);
	a *= mix(1.0, smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.35, 1.0, h)), soft_ends);
'''


def shader_code(layer):
    r = layer["render"]
    if layer["texture"] in FLIPBOOKS:
        sample = ("\tfloat f = flipbook <= 0.0 ? floor(rnd * 15.99) : age * flipbook * 16.0 + (flipbook > 1.0 ? floor(rnd * 15.99) : 0.0);\n"
                  "\tvec4 t = mix(frame(fract(q), f), frame(fract(q), f + 1.0), flip_mix * fract(f));")
    else:
        sample = "\tvec4 t = pick(q);"
    return _SHADER % dict(
        blend="blend_mix" if layer["blend"] == "Alfa" else "blend_add",
        trails=", particle_trails" if r == "Estela" else "",
        vertex={"Cartel": _BILLBOARD, "Suelo": _SPIN_Y, "Esfera": _SPIN_Y, "Cilindro": _SPIN_Y}.get(r, ""),
        uvfix=" * 2.0" if r == "Cilindro" else "",        # la mitad inferior del UV es de las tapas
        sample=sample, mesh=_MESH if r in ("Esfera", "Cilindro") else "")


def _n(v):
    return f"{float(v):.5g}" if float(v) != int(float(v)) else f"{int(float(v))}.0"


def _s(text):
    return '"' + str(text).replace("\\", "\\\\").replace('"', '\\"') + '"'


def _rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def _smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def _curve(points):
    data = ", ".join(f"Vector2({_n(x)}, {_n(y)}), 0.0, 0.0, 1, 1" for x, y in points)   # 1 = tangente lineal
    return f"_data = [{data}]\npoint_count = {len(points)}\n"


class _Doc:
    def __init__(self):
        self.subs, self.n = [], 0

    def add(self, kind, body):
        self.n += 1
        ident = f"{kind}_{self.n}"
        self.subs.append(f'[sub_resource type="{kind}" id="{ident}"]\n{body}')
        return f'SubResource("{ident}")'


def _layer_node(doc, l, index, ext, name):
    L_, drag, speed = l["lifetime"], l["drag"], l["speed"]
    # tamaño: la curva de Godot va de 0 a 1, así que el máximo pasa a la malla
    pts = [(u / 8, l["size_start"] + (l["size_end"] - l["size_start"]) * (1 - (1 - u / 8) ** l["size_ease"])) for u in range(9)]
    peak = max(max(y for _, y in pts), 1e-4)
    scale_curve = doc.add("Curve", _curve([(x, y / peak) for x, y in pts]))
    scale_tex = doc.add("CurveTexture", f"curve = {scale_curve}\n")
    size = l["size"] * peak

    # color + aparición y desaparición
    fi, fo = l["fade_in"], l["fade_out"]
    stops = sorted({0.0, .5, 1.0, *(fi * k / 4 for k in range(5)), *(1 - fo * k / 4 for k in range(5))})
    c = [_rgb(l[k]) for k in ("color", "color_mid", "color_end")]
    cols = []
    for u in stops:
        a, b, t = (c[0], c[1], u * 2) if u < .5 else (c[1], c[2], u * 2 - 1)
        alpha = l["opacity"] * (_smooth(0, fi, u) if fi > 0 else 1) * (1 - _smooth(1 - fo, 1, u) if fo > 0 else 1)
        cols += [a[i] + (b[i] - a[i]) * t for i in range(3)] + [alpha]
    grad = doc.add("Gradient", f"offsets = PackedFloat32Array({', '.join(map(_n, stops))})\ncolors = PackedColorArray({', '.join(map(_n, cols))})\n")
    ramp = doc.add("GradientTexture1D", f"gradient = {grad}\n")

    # movimiento
    m = [f"lifetime_randomness = {_n(l['lifetime_random'] * .95)}"]
    shape, R, H = l["shape"], l["radius"], l["shape_height"]
    if shape == "Esfera":
        m += ["emission_shape = 1", f"emission_sphere_radius = {_n(max(R, .001))}"]
    elif shape == "Superficie de esfera":
        m += ["emission_shape = 2", f"emission_sphere_radius = {_n(max(R, .001))}"]
    elif shape == "Caja":
        m += ["emission_shape = 3", f"emission_box_extents = Vector3({_n(R)}, {_n(H / 2)}, {_n(R)})"]
    elif shape in ("Anillo", "Disco"):
        m += ["emission_shape = 6", "emission_ring_axis = Vector3(0, 1, 0)", f"emission_ring_height = {_n(H)}",
              f"emission_ring_radius = {_n(max(R, .001))}", f"emission_ring_inner_radius = {_n(R if shape == 'Anillo' else 0)}"]
    if H and shape in ("Caja", "Anillo", "Disco"):
        m.append(f"emission_shape_offset = Vector3(0, {_n(H / 2)}, 0)")
    lo, direction = speed * (1 - l["speed_random"]), l["direction"]
    radial = direction == "Hacia dentro" or (direction == "Hacia fuera" and shape != "Punto" and R > .15)
    if radial:
        sign = -1 if direction == "Hacia dentro" else 1
        a, b = sorted((lo * sign, speed * sign))
        m += ["initial_velocity_min = 0.0", "initial_velocity_max = 0.0", f"radial_velocity_min = {_n(a)}", f"radial_velocity_max = {_n(b)}"]
        if drag > 0:
            curve = doc.add("Curve", _curve([(u / 8, math.exp(-drag * L_ * u / 8)) for u in range(9)]))
            m.append(f"radial_velocity_curve = {doc.add('CurveTexture', f'curve = {curve}' + chr(10))}")
    else:
        vec, spread = {"Arriba": ("0, 1, 0", l["spread"]), "Abajo": ("0, -1, 0", l["spread"]),
                       "Adelante": ("1, 0, 0", l["spread"])}.get(direction, ("0, 1, 0", 180))
        m += [f"direction = Vector3({vec})", f"spread = {_n(spread)}", f"initial_velocity_min = {_n(lo)}", f"initial_velocity_max = {_n(speed)}"]
        if drag > 0:     # Godot frena de forma lineal: se iguala la distancia recorrida
            m += [f"damping_min = {_n(lo * drag / 2)}", f"damping_max = {_n(speed * drag / 2)}"]
    m.append(f"gravity = Vector3(0, {_n(-l['gravity'])}, 0)")
    ar, spin = l["angle_random"] * 180, l["spin"]
    m += [f"angle_min = {_n(l['angle'] - ar)}", f"angle_max = {_n(l['angle'] + ar)}",
          f"angular_velocity_min = {_n(-abs(spin) if ar else spin)}", f"angular_velocity_max = {_n(abs(spin) if ar else spin)}",
          f"scale_min = {_n(1 - l['size_random'] * .9)}", "scale_max = 1.0", f"scale_curve = {scale_tex}", f"color_ramp = {ramp}",
          "anim_offset_min = 0.0", "anim_offset_max = 1.0"]
    if l["turbulence"] > 0:
        m += ["turbulence_enabled = true", f"turbulence_noise_scale = {_n(min(10, max(.5, 4 / l['turbulence_scale'])))}",
              "turbulence_noise_strength = 1.0", f"turbulence_influence_max = {_n(min(.3, l['turbulence'] * .08))}"]
    process = doc.add("ParticleProcessMaterial", "\n".join(m) + "\n")

    # material
    shader = doc.add("Shader", f"code = {_s(shader_code(l))}\n")
    height = size * l["aspect"]
    p = dict(emission_power=l["emission_power"], core=l["core"], erosion=l["erosion"], erosion_soft=l["erosion_soft"],
             distortion=l["distortion"], fresnel=l["fresnel"], soft_ends=l["soft_ends"], flicker=l["flicker"], flipbook=l["flipbook"],
             flip_mix=0 if l["texture"] in _FIXED_FRAMES or l["flipbook"] <= 0 else 1,
             lift=height / 2 if l["render"] == "Cilindro" else 0)
    mat = doc.add("ShaderMaterial", "\n".join(
        [f"render_priority = {min(127, index)}", f"shader = {shader}", f'shader_parameter/tex = ExtResource("{ext[l["texture"]]}")',
         f'shader_parameter/noise = ExtResource("{ext["ruido"]}")', f"shader_parameter/scroll = Vector2({_n(l['scroll_x'])}, {_n(l['scroll_y'])})",
         f"shader_parameter/tile = Vector2({_n(l['tile_x'])}, {_n(l['tile_y'])})"]
        + [f"shader_parameter/{k} = {_n(v)}" for k, v in p.items()]) + "\n")

    # malla
    r = l["render"]
    mean_speed = speed * (1 - l["speed_random"] / 2)
    if drag > 0:
        mean_speed *= (1 - math.exp(-drag * L_)) / (drag * L_)
    extra = []
    if r == "Esfera":
        mesh = doc.add("SphereMesh", f"material = {mat}\nradius = {_n(size / 2)}\nheight = {_n(height)}\nradial_segments = 32\nrings = 16\n")
    elif r == "Cilindro":
        mesh = doc.add("CylinderMesh", f"material = {mat}\ntop_radius = {_n(size / 2 * l['taper'])}\nbottom_radius = {_n(size / 2)}\nheight = {_n(height)}\nradial_segments = 48\nrings = 6\ncap_top = false\ncap_bottom = false\n")
    elif r == "Suelo":
        mesh = doc.add("QuadMesh", f"material = {mat}\nsize = Vector2({_n(size)}, {_n(height)})\norientation = 1\n")
    elif r == "Estela":
        width = doc.add("Curve", _curve([(0, 1), (1, .15)]))
        mesh = doc.add("RibbonTrailMesh", f"material = {mat}\nshape = 1\nsize = {_n(size)}\nsections = 8\nsection_length = 0.1\nsection_segments = 2\ncurve = {width}\n")
        extra = ["trail_enabled = true", f"trail_lifetime = {_n(max(.05, l['stretch']))}"]
    else:
        if r == "Estirada":
            height += mean_speed * l["stretch"]
            extra = ["transform_align = 3"]
        mesh = doc.add("QuadMesh", f"material = {mat}\nsize = Vector2({_n(size)}, {_n(height)})\n")

    reach = min(60, R + H + speed * L_ + abs(l["gravity"]) * L_ * L_ / 2 + max(size, height) + 1)
    if drag > 0:
        reach = min(reach, R + H + speed / drag + max(size, height) + abs(l["gravity"]) * L_ / drag + 1)
    t = math.radians(l["tilt"])
    ct, st = _n(math.cos(t)), _n(math.sin(t))
    lines = [f'[node name={_s(name)} type="GPUParticles3D" parent="."]',
             f"transform = Transform3D({ct}, {_n(-math.sin(t))}, 0, {st}, {ct}, 0, 0, 0, 1, 0, {_n(l['height'])}, 0)"]
    if not l["visible"]:
        lines.append("visible = false")
    lines += ["emitting = false", f"amount = {l['amount']}", f"lifetime = {_n(L_)}",
              f"one_shot = {'true' if l['emission'] == 'Ráfaga' else 'false'}", f"explosiveness = {_n(l['explosiveness'])}", "fixed_fps = 60",
              f"visibility_aabb = AABB({_n(-reach)}, {_n(-reach)}, {_n(-reach)}, {_n(2 * reach)}, {_n(2 * reach)}, {_n(2 * reach)})",
              "local_coords = true", *extra]
    if l["blend"] == "Alfa":
        lines.append("draw_order = 3")
    lines += [f"process_material = {process}", f"draw_pass_1 = {mesh}", f"metadata/delay = {_n(l['delay'])}", f"metadata/orbit = {_n(l['orbit'])}"]
    return "\n".join(lines) + "\n"


def build(effect, folder):
    """Devuelve (texto de la escena, texturas usadas). Las rutas son relativas a la escena."""
    e = validate(effect)
    textures = sorted({l["texture"] for l in e["layers"]} | {"ruido"})
    ext = {t: f"tex_{t}" for t in textures}
    doc, nodes, names = _Doc(), [], set()
    for i, l in enumerate(e["layers"]):
        base = "".join(ch for ch in l["name"] if ch not in '.:@/"%\\').strip() or f"Capa {i + 1}"
        name, k = base, 2
        while name in names:
            name, k = f"{base} {k}", k + 1
        names.add(name)
        nodes.append(_layer_node(doc, l, i, ext, name))
    script = doc.add("GDScript", f"script/source = {_s(SCRIPT % _n(e['duration']))}\n")
    root = "".join(ch for ch in e["name"] if ch not in '.:@/"%\\').strip() or "VFX"
    parts = [f"[gd_scene load_steps={len(doc.subs) + len(ext) + 1} format=3]\n"]
    parts.append("\n".join(f'[ext_resource type="Texture2D" path="{folder}/{t}.png" id="{i}"]' for t, i in ext.items()) + "\n")
    parts += doc.subs
    parts.append(f'[node name={_s(root)} type="Node3D"]\nscript = {script}\n')
    parts += nodes
    return "\n".join(parts), textures


def export(effect, path, texture_dir):
    path = Path(path)
    if path.suffix.lower() != ".tscn":
        path = path.with_name(path.name + ".tscn")
    folder = f"{slug(path.stem)}_texturas"
    text, textures = build(effect, folder)
    target = path.parent / folder
    target.mkdir(parents=True, exist_ok=True)
    for t in textures:
        shutil.copyfile(Path(texture_dir) / f"{t}.png", target / f"{t}.png")
    write_atomic(path, text)
    return path, target
