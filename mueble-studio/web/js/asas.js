// Dónde se agarra lo que se abre: la perilla, el tirador o, si no hay, el borde libre. Sin dependencias.
const HERRAJE = /tirador|herraje|pomo|metal|ranura/i;
/**
 * mallas: [{ n: nombre de la parte, P: posiciones con el origen en la bisagra o la guía }]. e: eje de giro; d: hacia dónde se desliza.
 * Devuelve los dos extremos del agarre [[x, y, z], [x, y, z]], iguales si es una perilla. Y hacia arriba.
 */
export function asa(mallas, { e, d, paso }) {
  const lejos = e ? (x, y, z) => { const k = x * e[0] + y * e[1] + z * e[2]; return Math.hypot(x - k * e[0], y - k * e[1], z - k * e[2]); } : (() => { const l = Math.hypot(...d) || 1; return (x, y, z) => (x * d[0] + y * d[1] + z * d[2]) / l; })();
  const mide = L => { let m = -Infinity; for (const { P } of L) for (let i = 0; i < P.length; i += 3) m = Math.max(m, lejos(P[i], P[i + 1], P[i + 2])); return m; };
  const caja = (L, min) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const { P } of L) for (let i = 0; i < P.length; i += 3) if (lejos(P[i], P[i + 1], P[i + 2]) >= min) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], P[i + j]); hi[j] = Math.max(hi[j], P[i + j]); } return [lo, hi]; };
  const M = mallas.filter(q => HERRAJE.test(q.n)), D = mide(mallas), Dm = M.length ? mide(M) : -Infinity, propio = e ? Dm > D * .45 : M.length > 0;
  let [lo, hi] = propio ? caja(M, e ? Dm - .07 : -Infinity) : caja(mallas, D - .03); const c = lo.map((v, i) => (v + hi[i]) / 2), t = lo.map((v, i) => hi[i] - v), k = t.indexOf(Math.max(...t));
  if (!propio) { // sin tirador: el centro del borde libre, un poco hacia dentro; en una puerta alta, a la altura de la mano
    if (e) { const q = c[0] * e[0] + c[1] * e[1] + c[2] * e[2], r = c.map((v, i) => v - q * e[i]), l = Math.hypot(...r) || 1; for (let i = 0; i < 3; i++) c[i] -= r[i] / l * Math.min(.05, l * .15); } if ((!e || Math.abs(e[1]) > .5) && t[1] > 1.5) c[1] = lo[1] + 1.02; return [c, c];
  }
  if (t[k] < .16 || paso && t[k] > 1.2) { if (paso && t[1] > 1.2) c[1] = lo[1] + 1.02; return [c, c]; } const a = [...c], b = [...c]; a[k] = lo[k] + .03; b[k] = hi[k] - .03; return [a, b];
}
/** Distancia de un rayo (ojo, dirección unitaria) al agarre, y el punto del agarre más cercano a él. */
export function apunta(o, u, [a, b]) {
  let m = [Infinity, a, 0]; for (let i = 0; i <= 8; i++) { const q = a.map((v, j) => v + (b[j] - v) * i / 8), w = q.map((v, j) => v - o[j]), t = w[0] * u[0] + w[1] * u[1] + w[2] * u[2]; if (t <= 0) continue; const s = Math.hypot(...w.map((v, j) => v - u[j] * t)); if (s < m[0]) m = [s, q, t]; } return m;
}
export const NOMBRES = { puerta: 'puerta', porton: 'portón', verja: 'puerta', rastrillo: 'rastrillo', corredera: 'corredera', cajon: 'cajón', armario: 'puerta', nevera: 'nevera', electro: 'puerta', tapa: 'tapa', ventana: 'ventana' };
