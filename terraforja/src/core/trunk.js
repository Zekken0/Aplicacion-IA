// Colisión de árboles y rocas: solo cuenta el tronco, no las hojas. Se corta la malla a varias alturas y cada
// corte se convierte en círculos. Cada tramo es { x, z, r, y0, y1 }, en metros del propio modelo.
const BARK = /corteza|tronco|bark|trunk|madera|wood/i, LEAF = /hoja|palma|leaf|leav|foliage|needle|aguja/i;
export const solidKind = (a) => (a.plant?.kind === 'modelo' || (a.cat === 'Mis árboles' && a.catalog !== 'propio_rocas') ? 'arbol' : a.plant?.kind === 'roca' || a.catalog === 'propio_rocas' ? 'roca' : a.kind === 'mesh' && a.parts?.some((p) => BARK.test(p.material?.name || '')) && a.parts.some((p) => LEAF.test(p.material?.name || '')) ? 'arbol' : null);

export function sliceCircles(arrays, y0, y1, count, { keep = 5, thin = 0.3 } = {}) {
  const h = (y1 - y0) / count, cuts = Array.from({ length: count }, () => new Map());
  const link = (m, k) => { let e = m.get(k); while (e.up) e = e.up; return e; };
  for (const P of arrays) for (let t = 0; t + 8 < P.length; t += 9) {
    const a = P[t + 1], b = P[t + 4], c = P[t + 7], lo = Math.min(a, b, c), hi = Math.max(a, b, c); if (!(hi > lo)) continue;
    for (let s = Math.max(0, Math.ceil((lo - y0) / h - 0.5)); s < count; s++) {
      const y = y0 + (s + 0.5) * h; if (y >= hi) break; const pts = [];
      for (const [i, j] of [[0, 3], [3, 6], [6, 0]]) { const p = P[t + i + 1], q = P[t + j + 1]; if (p <= y !== q <= y) { const k = (y - p) / (q - p); pts.push([P[t + i] + (P[t + j] - P[t + i]) * k, P[t + i + 2] + (P[t + j + 2] - P[t + i + 2]) * k]); } }
      if (pts.length < 2) continue; const m = cuts[s], ks = pts.map(([x, z]) => { const k = `${Math.round(x * 500)},${Math.round(z * 500)}`; if (!m.has(k)) m.set(k, { x, z }); return k; }), u = link(m, ks[0]), v = link(m, ks[1]); if (u !== v) v.up = u; // los puntos unidos forman un mismo contorno
    }
  }
  const out = [];
  cuts.forEach((m, s) => {
    const loops = new Map(); for (const [k, e] of m) { const r = link(m, k); if (!loops.has(r)) loops.set(r, []); loops.get(r).push(e); }
    const circles = [...loops.values()].filter((l) => l.length > 2).map((l) => { const x = l.reduce((q, e) => q + e.x, 0) / l.length, z = l.reduce((q, e) => q + e.z, 0) / l.length; return { x, z, r: l.reduce((q, e) => q + Math.hypot(e.x - x, e.z - z), 0) / l.length, y0: y0 + s * h, y1: y0 + (s + 1) * h }; }).sort((p, q) => q.r - p.r);
    out.push(...circles.filter((c, i) => i < keep && c.r >= Math.max(0.03, circles[0].r * thin)));
  });
  return out;
}
export function trunkOf(a) {
  if (a.trunkFor === a.parts) return a.trunk; const kind = a.parts && solidKind(a); a.trunkFor = a.parts; a.trunk = null; if (!kind) return null;
  const named = a.parts.filter((p) => BARK.test(p.material?.name || '')), parts = kind === 'roca' ? a.parts : named.length ? named : a.parts.filter((p) => !LEAF.test(p.material?.name || '')); if (!parts.length) return null;
  const arrays = parts.map(({ geometry: g }) => (g.index ? g.toNonIndexed() : g).attributes.position.array); let lo = Infinity, hi = -Infinity; for (const P of arrays) for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
  const y0 = Math.max(lo, -0.2), y1 = kind === 'roca' ? hi : y0 + (hi - y0) * 0.6; if (!(y1 > y0)) return null;
  const list = sliceCircles(arrays, y0, y1, kind === 'roca' ? 8 : Math.max(4, Math.min(16, Math.round((y1 - y0) / 0.4))), kind === 'roca' ? { keep: 12, thin: 0.15 } : {}); a.trunk = list.length ? list : null; return a.trunk;
}
// Malla sencilla del tronco, para los motores que chocan con mallas.
export function trunkMesh(list, sides = 8) {
  const pos = []; for (const c of list) for (let i = 0; i < sides; i++) {
    const p = (k, y) => [c.x + Math.cos((k / sides) * 6.28318531) * c.r, y, c.z + Math.sin((k / sides) * 6.28318531) * c.r], a = p(i, c.y0), b = p(i + 1, c.y0), d = p(i, c.y1), e = p(i + 1, c.y1);
    pos.push(...a, ...d, ...b, ...b, ...d, ...e, c.x, c.y1, c.z, ...e, ...d);
  } return new Float32Array(pos);
}

// Los sólidos del mapa repartidos en casillas, para empujar al jugador fuera de ellos.
const CELL = 4;
export class Solids {
  constructor() { this.cells = new Map(); this.count = 0; }
  // `e`: matriz 4x4 del objeto, por columnas.
  add(list, e) {
    const s = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]);
    for (const c of list) {
      const y = (c.y0 + c.y1) / 2, X = e[0] * c.x + e[4] * y + e[8] * c.z + e[12], Y = e[1] * c.x + e[5] * y + e[9] * c.z + e[13], Z = e[2] * c.x + e[6] * y + e[10] * c.z + e[14], h = ((c.y1 - c.y0) / 2) * sy, o = [X, Z, c.r * s, Y - h, Y + h];
      for (let i = Math.floor((X - o[2] - 1) / CELL); i <= Math.floor((X + o[2] + 1) / CELL); i++) for (let j = Math.floor((Z - o[2] - 1) / CELL); j <= Math.floor((Z + o[2] + 1) / CELL); j++) { const k = i * 100003 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(o); }
      this.count++;
    }
  }
  // Devuelve la posición corregida. Lo que llega por debajo de la rodilla no estorba.
  push(x, z, feet, radius = 0.3, tall = 1.75) {
    for (let k = 0; k < 3; k++) {
      let hit = false; for (const [X, Z, r, a, b] of this.cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) {
        if (b < feet + 0.35 || a > feet + tall) continue; const dx = x - X, dz = z - Z, d = Math.hypot(dx, dz), m = r + radius; if (d >= m) continue; hit = true;
        if (d < 1e-5) x = X + m; else { x = X + (dx / d) * m; z = Z + (dz / d) * m; }
      } if (!hit) break;
    } return [x, z];
  }
}
