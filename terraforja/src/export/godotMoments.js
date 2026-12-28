import { round } from './common.js';
import { sunBasis } from '../core/sun.js';
import { NIGHT } from '../core/skyTune.js';
export { sunBasis };

// Una escena de Godot por momento del día, a partir de lo que exporta Entorno Studio.
const text = (b) => (typeof b === 'string' ? b : new TextDecoder().decode(b));
const line = (s, key, value) => s.replace(new RegExp(`^${key} = .*$`, 'm'), `${key} = ${value}`);
const col = (hex) => { const n = parseInt(hex.slice(1), 16); return `Color(${round((n >> 16) / 255, 4)}, ${round(((n >> 8) & 255) / 255, 4)}, ${round((n & 255) / 255, 4)}, 1.0)`; };

const density = (v) => round(v.fog * 0.00024, 6);

// Ajusta sol y niebla del momento sobre los del estilo elegido.
function tune(moment, files, fx) {
  const v = !fx ? moment.values : { ...moment.values, ...(fx.directional.on ? {} : { sunIntensity: 0 }), ...(fx.ambient.on ? {} : { ambient: 0 }), ...(fx.fog.on ? {} : { fog: 0 }) }, get = (f) => { const b = files.get(`godot/entorno/${f}`); return b && text(b); };
  let sky = get('cielo.tscn'), environment = get('cielo_environment.tres'), weather = get('clima.tscn');
  const energy = (s, key) => line(s, key, round(Number(s.match(new RegExp(`^${key} = ([\\d.]+)`, 'm'))?.[1] ?? 1) * v.sunIntensity, 5));
  const night = v.sunElevation !== null && v.sunElevation < NIGHT && /^shader_parameter\/follow_light = false/m.test(environment), basis = !night && (v.sunElevation !== null || v.sunAzimuth !== null), was = sky.match(/type="DirectionalLight3D"[\s\S]*?Transform3D\(([^)]*)\)/)[1].split(',').map(Number);
  if (basis) {
    const el = v.sunElevation ?? (Math.asin(was[5]) * 180) / Math.PI, az = v.sunAzimuth ?? (Math.atan2(was[2], was[8]) * 180) / Math.PI, b = sunBasis(el, az).join(', ');
    sky = sky.replace(/(type="DirectionalLight3D"[\s\S]*?Transform3D\()[^)]*\)/, `$1${b}, 0, 50, 0)`); if (weather) weather = line(weather, 'sol_base', `Basis(${b})`);
  }
  sky = energy(sky, 'light_energy'); if (weather) weather = energy(weather, 'sol_energia');
  if (v.sunColor) { sky = line(sky, 'light_color', col(v.sunColor)); if (weather) weather = line(weather, 'sol_color', col(v.sunColor)); }
  environment = line(line(environment, 'fog_density', density(v)), 'ambient_light_energy', round(v.ambient, 4));
  if (weather) weather = weather.replace(/("fog_density": )[\d.]+/, `$1${density(v)}`);
  if (v.fogColor) { environment = line(environment, 'fog_light_color', col(v.fogColor)); if (weather) weather = weather.replace(/("fog_light_color": )Color\([^)]*\)/, `$1${col(v.fogColor)}`); }
  if (weather) { weather = line(weather, 'niebla_densidad', density(v)); if (v.fogColor) weather = line(weather, 'niebla_color', col(v.fogColor)); }
  if (fx) { environment = bake(environment, fx, v.ajustes?.cielo); sky = shadows(sky, fx.shadows); }
  return { sky, environment, weather };
}

const put = (s, key, value) => (new RegExp(`^${key} = `, 'm').test(s) ? line(s, key, value) : `${s.trimEnd()}\n${key} = ${value}\n`);
const white = (c) => c.toLowerCase() === '#ffffff';
// Sombras de Environment Settings en la luz del sol.
const shadows = (sky, f) => sky.replace(/^shadow_enabled = .*$/m, `shadow_enabled = ${f.on}\nshadow_opacity = ${round(f.fuerza)}\nshadow_blur = ${round(f.suavidad)}`).replace(/^directional_shadow_max_distance = .*$/m, `directional_shadow_max_distance = ${round(200 * f.distancia)}`);
// Lo demás va en el propio Environment: Godot lo aplica también en su editor.
function bake(s, f, own = {}) {
  const set = (o) => { for (const [k, v] of Object.entries(o)) s = put(s, k, typeof v === 'number' ? round(v, 5) : v); }, param = (o) => { for (const [k, v] of Object.entries(o)) s = line(s, `shader_parameter/${k}`, typeof v === 'number' ? round(v, 5) : v); }, num = (k, d = 1) => Number(s.match(new RegExp(`^${k} = ([\\d.]+)`, 'm'))?.[1] ?? d);
  if (!f.sky.on) param({ sky_stylize: 1, cloud_cover: 0, cirrus_amount: 0, puffs_amount: 0, tower_amount: 0 });
  if (f.sky.brillo !== 1) set({ background_energy_multiplier: f.sky.brillo }); if (f.sky.saturacion !== 1) param({ sky_saturation: num('shader_parameter/sky_saturation') * f.sky.saturacion }); if (!white(f.sky.tinte)) param({ sky_tint: col(f.sky.tinte) });
  // Lo que se ha cambiado a mano en el cielo manda sobre la capa de nubes.
  if (f.clouds.on) param(Object.fromEntries(Object.entries({ cloud_cover: f.clouds.cantidad, cloud_scale: Math.min(8, 2.4 * f.clouds.tamano), cloud_height: Math.min(6, Math.max(0.4, f.clouds.altura / 420)), cloud_density: Math.max(0.05, 1.3 * f.clouds.opacidad), cloud_speed: f.clouds.velocidad, cloud_shadow: f.clouds.sombra, cloud_color: col(f.clouds.color), ...(f.wind.on ? { cloud_direction: ((f.wind.direccion + 180) % 360) - 180 } : {}) }).filter(([k]) => own?.[k] === undefined)));
  if (!white(f.ambient.color)) set({ ambient_light_color: col(f.ambient.color), ambient_light_sky_contribution: 0.4 });
  if (f.gi.on) set({ ssao_enabled: true, ssao_radius: f.gi.radio, ssao_intensity: 2 * f.gi.oclusion, ssil_enabled: f.gi.rebote > 0, ssil_radius: f.gi.radio * 2, ssil_intensity: f.gi.rebote, sdfgi_enabled: f.gi.rebote > 0, sdfgi_use_occlusion: true, sdfgi_energy: f.gi.rebote });
  // Densidad base casi nula: la bruma baja la pone un FogVolume del tamaño del mapa.
  if (f.volfog.on) set({ volumetric_fog_enabled: true, volumetric_fog_density: 0, volumetric_fog_albedo: col(f.volfog.color), volumetric_fog_anisotropy: Math.min(0.85, 0.3 + 0.3 * f.volfog.rayos), volumetric_fog_length: 200 });
  if (!f.volfog.on && f.volfogZonas) set({ volumetric_fog_enabled: true, volumetric_fog_density: 0, volumetric_fog_length: 200 });
  if (f.aerial.on) set({ fog_enabled: true, fog_aerial_perspective: f.aerial.fuerza });
  if (f.bloom.on) set({ glow_enabled: true, glow_intensity: f.bloom.intensidad, glow_bloom: 0.1 * f.bloom.radio, glow_hdr_threshold: f.bloom.umbral, glow_blend_mode: 0 });
  if (f.grading.on) set({ adjustment_enabled: true, adjustment_brightness: f.grading.brillo, adjustment_saturation: f.grading.saturacion });
  if (f.exposure.on) set({ tonemap_exposure: num('tonemap_exposure') * 2 ** f.exposure.valor });
  if (f.reflections.on) set({ ssr_enabled: true, ssr_max_steps: 64, ssr_fade_in: 0.15, ssr_fade_out: 2 });
  return s;
}
// Lo que lleva el material del suelo.
export const groundParams = (f) => { const at = (x) => x.on && x.donde !== 'objetos', o = {}; if (at(f.roughness)) o.rugosidad = f.roughness.valor; else if (f.pbr.on) o.rugosidad = 0.85; if (at(f.metallic)) o.metal = f.metallic.valor; if (at(f.normal)) o.relieve = f.normal.fuerza; if (f.pbr.on) o.brillo = Math.min(1, 0.5 * f.pbr.brillo); if (f.rain.on) Object.assign(o, { mojado: f.rain.mojado, charcos: f.rain.charcos }); if (f.snow.on) o.nieve = f.snow.cuajada; return o; };

export function momentScene(moment, files, dir, name, fx) {
  const { sky, environment, weather } = tune(moment, files, fx), shade = files.get('godot/entorno/sombra_nubes_material.tres'), out = [[`${name}_cielo.tres`, environment]];
  // La sombra de las nubes usa los mismos valores que su cielo.
  if (shade) out.push([`${name}_sombra.tres`, text(shade).replace(/^shader_parameter\/(\w+) = (?!ExtResource).*$/gm, (l, k) => environment.match(new RegExp(`^shader_parameter\\/${k} = .*$`, 'm'))?.[0] ?? l)]);
  let scene = (shade ? sky.replace('res://entorno/sombra_nubes_material.tres', `${dir}/${name}_sombra.tres`) : sky).replace('res://entorno/cielo_environment.tres', `${dir}/${name}_cielo.tres`).replace('[node name="Cielo"', '[node name="Ambiente"');
  if (weather) {
    out.push([`${name}_clima.tscn`, weather]);
    scene = scene.replace('\n[ext_resource', `\n[ext_resource type="PackedScene" path="${dir}/${name}_clima.tscn" id="clima"]\n[ext_resource`) + '\n[node name="Clima" parent="." instance=ExtResource("clima")]\n';
  }
  out.push([`${name}.tscn`, scene]);
  return out;
}

// Los mismos valores como diccionario, para que el ciclo pueda mezclarlos.
export function cycleData(moment, files, weatherPath, fx) {
  const { sky, environment, weather } = tune(moment, files, fx), dict = (l) => `{${l.map(([k, v]) => `"${k}": ${v}`).join(', ')}}`;
  const params = [...environment.matchAll(/^shader_parameter\/(\w+) = (?!ExtResource)(.+)$/gm)].map((m) => [m[1], m[2]]);
  const body = environment.slice(environment.lastIndexOf('[resource]')), values = [...body.matchAll(/^(fog_\w+|ambient_light_energy|tonemap_exposure) = ([\d.]+|Color\([^)]*\))$/gm)].map((m) => [m[1], m[2]]);
  const pick = (s, k) => s.match(new RegExp(`^${k} = (.+)$`, 'm'))?.[1], t = sky.match(/type="DirectionalLight3D"[\s\S]*?Transform3D\(([^)]*)\)/)[1].split(',').slice(0, 9).join(',');
  return `{"nombre": ${JSON.stringify(moment.name)}, "cielo": ${dict(params)}, "entorno": ${dict(values)}, "cielo_clima": ${(weather && pick(weather, 'cielo_clima')?.replace(/^\{/, /^cambia_astro = true/m.test(weather) ? '{"follow_light": false, ' : '{').replace(', }', '}')) || '{}'}, "entorno_clima": ${(weather && pick(weather, 'entorno_clima')) || '{}'}, "sol_color": ${weather ? pick(weather, 'sol_color') : pick(sky, 'light_color')}, "sol_energia": ${weather ? pick(weather, 'sol_energia') : pick(sky, 'light_energy')}, "sol_base": ${weather ? pick(weather, 'sol_base') : `Basis(${t})`}, "clima": "${weather ? weatherPath : ''}"}`;
}

// Escena y materiales del agua con los valores del mapa.
export function waterFiles(files, values, dir) {
  const names = ['agua_material.tres', 'bajo_el_agua_material.tres', 'salpicadura_material.tres'], get = (f) => text(files.get(`godot/entorno/${f}`)), lit = (v) => (Array.isArray(v) ? `Color(${v.slice(1).map((x) => round(x, 5)).join(', ')}, 1.0)` : round(v, 6)), out = [];
  for (const f of names) out.push([f, Object.entries(values).reduce((s, [k, v]) => line(s, `shader_parameter/${k}`, lit(v)), get(f))]);
  let scene = Object.entries(values).reduce((s, [k, v]) => (Array.isArray(v) ? s : line(s, k, round(v, 6))), get('agua.tscn'));
  for (const f of names) scene = scene.replace(`res://entorno/${f}`, `${dir}/${f}`);
  out.push(['agua.tscn', scene]); return out;
}

// Versión del agua para ríos: el dibujo y la corriente siguen el cauce que llevan UV y UV2.
export function riverShader(bytes) {
  const put = (s, a, b) => { if (!s.includes(a)) throw new Error('El agua de Entorno Studio ha cambiado: no se pudo preparar el río.'); return s.replace(a, b); };
  let s = put(text(bytes), 'varying vec3 v_rest;', 'varying vec3 v_rest;\nvarying vec2 v_sitio;\nvarying vec2 v_rumbo;');
  s = put(s, '\tv_rest = (MODEL_MATRIX', '\tv_sitio = UV;\n\tv_rumbo = UV2;\n\tv_rest = (MODEL_MATRIX');
  s = put(s, '\tvec2 p = water_pixel(v_rest.xz);\n\tvec2 flow = water_flow_dir() * flow_speed;', '\tvec2 rum = normalize(v_rumbo + vec2(0.0, 1e-5));\n\tvec2 lado = vec2(-rum.y, rum.x);\n\tvec2 p = water_pixel(v_sitio);\n\tvec2 flow = vec2(0.0, flow_speed);');
  s = put(s, 'wn = normalize(mix(wn, f.y < 0.0 ? -f : f, low_poly));', 'f = f.y < 0.0 ? -f : f;\n\t\twn = normalize(mix(wn, vec3(dot(f.xz, lado), f.y, dot(f.xz, rum)), low_poly));');
  return put(s, '\tvec3 n = water_normal(p, wn, flow, t, dist);', '\tvec3 n = water_normal(p, wn, flow, t, dist);\n\tn = vec3(lado.x * n.x + rum.x * n.z, n.y, lado.y * n.x + rum.y * n.z);');
}
