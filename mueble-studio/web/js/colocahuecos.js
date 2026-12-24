// Poner, mover y elegir puertas y ventanas con el ratón, en habitaciones, casas, castillos y muros libres.
import * as THREE from 'three';
import { DEF } from './catalog.js';
import { STYLES, formaDe } from './huecos.js';
import { normalizeOpening, openingZ, pisan, wallLength, MAX_HUECOS } from './room.js';
import { viewRoom, base, levels } from './house.js';
import { HUECOS, segments, along, openings } from './trazo.js';
import { VANOS, MAX_VANOS, esPuerta, tocar, lugar, encajar, seTocan } from './vanos.js';
import { salas } from './castillo.js';

const V3 = THREE.Vector3, RAD = Math.PI / 180, CARA = { n: [0, 1], s: [0, -1], e: [1, 0], o: [-1, 0] }, redondea = (v, g) => Math.round(v / g) * g;
/** Tipo de hueco de un muro libre más parecido a un modelo. */
export const enMuro = m => { const curvo = formaDe(m) !== 'recta', S = STYLES[m.kind][m.style]; return m.kind === 'puerta' ? S[4] === 'Sin hoja' ? curvo ? 'Paso en arco' : 'Hueco libre' : curvo ? 'Puerta en arco' : 'Puerta' : curvo ? 'Ventana en arco' : S[0] > 1.7 ? 'Ventanal' : 'Ventana'; };

/** Un hueco elegido o por poner es { tipo: 'sala', room, i, o } | { tipo: 'castillo', it, i, o } | { tipo: 'muro', it, i, o }. */
export class Huecos {
  constructor(studio) { this.s = studio; }
  // ------------------------------------------------------------ dónde toca el ratón
  local(it, p) { const a = -it.rot * RAD, x = p.x - it.x, y = -p.z - it.y; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), p.y - it.z]; }
  /** Punto de una pared, de una pieza de castillo o de un muro libre. `poner`: sin contar los muebles de delante. */
  hit(e, poner = false) {
    const s = this.s; s.aim(e); if (s.mode === 'castle') return this.hitCastle(poner); if (!['room', 'house'].includes(s.mode)) return null;
    const m = this.hitMuro(), q = s.mode === 'room' ? this.hitRoom() : this.hitHouse(); return m && (!q || m.d < q.d + .05) ? m : q;
  }
  hitMuro() {
    const s = this.s, L = s.list().filter(i => i.type === 'trazo'), h = s.ray.intersectObjects(L.flatMap(i => s.items.get(i.id)?.children || []), false)[0]; if (!h) return null;
    const it = L.find(i => i.id === h.object.parent.userData.id), [x, y, z] = this.local(it, h.point); let b = null; segments(it).forEach((g, tramo) => { for (let i = 0; i <= 60; i++) { const [u, v] = along(g, i / 60), d = Math.hypot(u - x, v - y); if (!b || d < b.d) b = { d, tramo, pos: i / 60 }; } });
    return b && b.d < it.p.t / 2 + .3 && z < it.p.h * it.p.plantas ? { tipo: 'muro', it: it.id, tramo: b.tramo, pos: b.pos, n: Math.max(0, Math.min(it.p.plantas - 1, Math.floor(z / it.p.h))), d: h.distance } : null;
  }
  hitRoom() {
    const s = this.s, r = s.project.room, hidden = s.view === 'top' ? [] : s.hiddenWalls(), q = new V3(); let best = null;
    if (s.view === 'top') { const p = s.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), q); if (!p) return null; for (const w in CARA) { const [x, y] = CARA[w], d = Math.abs(x * p.x - y * p.z - (x ? r.w : r.d) / 2); if (d < .5 && (!best || d < best.d)) best = { tipo: 'sala', room: s.project.active, wall: w, u: x ? -p.z : p.x, y: null, d }; } return best && Math.abs(best.u) <= wallLength(r, best.wall) / 2 ? best : null; }
    for (const w in CARA) { if (hidden.includes(w)) continue; const [x, y] = CARA[w]; if (!s.ray.ray.intersectPlane(new THREE.Plane(new V3(-x, 0, y), (x ? r.w : r.d) / 2), q)) continue; const u = x ? -q.z : q.x, d = q.distanceTo(s.ray.ray.origin); if (Math.abs(u) > wallLength(r, w) / 2 || q.y < 0 || q.y > r.h || best && best.d < d) continue; best = { tipo: 'sala', room: s.project.active, wall: w, u, y: q.y, d }; }
    return best;
  }
  hitHouse() {
    const s = this.s, p = s.project, h = s.ray.intersectObjects(s.house.children, false)[0]; if (!h) return null; const n = h.face.normal, x = h.point.x, y = -h.point.z, plano = n.y > .7 && s.level !== null; let best = null; if (Math.abs(n.y) > .7 && !plano) return null;
    for (const r of p.rooms) { if (s.level !== null && r.level !== s.level) continue; const z = h.point.y - base(p, r.level); if (z < -.35 || z > r.room.h + .3) continue;
      for (const w in CARA) { const [a, b] = CARA[w], fuera = a * (x - r.x) + b * (y - r.y) - (a ? r.room.w : r.room.d) / 2, u = a ? y - r.y : x - r.x, k = a * n.x - b * n.z; if (!plano && Math.abs(k) < .7 || Math.abs(fuera) > .34 || Math.abs(u) > wallLength(r.room, w) / 2 + .1) continue; const d = Math.abs(fuera - .06) - (k > 0 ? .1 : 0); if (!best || d < best.k) best = { tipo: 'sala', room: r.id, wall: w, u, y: plano || s.level !== null ? null : z, z, k: d, d: h.distance }; } }
    return best;
  }
  hitCastle(poner) {
    const s = this.s, L = s.list().filter(i => s.items.get(i.id)?.visible), h = s.ray.intersectObjects(L.flatMap(i => s.items.get(i.id).children.filter(m => m.visible)), false).find(q => { const i = L.find(o => o.id === q.object.parent.userData.id); return !poner || DEF[i.type].castillo; }); if (!h) return null;
    const it = L.find(i => i.id === h.object.parent.userData.id); if (!DEF[it.type].vanos) return null; const [x, y, z] = this.local(it, h.point), S = salas(it), k = s.level !== null && S.length ? S[Math.min(s.level, S.length - 1)] : null; return { tipo: 'castillo', it: it.id, ...tocar(it.type, it.p, x, y), y: z, piso: k ? k.z : null, d: h.distance };
  }

  // ------------------------------------------------------------ modelos
  sala(c) { return this.s.project.rooms.find(r => r.id === c.room); }
  pieza(c) { return this.s.list().find(i => i.id === c.it); }
  /** Hueco nuevo de un modelo en el punto tocado, o el mismo `old` movido hasta ahí. */
  crear(m, q, { old = null, libre = false, du = 0, dy = 0 } = {}) {
    if (!q) return null; const g = libre ? .01 : .05;
    if (q.tipo === 'sala') {
      const r = this.sala(q).room, b = { ...(old || { kind: m.kind, style: m.style, color: m.color }), wall: q.wall, pos: redondea(q.u - du, g) }, n = normalizeOpening(b, r, 0); if (!n) return null;
      if (n.kind === 'ventana' && q.y !== null) { const [a, t] = openingZ(n, r), h = t - a, z = redondea(q.y - dy - h / 2, g), serie = openingZ({ ...n, z: undefined }, r)[0]; if (!libre && Math.abs(z - serie) < .16) delete b.z; else { b.z = z; if (!libre) for (const o of viewRoom(this.s.project, this.sala(q)).openings) if (o !== old && o.wall === q.wall && o.kind === 'ventana' && Math.abs(openingZ(o, r)[0] - z) < .11) b.z = openingZ(o, r)[0]; } }
      return { tipo: 'sala', room: q.room, o: normalizeOpening(b, r, 0) };
    }
    if (q.tipo === 'castillo') { const it = this.pieza(q), k = old || { tipo: m.vano }, [, H] = VANOS[k.tipo], h = k.h || H, t = { ...k, a: q.a, u: q.u - du }; t.z = q.piso !== null && q.piso !== undefined ? q.piso + (esPuerta(t) ? 0 : 1.1) : q.y - dy - h / 2; const o = encajar(it.type, it.p, t); return o && { tipo: 'castillo', it: q.it, o }; }
    const o = { ...(old || { tipo: enMuro(m), w: HUECOS[enMuro(m)][0] }), tramo: q.tramo, pos: Math.round(q.pos * 100) / 100, n: q.n }; return { tipo: 'muro', it: q.it, o };
  }
  /** ¿Cabe sin pisar a otro? `i`: su propio puesto, si ya está puesto. */
  cabe(c, i = -1) {
    if (!c) return false; if (c.tipo === 'sala') { const r = this.sala(c), own = r.room.openings[i]; return (i >= 0 || r.room.openings.length < MAX_HUECOS) && c.o.w <= wallLength(r.room, c.o.wall) - .2 && !viewRoom(this.s.project, r).openings.some(q => q !== own && pisan(c.o, q, r.room, .04)); }
    if (c.tipo === 'castillo') { const it = this.pieza(c), L = it.p.huecos || []; return (i >= 0 || L.length < MAX_VANOS) && !L.some((q, j) => j !== i && seTocan(it.type, it.p, q, c.o)); }
    const it = this.pieza(c), ops = i < 0 ? [...it.ops, c.o] : it.ops.map((q, j) => j === i ? c.o : q); return openings({ ...it, ops }).length >= ops.length;
  }
  lista(c) { if (c.tipo === 'sala') return this.sala(c)?.room.openings; const it = this.pieza(c); return it && (c.tipo === 'muro' ? it.ops : it.p.huecos ||= []); }
  /** Datos del hueco elegido, o null si ya no existe. */
  get(c = this.s.hueco) { return c && this.lista(c)?.[c.i] || null; }
  /** Pone un hueco nuevo y devuelve cómo elegirlo. */
  poner(c) { const L = this.lista(c); L.push(c.o); this.rehacer(c); return { tipo: c.tipo, room: c.room, it: c.it, i: L.length - 1 }; }
  cambiar(c, o) { this.lista(c)[c.i] = o; this.rehacer(c); }
  quitar(c) { const L = this.lista(c), it = c.tipo !== 'sala' && this.pieza(c); L.splice(c.i, 1); if (c.tipo === 'castillo' && !L.length) delete it.p.huecos; this.rehacer(c); }
  rehacer(c) { const s = this.s; if (c.tipo === 'sala') { if (s.mode === 'room') s.syncRoom(); } else s.syncItem(this.pieza(c)); s.refresh(); }
  /** Hueco que hay bajo el ratón. */
  tocado(e, antes = Infinity) {
    const q = this.hit(e); if (!q || q.d > antes + .02) return null;
    if (q.tipo === 'sala') { const r = this.sala(q), y = q.y ?? q.z ?? 1.3, L = viewRoom(this.s.project, r).openings, o = L.find(o => { const [a, b] = openingZ(o, r.room); return o.wall === q.wall && Math.abs(o.pos - q.u) < o.w / 2 && (q.y === null || y > a && y < b); }); if (!o) return null; const own = o.other ? this.s.project.rooms.find(x => x.id === o.other) : r, i = o.other ? own.room.openings.findIndex(x => x.kind === o.kind && x.style === o.style && Math.abs(x.w - o.w) < 1e-6 && Math.abs((x.wall === 'n' || x.wall === 's' ? own.x - r.x : own.y - r.y) + x.pos - o.pos) < .01) : r.room.openings.indexOf(o); if (i < 0) return null; const [a, b] = openingZ(o, r.room); return { tipo: 'sala', room: own.id, i, du: q.u - o.pos, dy: q.y === null ? 0 : y - (a + b) / 2, q }; }
    const it = this.pieza(q); if (it.id !== this.s.sel && this.s.hueco?.it !== it.id) return null;
    if (q.tipo === 'castillo') { const i = (it.p.huecos || []).findIndex(v => { let g = Math.abs(v.a - q.a) % 360; g = Math.min(g, 360 - g); const R = it.p.w / 2, lado = it.type === 'ctorre' && it.p.forma === 'Redonda' ? Math.sin(g * RAD) * R : g > 1 ? 99 : Math.abs(v.u - q.u); return lado < v.w / 2 + .05 && q.y > v.z - .05 && q.y < v.z + v.h + .05; }); if (i < 0) return null; const v = it.p.huecos[i]; return { tipo: 'castillo', it: it.id, i, du: it.p.forma === 'Redonda' ? 0 : q.u - v.u, dy: q.y - v.z - v.h / 2, q }; }
    const f = openings(it).find(o => o.tramo === q.tramo && o.n === q.n && (() => { const g = segments(it)[q.tramo], [a, b] = along(g, q.pos), [c, d] = along(g, o.pos); return Math.hypot(a - c, b - d) < o.w / 2; })()); if (!f) return null; const i = it.ops.findIndex(o => o.tramo === f.tramo && o.n === f.n && o.pos === f.pos); return i < 0 ? null : { tipo: 'muro', it: it.id, i, du: 0, dy: 0, q };
  }
  /** Arrastra el hueco elegido; se queda en el último sitio en el que cabe. */
  mover(d, e) {
    const s = this.s, c = s.hueco, old = this.get(c), q = this.hit(e, true); if (!old || !q || q.tipo !== c.tipo || (c.tipo === 'sala' ? q.room !== c.room : q.it !== c.it)) return; const n = this.crear(null, q, { old, libre: e.shiftKey, du: c.tipo !== 'sala' || q.wall === old.wall ? d.du : 0, dy: d.dy });
    if (n && this.cabe(n, c.i) && JSON.stringify(n.o) !== JSON.stringify(old)) { d.moved = true; this.cambiar(c, n.o); }
  }
  /** Marco del hueco en la escena, como pares de puntos. */
  marco(c) {
    const s = this.s, p = s.project; let P;
    if (c.tipo === 'sala') { const r = this.sala(c), dentro = s.mode === 'room', [a, b] = openingZ(c.o, r.room), [x, y] = CARA[c.o.wall], X = dentro ? 0 : r.x, Y = dentro ? 0 : r.y, z = dentro ? 0 : base(p, r.level), t = (x ? r.room.w : r.room.d) / 2 + (dentro ? -.02 : .06), corte = !dentro && s.level !== null ? 1.22 : 99, v = (u, k) => [X + (x ? x * t : u), z + Math.min(k, corte), -(Y + (y ? y * t : u))], w = c.o.w / 2; P = [v(c.o.pos - w, a), v(c.o.pos + w, a), v(c.o.pos + w, b), v(c.o.pos - w, b)]; }
    else {
      const it = this.pieza(c), a = it.rot * RAD, w = ([x, y, z]) => [it.x + x * Math.cos(a) - y * Math.sin(a), it.z + z, -(it.y + x * Math.sin(a) + y * Math.cos(a))]; if (c.tipo === 'castillo') { const o = c.o, q = lugar(it.type, it.p, o), g = q.a * RAD, v = (u, z) => w([q.x + Math.cos(g) * .2 - Math.sin(g) * u, q.y + Math.sin(g) * .2 + Math.cos(g) * u, o.z + z]); P = [v(-o.w / 2, 0), v(o.w / 2, 0), v(o.w / 2, o.h), v(-o.w / 2, o.h)]; }
      else { const o = c.o, g = segments(it)[o.tramo]; if (!g) return []; const [x, y] = along(g, o.pos), A = along(g, Math.max(0, o.pos - .01)), B = along(g, Math.min(1, o.pos + .01)), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, dx = (B[0] - A[0]) / l * o.w / 2, dy = (B[1] - A[1]) / l * o.w / 2, H = HUECOS[o.tipo], z = o.n * it.p.h; P = [w([x - dx, y - dy, z + H[1]]), w([x + dx, y + dy, z + H[1]]), w([x + dx, y + dy, z + Math.min(H[2], it.p.h - .2)]), w([x - dx, y - dy, z + Math.min(H[2], it.p.h - .2)])]; }
    }
    return P.flatMap((v, i) => [v, P[(i + 1) % 4]]);
  }
}
export const hayPlantas = p => levels(p) > 1;
