// El kit: piezas modulares colocadas en su propia cuadrícula, sin casa ni terreno.
//   { u: módulo, h: altura de planta, k: pendiente, m: materiales por parte, wear: { edad, musgo }, items }
// Cada pieza guarda además `n` (planta) y `s` (hilada de tejado); su altura sale de ahí.
import { MODULO, PARTES, tramo } from './modular.js';
import { normalizeItem, clamp, DEF } from './catalog.js';
import { MATERIAL } from './materials.js';
import { normalizeTex } from './textures.js';

export const MAX_PIEZAS = 600, PLANTAS = 6, RADIO = 12; // cuadros a cada lado del centro
const c = (id, color) => ({ id, color: color || MATERIAL[id].color });
/** Materiales y acabado de cada estilo. */
export const ESTILOS = {
  Medieval: { acabado: 'Entramado', pilar: 'Liso', puerta: 'En arco', ventana: 'Normal', baranda: 'Listones', m: { muro: c('estuco', '#e8dabb'), adorno: c('nogal', '#4a3425'), marco: c('nogal', '#4a3425'), hoja: c('roble', '#7a5236'), suelo: c('roble', '#8a6442'), techo: c('teja', '#8f4a36'), herraje: c('negro') } },
  Piedra: { acabado: 'Liso', pilar: 'Sillares', puerta: 'En arco', ventana: 'En arco', baranda: 'Barrotes', m: { muro: c('piedra', '#a89f90'), adorno: c('piedra', '#8b8478'), marco: c('hormigon', '#b8b0a2'), hoja: c('nogal', '#5a3d2a'), suelo: c('piedra', '#8f887b'), techo: c('pizarra', '#5b5a58'), herraje: c('negro') } },
  Rústico: { acabado: 'Zócalo', pilar: 'Liso', puerta: 'Puerta', ventana: 'Normal', baranda: 'Listones', m: { muro: c('tablilla', '#94683f'), adorno: c('nogal', '#5f4330'), marco: c('pino', '#caa471'), hoja: c('pino', '#a87d50'), suelo: c('pino', '#b58a5a'), techo: c('pizarra', '#4f5a55'), herraje: c('negro') } },
  Ladrillo: { acabado: 'Cornisa', pilar: 'Liso', puerta: 'Doble', ventana: 'Normal', baranda: 'Barrotes', m: { muro: c('ladrillo'), adorno: c('hormigon', '#cfc9bd'), marco: c('laca', '#f1f0ec'), hoja: c('lacacolor', '#2f5a50'), suelo: c('roble'), techo: c('pizarra'), herraje: c('laton') } },
  Moderno: { acabado: 'Liso', pilar: 'Liso', puerta: 'Puerta', ventana: 'Ventanal', baranda: 'Vidrio', m: { muro: c('estuco', '#f1efe9'), adorno: c('hormigon'), marco: c('negro'), hoja: c('nogal'), suelo: c('hormigon', '#c9c6bf'), techo: c('hormigon', '#b9b4aa'), herraje: c('acero') } },
  Futurista: { acabado: 'Listones', pilar: 'Columna', puerta: 'Doble', ventana: 'Ventanal', baranda: 'Vidrio', m: { muro: c('panel', '#e3e9ed'), adorno: c('panel', '#39434c'), marco: c('panel', '#39434c'), hoja: c('panel', '#6d7a86'), suelo: c('panel', '#59636c'), techo: c('panel', '#4a525c'), herraje: c('neon') } },
};
const HEX = /^#[0-9a-f]{6}$/i, num = (v, d, a, b) => clamp(Number.isFinite(v) ? v : d, a, b), snapTo = (v, g) => Math.round(v / g) * g;
export function normalizeKit(raw, ids) {
  const m = {}; for (const k in PARTES) { const v = raw?.m?.[k], ok = v && Object.hasOwn(MATERIAL, v.id), d = ESTILOS.Medieval.m[k]; m[k] = ok ? { id: v.id, color: (HEX.test(v.color) ? v.color : MATERIAL[v.id].color).toLowerCase() } : { ...d }; const t = ok && normalizeTex(v.t, ids); if (t) m[k].t = t; }
  return { u: snapTo(num(raw?.u, 2, 1, 4), .5), h: snapTo(num(raw?.h, 3, 2.2, 4), .1), k: num(raw?.k, .7, .4, .95), estilo: Object.hasOwn(ESTILOS, raw?.estilo) ? raw.estilo : 'Medieval', wear: { edad: Math.round(num(raw?.wear?.edad, 0, 0, 3)), musgo: Math.round(num(raw?.wear?.musgo, 0, 0, 3)) }, m, items: [] };
}

// ------------------------------------------------------------ encaje
const mitad = (v, u) => (Math.floor(v / u + 1e-6) + .5) * u, linea = (v, u) => Math.round(v / u) * u, tidy = v => Math.round(v * 1e4) / 1e4 || 0;
/** Encaja una pieza en la cuadrícula. `libre`: los muros giran solos hacia la línea más cercana. */
export function fit(K, it, libre = false) {
  const { u } = K, d = MODULO[it.type], e = d.modulo.encaje; it.p.w = u; it.p.h = K.h; it.p.k = K.k; it.rot = (Math.round(it.rot / 90) * 90 % 360 + 360) % 360;
  if (libre && e === 'borde') { const dx = Math.abs(it.x - linea(it.x, u)), dy = Math.abs(it.y - linea(it.y, u)), want = dx < dy ? 90 : 0; if (Math.abs(dx - dy) > u * .04 && it.rot % 180 !== want) it.rot = (it.rot + (want ? 90 : 270)) % 360; }
  const R = RADIO * u, side = it.rot % 180 === 90; let fx = mitad, fy = mitad; if (e === 'nudo') fx = fy = linea; if (e === 'borde') { if (side) fx = linea; else fy = linea; }
  if (e === 'escalera' && tramo(it.p) % 2 === 0) { if (side) fx = linea; else fy = linea; }
  it.x = tidy(clamp(fx(it.x, u), fx === linea ? -R : -R + u / 2, fx === linea ? R : R - u / 2)); it.y = tidy(clamp(fy(it.y, u), fy === linea ? -R : -R + u / 2, fy === linea ? R : R - u / 2));
  it.n = clamp(Math.round(it.n || 0), 0, PLANTAS); it.s = d.modulo.tejado ? clamp(Math.round(it.s || 0), 0, 24) : 0; it.z = tidy(it.n * K.h + it.s * u * K.k); return it;
}
/** Hueco que ocupa una pieza: dos piezas con el mismo no pueden estar a la vez. */
export const sitio = it => { const { encaje, grupo } = MODULO[it.type].modulo; return `${grupo}|${it.x}|${it.y}|${it.n}|${it.s}|${encaje === 'borde' ? it.rot % 180 : ''}`; };
export function settleKit(K) { for (const it of K.items) fit(K, it); }
export function choques(K) { const seen = new Map(), bad = new Set(); for (const it of K.items) { const k = sitio(it), o = seen.get(k); if (o) bad.add(o).add(it.id); else seen.set(k, it.id); } return bad; }
/** Cambia módulo, altura o pendiente sin descolocar nada. */
export function resize(K, change) { const u = K.u; Object.assign(K, change); const f = K.u / u; for (const it of K.items) { it.x *= f; it.y *= f; } settleKit(K); }

/** Pieza nueva con los materiales y el acabado del kit. */
export function pieza(K, type, id, more = {}) {
  const E = ESTILOS[K.estilo], p = { mmuro: { acabado: E.acabado }, mventana: { acabado: E.acabado, forma: E.ventana }, mpuerta: { acabado: E.acabado, forma: E.puerta }, mpilar: { forma: E.pilar }, mbaranda: { forma: E.baranda } }[type];
  const it = normalizeItem({ type, n: 0, s: 0, ...more, p: { ...p, ...more.p }, m: { ...K.m, ...more.m } }, id); it.p.w = K.u; it.p.h = K.h; it.p.k = K.k; return it;
}
/** Hilada de tejado que le toca por sus vecinas: sube desde el faldón de abajo o iguala al del hastial. */
export function hilada(K, it) {
  const { u } = K, d = MODULO[it.type]; if (!d.modulo.tejado) return 0;
  const at = (x, y) => K.items.find(o => o !== it && o.n === it.n && MODULO[o.type].modulo.grupo === 'techo' && Math.abs(o.x - x) < .01 && Math.abs(o.y - y) < .01), a = it.rot * Math.PI / 180, up = [-Math.round(Math.sin(a)), Math.round(Math.cos(a))], side = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  if (it.type === 'mhastial') { const o = [1, -1].map(s => at(it.x + up[0] * s * u / 2, it.y + up[1] * s * u / 2)).find(Boolean); return o ? o.s : 0; }
  if (it.type === 'mcaballete') { const L = [1, -1].map(s => at(it.x + up[0] * s * u / 2, it.y + up[1] * s * u / 2)).filter(Boolean); return L.length ? Math.max(...L.map(o => o.s)) + 1 : 0; }
  const low = at(it.x - up[0] * u, it.y - up[1] * u); if (low?.type === 'mfaldon' && low.rot === it.rot) return low.s + 1;
  const near = [1, -1].map(s => at(it.x + side[0] * s * u, it.y + side[1] * s * u)).find(o => o && o.rot === it.rot); return near ? near.s : 0;
}
export const altura = K => Math.max(-1, ...K.items.filter(i => MODULO[i.type].modulo.grupo === 'pared' && !MODULO[i.type].modulo.tejado).map(i => i.n)) + 1;
/** Pone una pieza donde toca y quita la que hubiera en su sitio. */
export function poner(K, it) { const k = sitio(it), old = K.items.find(o => sitio(o) === k); if (old) K.items.splice(K.items.indexOf(old), 1); if (K.items.length >= MAX_PIEZAS) return false; K.items.push(it); return true; }
/** Primer sitio libre junto a la pieza elegida. */
export function junto(K, it, ref) {
  const used = new Set(K.items.map(sitio)), { u } = K, x = ref?.x ?? 0, y = ref?.y ?? 0; if (ref && ref.type !== it.type && MODULO[ref.type].modulo.encaje !== MODULO[it.type].modulo.encaje) ref = null; if (ref) it.rot = ref.rot;
  const a = it.rot * Math.PI / 180, C = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) C.push([i, j, Math.hypot(i, j * 1.4) + (i < 0 ? .1 : 0) + (j < 0 ? .1 : 0)]); C.sort((p, q) => p[2] - q[2]);
  for (const [i, j] of C) { it.x = x + (i * Math.cos(a) - j * Math.sin(a)) * u; it.y = y + (i * Math.sin(a) + j * Math.cos(a)) * u; fit(K, it); if (!used.has(sitio(it))) return true; } return false;
}

// ------------------------------------------------------------ edificio de ejemplo
/** Levanta un edificio de nx × ny cuadros con todas sus piezas. */
export function levantar(K, { nx, ny, plantas, tejado }, newId) {
  const { u } = K, X0 = -Math.floor(nx / 2) * u, Y0 = -Math.floor(ny / 2) * u, X1 = X0 + nx * u, Y1 = Y0 + ny * u, out = [], add = (type, x, y, rot = 0, n = 0, more = {}) => out.push(fit(K, pieza(K, type, newId(), { x, y, rot, n, ...more }))), L = tramo({ w: u, h: K.h });
  const stairs = plantas > 1 && nx > 1 && ny >= L, hole = (i, j) => stairs && i === nx - 1 && j < L, door = nx - (stairs ? 2 : 1) >> 1;
  for (let n = 0; n < plantas; n++) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (!n || !hole(i, j)) add('msuelo', X0 + (i + .5) * u, Y0 + (j + .5) * u, 0, n);
    for (let i = 0; i < nx; i++) { const x = X0 + (i + .5) * u; add(!n && i === door ? 'mpuerta' : 'mventana', x, Y0, 0, n); add(i % 2 ? 'mmuro' : 'mventana', x, Y1, 180, n); }
    for (let j = 0; j < ny; j++) { const y = Y0 + (j + .5) * u; add(j % 2 ? 'mventana' : 'mmuro', X0, y, 270, n); add(j % 2 && !hole(nx - 1, j) ? 'mventana' : 'mmuro', X1, y, 90, n); }
    for (const x of [X0, X1]) for (const y of [Y0, Y1]) add('mpilar', x, y, 0, n);
    if (stairs && n < plantas - 1) add('mescalera', X1 - u / 2, Y0 + L * u / 2, 0, n);
    if (stairs && n) for (let j = 0; j < L; j++) add('mbaranda', X1 - u, Y0 + (j + .5) * u, 90, n);
  }
  const N = plantas;
  if (tejado === 'Plano') { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) add('msuelo', X0 + (i + .5) * u, Y0 + (j + .5) * u, 0, N, { m: { suelo: K.m.techo } }); for (let i = 0; i < nx; i++) { add('mbajo', X0 + (i + .5) * u, Y0, 0, N); add('mbajo', X0 + (i + .5) * u, Y1, 180, N); } for (let j = 0; j < ny; j++) { add('mbajo', X0, Y0 + (j + .5) * u, 270, N); add('mbajo', X1, Y0 + (j + .5) * u, 90, N); } }
  if (tejado === 'Dos aguas') {
    const half = ny >> 1, row = j => { const q = Math.min(j, ny - 1 - j); return ny % 2 && j === half ? ['mcumbrera', 0, half] : ['mfaldon', j < ny / 2 ? 0 : 180, q]; };
    for (let j = 0; j < ny; j++) {
      const [type, rot, s] = row(j), y = Y0 + (j + .5) * u, low = !s;
      for (let i = 0; i < nx; i++) { const a = i === 0, b = i === nx - 1, L = rot ? [b, a] : [a, b]; add(type, X0 + (i + .5) * u, y, rot, N, { s, p: { alero: low, lado: L[0] && L[1] ? 'Los dos' : L[0] ? 'Izquierda' : L[1] ? 'Derecha' : 'Ninguno' } }); }
      for (const x of [X0, X1]) { for (let q = 0; q < s; q++) add('mhastial', x, y, 90, N, { s: q, p: { forma: 'Relleno' } }); add('mhastial', x, y, rot ? 270 : 90, N, { s, p: { forma: type === 'mcumbrera' ? 'Pico' : 'Rampa' } }); }
    }
    if (ny % 2 === 0) for (let i = 0; i < nx; i++) add('mcaballete', X0 + (i + .5) * u, Y0 + half * u, 0, N, { s: half, p: { lado: nx === 1 ? 'Los dos' : i === 0 ? 'Izquierda' : i === nx - 1 ? 'Derecha' : 'Ninguno' } });
  }
  return out;
}
/** Piezas distintas del kit, para exportarlas por separado. */
export function distintas(items) { const seen = new Map(); for (const it of items) { const k = JSON.stringify([it.type, it.p, it.m, it.w, it.on]); if (!seen.has(k)) seen.set(k, it); } return [...seen.values()]; }
