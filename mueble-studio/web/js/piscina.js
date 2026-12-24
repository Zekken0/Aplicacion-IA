// Piscinas y estanques sin agua: el vaso hundido en el terreno, su borde y el agujero que abren en el suelo.
// La base del vaso está en z = 0 y el suelo queda a la altura de la profundidad; al colocarlos se hunden solos.
import { box as B, skin, prism, loft } from './solids.js';

const seq = n => Array.from({ length: n }, (_, i) => i), TAU = Math.PI * 2, rnd = s => { let a = s; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
export const FORMAS = ['Rectangular', 'Ovalada', 'Redondeada', 'Riñón', 'En L'], BAJADAS = ['Escalera de mano', 'Escalones', 'Ninguna'];
/** Contorno en sentido antihorario y un punto desde el que se ve entero. El primer vértice es el entrante, si lo hay. */
export function planta(forma, w, d, n = 48) {
  const a = w / 2, b = d / 2, polar = (r, desde = 0) => { const P = seq(n).map(i => { const t = desde + i / n * TAU; return [r(t) * Math.cos(t), r(t) * Math.sin(t)]; }), X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), f = ([x, y]) => [((x - x0) / (x1 - x0) - .5) * w, ((y - y0) / (y1 - y0) - .5) * d]; return { P: P.map(f), c: f([0, 0]) }; };
  if (forma === 'Rectangular') return { P: [[-a, -b], [a, -b], [a, b], [-a, b]], c: [0, 0] };
  if (forma === 'En L') return { P: [[0, 0], [0, b], [-a, b], [-a, -b], [a, -b], [a, 0]], c: [-a / 2, -b / 2] };
  if (forma === 'Redondeada') { const r = Math.min(a, b) * .6, k = Math.max(2, Math.round(n / 8)); return { P: [[a - r, -b + r, -90], [a - r, b - r, 0], [-a + r, b - r, 90], [-a + r, -b + r, 180]].flatMap(([x, y, g]) => seq(k + 1).map(i => { const t = (g + i / k * 90) / 360 * TAU; return [x + r * Math.cos(t), y + r * Math.sin(t)]; })), c: [0, 0] }; }
  if (forma === 'Riñón') return polar(t => { const e = Math.atan2(Math.sin(t - TAU / 4), Math.cos(t - TAU / 4)); return (1 + .55 * Math.abs(Math.cos(t))) * (1 - .3 * Math.exp(-e * e / .5)); }, TAU / 4);
  if (forma === 'Natural') return polar(t => 1 + .07 * Math.sin(2 * t + 1) + .045 * Math.sin(3 * t + 2)); return polar(() => 1);
}
/** El mismo contorno metido hacia dentro una distancia. */
export function meter(P, e) {
  const n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = Math.hypot(p[0] - a[0], p[1] - a[1]), v = Math.hypot(b[0] - p[0], b[1] - p[1]), n1 = [-(p[1] - a[1]) / u, (p[0] - a[0]) / u], n2 = [-(b[1] - p[1]) / v, (b[0] - p[0]) / v], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [p[0] + (n1[0] + n2[0]) * e / k, p[1] + (n1[1] + n2[1]) * e / k]; });
}
const alza = (P, z) => P.map(([x, y]) => [x, y, typeof z === 'function' ? z(x, y) : z]), FONDO = .14;
/** Ancho del borde: menor en las piscinas muy pequeñas. */
const canto = p => Math.min(.34, Math.min(p.w, p.d) * (p.forma === 'En L' ? .11 : .22)), muro = p => canto(p) * .82;
/** Reborde de una pieza que rodea el contorno, en dos mitades. */
function reborde(P, e, z0, z1) { const I = meter(P, e), n = P.length, h = n >> 1, s = i => { const p = P[i % n], q = I[i % n]; return [[...p, z0], [...q, z0], [...q, z1], [...p, z1]]; }; return [skin(seq(h + 1).map(s).reverse()), skin(seq(n - h + 1).map(i => s(h + i)).reverse())]; }
/** Escalones pegados al lado izquierdo, de la profundidad al borde. */
function escalones(p) {
  const { P } = planta(p.forma, p.w, p.d), I = meter(P, muro(p)), n = Math.max(3, Math.round(p.h / .3)), y0 = p.forma === 'En L' ? -p.d / 4 : 0, a = Math.min(.7, p.d * (p.forma === 'En L' ? .14 : .22)), en = y => { let x = 1e9; I.forEach((q, i) => { const r = I[(i + 1) % I.length]; if ((q[1] - y) * (r[1] - y) <= 0 && q[1] !== r[1]) x = Math.min(x, q[0] + (r[0] - q[0]) * (y - q[1]) / (r[1] - q[1])); }); return x; }, x = Math.max(en(y0 - a), en(y0 + a));
  return seq(n - 1).map(i => { const l = .16 + (i + 1) * .3; return B(l, 2 * a, (p.h - .06) * (n - 1 - i) / n, x - .16 + l / 2, y0, .06); });
}
export function vasoPiscina(p) {
  const { P } = planta(p.forma, p.w, p.d), h = p.h, A = meter(P, canto(p) * .18), I = meter(P, muro(p)), X = I.map(q => q[0]), x0 = Math.min(...X), x1 = Math.max(...X), suelo = x => p.pendiente ? FONDO + h * .42 * (x1 - x) / (x1 - x0) : FONDO;
  const out = { borde: reborde(P, canto(p), h - .02, h + .05), vaso: [skin([alza(A, 0), alza(A, h), alza(I, h), alza(I, x => suelo(x))])] };
  if (p.baja === 'Escalones') out.vaso.push(...escalones(p));
  if (p.baja === 'Escalera de mano') { // en el lado derecho
    const y0 = p.forma === 'En L' ? -p.d / 4 : 0, x = Math.max(...P.map(q => q[0])), r = .022, tubo = (L, y) => skin(L.map(([a, z], i) => { const u = L[Math.max(0, i - 1)], v = L[Math.min(L.length - 1, i + 1)], g = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = -(v[1] - u[1]) / g, nz = (v[0] - u[0]) / g; return seq(10).map(k => { const c = Math.cos(k / 10 * TAU) * r, s = Math.sin(k / 10 * TAU) * r; return [a + nx * c, y - s, z + nz * c]; }); }));
    const arco = [[x - .16, h + .03], ...seq(9).map(i => { const t = i / 8 * Math.PI; return [x - .32 + .16 * Math.cos(t), h + .5 + .16 * Math.sin(t)]; }), [x - .48, h * .3]]; out.escalera = [...[-.25, .25].map(s => tubo(arco, y0 + s)), ...seq(Math.max(2, Math.floor(h * .7 / .28))).map(i => B(.1, .5, .03, x - .48, y0, h - .3 - i * .28))];
  }
  return out;
}
export function vasoEstanque(p) {
  const { P } = planta('Natural', p.w, p.d), m = Math.min(p.w, p.d), r = rnd(5), n = Math.max(10, Math.round((p.w + p.d) * 2.7)), h = p.h, L = meter(P, .17), len = L.map((q, i) => Math.hypot(L[(i + 1) % L.length][0] - q[0], L[(i + 1) % L.length][1] - q[1])), T = len.reduce((a, b) => a + b);
  const en = s => { let i = 0; while (s > len[i] && i < len.length - 1) s -= len[i++]; const a = L[i], b = L[(i + 1) % L.length], t = s / len[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  return { vaso: [skin([alza(meter(P, .1), 0), alza(meter(P, .1), h + .01), alza(meter(P, .28), h + .01), alza(meter(P, .28 + m * .06), h * .55), alza(meter(P, .28 + m * .15), .1)])], piedras: seq(n).map(i => { const [x, y] = en(T * i / n), q = .115 + r() * .035, z = .2 * (i % 3 ? .75 : 1); return loft([[x, y, h - .1, .15, .15, .8], [x, y, h + z * .7, q, q, .8], [x, y, h + z, .06, .06, 1]], 10); }) };
}
/** Agujero que abre en el terreno, en coordenadas de la pieza: contorno y punto interior. */
export const hoyo = (type, p, n = 48) => { const { P, c } = planta(type === 'piscina' ? p.forma : 'Natural', p.w, p.d, n); return { P: meter(P, type === 'piscina' ? canto(p) / 2 : .17), c }; };
/** Volúmenes convexos: paredes, fondo y escalones. */
export function choqueVaso(type, p) {
  const { P, c } = planta(type === 'piscina' ? p.forma : 'Natural', p.w, p.d, 16), I = meter(P, muro(p)), n = P.length; return seq(n).flatMap(i => { const k = (i + 1) % n; return [prism([P[i], P[k], I[k], I[i]], p.h), prism([c, I[i], I[k]], FONDO)]; }).concat(type === 'piscina' && p.baja === 'Escalones' ? escalones(p) : []);
}
/** Agujeros de un terreno en coordenadas de la parcela: { P, c, caja }. Si dos se cruzan queda el primero. */
export function hoyos(p, def, n = 48) {
  const out = []; for (const it of p.yard) if (def[it.type].hundido) { const { P, c } = hoyo(it.type, it.p, n), a = it.rot * Math.PI / 180, f = ([x, y]) => [it.x + x * Math.cos(a) - y * Math.sin(a), it.y + x * Math.sin(a) + y * Math.cos(a)], Q = P.map(f), X = Q.map(q => q[0]), Y = Q.map(q => q[1]), caja = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; if (!out.some(o => o.caja[0] < caja[2] && caja[0] < o.caja[2] && o.caja[1] < caja[3] && caja[1] < o.caja[3])) out.push({ P: Q, c: f(c), caja }); } return out;
}
/** Suelo que falta entre un agujero y su caja, en piezas convexas de altura h. */
export function relleno({ P, c, caja: [x0, y0, x1, y1] }, h, z) {
  const fuera = ([x, y]) => { const u = x - c[0], v = y - c[1], t = Math.min(u > 1e-9 ? (x1 - c[0]) / u : u < -1e-9 ? (x0 - c[0]) / u : 1e9, v > 1e-9 ? (y1 - c[1]) / v : v < -1e-9 ? (y0 - c[1]) / v : 1e9); return [c[0] + u * t, c[1] + v * t]; }, E = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ang = q => Math.atan2(q[1] - c[1], q[0] - c[0]);
  return P.map((a, i) => { const b = P[(i + 1) % P.length], A = fuera(a), D = fuera(b), g = ang(a), w = (ang(b) - g + 2 * TAU) % TAU, C = E.filter(e => { const t = (ang(e) - g + 2 * TAU) % TAU; return t > 1e-6 && t < w - 1e-6; }).sort((p, q) => (ang(p) - g + 2 * TAU) % TAU - (ang(q) - g + 2 * TAU) % TAU); const L = [a, A, ...C, D, b]; return L.filter((q, j) => { const r = L[(j + 1) % L.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > .004; }); }).filter(L => L.length > 2).map(L => prism(L, h, [0, 0, z]));
}
