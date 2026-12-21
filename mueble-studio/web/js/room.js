import { box } from './solids.js';
import { clamp, itemSize, DEF, normalizeItem } from './catalog.js';
import { FLOOR } from './materials.js';

export const WALLS = { n: 'Fondo', s: 'Frente', o: 'Izquierda', e: 'Derecha' };
export const THICK = .12;
const HEX = /^#[0-9a-f]{6}$/i;
const n = (v, d) => Number.isFinite(v) ? v : d;
export const wallLength = (r, w) => w === 'n' || w === 's' ? r.w : r.d;

/** Hueco: ventana o puerta en una pared, centrada en `pos` (metros desde el centro). */
export function normalizeOpening(o, room, id) {
  if (!o || !Object.hasOwn(WALLS, o.wall)) return null;
  const L = wallLength(room, o.wall), door = o.kind === 'puerta';
  const w = clamp(n(o.w, door ? .85 : 1.4), .5, Math.max(.5, L - .4));
  const lim = Math.max(0, L / 2 - w / 2 - .15);
  return { id, wall: o.wall, kind: door ? 'puerta' : 'ventana', w, pos: clamp(n(o.pos, 0), -lim, lim) };
}
export const openingZ = (o, room) => o.kind === 'puerta' ? [0, Math.min(2.05, room.h - .15)] : [.9, Math.min(2.15, room.h - .2)];

export function normalizeProject(raw) {
  const r = raw?.room || {};
  const room = {
    w: clamp(n(r.w, 4.6), 2, 12), d: clamp(n(r.d, 3.8), 2, 12), h: clamp(n(r.h, 2.6), 2.2, 4),
    wall: HEX.test(r.wall) ? r.wall : '#e9e2d6',
    floor: Object.hasOwn(FLOOR, r.floor) ? r.floor : 'roble',
  };
  room.floorColor = HEX.test(r.floorColor) ? r.floorColor : FLOOR[room.floor].color;
  room.openings = (Array.isArray(r.openings) ? r.openings : []).slice(0, 12).map((o, i) => normalizeOpening(o, room, i + 1)).filter(Boolean);
  const items = (Array.isArray(raw?.items) ? raw.items : []).slice(0, 200).map((it, i) => normalizeItem(it, i + 1)).filter(Boolean);
  for (const it of items) clampToRoom(it, room);
  return { v: 1, name: String(raw?.name ?? 'Mi habitación').slice(0, 60), room, items };
}

/** Sólidos de cada pared: { wall, frame, glass }, más los contornos `holes` [a, b, z0, z1]. Los huecos se dejan entre tiras de muro. */
export function wallSolids(room, w) {
  const L = wallLength(room, w), H = room.h, T = THICK;
  const horiz = w === 'n' || w === 's', sign = w === 'n' || w === 'e' ? 1 : -1;
  const off = sign * ((horiz ? room.d : room.w) / 2 + T / 2);
  // u: a lo largo del muro, v: a través (v>0 hacia fuera)
  const at = (du, dv, dz, u, v, z0, r = 0) => horiz ? box(du, dv, dz, u, off + sign * v, z0, r) : box(dv, du, dz, off + sign * v, u, z0, r);
  const ops = room.openings.filter(o => o.wall === w).map(o => ({ o, a: o.pos - o.w / 2, b: o.pos + o.w / 2 })).sort((p, q) => p.a - q.a);
  const wall = [], frame = [], glass = [], holes = [], ext = horiz ? T : 0;
  let u = -L / 2 - ext, end = L / 2 + ext, last = -L / 2;
  for (const { o, a, b } of ops) {
    if (a < last + .05) continue; // huecos solapados: se respeta el primero
    const [z0, z1] = openingZ(o, room); // las tiras se solapan 2 mm para no dejar rendijas
    holes.push([a, b, z0, z1]);
    if (a > u) wall.push(at(a - u, T, H, (a + u) / 2, 0, 0));
    if (z0 > 0) wall.push(at(b - a + .004, T, z0, (a + b) / 2, 0, 0));
    wall.push(at(b - a + .004, T, H - z1, (a + b) / 2, 0, z1));
    const f = .05, c = (a + b) / 2, W = b - a, D = T + .03;
    for (const s of [-1, 1]) frame.push(at(f, D, z1 - z0, c + s * (W / 2 - f / 2), 0, z0));
    frame.push(at(W, D, f, c, 0, z1 - f));
    if (o.kind === 'ventana') {
      frame.push(at(W, D, f, c, 0, z0), at(.035, .04, z1 - z0, c, 0, z0), at(W + .08, .1, .025, c, -T / 2 - .03, z0 - .02, .004));
      glass.push(at(W - f, .006, z1 - z0 - f, c, 0, z0 + f / 2));
    } else {
      frame.push(at(W - 2 * f, .04, z1 - f, c, 0, 0, .002));
      frame.push(at(.1, .03, .018, c + W / 2 - .15, -.035, 1.02, .004));
    }
    baseboard(last, a); u = b; last = b;
  }
  function baseboard(a, b) { if (b - a > .03) frame.push(at(b - a, .014, .08, (a + b) / 2, -T / 2 - .007, 0)); }
  wall.push(at(end - u, T, H, (end + u) / 2, 0, 0)); baseboard(last, L / 2);
  return { wall, frame, glass, holes };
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
  if (DEF[a.type].flat || DEF[b.type].flat) return false;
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
  const start = { x: it.x, y: it.y };
  for (let r = 0; r < Math.max(room.w, room.d) / 2; r += .2) for (let k = 0; k < (r ? 16 : 1); k++) {
    it.x = r * Math.cos(k * Math.PI / 8); it.y = r * Math.sin(k * Math.PI / 8); clampToRoom(it, room);
    if (!items.some(o => o.id !== it.id && overlaps(it, o))) return true;
  }
  Object.assign(it, start); clampToRoom(it, room); return false;
}
