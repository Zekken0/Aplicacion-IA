// Contornos de puertas y ventanas. `mitad` da la mitad derecha, de abajo arriba, dentro de un rectángulo w × h con el pie en z = 0.
import { poly } from './solids.js';
const seq = n => Array.from({ length: n }, (_, i) => i), RAD = Math.PI / 180;
export const mitad = (forma, w, h) => {
  const a = w / 2, sube = (n, f) => seq(n + 1).map(i => f(i / n));
  if (forma === 'arco') { const r = Math.min(a, h * .75); return [[a, 0], ...sube(8, t => [a * Math.cos(t * 90 * RAD), h - r + r * Math.sin(t * 90 * RAD)])]; }
  if (forma === 'punta') { const r = Math.min(w * .866, h * .7); return [[a, 0], ...sube(8, t => [w * Math.cos(t * 60 * RAD) - a, h - r + r * Math.sin(t * 60 * RAD) / Math.sin(60 * RAD)])]; }
  if (forma === 'redonda') return sube(14, t => [a * Math.sin(t * Math.PI), h / 2 - h / 2 * Math.cos(t * Math.PI)]);
  if (forma === 'hexagono') return [[a * .56, 0], [a, h / 2], [a * .56, h], [0, h]];
  if (forma === 'octogono') { const c = Math.min(a * .55, h * .2); return [[a - c, 0], [a, c], [a, h - c], [a - c, h], [0, h]]; }
  if (forma === 'trapecio') return [[a, 0], [a * .72, h], [0, h]];
  return [[a, 0], [a, h], [0, h]];
};
const espejo = L => L.map(([x, z]) => [-x, z]), area = P => P.reduce((s, [x, y], i) => { const q = P[(i + 1) % P.length]; return s + x * q[1] - q[0] * y; }, 0);
const limpia = P => P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
/** En sentido antihorario y sin puntos repetidos. */
export const orden = P => { const Q = limpia(P); return area(Q) < 0 ? Q.reverse() : Q; };
export const mueve = (P, x, z) => P.map(([a, b]) => [a + x, b + z]);
/** Contorno completo. */
export const contorno = (forma, w, h, z = 0) => { const M = mitad(forma, w, h); return orden(mueve([...M, ...espejo(M).reverse()], 0, z)); };
/** Lo que falta al rectángulo para tener esa forma: polígonos en las esquinas, con un pequeño solape. */
export function esquinas(forma, w, h, z = 0, e = .002) {
  if (forma === 'recta') return []; const M = mitad(forma, w, h), a = w / 2, k = M.reduce((b, p, i) => p[0] > M[b][0] + 1e-6 ? i : b, 0); let j = k; while (j + 1 < M.length && M[j + 1][0] > a - 1e-6) j++; const out = [];
  const T = [...M.slice(j), [M.at(-1)[0], h + e], [a + e, h + e], [a + e, M[j][1]]], B = [[a + e, M[k][1]], [a + e, -e], [M[0][0], -e], ...M.slice(0, k + 1)];
  if (Math.abs(area(T)) > .004) out.push(T); if (k > 0 && Math.abs(area(B)) > .004) out.push(B); return out.flatMap(P => [orden(mueve(P, 0, z)), orden(mueve(espejo(P), 0, z))]);
}
/** Marco de grueso f, por dentro del contorno o por fuera si es negativo. `pie`: también cierra por abajo. */
export function aro(forma, w, h, z, f, d, y0, pie = false) {
  const b = pie ? f : 0, O = mitad(forma, w, h), I = mitad(forma, w - 2 * f, h - f - b).map(([x, y]) => [x, y + b]); const X = pie ? [[-.002, 0], ...O.slice(O[0][0] < 1e-6 ? 1 : 0)] : [...O], Y = pie ? [[-.002, b], ...I.slice(I[0][0] < 1e-6 ? 1 : 0)] : [...I];
  X[X.length - 1] = [-.002, h]; Y[Y.length - 1] = [-.002, h - f]; const P = [...X, ...Y.reverse()]; return [P, espejo(P)].map(q => poly(orden(mueve(q, 0, z)), d, y0));
}
/** Parte de un contorno a un lado de una altura: por debajo, o por encima si `arriba`. */
export const corta = (P, z, arriba = false) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], a = arriba ? p[1] >= z : p[1] <= z, b = arriba ? q[1] >= z : q[1] <= z; return [...(a ? [p] : []), ...(a !== b ? [[p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]), z]] : [])]; });
/** Medio ancho del contorno a una altura. */
export function ancho(forma, w, h, z) { const M = mitad(forma, w, h); for (let i = 0; i + 1 < M.length; i++) { const [a, b] = M[i], [c, d] = M[i + 1]; if (z >= b - 1e-9 && z <= d + 1e-9 && d > b) return a + (c - a) * (z - b) / (d - b); } return z <= M[0][1] ? M[0][0] : 0; }
/** Altura del contorno a una distancia del centro: [desde, hasta]. */
export function alto(forma, w, h, x) { const M = mitad(forma, w, h); x = Math.abs(x); let lo = h, hi = 0; for (let i = 0; i <= 60; i++) { const z = h * i / 60; if (ancho(forma, w, h, z) >= x) { lo = Math.min(lo, z); hi = Math.max(hi, z); } } return M[0][0] >= x ? [0, hi] : [lo, hi]; }
