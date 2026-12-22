// Regiones hechas de rectángulos [x0, y0, x1, y1]: unión, resta, contornos y descomposición.
const uniq = L => [...L].sort((a, b) => a - b).filter((v, i, A) => !i || v - A[i - 1] > 1e-4);
export const grow = ([a, b, c, d], e) => [a - e, b - e, c + e, d + e];
export const inside = ([a, b, c, d], x, y, e = 0) => x > a - e && x < c + e && y > b - e && y < d + e;
export const cross = (p, q, e = 0) => p[0] < q[2] - e && q[0] < p[2] - e && p[1] < q[3] - e && q[1] < p[3] - e;

export function region(add, sub = []) {
  const xs = uniq([...add, ...sub].flatMap(r => [r[0], r[2]])), ys = uniq([...add, ...sub].flatMap(r => [r[1], r[3]])), W = xs.length - 1, H = ys.length - 1;
  const on = Array.from({ length: Math.max(0, H) }, (_, j) => Array.from({ length: W }, (_, i) => {
    const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; return add.some(r => inside(r, x, y)) && !sub.some(r => inside(r, x, y));
  }));
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && on[j][i];
  return {
    has: (x, y) => { const i = xs.findIndex((v, k) => x >= v && x < xs[k + 1]), j = ys.findIndex((v, k) => y >= v && y < ys[k + 1]); return at(i, j); },
    /** Rectángulos sin solape que cubren la región. */
    strips() {
      const out = [], open = new Map();
      for (let j = 0; j < H; j++) { const seen = new Set(); for (let i = 0; i < W; i++) if (at(i, j)) { let k = i; while (at(k + 1, j)) k++; const key = `${i},${k}`; seen.add(key); if (open.has(key)) open.get(key)[3] = ys[j + 1]; else { const r = [xs[i], ys[j], xs[k + 1], ys[j + 1]]; open.set(key, r); out.push(r); } i = k; } for (const k of [...open.keys()]) if (!seen.has(k)) open.delete(k); }
      return out;
    },
    /** Pocos rectángulos grandes, que pueden solaparse, para cubrir la región: el mayor primero. */
    cover(min = .5) {
      const all = [];
      for (let j0 = 0; j0 < H; j0++) for (let i0 = 0; i0 < W; i0++) if (at(i0, j0)) for (let j1 = j0, lim = W; j1 < H && at(i0, j1); j1++) { let i1 = i0; while (i1 < lim && at(i1, j1)) i1++; lim = i1; all.push({ i0, j0, i1, j1: j1 + 1, s: (xs[i1] - xs[i0]) * (ys[j1 + 1] - ys[j0]), m: Math.min(xs[i1] - xs[i0], ys[j1 + 1] - ys[j0]) }); }
      const done = new Set(), out = [];
      for (const r of all.sort((a, b) => b.s - a.s)) {
        let fresh = 0; for (let j = r.j0; j < r.j1; j++) for (let i = r.i0; i < r.i1; i++) if (!done.has(j * W + i)) fresh += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
        if (r.m < min || fresh < .15) continue; for (let j = r.j0; j < r.j1; j++) for (let i = r.i0; i < r.i1; i++) done.add(j * W + i); out.push([xs[r.i0], ys[r.j0], xs[r.i1], ys[r.j1]]);
      }
      return out;
    },
    /** Contornos con el interior a la izquierda: exteriores en sentido antihorario y huecos al revés. */
    loops() {
      const next = new Map(), put = (a, b, c, d) => { const k = `${a},${b}`; next.has(k) || next.set(k, []); next.get(k).push([c, d]); };
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (at(i, j)) { if (!at(i, j - 1)) put(i, j, i + 1, j); if (!at(i + 1, j)) put(i + 1, j, i + 1, j + 1); if (!at(i, j + 1)) put(i + 1, j + 1, i, j + 1); if (!at(i - 1, j)) put(i, j + 1, i, j); }
      const out = [];
      for (const [k, L] of next) while (L.length) {
        const start = k.split(',').map(Number), P = [start]; let [x, y] = L.pop(), d = [x - start[0], y - start[1]];
        while (x !== start[0] || y !== start[1]) {
          P.push([x, y]); const N = next.get(`${x},${y}`); let q = 0; if (N.length > 1) q = N.findIndex(([a, b]) => d[0] * (b - y) - d[1] * (a - x) > 0); // en un cruce gira a la izquierda
          const [a, b] = N.splice(Math.max(0, q), 1)[0]; d = [a - x, b - y]; [x, y] = [a, b];
        }
        const C = P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
        out.push(C.map(([i, j]) => [xs[i], ys[j]]));
      }
      return out;
    },
  };
}
export const area = P => P.reduce((s, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return s + x * v - u * y; }, 0) / 2;

/** Placas extruidas en Z local a partir de rectángulos con huecos. `strips` es la misma forma en cajas, para bob. */
export function plates(add, holes, depth, at = [0, 0, 0], rot = null) {
  const R = region(add, holes), L = R.loops(), outs = L.filter(p => area(p) > 0), ins = L.filter(p => area(p) < 0);
  const has = (P, [x, y]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const S = R.strips(), mid = p => { const a = p[0], c = p[2]; return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; };
  return outs.map(pts => ({ t: 'poly', pts, depth, at, rot, holes: ins.filter(h => has(pts, mid(h))), strips: S.filter(r => has(pts, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2])) }));
}
