// Relieve del terreno: una rejilla de alturas sobre la parcela. `house.relief` guarda (N+1)² alturas en centímetros,
// o falta si el terreno es llano. Debajo de la casa y de lo que necesita apoyo plano el suelo se allana solo.
import { region, cross } from './rects.js';
export const N = 40, MIN = -300, MAX = 800;
const M = N + 1, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function normalizeRelief(raw) {
  if (!Array.isArray(raw) || raw.length !== M * M) return null;
  const out = raw.map(v => Number.isFinite(v) ? clamp(Math.round(v), MIN, MAX) : 0); return out.some(Boolean) ? out : null;
}
/** Alturas en metros con `flat(rectángulo, altura)` para allanar y `at(x, y)` para medir. */
export function terrain({ w, d }, relief) {
  const H = Float64Array.from(relief, v => v / 100), dx = w / N, dy = d / N, cell = Math.max(dx, dy);
  const at = (x, y) => { // los mismos triángulos que dibuja la malla
    const u = clamp((x + w / 2) / dx, 0, N - 1e-9), v = clamp((y + d / 2) / dy, 0, N - 1e-9), i = u | 0, j = v | 0, s = u - i, t = v - j, o = j * M + i, a = H[o], e = H[o + M + 1];
    return s > t ? a + (H[o + 1] - a) * s + (e - H[o + 1]) * t : a + (H[o + M] - a) * t + (e - H[o + M]) * s;
  };
  function flat([x0, y0, x1, y1], z, fade = Math.max(.6, cell * 1.5)) {
    const R = cell * 1.01 + fade, a = Math.max(0, Math.floor((x0 - R + w / 2) / dx)), b = Math.min(N, Math.ceil((x1 + R + w / 2) / dx)), c = Math.max(0, Math.floor((y0 - R + d / 2) / dy)), e = Math.min(N, Math.ceil((y1 + R + d / 2) / dy));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) { const x = i * dx - w / 2, y = j * dy - d / 2, far = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) - cell * 1.01, k = 1 - smooth(far / fade); if (k > 0) { const o = j * M + i; H[o] += (z - H[o]) * k; } }
  }
  return { H, at, flat, dx, dy };
}
/** Bloque cerrado con el relieve por arriba. */
export function terrainSolid({ w, d }, T) {
  const low = Math.min(...T.H) - .4, rings = [];
  for (let j = 0; j <= N; j++) { const y = j * T.dy - d / 2, top = [], bot = []; for (let i = 0; i <= N; i++) { const x = i * T.dx - w / 2; top.push([x, y, T.H[j * M + i]]); bot.push([x, y, low]); } rings.push([...top, ...bot.reverse()]); }
  return { t: 'loft', skin: rings, rings: [], malla: true, at: [0, 0, 0], rot: null };
}

/** El relieve en trozos, con las celdas que toca un agujero sustituidas por una placa llana recortada. L: [{ P, caja }]. */
export function parches({ w, d }, T, L) {
  const low = Math.min(...T.H) - .4, C = []; for (const q of L) { let [x0, y0, x1, y1] = q.caja, r = { c: [Math.max(0, Math.floor((x0 + w / 2) / T.dx - .01)), Math.max(0, Math.floor((y0 + d / 2) / T.dy - .01)), Math.min(N, Math.ceil((x1 + w / 2) / T.dx + .01)), Math.min(N, Math.ceil((y1 + d / 2) / T.dy + .01))], L: [q] }; for (let i = 0; i < C.length; i++) if (cross(C[i].c, r.c)) { const o = C.splice(i, 1)[0]; r = { c: [0, 1, 2, 3].map(k => Math[k < 2 ? 'min' : 'max'](o.c[k], r.c[k])), L: [...o.L, ...r.L] }; i = -1; } C.push(r); }
  const X = i => i * T.dx - w / 2, Y = j => j * T.dy - d / 2, malla = ([a, b, c, e]) => { const rings = []; for (let j = b; j <= e; j++) { const top = [], bot = []; for (let i = a; i <= c; i++) { top.push([X(i), Y(j), T.H[j * M + i]]); bot.push([X(i), Y(j), low]); } rings.push([...top, ...bot.reverse()]); } return { t: 'loft', skin: rings, rings: [], malla: true, entera: true, at: [0, 0, 0], rot: null }; };
  return [...region([[0, 0, N, N]], C.map(q => q.c)).strips().map(malla), ...C.map(({ c: [a, b, c, e], L }) => { const z = T.at(...L[0].c); return { t: 'poly', pts: [[X(a), Y(b)], [X(c), Y(b)], [X(c), Y(e)], [X(a), Y(e)]], depth: z - low, at: [0, 0, low], rot: null, holes: L.map(q => q.P) }; })];
}

// ------------------------------------------------------------ esculpir
export const PINCELES = { subir: 'Subir', bajar: 'Bajar', alisar: 'Alisar', llano: 'Allanar' };
/** Una pasada de pincel. `nivel`: altura a la que allana. Devuelve la rejilla nueva. */
export function sculpt({ w, d }, relief, x, y, { op, radio, fuerza }, nivel = 0) {
  const R = relief ? relief.slice() : new Array(M * M).fill(0), old = R.slice(), dx = w / N, dy = d / N;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const far = Math.hypot(i * dx - w / 2 - x, j * dy - d / 2 - y) / radio; if (far >= 1) continue; const k = smooth(1 - far), o = j * M + i; let v = old[o];
    if (op === 'subir') v += fuerza * 100 * k; else if (op === 'bajar') v -= fuerza * 100 * k; else {
      let to = nivel * 100; if (op === 'alisar') { let s = 0, c = 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + a >= 0 && i + a <= N && j + b >= 0 && j + b <= N) { s += old[(j + b) * M + i + a]; c++; } to = s / c; }
      v += (to - v) * Math.min(1, k * (.25 + fuerza * 3));
    }
    R[o] = clamp(Math.round(v), MIN, MAX);
  }
  return R;
}
const wave = (seed, u, v) => { let s = 0; for (const [f, a, q] of [[2.1, 1, 0], [3.7, .55, 2], [6.3, .28, 5]]) s += a * Math.sin(u * f + seed * 1.7 + q) * Math.cos(v * f * .9 + seed * 2.3 + q * 1.3); return s / 1.6; };
const F = {
  Llano: null, Ondulado: (u, v, s) => .9 * wave(s, u * 1.6, v * 1.6) + .35, Colinas: (u, v, s) => 3.4 * Math.max(0, .35 + wave(s + 4, u, v)) * smooth(Math.hypot(u, v) * 1.4 - .3),
  Ladera: (u, v, s) => 3 * (v + .15) + .3 * wave(s, u, v), Valle: (u, v, s) => 4.2 * smooth(Math.abs(u) * 1.25 - .25) + .35 * wave(s, u, v), Bancales: (u, v, s) => Math.floor(Math.max(0, (v + .3 + .08 * wave(s, u * 2, 0)) * 4)) * .9,
};
export const FORMAS = Object.keys(F);
/** Terreno de una forma dada; la semilla cambia el dibujo. */
export function shape(forma, seed = 1, fuerza = 1) { const f = F[forma]; if (!f) return null; const out = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) out.push(clamp(Math.round(f(i / N * 2 - 1, j / N * 2 - 1, seed) * 100 * fuerza), MIN, MAX)); return normalizeRelief(out); }
