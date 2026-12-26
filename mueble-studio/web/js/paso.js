// ¿Se puede andar por la casa? Zonas que dejan libres puertas y escaleras, y colocación de escaleras que se usan de verdad.
import { DEF, normalizeItem } from './catalog.js';
import { rect, viewRoom, voids, gira4, on, base, ground } from './house.js';
import { halfExtent, SLAB } from './room.js';
import { accesos, plan, ajusta, FORMAS } from './escaleras.js';

const CUERPO = .3, PASO = .1, WALL = { s: [0, -1], n: [0, 1], e: [1, 0], o: [-1, 0] };
const toca = (a, b, e = .01) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e, dentro = (a, b, e = .02) => a[0] > b[0] - e && a[1] > b[1] - e && a[2] < b[2] + e && a[3] < b[3] + e;
const huella = (r, i) => { const [x, y] = halfExtent(i); return [r.x + i.x - x, r.y + i.y - y, r.x + i.x + x, r.y + i.y + y]; };
/** Puertas de una habitación, también las que ponen las vecinas: punto donde se pisa y zona que hay que dejar libre. */
export function puertas(p, r, hondo = .8) {
  const { w, d } = r.room; return viewRoom(p, r).openings.filter(o => o.kind === 'puerta').map(o => { const [nx, ny] = WALL[o.wall], bx = r.x + (nx ? nx * w / 2 : o.pos), by = r.y + (ny ? ny * d / 2 : o.pos), a = o.w / 2; return { punto: [bx - nx * .4, by - ny * .4], zona: nx ? [Math.min(bx, bx - nx * hondo), by - a, Math.max(bx, bx - nx * hondo), by + a] : [bx - a, Math.min(by, by - ny * hondo), bx + a, Math.max(by, by - ny * hondo)] }; });
}
const escaleras = r => r.items.filter(i => DEF[i.type].stair), zona = (r, i, z) => gira4(z, i.rot, r.x + i.x, r.y + i.y), centro = z => [(z[0] + z[2]) / 2, (z[1] + z[3]) / 2];
/** Entradas y salidas de escalera que caen en esta habitación. */
export function llegadas(p, r) {
  const R = rect(r), out = escaleras(r).flatMap(i => { const a = accesos(i.p).abajo; return a ? [zona(r, i, a)] : []; }); if (r.level) for (const q of on(p, r.level - 1)) for (const i of escaleras(q)) out.push(...accesos(i.p).arriba.map(z => { const v = zona(q, i, z); return [Math.max(v[0], R[0]), Math.max(v[1], R[1]), Math.min(v[2], R[2]), Math.min(v[3], R[3])]; }).filter(v => v[2] - v[0] > .5 && v[3] - v[1] > .5)); return out;
}
/** ¿Se llega andando de un punto a todos los demás, con un cuerpo de 60 cm? */
export function circula(R, estorbos, puntos) {
  const nx = Math.ceil((R[2] - R[0]) / PASO) + 1, ny = Math.ceil((R[3] - R[1]) / PASO) + 1, libre = (i, j) => { const x = R[0] + i * PASO, y = R[1] + j * PASO; return x > R[0] + CUERPO - .02 && x < R[2] - CUERPO + .02 && y > R[1] + CUERPO - .02 && y < R[3] - CUERPO + .02 && !estorbos.some(([a, b, c, d]) => x > a - CUERPO + .02 && x < c + CUERPO - .02 && y > b - CUERPO + .02 && y < d + CUERPO - .02); };
  const M = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) M[j * nx + i] = libre(i, j) ? 1 : 0;
  const cerca = ([x, y]) => { const ci = Math.round((x - R[0]) / PASO), cj = Math.round((y - R[1]) / PASO); let b = -1, m = 1e9; for (let j = Math.max(0, cj - 5); j <= Math.min(ny - 1, cj + 5); j++) for (let i = Math.max(0, ci - 5); i <= Math.min(nx - 1, ci + 5); i++) if (M[j * nx + i]) { const q = (i - ci) ** 2 + (j - cj) ** 2; if (q < m) { m = q; b = j * nx + i; } } return b; };
  const P = puntos.map(cerca); if (P.includes(-1)) return false; if (P.length < 2) return true; const cola = [P[0]]; M[P[0]] = 2; while (cola.length) { const k = cola.pop(), i = k % nx; for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (q >= 0 && q < M.length && M[q] === 1) { M[q] = 2; cola.push(q); } } return P.every(k => M[k] === 2);
}
const bajo = i => ['techo', 'pared'].includes(DEF[i.type].mount) || DEF[i.type].flat || DEF[i.type].mount === 'encima';
/** ¿Se llega a todas las puertas y escaleras de una habitación con lo que tiene dentro? */
export function transitable(p, r, extra = []) {
  const V = r.level ? voids(p, r.level - 1).map(v => v.rect) : []; return circula(rect(r), [...V, ...r.items.filter(i => !bajo(i) && !DEF[i.type].stair).map(i => huella(r, i)), ...escaleras(r).flatMap(i => plan(i.p).H.map(z => zona(r, i, z))), ...extra], [...puertas(p, r).map(q => q.punto), ...llegadas(p, r).map(centro)]);
}
/** Coloca una escalera en la habitación `r`, probando formas en orden, de modo que abajo y arriba se pueda pasar. Devuelve el objeto o null. */
export function ponEscalera(p, r, { formas = FORMAS, id = 1, base = {}, m = {}, alAzar = () => .5, muebles = false } = {}) {
  const R = rect(r), sobre = on(p, r.level + 1), P = puertas(p, r).map(q => q.zona), W = r.room.w, D = r.room.d;
  for (const forma of formas) {
    const it = normalizeItem({ type: 'escaleracasa', p: { ...base, forma, h: r.room.h + SLAB }, m }, id); ajusta(it.p); const giros = [0, 90, 180, 270], k0 = Math.floor(alAzar() * 4), sentidos = alAzar() < .5 ? ['Normal', 'Al revés'] : ['Al revés', 'Normal'];
    for (const sentido of forma.startsWith('Recta') || forma === 'Imperial' ? ['Normal'] : sentidos) for (let k = 0; k < 4; k++) {
      it.rot = giros[(k + k0) % 4]; it.p.sentido = sentido; const [ex, ey] = halfExtent(it); if (2 * ex > W + .001 || 2 * ey > D + .001) continue;
      const nx = Math.max(1, Math.round((W - 2 * ex) / .25)), ny = Math.max(1, Math.round((D - 2 * ey) / .25)), sitios = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = -(W / 2 - ex) + (W - 2 * ex) * i / nx, y = -(D / 2 - ey) + (D - 2 * ey) * j / ny; sitios.push([Math.min(W / 2 - ex - Math.abs(x), D / 2 - ey - Math.abs(y)) * 4 + Math.min(...(muebles ? [0] : [0])) + Math.abs(Math.abs(y) - (D / 2 - ey)) * .2, x, y]); } // mejor pegada a una pared y al fondo
      for (const [, x, y] of sitios.sort((a, b) => a[0] - b[0])) {
        it.x = x; it.y = y; const H = plan(it.p).H.map(z => zona(r, it, z)), A = accesos(it.p), ab = A.abajo && zona(r, it, A.abajo), ar = A.arriba.map(z => zona(r, it, z));
        if (H.some(z => P.some(q => toca(z, q))) || ab && !dentro(ab, R)) continue; if (r.items.some(i => !bajo(i) && [...H, ...(ab ? [ab] : [])].some(z => toca(z, huella(r, i))))) continue;
        if (r.level && voids(p, r.level - 1).some(v => [...H, ...(ab ? [ab] : [])].some(z => toca(z, v.rect)))) continue; if (llegadas(p, r).some(z => H.some(h => toca(z, h)))) continue;
        if (sobre.length) { const q = sobre.find(q => H.every(z => dentro(z, rect(q), .07))); if (!q || !ar.some(z => dentro(z, rect(q), .07))) continue; if (puertas(p, q).some(d => H.some(z => toca(z, d.zona))) || q.items.some(i => !bajo(i) && [...H, ...ar].some(z => toca(z, huella(q, i))))) continue; }
        r.items.push(it); const bien = transitable(p, r) && sobre.every(q => !H.some(z => toca(z, rect(q))) || transitable(p, q)); if (bien) return it; r.items.pop();
      }
    }
  }
  return null;
}

/** Por dónde se empieza a pasear: dentro de `r`, o fuera, delante de la puerta principal. { x, y, z, rumbo }. */
export function llegada(p, r = null) {
  const G = ground(p);
  const mira = (x, y, a, b) => Math.atan2(-(a - x), b - y);
  if (!r) {
    const F = p.rooms.filter(q => !q.level).flatMap(q => viewRoom(p, q).openings.filter(o => o.kind === 'puerta').map(o => { const [nx, ny] = WALL[o.wall], x = q.x + (nx ? nx * q.room.w / 2 : o.pos), y = q.y + (ny ? ny * q.room.d / 2 : o.pos); return { x, y, nx, ny, o }; })).filter(d => !on(p, 0).some(q => { const [a, b, c, e] = rect(q), x = d.x + d.nx * .6, y = d.y + d.ny * .6; return x > a && x < c && y > b && y < e; }));
    const d = F.sort((a, b) => (a.o.style === 'Garaje') - (b.o.style === 'Garaje') || (a.ny >= 0) - (b.ny >= 0) || b.o.w - a.o.w)[0]; if (d) { const { w, d: h } = p.house.plot; for (const l of [2.6, 1.9, 1.3, 3.4]) { const x = d.x + d.nx * l, y = d.y + d.ny * l; if (Math.abs(x) < w / 2 - .4 && Math.abs(y) < h / 2 - .4 && !p.yard.some(i => !bajo(i) && i.z < .3 && !DEF[i.type].colliders && !['porche', 'tarima', 'escalones', 'camino'].includes(i.type) && Math.hypot(...[0, 1].map(k => Math.max(0, Math.abs([x - i.x, y - i.y][k]) - halfExtent(i)[k]))) < .4)) return { x, y, z: (G ? G.at(x, y) : 0) + .35, rumbo: mira(x, y, d.x, d.y) }; } }
    r = p.rooms.find(q => !q.level) || p.rooms[0];
  }
  const R = rect(r), malo = [...(r.level ? voids(p, r.level - 1).map(v => v.rect) : []), ...r.items.filter(i => !bajo(i)).map(i => huella(r, i))], cabe = ([x, y]) => x > R[0] + .35 && x < R[2] - .35 && y > R[1] + .35 && y < R[3] - .35 && !malo.some(([a, b, c, d]) => x > a - .33 && x < c + .33 && y > b - .33 && y < d + .33);
  const L = [...puertas(p, r).map(d => d.punto), ...llegadas(p, r).map(centro)]; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) L.push([R[0] + (R[2] - R[0]) * i / 12, R[1] + (R[3] - R[1]) * j / 12]); const [x, y] = L.find(cabe) || [r.x, r.y]; return { x, y, z: base(p, r.level) + .1, rumbo: mira(x, y, r.x, r.y) };
}
