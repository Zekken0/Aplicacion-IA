// Busca caras que parpadean: dos sólidos con una cara en el mismo plano, mirando al mismo lado y a la vista.
// Se carga en la página de la app (tools/parpadeo.cjs). grupos: [{ k: nombre, P: triángulos }].
import { mergeSolids } from '../js/meshes.js';
const CERCA = .0004, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
/** Trozo común a dos triángulos en 2D. */
function comun(A, B) {
  if (area(A) < 0) A = [...A].reverse(); if (area(B) < 0) B = [...B].reverse(); let P = A; for (let i = 0; i < 3 && P.length; i++) { const a = B[i], b = B[(i + 1) % 3], d = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), out = []; for (let j = 0; j < P.length; j++) { const p = P[j], q = P[(j + 1) % P.length], x = d(p), y = d(q); if (x >= 0) out.push(p); if (x * y < 0) { const t = x / (x - y); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } P = out; } return P;
}
/** Partes ya sin parpadeo, giradas y puestas en su sitio (z hacia arriba). */
export const piezas = (G, pre = '', rot = 0, x = 0, y = 0, z = 0) => Object.entries(G).flatMap(([k, L]) => L.filter(s => !s.dentro && !s.uv).map(s => { const P = mergeSolids([s]).attributes.position.array, c = Math.cos(rot * Math.PI / 180), n = Math.sin(rot * Math.PI / 180); for (let i = 0; i < P.length; i += 3) { const a = P[i], b = -P[i + 2]; P[i] = a * c - b * n + x; P[i + 1] += z; P[i + 2] = -(a * n + b * c + y); } return { k: pre + k, P }; }));
export function parpadeos(grupos, min = .0004) {
  const T = [], S = []; for (const { k, P } of grupos) { const id = S.push({ k }) - 1; for (let i = 0; i < P.length; i += 9) { const a = [P[i], P[i + 1], P[i + 2]], b = [P[i + 3], P[i + 4], P[i + 5]], c = [P[i + 6], P[i + 7], P[i + 8]], n = cruz(sub(b, a), sub(c, a)), l = Math.hypot(...n); if (l < 1e-6) continue; const u = n.map(v => v / l); T.push({ id, v: [a, b, c], n: u, d: pt(u, a) }); } }
  const cubos = new Map(), q = v => Math.round(v * 40); for (const t of T) { const k = `${t.n.map(q)}|${Math.round(t.d * 200)}`; cubos.has(k) ? cubos.get(k).push(t) : cubos.set(k, [t]); }
  const pares = new Map(), mira = (x, y) => {
    if (x.id === y.id) return; if (pt(x.n, y.n) < .9999) return; const g = Math.max(...y.v.map(p => Math.abs(pt(x.n, p) - x.d))); if (g > CERCA) return;
    const m = x.n.map(Math.abs), e = m[0] > m[1] && m[0] > m[2] ? [1, 2] : m[1] > m[2] ? [0, 2] : [0, 1], f = p => [p[e[0]], p[e[1]]], C = comun(x.v.map(f), y.v.map(f)); if (C.length < 3) return; { let m = 1e9; for (const t of [0, .4, .8, 1.2, 1.57, 2, 2.4, 2.8]) { const u = C.map(p => p[0] * Math.cos(t) + p[1] * Math.sin(t)); m = Math.min(m, Math.max(...u) - Math.min(...u)); } if (m < .008) return; } /* una raya de milímetros no se nota */ const A = Math.abs(area(C)) / Math.max(...m); if (A < 1e-5) return;
    const c = [0, 1, 2].map(i => 0), o = 3 - e[0] - e[1], w = C.reduce((s, p) => [s[0] + p[0] / C.length, s[1] + p[1] / C.length], [0, 0]); c[e[0]] = w[0]; c[e[1]] = w[1]; c[o] = (x.d - x.n[e[0]] * w[0] - x.n[e[1]] * w[1]) / x.n[o];
    const k = x.id < y.id ? `${x.id}|${y.id}` : `${y.id}|${x.id}`; if (!pares.has(k)) pares.set(k, []); pares.get(k).push({ A, c, n: x.n, g });
  };
  for (const [k, L] of cubos) { const [a, b] = k.split('|'), N = cubos.get(`${a}|${+b + 1}`) || []; for (let i = 0; i < L.length; i++) { for (let j = i + 1; j < L.length; j++) mira(L[i], L[j]); for (const y of N) mira(L[i], y); } }
  // tapada: hay material justo delante
  const tapa = (c, n, ids) => { const o = c.map((v, i) => v + n[i] * .0016); let v = 0; for (const t of T) { const e1 = sub(t.v[1], t.v[0]), e2 = sub(t.v[2], t.v[0]), D = [.0137, .9998, .0091], h = cruz(D, e2), a = pt(e1, h); if (Math.abs(a) < 1e-12) continue; const s = sub(o, t.v[0]), u = pt(s, h) / a; if (u < 0 || u > 1) continue; const r = cruz(s, e1), w = pt(D, r) / a; if (w < 0 || u + w > 1) continue; if (pt(e2, r) / a > 0) { (v ||= new Map()).set(t.id, (v.get(t.id) || 0) + 1); } } return v && [...v.values()].some(x => x % 2); };
  const out = []; for (const [k, L] of pares) { const [i, j] = k.split('|').map(Number); let A = 0, donde = null, m = 0; for (const q of L.sort((a, b) => b.A - a.A).slice(0, 12)) { if (q.n[1] < -.9 && q.c[1] < .004 || tapa(q.c, q.n)) continue; A += q.A; if (q.A > m) { m = q.A; donde = q; } } if (A > min) out.push({ a: S[i].k, b: S[j].k, i, j, A: +A.toFixed(4), c: donde.c.map(v => +v.toFixed(3)), n: donde.n.map(v => +v.toFixed(2)), g: +(donde.g * 1000).toFixed(2), mismo: S[i].k === S[j].k }); }
  return out.sort((a, b) => b.A - a.A);
}
