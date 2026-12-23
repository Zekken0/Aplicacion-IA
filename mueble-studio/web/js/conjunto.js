// Un conjunto: varios objetos guardados como uno solo, para reutilizarlos y exportarlos juntos.
//   { type: 'conjunto', name, parts: [objetos con x, y, z, rot], x, y, z, rot }
// `m` y `box` se calculan a partir de las partes y no se guardan.
import { DEF, normalizeItem, buildItem, itemSize } from './catalog.js';
import { placed } from './solids.js';

export const CONJUNTO = { id: 'conjunto', name: 'Conjunto', cat: 'Modular', mount: 'suelo', hidden: true, params: [], slots: [], build: () => ({}), size: () => [.1, .1, .1] };
const n = (v, d) => Number.isFinite(v) ? v : d, RAD = Math.PI / 180, built = new WeakMap();
const subir = (L, z) => z ? L.map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + z] })) : L;

/** Lo que ocupa una lista de objetos: [x0, y0, x1, y1, alto]. */
export function caja(items) {
  const B = [Infinity, Infinity, -Infinity, -Infinity, 0];
  for (const it of items) { const [w, d, h] = itemSize(it), c = Math.abs(Math.cos(it.rot * RAD)), s = Math.abs(Math.sin(it.rot * RAD)), ex = (w * c + d * s) / 2, ey = (w * s + d * c) / 2; B[0] = Math.min(B[0], it.x - ex); B[1] = Math.min(B[1], it.y - ey); B[2] = Math.max(B[2], it.x + ex); B[3] = Math.max(B[3], it.y + ey); B[4] = Math.max(B[4], it.z + h); }
  return B;
}
export function normalizeSet(raw, id, ids) {
  const parts = (Array.isArray(raw.parts) ? raw.parts : []).slice(0, 600).filter(q => q?.type !== 'conjunto').map((q, i) => { const it = normalizeItem(q, i + 1, ids); if (it) { it.x = Math.min(80, Math.max(-80, it.x)); it.y = Math.min(80, Math.max(-80, it.y)); it.z = Math.min(40, Math.max(0, it.z)); } return it; }).filter(Boolean);
  if (!parts.length) return null;
  const out = { id, type: 'conjunto', name: String(raw.name ?? 'Conjunto').slice(0, 40) || 'Conjunto', x: n(raw.x, 0), y: n(raw.y, 0), rot: ((Math.round(n(raw.rot, 0)) % 360) + 360) % 360, z: n(raw.z, 0), p: {}, parts };
  if (Number.isInteger(raw.w) && raw.w >= 0 && raw.w <= 3) out.w = raw.w;
  return derive(out);
}
function derive(it) {
  const m = {}, key = new Map(), [x0, y0, x1, y1, h] = caja(it.parts);
  for (const q of it.parts) for (const k in q.m) { const s = JSON.stringify(q.m[k]); if (!key.has(s)) { key.set(s, `parte${key.size}`); m[key.get(s)] = q.m[k]; } }
  const u = it.parts.find(q => DEF[q.type].fitTile), hide = (k, value) => Object.defineProperty(it, k, { value, configurable: true, writable: true });
  hide('m', m); hide('key', key); hide('box', [2 * Math.max(-x0, x1), 2 * Math.max(-y0, y1), h].map(v => Math.max(.02, v))); hide('tile', u ? DEF[u.type].fitTile(u.p) : null); return it;
}
/** Sólidos de todas las partes, juntos por material. Las fotos van aparte, una por imagen. */
export function buildSet(it) {
  if (built.has(it.parts)) return built.get(it.parts);
  const out = {}; if (!it.key) derive(it);
  for (const q of it.parts) { const g = buildItem(q); for (const k in g) { const to = k === 'imagen' ? `imagen:${q.img}` : it.key.get(JSON.stringify(q.m[k])); (out[to] ||= []).push(...subir(placed(g[k], q.rot, q.x, q.y), q.z)); } }
  built.set(it.parts, out); return out;
}
/** Volúmenes de choque de las partes, ya colocados. */
export const setColliders = (it, one) => it.parts.flatMap(q => one(q).map(({ s }) => ({ s: subir(placed([s], q.rot, q.x, q.y), q.z)[0] })));
/** Junta objetos en un conjunto centrado en el origen. */
export function juntar(items, name) {
  const [x0, y0, x1, y1] = caja(items), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const it = normalizeSet({ name, parts: items.flatMap(q => q.parts ? separar(q) : [q]).map(q => ({ ...q, x: q.x - cx, y: q.y - cy })) }, 0); Object.defineProperty(it, 'centro', { value: [cx, cy] }); return it;
}
/** Las partes de un conjunto, con su posición fuera de él. */
export function separar(it) { const c = Math.cos(it.rot * RAD), s = Math.sin(it.rot * RAD); return it.parts.map(q => ({ ...q, x: it.x + q.x * c - q.y * s, y: it.y + q.x * s + q.y * c, z: it.z + q.z, rot: (q.rot + it.rot) % 360 })); }
