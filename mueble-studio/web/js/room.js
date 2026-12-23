import { box, poly, placed } from './solids.js';
import { clamp, itemSize, DEF, normalizeItem } from './catalog.js';
import { normalizeTex } from './textures.js';
import { FLOOR } from './materials.js';

export const WALLS = { n: 'Fondo', s: 'Frente', o: 'Izquierda', e: 'Derecha' };
export const THICK = .12;
/** Grosor del forjado entre plantas. */
export const SLAB = .25;
const HEX = /^#[0-9a-f]{6}$/i;
const n = (v, d) => Number.isFinite(v) ? v : d;
export const wallLength = (r, w) => w === 'n' || w === 's' ? r.w : r.d;

/** Tipos de hueco: [ancho inicial, ancho máximo, desde, hasta]. */
export const STYLES = {
  puerta: { Interior: [.85, 1.2, 0, 2.05], Principal: [1, 1.4, 0, 2.15], Doble: [1.5, 2.4, 0, 2.15], Cristalera: [2.2, 5, 0, 2.2], Garaje: [2.6, 6, 0, 2.2], Tablones: [1.05, 2.4, 0, 2.1], Compuerta: [1.3, 3, 0, 2.2], 'En arco': [1.1, 1.8, 0, 2.3], 'Paso en arco': [1.5, 3.4, 0, 2.4], 'Hueco sin puerta': [1.2, 5, 0, 2.2] },
  ventana: { Normal: [1.4, 5, .9, 2.15], Ventanal: [2, 6, .3, 2.3], Alta: [.8, 4, 1.5, 2.1], Cuarterones: [1.2, 4, .85, 2.15], Emplomada: [.9, 3, .95, 2.05], Franja: [2.4, 6, 1.1, 1.9], 'En arco': [1, 2.6, .85, 2.25] },
};
const LEAF = { Principal: '#5f3c26', Garaje: '#d9dcdb', Tablones: '#6b4a32', Compuerta: '#aeb9c0' };
/** Hueco: ventana o puerta en una pared, centrada en `pos` (metros desde el centro). */
export function normalizeOpening(o, room, id) {
  if (!o || !Object.hasOwn(WALLS, o.wall)) return null;
  const L = wallLength(room, o.wall), kind = o.kind === 'puerta' ? 'puerta' : 'ventana', S = STYLES[kind], style = Object.hasOwn(S, o.style) ? o.style : Object.keys(S)[0];
  const w = clamp(n(o.w, S[style][0]), .5, Math.max(.5, Math.min(S[style][1], L - .3)));
  const lim = Math.max(0, L / 2 - w / 2 - .12), out = { id, wall: o.wall, kind, style, w, pos: clamp(n(o.pos, 0), -lim, lim), color: HEX.test(o.color) ? o.color : LEAF[style] || '#f4f3ef' };
  if (o.postigos && kind === 'ventana') out.postigos = true;
  return out;
}
export const openingZ = (o, room) => { const [, , a, b] = STYLES[o.kind][o.style] || Object.values(STYLES[o.kind])[0]; return [Math.min(a, room.h - .7), Math.min(b, room.h - .12)]; };

/** Carpintería de un hueco en su sistema propio: centrada en x=0, la cara interior en y=0 y el exterior hacia -Y. */
export function openingSolids(o, room, D = THICK, out = true) {
  const [z0, z1] = openingZ(o, room), H = z1 - z0, W = o.w, f = .05, c = -D / 2, frame = [], glass = [], leaf = [], metal = [], fill = [], at = (du, dv, dz, u, v, z, r = 0) => box(du, dv, dz, u, v, z, r), T = D + .03;
  const low = o.kind === 'ventana' ? f : 0; // los montantes van entre los travesaños, sin pisarse
  for (const s of [-1, 1]) frame.push(at(f, T, H - f - low, s * (W / 2 - f / 2), c, z0 + low)); frame.push(at(W, T, f, 0, c, z1 - f));
  const w = W - 2 * f;
  if (/arco/.test(o.style)) { // el hueco sigue siendo un rectángulo: dos enjutas del color del muro dibujan el arco
    const r = Math.min(W / 2, H - .5), zs = z1 - r, arc = (a, b) => Array.from({ length: 15 }, (_, i) => { const t = Math.PI * i / 14; return [-a * Math.cos(t), zs + b * Math.sin(t)]; }), A = arc(W / 2, r), I = arc(W / 2 - f, r - f), L = A.slice(0, 8), R = A.slice(7);
    fill.push([...L, [-W / 2, z1 + .002]], [[W / 2, z1 + .002], ...R]); frame.length = 0; for (const s of [-1, 1]) frame.push(at(f, T, zs - z0 - low, s * (W / 2 - f / 2), c, z0 + low)); frame.push(poly([...A, ...I.reverse()], T, c - T / 2));
  }
  if (o.kind === 'ventana') {
    frame.push(at(W, T, f, 0, c, z0), at(W + .08, .1, .025, 0, .03, z0 - .02, .004)); if (out) frame.push(at(W + .1, .12, .035, 0, -D - .03, z0 - .03, .004));
    const bars = Math.max(1, Math.round(W / (o.style === 'Ventanal' ? 1.1 : .75))); for (let i = 1; i < bars; i++) frame.push(at(.035, .045, H, -W / 2 + W * i / bars, c, z0)); if (bars === 1 && o.style !== 'Alta') frame.push(at(.03, .04, H, 0, c, z0));
    if (o.style === 'Cuarterones') { for (const k of [1 / 3, 2 / 3]) frame.push(at(w, .03, .022, 0, c, z0 + H * k)); for (let i = 0; i < bars * 2; i++) if (i % 2 === 0) frame.push(at(.022, .03, H, -W / 2 + W * (i + 1) / bars / 2, c, z0)); }
    if (o.style === 'Emplomada') { // rombos recortados al cristal
      const g = .16, t = Math.tan(28 * Math.PI / 180), hx = W / 2 - f, hz = H / 2 - f, k = Math.ceil((hx + hz * t) / g);
      for (const s of [-1, 1]) for (let i = -k; i <= k; i++) { const x = (i + .5) * g, a = Math.max(-hz, Math.min((-hx - x) / (s * t), (hx - x) / (s * t))), b = Math.min(hz, Math.max((-hx - x) / (s * t), (hx - x) / (s * t))), l = (b - a) / Math.cos(28 * Math.PI / 180); if (b - a > .05) { const m = (a + b) / 2; frame.push({ ...at(.012, s > 0 ? .014 : .01, l, x + m * s * t, c, (z0 + z1) / 2 + m - l / 2), rot: [0, s * 28, 0] }); } }
    }
    glass.push(at(W - f, .008, H - f, 0, c, z0 + f / 2));
    if (o.postigos && out) for (const s of [-1, 1]) { const q = Math.min(.55, W / 2), x = s * (W / 2 + q / 2 + .02); leaf.push(at(q, .035, H, x, -D - .02, z0)); for (let i = 0; i < 7; i++) leaf.push(at(q - .1, .02, .05, x, -D - .042, z0 + H * (i + .6) / 7.4)); }
  } else if (o.style === 'Cristalera') {
    const k = Math.max(2, Math.round(W / 1.1)); for (let i = 0; i < k; i++) { const x = -w / 2 + w * (i + .5) / k, y = c + (i % 2 ? .02 : -.02), q = w / k; for (const s of [-1, 1]) frame.push(at(.05, .035, H - f, x + s * (q / 2 - .025), y, z0)); frame.push(at(q, .035, .07, x, y, z0)); glass.push(at(q - .08, .008, H - f - .1, x, y, z0 + .06)); }
  } else if (o.style === 'Garaje') {
    const k = 5, h = (H - f) / k; for (let i = 0; i < k; i++) leaf.push(at(w, .045, h - .012, 0, c - D * .2, z0 + i * h, .006)); leaf.push(at(w - .02, .02, H - f - .02, 0, c - D * .2 + .02, z0)); metal.push(at(.22, .03, .03, 0, c - D * .2 - .035, z0 + .75));
  } else if (o.style === 'Tablones') { // tablones verticales con herrajes de forja
    const two = W > 1.5 ? 2 : 1, q = w / two; for (let j = 0; j < two; j++) { const x = -w / 2 + q * (j + .5), k = Math.max(3, Math.round(q / .17)); for (let i = 0; i < k; i++) leaf.push(at(q / k - .008, .05, H - f, x - q / 2 + q * (i + .5) / k, c, z0)); leaf.push(at(q - .01, .03, H - f - .01, x, c, z0)); for (const y of [-1, 1]) { for (const h of [.35, H - .5]) metal.push(at(q * .86, .012, .07, x, c + y * .03, z0 + h)); metal.push(at(.03, .05, .18, x + (j ? -1 : 1) * (q / 2 - .11), c + y * .045, z0 + .95, .004)); } }
  } else if (o.style === 'Compuerta') { // dos hojas correderas con marco grueso
    for (const s of [-1, 1]) { leaf.push(at(w / 2 - .008, .06, H - f, s * w / 4, c, z0, .004)); frame.push(at(.16, T + .05, H + .02, s * (W / 2 - .03), c, z0)); for (const y of [-1, 1]) { if (w > .7) leaf.push(at(w / 2 - .2, .012, .55, s * w / 4, c + y * .034, z0 + .25), at(w / 2 - .2, .012, .3, s * w / 4, c + y * .034, z0 + 1.5)); metal.push(at(.03, .02, .5, s * .07, c + y * .038, z0 + .9)); } } frame.push(at(W + .1, T + .05, .16, 0, c, z1 - .06));
  } else if (o.style !== 'Hueco sin puerta' && o.style !== 'Paso en arco') {
    const two = o.style === 'Doble', L = two ? [-1, 1].map(s => [s * w / 4, w / 2 - .006, -s]) : [[0, w, 1]];
    for (const [x, q, s] of L) {
      leaf.push(at(q, .045, H - f, x, c, z0, .002)); for (const y of [-1, 1]) { metal.push(at(.1, .03, .018, x + s * (q / 2 - .12), c + y * .045, z0 + 1.02, .004)); if (o.style !== 'Interior') for (const [a, b] of [[.1, .75], [.95, H - f - .14]]) if (q > .3) leaf.push(at(q - .24, .012, b - a, x, c + y * .026, z0 + a, .004)); }
    }
  }
  return { frame, glass, leaf, metal, fill };
}

/** Datos propios de una habitación. `ids` traduce los identificadores de imágenes importadas. */
export function normalizeRoom(r, ids = {}) {
  r ||= {};
  const room = {
    w: clamp(n(r.w, 4.6), 1, 14), d: clamp(n(r.d, 3.8), 1, 14), h: clamp(n(r.h, 2.6), 2.2, 4),
    wall: HEX.test(r.wall) ? r.wall : '#e9e2d6',
    floor: Object.hasOwn(FLOOR, r.floor) ? r.floor : 'roble',
  };
  room.floorColor = HEX.test(r.floorColor) ? r.floorColor : FLOOR[room.floor].color;
  room.openings = (Array.isArray(r.openings) ? r.openings : []).slice(0, 16).map((o, i) => normalizeOpening(o, room, i + 1)).filter(Boolean);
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
  const ops = room.openings.filter(o => o.wall === w).map(o => ({ o, a: Math.max(-L / 2, o.pos - o.w / 2), b: Math.min(L / 2, o.pos + o.w / 2) })).filter(q => q.b - q.a > .05).sort((p, q) => p.a - q.a);
  const wall = [], frame = [], glass = [], leaf = [], metal = [], holes = [], fill = [], ext = horiz ? T : 0;
  let u = -L / 2 - ext, end = L / 2 + ext, last = -L / 2;
  for (const { o, a, b } of ops) {
    if (a < last - .001) continue; // huecos solapados: se respeta el primero
    const [z0, z1] = openingZ(o, room); // las tiras se solapan 2 mm para no dejar rendijas
    holes.push([a, b, z0, z1]);
    if (a > u + .001) wall.push(at(a - u, T, H, (a + u) / 2, 0, 0));
    if (z0 > 0) wall.push(at(b - a + .004, T, z0, (a + b) / 2, 0, 0));
    wall.push(at(b - a + .004, T, H - z1, (a + b) / 2, 0, z1));
    const S = openingSolids(o, room, T, !o.other), [x, y] = horiz ? [o.pos, off - sign * T / 2] : [off - sign * T / 2, o.pos], g = L => placed(L, DEG[w], x, y);
    const F = g(S.fill.map(P => poly(P, T, -T))); fill.push(...F); wall.push(...F); frame.push(...g(S.frame)); glass.push(...g(S.glass)); metal.push(...g(S.metal)); if (S.leaf.length) leaf.push({ color: o.color, solids: g(S.leaf) });
    baseboard(last, a); u = b; last = b;
  }
  function baseboard(a, b) { if (b - a > .03) frame.push(at(b - a, .014, .08, (a + b) / 2, -T / 2 - .007, 0)); }
  if (end > u + .001) wall.push(at(end - u, T, H, (end + u) / 2, 0, 0)); baseboard(last, L / 2);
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
  for (const it of items) if (DEF[it.type].stair) it.p.h = room.h + SLAB; // llega justo al suelo de la planta de arriba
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
