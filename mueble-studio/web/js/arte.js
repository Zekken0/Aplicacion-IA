// Cuadros con obras reales de dominio público, esculturas, figuras y otros objetos que dan vida a una casa.
// Las obras son del Art Institute of Chicago (CC0) y van juntas en img/arte.jpg, en una cuadrícula de 4 × 4.
import { registra } from './luces.js';
import { CASA, D, sel, bool, seq, int } from './casa.js';
import { malla, medida, modelo, puntos } from './objetos.js';
import { box as B, skin, loft, lathe, cyl, rodX, rodZ, disc, poly, prism, ringPoints } from './solids.js';

// [título, proporción ancho/alto, color medio]
export const OBRAS = [['Nenúfares · Monet', 1.043, '#6f7f95'], ['El estanque de los nenúfares · Monet', 1.126, '#7a6a5c'], ['El dormitorio · Van Gogh', 1.282, '#9a9a72'], ['La gran ola · Hokusai', 1.469, '#b7b09c'], ['Cesta de manzanas · Cézanne', 1.256, '#8d7a5d'], ['Crisantemos · Renoir', 1.204, '#8f6f55'], ['Magnolias · Heade', 1.637, '#4c4a38'], ['Vista del Cotopaxi · Church', 1.513, '#7c7a68'], ['El golfo de Salerno · Wright', 1.43, '#a07a4d'], ['Dos hermanas · Renoir', .804, '#6e7480'], ['Calle de París · Caillebotte', 1.291, '#8b8a80'], ['Paseo en el acantilado · Monet', 1.253, '#8fa0a0'], ['Almiares · Monet', 1.701, '#a08f86'], ['Arroyo de montaña · Bierstadt', .812, '#463d2c'], ['Autorretrato · Van Gogh', .782, '#6f5f4c'], ['Pájaro y flor · Hiroshige', .71, '#b9b48e']];
const TITULOS = OBRAS.map(o => o[0]), RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;
export const MARCOS = ['Clásico dorado', 'Moderno', 'Con paspartú', 'Flotante', 'Rústico', 'Ovalado'];

/** Lienzo con una obra, recortada para llenar w × h sin deformarse. parte: [desde, hasta] del ancho, para trípticos. */
function lienzo(n, w, h, { x = 0, z = 0, y = 0, g = .008, parte = [0, 1], oval = false } = {}) {
  const propia = typeof n === 'object', [, r, tono] = propia ? [0, n.ar || 1, '#888888'] : OBRAS[n], a = w / (parte[1] - parte[0]) / h, ku = Math.min(1, a / r), kv = Math.min(1, r / a), [col, fila, lado] = propia ? [0, 0, 1] : [n % 4, Math.floor(n / 4), 4], U = t => (col + .5 + (lerp(parte[0], parte[1], t) - .5) * ku * .994) / lado, V = t => 1 - (fila + .5 - (t - .5) * kv * .994) / lado;
  const N = oval ? 28 : 1, rings = seq(N + 1).map(i => { const t = oval ? .5 - .5 * Math.cos(Math.PI * i / N) : i, k = oval ? Math.max(.012, Math.sin(Math.PI * i / N)) : 1; return { t, k }; });
  return { ...skin(rings.map(({ t, k }) => { const X = x + (t - .5) * w, z0 = z + h / 2 - k * h / 2, z1 = z + h / 2 + k * h / 2; return [[X, y, z0], [X, y + g, z0], [X, y + g, z1], [X, y, z1]]; })), uv: rings.map(({ t, k }) => [.5 - k / 2, .5 - k / 2, .5 + k / 2, .5 + k / 2].map(v => [U(t), V(v)])), tono, plana: { w, h, at: [x, y, z] } };
}
/** Con una imagen propia, la obra pasa a la parte `imagen`. */
const conImagen = (g, img) => { if (!img) return g; const { obra, ...o } = g; return { ...o, imagen: obra }; }, cual = (p, img) => img || TITULOS.indexOf(p.obra);
/** Cuatro listones a inglete con el perfil dado: [[hacia dentro, hacia delante], ...], en sentido antihorario. */
function listones(w, h, P, { x = 0, z = 0, y = 0 } = {}) {
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; return C.map((c, i) => { const d = C[(i + 1) % 4]; const u = [Math.sign(d[0] - c[0]) * 1e-4, Math.sign(d[1] - c[1]) * 1e-4]; return skin([c, d].map(([sx, sz], k) => P.map(([t, f]) => [x + sx * (w / 2 - t) + (k ? -u[0] : u[0]), y - f, z + h / 2 + sz * (h / 2 - t) + (k ? -u[1] : u[1])]))); }); // sin tocarse: cada listón es un sólido
}
/** Aro ovalado con el mismo perfil. */
const aro = (w, h, P, { x = 0, z = 0, y = 0 } = {}, n = 40) => { const R = seq(n + 1).map(i => { const a = 2 * Math.PI * i / n; return P.map(([t, f]) => [x + Math.cos(a) * (w / 2 - t), y - f, z + h / 2 + Math.sin(a) * (h / 2 - t)]); }); return [0, 1, 2, 3].map(k => skin(R.slice(k * n / 4, (k + 1) * n / 4 + 1))); };
/** Obra con su marco dentro de w × h, con la trasera en y. Devuelve { marco, paspartu, obra }. */
function enmarcada(n, w, h, d, tipo, at = {}, parte) {
  const { x = 0, z = 0, y = 0 } = at, m = Math.min(w, h), o = { marco: [], paspartu: [], obra: [] }, dentro = t => ({ x, z: z + t, y: y - d * .45, g: d * .3, parte });
  if (tipo === 'Clásico dorado' || tipo === 'Ovalado') {
    const t = Math.min(.085, m * .13), P = [[0, 0], [t, 0], [t, d * .5], [t * .82, d * .62], [t * .6, d * .55], [t * .42, d * .95], [t * .2, d], [0, d * .55]];
    if (tipo === 'Ovalado') { o.marco.push(...aro(w, h, P, { x, z, y })); o.obra.push(lienzo(n, w - 2 * t + .012, h - 2 * t + .012, { ...dentro(t - .006), oval: true })); return o; }
    o.marco.push(...listones(w, h, P, { x, z, y })); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.marco.push(loft([[0, 0, 0, t * .46, t * .46, 1], [0, 0, d * .5, t * .4, t * .4, 1], [0, 0, d * .72, t * .16, t * .16, 1]], 12, [x + sx * (w / 2 - t * .5), y - d * .28, z + h / 2 + sz * (h / 2 - t * .5)], [90, 0, 0])); // florones de las esquinas
    o.obra.push(lienzo(n, w - 2 * t + .006, h - 2 * t + .006, dentro(t - .003)));
  } else if (tipo === 'Flotante') {
    const t = Math.min(.012, m * .04), a = Math.min(.02, m * .05); o.marco.push(...listones(w, h, [[0, 0], [t, 0], [t, d], [0, d]], { x, z, y }), B(w - 2 * t + .002, d * .25, h - 2 * t + .002, x, y - d * .125, z + t - .001)); o.obra.push(lienzo(n, w - 2 * t - 2 * a, h - 2 * t - 2 * a, { x, z: z + t + a, y: y - d * .85, g: d * .59, parte }));
  } else {
    const t = tipo === 'Rústico' ? Math.min(.07, m * .12) : Math.min(.022, m * .05), P = tipo === 'Rústico' ? [[0, 0], [t, 0], [t, d * .7], [t * .85, d], [t * .1, d * .92], [0, d * .7]] : [[0, 0], [t, 0], [t, d], [0, d]]; o.marco.push(...listones(w, h, P, { x, z, y }));
    if (tipo === 'Con paspartú') { const W = w - 2 * t + .004, H = h - 2 * t + .004, k = m * .13; o.paspartu.push(...listones(W, H, [[0, d * .2], [k, d * .2], [k + .004, d * .46], [0, d * .5]], { x, z: z + t - .002, y })); o.obra.push(lienzo(n, W - 2 * k, H - 2 * k, { ...dentro(t + k - .002), y: y - d * .4, g: d * .25 })); }
    else o.obra.push(lienzo(n, w - 2 * t + .004, h - 2 * t + .004, { ...dentro(t - .002), y: y - d * .55, g: d * .35 }));
  }
  return o;
}
const suma = L => { const o = {}; for (const g of L) for (const k in g) if (g[k].length) (o[k] ||= []).push(...g[k]); return o; };
const MARCO = [['marco', 'Marco', 'laton'], ['paspartu', 'Paspartú', 'plastico', '#f3efe6'], ['obra', 'Obra', 'arte']], NEGROS = [['marco', 'Marco', 'negro'], ...MARCO.slice(1)], pared = (z, o = {}) => ({ z, thin: 1, ...o });
/** De qué se hace cada marco al elegirlo. */
export const VISTE_MARCO = { 'Clásico dorado': ['laton', '#c9a24a'], Moderno: ['negro', '#26282a'], 'Con paspartú': ['roble', '#b98a57'], Flotante: ['roble', '#8a5f40'], Rústico: ['pino', '#8a6a48'], Ovalado: ['laton', '#c9a24a'], Variados: ['negro', '#26282a'] };

D('pintura', 'Pintura enmarcada', 'Decoración', 'pared', [.95, .05, .75], MARCO, (p, img) => conImagen(enmarcada(cual(p, img), p.w, p.h, p.d, p.tipo, { y: p.d / 2 }), img), { lo: .25, hi: 2.6, params: [sel('obra', 'Obra', ...TITULOS), sel('tipo', 'Marco', ...MARCOS)], more: pared(1.25, { img: true }) });
D('lienzo', 'Lienzo sin marco', 'Decoración', 'pared', [1.1, .035, .8], [['obra', 'Obra', 'arte']], (p, img) => conImagen({ obra: [lienzo(cual(p, img), p.w, p.h, { y: -p.d / 2, g: p.d })] }, img), { lo: .25, hi: 2.6, params: [sel('obra', 'Obra', TITULOS[12], ...TITULOS.filter((_, i) => i !== 12))], more: pared(1.25, { img: true }) });
D('triptico', 'Tríptico', 'Decoración', 'pared', [1.7, .035, .8], [['obra', 'Obra', 'arte']], (p, img) => { const c = Math.round(p.paneles), g = p.w * .025, w = (p.w - g * (c - 1)) / c, n = cual(p, img); return conImagen({ obra: seq(c).map(i => { const x0 = i * (w + g); return lienzo(n, w, p.h, { x: -p.w / 2 + x0 + w / 2, y: -p.d / 2, g: p.d, parte: [x0 / p.w, (x0 + w) / p.w] }); }) }, img); }, { lo: .35, hi: 2, params: [sel('obra', 'Obra', TITULOS[3], ...TITULOS.filter((_, i) => i !== 3)), int('paneles', 'Paneles', 3, 2, 5)], more: pared(1.25, { img: true }) });
/** Reparto de la pared de cuadros, en fracciones: [x, z, ancho, alto, obra]. */
const REPARTOS = {
  Mezcla: [[0, .42, .4, .58, 0], [0, 0, .22, .39, 14], [.235, 0, .165, .39, 15], [.42, .56, .27, .44, 3], [.42, 0, .27, .53, 9], [.71, .3, .29, .7, 13], [.71, 0, .29, .27, 12]],
  Cuadrícula: seq(6).map(i => [(i % 3) * .345, i < 3 ? .53 : 0, .31, .47, [0, 4, 11, 3, 5, 7][i]]),
  Fila: seq(4).map(i => [i * .26, 0, .22, 1, [15, 9, 14, 13][i]]),
  'Junto a la escalera': seq(5).map(i => [i * .2, i * .165, .175, .34, [14, 0, 15, 9, 13][i]]),
};
D('galeria', 'Pared de cuadros', 'Decoración', 'pared', [2, .035, 1.25], NEGROS, p => suma(REPARTOS[p.reparto].map(([x, z, w, h, n], i) => enmarcada((n + Math.round(p.serie) - 1) % 16, w * p.w, h * p.h, p.d, p.tipo === 'Variados' ? MARCOS[[2, 1, 2, 0, 1, 3, 1][i % 7]] : p.tipo, { x: (x + w / 2 - .5) * p.w, z: z * p.h, y: p.d / 2 }))), { lo: .5, hi: 2, params: [sel('reparto', 'Reparto', ...Object.keys(REPARTOS)), sel('tipo', 'Marcos', 'Variados', ...MARCOS.slice(0, 5)), int('serie', 'Serie', 1, 1, 16)], more: pared(1) });
D('retratos', 'Marcos de mesa', 'Decoración', 'encima', [.42, .16, .26], MARCO, p => { const { w, d, h } = p, gira = (g, a, x, y) => Object.fromEntries(Object.entries(g).map(([k, L]) => [k, L.map(s => ({ ...s, skin: s.skin.map(r => r.map(([u, v, z]) => { const c = Math.cos(a), t = Math.sin(a); return [x + u * c - v * t, y + u * t + v * c, z]; })) }))])); return suma([gira(enmarcada(9, w * .42, h, .016, 'Moderno'), .18, -w * .25, d * .16), gira(enmarcada(5, w * .4, h * .66, .016, 'Con paspartú'), -.12, w * .27, d * .05), gira(enmarcada(3, w * .3, h * .5, .016, 'Moderno'), .05, .01 * w, -d * .3)]); }, { lo: .6, hi: 1.6 });
D('espejosol', 'Espejo de sol', 'Decoración', 'pared', [.8, .05, .8], [['rayos', 'Rayos', 'laton'], ['espejo', 'Espejo', 'espejo']], p => {
  const R = p.w / 2, d = p.d, n = 24, r = R * .42, y = d / 2, rayos = seq(n).map(i => { const a = 2 * Math.PI * i / n, L = i % 2 ? R * .82 : R * .999, c = Math.cos(a), s = Math.sin(a), q = (t, u) => [c * t - s * u, s * t + c * u + R]; const F = (t, u, f) => { const [X, Z] = q(t, u); return [X, y - f, Z]; }; return skin([[F(r * .9, -.016 * R * 2, d * .2), F(r * .9, .016 * R * 2, d * .2), F(r * .9, .016 * R * 2, d * .55), F(r * .9, -.016 * R * 2, d * .55)], [F(L, -.003, d * .3), F(L, .003, d * .3), F(L, .003, d * .4), F(L, -.003, d * .4)]].map(g => [g[1], g[0], g[3], g[2]])); });
  return { rayos: [...rayos, loft([[0, 0, 0, r * 1.02, r * 1.02, 1], [0, 0, d * .8, r * 1.02, r * 1.02, 1], [0, 0, d, r * .94, r * .94, 1]], 48, [0, y, R], [90, 0, 0])], espejo: [loft([[0, 0, d * .8, r * .9, r * .9, 1], [0, 0, d, r * .9, r * .9, 1]], 48, [0, y - .0008, R], [90, 0, 0])] };
}, { lo: .5, hi: 1.8, size: p => [p.w, p.d + .0008, p.w], more: pared(1.2) });
D('macrame', 'Tapiz de macramé', 'Decoración', 'pared', [.8, .04, 1.1], [['cuerda', 'Cuerda', 'lana', '#e9dfcb'], ['palo', 'Palo', 'pino']], p => {
  const { w, d, h } = p, n = Math.max(9, Math.round(w / .045)) | 1, top = h - .03, W = w * .86, x = i => -W / 2 + W * i / (n - 1), pico = i => h * (.42 + .4 * Math.abs(i / (n - 1) - .5) * 2), r = W / n * .34; const S = [];
  for (const i of seq(n)) { const z0 = r * 1.1 + h * .26 * Math.abs(i / (n - 1) - .5) * 2, z1 = pico(i), zig = (i % 2 ? 1 : -1) * W / n * .42; S.push(tubo([[x(i), 0, top, r], [x(i) + zig * .6, -d * .12, lerp(top, z1, .33), r], [x(i) - zig * .6, d * .06, lerp(top, z1, .66), r], [x(i), 0, z1, r], [x(i), 0, z0, r * 1.15]], 5, { suave: 1 })); if (i && i < n - 1) S.push(bola(x(i), -d * .1, z1, r * 1.9, r * 1.9, r * 2.2, 8)); }
  return { cuerda: S, palo: [rodX(w, .013, 0, 0, h - .013)] };
}, { lo: .5, hi: 1.8, more: pared(1.05) });
D('platos', 'Platos de pared', 'Decoración', 'pared', [1, .04, .8], [['platos', 'Platos', 'ceramica', '#f1ece0'], ['borde', 'Borde', 'ceramica', '#2f5f8a']], p => {
  const { w, d, h } = p, m = Math.min(w, h * 1.25) * .95, L = [[-.27, 0, .23], [.12, .2, .2], [.36, .52, .14], [-.02, .68, .17], [-.35, .76, .15], [.3, .84, .16]], P = [], O = []; for (const [x, z, r0] of L) { const r = r0 * m, X = Math.max(-w / 2 + r, Math.min(w / 2 - r, x * w)), Z = Math.max(r, Math.min(h - r, z * h)); O.push(loft([[0, 0, 0, r * .55, r * .55, 1], [0, 0, d * .8, r, r, 1], [0, 0, d * .92, r * .98, r * .98, 1], [0, 0, d * .55, r * .72, r * .72, 1]], 40, [X, d / 2, Z], [90, 0, 0])); P.push(loft([[0, 0, d * .5, r * .75, r * .75, 1], [0, 0, d * .66, r * .74, r * .74, 1], [0, 0, d * .62, r * .5, r * .5, 1]], 36, [X, d / 2, Z], [90, 0, 0])); }
  return { platos: P, borde: O };
}, { lo: .5, hi: 1.8, more: pared(1.2) });

// ================================================================ modelado de figuras
const V = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), menos = (a, b) => a.map((v, i) => v - b[i]), por = (a, k) => a.map(v => v * k), cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], largo = a => Math.hypot(...a) || 1e-9, uno = a => por(a, 1 / largo(a)), punto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** Tubo orgánico por puntos [x, y, z, radio, radio2?], con las puntas redondeadas y el recorrido suavizado. */
export function tubo(P, n = 12, { suave = 2, puntas = true, plano = 1 } = {}) {
  let Q = P.map(p => [...p.slice(0, 4), p[4] ?? p[3] * plano]); for (let k = 0; k < suave && Q.length > 2; k++) { const R = [Q[0]]; for (let i = 0; i + 1 < Q.length; i++) { const m = (t) => Q[i].map((v, j) => lerp(v, Q[i + 1][j], t)); if (i) R.push(m(.25)); if (i + 2 < Q.length) R.push(m(.75)); } R.push(Q.at(-1)); Q = R; }
  const T = Q.map((_, i) => uno(menos(Q[Math.min(Q.length - 1, i + 1)], Q[Math.max(0, i - 1)]).slice(0, 3))); let N = uno(cruz(Math.abs(T[0][0]) > .9 ? [0, 1, 0] : [1, 0, 0], T[0])); const R = [], anillo = (q, t, f = 1, av = 0) => { const Bn = cruz(t, N), c = V(q.slice(0, 3), t, av); R.push(seq(n).map(j => { const a = 2 * Math.PI * j / n; return c.map((v, k) => v + (Bn[k] * -Math.cos(a) * q[3] + N[k] * -Math.sin(a) * q[4]) * -f); })); };
  Q.forEach((q, i) => { N = uno(V(N, T[i], -punto(N, T[i]))); if (!i && puntas) { const r = Math.min(q[3], q[4]); anillo(q, T[i], .12, -r * .97); anillo(q, T[i], .62, -r * .76); } anillo(q, T[i]); if (i === Q.length - 1 && puntas) { const r = Math.min(q[3], q[4]); anillo(q, T[i], .62, r * .76); anillo(q, T[i], .12, r * .97); } });
  return skin(R);
}
/** Elipsoide; `tilt` lo inclina alrededor de X, en grados. */
export function bola(x, y, z, rx, ry = rx, rz = rx, n = 16, tilt = 0) {
  const m = Math.max(5, Math.round(n * .55)), c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD); return skin(seq(m + 1).map(i => { const t = Math.PI * (.04 + .92 * i / m), k = Math.sin(t), h = -Math.cos(t) * rz; return seq(n).map(j => { const a = 2 * Math.PI * j / n, u = Math.cos(a) * rx * k, v = Math.sin(a) * ry * k; return [x + u, y + v * c - h * s, z + v * s + h * c]; }); }));
}
export const aSkin = o => o.skin || o.t === 'malla3' ? o : skin((o.rings).map(r => ringPoints(r, o.n).map(q => V(q, o.at))));
/** Ajusta lo modelado a la caja pedida sin deformarlo más de un 12 %, apoyado en el suelo. */
function encaja(g, w, d, h) {
  const G = Object.fromEntries(Object.entries(g).map(([k, L]) => [k, L.map(aSkin)])), P = Object.values(G).flat().flatMap(o => o.skin ? o.skin.flat() : puntos(o)), lo = [0, 1, 2].map(i => Math.min(...P.map(v => v[i]))), hi = [0, 1, 2].map(i => Math.max(...P.map(v => v[i]))), k0 = [w, d, h].map((v, i) => v / (hi[i] - lo[i])), k1 = Math.min(...k0) * 1.12, k = k0.map(v => Math.min(v, k1)), c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]];
  let n = 0; for (const L of Object.values(G)) for (const o of L) { const j = n++ % 23 - 11, t = [j * 2.3e-5, (j * 7 % 23) * 1.9e-5, 0]; if (o.skin) o.skin = o.skin.map(r => r.map(v => v.map((q, i) => (q - c[i]) * k[i] * .9985 + t[i]))); else { o.esc = o.esc.map((v, i) => v * k[i] * .9985); o.at = o.at.map((q, i) => (q - c[i]) * k[i] * .9985 + t[i]); } } return G; // unas décimas de milímetro para que nada coincida justo
}
const peana = (r, h, z = 0, cuadrada = false) => cuadrada ? skin([[1, 0], [1, .8], [.93, 1]].map(([k, t]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * r * k, b * r * k, z + h * t]))) : lathe([[r, z], [r, z + h * .35], [r * .86, z + h * .5], [r * .9, z + h * .8], [r * .8, z + h]], 0, 0, 1, 28);
/** Las figuras tal como se modelan, antes de fundirlas (tools/objetos.py). */
export const CRUDAS = {};
const F = (id, name, size, slots, build, o = {}) => (CRUDAS[id] = build) && D(id, name, 'Figuras', o.suelo ? 'suelo' : 'encima', size, slots, p => encaja(lisa(id, build(p)), p.w, p.d, p.h), { lo: .5, hi: 2.5, ...o });
/** La figura modelada por piezas se cambia por su versión fundida, en el mismo sitio y con el mismo tamaño. */
function lisa(id, g) {
  const k = `fig_${id}`; if (!FUNDIDAS.has(k)) return g; const P = g.figura.map(aSkin).flatMap(o => o.skin.flat()), lo = [0, 1, 2].map(i => Math.min(...P.map(v => v[i]))), hi = [0, 1, 2].map(i => Math.max(...P.map(v => v[i])));
  return { ...g, figura: [malla(k, 0, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])] };
}
const FUNDIDAS = new Set(['bailarina', 'meditador', 'pensativo', 'pareja'].map(k => 'fig_' + k));
const BRONCE = ['cobre', '#7a5a38'], MARMOL = ['marmol', '#f1ede6'], una = (label, m) => [['figura', label, ...m], ['base', 'Peana', 'negro']];

/** Persona estilizada a partir de sus articulaciones. z arriba, mira a -Y, altura cercana a 1. */
function persona({ cad = [0, 0, .5], pecho = [0, 0, .74], cabeza = [0, -.01, .93], pies, manos, rodillas, codos, r = 1, pelo = false }) {
  const s = .085 * r, L = []; L.push(tubo([[...V(cad, [0, 0, -.02]), .075 * r, .062 * r], [...V(cad, [0, 0, .05]), .068 * r, .054 * r], [...cad.map((v, i) => lerp(v, pecho[i], .45)), .056 * r, .046 * r], [...V(pecho, [0, 0, -.03]), .078 * r, .055 * r], [...V(pecho, [0, 0, .035]), .07 * r, .046 * r]], 16));
  L.push(tubo([[...V(pecho, [0, 0, .03]), .032 * r], [...cabeza.map((v, i) => lerp(V(pecho, [0, 0, .05])[i], v, .45)), .026 * r], [...V(cabeza, [0, .008, -.03]), .028 * r]], 10), bola(...cabeza, .045 * r, .054 * r, .062 * r, 16)); if (pelo) L.push(bola(cabeza[0], cabeza[1] + .045 * r, cabeza[2] + .025 * r, .03 * r, .03 * r, .028 * r, 12));
  [-1, 1].forEach((k, i) => { L.push(tubo([[cad[0] + k * .04, cad[1], cad[2] - .01, .047 * r], [...rodillas[i], .031 * r], [...pies[i].map((v, j) => lerp(rodillas[i][j], v, .35)), .032 * r], [...pies[i], .017 * r]], 12)); L.push(tubo([[pies[i][0], pies[i][1] + .012, pies[i][2], .018 * r], [pies[i][0], pies[i][1] - .05, pies[i][2] - .008, .014 * r]], 8, { plano: .7 })); L.push(tubo([[pecho[0] + k * s * .86, pecho[1], pecho[2] + .028, .03 * r], [...codos[i], .021 * r], [...manos[i], .013 * r]], 10), bola(...manos[i], .017 * r, .017 * r, .022 * r, 10)); }); return L;
}

F('bailarina', 'Bailarina', [.26, .18, .4], una('Figura', BRONCE), () => ({ base: [peana(.17, .05)], figura: [...persona({ cad: [0, 0, .6], pecho: [0, -.02, .83], cabeza: [.01, -.04, 1.03], pies: [[-.02, 0, .08], [.4, .12, .74]], rodillas: [[-.03, -.01, .34], [.22, .04, .66]], codos: [[-.17, -.05, .98], [.2, -.04, .88]], manos: [[-.09, -.07, 1.17], [.34, -.1, .95]], pelo: true, r: .95 }), lathe([[.05, .64], [.2, .575], [.215, .585], [.07, .67]], 0, 0, .9, 30)] }));
F('meditador', 'Figura en meditación', [.26, .18, .32], una('Figura', ['hormigon', '#8e8a82']), () => ({ base: [peana(.22, .05)], figura: [...persona({ cad: [0, 0, .13], pecho: [0, 0, .38], cabeza: [0, -.01, .58], pies: [[.085, -.135, .075], [-.095, -.152, .108]], rodillas: [[-.2, -.08, .103], [.203, -.076, .099]], codos: [[-.16, -.01, .25], [.16, -.01, .25]], manos: [[-.043, -.12, .172], [.041, -.123, .177]], pelo: true, r: 1.15 }), bola(.002, .003, .101, .171, .131, .056, 18)] }));
F('pensativo', 'Figura pensativa', [.2, .22, .34], una('Figura', BRONCE), () => ({ base: [peana(.17, .04, 0, true), skin([[1, .035], [.92, .2], [.8, .29]].map(([k, z]) => [[-.12, -.07], [.12, -.07], [.13, .15], [-.13, .14]].map(([a, b]) => [a * k, b * k, z])))], figura: persona({ cad: [0, .05, .34], pecho: [0, -.05, .55], cabeza: [0, -.13, .71], pies: [[-.06, -.13, .06], [.06, -.11, .06]], rodillas: [[-.07, -.17, .34], [.07, -.17, .35]], codos: [[-.08, -.17, .41], [.06, -.18, .42]], manos: [[.06, -.16, .43], [.01, -.18, .63]] }) }));
F('pareja', 'Abrazo abstracto', [.17, .12, .4], una('Escultura', ['marmol', '#efe9df']), () => ({ base: [peana(.13, .05, 0, true)], figura: [-1, 1].flatMap(s => [tubo([[s * .07, 0, .05, .055, .05], [s * .075, .01 * s, .3, .05, .045], [s * .05, 0, .5, .06, .05], [s * .045, 0, .66, .04, .036], [s * .035, 0, .75, .02]], 14), bola(s * .035, 0, .82, .045, .045, .058, 14), tubo([[s * .08, -.02 * s, .62, .024], [s * .02, -.075 * s, .53, .02], [-s * .08, -.06 * s, .52, .016]], 8)]) }));
const apoya = (L, z0) => { const m = Math.min(...L.flatMap(o => o.skin.flat()).map(v => v[2])); return L.map(o => ({ ...o, skin: o.skin.map(q => q.map(([x, y, z]) => [x, y, z - m + z0])) })); };
const FORMAS_ARTE = {
  Aro: () => [aroTubo(.26, .045, .36)], Ola: () => [tubo(seq(9).map(i => [Math.sin(i / 8 * Math.PI * 2) * .13, 0, .1 + i * .085, .035 + .03 * Math.sin(i / 8 * Math.PI), .07]), 14)],
  Nudo: () => trozos(seq(49).map(i => { const t = i / 48 * Math.PI * 2; return [(Math.sin(t) + 2 * Math.sin(2 * t)) * .085, Math.sin(3 * t) * .07, .38 + (Math.cos(t) - 2 * Math.cos(2 * t)) * .085, .038]; }), 6),
  Arcos: () => seq(3).map(i => tubo(seq(9).map(j => { const a = Math.PI * j / 8, r = .27 - i * .085; return [Math.cos(a) * r, i % 2 ? .03 : -.03, .08 + Math.sin(a) * r * 1.5, .034]; }), 10, { puntas: false })),
  Infinito: () => trozos(seq(41).map(i => { const t = i / 40 * Math.PI * 2, k = 1 + Math.sin(t) ** 2; return [Math.cos(t) / k * .3, Math.sin(t) * .045, .28 + Math.sin(t) * Math.cos(t) / k * .42, .034]; }), 5),
  'Piedras en equilibrio': () => [[0, 0, .1, .16, .13, .055], [.02, 0, .195, .125, .1, .045], [-.015, .005, .275, .095, .08, .04], [.01, 0, .345, .07, .06, .032], [0, 0, .4, .045, .04, .026]].map(q => bola(...q, 20)),
};
/** Tubo cerrado sobre sí mismo, en varias piezas. */
const trozos = (P, k) => seq(k).map(i => { const m = (P.length - 1) / k, a = Math.round(i * m), b = Math.round((i + 1) * m); return tubo(P.slice(a, b + 1), 12, { suave: 0, puntas: true }); }), aroTubo = (R, r, z) => { const n = 36; return skin(seq(n + 1).map(i => { const a = 2 * Math.PI * i / n - Math.PI / 2 + .02 * (i / n - .5); const q = r * (1 + .55 * Math.sin(a)); return seq(14).map(j => { const b = 2 * Math.PI * j / 14; return [Math.cos(a) * (R + q * Math.cos(b)), q * 1.2 * Math.sin(b), z + Math.sin(a) * (R + q * Math.cos(b))]; }); }).slice(0, n)); };
F('escultura', 'Escultura abstracta', [.3, .12, .4], [['figura', 'Escultura', 'laton'], ['base', 'Peana', 'marmol']], p => ({ base: [p.forma === 'Arcos' ? skin([0, .05].map(z => [[-.32, -.08], [.32, -.08], [.32, .08], [-.32, .08]].map(([a, b]) => [a, b, z]))) : peana(p.forma === 'Aro' ? .13 : .16, .05, 0, true)], figura: apoya(FORMAS_ARTE[p.forma](), .042) }), { params: [sel('forma', 'Forma', ...Object.keys(FORMAS_ARTE))] });

F('pedestal', 'Pedestal', [.34, .34, .95], [['pedestal', 'Pedestal', 'marmol']], p => ({ pedestal: p.tipo === 'Columna' ? [peana(.17, .06, 0, true), lathe([[.15, .055], [.15, .1], [.125, .13], [.12, .8], [.14, .84], [.15, .88]], 0, 0, 1, 32), peana(.17, .06, .87, true)] : p.tipo === 'Cubo' ? [skin([[.17, 0], [.17, .93]].map(([k, z]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * k, b * k, z])))] : [cyl(.17, .17, .93, 0, 0, 0, 40)] }), { suelo: true, params: [sel('tipo', 'Tipo', 'Columna', 'Cubo', 'Cilindro')], more: { top: p => p.h } });

// ================================================================ objetos
F('velero', 'Maqueta de velero', [.42, .11, .42], [['casco', 'Casco', 'nogal'], ['velas', 'Velas', 'lino', '#efe7d6'], ['palos', 'Palos', 'pino'], ['base', 'Soporte', 'nogal']], () => { const vela = (x0, x1, z0, z1, b = .02) => skin(seq(6).map(i => { const t = i / 5, z = lerp(z0, z1, t), a = x0, c = lerp(x1, x0 + .008, t), y = -b * Math.sin(Math.PI * t) - .004; return [[a, y, z], [c, y, z], [c, y + .004, z], [a, y + .004, z]]; })); return { casco: [skin(seq(9).map(i => { const t = i / 8, x = lerp(-.24, .24, t), k = Math.max(.06, Math.sin(Math.PI * Math.min(1, .16 + t * .8)) ** .7), z = .06 + .03 * (2 * t - 1) ** 2; return [[x, -.05 * k, z + .07], [x, -.042 * k, z + .03], [x, 0, z - .002], [x, .042 * k, z + .03], [x, .05 * k, z + .07]].reverse(); }))], palos: [rodZ(.44, .006, -.01, 0, .34), rodX(.24, .004, -.13, 0, .165)], velas: [vela(-.018, -.23, .175, .53), vela(.0, .2, .15, .47, -.02)], base: [B(.2, .07, .014, 0, 0, 0).at && skin([[0], [1]].map(([t]) => [[-.1, -.035], [.1, -.035], [.1, .035], [-.1, .035]].map(([a, b]) => [a, b, t * .014]))), ...[-.07, .07].map(x => skin([.012, .085].map(z => [[x - .006, -.028], [x + .006, -.028], [x + .006, .028], [x - .006, .028]].map(([a, b]) => [a, b, z]))))] }; });
F('globo', 'Globo terráqueo', [.3, .3, .42], [['mar', 'Mares', 'lacacolor', '#5f86a0'], ['tierra', 'Tierras', 'lacacolor', '#c9a86a'], ['soporte', 'Soporte', 'laton'], ['base', 'Base', 'nogal']], () => { const C = [0, 0, .27], R = .15, mancha = (la, lo, a, b) => { const p = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], e = uno([-p[1], p[0], 0]), n = cruz(p, e), P = (k, f) => seq(14).map(j => { const t = 2 * Math.PI * j / 14, w = 1 + .22 * Math.sin(3 * t + lo * 5) + .12 * Math.sin(5 * t + la * 9), v = uno(V(V(p, e, Math.cos(t) * a * w * f), n, Math.sin(t) * b * w * f)); return V(C, v, R * k); }); return skin([P(.985, 1), P(1.012, 1), P(1.014, .5), P(1.015, .05)]); }; return { mar: [bola(...C, R, R, R, 32)], tierra: [[.8, 0, .55, .3], [.75, 1.1, .6, .35], [.1, .3, .33, .5], [.65, 3.6, .45, .32], [-.25, 4.4, .28, .5], [-.45, 1.9, .3, .2], [.15, 1.6, .2, .16], [-1.35, 0, .5, .5], [1.2, 5.2, .25, .2]].map(q => mancha(...q)), soporte: [skin(seq(25).map(i => { const a = lerp(-112, 68, i / 24) * RAD; return [[.172, -.006], [.172, .006], [.162, .006], [.162, -.006]].map(([r, y]) => [Math.cos(a) * r, y, C[2] + Math.sin(a) * r]); })), cyl(.012, .012, .08, -.0, 0, .035, 14)], base: [lathe([[.11, 0], [.11, .015], [.07, .03], [.03, .045]], 0, 0, 1, 30)] }; });
F('relojmesa', 'Reloj de chimenea', [.3, .13, .34], [['caja', 'Caja', 'nogal'], ['esfera', 'Esfera', 'plastico', '#f4efe2'], ['agujas', 'Agujas', 'negro'], ['adornos', 'Adornos', 'laton']], () => { const fr = (o, y) => ({ ...o, skin: o.skin.map(r => r.map(([a, b, c]) => [a, y - c, b])) }), plano = (P, g, y) => skin([0, 1].map(k => P.map(([x, z]) => [x, y - k * g, z]))), arco = [...seq(13).map(i => { const a = Math.PI * i / 12; return [Math.cos(a) * .12, .2 + Math.sin(a) * .12]; }), [-.12, .03], [.12, .03]]; const C = [0, .2], disco = (r, g, y) => plano(seq(32).map(i => { const a = 2 * Math.PI * i / 32; return [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]; }), g, y), aguja = (a, l, w) => plano([[-w, -.01], [w, -.01], [w * .4, l], [-w * .4, l]].map(([x, z]) => [C[0] + x * Math.cos(a) + z * Math.sin(a), C[1] - x * Math.sin(a) + z * Math.cos(a)]), .002, -.0612); return { caja: [plano(arco, .1, .05), skin([[.15, .06, 0], [.15, .06, .02], [.135, .055, .032]].map(([a, b, z]) => [[-a, -b, z], [a, -b, z], [a, b, z], [-a, b, z]]))], adornos: [disco(.092, .008, -.049), ...[-1, 1].map(s => tubo([[s * .135, -.03, .03, .009], [s * .135, -.03, .2, .009]], 10)), bola(0, 0, .335, .018, .018, .022, 12)], esfera: [disco(.08, .004, -.0568)], agujas: [aguja(-1.05, .045, .004), aguja(.95, .064, .003), ...seq(12).map(i => { const a = i * 30 * RAD, r = .068; return plano([[-.002, r - .007], [.002, r - .007], [.002, r + .004], [-.002, r + .004]].map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), C[1] - x * Math.sin(a) + z * Math.cos(a)]), .0015, -.0606); })] }; });
F('ajedrez', 'Ajedrez', [.42, .42, .13], [['claras', 'Claras', 'pino', '#e2c79a'], ['oscuras', 'Oscuras', 'nogal', '#4a3020'], ['marco', 'Tablero', 'nogal']], () => { const c = .05, P = { p: [[.013, 0], [.013, .004], [.006, .012], [.005, .026], [.009, .029], [.005, .032], [.009, .038], [.002, .046]], t: [[.016, 0], [.016, .006], [.009, .014], [.009, .04], [.014, .044], [.014, .054], [.004, .055]], a: [[.016, 0], [.016, .006], [.007, .016], [.006, .044], [.011, .048], [.01, .06], [.002, .07]], q: [[.018, 0], [.018, .007], [.008, .018], [.007, .06], [.013, .064], [.015, .078], [.003, .086]], k: [[.018, 0], [.018, .007], [.009, .018], [.008, .066], [.014, .07], [.013, .084], [.004, .088], [.004, .1]] }, pieza = (t, x, y) => lathe(P[t].map(([r, z]) => [r, z + .0245]), x, y, 1, 10), X = i => (i - 3.5) * c, losa = (i, j) => skin([.018, .0245].map(z => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [X(i) + a * c * .4995, X(j) + b * c * .4995, z]))), fila = ['t', 'a', 'p', 'q', 'k', 'p', 'a', 't']; const casilla = k => seq(64).filter(i => (i % 8 + (i >> 3)) % 2 === k).map(i => losa(i % 8, i >> 3)); return { marco: [skin([[.21, 0], [.21, .016], [.205, .0185]].map(([k, z]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * k, b * k, z])))], claras: [...casilla(1), ...fila.map((t, i) => pieza(t, X(i), X(0))), ...[0, 1, 2, 5, 6, 7].map(i => pieza('p', X(i), X(1))), pieza('p', X(3), X(3)), pieza('p', X(4), X(3))], oscuras: [...casilla(0), ...fila.map((t, i) => pieza(t, X(i), X(7))), ...[0, 1, 2, 3, 6, 7].map(i => pieza('p', X(i), X(6))), pieza('p', X(4), X(4)), pieza('p', X(5), X(5))] }; });
F('relojarena', 'Reloj de arena', [.12, .12, .24], [['armazon', 'Armazón', 'nogal'], ['arena', 'Arena', 'lacacolor', '#d8b27a'], ['cristal', '', 'vidrio']], () => ({ armazon: [cyl(.06, .06, .014, 0, 0, 0, 28), cyl(.06, .06, .014, 0, 0, .226, 28), ...seq(3).map(i => cyl(.005, .005, .214, Math.cos(i * 2.094 + .5) * .05, Math.sin(i * 2.094 + .5) * .05, .013, 10))], arena: [lathe([[.034, .017], [.036, .035], [.012, .062], [.002, .07]], 0, 0, 1, 20), lathe([[.0035, .124], [.02, .146], [.03, .162], [.026, .163]], 0, 0, 1, 20)], cristal: [lathe([[.03, .0145], [.04, .03], [.038, .07], [.007, .115], [.007, .125], [.038, .17], [.04, .21], [.03, .2255]], 0, 0, 1, 24)] }));
F('sujetalibros', 'Sujetalibros con libros', [.42, .17, .27], [['figura', 'Sujetalibros', ...BRONCE], ['libro1', 'Libros 1', 'plastico', '#7d3b34'], ['libro2', 'Libros 2', 'plastico', '#33535a'], ['libro3', 'Libros 3', 'plastico', '#c9a25a']], () => { const caja = (x0, x1, y0, y1, z0, z1) => skin([z0, z1].map(z => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]])), g = { figura: [], libro1: [], libro2: [], libro3: [] }; let x = -.14; [.034, .026, .04, .03, .022, .036, .028, .032, .03].forEach((t, i) => { g[`libro${i % 3 + 1}`].push(caja(x, x + t - .0012, -.075 + (i * 7 % 3) * .008, .075, 0, .2 + (i * 5 % 4) * .018)); x += t; }); for (const s of [-1, 1]) { const u = s < 0 ? -.142 : x; g.figura.push(caja(Math.min(u, u + s * .006), Math.max(u, u + s * .006), -.07, .07, 0, .15), caja(Math.min(u, u + s * .075), Math.max(u, u + s * .075), -.07, .07, 0, .012), bola(u + s * .042, 0, .055, .034, .034, .044, 14), bola(u + s * .042, -.01, .118, .028, .028, .03, 14), tubo([[u + s * .042, -.035, .11, .008], [u + s * .042, -.055, .1, .003]], 7)); } return g; });
F('ramas', 'Jarrón con ramas', [.4, .4, .95], [['jarron', 'Jarrón', 'ceramica', '#d9cfc0'], ['ramas', 'Ramas', 'pino', '#8b6b4a'], ['plumas', 'Plumeros', 'lana', '#e2cfae']], () => ({ jarron: [lathe([[.05, 0], [.095, .06], [.1, .16], [.06, .27], [.034, .32], [.042, .36], [.032, .36], [.024, .32], [.024, .28]], 0, 0, 1, 30)], ramas: seq(9).map(i => { const a = i * 2.4, k = .1 + .1 * (i % 3) / 2; return tubo([[Math.cos(a) * .012, Math.sin(a) * .012, .285 + i * .0013, .0036], [Math.cos(a) * k * .35, Math.sin(a) * k * .35, .55, .0035], [Math.cos(a) * k, Math.sin(a) * k, .74 + .05 * (i % 4), .003]], 6); }), plumas: seq(9).map(i => { const a = i * 2.4, k = .1 + .1 * (i % 3) / 2, z = .7 + .05 * (i % 4), c = [Math.cos(a) * k, Math.sin(a) * k]; return tubo([[c[0] * .95, c[1] * .95, z, .008], [c[0] * 1.08, c[1] * 1.08, z + .09, .026], [c[0] * 1.3, c[1] * 1.3, z + .2, .018], [c[0] * 1.55, c[1] * 1.55, z + .27, .004]], 9); }) }));
F('cuenco', 'Cuenco con esferas', [.34, .34, .17], [['cuenco', 'Cuenco', 'nogal'], ['esferas', 'Esferas', 'lana', '#c9b48f'], ['metal', 'Esferas de metal', 'laton']], () => { const E = [[.075, 0, 0], [-.04, .066, 0], [-.045, -.062, 1], [.018, .005, 0, .1]]; return { cuenco: [lathe([[.06, 0], [.08, .008], [.15, .07], [.17, .1], [.162, .1], [.14, .07], [.07, .018], [.01, .016]], 0, 0, 1, 40)], esferas: E.filter(e => !e[2]).map(([x, y, , z = .075]) => bola(x, y, z, .046, .046, .046, 18)), metal: E.filter(e => e[2]).map(([x, y, , z = .075]) => bola(x, y, z, .046, .046, .046, 18)) }; });
F('geoda', 'Geoda de cristal', [.2, .16, .16], [['cristales', 'Cristales', 'vidrio', '#9a7fd0'], ['roca', 'Roca', 'hormigon', '#5a5752']], () => ({ roca: [bola(0, 0, .035, .1, .08, .035, 14)], cristales: seq(13).map(i => { const a = i * 2.4, k = .068 * Math.sqrt(i / 13), l = .13 - .05 * (i % 4) / 3 - k * .4, u = [Math.cos(a) * .35 * k / .068, Math.sin(a) * .35 * k / .068], c = [Math.cos(a) * k, Math.sin(a) * k], r = .012 + .006 * (i % 3) / 2, an = (t, f) => seq(6).map(j => { const b = j * Math.PI / 3; return [c[0] + u[0] * t * l + Math.cos(b) * r * f, c[1] + u[1] * t * l + Math.sin(b) * r * f, .035 + t * l]; }); return skin([an(0, 1), an(.75, 1), an(1, .06)]); }) }));
D('biombo', 'Biombo', 'Decoración', 'suelo', [1.7, .42, 1.75], [['marco', 'Marco', 'negro'], ['obra', 'Paneles', 'arte']], (p, img) => {
  const { w, d, h } = p, n = Math.round(p.hojas), pw = w / n, D0 = d - .03, L = Math.hypot(pw, D0), o = { marco: [], obra: [] }, N = cual(p, img); for (const i of seq(n)) { const s = i % 2 ? -1 : 1, a = s * Math.atan2(D0, pw), c = Math.cos(a), t = Math.sin(a), x = -w / 2 + pw * (i + .5), l = L - .032, gira = q => ({ ...q, plana: null, skin: q.skin.map(r => r.map(([u, v, z]) => [x + u * c - v * t, u * t + v * c, z])) }); o.marco.push(...listones(l, h, [[0, 0], [.028, 0], [.028, .022], [0, .022]], { y: .011 }).map(gira)); o.obra.push(gira(lienzo(N, l - .052, h - .052, { z: .026, y: -.004, g: .008, parte: [i / n, (i + 1) / n] }))); } return conImagen(o, img);
}, { lo: .6, hi: 1.6, params: [sel('obra', 'Obra', TITULOS[0], ...TITULOS.slice(1)), int('hojas', 'Hojas', 4, 3, 6)], more: { img: true } });
D('estantedeco', 'Balda con objetos', 'Decoración', 'pared', [.9, .2, .42], [['balda', 'Balda', 'roble'], ['ceramica', 'Cerámica', 'ceramica', '#d8cfc2'], ['libro1', 'Libros 1', 'plastico', '#6d4a3a'], ['libro2', 'Libros 2', 'plastico', '#33535a'], ['figura', 'Figura', 'laton'], ['marco', 'Marco', 'negro'], ['obra', 'Obra', 'arte']], p => {
  const { w, d, h } = p, t = .03, k = (h - t) / .39, z = t, lib = [.03, .024, .034, .026, .03], X = i => -w / 2 + .05 + lib.slice(0, i).reduce((a, b) => a + b, 0), f = enmarcada(15, .2 * k, h - t, .018, 'Moderno', { x: w * .22, z, y: d * .4 }), cae = (r, x, a, s = 1) => lathe(r.map(([u, v]) => [u * k * s, z + v * k * s]), x, a, 1, 24);
  return { balda: [B(w, d, t, 0, 0, 0, .004)], libro1: [0, 2, 4].map(i => B(lib[i] - .001, d * .62, (.2 + i * .012) * k, X(i) + lib[i] / 2, .02, z)), libro2: [1, 3].map(i => B(lib[i] - .001, d * .6, (.225 - i * .006) * k, X(i) + lib[i] / 2, .02, z)), ceramica: [cae([[.03, 0], [.055, .05], [.05, .12], [.018, .19], [.022, .22], [.014, .22], [.012, .19]], -w * .06, 0), cae([[.02, 0], [.04, .03], [.03, .07], [.024, .072]], w * .42 - .02, -d * .1)], figura: [bola(w * .03 + .04, -d * .15, z + .035 * k, .035 * k, .035 * k, .035 * k, 16)], ...f };
}, { lo: .6, hi: 2, more: { z: 1.35 } });
D('consolarecibidor', 'Consola de recibidor', 'Recibidor', 'suelo', [1.1, .34, .8], [['tablero', 'Tablero', 'nogal'], ['patas', 'Patas', 'negro'], ['cajones', 'Cajones', 'nogal'], ['tiradores', 'Tiradores', 'laton']], p => {
  const { w, d, h } = p, t = .025; if (p.estilo === 'Clásica') return { tablero: [B(w, d, t, 0, 0, h - t, .006)], patas: [-1, 1].flatMap(s => [-1, 1].map(k => ({ ...lathe([[.016, 0], [.022, .03], [.012, .08], [.02, h * .5], [.026, h * .68], [.03, h - t - .001]], 0, 0, 1, 16), at: [s * (w / 2 - .045), k * (d / 2 - .045), 0] }))), cajones: [B(w - .06, d - .06, .11, 0, 0, h - t - .111)], tiradores: [-1, 1].map(s => bola(s * w * .22, -d / 2 + .022, h - t - .055, .012, .012, .012, 12)) };
  return { tablero: [B(w, d, t, 0, 0, h - t, .003), B(w - .05, d - .05, .018, 0, 0, h * .18)], patas: [-1, 1].flatMap(s => [...[-1, 1].map(k => B(.02, .02, h - t, s * (w / 2 - .014), k * (d / 2 - .014), 0)), B(.02, d - .05, .02, s * (w / 2 - .014), 0, h - t - .021)]), cajones: [B(w * .5, d - .06, .1, 0, 0, h - t - .101)], tiradores: [rodX(w * .14, .006, 0, -d / 2 + .024, h - t - .05)] };
}, { lo: .6, hi: 1.7, params: [sel('estilo', 'Estilo', 'Moderna', 'Clásica')], more: { top: p => p.h } });

// ================================================================ objetos escaneados de Poly Haven (CC0)
/** [id, modelo, nombre, categoría, montaje, partes, escala o { más }] */
const ESCANEOS = [
  ['busto', 'marble_bust_01', 'Busto de mármol', 'Figuras', 'encima', ['Mármol']],
  ['caballobronce', 'horse_statue_01', 'Caballo de porcelana', 'Figuras', 'encima', ['Caballo', 'Peana'], 1.3],
  ['cabezacaballo', 'horse_head', 'Cabeza de caballo', 'Figuras', 'encima', ['Figura'], .85],
  ['gatopiedra', 'concrete_cat_statue', 'Gato de piedra', 'Figuras', 'encima', ['Piedra']],
  ['elefantemadera', 'carved_wooden_elephant', 'Elefante de madera tallada', 'Figuras', 'encima', ['Madera'], 1.9],
  ['ballenabronce', 'bronze_whale_statue', 'Ballena de bronce', 'Figuras', 'encima', ['Bronce'], .34],
  ['mantabronce', 'bronze_ray_statue', 'Raya de bronce', 'Figuras', 'encima', ['Bronce'], .55],
  ['cabezaleon', 'lion_head', 'Cabeza de león', 'Figuras', 'encima', ['Piedra'], .85],
  ['relojpie', 'vintage_grandfather_clock_01', 'Reloj de pie', 'Decoración', 'suelo', null],
  ['farolmadera', 'wooden_lantern_01', 'Farol de madera', 'Decoración', 'encima', null],
  ['fotosmesa', 'standing_picture_frame_02', 'Portarretratos antiguo', 'Decoración', 'encima', null],
  ['enciclopedia', 'book_encyclopedia_set_01', 'Enciclopedia', 'Decoración', 'encima', null],
  ['gnomo', 'garden_gnome', 'Gnomo de jardín', 'Exterior', 'suelo', ['Gnomo']],
  ['patito', 'rubber_duck_toy', 'Patito de goma', 'Figuras', 'encima', ['Patito'], .45],
  ['caracola', 'lambis_shell', 'Caracola', 'Figuras', 'encima', ['Concha'], 1.5],
  ['jarronlaton', 'brass_vase_01', 'Jarrón alto de latón', 'Decoración', 'encima', ['Latón'], .8],
  ['jarronpequeno', 'brass_vase_03', 'Jarrón pequeño de latón', 'Decoración', 'encima', ['Latón']],
  ['jarronantiguo', 'antique_ceramic_vase_01', 'Jarrón antiguo pintado', 'Decoración', 'encima', ['Cerámica']],
  ['jarronbarro', 'ceramic_vase_01', 'Jarrón de cerámica', 'Decoración', 'encima', ['Cerámica']],
  ['jarronbotella', 'ceramic_vase_03', 'Jarrón cuadrado', 'Decoración', 'encima', ['Cerámica']],
  ['jarra', 'jug_01', 'Jarra de cerámica', 'Decoración', 'encima', ['Jarra']],
  ['candelero', 'wooden_candlestick', 'Candelero de madera', 'Decoración', 'encima', ['Madera']],
  ['candeleros', 'brass_candleholders', 'Candelabros de latón', 'Decoración', 'encima', ['Candelabro 1', 'Candelabro 2', 'Velas', 'Candelabro 3'], .5],
  ['copas', 'brass_goblets', 'Copas de latón', 'Decoración', 'encima', ['Copa 1', 'Copa 2', 'Copa 3'], .8],
  ['quinque', 'vintage_oil_lamp', 'Quinqué antiguo', 'Decoración', 'encima', ['Quinqué'], .6],
  ['relojantiguo', 'mantel_clock_01', 'Reloj antiguo de repisa', 'Decoración', 'encima', ['Reloj'], 1.3],
  ['despertador', 'alarm_clock_01', 'Despertador clásico', 'Dormitorio', 'encima', ['Despertador']],
  ['relojtelefono', 'vintage_telephone_wall_clock', 'Reloj de pared antiguo', 'Decoración', 'pared', ['Reloj'], { z: 1.35 }],
  ['espejoantiguo', 'ornate_mirror_01', 'Espejo tallado', 'Decoración', 'pared', ['Marco y espejo'], { k: 1.25, z: 1.1 }],
  ['platotallado', 'carved_wooden_plate', 'Plato de madera tallada', 'Decoración', 'encima', ['Madera'], 1.1],
  ['cuencomadera', 'wooden_bowl_01', 'Cuenco de madera', 'Cocina', 'encima', ['Madera']],
  ['cestamimbre', 'wicker_basket_01', 'Cesta de mimbre', 'Decoración', 'encima', ['Mimbre']],
  ['juegote', 'tea_set_01', 'Juego de té', 'Cocina', 'encima', ['Porcelana'], .6],
  ['camara', 'Camera_01', 'Cámara antigua', 'Decoración', 'encima', ['Correa', 'Objetivo', 'Lente', 'Cuerpo']],
  ['ukelele', 'Ukulele_01', 'Ukelele', 'Ocio', 'encima', ['Ukelele']],
  ['maletas', 'vintage_suitcase', 'Maletas antiguas', 'Dormitorio', 'suelo', ['Maleta 1', 'Maleta 2'], .8],
  ['cojines', 'throw_pillows_01', 'Cojines', 'Salón', 'encima', ['Cojines'], .8],
  ['cofretesoro', 'treasure_chest', 'Cofre antiguo', 'Medieval', 'suelo', ['Cofre']],
  // lámparas: { luz: [tipo, fuerza], foco: a qué altura alumbra, bombilla: [x, y, z, radio] en partes de la caja, si no trae la suya }
  ['aranaclasica', 'Chandelier_01', 'Araña clásica', 'Iluminación', 'techo', ['Araña'], { luz: ['lampara', 1.1], foco: .2 }],
  ['aranavelas', 'Chandelier_02', 'Araña de brazos', 'Iluminación', 'techo', ['Araña'], { luz: ['lampara', 1.1], foco: .2 }],
  ['aranacristal', 'Chandelier_03', 'Araña con tulipas', 'Iluminación', 'techo', ['Araña'], { luz: ['lampara', 1.1], foco: .2, enciende: 'cristal' }],
  ['farolchino', 'chinese_chandelier', 'Farol chino', 'Iluminación', 'techo', ['Farol'], { luz: ['lampara', .9], foco: .3, bombilla: [0, 0, .3, .12] }],
  ['globoscolgantes', 'modern_ceiling_lamp_01', 'Lámpara de globo', 'Iluminación', 'techo', ['Globo', 'Cuerpo'], { luz: ['lampara', 1], foco: .1, enciende: 'p0' }],
  ['industrialtecho', 'hanging_industrial_lamp', 'Lámpara industrial', 'Iluminación', 'techo', ['Lámpara'], { luz: ['lampara', 1], foco: -.05 }],
  ['lamparatuberia', 'industrial_pipe_lamp', 'Lámpara de tubería', 'Iluminación', 'encima', ['Tubería'], { luz: ['lampara', .6], foco: .6, enciende: 'cristal' }],
  ['farollaton', 'Lantern_01', 'Farol de latón', 'Iluminación', 'encima', ['Latón'], { luz: ['fuego', .4], foco: .4, bombilla: [0, 0, .3, .1] }],
  ['apliqueindustrial', 'industrial_wall_lamp', 'Aplique industrial', 'Iluminación', 'pared', ['Aplique'], { z: 1.7, luz: ['lampara', .8], foco: .5, enciende: 'cristal' }],
  ['apliquebombilla', 'industrial_wall_sconce', 'Aplique con bombilla', 'Iluminación', 'pared', ['Aplique'], { z: 1.6, luz: ['lampara', .8], foco: .6 }],
  ['farolacalle', 'street_lamp_01', 'Farola antigua', 'Exterior', 'suelo', ['Farola'], { luz: ['lampara', 1.2], foco: .85 }],
  ['farolamuro', 'street_lamp_02', 'Farola de muro', 'Exterior', 'pared', ['Farola'], { k: .7, z: 1.9, luz: ['lampara', 1.1], foco: .5 }],
  // muebles y otras cosas
  ['sillonrelax', 'mid_century_lounge_chair', 'Sillón de los cincuenta', 'Sofás y sillones', 'suelo', ['Sillón']],
  ['sillonmoderno', 'modern_arm_chair_01', 'Sillón de madera y cuero', 'Sofás y sillones', 'suelo', ['Patas', 'Tapizado']],
  ['sillonclasico', 'ArmChair_01', 'Sillón clásico', 'Sofás y sillones', 'suelo', ['Sillón']],
  ['mecedora', 'Rockingchair_01', 'Mecedora', 'Sofás y sillones', 'suelo', ['Mecedora']],
  ['escabel', 'Ottoman_01', 'Escabel', 'Sofás y sillones', 'suelo', ['Escabel'], .8],
  ['divan', 'vintage_day_bed', 'Diván antiguo', 'Sofás y sillones', 'suelo', ['Diván']],
  ['mesate', 'chinese_tea_table', 'Mesa de té', 'Salón', 'suelo', ['Mesa'], { top: 1 }],
  ['armariotallado', 'GothicCabinet_01', 'Armario tallado', 'Dormitorio', 'suelo', ['Armario'], .9],
  ['comodatallada', 'GothicCommode_01', 'Cómoda tallada', 'Dormitorio', 'suelo', ['Cómoda'], { k: .9, top: 1 }],
  ['armariochino', 'chinese_cabinet', 'Armario oriental', 'Dormitorio', 'suelo', ['Armario'], .75],
  ['consolaclasica', 'ClassicConsole_01', 'Consola clásica', 'Recibidor', 'suelo', ['Consola'], { top: 1 }],
  ['taburetemadera', 'wooden_stool_01', 'Taburete de madera', 'Comedor', 'suelo', ['Madera']],
  ['bidon', 'barrel_stove', 'Bidón oxidado', 'Construcción', 'suelo', ['Bidón']],
  ['radiocasete', 'cassette_player', 'Casete portátil', 'Electrónica', 'encima', ['Cuerpo', 'Cinta']],
  ['portatilantiguo', 'classic_laptop', 'Portátil de los noventa', 'Electrónica', 'encima', ['Cuerpo', 'Pantalla'], .7],
  ['microondasantiguo', 'vintage_microwave', 'Microondas antiguo', 'Cocina', 'encima', ['Microondas'], .6],
  ['hervidorantiguo', 'vintage_electric_kettle', 'Hervidor antiguo', 'Cocina', 'encima', ['Hervidor'], .9],
  ['tarta', 'carrot_cake', 'Tarta de zanahoria', 'Cocina', 'encima', ['Tarta'], 1.2],
  ['barricavino', 'wine_barrel_01', 'Barrica de vino', 'Medieval', 'suelo', ['Barrica']],
  ['rueca', 'spinning_wheel_01', 'Rueca de hilar', 'Medieval', 'suelo', ['Rueca']],
  ['regadera', 'watering_can_metal_01', 'Regadera de metal', 'Exterior', 'suelo', ['Regadera'], 1.4],
  ['jardinera', 'planter_box_01', 'Jardinera de madera', 'Exterior', 'suelo', ['Jardinera']],
  ['fogatapiedra', 'stone_fire_pit', 'Fogón de piedra', 'Exterior', 'suelo', ['Piedra'], .8],
  ['mesajardin', 'outdoor_table_chair_set_01', 'Mesa de jardín con sillas', 'Exterior', 'suelo', ['Sillas', 'Mesa']],
  ['sofaantiguo', 'Sofa_01', 'Sofá de dos plazas clásico', 'Sofás y sillones', 'suelo', ['Sofá'], 1.05],
  ['sofavintage', 'sofa_02', 'Sofá de los setenta', 'Sofás y sillones', 'suelo', ['Sofá'], 1.05],
  ['sofaflecos', 'sofa_03', 'Sofá antiguo con flecos', 'Sofás y sillones', 'suelo', ['Sofá'], .85],
  ['bancopintado', 'painted_wooden_sofa', 'Banco de madera pintada', 'Sofás y sillones', 'suelo', ['Banco'], .8],
  ['sofaoriental', 'chinese_sofa', 'Sofá oriental de madera', 'Sofás y sillones', 'suelo', ['Madera'], .95],
  ['sillonoriental', 'chinese_armchair', 'Sillón oriental', 'Sofás y sillones', 'suelo', ['Madera'], .8],
  ['sillaverde', 'GreenChair_01', 'Silla tapizada antigua', 'Comedor', 'suelo', ['Silla'], .92],
  ['sitialgotico', 'WoodenChair_01', 'Sitial gótico', 'Sofás y sillones', 'suelo', ['Madera'], .8],
  ['sillacapitone', 'dining_chair_02', 'Silla capitoné', 'Comedor', 'suelo', ['Silla']],
  ['sillontallado', 'gallinera_chair', 'Sillón de roble tallado', 'Sofás y sillones', 'suelo', ['Silla'], .9],
  ['sillapintada', 'painted_wooden_chair_01', 'Silla pintada de pueblo', 'Comedor', 'suelo', ['Silla']],
  ['sillaplastico', 'plastic_monobloc_chair_01', 'Silla de plástico', 'Comedor', 'suelo', ['Plástico']],
  ['taburetemetal', 'metal_stool_02', 'Taburete de metal', 'Comedor', 'suelo', ['Metal']],
  ['mesamantel', 'dining_table', 'Mesa con mantel', 'Comedor', 'suelo', ['Mesa'], { k: .86, top: 1 }],
  ['mesaredondavieja', 'round_wooden_table_01', 'Mesa redonda de madera', 'Comedor', 'suelo', ['Mesa'], { k: .76, top: 1 }],
  ['aparadorindustrial', 'WoodenTable_03', 'Aparador industrial', 'Comedor', 'suelo', ['Aparador'], { k: .91, top: 1 }],
  ['arcontallado', 'gallinera_table', 'Arcón tallado', 'Salón', 'suelo', ['Arcón'], { k: .95, top: 1 }],
  ['mesabajagotica', 'gothic_coffee_table', 'Mesa baja tallada', 'Salón', 'suelo', ['Mesa'], { k: .8, top: 1 }],
  ['mesabajamoderna', 'modern_coffee_table_01', 'Mesa baja de madera', 'Salón', 'suelo', ['Mesa'], { top: 1 }],
  ['mesabajaredonda', 'coffee_table_round_01', 'Mesa baja redonda', 'Salón', 'suelo', ['Mesa'], { k: .8, top: 1 }],
  ['cocinaelectrica', 'electric_stove', 'Cocina eléctrica antigua', 'Cocina', 'suelo', null, { top: 1 }],
  ['estufaceramica', 'scandinavian_masonry_heater', 'Estufa antigua de chapa', 'Clima', 'suelo', null, { k: .9 }],
  ['alacenaantigua', 'vintage_cabinet_01', 'Alacena antigua', 'Cocina', 'suelo', null, { k: .95 }],
  ['armariopintado', 'painted_wooden_cabinet', 'Armario pintado', 'Cocina', 'suelo', null],
  ['mueblepintado', 'painted_wooden_cabinet_02', 'Alacena pintada', 'Cocina', 'suelo', null, .82],
  ['cajonera', 'drawer_cabinet', 'Estantería con cajones', 'Salón', 'suelo', null],
  ['estantemadera', 'wooden_display_shelves_01', 'Estantería de madera', 'Cocina', 'suelo', null],
  ['sartencobre', 'brass_pan_01', 'Cazo de latón', 'Cocina', 'encima', null],
  ['ollacobre', 'brass_pot_01', 'Olla de latón', 'Cocina', 'encima', null],
  ['ollalaton', 'brass_pot_02', 'Perol de latón', 'Cocina', 'encima', null],
  ['ollaesmalte', 'pot_enamel_01', 'Olla esmaltada', 'Cocina', 'encima', null],
  ['tablacortar', 'wooden_cutting_board', 'Tabla de cortar', 'Cocina', 'encima', null],
  ['cucharamadera', 'wooden_spoon', 'Cuchara de madera', 'Cocina', 'encima', null, 1.1],
  ['jarrametal', 'metal_jug', 'Jarra de metal', 'Cocina', 'encima', null, .8],
  ['tarroceramica', 'ceramic_pot', 'Tarro de barro', 'Cocina', 'encima', null, .8],
  ['croissant', 'croissant', 'Cruasán', 'Cocina', 'encima', null, 1.2],
  ['manzana', 'food_apple_01', 'Manzana', 'Cocina', 'encima', null, 1.1],
  ['platanos', 'bananas', 'Plátanos', 'Cocina', 'encima', null],
  ['limon', 'lemon', 'Limón', 'Cocina', 'encima', null, 1.1],
  ['tartafresas', 'strawberry_chocolate_cake', 'Tarta de fresas', 'Cocina', 'encima', null],
  ['cestaredonda', 'wicker_basket_02', 'Cesta redonda', 'Decoración', 'suelo', null],
  ['cubomadera', 'wooden_bucket_01', 'Cubo de madera', 'Medieval', 'suelo', null],
  ['desatascador', 'plunger', 'Desatascador', 'Baño', 'suelo', null],
  ['limpiador', 'all_purpose_cleaner', 'Limpiador', 'Lavadero', 'encima', null],
  ['relojcocina', 'wall_clock', 'Reloj de cocina', 'Cocina', 'pared', null, { z: 1.7 }],
  ['pizarrapie', 'standing_chalkboard_01', 'Pizarra de pie', 'Trabajo', 'suelo', ['Marco', 'Pizarra']],
];
for (const [id, mod, nombre, cat, montaje, nombres, mas] of ESCANEOS) {
  const partes = nombres || Object.keys(modelo(mod, 1, 1, 1)).filter(k => /^p\d/.test(k)).map((_, i, L) => L.length > 1 ? `Parte ${i + 1}` : 'Material');
  const o = typeof mas === 'number' ? { k: mas } : mas || {}, cm = v => Math.max(.01, Math.round(v * (o.k || 1) * 100) / 100), hay = new Set((modelo(mod, 1, 1, 1).cristal ? ['cristal'] : []));
  const brilla = o.luz && !o.enciende && [['luz', 'Luz', 'luz']], parteLuz = k => o.enciende === k, bulbo = ({ w, d, h }) => { const [x, y, z, r] = o.bombilla; return { luz: [bola(x * w, y * d, z * h, r * Math.min(w, h), r * Math.min(w, h), r * Math.min(w, h) * 1.6, 12)] }; };
  D(id, nombre, cat, montaje, medida(mod).map(cm), [...partes.map((n, i) => parteLuz(`p${i}`) ? [`p${i}`, n, 'luz'] : [`p${i}`, n, 'propio', '#ffffff']), ...(hay.size ? [parteLuz('cristal') ? ['cristal', 'Luz', 'luz'] : ['cristal', 'Cristal', 'vidrio']] : []), ...(brilla || [])], p => { const g = { ...modelo(mod, p.w, p.d, p.h), ...(o.bombilla && bulbo(p)) }; if (o.enciende && g.luz) { const { luz, ...resto } = g; return { ...resto, [o.enciende]: [...resto[o.enciende], ...luz] }; } return g; }, { lo: .4, hi: 2.5, more: { escaneo: true, ...(o.z ? { z: o.z, thin: 1 } : {}), ...(o.top && { top: p => p.h }), ...(o.luz && { light: p => p.h * o.foco }) } });
  if (o.luz) registra(id, [o.luz[0], [o.enciende || 'luz'], (p, d) => [0, montaje === 'pared' ? -p.d / 2 - .12 : 0, d.light(p)], { f: o.luz[1], tinte: true }]);
}
D('bustopedestal', 'Busto sobre pedestal', 'Figuras', 'suelo', [.42, .42, 1.55], [['p0', 'Busto', 'propio', '#ffffff'], ['pedestal', 'Pedestal', 'marmol']], p => { const { w, d, h } = p, a = w / 2, b = d / 2, hb = Math.min(h * .38, w * 1.35, d * 1.6), H = h - hb, m = medida('marble_bust_01'), k = hb / m[2]; return { p0: [malla('marble_bust_01', 0, m[0] * k, m[1] * k, hb, [0, 0, H - .001])], pedestal: [B(w, d, H * .07, 0, 0, 0, .006), { ...lathe([[a * .88, H * .07], [a * .88, H * .1], [a * .72, H * .14], [a * .68, H * .85], [a * .8, H * .9], [a * .86, H * .935]], 0, 0, b / a, 36) }, B(w, d, H * .066, 0, 0, H * .934, .006)] }; }, { lo: .6, hi: 1.6, more: { escaneo: true } });
// Todo lo de este archivo que traiga su propia textura la ofrece como primera opción al cambiar de material.
for (const d of CASA) for (const s of d.slots) if (s.def === 'propio' || s.def === 'arte') s.natural = true;
