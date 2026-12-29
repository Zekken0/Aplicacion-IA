"""Exporta un efecto como escena de Godot 4.3+ (.tscn) con sus texturas.

Cada capa se convierte en un GPUParticles3D con un sombreador propio que
reproduce núcleo caliente, erosión, distorsión, fresnel y desplazamiento.
"""
import math
import shutil
from pathlib import Path

from .model import slug, validate, write_atomic
import numpy as np

from . import paths
from .shaders import SOLID_LIB
from .properties import FLIPBOOKS, GLOWING, MASKS, MODELS, SURFACES, VARIANTS, WORLDS
from .renderer import rotation
from .sound import write_wav

SCRIPT = '''extends Node3D
## Reproduce un efecto creado con VFX Studio.
## Llama a play() cuando quieras lanzarlo, por ejemplo al recibir un golpe.

signal finished
## Se emite en cada golpe del combo: úsala para el daño, el sonido o la vibración.
signal hit(index: int, hit_name: String)

@export var autoplay := true
@export var loop := true
@export var duration := %s
@export var free_when_finished := false
@export var camera_shake := true
@export var hit_stop := true
@export var impact_frames := true
@export_group("Sonido")
@export var sound_enabled := true
@export_range(-40.0, 12.0) var sound_volume_db := 0.0
## Bus de audio. Crea uno llamado «SFX» en tu proyecto para que el jugador ajuste los efectos aparte.
@export var sound_bus := &"Master"

## [segundo, sacudida, pausa, nombre, fotograma de impacto, prisma, duración del fotograma]
var hits: Array = %s

## Actívalo para que el efecto use su propia cámara con las tomas de abajo.
@export var cinematic_camera := false
## [segundo, distancia, altura, inclinación, giro]
var shots: Array = %s

var _run := 0
var _clock := 0.0
var _cinema: Camera3D
var _old_camera: Camera3D
var _shake := 0.0
var _camera: Camera3D
var _frozen := false
var _previous_scale := 1.0


func _ready() -> void:
	if autoplay:
		play()


func play() -> void:
	_run += 1
	var run := _run
	for layer in get_children():
		if layer is GPUParticles3D and not layer.one_shot:
			_start(layer, run)
	if cinematic_camera and not shots.is_empty() and _cinema == null:
		_old_camera = get_viewport().get_camera_3d()
		_cinema = Camera3D.new()
		_cinema.fov = 42.0
		add_child(_cinema)
		_cinema.make_current()
	while run == _run:
		_clock = 0.0
		for layer in get_children():
			if layer is GPUParticles3D and layer.one_shot:
				_start(layer, run)
		_run_hits(run)
		_run_sounds(run)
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
	if is_instance_valid(_cinema):
		if is_instance_valid(_old_camera):
			_old_camera.make_current()
		_cinema.queue_free()
		_cinema = null
	for layer in get_children():
		if layer is GPUParticles3D:
			layer.emitting = false
	for voice in _voices():
		if voice.get_meta("loop", false):
			_fade(voice, -60.0, maxf(voice.get_meta("fade_out", 0.1), 0.05), true)


func _start(layer: GPUParticles3D, run: int) -> void:
	var delay: float = layer.get_meta("delay", 0.0)
	if delay > 0.0:
		await get_tree().create_timer(delay).timeout
	if run != _run or not is_instance_valid(layer):
		return
	if layer.one_shot:
		layer.restart()
	layer.emitting = true


func _voices() -> Array:
	var root := get_node_or_null("Sonidos")
	return root.get_children() if root else []


func _run_sounds(run: int) -> void:
	if sound_enabled:
		for voice in _voices():
			_play_sound(voice, run)


func _play_sound(voice: AudioStreamPlayer3D, run: int) -> void:
	var loops: bool = voice.get_meta("loop")
	var length: float = voice.get_meta("length")
	if loops and length <= 0.0 and voice.playing:
		return
	var clips: Array = voice.get_meta("clips")
	var pick := randi() %% clips.size()
	var pitch: float = voice.get_meta("pitch") * (1.0 + randf_range(-1.0, 1.0) * voice.get_meta("pitch_random"))
	# El arranque se adelanta para que el momento más fuerte caiga en su sitio.
	var start: float = voice.get_meta("time") - voice.get_meta("peaks")[pick] / pitch
	if start > 0.0:
		await get_tree().create_timer(start).timeout
	if run != _run or not is_instance_valid(voice) or not is_inside_tree():
		return
	var stream: AudioStream = clips[pick]
	if stream is AudioStreamOggVorbis or stream is AudioStreamMP3:
		stream.loop = loops
	elif stream is AudioStreamWAV and loops:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = int(stream.get_length() * stream.mix_rate)
	voice.stream = stream
	voice.pitch_scale = pitch
	voice.bus = sound_bus
	var volume: float = voice.get_meta("volume") + sound_volume_db - randf() * voice.get_meta("volume_random")
	var fade_in: float = voice.get_meta("fade_in")
	voice.volume_db = -60.0 if fade_in > 0.0 else volume
	voice.play(maxf(0.0, -start) * pitch)
	if fade_in > 0.0:
		_fade(voice, volume, fade_in, false)
	if length > 0.0:
		await get_tree().create_timer(maxf(0.01, length - voice.get_meta("fade_out"))).timeout
		if run == _run and is_instance_valid(voice):
			_fade(voice, -60.0, maxf(voice.get_meta("fade_out"), 0.02), true)


func _fade(voice: AudioStreamPlayer3D, volume: float, seconds: float, then_stop: bool) -> void:
	var tween := create_tween()
	tween.tween_property(voice, "volume_db", volume, seconds)
	if then_stop:
		tween.tween_callback(voice.stop)


func _run_hits(run: int) -> void:
	var last := 0.0
	for i in hits.size():
		var h: Array = hits[i]
		if h[0] > last:
			await get_tree().create_timer(h[0] - last).timeout
		last = h[0]
		if run != _run or not is_inside_tree():
			return
		hit.emit(i, h[3])
		if camera_shake and h[1] > 0.0:
			_shake = h[1]
			_camera = get_viewport().get_camera_3d()
		if impact_frames and h[4] > 0.0:
			_flash(h[4], h[6])
		if impact_frames and h[5] > 0.0:
			_prism(h[5])
		if hit_stop and h[2] > 0.0 and not _frozen:
			_freeze(h[2])


func _freeze(seconds: float) -> void:
	_frozen = true
	_previous_scale = Engine.time_scale
	Engine.time_scale = 0.02
	await get_tree().create_timer(seconds, true, false, true).timeout
	_unfreeze()


func _overlay(code_text: String, strength: float) -> CanvasLayer:
	var code := Shader.new()
	code.code = "shader_type canvas_item;\nuniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear;\nuniform float strength = 1.0;\nvoid fragment() {\n" + code_text + "}\n"
	var material := ShaderMaterial.new()
	material.shader = code
	material.set_shader_parameter("strength", strength)
	var rect := ColorRect.new()
	rect.material = material
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	var layer := CanvasLayer.new()
	layer.layer = 100
	layer.add_child(rect)
	add_child(layer)
	return layer


func _flash(strength: float, seconds: float) -> void:
	var layer := _overlay("""	vec3 c = texture(screen, SCREEN_UV).rgb;
	float l = dot(c, vec3(0.3, 0.55, 0.15));
	COLOR = vec4(mix(c, mix(vec3(0.93, 0.94, 0.97), vec3(0.02, 0.02, 0.04), smoothstep(0.3, 0.38, l)), strength), 1.0);
""", strength)
	await get_tree().create_timer(seconds, true, false, true).timeout
	layer.queue_free()


func _prism(strength: float) -> void:
	var layer := _overlay("""	vec2 d = (SCREEN_UV - 0.5) * strength * 0.07;
	COLOR = vec4(texture(screen, SCREEN_UV + d).r, texture(screen, SCREEN_UV).g, texture(screen, SCREEN_UV - d).b, 1.0);
""", strength)
	var material: ShaderMaterial = layer.get_child(0).material
	var tween := layer.create_tween().set_ignore_time_scale(true)
	tween.tween_method(func(v: float) -> void: material.set_shader_parameter("strength", v), strength, 0.0, 0.4)
	tween.tween_callback(layer.queue_free)


func _unfreeze() -> void:
	if _frozen:
		_frozen = false
		Engine.time_scale = _previous_scale


func _exit_tree() -> void:
	_unfreeze()
	if is_instance_valid(_camera):
		_camera.h_offset = 0.0
		_camera.v_offset = 0.0


func _film() -> void:
	var a: Array = shots[0]
	var b: Array = shots[0]
	for s in shots:
		b = s
		if s[0] >= _clock:
			break
		a = s
	var u := smoothstep(a[0], b[0], _clock) if b[0] > a[0] else 0.0
	if _clock >= b[0]:
		u = 1.0
	var c := []
	for i in range(1, 5):
		c.append(lerpf(a[i], b[i], u))
	var pitch := deg_to_rad(c[2])
	var yaw := deg_to_rad(c[3])
	var center := Vector3(0.0, c[1], 0.0)
	_cinema.position = center + Vector3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw)) * c[0]
	_cinema.look_at(to_global(center))


func _process(delta: float) -> void:
	_clock += delta
	if is_instance_valid(_cinema):
		_film()
	if _shake > 0.0:
		_shake = move_toward(_shake, 0.0, delta / maxf(Engine.time_scale, 0.01) * 3.0)
		if is_instance_valid(_camera):
			var t := Time.get_ticks_msec() * 0.001
			_camera.h_offset = sin(t * 71.0) * _shake * _shake * 0.16
			_camera.v_offset = sin(t * 89.0 + 1.3) * _shake * _shake * 0.16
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
uniform vec2 cells = vec2(1.0);
uniform float heat = 0.0;
uniform float toon = 0.0;
uniform float dispersion = 0.0;
%(maskdecl)s%(refdecl)s%(worlddecl)suniform vec3 hot = vec3(1.0);
uniform vec3 warm = vec3(1.0);
uniform vec3 cold = vec3(1.0);
varying float age;
varying float boost;
%(uniforms)svarying float rnd;

void vertex() {
	age = clamp(INSTANCE_CUSTOM.y / max(INSTANCE_CUSTOM.w, 0.001), 0.0, 1.0);
	rnd = INSTANCE_CUSTOM.z;
	boost = 1.0;
%(vertex)s}

vec4 pick(vec2 p) { return texture(tex, vec2(p.x, 1.0 - p.y)); }
vec4 frame(vec2 p, float f) {
	float i = mod(floor(f), cells.x * cells.y);
	vec2 q = (vec2(mod(i, cells.x), cells.y - 1.0 - floor(i / cells.x)) + clamp(p, 0.006, 0.994)) / cells;
	return textureLod(tex, vec2(q.x, 1.0 - q.y), 0.0);
}

void fragment() {
	vec2 p = vec2(UV.x, 1.0 - UV.y%(uvfix)s);
	float h = p.y;
	vec2 q = p * tile - scroll * TIME;
	if (distortion > 0.0) {
		q += (vec2(texture(noise, p * 0.7 + vec2(rnd, TIME * 0.35)).a, texture(noise, p * 0.7 + vec2(TIME * 0.13, rnd + TIME * 0.27)).a) - 0.5) * distortion * 0.6;%(clampuv)s
	}
%(sample)s
%(split)s	float a = t.a;
%(masked)s%(edgefade)s	if (erosion > 0.0) {
		float th = erosion * age * (1.0 + erosion_soft) - erosion_soft;
		a *= smoothstep(th, th + erosion_soft, texture(noise, p * 0.8 + vec2(rnd, rnd * 3.7)).a);
	}
%(mesh)s	if (toon > 0.0) {
		float e = fwidth(a) * 0.75 + 0.012;
		a = mix(a, 0.52 * smoothstep(0.24 - e, 0.24 + e, a) + 0.48 * smoothstep(0.56 - e, 0.56 + e, a), toon);
		t.rgb = mix(t.rgb, (floor(t.rgb * 2.99) + 0.5) / 2.5, toon);
	}
	float body = a;
	float fl = 0.5 + 0.5 * sin(TIME * 23.0 + rnd * 50.0) * sin(TIME * 37.0 + rnd * 70.0 + 1.0);
%(spread)s	vec4 tint = %(tint)s;
	vec3 c = pow(tint.rgb, vec3(2.2));
	float m = max(t.r, max(t.g, t.b)) * smoothstep(0.0, 0.9, t.a);
	c = mix(c, pow(m < 0.5 ? mix(cold, warm, m * 2.0) : mix(warm, hot, m * 2.0 - 1.0), vec3(2.2)), heat);
	c = mix(c, vec3(1.0), core * smoothstep(0.45, 1.0, body) * (1.0 - age * 0.6));
	ALBEDO = c * mix(t.rgb, vec3(1.0), heat * 0.6) * emission_power%(splitmul)s;
	ALPHA = clamp(a * tint.a * boost * (1.0 - flicker * fl), 0.0, 1.0);
%(refract)s%(world)s}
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


_WORLD = '''	vec2 wobble = (vec2(texture(noise, p * 1.3 + vec2(TIME * 0.06, 0.0)).a, texture(noise, p * 1.3 + vec2(0.4, TIME * 0.07)).a) - 0.5) * distortion * 0.35;
	vec3 look = normalize((INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz - CAMERA_POSITION_WORLD);
	look = normalize(look + vec3(wobble, 0.0));
	vec3 beyond = textureLod(pano, vec2(atan(look.z, look.x) / TAU + world_yaw, 0.5 - asin(clamp(look.y, -1.0, 1.0)) / PI), 0.0).rgb;
	ALBEDO = pow(tint.rgb * beyond, vec3(2.2)) * emission_power;
'''
_REFRACT = '''	float mask = ALPHA;
	vec2 du = vec2(pick(q + vec2(0.025, 0.0)).a - pick(q - vec2(0.025, 0.0)).a, pick(q + vec2(0.0, 0.025)).a - pick(q - vec2(0.0, 0.025)).a) / 0.05;
	vec2 slope = vec2(dot(du, dFdx(p * tile)), dot(du, dFdy(p * tile))) * tint.a * VIEWPORT_SIZE.y * 0.012;
	slope /= 1.0 + length(slope);
	float reach_px = min(0.045, 0.05 / max(length(vec2(dFdx(p.x), dFdy(p.x))) * VIEWPORT_SIZE.y, 0.0001));
	vec2 off = slope * emission_power * reach_px * vec2(VIEWPORT_SIZE.y / VIEWPORT_SIZE.x, 1.0);
	ALBEDO = vec3(texture(screen, SCREEN_UV - off * 1.15).r, texture(screen, SCREEN_UV - off).g, texture(screen, SCREEN_UV - off * 0.85).b);
	ALPHA = smoothstep(0.0, 0.12, mask);
'''
_ARC = '''	float y = 1.0 - UV.y;
	float a = INSTANCE_CUSTOM.x + arc * (UV.x - 0.5);
	float w = thickness * pow(max(sin(3.14159265 * clamp(UV.x, 0.02, 0.98)), 0.0), 0.6);
	float r = reach * (1.0 - w * (1.0 - y));
	VERTEX = vec3(cos(a) * r, 0.0, -sin(a) * r);
	float uu = (age - UV.x * sweep) / (1.0 - sweep);
	boost = uu < 0.0 ? 0.0 : (1.0 + 1.6 * exp(-uu * 12.0)) * smoothstep(0.0, 0.06, UV.x) * smoothstep(1.0, 0.94, UV.x);
	age = clamp(uu, 0.0, 1.0);
'''
_ARC_UNIFORMS = "uniform float arc = 2.8;\nuniform float thickness = 0.45;\nuniform float sweep = 0.35;\nuniform float reach = 1.5;\nuniform sampler2D ramp : repeat_disable;\n"

# Superficies sólidas: reciben la luz de la escena.
_SOLID_HEAD = '''shader_type spatial;
render_mode cull_disabled, depth_draw_always, specular_disabled;
uniform sampler2D tex : filter_linear_mipmap;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform float emission_power = 1.0;
varying float age;
varying float rnd;
varying float dig;
varying vec3 spot;
uniform sampler2D surf : filter_linear_mipmap, repeat_enable;
uniform bool use_surface = false;
uniform float surface_glow = 0.0;
'''
_TERRAIN = _SOLID_HEAD + '''uniform sampler2D ramp : repeat_disable;
uniform float depth = 0.4;
uniform float rim = 0.25;
uniform float rough = 0.4;
uniform float reach = 2.0;
uniform float fade_out = 0.2;
uniform vec3 earth = vec3(0.4, 0.35, 0.28);
uniform vec3 crack_hot = vec3(1.0, 0.5, 0.1);
uniform vec3 crack_cold = vec3(0.3, 0.05, 0.0);
uniform float opacity = 1.0;
/// El suelo de tu escena taparía el hueco. Con «true» el hueco se simula con sombra;
/// ponlo en «false» si tu terreno tiene un agujero real debajo.
uniform bool above_ground = true;

void vertex() {
	age = clamp(INSTANCE_CUSTOM.y / max(INSTANCE_CUSTOM.w, 0.001), 0.0, 1.0);
	rnd = INSTANCE_CUSTOM.z;
	float a = UV.x * TAU;
	float r = 1.0 - UV.y;
	vec2 d = vec2(cos(a), sin(a)) * r;
	vec2 o = vec2(rnd, fract(rnd * 7.31));
	float n = textureLod(noise, d * reach * 0.32 + o, 0.0).a - 0.5;
	float n2 = textureLod(noise, d * reach * 1.1 + o.yx, 0.0).a - 0.5;
	float rr = r * (1.0 + n * rough * 0.5);
	float h = -depth * (1.0 - smoothstep(0.0, 0.58, rr)) + rim * exp(-pow((rr - 0.64) / 0.14, 2.0)) * (1.0 + n2 * rough * 2.6);
	h += n2 * rough * (depth + rim) * 0.35 * (1.0 - smoothstep(0.6, 0.95, r));
	h *= (1.0 - smoothstep(1.0 - max(fade_out, 0.001), 1.0, age)) * (1.0 - smoothstep(0.8, 1.0, r));
	dig = clamp(-h / max(depth, 0.05), 0.0, 1.0);
	VERTEX = vec3(d.x * reach, (above_ground ? max(h, 0.0) : h) + 0.015, -d.y * reach);
	spot = vec3(d * 0.5 + 0.5, r + n * 0.25);
}

void fragment() {
	vec3 n = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	NORMAL = dot(n, VIEW) < 0.0 ? -n : n;
	ROUGHNESS = 1.0;
	float g = texture(tex, vec2(spot.x, 1.0 - spot.y)).a;
	vec4 s = use_surface ? texture(surf, spot.xy * reach * 0.6) : vec4(vec3(0.33 + 0.35 * texture(noise, spot.xy * reach * 0.7).a), 0.0);
	ALBEDO = pow(earth * s.rgb * 2.0, vec3(2.2)) * (1.0 - 0.7 * dig);
	EMISSION = pow(mix(crack_hot, crack_cold, smoothstep(0.0, 0.8, age)), vec3(2.2)) * g * emission_power * (1.0 - smoothstep(0.25, 1.0, age) * 0.85)
		+ s.rgb * s.a * surface_glow * emission_power * (1.0 - smoothstep(0.3, 1.0, age) * 0.9);
	ALPHA = clamp(opacity * (1.0 - smoothstep(0.72, 0.98, spot.z)) * (1.0 - smoothstep(1.0 - max(fade_out, 0.001), 1.0, age)), 0.0, 1.0);
}
'''
_BLOCK = _SOLID_HEAD + '''uniform float tall = 1.0;
uniform float tumble = 0.0;
varying vec4 tint;

float hash(float n) {
	return fract(sin(n) * 43758.5453);
}

mat3 turn(vec3 a, float r) {
	float c = cos(r);
	float s = sin(r);
	float k = 1.0 - c;
	return mat3(vec3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s), vec3(a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s), vec3(a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k));
}

void vertex() {
	age = clamp(INSTANCE_CUSTOM.y / max(INSTANCE_CUSTOM.w, 0.001), 0.0, 1.0);
	rnd = INSTANCE_CUSTOM.z;
	tint = COLOR;
	vec3 n = normalize(VERTEX);
	float ix = mod(floor(UV.x * 6.0 + 0.5), 6.0);
	float iy = floor(UV.y * 4.0 + 0.5);
	float id = (iy < 0.5 || iy > 3.5) ? 97.0 + iy : ix * 13.0 + iy * 131.0;
	vec3 b = abs(n);
	VERTEX *= (0.72 + 0.4 * hash(id + rnd * 91.7)) / mix(1.0, max(b.x, max(b.y, b.z)), 0.7);
	VERTEX.y *= tall;
	if (tumble > 0.0) {
		vec3 axis = normalize(vec3(hash(rnd * 11.0 + 1.0), hash(rnd * 17.0 + 2.0), hash(rnd * 23.0 + 3.0)) - 0.5);
		VERTEX = turn(axis, INSTANCE_CUSTOM.x) * VERTEX;
	} else {
		VERTEX = turn(vec3(0.0, 1.0, 0.0), rnd * TAU) * VERTEX;
	}
	spot = VERTEX;
}

void fragment() {
	vec3 n = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	NORMAL = dot(n, VIEW) < 0.0 ? -n : n;
	ROUGHNESS = 1.0;
	vec4 s = vec4(vec3(0.33 + 0.35 * texture(noise, spot.xy * 0.5 + rnd).a), 0.0);
	if (use_surface) {
		vec3 w = pow(abs(normalize(spot)), vec3(5.0));
		w /= w.x + w.y + w.z;
		vec3 q = spot * 0.55 + rnd;
		s = texture(surf, q.zy) * w.x + texture(surf, q.xz) * w.y + texture(surf, q.xy) * w.z;
	}
	vec3 c = pow(tint.rgb * s.rgb * 2.0, vec3(2.2));
	ALBEDO = c;
	EMISSION = c * max(emission_power - 1.0, 0.0) * 2.0 + s.rgb * s.a * surface_glow * emission_power * (1.0 - age * 0.8);
	ALPHA = clamp(tint.a * 1.6, 0.0, 1.0);
	ALPHA_SCISSOR_THRESHOLD = 0.35;
}
'''


_PATH_UNIFORMS = """uniform int path_kind = 1;
uniform float path_radius = 1.5;
uniform float path_length = 1.0;
uniform float path_speed = 0.2;
uniform float path_scale = 1.0;
uniform float path_twist = 0.0;
uniform float path_random = 0.0;
uniform float wave = 0.3;
uniform float wave_freq = 3.0;
uniform float wave_speed = 0.5;
uniform float life = 1.0;
uniform float amount = 1.0;
""" + paths.LIB
# La cinta es un plano cuyos vértices se recolocan sobre la curva; MODEL_MATRIX trae la escala de la partícula.
_RIBBON = """	vec3 spot;
	float k = max(length(MODEL_MATRIX[0].xyz), 0.0001);
	float grow = mix(1.0, 0.55 + 0.75 * fract(rnd * 7.31), path_random);
	float head = curve_head(path_kind, INSTANCE_CUSTOM.y * life, path_speed * mix(1.0, 0.7 + 0.6 * fract(rnd * 13.7), path_random), float(INSTANCE_ID) / amount);
	boost = curve_ribbon(path_kind, UV.x, 1.0 - UV.y, k * reach, path_radius * grow, path_length, head, INSTANCE_CUSTOM.x + path_twist * TAU * UV.x, wave, wave_freq, TIME * wave_speed * TAU * 0.5, rnd, spot);
	VERTEX = spot / k;
"""
_TORNADO = """	float h0 = 1.0 - UV.y;
	float a = UV.x * TAU + INSTANCE_CUSTOM.x;
	float phase = TIME * wave_speed * TAU;
	float r = tornado_radius(h0, a, open, bend, wave, wave_freq, phase) * reach * 0.5;
	vec2 o = tornado_axis(h0, wave, phase) * reach;
	VERTEX = vec3(cos(a) * r + o.x, h0 * reach * tall, sin(a) * r + o.y);
	vec3 outward = normalize(vec3(cos(a), -(open - 1.0) * 0.4 / max(tall, 0.05), sin(a)));
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	edge = abs(dot(normalize(mat3(MODEL_MATRIX) * outward), normalize(CAMERA_POSITION_WORLD - at)));
	UV.x += h0 * path_twist;
"""
_CREATURE = """shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform float emission_power = 1.0;
uniform float erosion = 0.0;
uniform float erosion_soft = 0.25;
uniform float tall = 1.0;
uniform float tumble = 0.0;
uniform float reach = 1.0;
uniform int sort = 0;
uniform vec3 color_a = vec3(1.0);
uniform vec3 color_b = vec3(1.0);
uniform vec3 color_c = vec3(1.0);
varying vec3 spot;
varying vec3 key;
varying vec3 facing;
varying float along;
varying float age;
varying float rnd;
varying float shown;
%(lib)s
%(solid)s
mat3 turn(vec3 a, float r) {
	float c = cos(r);
	float s = sin(r);
	float k = 1.0 - c;
	return mat3(vec3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s), vec3(a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s), vec3(a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k));
}

void vertex() {
	age = clamp(INSTANCE_CUSTOM.y / max(INSTANCE_CUSTOM.w, 0.001), 0.0, 1.0);
	rnd = INSTANCE_CUSTOM.z;
	shown = 1.0;
	facing = vec3(0.0, 1.0, 0.0);
	along = 0.0;
	float k = max(length(MODEL_MATRIX[0].xyz), 0.0001);
	float seconds = INSTANCE_CUSTOM.y * life;
	float phase = TIME * wave_speed * TAU;
	float index = float(INSTANCE_ID) / amount;
	vec3 p;
	vec3 t;
	vec3 b;
	vec3 n;
%(vertex)s	spot = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	float fade = COLOR.a;
	float cut = max(1.0 - fade, erosion * age * (1.0 + erosion_soft) - erosion_soft) * 1.02;
	float grain = texture(noise, %(grain)s).a;
	if (shown < 0.5 || grain < cut) {
		discard;
	}
	vec3 v = normalize(CAMERA_POSITION_WORLD - spot);
	vec3 l = normalize(vec3(0.45, 0.8, 0.55));
	vec3 c = %(color)s;
	c += color_b * (1.0 - smoothstep(0.0, 0.10, grain - cut)) * step(0.001, cut) * emission_power * 1.6;
	ALBEDO = pow(max(c, vec3(0.0)), vec3(2.2));
}
"""
_CUBE_VERTEX = """	key = VERTEX;
	vec3 l = VERTEX * vec3(1.0, tall, 1.0) * reach;
	if (path_kind > 0) {
		float s = curve_head(path_kind, seconds, path_speed, 0.0) - index * path_length;
		if (!curve_closed(path_kind)) shown = step(0.0, s);
		curve_frame(path_kind, s, path_radius, wave, wave_freq, phase, p, t, b, n);
		l = turn(vec3(1.0, 0.0, 0.0), INSTANCE_CUSTOM.x + path_twist * TAU * index) * l;
		VERTEX = p / k + t * l.x + n * l.y + b * l.z;
	} else {
		vec3 axis = tumble > 0.0 ? normalize(vec3(rnd, fract(rnd * 7.31), fract(rnd * 13.7)) - 0.5) : vec3(0.0, 1.0, 0.0);
		VERTEX = turn(axis, INSTANCE_CUSTOM.x) * l;
	}
"""
# La malla guarda en cada vértice: lado, arriba, adelante; UV = ancla y balanceo; COLOR = pieza, punta, ángulo.
_DRAGON_VERTEX = """	key = vec3(COLOR.r * 8.0, COLOR.g * 1.25, COLOR.b);
	along = UV.x * 1.5;
	float sway = 1.0 - UV.y;
	mat3 yaw = turn(vec3(0.0, 1.0, 0.0), INSTANCE_CUSTOM.x);
	if (path_kind == 0) {
		facing = mat3(MODEL_MATRIX) * (yaw * NORMAL);
		VERTEX = yaw * (VERTEX * vec3(1.0, tall, 1.0) * reach);
	} else {
		float grow = mix(1.0, 0.55 + 0.75 * fract(rnd * 7.31), path_random);
		float quick = mix(1.0, 0.7 + 0.6 * fract(rnd * 13.7), path_random);
		float span = path_scale * grow;
		float ph = phase + fract(rnd * 3.9) * TAU * path_random;
		float s = curve_head(path_kind, seconds, path_speed * quick, index) - along * path_length;
		float bend = sort == 1 ? 1.0 - min(along, 1.0) : smoothstep(-0.1, 0.35, along + 0.05);
		curve_frame(path_kind, s, path_radius * grow, wave * bend, wave_freq, ph, p, t, b, n);
		float open = curve_closed(path_kind) ? 1.0 : smoothstep(-0.002, 0.03, s);
		shown = step(0.01, open);
		vec3 l = VERTEX * span * k * reach * vec3(open, open, 1.0);
		l.xy += vec2(sin(ph * 1.6 + VERTEX.z * 46.0 + VERTEX.x * 60.0), cos(ph * 1.3 + VERTEX.z * 38.0 + VERTEX.y * 50.0)) * sway * span * 0.05;
		facing = mat3(MODEL_MATRIX) * (yaw * (b * NORMAL.x + n * NORMAL.y + t * NORMAL.z));
		VERTEX = yaw * (p + b * l.x + n * l.y + t * l.z) / k;
	}
"""


def model_obj(npy):
    """Un modelo de data/models como .obj, con los datos extra en el color y las coordenadas UV."""
    a = np.load(npy).astype(np.float32)
    rows, index = np.unique(np.round(a, 5), axis=0, return_inverse=True)
    index = index.reshape(-1) + 1
    out = ["# Modelo de VFX Studio"]
    out += ["v %.5f %.5f %.5f %.4f %.4f %.4f" % (r[0], r[1], r[2], r[8] / 8, min(1, max(0, r[9] / 1.25)), min(1, max(0, r[10]))) for r in rows]
    out += ["vt %.5f %.4f" % (max(0, r[3]) / 1.5, r[7]) for r in rows]
    out += ["vn %.4f %.4f %.4f" % tuple(r[4:7]) for r in rows]
    out += ["f " + " ".join(f"{i}/{i}/{i}" for i in t) for t in index.reshape(-1, 3)]
    return "\n".join(out) + "\n"


def _mask(layer):
    return MASKS[layer["mask"]] if layer["render"] in ("Cartel", "Suelo", "Estirada") else None


def shader_code(layer):
    r = layer["render"]
    if r in ("Cubo", "Modelo 3D"):
        cube = r == "Cubo"
        return _CREATURE % dict(lib=_PATH_UNIFORMS, solid=SOLID_LIB, vertex=_CUBE_VERTEX if cube else _DRAGON_VERTEX,
                                grain="vec2(rnd, rnd * 3.7) + key.xy * 0.3" if cube else "vec2(key.z * 2.0, along * 9.0)",
                                color="cube_color(key, normalize(cross(dFdx(spot), dFdy(spot))), v, l, color_a, color_b, color_c, emission_power)" if cube else
                                "dragon_color(key, along, normalize(facing), v, l, color_a, color_b, color_c, emission_power)")
    if r == "Terreno":
        return _TERRAIN
    if r == "Bloque":
        return _BLOCK
    still = layer["texture"] not in FLIPBOOKS and all(layer[k] == v for k, v in (("tile_x", 1), ("tile_y", 1), ("scroll_x", 0), ("scroll_y", 0)))
    if layer["texture"] in FLIPBOOKS:
        sample = ("\tfloat count = cells.x * cells.y;\n"
                  "\tfloat f = flipbook <= 0.0 ? floor(rnd * count * 0.999) : (flipbook > 1.0 ? age * flipbook * count + floor(rnd * count * 0.999) : min(age * flipbook * count, count - 1.001));\n"
                  "\tfloat g = flipbook > 1.0 ? f + 1.0 : min(f + 1.0, count - 1.0);\n"
                  "\tvec4 t = mix(frame(fract(q), f), frame(fract(q), g), flip_mix * fract(f));")
    else:
        sample = "\tvec4 t = pick(q);"
    return _SHADER % dict(
        blend="blend_mix" if layer["blend"] in ("Alfa", "Refracción") else "blend_add",
        refdecl="uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear;\n" if layer["blend"] == "Refracción" else "",
        edgefade="\tvec2 margin = min(p, 1.0 - p);\n\ta *= smoothstep(0.0, 0.07, min(margin.x, margin.y));\n" if layer["distortion"] > 0 and layer["render"] in ("Cartel", "Suelo") and still else "",
        clampuv="\n\t\tq = clamp(q, vec2(0.004), vec2(0.996));" if still else "",
        masked="\ta *= texture(mask, vec2(p.x, 1.0 - p.y)).a;\n" if _mask(layer) else "", maskdecl="uniform sampler2D mask : filter_linear_mipmap, repeat_disable;\n" if _mask(layer) else "",
        split="" if layer["dispersion"] <= 0 or layer["texture"] in FLIPBOOKS else
        "\tvec2 prism = tile == vec2(1.0) ? (q - 0.5) * dispersion * 0.075 : vec2(0.02, 0.03) * dispersion;\n\tvec4 t_red = pick(q + prism);\n\tvec4 t_blue = pick(q - prism);\n"
        "\tvec3 split = vec3(t_red.a, t.a, t_blue.a);\n\tt = max(t, max(t_red, t_blue));\n\tsplit /= max(t.a, 0.001);\n",
        splitmul="" if layer["dispersion"] <= 0 or layer["texture"] in FLIPBOOKS else " * split",
        worlddecl="uniform sampler2D pano : filter_linear, repeat_enable;\nuniform float world_yaw = 0.0;\n" if WORLDS[layer["world"]] else "",
        world=_WORLD if WORLDS[layer["world"]] else "",
        refract=_REFRACT if layer["blend"] == "Refracción" else "",
        trails=", particle_trails" if r == "Estela" else "",
        vertex={"Cartel": _BILLBOARD, "Suelo": _SPIN_Y, "Esfera": _SPIN_Y, "Cilindro": _SPIN_Y, "Arco": _ARC, "Cinta": _RIBBON, "Tornado": _TORNADO}.get(r, ""),
        uniforms=_ARC_UNIFORMS if r == "Arco" else _PATH_UNIFORMS + "uniform float reach = 1.0;\n" if r == "Cinta" else _PATH_UNIFORMS + "uniform float reach = 1.0;\nuniform float tall = 1.0;\nuniform float open = 1.0;\nuniform float bend = 1.0;\nvarying float edge;\n" if r == "Tornado" else "", tint="texture(ramp, vec2(age, 0.5))" if r == "Arco" and layer["gradient"] == "Vida" else "COLOR" if layer["gradient"] == "Vida" else
        "vec4(mix(mix(hot, warm, min(1.0, spread * 2.0)), cold, max(0.0, spread * 2.0 - 1.0)), %s.a)" % ("texture(ramp, vec2(age, 0.5))" if r == "Arco" else "COLOR"),
        spread="" if layer["gradient"] == "Vida" else "\tfloat spread = %s;\n" % {"Esfera": "h", "Cilindro": "h", "Tornado": "h", "Arco": "UV.x", "Cinta": "UV.x", "Estela": "1.0 - UV.y"}.get(r, "min(1.0, length(p - 0.5) * 2.0)"),
        uvfix=" * 2.0" if r == "Cilindro" else "",        # la mitad inferior del UV es de las tapas
        sample=sample, mesh=_MESH if r in ("Esfera", "Cilindro") else _MESH.replace("abs(dot(normalize(NORMAL), normalize(VIEW)))", "edge") if r == "Tornado" else "")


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
        cols += ([1, 1, 1] if l["render"] in ("Cubo", "Modelo 3D") else [a[i] + (b[i] - a[i]) * t for i in range(3)]) + [alpha]   # estos usan los colores como paleta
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
    if l["render"] == "Bloque" and not l["angle_random"]:
        m.append("particle_flag_align_y = true")
    if l["collision"] != "Atraviesa":
        b = l["collision"] == "Rebota"
        m += ["collision_mode = 1", f"collision_friction = {.5 if b else 1.0}", f"collision_bounce = {.35 if b else 0.0}"]
    process = doc.add("ParticleProcessMaterial", "\n".join(m) + "\n")

    # material
    shader = doc.add("Shader", f"code = {_s(shader_code(l))}\n")
    height = size * l["aspect"]
    p = dict(emission_power=l["emission_power"], core=l["core"], erosion=l["erosion"], erosion_soft=l["erosion_soft"],
             distortion=l["distortion"], dispersion=l["dispersion"], heat=l["heat"], toon=l["toon"], fresnel=l["fresnel"], soft_ends=l["soft_ends"], flicker=l["flicker"], flipbook=l["flipbook"],
             flip_mix=0 if l["texture"] in VARIANTS or l["flipbook"] <= 0 else 1,
             lift=height / 2 if l["render"] == "Cilindro" else 0)
    r = l["render"]
    vec = lambda v: f"Vector3({', '.join(map(_n, v))})"
    cx, cy = FLIPBOOKS.get(l["texture"], (1, 1))
    refs = [f"shader_parameter/cells = Vector2({_n(cx)}, {_n(cy)})"]
    if _mask(l):
        refs.append(f'shader_parameter/mask = ExtResource("{ext[_mask(l)]}")')
    if WORLDS[l["world"]]:
        refs += [f'shader_parameter/pano = ExtResource("{ext["mundo_" + WORLDS[l["world"]]]}")', f"shader_parameter/world_yaw = {_n(l['world_yaw'] / 360)}"]
    if l["heat"] > 0 or l["gradient"] == "Forma":
        refs += [f"shader_parameter/{k} = {vec(v)}" for k, v in zip(("hot", "warm", "cold"), c)]
    if r == "Arco":
        p.update(arc=math.radians(l["arc"]), thickness=l["thickness"], sweep=l["sweep"], reach=size / 2)
        refs.append(f"shader_parameter/ramp = {ramp}")
    elif r == "Terreno":
        p = dict(emission_power=l["emission_power"], depth=l["terrain_depth"], rim=l["terrain_rim"], rough=l["terrain_rough"], reach=size / 2, fade_out=l["fade_out"], opacity=l["opacity"])
        refs = [f"shader_parameter/{k} = {vec(v)}" for k, v in zip(("earth", "crack_hot", "crack_cold"), c)]
    elif r == "Bloque":
        p = dict(emission_power=l["emission_power"], tall=l["aspect"], tumble=l["angle_random"])
        refs = []
    elif r in ("Cubo", "Modelo 3D"):
        p = dict(emission_power=l["emission_power"], erosion=l["erosion"], erosion_soft=l["erosion_soft"], tall=l["aspect"], tumble=l["angle_random"], reach=size)
        refs = [f"shader_parameter/{k} = {vec(v)}" for k, v in zip(("color_a", "color_b", "color_c"), c)] + ([f"shader_parameter/sort = {MODELS[l['model']][1]}"] if r != "Cubo" else [])
    if r == "Tornado":
        p.update(path_twist=l["path_twist"], wave=l["wave"], wave_freq=l["wave_freq"], wave_speed=l["wave_speed"], reach=size, tall=l["aspect"], open=l["taper"], bend=l["flare"])
    if r in ("Cubo", "Modelo 3D", "Cinta"):
        kind = paths.kind_of(l)
        p.update(path_radius=l["path_radius"], path_length=l["path_length"], path_speed=l["path_speed"], path_twist=l["path_twist"], path_random=l["path_random"], wave=l["wave"], wave_freq=l["wave_freq"],
                 wave_speed=l["wave_speed"], life=L_, amount=l["amount"], path_scale=paths.length(kind) * l["path_radius"] * l["path_length"], reach=size)
        refs.append(f"shader_parameter/path_kind = {paths.PATHS.index(kind)}")
    if r in ("Bloque", "Terreno") and SURFACES[l["surface"]]:
        refs += [f'shader_parameter/surf = ExtResource("{ext[SURFACES[l["surface"]]]}")', "shader_parameter/use_surface = true",
                 f"shader_parameter/surface_glow = {_n(l['surface'] in GLOWING)}"]
    mat = doc.add("ShaderMaterial", "\n".join(
        [f"render_priority = {-100 if l['blend'] == 'Refracción' else min(127, index)}", f"shader = {shader}", f'shader_parameter/tex = ExtResource("{ext[l["texture"]]}")',
         f'shader_parameter/noise = ExtResource("{ext["ruido"]}")', f"shader_parameter/scroll = Vector2({_n(l['scroll_x'])}, {_n(l['scroll_y'])})",
         f"shader_parameter/tile = Vector2({_n(l['tile_x'])}, {_n(l['tile_y'])})"]
        + [f"shader_parameter/{k} = {_n(v)}" for k, v in p.items()] + refs) + "\n")

    # malla
    mean_speed = speed * (1 - l["speed_random"] / 2)
    if drag > 0:
        mean_speed *= (1 - math.exp(-drag * L_)) / (drag * L_)
    extra = []
    if r == "Esfera":
        mesh = doc.add("SphereMesh", f"material = {mat}\nradius = {_n(size / 2)}\nheight = {_n(height)}\nradial_segments = 32\nrings = 16\n")
    elif r == "Cilindro":
        mesh = doc.add("CylinderMesh", f"material = {mat}\ntop_radius = {_n(size / 2 * l['taper'])}\nbottom_radius = {_n(size / 2)}\nheight = {_n(height)}\nradial_segments = 48\nrings = 6\ncap_top = false\ncap_bottom = false\n")
    elif r == "Arco":
        mesh = doc.add("PlaneMesh", f"material = {mat}\nsize = Vector2({_n(size)}, {_n(size)})\nsubdivide_width = 47\nsubdivide_depth = 3\n")
    elif r == "Terreno":
        mesh = doc.add("PlaneMesh", f"material = {mat}\nsize = Vector2({_n(size)}, {_n(size)})\nsubdivide_width = 63\nsubdivide_depth = 23\n")
    elif r == "Bloque":
        mesh = doc.add("SphereMesh", f"material = {mat}\nradius = {_n(size / 2)}\nheight = {_n(size)}\nradial_segments = 6\nrings = 3\n")
    elif r == "Tornado":
        mesh = doc.add("PlaneMesh", f"material = {mat}\nsize = Vector2(1, 1)\nsubdivide_width = 47\nsubdivide_depth = 33\n")
    elif r == "Cubo":
        mesh = doc.add("BoxMesh", f"material = {mat}\nsize = Vector3(1, 1, 1)\n")
    elif r == "Cinta":
        mesh = doc.add("PlaneMesh", f"material = {mat}\nsize = Vector2(1, 1)\nsubdivide_width = 159\nsubdivide_depth = 9\n")
    elif r == "Modelo 3D":
        mesh = f'ExtResource("malla_{MODELS[l["model"]][0]}")'
        extra = [f"material_override = {mat}"]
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
    if l["render"] in ("Cubo", "Modelo 3D", "Cinta"):
        reach = max(reach, l["path_radius"] * 5 + size)
    elif l["render"] == "Tornado":
        reach = max(reach, size * (max(1, l["taper"]) + l["aspect"]) * 1.4)
    elif drag > 0:
        reach = min(reach, R + H + speed / drag + max(size, height) + abs(l["gravity"]) * L_ / drag + 1)
    basis = ", ".join(_n(round(v, 6)) for row in rotation(l) for v in row)
    lines = [f'[node name={_s(name)} type="GPUParticles3D" parent="."]',
             f"transform = Transform3D({basis}, {_n(l['pos_x'])}, {_n(l['height'])}, {_n(l['pos_z'])})"]
    if not l["visible"]:
        lines.append("visible = false")
    lines += ["emitting = false", f"amount = {l['amount']}", f"lifetime = {_n(L_)}",
              f"one_shot = {'true' if l['emission'] == 'Ráfaga' else 'false'}", f"explosiveness = {_n(l['explosiveness'])}", "fixed_fps = 60",
              f"visibility_aabb = AABB({_n(-reach)}, {_n(-reach)}, {_n(-reach)}, {_n(2 * reach)}, {_n(2 * reach)}, {_n(2 * reach)})",
              "local_coords = true", *extra]
    if l["collision"] != "Atraviesa":
        lines.append(f"collision_base_size = {_n(max(.01, size * (.28 if r == 'Bloque' else .1)))}")
    if l["blend"] == "Alfa" and l["amount"] > 1:   # ordenar por profundidad retrasa la aparición un par de imágenes: inútil con una sola pieza
        lines.append("draw_order = 3")
    lines += [f"process_material = {process}", f"draw_pass_1 = {mesh}", f"metadata/delay = {_n(l['delay'])}", f"metadata/orbit = {_n(l['orbit'])}"]
    return "\n".join(lines) + "\n"


def _sound_nodes(effect, library, folder):
    """Reproductores 3D y archivos que necesitan: (nodos, {identificador: (nombre de archivo, id del recurso)})."""
    files, nodes, names = {}, [], set()
    for s in effect["sounds"]:
        clips = [c for c in s["clips"] if c in library.clips]
        if s["muted"] or not clips:
            continue
        for c in clips:
            if c not in files:
                path = Path(library.clips[c]["path"])
                # Godot no importa FLAC: se convierte a WAV al copiarlo.
                files[c] = (path.stem + (".wav" if path.suffix.lower() == ".flac" else path.suffix.lower()), f"snd_{len(files) + 1}")
        base = "".join(ch for ch in s["name"] if ch not in '.:@/"%\\').strip() or "Sonido"
        name, k = base, 2
        while name in names:
            name, k = f"{base} {k}", k + 1
        names.add(name)
        loops, aligned = s["mode"] == "Bucle", s["anchor"] == "Pico" and s["mode"] == "Una vez"
        meta = dict(time=_n(s["time"]), volume=_n(s["volume"]), volume_random=_n(s["volume_random"]), pitch=_n(s["pitch"]), pitch_random=_n(s["pitch_random"]), length=_n(s["length"]),
                    fade_in=_n(s["fade_in"]), fade_out=_n(s["fade_out"]), loop="true" if loops else "false",
                    clips="[" + ", ".join(f'ExtResource("{files[c][1]}")' for c in clips) + "]",
                    peaks="[" + ", ".join(_n(library.clips[c]["peak"] if aligned else 0) for c in clips) + "]")
        nodes.append(f'[node name={_s(name)} type="AudioStreamPlayer3D" parent="Sonidos"]\nunit_size = 8.0\nmax_polyphony = 3\n' + "\n".join(f"metadata/{k} = {v}" for k, v in meta.items()) + "\n")
    if nodes:
        nodes.insert(0, '[node name="Sonidos" type="Node3D" parent="."]\n')
    return nodes, files


def build(effect, folder, library=None, sound_folder=""):
    """Devuelve (texto de la escena, texturas usadas, sonidos usados). Las rutas son relativas a la escena."""
    e = validate(effect)
    textures = sorted({l["texture"] for l in e["layers"]} | {"ruido"} | {_mask(l) for l in e["layers"] if _mask(l)} | {"mundo_" + WORLDS[l["world"]] for l in e["layers"] if WORLDS[l["world"]] and l["render"] not in ("Bloque", "Terreno", "Cubo", "Modelo 3D")} | {SURFACES[l["surface"]] for l in e["layers"] if l["render"] in ("Bloque", "Terreno") and SURFACES[l["surface"]]})
    ext = {t: f"tex_{t}" for t in textures}
    doc, nodes, names = _Doc(), [], set()
    for i, l in enumerate(e["layers"]):
        base = "".join(ch for ch in l["name"] if ch not in '.:@/"%\\').strip() or f"Capa {i + 1}"
        name, k = base, 2
        while name in names:
            name, k = f"{base} {k}", k + 1
        names.add(name)
        nodes.append(_layer_node(doc, l, i, ext, name))
    hits = "[" + ", ".join(f"[{_n(h['time'])}, {_n(h['shake'])}, {_n(h['stop'])}, {_s(h['name'])}, {_n(h['flash'])}, {_n(h['chroma'])}, {_n(h['flash_time'])}]" for h in e["hits"]) + "]"
    if any(l["collision"] != "Atraviesa" for l in e["layers"]):
        nodes.append('[node name="ColisionSuelo" type="GPUParticlesCollisionBox3D" parent="."]\n'
                     "transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -0.5, 0)\nsize = Vector3(60, 1, 60)\n")
    voices, files = _sound_nodes(e, library, sound_folder) if library else ([], {})
    nodes += voices
    script = doc.add("GDScript", f"script/source = {_s(SCRIPT % (_n(e['duration']), hits, "[" + ", ".join("[" + ", ".join(map(_n, c)) + "]" for c in e["camera"]) + "]"))}\n")
    root = "".join(ch for ch in e["name"] if ch not in '.:@/"%\\').strip() or "VFX"
    meshes = sorted({MODELS[l["model"]][0] for l in e["layers"] if l["render"] == "Modelo 3D"})
    parts = [f"[gd_scene load_steps={len(doc.subs) + len(ext) + len(files) + len(meshes) + 1} format=3]\n"]
    parts.append("\n".join(f'[ext_resource type="Texture2D" path="{folder}/{t}{".jpg" if t.startswith("mundo_") else ".png"}" id="{i}"]' for t, i in ext.items()) + "\n")
    if meshes:
        parts.append("\n".join(f'[ext_resource type="ArrayMesh" path="{folder}/{m}.obj" id="malla_{m}"]' for m in meshes) + "\n")
    if files:
        kinds = {".wav": "AudioStreamWAV", ".ogg": "AudioStreamOggVorbis", ".mp3": "AudioStreamMP3"}
        parts.append("\n".join(f'[ext_resource type="{kinds[Path(f).suffix]}" path="{sound_folder}/{f}" id="{i}"]' for f, i in files.values()) + "\n")
    parts += doc.subs
    parts.append(f'[node name={_s(root)} type="Node3D"]\nscript = {script}\n')
    parts += nodes
    return "\n".join(parts), textures, files


def export(effect, path, texture_dir, library=None):
    path = Path(path)
    if path.suffix.lower() != ".tscn":
        path = path.with_name(path.name + ".tscn")
    folder = f"{slug(path.stem)}_texturas"
    sound_folder = f"{slug(path.stem)}_sonidos"
    text, textures, files = build(effect, folder, library, sound_folder)
    target = path.parent / folder
    target.mkdir(parents=True, exist_ok=True)
    for t in textures:
        if t.startswith("mundo_"):
            shutil.copyfile(Path(texture_dir).parent / "worlds" / f"{t[6:]}.jpg", target / f"{t}.jpg")
        else:
            shutil.copyfile(Path(texture_dir) / f"{t}.png", target / f"{t}.png")
    for m in {MODELS[l["model"]][0] for l in effect["layers"] if l["render"] == "Modelo 3D"}:
        (target / f"{m}.obj").write_text(model_obj(Path(texture_dir).parent / "models" / f"{m}.npy"), encoding="ascii")
    if files:
        (path.parent / sound_folder).mkdir(parents=True, exist_ok=True)
    for clip, (name, _) in files.items():
        source = Path(library.clips[clip]["path"])
        if source.suffix.lower() == ".flac":
            write_wav(path.parent / sound_folder / name, library.data(clip))
        else:
            shutil.copyfile(source, path.parent / sound_folder / name)
    write_atomic(path, text)
    return path, target
