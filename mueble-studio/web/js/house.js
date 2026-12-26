// La casa: a partir de las habitaciones de cada planta calcula muros compartidos, fachada, forjados, huecos de
// escalera, tejados y cercado. Devuelve piezas neutras { k, level, mat, solids } para meshes.js y pipe.js.
import { hoyos } from './piscina.js';
import { within } from './trazo.js';
import { clamp, itemSize, DEF } from './catalog.js';
import { baranda, barandaDe, guardas, plan } from './escaleras.js';
import { box, poly, placed, skin, rodX, prism, alza, mueve } from './solids.js';
import { corta } from './formas.js';
import { MATERIAL } from './materials.js';
import { normalizeTex } from './textures.js';
import { THICK, SLAB, openingSolids, openingZ, pisan, vistos, halfExtent, corners } from './room.js';
import { region, plates, grow, cross, inside } from './rects.js';
import { normalizeRelief, terrain, terrainSolid, parches } from './relieve.js';
import { normalizeHour } from './luz.js';
import { FENCES, fence, gate } from './exterior.js';
import { rematesTejado, rematesFachada, cortinas, aplique } from './remates.js';
import { normalizeRuin, planRuina, podar, tablas, cascos, tejadoRoto, escombros, pilares } from './ruina.js';

export const MAX_LEVELS = 4;
/** Altura del suelo de la planta baja sobre el terreno, grosor de la hoja de fachada y grosor del tejado. */
export const PLINTH = .15, SKIN = .14, ROOF = .14;
const T = THICK, HEX = /^#[0-9a-f]{6}$/i, n = (v, d) => Number.isFinite(v) ? v : d, pick = (v, L) => L.includes(v) ? v : L[0];
export const ROOFS = ['Dos aguas', 'Cuatro aguas', 'Mansarda', 'Un agua', 'Plano', 'Sin tejado'], LOWS = ['Tejado', 'Terraza', 'Plano'], GROUNDS = { Césped: ['cesped', '#7fa552'], Tierra: ['hormigon', '#a58763'], Grava: ['piedra', '#b9b4aa'], Baldosa: ['hormigon', '#c9c4b9'], Arena: ['estuco', '#dcc79c'] };
/** Adornos de la fachada. */
export const DECOS = ['Ninguno', 'Entramado de madera', 'Esquinas de piedra', 'Troncos', 'Marcos y neón', 'Molduras', 'Molduras caladas'], ZONES = ['Toda la casa', 'Plantas altas'];
/** Triángulo de pared bajo un tejado a dos aguas. */
/** Grosores según el aspecto: en los estilos dibujados todo es más rechoncho. */
const GRUESO = { Estilizado: 1.5, Cartoon: 1.9, Toon: 1.35 };
export const HASTIALES = ['Liso', 'Con ventana', 'Acristalado'];
export const SIDES = { s: 'Delante', n: 'Detrás', o: 'Izquierda', e: 'Derecha' };
const M = (id, color) => ({ id, color: color || MATERIAL[id].color });

function material(v, def, ids) {
  const ok = v && Object.hasOwn(MATERIAL, v.id), out = ok ? { id: v.id, color: HEX.test(v.color) ? v.color.toLowerCase() : MATERIAL[v.id].color } : { ...def }, t = ok && normalizeTex(v.t, ids); if (t) out.t = t; return out;
}
export function normalizeHouse(h, ids) {
  h ||= {}; const f = h.fence || {}, plot = { w: clamp(n(h.plot?.w, 20), 6, 60), d: clamp(n(h.plot?.d, 18), 6, 60) }, r = h.roof || {}, tipo = ['Ninguna', ...Object.keys(FENCES)].includes(f.tipo) ? f.tipo : 'Ninguna', F = FENCES[tipo] || ['pino', '#c79b63'];
  const m = h.m || {}, relief = normalizeRelief(h.relief);
  return {
    ...(relief ? { relief } : {}), hora: normalizeHour(h.hora), remates: h.remates !== false, canalones: h.canalones !== false, ...(h.farol === false ? { farol: false } : {}),
    roof: { tipo: pick(r.tipo, ROOFS), pitch: clamp(n(r.pitch, 30), 5, 62), alero: clamp(n(r.alero, .4), 0, 1.2), giro: !!r.giro, bajo: pick(r.bajo, LOWS) },
    wear: { edad: clamp(Math.round(n(h.wear?.edad, 0)), 0, 3), musgo: clamp(Math.round(n(h.wear?.musgo, 0)), 0, 3), dentro: !!h.wear?.dentro },
    deco: { tipo: pick(h.deco?.tipo, DECOS), zona: pick(h.deco?.zona, ZONES), ...(HASTIALES.indexOf(h.deco?.hastial) > 0 ? { hastial: h.deco.hastial } : {}), ...(h.deco?.balcon ? { balcon: true } : {}) }, ...(normalizeRuin(h.ruina) ? { ruina: normalizeRuin(h.ruina) } : {}),
    plot, ground: pick(h.ground, Object.keys(GROUNDS)),
    fence: { tipo, h: clamp(n(f.h, 1.1), .4, 2.6), gates: (Array.isArray(f.gates) ? f.gates : [{ side: 's', pos: 0, tipo: 'Puerta' }]).slice(0, 6).map(g => { const side = Object.hasOwn(SIDES, g?.side) ? g.side : 's', L = side === 's' || side === 'n' ? plot.w : plot.d, big = g?.tipo === 'Portón', w = clamp(n(g?.w, big ? 3.4 : 1.2), .8, big ? 6 : 1.8), lim = L / 2 - w / 2 - .3; return { side, tipo: big ? 'Portón' : 'Puerta', w, pos: clamp(n(g?.pos, 0), -lim, lim) }; }) },
    m: { fachada: material(m.fachada, M('estuco'), ids), ...(m.bajo ? { bajo: material(m.bajo, M('piedra'), ids) } : {}), marcos: material(m.marcos, M('laca', '#f4f3ef'), ids), adorno: material(m.adorno, M(...({ 'Esquinas de piedra': ['piedra', '#cfc6b4'], Troncos: ['nogal', '#8a5f40'], 'Marcos y neón': ['neon', '#35e0ff'], Molduras: ['laca', '#f4f3ef'], 'Molduras caladas': ['laca', '#39424d'] }[h.deco?.tipo] || ['nogal', '#4a3425'])), ids), canalon: material(m.canalon, M('negro', '#4a4d50'), ids), zocalo: material(m.zocalo, M('piedra'), ids), tejado: material(m.tejado, M('teja'), ids), terreno: material(m.terreno, M(...GROUNDS[pick(h.ground, Object.keys(GROUNDS))]), ids), valla: material(m.valla, M(...F), ids), postes: material(m.postes, M(...(tipo.startsWith('Muro') ? ['hormigon'] : F)), ids) },
  };
}

// ------------------------------------------------------------ medidas
export const rect = r => [r.x - r.room.w / 2, r.y - r.room.d / 2, r.x + r.room.w / 2, r.y + r.room.d / 2];
export const levels = p => Math.max(...p.rooms.map(r => r.level)) + 1;
export const levelH = (p, l) => (p.rooms.find(r => r.level === l)?.room.h ?? 2.6) + SLAB;
export function base(p, l) { let z = PLINTH; for (let i = 0; i < l; i++) z += levelH(p, i); return z; }
export const on = (p, l) => p.rooms.filter(r => r.level === l);
/** Huecos que las escaleras de la planta `l` abren en la de arriba, si arriba hay habitación, en coordenadas de la casa. */
export function voids(p, l) {
  return on(p, l).flatMap(r => r.items.filter(i => DEF[i.type].stair).flatMap(i => {
    const x = r.x + i.x, y = r.y + i.y; if (!on(p, l + 1).some(q => inside(rect(q), x, y))) return [];
    return plan(i.p).H.map((q, k) => ({ rect: gira4(q, i.rot, x, y), it: i, x, y, r, k }));
  }));
}
/** Un rectángulo local, girado y puesto en su sitio. */
export function gira4([a, b, c, d], rot, x, y) { const t = rot * Math.PI / 180, C = Math.cos(t), S = Math.sin(t), P = [[a, b], [c, b], [c, d], [a, d]].map(([u, v]) => [x + u * C - v * S, y + u * S + v * C]); return [Math.min(...P.map(v => v[0])), Math.min(...P.map(v => v[1])), Math.max(...P.map(v => v[0])), Math.max(...P.map(v => v[1]))]; }
/** Barandilla alrededor del hueco, a juego con la escalera y con la salida abierta. */
function voidRails({ it, x, y, k }) {
  const o = {}; if (k) return o; const tipo = barandaDe(it.p) === 'Sin baranda' ? 'Barrotes' : barandaDe(it.p);
  for (const L of guardas(it.p)) { const g = baranda(L.map(v => [...v, 0]), tipo); for (const m in g) (o[m] ||= []).push(...placed(g[m], it.rot, x, y)); } return o;
}
/** Barreras invisibles del mismo hueco: nadie se cae. */
export const voidGuards = ({ it, x, y, k }) => k ? [] : guardas(it.p).map(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return placed(placed([box(l, .04, .95, 0, 0, 0)], Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), it.rot, x, y)[0]; });
export function railing(w, h = .95) { const k = Math.max(1, Math.round(w / .13)), L = [box(w, .045, .04, 0, 0, h - .04), box(w, .025, .025, 0, 0, .08)]; for (let i = 0; i <= k; i++) L.push(box(.016, .016, h - .04, -w / 2 + .01 + (w - .02) * i / k, 0, 0)); return L; }

const WALL = { s: [0, -1], n: [0, 1], e: [1, 0], o: [-1, 0] }, OPP = { s: 'n', n: 's', e: 'o', o: 'e' }, DEG = { s: 0, e: 90, n: 180, o: 270 };
/** Punto de la cara interior donde está centrado un hueco. */
export function openingAt(r, o) { const [x, y] = WALL[o.wall]; return x ? [r.x + x * r.room.w / 2, r.y + o.pos] : [r.x + o.pos, r.y + y * r.room.d / 2]; }
/** Habitaciones pegadas a una pared: [{ r, a, b }], con el tramo compartido en metros desde el centro de la pared. */
export function neighbours(p, r, w) {
  const [x, y] = WALL[w], A = rect(r), out = [];
  for (const q of p.rooms) if (q !== r && q.level === r.level) {
    const B = rect(q), gap = x ? (x > 0 ? B[0] - A[2] : A[0] - B[2]) : y > 0 ? B[1] - A[3] : A[1] - B[3]; if (Math.abs(gap - T) > .02) continue;
    const [a, b, c] = x ? [Math.max(A[1], B[1]), Math.min(A[3], B[3]), r.y] : [Math.max(A[0], B[0]), Math.min(A[2], B[2]), r.x]; if (b - a > .05) out.push({ r: q, a: a - c, b: b - c });
  }
  return out;
}
/** Huecos de las habitaciones vecinas que también atraviesan esta pared. */
export function borrowed(p, r) {
  return ['n', 's', 'o', 'e'].flatMap(w => neighbours(p, r, w).flatMap(({ r: q, a, b }) => q.room.openings.filter(o => o.wall === OPP[w]).map(o => { const [x, y] = openingAt(q, o); return { ...o, wall: w, pos: w === 'n' || w === 's' ? x - r.x : y - r.y, other: q.id }; }).filter(o => o.pos + o.w / 2 > a + .02 && o.pos - o.w / 2 < b - .02)));
}
/** La habitación tal como se ve desde dentro: con las puertas de las vecinas y el hueco de la escalera de abajo. */
export function viewRoom(p, r = p.entry) {
  const V = r.level ? voids(p, r.level - 1).filter(v => cross(v.rect, rect(r))) : [], L = [...r.room.openings];
  for (const o of borrowed(p, r)) if (!L.some(q => pisan(q, o, r.room))) L.push(o);
  return { ...r.room, openings: L, voids: V.map(v => v.rect.map((c, i) => c - (i % 2 ? r.y : r.x))), rails: V.flatMap(v => Object.entries(voidRails(v)).map(([k, L]) => ({ k: `${k}_${v.it.id}`, m: v.it.m[k], solids: mueve(L, -r.x, -r.y, 0) }))) };
}
export const floorPlate = (r, e = THICK, h = .1) => plates([grow([-r.w / 2, -r.d / 2, r.w / 2, r.d / 2], e)], r.voids || [], h, [0, 0, -h]);
/** Habitaciones que se pisan. */
export function clashes(p) {
  const bad = new Set(); p.rooms.forEach((a, i) => p.rooms.slice(i + 1).forEach(b => { if (a.level === b.level && cross(grow(rect(a), T / 2 - .01), grow(rect(b), T / 2 - .01))) bad.add(a.id).add(b.id); })); return bad;
}

// ------------------------------------------------------------ tejado
/** Faldones: un cuerpo por cada rectángulo grande de la zona sin planta encima. */
export function roofParts(p) {
  const R = p.house.roof, N = levels(p), out = [], foot = l => on(p, l).map(r => grow(rect(r), T / 2 + SKIN));
  for (let l = 0; l < N; l++) {
    const up = l + 1 < N ? foot(l + 1) : [], z = base(p, l) + levelH(p, l), low = l < N - 1, tipo = low ? (R.bajo === 'Tejado' ? (R.tipo === 'Sin tejado' ? 'Plano' : R.tipo) : R.bajo) : R.tipo;
    if (tipo === 'Sin tejado' || !on(p, l).length) continue; const free = region(foot(l), up);
    if (tipo === 'Plano' || tipo === 'Terraza') { out.push({ l, z, tipo, loops: free.loops(), strips: free.strips(), up }); continue; }
    const kept = [];
    for (const q of free.cover(.6)) {
      let [x0, y0, x1, y1] = q, alongX = x1 - x0 >= y1 - y0; const main = kept.find(k => cross(k.q, q)), cut = [0, 0, 0, 0];
      if (main) { // cuerpo secundario: la cumbrera sale del principal y se recorta en su centro
        const m = main.q; alongX = x0 < m[0] - .01 || x1 > m[2] + .01;
        if (alongX) { const c = (m[0] + m[2]) / 2; if (x1 <= m[2] + .01 && x1 > c) { x1 = c; cut[2] = 1; } else if (x0 >= m[0] - .01 && x0 < c) { x0 = c; cut[0] = 1; } }
        else { const c = (m[1] + m[3]) / 2; if (y1 <= m[3] + .01 && y1 > c) { y1 = c; cut[3] = 1; } else if (y0 >= m[1] - .01 && y0 < c) { y0 = c; cut[1] = 1; } }
      }
      const sides = [[x0 - .1, y0 + .05, x0, y1 - .05], [x0 + .05, y0 - .1, x1 - .05, y0], [x1, y0 + .05, x1 + .1, y1 - .05], [x0 + .05, y1, x1 - .05, y1 + .1]], high = sides.map(s => up.some(u => cross(u, s)));
      if (!main) { const a = high[0] || high[2], b = high[1] || high[3]; if (a !== b) alongX = a; if (R.giro) alongX = !alongX; } // junto a una pared más alta, la cumbrera entra en ella
      high.forEach((h, i) => { if (h && i % 2 === (alongX ? 0 : 1)) cut[i] = 1; });
      const W = alongX ? y1 - y0 : x1 - x0, touch = high.map((h, i) => h || cut[i]);
      let k = Math.tan(R.pitch * Math.PI / 180); if (low) k = Math.min(k, 1.9 / (tipo === 'Un agua' ? W : W / 2)); if (tipo === 'Un agua') k = Math.min(k, .6);
      const a = { l, z, tipo, g: ROOF * (GRUESO[p.aspecto] || 1), q: [x0, y0, x1, y1], alongX, W, k, cut, ov: touch.map(t => t ? 0 : R.alero) }; kept.push({ q }); out.push(a);
    }
  }
  return out;
}
const KNEE = .45, STEEP = 2.6;
/** Altura del tejado en un punto; null si ahí no hay casa. */
export function roofHeight(p, x, y, parts = roofParts(p)) {
  let h = null; const up = v => { if (h === null || v > h) h = v; };
  for (const a of parts) {
    if (a.strips) { if (a.strips.some(s => inside(s, x, y))) up(a.z + .05); continue; }
    const [x0, y0, x1, y1] = a.q; if (!inside([x0 - a.ov[0], y0 - a.ov[1], x1 + a.ov[2], y1 + a.ov[3]], x, y)) continue;
    const u = a.alongX ? y - (y0 + y1) / 2 : x - (x0 + x1) / 2, side = a.W / 2 - Math.abs(u), ends = a.alongX ? [a.cut[0] ? 99 : x - x0, a.cut[2] ? 99 : x1 - x] : [a.cut[1] ? 99 : y - y0, a.cut[3] ? 99 : y1 - y], m = Math.min(side, ...ends);
    up(a.z + a.g + (a.tipo === 'Dos aguas' ? side * a.k : a.tipo === 'Un agua' ? (u + a.W / 2) * a.k : a.tipo === 'Mansarda' ? (m < KNEE ? m * STEEP : KNEE * STEEP + (m - KNEE) * Math.min(a.k, .45)) : m * a.k));
  }
  if (h === null) for (const r of p.rooms) if (inside(grow(rect(r), T / 2 + SKIN), x, y)) up(base(p, r.level) + levelH(p, r.level));
  return h;
}
function roofSolids(a) {
  const ROOF = a.g;
  const [x0, y0, x1, y1] = a.q, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, k = a.k, deg = a.alongX ? 90 : 0, [oa, ob, e0, e1] = a.alongX ? [a.ov[1], a.ov[3], a.ov[2], a.ov[0]] : [a.ov[0], a.ov[2], a.ov[1], a.ov[3]];
  const [c0, c1] = a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]], put = L => placed(L, deg, cx, cy).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] }));
  const ext = P => poly(P, L + e0 + e1, -L / 2 - e0);
  if (a.tipo === 'Dos aguas') return { teja: put([ext([[-H - oa, -oa * k], [0, H * k], [H + ob, -ob * k], [H + ob, -ob * k + ROOF], [0, H * k + ROOF], [-H - oa, -oa * k + ROOF]])]), muro: put([poly([[-H, -.02], [H, -.02], [H, .01], [0, H * k + .01], [-H, .01]], L - .004, -L / 2 + .002)]) };
  if (a.tipo === 'Un agua') return { teja: put([ext([[-H - oa, -oa * k], [H + ob, 2 * H * k + ob * k], [H + ob, 2 * H * k + ob * k + ROOF], [-H - oa, -oa * k + ROOF]])]), muro: put([poly([[-H, -.02], [H, -.02], [H, 2 * H * k + .01], [-H, .01]], L - .004, -L / 2 + .002)]) };
  // faldones a cuatro aguas: anillos desde el alero hasta la cumbrera
  const ring = (m, z) => { const a0 = Math.max(-H - oa, -H + m), a1 = Math.min(H + ob, H - m), b0 = -L / 2 + (c0 ? 0 : m), b1 = L / 2 - (c1 ? 0 : m); return [[Math.min(a0, -.005), Math.min(b0, b1 - .01), z], [Math.max(a1, .005), Math.min(b0, b1 - .01), z], [Math.max(a1, .005), Math.max(b1, b0 + .01), z], [Math.min(a0, -.005), Math.max(b1, b0 + .01), z]]; };
  const eave = z => [[-H - oa, -L / 2 - e0, z], [H + ob, -L / 2 - e0, z], [H + ob, L / 2 + e1, z], [-H - oa, L / 2 + e1, z]], ov = Math.max(oa, ob, e0, e1);
  if (a.tipo === 'Mansarda') { const s = Math.min(k, .45), z1 = KNEE * STEEP, m = Math.min(H, (c0 && c1 ? H : L / (c0 || c1 ? 1 : 2))); return { teja: put([skin([eave(0), eave(ROOF), ring(0, ROOF + .02), ring(KNEE, ROOF + z1), ring(m - .005, ROOF + z1 + (m - KNEE) * s)])]), muro: [] }; }
  const m = Math.min(H, c0 && c1 ? H : c0 || c1 ? L : L / 2), drop = -ov * k; return { teja: put([skin([eave(drop), eave(drop + ROOF), ring(m - .005, m * k + ROOF)])]), muro: [] };
}

// ------------------------------------------------------------ adornos de fachada
/** Adorno de un paño de fachada: u a lo largo, -v hacia fuera, con la cara de la fachada en v = -SKIN. */
function adorn(tipo, L, convex, prev, H, holes, cut) {
  const out = [], u0 = prev ? -SKIN : 0, u1 = L + (convex ? SKIN : -SKIN), t = tipo === 'Marcos y neón' ? .03 : .045, at = (w, h, u, z, d = t) => box(w, d + .02, h, u, -SKIN - d / 2 + .01, z);
  // tramos horizontales libres de huecos entre z0 y z1
  const runs = (z0, z1) => { let a = u0; const R = []; for (const [p, , q] of holes.filter(h => h[1] < z1 && h[3] > z0).sort((a, b) => a[0] - b[0])) { if (p > a) R.push([a, p]); a = Math.max(a, q); } if (u1 > a) R.push([a, u1]); return R.filter(([a, b]) => b - a > .06); };
  const bar = (z0, h) => { for (const [a, b] of runs(z0, z0 + h)) out.push(at(b - a, h, (a + b) / 2, z0)); }, clear = (a, b) => !holes.some(h => h[0] < b + .01 && h[2] > a - .01);
  if (tipo === 'Entramado de madera') {
    const b = .16, p = .15; bar(0, b); if (!cut) bar(H - b, b); const X = [u0 + p / 2, u1 - p / 2];
    for (const h of holes) { X.push(h[0] - p / 2 - .01, h[2] + p / 2 + .01); if (!cut) out.push(at(h[2] - h[0], .12, (h[0] + h[2]) / 2, h[3] + .01)); if (h[1] > .3) out.push(at(h[2] - h[0], .1, (h[0] + h[2]) / 2, h[1] - .14)); }
    let P = X.filter(x => x >= u0 + p / 2 - .001 && x <= u1 - p / 2 + .001 && clear(x - p / 2 + .02, x + p / 2 - .02)).sort((a, b) => a - b).filter((x, i, A) => !i || x - A[i - 1] > p * .8);
    P.slice(1).forEach((x, i) => { const a = P[i], k = Math.round((x - a) / 1.15); if (clear(a, x)) for (let j = 1; j < k; j++) P.push(a + (x - a) * j / k); }); P.sort((a, b) => a - b);
    for (const x of P) out.push(at(p, H - b * (cut ? 1 : 2) + .01, x, b - .005, t * .9));
    if (!cut) P.slice(1).forEach((x, i) => { const a = P[i], w = x - a - p, h = H - 2 * b; if (w < .5 || w > 1.7 || !clear(a, x) || (i % 3 === 1 && P.length > 5)) return; const s = (i % 2 ? 1 : -1), l = Math.hypot(w, h) - .1; out.push({ ...at(.12, l, (a + x) / 2, H / 2 - l / 2, t * .75), rot: [0, s * -Math.atan2(w - .1, h) * 180 / Math.PI, 0] }); });
  } else if (tipo === 'Esquinas de piedra') {
    const k = Math.max(1, Math.round(H / .3)), h = H / k; for (const [on, u, s] of [[prev, u0, 1], [convex, u1, -1]]) if (on) for (let i = 0; i < k; i++) { const w = i % 2 ? .28 : .44; if (clear(Math.min(u, u + s * w), Math.max(u, u + s * w))) out.push(at(w + t, h - .015, u + s * (w - t) / 2, i * h + .007)); }
    for (const g of holes) { const w = g[2] - g[0] + .3, n = Math.max(3, Math.round(w / .24)) | 1; if (!cut) for (let i = 0; i < n; i++) out.push(at(w / n - .012, i === n >> 1 ? .27 : .21, (g[0] + g[2]) / 2 - w / 2 + w * (i + .5) / n, g[3] + .01, i === n >> 1 ? t * 1.4 : t)); }
  } else if (tipo === 'Troncos') {
    const k = Math.max(1, Math.round(H / .24)), h = H / k; for (let i = 0; i < k; i++) for (const [a, b] of runs(i * h + .03, (i + 1) * h - .03)) { const e = .16 * (i % 2 ? 1 : .55), x0 = a === u0 && prev ? a - e : a, x1 = b === u1 && convex ? b + e : b; out.push(rodX(x1 - x0, h * .5, (x0 + x1) / 2, -SKIN + h * .16, (i + .5) * h)); }
  } else if (tipo.startsWith('Molduras')) {
    if (prev) out.push(at(.14, H, u0 + .07, 0)); if (convex) out.push(at(.14 + t, H, u1 - .07 + t / 2, 0));
    for (const g of holes) { const w = g[2] - g[0], z0 = Math.max(0, g[1] - .001); for (const [x, s] of [[g[0], -1], [g[2], 1]]) { const m = x + s * .056; if (m - .05 > u0 + (prev ? .15 : 0) && m + .05 < u1 - (convex ? .15 : 0) && clear(m - .05, m + .05)) out.push(at(.1, Math.min(H, g[3]) - z0, m, z0, t * .8)); } if (g[3] + .13 < H) out.push(at(w + .3, .12, (g[0] + g[2]) / 2, g[3] + .006, t * 1.3)); if (g[1] > .3) out.push(at(w + .3, .08, (g[0] + g[2]) / 2, g[1] - .086, t * 1.5)); }
  } else if (tipo === 'Marcos y neón') {
    if (!cut) bar(H - .16, .05); for (const g of holes) { const w = g[2] - g[0]; if (!cut) out.push(at(w + .16, .035, (g[0] + g[2]) / 2, g[3] + .05)); for (const s of [-1, 1]) { const x = s < 0 ? g[0] - .08 : g[2] + .08, h = Math.min(H, g[3] + .05) - g[1]; if (h > .1 && clear(x - .02, x + .02) && x > u0 && x < u1) out.push(at(.035, h, x, g[1])); } } if (prev) out.push(at(.035, H, u0 + .06, 0));
  }
  return out;
}
/** Vigas vistas en los hastiales de un tejado a dos aguas. */
function gable(a, tipo) {
  const ROOF = a.g;
  if (tipo.startsWith('Molduras')) { // tablas que rematan el alero del hastial, lisas u onduladas
    const [x0, y0, x1, y1] = a.q, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, k = a.k, [oa, ob, e0, e1] = a.alongX ? [a.ov[1], a.ov[3], a.ov[2], a.ov[0]] : [a.ov[0], a.ov[2], a.ov[1], a.ov[3]], cala = tipo === 'Molduras caladas', out = [], n = Math.max(3, Math.round(H * Math.hypot(1, k) / .28));
    (a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]]).forEach((c, i) => {
      if (c) return; const y = i ? L / 2 + e1 - .01 : -L / 2 - e0 + .01 - .05, z = x => (H - Math.abs(x)) * k, up = ROOF + .03, abajo = []; const m = cala ? n * 6 : 1;
      for (const [s, w] of [[1, H + ob], [-1, H + oa]]) { const P = Array.from({ length: m + 1 }, (_, j) => { const x = w * (1 - j / m); return [s * x, z(x) - (cala ? .1 + .11 * Math.abs(Math.sin(j / 6 * Math.PI)) : .13)]; }); abajo.push(s > 0 ? P : P.reverse()); }
      out.push(poly([[-H - oa, z(H + oa) + up], ...abajo[1].reverse(), ...abajo[0].reverse().slice(1), [H + ob, z(H + ob) + up], [0, H * k + up]], .05, y)); if (cala) out.push(box(.07, .07, .75, 0, y + .025, H * k - .1));
    });
    return placed(out, a.alongX ? 90 : 0, (x0 + x1) / 2, (y0 + y1) / 2).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] }));
  }
  const [x0, y0, x1, y1] = a.q, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, out = [], ends = a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]], neon = tipo === 'Marcos y neón', w = neon ? .035 : .14, t = neon ? .03 : .045;
  ends.forEach((c, i) => { if (c) return; const y = (i ? 1 : -1) * (L / 2 + t / 2 - .008), n = neon ? 0 : Math.max(1, Math.round(H / .9)); for (let j = -n; j <= n; j++) { const x = j * H / (n + .6), h = (H - Math.abs(x)) * a.k - .02; if (h > .25) out.push(box(w, t, h, x, y, 0)); } if (!neon) { const z = H * a.k * .45, q = H * .55 * 2 - .1; if (q > .6) out.push(box(q, t + .01, .13, 0, y, z)); } });
  return placed(out, a.alongX ? 90 : 0, (x0 + x1) / 2, (y0 + y1) / 2).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] }));
}

/** Ventana o cristalera en el triángulo de los hastiales: marco, cristal y fondo oscuro. */
function hastial(a, tipo) {
  const [x0, y0, x1, y1] = a.q, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, k = a.k, alto = H * k, marco = [], vidrio = [], fondo = []; if (alto < 1.5) return { marco, vidrio, fondo };
  (a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]]).forEach((c, i) => {
    if (c) return; const s = i ? 1 : -1, y = s * (L / 2), at = d => i ? y + d : y - d - .02, put = (P, g, d) => poly(P, g, i ? y + d - .01 : y - d - g + .01);
    if (tipo === 'Con ventana') { const w = Math.min(1.1, H * .4), h = Math.min(1.25, alto * .42), z = alto * .2, R = [[-w / 2, z], [w / 2, z], [w / 2, z + h], [-w / 2, z + h]]; fondo.push(put(R, .03, 0)); vidrio.push(put(R, .012, .032)); for (const [x, q, b, t] of [[0, z - .07, w + .2, .08], [0, z + h - .01, w + .2, .08], [-w / 2 - .03, z, .08, h], [w / 2 + .03, z, .08, h], [0, z, .05, h]]) marco.push(box(b, .09, t, x, y + s * .035, q)); marco.push(box(w, .085, .045, 0, y + s * .035, z + h * .5)); return; }
    const m = .2, z = .22, b = H - (z + .3) / k - m, R = [[-b, z], [b, z], [0, z + b * k]]; if (b < .5) return; fondo.push(put(R, .03, 0)); vidrio.push(put(R, .012, .032)); marco.push(box(2 * b + .16, .09, .09, 0, y + s * .035, z - .06));
    for (const q of [-1, 1]) marco.push(put(q > 0 ? [[b + .07, z - .02], [b + .07 + .09, z - .02], [.05, z + b * k + .13], [0, z + b * k + .1], [0, z + b * k - .02]] : [[-b - .16, z - .02], [-b - .07, z - .02], [0, z + b * k - .02], [0, z + b * k + .1], [-.05, z + b * k + .13]], .085, 0)); const N = Math.max(1, Math.round(b / .95)); for (let j = -N + 1; j < N; j++) { const x = j * b / N; marco.push(box(.06, .08, (b - Math.abs(x)) * k + .02, x, y + s * .032, z)); } if (b * k > 2.4) marco.push(box(2 * b * .58, .075, .06, 0, y + s * .03, z + b * k * .42));
  });
  const fin = L => placed(L, a.alongX ? 90 : 0, (x0 + x1) / 2, (y0 + y1) / 2).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] })); return { marco: fin(marco), vidrio: fin(vidrio), fondo: fin(fondo) };
}
/** Balcón de madera a lo largo del paño delantero más ancho de la primera planta. */
function balcon(p) {
  const P = region(on(p, 1).map(r => grow(rect(r), T / 2))).loops().flatMap(P => P.map((a, i) => [a, P[(i + 1) % P.length]])).filter(([a, b]) => b[0] > a[0] + .5 && Math.abs(a[1] - b[1]) < .01).sort((a, b) => a[0][1] - b[0][1] || b[1][0] - b[0][0] - a[1][0] + a[0][0])[0]; if (!P) return [];
  const [[x0, y], [x1]] = P, w = x1 - x0 + .2, c = (x0 + x1) / 2, d = 1.15, z = base(p, 1) - .16, f = y - SKIN + .02, out = [box(w, d, .1, c, f - d / 2, z)], h = 1; for (const [u, l, q] of [[c, w, f - d + .05]]) out.push(box(l, .07, .07, u, q, z + h), box(l - .1, .05, .05, u, q, z + .2));
  for (const s of [-1, 1]) { const x = c + s * (w / 2 - .035); out.push(box(.07, d - .04, .07, x, f - d / 2, z + h - .003), box(.05, d - .06, .05, x, f - d / 2, z + .203), box(.09, .09, h + .06, x - s * .012, f - d + .05, z + .05)); for (let i = 1; i < 6; i++) out.push(box(.11, .025, h - .14, x, f - d + .05 + (d - .1) * i / 6, z + .12, 0, [0, 0, 90])); }
  const k = Math.max(4, Math.round(w / .19)); for (let i = 1; i < k; i++) out.push(box(.12, .025, h - .14, x0 - .1 + w * i / k, f - d + .052, z + .12));
  const m = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i <= m; i++) { const x = c - w / 2 + .12 + (w - .24) * i / m; out.push(box(.12, d - .06, .13, x, f - d / 2, z - .125), ...placed([poly([[-d + .3, z - .12], [-d + .16, z - .12], [.0, z - .82], [.0, z - .66]].map(([u, v]) => [u, v]), .1, -.05)], 90, x, f)); }
  return out;
}
/** Qué queda en pie de la casa; null si está entera. */
export function ruina(p) {
  if (!p.house.ruina) return null; const suelo = (r, i) => { const [ex, ey] = halfExtent(i); return [r.x + i.x - ex, r.y + i.y - ey, r.x + i.x + ex, r.y + i.y + ey]; };
  return planRuina(p.house.ruina, Array.from({ length: levels(p) }, (_, l) => ({ R: on(p, l).map(r => grow(rect(r), T / 2)), z: base(p, l), h: levelH(p, l), items: on(p, l).flatMap(r => r.items.map(i => suelo(r, i))) })));
}
const CHIMENEA = /^chimenea/, TELAS = ['#efe9dc', '#e6e0d2', '#dfe3e0', '#ead9c4'];
/** Quita lo que se quedaría en el aire al romper la casa: muebles enterrados o sin suelo y lo del tejado que ya no está. */
export function despeja(p) {
  const P = ruina(p); if (!P) return; const fuera = P.obra ? Infinity : 0;
  for (const r of p.rooms) r.items = r.items.filter(i => DEF[i.type].stair || (P.obra ? r.level < levels(p) - 1 || DEF[i.type].mount === 'suelo' : !P.cae || P.alto(r.x + i.x, r.y + i.y) > base(p, r.level) + (DEF[i.type].mount === 'suelo' ? .9 : 2.6)));
  p.yard = p.yard.filter(i => DEF[i.type].mount !== 'tejado' || !P.obra && (CHIMENEA.test(i.type) ? !P.cae || P.alto(i.x, i.y) > P.fin * .75 : !P.sinTeja(i.x, i.y)));
}

// ------------------------------------------------------------ la casa entera
/** `level`: enseña hasta esa planta, sin tejado y con sus muros cortados a 1,2 m; null, la casa completa. */
export function buildHouse(p, level = null) {
  const out = [], N = levels(p), H = p.house, top = level === null ? N - 1 : Math.min(level, N - 1), wo = wearOut(p), wi = wearIn(p), add = (k, mat, solids, l = 0) => { if (solids.length) out.push({ k, mat: mat.m && wo ? { m: { ...mat.m, w: wo } } : (mat.floor || mat.wall) && wi ? { ...mat, w: wi } : mat, solids, level: l }); };
  const D = H.deco.tipo, deco = [], decoOn = l => D !== 'Ninguno' && (H.deco.zona === ZONES[0] || l > 0 || N === 1);
  const glass = [], frame = [], metal = [], leaves = new Map(), rails = [], Q = ruina(p), clavos = [], vigas = [], cascote = [], tierra = [], hormigon = [], hierro = [], RE = H.remates && !Q?.obra, grueso = GRUESO[p.aspecto] || 1, cumbre = [], tabica = [], canalon = [], recercado = [], piedra = [], alto = [], tela = [], barra = [], farol = [], bombilla = [];
  for (let l = 0; l <= top; l++) {
    const R = on(p, l), z = base(p, l), lh = levelH(p, l), h = lh - SLAB, cut = level !== null && l === top, wallH = cut ? 1.2 : h, apoyo = Q ? R.flatMap(r => r.items.map(i => { const [ex, ey] = halfExtent(i); return [r.x + i.x - ex, r.y + i.y - ey, r.x + i.x + ex, r.y + i.y + ey]; })) : [], V = l ? [...voids(p, l - 1).map(v => v.rect), ...(Q ? Q.hoyosDe(R.map(r => grow(rect(r), T / 2)), z - .3, apoyo, Q.grado > 1 && l === N - 1) : [])] : [], U = R.map(r => grow(rect(r), T / 2)); if (!R.length) continue;
    // suelos: acabado de cada habitación sobre el forjado común
    for (const r of R) add(`suelo_${r.id}`, { floor: r.room }, plates([grow(rect(r), T / 2 - .001)], V, .03, [0, 0, z - .03]), l);
    const thick = l ? SLAB - .03 : PLINTH - .03; add(`forjado_${l}`, { flat: Q ? '#8f8879' : '#f3f1ec', rough: .95 }, plates(U, V, thick - .002, [0, 0, z - .03 - thick]), l);
    if (l) for (const v of voids(p, l - 1)) { const g = voidRails(v); for (const k in g) if (k === 'cristal') glass.push(...alza(g[k], z)); else add(`barandillas_${k}_${l}_${v.it.id}`, { m: v.it.m[k] }, alza(g[k], z), l); }
    if (!cut) { const cover = l + 1 < N ? on(p, l + 1).map(r => grow(rect(r), T / 2)) : []; if (!Q?.obra || l + 1 < N) add(`techo_${l}`, { flat: Q ? '#8f8879' : '#f3f1ec', rough: .95 }, plates(U, [...cover, ...voids(p, l).map(v => v.rect), ...(Q ? Q.hoyosDe(U, z + h, [], l === N - 1) : [])], .1, [0, 0, z + h]), l); }
    // muros: media hoja por habitación, con su pintura
    const all = [];
    for (const r of R) {
      const own = viewRoom(p, r), [x0, y0, x1, y1] = rect(r), W = [];
      for (const [w, ax, ay, len] of [['s', x0, y0, x1 - x0], ['e', x1, y0, y1 - y0], ['n', x1, y1, x1 - x0], ['o', x0, y1, y1 - y0]]) {
        const s = w === 's' || w === 'e' ? 1 : -1, holes = own.openings.filter(o => o.wall === w).map(o => { const [a, b] = openingZ(o, r.room), u = len / 2 + s * o.pos; return [u - o.w / 2, a, u + o.w / 2, b]; });
        if (Q) { const c = Math.round(Math.cos(DEG[w] * Math.PI / 180)), q = Math.round(Math.sin(DEG[w] * Math.PI / 180)); holes.push(...Q.faltan(ax, ay, c, q, 0, len + T / 2, z, wallH)); }
        W.push(...plates([[0, 0, len + T / 2, wallH]], holes, T / 2 - .001, [ax, ay, z], [90, 0, DEG[w]]));
      }
      add(`muro_${r.id}`, { wall: r.room }, W, l);
      for (const o of vistos(r.room.openings, r.room)) all.push({ r, o, at: openingAt(r, o) });
    }
    // fachada: sigue el contorno exterior de la planta
    const F = [], Z = [];
    for (const P of region(U).loops()) P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], c = P[(i + 2) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, convex = dx * (c[1] - b[1]) - dy * (c[0] - b[0]) > 0, o = P[(i + P.length - 1) % P.length], prev = (a[0] - o[0]) * dy - (a[1] - o[1]) * dx > 0, end = L + (convex ? SKIN : -SKIN), deg = Math.round(Math.atan2(dy, dx) * 180 / Math.PI), holes = [];
      for (const q of all) { const [ox, oy] = [q.at[0] - a[0], q.at[1] - a[1]], u = ox * dx + oy * dy, off = ox * -dy + oy * dx; if (Math.abs(off - T / 2) < .01 && u > 0 && u < L && Math.round((DEG[q.o.wall] - deg) / 90) % 4 === 0) { const [za, zb] = openingZ(q.o, q.r.room); holes.push([u - q.o.w / 2, za, u + q.o.w / 2, zb, /arco|Redonda/.test(q.o.style) ? 'arco' : '']); q.out = true; } }
      const roto = Q ? Q.faltan(a[0], a[1], dx, dy, 0, end, z, cut ? wallH : lh) : [], limpio = holes.filter(q => !roto.some(f => f[0] < q[2] && f[2] > q[0] && f[1] < q[3]));
      F.push(...plates([[0, 0, end, cut ? wallH : lh]], [...holes, ...roto], SKIN, [a[0], a[1], z], [90, 0, deg]));
      if (RE) { const s = rematesFachada({ L, convex, prev, H: cut ? wallH : lh, holes: limpio, cut, planta: l, ultima: l === N - 1, adorno: decoOn(l) ? D : 'Ninguno', mat: (!l && H.m.bajo || H.m.fachada).id, piel: SKIN, F: grueso }); for (const [k, out] of [['piedra', piedra], ['moldura', recercado], ['base', alto]]) out.push(...placed(podar(s[k], roto), deg, a[0], a[1]).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + z] }))); }
      if (decoOn(l)) deco.push(...placed(D === 'Troncos' ? adorn(D, L, convex, prev, cut ? wallH : lh, [...holes, ...roto], cut) : podar(adorn(D, L, convex, prev, cut ? wallH : lh, limpio, cut), roto), deg, a[0], a[1]).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + z] })));
      if (!l) Z.push(...plates([[0, 0, end + (convex ? .03 : -.03), PLINTH - .005]], [], SKIN + .03, [a[0], a[1], 0], [90, 0, deg]));
    });
    add(`fachada_${l}`, { m: !l && H.m.bajo || H.m.fachada }, F, l); add('zocalo', { m: H.m.zocalo }, Z, 0);
    for (const { r, o, at, out: ext } of all) {
      if (cut && openingZ(o, r.room)[0] > wallH - .1) continue; const D = ext ? T / 2 + SKIN : T, S = openingSolids(o, r.room, D, ext), clip = L => cut ? L.flatMap(s => { if (s.t === 'poly') { const P = corta(s.pts, wallH - s.at[2]); return P.length > 2 ? [{ ...s, pts: P }] : []; } if (!s.s) return []; const a = s.at[2] - s.s[2] / 2, b = Math.min(wallH, s.at[2] + s.s[2] / 2); return b - a < .015 ? [] : [{ ...s, s: [s.s[0], s.s[1], b - a], at: [s.at[0], s.at[1], (a + b) / 2] }]; }) : L, g = L => alza(placed(clip(L), DEG[o.wall], at[0], at[1]), z);
      const [za, zb] = openingZ(o, r.room), e = Q ? Q.hueco(o, at[0], at[1], z + zb, ext) : 'entero'; if (e === 'nada') continue;
      if (e !== 'entero') { if (e === 'marco' || o.kind !== 'puerta') { S.leaf.length = 0; S.metal.length = 0; } S.glass.length = 0; if (e === 'tapiado' && !cut) clavos.push(...g(tablas(o.w, za, zb, ext ? D : D / 2, Q.azar(Math.round(at[0] * 9), Math.round(at[1] * 9))))); else if (e === 'roto') S.glass.push(...cascos(o.w, za, zb, D)); }
      if (o.postigos && ext && decoOn(l) && H.deco.tipo === 'Troncos') S.leaf = mueve(S.leaf, 0, -.13, 0);
      if (grueso > 1) S.frame = S.frame.map(s => { if (s.t !== 'box' || s.s[0] > .2 && s.s[2] > .2) return s; const q = [...s.s], j = q[0] < q[2] ? 0 : 2; q[j] *= 1 + (grueso - 1) * .6; q[1] += .03 * (grueso - 1); return { ...s, s: q }; });
      if (RE && !cut && ext && e === 'entero') {
        if (!Q && o.kind === 'ventana' && za > .25 && o.w > .6 && /Sal|Dorm|Coc|Com|Dist|Taller|Estan/.test(r.name) && !r.items.some(i => i.type === 'cortina')) { const c = cortinas(o.w, za, zb); tela.push(...g(c.tela)); barra.push(...g(c.barra)); }
        if (o.kind === 'puerta' && !l && !Q) { const x = o.w / 2 + .3, libre = !r.room.openings.some(q => q !== o && q.wall === o.wall && Math.abs(q.pos - o.pos - (o.wall === 's' || o.wall === 'e' ? x : -x)) < q.w / 2 + .15), len = (o.wall === 's' || o.wall === 'n' ? r.room.w : r.room.d) / 2; if (libre && Math.abs(o.pos) + x < len - .05) { const s = aplique(x, 1.75, D + (decoOn(l) && H.deco.tipo === 'Troncos' ? .12 : 0)); farol.push(...g(s.cuerpo)); bombilla.push(...g(s.luz.map(q => ({ ...q, lz: { t: 'lampara', p: [q.at[0], q.at[1], q.at[2] + .1], on: H.farol !== false, c: '#ffd6a0', f: .7, a: 5 } })))); } }
      }
      frame.push(...g(S.frame)); glass.push(...g(S.glass)); metal.push(...g(S.metal)); for (const P of S.fill) { add(`muro_arco_${r.id}`, { wall: r.room }, g([poly(P, ext ? T / 2 - .001 : T, ext ? -T / 2 + .001 : -T)]), l); if (ext) add(`fachada_arco_${l}`, { m: !l && H.m.bajo || H.m.fachada }, g([poly(P, SKIN, -T / 2 - SKIN)]), l); } if (S.leaf.length) leaves.set(o.color, [...(leaves.get(o.color) || []), ...g(S.leaf)]);
    }
  }
  add('carpinteria', { m: H.m.marcos }, frame); add('herrajes', { m: M('acero') }, metal); add('barandillas', { m: M('negro') }, rails);
  [...leaves].forEach(([c, L], i) => add(`hojas_${i}`, { m: M('laca', c) }, L)); add('vidrios', { glass: true }, glass);
  const teja = [], muro = [], flat = [], deck = [], guard = [], oscuro = [];
  const cuerpos = roofParts(p), usados = [], apoyo = (l, z) => (x, y, usar) => { if (usar) return usados.push([x, y, l]); if (usados.some(u => u[2] === l && Math.hypot(u[0] - x, u[1] - y) < 2.2)) return null; if (on(p, l).some(r => inside(grow(rect(r), T / 2 + SKIN - .02), x, y))) return null; let h = 0; for (const b of cuerpos) if (b.l < l) { const v = roofHeight({ ...p, rooms: [] }, x, y, [b]); if (v !== null) h = Math.max(h, v); } return h; };
  for (const a of cuerpos) {
    if (level !== null && a.l >= top) continue;
    if (Q?.obra && Q.grado > 1 && a.strips) continue;
    if (Q && !a.strips) { const s = tejadoRoto(Q, a, a.g); teja.push(...s.teja); vigas.push(...s.vigas); muro.push(...s.muro); if (!Q.cae && !Q.obra && a.tipo === 'Dos aguas' && D.startsWith('Molduras')) deco.push(...gable(a, D)); continue; }
    if (H.deco.hastial && a.tipo === 'Dos aguas') { const s = hastial(a, H.deco.hastial); frame.push(...s.marco); glass.push(...s.vidrio); oscuro.push(...s.fondo); }
    if (RE && !Q) { const s = rematesTejado(a, cuerpos.filter(b => b !== a && b.l === a.l), apoyo(a.l, a.z), { g: a.g, tejado: H.m.tejado.id, canalones: H.canalones, saliente: D === 'Troncos' ? .13 : D === 'Ninguno' ? .035 : .06 }); cumbre.push(...s.cumbrera); tabica.push(...s.tabica); canalon.push(...s.canalon); }
    if (!a.strips) { const s = roofSolids(a); if (a.tipo === 'Dos aguas' && D !== 'Ninguno' && D !== 'Esquinas de piedra' && D !== 'Troncos') deco.push(...gable(a, D)); teja.push(...s.teja); muro.push(...s.muro); continue; }
    const terr = a.tipo === 'Terraza'; (terr ? deck : flat).push(...(Q ? region(a.strips, Q.hoyosDe(a.strips, a.z, [], true)).strips() : a.strips).map(([x0, y0, x1, y1]) => box(x1 - x0 + .002, y1 - y0 + .002, .05, (x0 + x1) / 2, (y0 + y1) / 2, a.z)));
    for (const P of a.loops) P.forEach((q, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - q[0], b[1] - q[1]), dx = (b[0] - q[0]) / L, dy = (b[1] - q[1]) / L, mx = (q[0] + b[0]) / 2, my = (q[1] + b[1]) / 2; if (a.up.some(u => inside(u, mx + dy * .05, my - dx * .05)) || Q?.cae && [q, [mx, my], b].some(([u, v]) => Q.lejos(u, v) < 1)) return;
      const deg = Math.atan2(dy, dx) * 180 / Math.PI, x = mx - dy * .09, y = my + dx * .09;
      if (terr) guard.push(...placed(railing(L - .02), deg, x, y).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z + .05] }))); else { // en cada esquina, un solo peto: el anterior llega hasta el borde y este empieza donde acaba
        const o = P[(i + P.length - 1) % P.length], l = Math.hypot(q[0] - o[0], q[1] - o[1]), ox = (q[0] - o[0]) / l, oy = (q[1] - o[1]) / l, up = a.up.some(u => inside(u, (o[0] + q[0]) / 2 + oy * .05, (o[1] + q[1]) / 2 - ox * .05)), t = up ? 0 : ox * dy - oy * dx > 0 ? .18 : -.18;
        muro.push(...placed([box(L - t, .18, .4, t / 2, 0, a.z)], deg, x, y));
      }
    });
  }
  if (H.deco.balcon && N > 1 && top > 0 && !Q?.obra && !Q?.cae) deco.push(...balcon(p));
  if (Q) {
    const huella = on(p, 0).map(r => grow(rect(r), T / 2 + SKIN)), G = p.house.relief ? ground(p) : null, puesto = [...on(p, 0).flatMap(r => r.items.map(i => [r.x + i.x, r.y + i.y, halfExtent(i)])), ...p.yard.filter(i => DEF[i.type].mount !== 'tejado').map(i => [i.x, i.y, halfExtent(i)])];
    if (Q.cae) { const s = escombros(Q, (x, y) => huella.some(r => inside(r, x, y)), (x, y, r) => Math.abs(x) < H.plot.w / 2 - r && Math.abs(y) < H.plot.d / 2 - r && !huella.some(q => inside(grow(q, r), x, y) && !inside(grow(q, -r), x, y)) && !puesto.some(([a, b, [ex, ey]]) => Math.abs(x - a) < ex + r && Math.abs(y - b) < ey + r), (x, y) => G ? G.at(x, y) : 0, PLINTH); cascote.push(...s.cascote); vigas.push(...s.vigas); tierra.push(...s.tierra); }
    if (Q.obra && level === null) { const s = pilares(on(p, N - 1).map(r => grow(rect(r), T / 2)), base(p, N - 1) - .01, levelH(p, N - 1) - SLAB); hormigon.push(...s.hormigon); hierro.push(...s.hierro); }
    if (Q.cae) for (const i of p.yard) if (CHIMENEA.test(i.type)) { const [w, d] = itemSize(i); cascote.push(...placed([box(w - .02, d - .02, i.z + .3 - PLINTH, 0, 0, PLINTH)], i.rot, i.x, i.y)); }
  }
  add('tablas', { m: M('pino', '#8d7b64') }, clavos, 0); add('vigas', { m: M(Q?.obra ? 'pino' : 'nogal', Q?.obra ? '#c9a26a' : '#5a4636') }, vigas, N); add('escombros', { m: H.m.bajo || H.m.fachada }, cascote, 0); add('monticulos', { m: M('hormigon', '#8a7d6c') }, tierra, 0); add('pilares', { m: M('hormigon', '#b5b0a6') }, hormigon, N); add('hierros', { m: M('cobre', '#7a4a33') }, hierro, N); add('fondo', { m: M('negro', '#262d32') }, oscuro, N);
  add('recercados', { m: H.m.marcos }, [...recercado, ...tabica], 0); add('dinteles', { m: M('hormigon', '#cbc4b4') }, piedra, 0); add('zocaloalto', { m: H.m.zocalo }, alto, 0); add('cumbrera', { m: H.m.tejado }, cumbre, N); add('canalones', { m: H.m.canalon }, canalon, N); add('cortinas', { m: M('lino', TELAS[p.rooms.length % TELAS.length]) }, tela, 0); add('barras', { m: M('negro') }, [...barra, ...farol], 0); add('bombillas', { m: M('luz') }, bombilla, 0);
  add('adorno', { m: H.m.adorno }, deco, 0); add('tejado', { m: H.m.tejado }, teja, N); add('hastiales', { m: H.m.fachada }, muro, N); add('cubierta', { m: M('hormigon', '#b9b4aa') }, flat, N); add('terraza', { m: M('ladrillo', '#c98f6f') }, deck, N); add('petos', { m: M('negro') }, guard, N);
  return out;
}
/** Desgaste de lo que está fuera o dentro; null si está nuevo. */
const wear = (e, m) => e || m ? { e, m } : null;
export const wearOut = p => wear(p.house.wear.edad, p.house.wear.musgo), wearIn = p => p.house.wear.dentro ? wear(p.house.wear.edad, 0) : null;
/** El de un objeto: el suyo si lo tiene, o el de la casa. */
export function itemWear(p, it) { if (it.castle || p.castle.items.includes(it)) return it.w === undefined ? wear(p.castle.wear.edad, p.castle.wear.musgo) : wear(it.w, it.w ? p.castle.wear.musgo : 0);
  const mod = !!DEF[it.type].modulo || it.kit, out = mod || p.yard.includes(it), h = mod ? wear(p.kit.wear.edad, p.kit.wear.musgo) : out ? wearOut(p) : wearIn(p); return it.w === undefined ? h : wear(it.w, out && it.w ? h?.m || 0 : 0); }

/** Terreno y cercado. En `walls` deja, si se pide, una caja por tramo de cerca para las colisiones. */
/** El terreno, con los agujeros de piscinas y estanques. bob los corta de una pieza; la vista rehace a mano la parte agujereada. */
export function terreno(p, G = ground(p)) {
  const { w, d } = p.house.plot, base = G ? terrainSolid(p.house.plot, G) : box(w, d, .1, 0, 0, -.1), L = hoyos(p, DEF); if (!L.length) return [base]; const low = G ? Math.min(...G.H) - 1 : -1, top = G ? Math.max(...G.H) + 1 : 1, bob = { base, quita: L.map(q => prism(q.P, top - low, [0, 0, low])) }, V = G ? parches(p.house.plot, G, L) : [{ ...prism([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], .1, [0, 0, -.1]), holes: L.map(q => q.P) }];
  return V.map((s, i) => ({ ...s, bob: i ? false : bob }));
}
/** Lo que sale al exportar: la cerca, a su altura, sin el suelo. En el juego ya hay un terreno. */
export const buildFence = (p, walls) => buildPlot(p, walls).filter(q => q.k !== 'terreno');
export function buildPlot(p, walls = null) {
  const H = p.house, { w, d } = H.plot, G = ground(p), out = [{ k: 'terreno', level: 0, mat: { m: H.m.terreno }, solids: terreno(p, G) }], body = [], post = [], f = H.fence;
  if (f.tipo !== 'Ninguna') for (const [s, L, cx, cy, deg] of [['s', w, 0, -d / 2 + .12, 0], ['e', d, w / 2 - .12, 0, 90], ['n', w, 0, d / 2 - .12, 180], ['o', d, -w / 2 + .12, 0, 270]]) {
    const sg = s === 's' || s === 'e' ? 1 : -1, c = Math.cos(deg * Math.PI / 180), q = Math.sin(deg * Math.PI / 180), up = alza, put = (g, u, z = 0) => { body.push(...up(placed(g.cuerpo, deg, cx + u * c, cy + u * q), z)); post.push(...up(placed(g.postes, deg, cx + u * c, cy + u * q), z)); };
    /** Lo más bajo y lo más alto del suelo bajo un tramo. */
    const under = (len, u) => { if (!G) return [0, 0]; const Z = [-.5, -.25, 0, .25, .5].map(k => G.at(cx + (u + len * k) * c, cy + (u + len * k) * q)); return [Math.min(...Z), Math.max(...Z)]; };
    const wall = (len, u) => { const k = G ? Math.max(1, Math.ceil(len / 1.8)) : 1, l = len / k; for (let i = 0; i < k; i++) { const v = u - len / 2 + l * (i + .5), [a, b] = under(l, v), h = f.h + b - a; put(fence(f.tipo, l, h), v, a); walls?.push(...up(placed([box(l, f.tipo === 'Seto' ? .42 : .16, h, v, 0, 0)], deg, cx, cy), a)); } };
    let u = -L / 2 + (s === 's' || s === 'n' ? .04 : .16); const end = -u;
    for (const g of f.gates.filter(g => g.side === s).map(g => ({ ...g, c: g.pos * sg })).sort((a, b) => a.c - b.c)) { const a = g.c - g.w / 2, b = g.c + g.w / 2; if (a < u) continue; if (a - u > .1) wall(a - u, (a + u) / 2); put(gate(g.tipo, g.w, f.tipo === 'Seto' || f.h > 1.6 ? Math.min(f.h, 1.8) : f.h), g.c, under(g.w, g.c)[1]); u = b; }
    if (end - u > .1) wall(end - u, (end + u) / 2);
  }
  if (body.length) out.push({ k: 'valla', level: 0, mat: { m: H.m.valla }, solids: body }); if (post.length) out.push({ k: 'postes', level: 0, mat: { m: H.m.postes }, solids: post });
  const worn = wearOut(p); if (worn) for (const q of out) q.mat = { m: { ...q.mat.m, w: worn } };
  return out;
}

// ------------------------------------------------------------ exterior
const LADERA = /^(valla|puertavalla|porton|rocas|farola|buzonpie)$/;
/** Terreno con relieve ya allanado bajo la casa y bajo lo que se apoya en plano; null si es llano. */
export function ground(p) {
  if (!p.house.relief) return null; const G = terrain(p.house.plot, p.house.relief), H = on(p, 0).map(r => grow(rect(r), .45)); for (const r of H) G.flat(r, 0, 2.2);
  for (const it of [...p.yard].sort((a, b) => !!DEF[a.type].hundido - !!DEF[b.type].hundido)) { const d = DEF[it.type]; if (d.mount !== 'suelo' && !d.flat || LADERA.test(it.type)) continue; const [ex, ey] = halfExtent(it); if (d.flat || d.host || ex * ey > .2) G.flat([it.x - ex, it.y - ey, it.x + ex, it.y + ey], G.at(it.x, it.y)); }
  for (const r of H) G.flat(r, 0, .4); return G;
}
/** Coloca lo de fuera: en el suelo, encima de otra cosa o en el tejado. */
export function settleYard(p) {
  const { w, d } = p.house.plot; let parts; const low = new Map(); for (const it of p.yard) { const [ex, ey] = halfExtent(it); for (const [k, e, S] of [['x', ex, w], ['y', ey, d]]) { const lim = Math.max(0, S / 2 - e); it[k] = clamp(it[k], -lim, lim); } } const G = ground(p);
  for (const it of p.yard) {
    const [ex, ey] = halfExtent(it), def = DEF[it.type]; for (const [k, e, S] of [['x', ex, w], ['y', ey, d]]) { const lim = Math.max(0, S / 2 - e); it[k] = clamp(it[k], -lim, lim); }
    it.z = 0; if (def.mount !== 'tejado') low.set(it, G ? Math.min(...[[it.x, it.y], ...corners(it)].map(([x, y]) => G.at(x, y))) : 0);
    if (def.mount === 'tejado') { parts ||= roofParts(p); const c = [[it.x, it.y], ...corners(it)].map(([x, y]) => roofHeight(p, x, y, parts)), here = c[0]; it.z = here === null ? 0 : def.base0 || it.type === 'antena' ? here - .06 : Math.min(...c.map(v => v ?? here)) - .12; }
    else for (const h of p.yard) if (h !== it && DEF[h.type].host && !DEF[it.type].host && it.type !== 'camino') { const a = -h.rot * Math.PI / 180, x = (it.x - h.x) * Math.cos(a) - (it.y - h.y) * Math.sin(a), y = (it.x - h.x) * Math.sin(a) + (it.y - h.y) * Math.cos(a), [W, D] = itemSize(h); if (Math.abs(x) <= W / 2 && Math.abs(y) <= D / 2) it.z = Math.max(it.z, h.p.h); }
    else if (h !== it && def.mount === 'encima' && DEF[h.type].top && inside([h.x - halfExtent(h)[0], h.y - halfExtent(h)[1], h.x + halfExtent(h)[0], h.y + halfExtent(h)[1]], it.x, it.y)) it.z = Math.max(it.z, DEF[h.type].top(h.p));
  }
  for (const [it, z] of low) { const inn = it.type !== 'trazo' && p.yard.find(t => t.type === 'trazo' && t.p.suelo && within(t, it.x, it.y)); it.z = Math.round((it.z + z + (inn && !it.z ? .1 : 0) - (DEF[it.type].hundido?.(it.p) || 0)) * 1e4) / 1e4; } // dentro de un muro cerrado se apoya en su suelo
}
/** ¿Está un objeto de fuera metido en la casa? */
export const hitsHouse = (p, it) => DEF[it.type].mount !== 'tejado' && !DEF[it.type].soft && !DEF[it.type].flat && (() => { const C = corners(it).concat([[it.x, it.y]]); return on(p, 0).some(r => { const q = grow(rect(r), T / 2 + SKIN - .03); return C.some(([x, y]) => inside(q, x, y)); }); })();

// ------------------------------------------------------------ edición de la planta
/** Pega una habitación a sus vecinas si queda cerca. */
export function snapRoom(p, r, tol = .35) {
  const A = rect(r), best = { x: [tol, 0], y: [tol, 0] }, tryIt = (k, d) => { if (Math.abs(d) < best[k][0] - 1e-6) best[k] = [Math.abs(d), d]; };
  for (const q of p.rooms) if (q !== r) {
    const B = rect(q), same = q.level === r.level, nearY = A[1] < B[3] + tol && B[1] < A[3] + tol, nearX = A[0] < B[2] + tol && B[0] < A[2] + tol;
    if (same && nearY) { tryIt('x', B[2] + T - A[0]); tryIt('x', B[0] - T - A[2]); } if (same && nearX) { tryIt('y', B[3] + T - A[1]); tryIt('y', B[1] - T - A[3]); }
    if (!same || nearX || nearY) { tryIt('x', B[0] - A[0]); tryIt('x', B[2] - A[2]); tryIt('y', B[1] - A[1]); tryIt('y', B[3] - A[3]); }
  }
  r.x += best.x[1]; r.y += best.y[1];
}
/** Mueve un lado de la habitación; lo de dentro no cambia de sitio. */
export function resizeRoom(r, side, delta) {
  const [x, y] = WALL[side], k = x ? 'w' : 'd', c = x ? 'x' : 'y', old = r.room[k], now = clamp(old + delta, 1, 14), dc = (now - old) / 2 * (x || y); r.room[k] = now; r[c] += dc;
  for (const i of r.items) i[c] -= dc; for (const o of r.room.openings) if ((o.wall === 'n' || o.wall === 's') === !!x) o.pos -= dc;
}
/** Sitio libre junto a la casa para una habitación nueva. */
export function placeRoom(p, r) {
  const same = p.rooms.filter(q => q !== r && q.level === r.level), below = p.rooms.filter(q => q.level === r.level - 1), W = r.room.w, D = r.room.d, C = [], free = () => !same.some(q => cross(grow(rect(r), T / 2 - .01), grow(rect(q), T / 2 - .01)));
  if (!same.length) { const q = below.sort((a, b) => b.room.w * b.room.d - a.room.w * a.room.d)[0]; if (q) { const B = rect(q); r.x = B[0] + W / 2; r.y = B[3] - D / 2; } return; }
  for (const q of same) { const [a, b, c, d] = rect(q); for (const y of [d - D / 2, b + D / 2]) C.push([c + T + W / 2, y], [a - T - W / 2, y]); for (const x of [a + W / 2, c - W / 2]) C.push([x, b - T - D / 2], [x, d + T + D / 2]); }
  const all = [...same, ...below], cx = all.reduce((s, q) => s + q.x, 0) / all.length, cy = all.reduce((s, q) => s + q.y, 0) / all.length;
  const cover = ([x, y]) => { if (!below.length) return 0; const A = [x - W / 2, y - D / 2, x + W / 2, y + D / 2]; return below.reduce((s, q) => { const B = rect(q); return s + Math.max(0, Math.min(A[2], B[2]) - Math.max(A[0], B[0])) * Math.max(0, Math.min(A[3], B[3]) - Math.max(A[1], B[1])); }, 0) / (W * D); };
  for (const q of C.sort((a, b) => cover(b) - cover(a) > .05 ? 1 : cover(a) - cover(b) > .05 ? -1 : Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))) { [r.x, r.y] = q; if (free()) return; }
}
/** Quita las ventanas que darían a otra habitación y abre una puerta si no hay paso. */
export function connect(p, r) {
  for (const w of ['n', 's', 'o', 'e']) for (const { r: q, a, b } of neighbours(p, r, w)) {
    const hits = (o, a, b) => o.pos + o.w / 2 > a - .05 && o.pos - o.w / 2 < b + .05, off = w === 'n' || w === 's' ? r.x - q.x : r.y - q.y;
    r.room.openings = r.room.openings.filter(o => !(o.wall === w && o.kind === 'ventana' && hits(o, a, b))); q.room.openings = q.room.openings.filter(o => !(o.wall === OPP[w] && o.kind === 'ventana' && hits(o, a + off, b + off)));
    const has = r.room.openings.some(o => o.wall === w && hits(o, a, b)) || q.room.openings.some(o => o.wall === OPP[w] && hits(o, a + off, b + off));
    if (!has && b - a > 1.05) r.room.openings.push({ id: r.room.openings.length + 1, wall: w, kind: 'puerta', style: 'Interior', w: .85, pos: (a + b) / 2, color: '#f4f3ef' });
  }
}
/** El terreno crece si la casa no cabe. */
export function fitPlot(p) { const X = p.rooms.map(rect), m = 1.6; p.house.plot.w = Math.min(60, Math.max(p.house.plot.w, ...X.map(r => 2 * (Math.max(-r[0], r[2]) + m)))); p.house.plot.d = Math.min(60, Math.max(p.house.plot.d, ...X.map(r => 2 * (Math.max(-r[1], r[3]) + m)))); }
/** Busca sitio fuera para un objeto nuevo: delante de la casa y cada vez más lejos, o en el tejado. */
export function yardSpot(p, it, busy) {
  const { w, d } = p.house.plot, X = on(p, 0).map(rect), roof = DEF[it.type].mount === 'tejado', C = [], front = Math.min(...X.map(r => r[1])), cx = (Math.min(...X.map(r => r[0])) + Math.max(...X.map(r => r[2]))) / 2, [ex, ey] = halfExtent(it);
  if (roof) { const q = on(p, levels(p) - 1).sort((a, b) => b.room.w * b.room.d - a.room.w * a.room.d)[0], parts = roofParts(p); for (const dx of [.25, -.25, 0, .4, -.4]) for (const dy of [-.18, .18, -.32, .32]) { const x = q.x + q.room.w * dx, y = q.y + q.room.d * dy; if (roofHeight(p, x, y, parts) !== null) C.push([x, y]); } }
  else for (let x = -w / 2 + ex + .3; x <= w / 2 - ex - .3; x += .4) for (let y = -d / 2 + ey + .3; y <= d / 2 - ey - .3; y += .4) C.push([x, y]);
  const far = ([x, y]) => Math.hypot(x - cx - 1.5, y - front + 1.2 + ey); if (!roof) C.sort((a, b) => far(a) - far(b));
  for (const [x, y] of C) { it.x = x; it.y = y; if (!roof && X.some(r => cross(grow(r, T / 2 + SKIN + .05), [x - ex, y - ey, x + ex, y + ey]))) continue; if (!busy(it)) return true; }
  it.x = roof && C[0] ? C[0][0] : 0; it.y = roof && C[0] ? C[0][1] : -d / 2 + ey + .3; return false;
}
