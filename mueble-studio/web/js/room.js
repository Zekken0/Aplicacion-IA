import { box, poly, placed } from './solids.js';
import { clamp, itemSize, DEF, normalizeItem } from './catalog.js';
import { normalizeTex } from './textures.js';
import { FLOOR } from './materials.js';
import { STYLES, carpinteria } from './huecos.js';
import { region } from './rects.js';
export { STYLES };

export const WALLS = { n: 'Fondo', s: 'Frente', o: 'Izquierda', e: 'Derecha' };
export const THICK = .12, MAX_HUECOS = 40;
/** Grosor del forjado entre plantas. */
export const SLAB = .25;
const HEX = /^#[0-9a-f]{6}$/i;
const n = (v, d) => Number.isFinite(v) ? v : d;
export const wallLength = (r, w) => w === 'n' || w === 's' ? r.w : r.d;

/** Hueco: ventana o puerta en una pared, centrada en `pos` (metros desde el centro). `z` y `h`, si están, cambian su altura desde el suelo y su alto. */
export function normalizeOpening(o, room, id) {
  if (!o || !Object.hasOwn(WALLS, o.wall)) return null;
  const L = wallLength(room, o.wall), kind = o.kind === 'puerta' ? 'puerta' : 'ventana', S = STYLES[kind], style = Object.hasOwn(S, o.style) ? o.style : Object.keys(S)[0], min = kind === 'puerta' && /^Ojival .|^Doble en/.test(style) ? 1 : Math.min(.5, S[style][0]);
  const w = clamp(n(o.w, S[style][0]), min, Math.max(min, Math.min(S[style][1], L - .3)));
  const lim = Math.max(0, L / 2 - w / 2 - .12), out = { id, wall: o.wall, kind, style, w, pos: clamp(n(o.pos, 0), -lim, lim), color: HEX.test(o.color) ? o.color : S[style][6] || '#f4f3ef' };
  if (Number.isFinite(o.h)) out.h = clamp(o.h, ...altos(kind, room)); if (kind === 'ventana' && Number.isFinite(o.z)) { const [a, b] = openingZ({ ...out, z: o.z }, room); out.z = Math.round(a * 1e4) / 1e4; if (b - a < (out.h || 0) - 1e-6) out.h = b - a; }
  if (o.postigos && kind === 'ventana') out.postigos = true;
  return out;
}
/** Alto mínimo y máximo de un hueco. */
export const altos = (kind, room) => kind === 'puerta' ? [1.7, room.h - .12] : [.3, room.h - .22];
/** Altura a la que empieza y acaba un hueco. */
export const openingZ = (o, room) => {
  const [, , a, b] = STYLES[o.kind][o.style] || Object.values(STYLES[o.kind])[0], z = Math.min(a, room.h - .7), t = Math.min(b, room.h - .12); if (o.z === undefined && o.h === undefined) return [z, t];
  const h = clamp(o.h ?? t - z, ...altos(o.kind, room)), q = o.kind === 'puerta' ? 0 : clamp(o.z ?? z, .1, Math.max(.1, room.h - .12 - h)); return [q, q + h];
};
/** ¿Se pisan dos huecos de la misma pared? */
export const pisan = (o, q, room, e = 0) => { if (o.wall !== q.wall || Math.abs(o.pos - q.pos) >= (o.w + q.w) / 2 + e) return false; const [a, b] = openingZ(o, room), [c, d] = openingZ(q, room); return a < d + e && c < b + e; };
/** Huecos que se construyen: de dos que se pisan queda el primero. */
export const vistos = (L, room) => L.filter((o, i) => !L.slice(0, i).some(q => pisan(o, q, room, -.001)));
export function openingSolids(o, room, D = THICK, out = true) { return carpinteria(o, ...openingZ(o, room), D, out); }

/** Datos propios de una habitación. `ids` traduce los identificadores de imágenes importadas. */
export function normalizeRoom(r, ids = {}) {
  r ||= {};
  const room = {
    w: clamp(n(r.w, 4.6), 1, 14), d: clamp(n(r.d, 3.8), 1, 14), h: clamp(n(r.h, 2.6), 2.2, 4),
    wall: HEX.test(r.wall) ? r.wall : '#e9e2d6',
    floor: Object.hasOwn(FLOOR, r.floor) ? r.floor : 'roble',
  };
  room.floorColor = HEX.test(r.floorColor) ? r.floorColor : FLOOR[room.floor].color;
  room.openings = (Array.isArray(r.openings) ? r.openings : []).slice(0, MAX_HUECOS).map((o, i) => normalizeOpening(o, room, i + 1)).filter(Boolean);
  for (const k of ['floorT', 'wallT']) { const t = normalizeTex(r[k], ids); if (t) room[k] = t; }
  return room;
}

const DEG = { s: 0, e: 90, n: 180, o: 270 };
/** Sólidos de cada pared: { wall, frame, glass, leaf, metal }, más los contornos `holes` [a, b, z0, z1]. Los huecos se dejan entre tiras de muro. */
export function wallSolids(room, w) {
  const L = wallLength(room, w), H = room.h, T = THICK;
  const horiz = w === 'n' || w === 's', sign = w === 'n' || w === 'e' ? 1 : -1;
  const off = sign * ((horiz ? room.d : room.w) / 2 + T / 2);
  // u: a lo largo del muro, v: a través (v>0 hacia fuera)
  const at = (du, dv, dz, u, v, z0, r = 0) => horiz ? box(du, dv, dz, u, off + sign * v, z0, r) : box(dv, du, dz, off + sign * v, u, z0, r);
  const ops = vistos(room.openings.filter(o => o.wall === w), room).map(o => ({ o, a: Math.max(-L / 2, o.pos - o.w / 2), b: Math.min(L / 2, o.pos + o.w / 2) })).filter(q => q.b - q.a > .05).sort((p, q) => p.a - q.a);
  const wall = [], frame = [], glass = [], leaf = [], metal = [], holes = [], fill = [], ext = horiz ? T : 0;
  for (const { o, a, b } of ops) {
    holes.push([a, b, ...openingZ(o, room)]); const S = openingSolids(o, room, T, !o.other), [x, y] = horiz ? [o.pos, off - sign * T / 2] : [off - sign * T / 2, o.pos], g = L => placed(L, DEG[w], x, y);
    const F = g(S.fill.map(P => poly(P, T, -T))); fill.push(...F); frame.push(...g(S.frame)); glass.push(...g(S.glass)); metal.push(...g(S.metal)); if (S.leaf.length) leaf.push({ color: o.color, solids: g(S.leaf) });
  }
  // las tiras se solapan 2 mm para no dejar rendijas
  for (const [a, z0, b, z1] of region([[-L / 2 - ext, 0, L / 2 + ext, H]], holes.map(([a, b, c, d]) => [a, c, b, d])).strips()) { wall.push(at(b - a, T, z1 - z0 + (z1 < H - .001 ? .002 : 0), (a + b) / 2, 0, z0)); }
  wall.push(...fill); let u = -L / 2; const zoc = (a, b) => { if (b - a > .03) frame.push(at(b - a, .014, .08, (a + b) / 2, -T / 2 - .007, 0)); };
  for (const [a, b, z] of holes) if (z < .1) { zoc(u, a); u = b; } zoc(u, L / 2);
  return { wall, frame, glass, leaf, metal, holes, fill };
}
export const floorSolid = room => box(room.w + 2 * THICK, room.d + 2 * THICK, .1, 0, 0, -.1);

// ------------------------------------------------------------ colocación
export function corners(it) {
  const [w, d] = itemSize(it), a = it.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [it.x + x * c - y * s, it.y + x * s + y * c]);
}
export function halfExtent(it) {
  const [w, d] = itemSize(it), a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return [(w * c + d * s) / 2, (w * s + d * c) / 2];
}
const WALL_ROT = { n: 0, o: 90, s: 180, e: 270 };
export const wallOf = it => ({ 0: 'n', 90: 'o', 180: 's', 270: 'e' })[(Math.round(it.rot / 90) * 90) % 360];
/** Cuelga un objeto de una pared, a `u` metros de su centro. */
export function hang(it, room, wall, u) {
  const [w, d, h] = itemSize(it), L = wallLength(room, wall) / 2 - w / 2 - .01, off = ((wall === 'n' || wall === 's' ? room.d : room.w) - d) / 2 - .002;
  u = L > 0 ? clamp(u, -L, L) : 0; it.rot = WALL_ROT[wall]; it.z = clamp(it.z, 0, Math.max(0, room.h - h));
  if (wall === 'n' || wall === 's') { it.x = u; it.y = wall === 'n' ? off : -off; } else { it.y = u; it.x = wall === 'e' ? off : -off; }
}
export const alongWall = (it, wall = wallOf(it)) => wall === 'n' || wall === 's' ? it.x : it.y;
const local = (host, x, y) => { const a = host.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = x - host.x, dy = y - host.y; return [dx * c + dy * s, dy * c - dx * s]; };
function holds(host, it) {
  if (host === it || !DEF[host.type].top || DEF[host.type].mount !== 'suelo') return false;
  const [x, y] = local(host, it.x, it.y), [w, d] = itemSize(host), dd = host.type === 'comedor' ? host.p.d : d;
  return Math.abs(x) <= w / 2 && Math.abs(y) <= dd / 2;
}
/** Coloca en altura cada objeto: suelo, techo, colgado o sobre el mueble que tenga debajo. */
export function settle({ room, items }) {
  for (const it of items) if (DEF[it.type].stair) { it.p.h = room.h + SLAB; DEF[it.type].fix(it.p); } // llega justo al suelo de la planta de arriba
  for (const it of items) {
    const m = DEF[it.type].mount;
    if (m === 'pared') { hang(it, room, wallOf(it), alongWall(it)); continue; }
    clampToRoom(it, room);
    it.z = m === 'techo' ? Math.max(0, room.h - itemSize(it)[2]) : m === 'encima' ? items.reduce((z, h) => holds(h, it) ? Math.max(z, DEF[h.type].top(h.p)) : z, 0) : 0;
  }
}
/** Objetos apoyados en un mueble, para que lo acompañen al moverlo o girarlo. */
export const riders = (host, items) => items.filter(i => DEF[i.type].mount === 'encima' && holds(host, i)).map(it => ({ it, at: local(host, it.x, it.y), rot: it.rot - host.rot }));
export function carry(host, list) {
  const a = host.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (const { it, at: [x, y], rot } of list) { it.x = host.x + x * c - y * s; it.y = host.y + x * s + y * c; it.rot = (host.rot + rot + 360) % 360; }
}
/** Mantiene el mueble dentro de la habitación; con `snap`, lo pega a la pared cercana. */
export function clampToRoom(it, room, snap = 0) {
  const [ex, ey] = halfExtent(it);
  for (const [k, e, S] of [['x', ex, room.w], ['y', ey, room.d]]) {
    const lim = S / 2 - e - .015;
    if (lim < 0) { it[k] = 0; continue; }
    if (snap && lim - Math.abs(it[k]) < snap) it[k] = Math.sign(it[k]) * lim;
    it[k] = clamp(it[k], -lim, lim);
  }
}
/** Separación de ejes entre dos huellas giradas. */
export function overlaps(a, b) {
  for (const i of [a, b]) if (DEF[i.type].flat || DEF[i.type].soft) return false;
  if (a.z + itemSize(a)[2] <= b.z + .01 || b.z + itemSize(b)[2] <= a.z + .01) return false; // uno encima del otro
  const A = corners(a), B = corners(b);
  for (const it of [a, b]) for (const t of [it.rot, it.rot + 90]) {
    const c = Math.cos(t * Math.PI / 180), s = Math.sin(t * Math.PI / 180), pr = P => P.map(([x, y]) => x * c + y * s);
    const p = pr(A), q = pr(B);
    if (Math.max(...p) <= Math.min(...q) + .005 || Math.max(...q) <= Math.min(...p) + .005) return false;
  }
  return true;
}
export function collisions(items) {
  const bad = new Set();
  items.forEach((a, i) => items.slice(i + 1).forEach(b => { if (overlaps(a, b)) bad.add(a.id).add(b.id); }));
  return bad;
}
/** Primer hueco libre buscando en círculos desde el centro. */
export function findSpot(it, items, room) {
  const def = DEF[it.type], others = items.filter(o => o.id !== it.id), free = () => !others.some(o => overlaps(it, o));
  if (def.mount === 'pared') {
    if (def.window) { // cortinas y persianas buscan una ventana sin cubrir
      const o = room.openings.find(o => o.kind === 'ventana' && !others.some(q => DEF[q.type].window && wallOf(q) === o.wall && Math.abs(alongWall(q) - o.pos) < .3));
      if (o) { const q = def.params.find(q => q.k === 'w'); it.p.w = clamp(Math.round((o.w + (it.type === 'cortinas' ? .5 : .02)) * 100) / 100, q.min, q.max); hang(it, room, o.wall, o.pos); return true; }
    }
    const [w, , h] = itemSize(it), z = it.z;
    for (const wall of 'noes') for (let k = 0; k < 40; k++) {
      const u = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .15; if (Math.abs(u) > wallLength(room, wall) / 2 - w / 2) continue;
      it.z = z; hang(it, room, wall, u);
      if (free() && !room.openings.some(o => { const [a, b] = openingZ(o, room); return o.wall === wall && Math.abs(o.pos - u) < (o.w + w) / 2 && it.z < b && it.z + h > a; })) return true;
    }
    hang(it, room, 'n', 0); return false;
  }
  if (def.mount === 'encima') {
    const [w, d] = itemSize(it), hosts = others.filter(o => DEF[o.type].top && DEF[o.type].mount === 'suelo' && DEF[o.type].top(o.p) < 1.45);
    for (const host of hosts) {
      const [W, D0] = itemSize(host), D = host.type === 'comedor' ? host.p.d : D0; if (w > W + .02 || d > D + .06) continue;
      it.rot = host.rot; it.z = DEF[host.type].top(host.p);
      for (let k = 0; k < 24; k++) { const x = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .08; if (Math.abs(x) > (W - w) / 2 + .01) continue; carry(host, [{ it, at: [x, 0], rot: 0 }]); if (free()) return true; }
    }
    it.z = 0;
  }
  if (def.mount === 'techo') it.z = room.h - itemSize(it)[2];
  const start = { x: it.x, y: it.y };
  for (let r = 0; r < Math.max(room.w, room.d) / 2; r += .2) for (let k = 0; k < (r ? 16 : 1); k++) {
    it.x = r * Math.cos(k * Math.PI / 8); it.y = r * Math.sin(k * Math.PI / 8); clampToRoom(it, room);
    if (!items.some(o => o.id !== it.id && overlaps(it, o))) return true;
  }
  Object.assign(it, start); clampToRoom(it, room); return false;
}
