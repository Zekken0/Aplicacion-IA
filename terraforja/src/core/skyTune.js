import { sunBasis } from './sun.js';

// Ajustes de cielo y clima de Entorno Studio: leer lo que exporta el programa, mezclarlo con los cambios
// de cada momento (`values.ajustes`) y escribirlo de vuelta en los archivos de cada motor.
// Los colores van como ['c', r, g, b] en sRGB, igual que en el agua.
const text = (b) => (typeof b === 'string' ? b : new TextDecoder().decode(b));
const nums = (s) => s.split(',').map(Number);
const r6 = (v) => String(Math.round(v * 1e6) / 1e6);
export const NIGHT = -4; // con el sol por debajo de esta altura alumbra la luna

function parse(v) {
  const m = v.match(/^(Color|Vector3|Basis)\(([^)]*)\)$/); if (m) return m[1] === 'Color' ? ['c', ...nums(m[2]).slice(0, 3)] : ['v', ...nums(m[2])];
  return v === 'true' ? 1 : v === 'false' ? 0 : Number(v);
}
const dict = (s) => Object.fromEntries([...s.matchAll(/"(\w+)": (Color\([^)]*\)|-?[\d.e-]+|true|false)/g)].map((m) => [m[1], parse(m[2])]));
const props = (s) => Object.fromEntries([...s.matchAll(/^(\w+) = (Color\([^)]*\)|Vector3\([^)]*\)|Basis\([^)]*\)|-?[\d.]+(?:e-?\d+)?|true|false)$/gm)].map((m) => [m[1], parse(m[2])]));
const mixV = (a, b, k) => (b === undefined ? a : a === undefined ? b : Array.isArray(a) ? a.map((x, i) => (i ? x + (b[i] - x) * k : x)) : a + (b - a) * k);
const LAYER = /\n\[node name="Particulas(\d+)"[^\n]*\n/;

export function parseSky(environment, weather) {
  const env = text(environment), cielo = {}; for (const m of env.matchAll(/^shader_parameter\/(\w+) = (?!ExtResource)(.+)$/gm)) cielo[m[1]] = parse(m[2]);
  cielo.exposicion = Number(env.match(/^tonemap_exposure = ([\d.]+)/m)?.[1] ?? 1); cielo.cloud_hd = 1;
  if (!weather) return { cielo, clima: null };
  const parts = text(weather).split(LAYER), head = { sonido_volumen: 1, ...props(parts[0]) }, capas = []; for (let i = 1; i < parts.length; i += 2) capas.push(props(parts[i + 1].split('\n[node')[0]));
  const over = dict(parts[0].match(/^cielo_clima = (\{.*\})$/m)?.[1] || ''), exp = dict(parts[0].match(/^entorno_clima = (\{.*\})$/m)?.[1] || '').tonemap_exposure;
  return { cielo, clima: { valores: head, cielo: exp ? { ...over, exposicion: exp } : over, capas } };
}

// Lo que se ve de verdad en un momento: el cielo, llevado hacia el clima según su intensidad, y encima los cambios.
export function effectiveSky(p, v = {}) {
  const a = v.ajustes || {}, clima = p.clima && { ...p.clima.valores, ...a.clima }, cielo = { ...p.cielo };
  if (clima) { for (const [k, x] of Object.entries(p.clima.cielo)) cielo[k] = mixV(cielo[k], x, clima.intensidad); if (clima.cambia_astro && clima.intensidad > 0.5) cielo.follow_light = 0; }
  Object.assign(cielo, a.cielo);
  const capas = p.clima ? [...p.clima.capas, ...Array.from({ length: a.capasNuevas || 0 }, () => ({ ...NEW_LAYER }))].map((c, i) => ({ ...c, ...a.capas?.[i] })) : [];
  // El sol baja del horizonte: se hace de noche y alumbra la luna.
  const night = !!cielo.follow_light && v.sunElevation != null && v.sunElevation < NIGHT;
  if (night) { cielo.follow_light = 0; cielo.sun_elevation = v.sunElevation; if (v.sunAzimuth != null) cielo.sun_azimuth = flip(v.sunAzimuth); if (a.cielo?.exposicion === undefined) cielo.exposicion = Math.max(cielo.exposicion, 5.5); } // la vista se acostumbra a la noche
  if (night && clima) for (const k of ['luz_arriba', 'luz_horizonte', 'tornado_claro', 'tornado_oscuro']) if (!a.clima?.[k]) clima[k] = clima[k].map((x, i) => (i ? x * 0.12 : x)); // el clima se midió de día
  return { cielo, clima, capas, night };
}
export const NEW_LAYER = { activa: 1, forma: 1, densidad: 1500, area: 30, altura: 15, velocidad: 0.5, variacion_velocidad: 0.3, influencia_viento: 1, vaiven: 0.5, vaiven_frecuencia: 1, giro: 0, volteo: 0, tamano: 0.05, variacion_tamano: 0.4, estiramiento: 1, suavidad: 0.6, color_a: ['c', 1, 1, 1], color_b: ['c', 1, 1, 1], opacidad: 0.8, brillo: 0, parpadeo: 0, parpadeo_frecuencia: 1, aditivo: 0, choca: 1, salpicaduras: 0, salpicadura_tamano: 0.1, salpicadura_duracion: 0.35 };
// El cielo cuenta la dirección desde el norte y la escena desde el sur.
export const flip = (deg) => ((((180 - deg + 180) % 360) + 360) % 360) - 180;
export const hasTuning = (v) => { const a = v.ajustes; return !!a && (Object.keys(a.cielo || {}).length > 0 || Object.keys(a.clima || {}).length > 0 || !!a.capasNuevas || (a.capas || []).some((c) => c && Object.keys(c).length)); };

// ---------- escribir en los archivos exportados ----------
const BOOL = new Set(['activa', 'aditivo', 'choca', 'niebla_activa', 'rayos_activos', 'follow_light', 'cambia_astro']), INT = new Set(['forma', 'densidad', 'salpicaduras', 'cloud_steps']);
const lit = (k, v) => (Array.isArray(v) ? v[0] === 'v' ? `Vector3(${v.slice(1).map(r6).join(', ')})` : `Color(${v.slice(1).map(r6).join(', ')}, 1.0)` : BOOL.has(k) ? String(!!v) : INT.has(k) ? String(Math.round(v)) : Number.isInteger(v) ? `${v}.0` : r6(v));
const put = (s, name, v) => { const re = new RegExp(`^${name.replace('/', '\\/')} = .*$`, 'm'), l = `${name} = ${v}`; return re.test(s) ? s.replace(re, () => l) : `${s.trimEnd()}\n${l}\n`; };

function tuneWeather(s, v, eff) {
  const a = v.ajustes || {}, parts = s.split(LAYER); let head = parts[0];
  const fix = (key, o) => { head = head.replace(new RegExp(`^${key} = \\{(.*)\\}$`, 'm'), (_, body) => `${key} = {${Object.entries(o).reduce((b, [k, x]) => b.replace(new RegExp(`("${k}": )(Color\\([^)]*\\)|-?[\\d.e-]+|true|false)`), (_m, p) => p + lit(k, x)), body)}}`); };
  fix('cielo_clima', a.cielo || {}); if (a.cielo?.exposicion !== undefined || eff.night) fix('entorno_clima', { tonemap_exposure: eff.cielo.exposicion });
  if (eff.night) head = head.replace(/("sun_elevation": )-?[\d.]+/, `$1${lit('', eff.cielo.sun_elevation)}`).replace(/^cambia_astro = true$/m, 'cambia_astro = false');
  // Las propiedades del nodo Clima están antes de la primera sección siguiente.
  const at = head.indexOf('[node name="LuzRayo"'), dark = eff.night ? Object.fromEntries(['luz_arriba', 'luz_horizonte', 'tornado_claro', 'tornado_oscuro'].map((k) => [k, eff.clima[k]])) : {}, own = Object.entries({ ...dark, ...a.clima }).reduce((t, [k, x]) => put(t, k, lit(k, x)), head.slice(0, at)); head = `${own.trimEnd()}\n\n${head.slice(at)}`;
  let out = head; const layer = (i, body) => `\n[node name="Particulas${i}" type="MultiMeshInstance3D" parent="."]\n${body}`;
  for (let i = 1; i < parts.length; i += 2) out += layer(parts[i], Object.entries(a.capas?.[(i - 1) / 2] || {}).reduce((t, [k, x]) => put(t, k, lit(k, x)), parts[i + 1]));
  const had = (parts.length - 1) / 2; eff.capas.slice(had).forEach((c, i) => { out = `${out.trimEnd()}\n${layer(had + i + 1, `script = ExtResource("2")\n${Object.entries(c).map(([k, x]) => `${k} = ${lit(k, x)}`).join('\n')}\n`)}`; });
  return out;
}

// Devuelve los archivos del entorno con los valores del momento. `labels`: clave -> «Sección / Nombre».
export function tuneSkyFiles(files, v, labels = {}, hdr = null, cycle = false) {
  const env = files.get('godot/entorno/cielo_environment.tres'); if (!env) return files;
  const weather = files.get('godot/entorno/clima.tscn'), eff = effectiveSky(parseSky(env, weather), v), moved = v.sunElevation != null || v.sunAzimuth != null; if (!hasTuning(v) && !moved) return files;
  // El contraste de Godot (ACES) hunde los tonos oscuros. De noche se usa Reinhard; con el ciclo, que comparte uno solo, más exposición.
  if (eff.night && cycle && v.ajustes?.cielo?.exposicion === undefined) eff.cielo.exposicion = 11;
  const out = new Map(files), a = { ...v.ajustes?.cielo }, enc = new TextEncoder(), change = (f, fn) => { if (out.has(f)) out.set(f, enc.encode(fn(text(out.get(f))))); };
  if (eff.night) Object.assign(a, { follow_light: 0, sun_elevation: eff.cielo.sun_elevation, sun_azimuth: eff.cielo.sun_azimuth, exposicion: eff.cielo.exposicion });
  else if (eff.cielo.follow_light) { if (v.sunElevation != null) a.sun_elevation = v.sunElevation; if (v.sunAzimuth != null) a.sun_azimuth = flip(v.sunAzimuth); }
  const params = Object.entries(a).filter(([k]) => k !== 'exposicion' && k !== 'cloud_hd');
  for (const f of ['cielo_environment.tres', 'sombra_nubes_material.tres']) change(`godot/entorno/${f}`, (s) => params.reduce((t, [k, x]) => (new RegExp(`^shader_parameter\\/${k} = `, 'm').test(t) ? put(t, `shader_parameter/${k}`, lit(k, x)) : t), s));
  if (a.exposicion !== undefined) change('godot/entorno/cielo_environment.tres', (s) => put(s, 'tonemap_exposure', lit('', a.exposicion)));
  if (a.cloud_hd !== undefined) change('godot/entorno/cielo.gdshader', (s) => s.replace(/^#define NUBES_RAPIDAS \d/m, `#define NUBES_RAPIDAS ${a.cloud_hd ? 0 : 1}`));
  change('godot/entorno/clima.tscn', (s) => tuneWeather(s, v, eff));
  if (eff.night && !cycle) change('godot/entorno/cielo_environment.tres', (s) => put(s, 'tonemap_mode', '1'));
  if (eff.night) { // la luz de la escena pasa a ser la de la luna
    const m = eff.cielo, b = sunBasis(m.moon_elevation, flip(m.moon_azimuth)).join(', '), c = lit('', m.moon_color);
    change('godot/entorno/cielo.tscn', (s) => put(put(s.replace(/(type="DirectionalLight3D"[\s\S]*?Transform3D\()[^)]*\)/, `$1${b}, 0.0, 50.0, 0.0)`), 'light_color', c), 'light_energy', r6(MOON * 0.6)));
    change('godot/entorno/clima.tscn', (s) => put(put(put(s, 'sol_base', `Basis(${b})`), 'sol_color', c), 'sol_energia', r6(MOON * 0.6)));
  }
  const all = { ...eff.cielo, ...a };
  change('unity/Entorno/Cielo.shader', (s) => s.replace(/^(\s*(\w+) \("[^"]*", (?:Range\([^)]*\)|Float|Color)\) = )(?:\([^)]*\)|-?[\d.]+)/gm, (l, head, k) => (k in a ? head + lit(k, all[k]).replace('Color', '') : l)));
  const lin = (x) => r6(x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  change('unreal/valores_cielo.txt', (s) => s.split('\n').map((l) => { const i = l.lastIndexOf(': '), k = i > 0 && labels[l.slice(0, i)]; return k && k in a ? `${l.slice(0, i)}: ${Array.isArray(all[k]) ? `(${all[k].slice(1).map(lin).join(', ')}) lineal` : lit(k, all[k])}` : l; }).join('\n'));
  if (hdr) for (const f of ['unity/Entorno/cielo_panorama.hdr', 'unreal/cielo_panorama.hdr']) if (out.has(f)) out.set(f, hdr);
  return out;
}
export const MOON = 0.3; // fuerza de la luna cuando el sol se ha puesto
