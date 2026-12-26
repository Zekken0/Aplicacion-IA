// Escaleras de casa: nueve formas y seis construcciones a partir de una sola descripción. De ella salen los peldaños,
// la estructura, la barandilla, el hueco del piso de arriba, por dónde se entra y se sale, y la rampa lisa para el juego.
// Local: se empieza a subir hacia +Y; después se centra en la huella.
import { box, poly, prism, skin, rodZ, lathe, leg } from './solids.js';
import { region } from './rects.js';

export const FORMAS = ['Recta', 'Recta con rellano', 'En L', 'En L compensada', 'Dos tramos', 'En U con ojo', 'Curva', 'Herradura', 'Imperial', 'Caracol'];
export const OBRAS = ['Clásica', 'Moderna', 'Flotante', 'Industrial', 'Rústica', 'Piedra'];
export const BARANDAS = ['Según el estilo', 'Barrotes', 'Torneada', 'Cristal', 'Cables', 'Maciza', 'Sin baranda'];
const PROPIA = { Clásica: 'Torneada', Moderna: 'Cristal', Flotante: 'Barrotes', Industrial: 'Cables', Rústica: 'Barrotes', Piedra: 'Maciza' };
export const barandaDe = p => p.baranda === BARANDAS[0] ? PROPIA[p.obra] : p.baranda;
/** Con qué se hace cada estilo. */
export const VESTIR = {
  Clásica: { peldanos: ['roble', '#b98a57'], estructura: ['laca', '#f2f0ea'], barandilla: ['laca', '#f2f0ea'], pasamanos: ['nogal', '#6b4630'] },
  Moderna: { peldanos: ['roble', '#c79c6b'], estructura: ['negro', '#26282a'], barandilla: ['acero', '#b9bec2'], pasamanos: ['acero', '#b9bec2'] },
  Flotante: { peldanos: ['nogal', '#7a5238'], estructura: ['negro', '#26282a'], barandilla: ['negro', '#26282a'], pasamanos: ['negro', '#26282a'] },
  Industrial: { peldanos: ['roble', '#a87d50'], estructura: ['negro', '#26282a'], barandilla: ['negro', '#26282a'], pasamanos: ['negro', '#26282a'] },
  Rústica: { peldanos: ['pino', '#9a6b42'], estructura: ['pino', '#7a5232'], barandilla: ['pino', '#8a6040'], pasamanos: ['pino', '#7a5232'] },
  Piedra: { peldanos: ['r_caliza', '#d8d2c6'], estructura: ['r_sillar', '#c4bdb0'], barandilla: ['r_sillar', '#c4bdb0'], pasamanos: ['r_caliza', '#d8d2c6'] },
};
export const vestida = obra => Object.fromEntries(Object.entries(VESTIR[obra]).map(([k, [id, color]]) => [k, { id, color }]));
const EJE = .42, HUELLA = .265, ALTO = .9, M = .04, RAD = Math.PI / 180, seq = n => Array.from({ length: n }, (_, i) => i), limita = (v, a, b) => Math.min(b, Math.max(a, v));
export const peldanos = h => Math.max(8, Math.round(h / .178));
/** Medidas con las que se sube de verdad: nunca más empinada que 41 grados. */
export function ajusta(p) {
  const n = peldanos(p.h); p.w = Math.max(p.forma === 'Caracol' ? 1 : p.forma === 'En L compensada' ? .9 : .7, p.w);
  if (p.forma === 'Recta') p.d = Math.max(p.d, p.h * 1.2); if (p.forma === 'Recta con rellano') p.d = Math.max(p.d, p.h * 1.18 + Math.max(.9, p.w)); if (p.forma === 'Dos tramos') p.d = Math.min(6, Math.max(p.d, p.w + p.h * .6)); if (p.forma === 'Caracol') p.w = Math.max(p.w, vueltas(p.h) > 300 ? 1 : p.h / 2.4);
  if (/^En L/.test(p.forma)) p.d = limita(p.d, p.w + HUELLA * 3, p.w + HUELLA * (n - 5)); p.w = Math.round(p.w * 100) / 100; p.d = Math.round(p.d * 100) / 100;
}
const vueltas = h => h >= 3.9 ? 660 : 300;

/** { P: pisas [{ pts, z, plano }], L: bordes, ejes, R: rampas, F: llanos, H: huecos, S: salidas, E: entrada, caja } */
function traza(p) {
  const { w, d, h, forma } = p, n = peldanos(h), s = h / n, q = { P: [], L: [], ejes: [], R: [], liso: [], F: [], H: null, S: [], E: null, n, s }, m = w / 2 - M;
  const giro = (x, y, a) => { const c = Math.cos(a * RAD), t = Math.sin(a * RAD); return (u, v, z) => z === undefined ? [x + u * c - v * t, y + u * t + v * c] : [x + u * c - v * t, y + u * t + v * c, z]; };
  /** Tramo recto de k pisas desde (x, y) hacia el rumbo a (0: +Y). z0: altura de la que parte. suelo: arranca de llano; sigue: detrás viene otra pisa más alta. */
  const tramo = (x, y, a, k, g, z0, { suelo = true, sigue = false, ancho = w } = {}) => {
    const G = giro(x, y, a), b = ancho / 2, e = b - M, zf = z0 + s * (sigue ? k + 1 : k), yf = g * (sigue ? k : k - 1), y0 = suelo ? -g : 0, z1 = suelo ? z0 : z0 + s;
    for (const i of seq(k)) q.P.push({ pts: [[-b, g * i], [b, g * i], [b, g * (i + 1)], [-b, g * (i + 1)]].map(([u, v]) => G(u, v)), z: z0 + s * (i + 1) });
    q.R.push([[G(-b, y0, z1), G(b, y0, z1)], [G(-b, yf, zf), G(b, yf, zf)]]); if (!sigue) q.F.push({ pts: [[-b, yf], [b, yf], [b, g * k], [-b, g * k]].map(([u, v]) => G(u, v)), z: zf });
    return { izq: [G(-e, 0, z0 + s), G(-e, yf, zf)], der: [G(e, 0, z0 + s), G(e, yf, zf)], eje: [G(0, 0, z0 + s), G(0, yf, zf)], fin: u => G(u, g * k, zf) };
  };
  const llano = (x0, y0, x1, y1, z) => { const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; q.P.push({ pts, z, plano: true }); q.F.push({ pts, z }); };
  /** Abanico alrededor de (x, y): k pisas de a0 a a1; borde(a) da el punto exterior. */
  const abanico = (x, y, k, a0, a1, ri, borde, z0, { esquina = null, suelo = false, ultimo = false, antes = 0 } = {}) => {
    const I = a => [x + ri * Math.cos(a * RAD), y + ri * Math.sin(a * RAD)], t = (a1 - a0) / k, Z = a => z0 + s * (1 + (a - a0) / t);
    for (const i of seq(k)) { const a = a0 + t * i, b = a + t, c = esquina !== null && a < esquina - .01 && b > esquina + .01 ? [borde(esquina)] : []; q.P.push({ pts: [I(a), borde(a), ...c, borde(b), I(b)], z: z0 + s * (i + 1), giro: true }); }
    const A0 = suelo ? a0 - t : a0, A1 = ultimo ? a1 - t : a1, eje = ri < .2 && esquina === null, N = Math.ceil((A1 - A0) / 6), F = [0, .2, .4, .6, .8, 1], liso = seq(N + 1).map(i => { const a = A0 + (A1 - A0) * i / N, v = borde(a), u = eje ? [x + EJE * Math.cos(a * RAD), y + EJE * Math.sin(a * RAD)] : I(a), z = Z(a); return [[...v, z - .16], [...u, z - .16], ...F.map(f => [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, z])]; }), corre = (l, a, d, z) => l.map(v => [v[0] - Math.sin(a * RAD) * d, v[1] + Math.cos(a * RAD) * d, v[2] - z]);
    q.liso.push([corre(liso[0], A0, -.24, .24 * (suelo ? s / (t * RAD) / (ri + w / 2) : antes) + .004), ...liso]); // empieza por debajo de lo anterior, con su misma pendiente: ni un canto en el que tropezar
    if (ultimo) q.F.push({ pts: [I(A1), borde(A1), borde(a1), I(a1)], z: Z(A1) }); return Z;
  };
  if (forma === 'Recta' || forma === 'Recta con rellano') {
    if (forma === 'Recta') { const t = tramo(0, 0, 0, n, d / n, 0); q.L.push(t.izq, t.der); q.ejes.push(t.eje); }
    else { const r = Math.max(.9, w), k = Math.round(n / 2), g = (d - r) / (n - 1), y = g * (k - 1), a = tramo(0, 0, 0, k - 1, g, 0, { sigue: true }), b = tramo(0, y + r, 0, n - k, g, k * s); llano(-w / 2, y, w / 2, y + r, k * s); q.L.push([...a.izq, ...b.izq], [...a.der, ...b.der]); q.ejes.push(a.eje, b.eje); }
    q.S.push([-w / 2, d, w / 2, d]); q.E = [0, 0, 0, -1];
  } else if (forma === 'En L' || forma === 'En L compensada') {
    const v = forma === 'En L compensada', L = d - w, k1 = limita(Math.round(L / HUELLA), 3, n - (v ? 6 : 4)), g1 = L / k1, k2 = n - k1 - (v ? 3 : 1), a = tramo(0, 0, 0, k1, g1, 0, { sigue: true }), z = (k1 + 1) * s, b = tramo(-w / 2, L + w / 2, 90, k2, HUELLA, v ? z + 2 * s : z, { suelo: !v });
    if (v) { const Z = abanico(-w / 2, L, 3, 0, 90, .02, t => t <= 45 ? [w / 2, L + w * Math.tan(t * RAD)] : [-w / 2 + w / Math.tan(t * RAD), L + w], k1 * s, { esquina: 45, antes: s / g1 }); q.L.push([a.der[0], a.der[1], [m, L + w - M, Z(45)], ...b.der], a.izq, b.izq); q.ejes.push(a.eje, [a.eje[1], [-w * .1, L + w * .4, Z(45)], b.eje[0]], b.eje); }
    else { llano(-w / 2, L, w / 2, L + w, z); q.L.push([...a.der, [m, L + w - M, z], ...b.der], a.izq, b.izq); q.ejes.push(a.eje, b.eje); }
    const x = -w / 2 - k2 * HUELLA; q.S.push([x, L + w, x, L]); q.E = [0, 0, 0, -1]; q.H = [[-w / 2, 0, w / 2, d], [x, L, w / 2, d]];
  } else if (forma === 'Dos tramos') {
    const X = (w + .1) / 2, L = d - w, k = Math.round(n / 2), z = k * s, a = tramo(-X, 0, 0, k - 1, L / (k - 1), 0, { sigue: true }), b = tramo(X, L, 180, n - k, L / (n - k), z);
    llano(-w - .05, L, w + .05, d, z); q.L.push([...a.izq, [-w - .05 + M, d - M, z], [w + .05 - M, d - M, z], ...b.izq], a.der, b.der); q.ejes.push(a.eje, b.eje); q.S.push([w + .05, 0, .05, 0]); q.E = [-X, 0, 0, -1]; q.H = [[-w - .05, 0, w + .05, d]];
  } else if (forma === 'En U con ojo') {
    const k2 = Math.max(3, Math.round(n * .22)), k1 = Math.ceil((n - k2) / 2), k3 = n - k1 - k2, L = Math.max(k1 - 1, k3) * HUELLA, g1 = L / (k1 - 1), g3 = L / k3, ojo = (k2 - 1) * HUELLA, X = (w + ojo) / 2, z1 = k1 * s, z2 = z1 + k2 * s;
    const a = tramo(-X, 0, 0, k1 - 1, g1, 0, { sigue: true }), b = tramo(-ojo / 2, L + w / 2, -90, k2 - 1, HUELLA, z1, { sigue: true }), c = tramo(X, L, 180, k3, g3, z2); llano(-X - w / 2, L, -ojo / 2, L + w, z1); llano(ojo / 2, L, X + w / 2, L + w, z2);
    q.L.push([...a.izq, [-X - m, L + w - M, z1], ...b.izq, [X + m, L + w - M, z2], ...c.izq], a.der, b.der, c.der); q.ejes.push(a.eje, b.eje, c.eje); q.S.push([X + w / 2, 0, X - w / 2, 0]); q.E = [-X, 0, 0, -1];
  } else if (forma === 'Curva' || forma === 'Herradura') {
    const A = forma === 'Curva' ? 90 : 180, R = Math.max(w / 2 + .25, n * HUELLA / (A * RAD)), ri = R - w / 2, ro = R + w / 2, C = r => a => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)], Z = abanico(0, 0, n, 0, A, ri, C(ro), 0, { suelo: true, ultimo: true }), arco = r => seq(n + 1).map(i => { const a = A * i / n; return [...C(r)(a), Math.min(h, Z(a))]; });
    q.L.push(arco(ro - M), arco(ri + M)); q.ejes.push(arco(R)); q.S.push(A === 90 ? [0, ro, 0, ri] : [-ro, 0, -ri, 0]); q.E = [R, 0, 0, -1]; q.H = A === 90 ? [[0, 0, ro, ro]] : [[-ro, 0, ro, ro]];
  } else if (forma === 'Imperial') {
    const c = w * 1.5, k1 = Math.ceil(n / 2), k2 = n - k1, L = (k1 - 1) * HUELLA, X = c / 2 + .1 + w / 2, W = X + w / 2, z = k1 * s, a = tramo(0, 0, 0, k1 - 1, HUELLA, 0, { sigue: true, ancho: c }); llano(-W, L, W, L + w, z); q.ejes.push(a.eje); q.E = [0, 0, 0, -1];
    const b = [1, -1].map(k => tramo(k * X, L, 180, k2, L / k2, z)); q.L.push([[...b[0].izq].reverse(), [[W - M, L + w - M, z], [-W + M, L + w - M, z]], b[1].der].flat(), a.izq, a.der, b[0].der, b[1].izq); q.ejes.push(b[0].eje, b[1].eje); q.S.push(...[1, -1].map(k => [k * X + w / 2, 0, k * X - w / 2, 0])); q.H = [[-W, 0, W, L + w]];
  } else {
    // empieza en -90 y acaba en 210; el rellano llena los 60 grados que quedan, hasta la esquina del hueco
    const A = vueltas(h), T = w * Math.tan(30 * RAD), C = r => a => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)], Z = abanico(0, 0, n - 1, -90, A - 90, .05, C(w), 0, { suelo: true }), pts = [[0, 0], [-w, -T], [-w, -w], [0, -w]]; q.P.push({ pts, z: h, plano: true }); q.F.push({ pts, z: h }); q.columna = true;
    q.L.push(seq(n).map(i => { const a = -90 + A * i / (n - 1); return [...C(w - M)(a), Z(a)]; })); q.recto = [[-M, -w + M, h], [-M, -.09, h]]; q.S.push([-w, -T, -w, -w], [-w, -w, 0, -w]); q.E = [w * .7, -.02, -1, 0]; q.H = [[-w, -w, w, w]];
  }
  const X = q.P.flatMap(t => t.pts), B = [0, 1].flatMap(i => [Math.min(...X.map(v => v[i])), Math.max(...X.map(v => v[i]))]), box = q.columna ? [-w, w, -w, w] : B, cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2, e = p.sentido === 'Al revés' ? -1 : 1, V = v => [e * (v[0] - cx), v[1] - cy, ...v.slice(2)], K = L => e < 0 ? [...L].reverse() : L;
  const frente = L => e < 0 ? [L[1], L[0], ...L.slice(2).reverse()] : L; q.P = q.P.map(t => ({ ...t, pts: frente(t.pts.map(V)) })); q.F = q.F.map(t => ({ ...t, pts: K(t.pts.map(V)) })); q.R = q.R.map(r => r.map(l => K(l.map(V)))); q.liso = q.liso.map(r => { const o = r.map(l => l.map(V)); return e < 0 ? o.reverse() : o; }); q.L = q.L.map(L => limpia(L.map(V))); q.ejes = q.ejes.map(L => limpia(L.map(V))); if (q.recto) q.recto = q.recto.map(V);
  q.H = (q.H || [[box[0], box[2], box[1], box[3]]]).map(([a, b, c, f]) => { const u = V([a, b]), v = V([c, f]); return [Math.min(u[0], v[0]), u[1], Math.max(u[0], v[0]), v[1]]; }); q.S = q.S.map(([a, b, c, f]) => [...V([a, b]), ...V([c, f])]); q.E = [...V(q.E.slice(0, 2)), e * q.E[2], q.E[3]]; q.columna = q.columna && V([0, 0]); q.caja = [box[1] - box[0], box[3] - box[2]]; return q;
}
/** Quita los puntos repetidos y los que están en la misma línea. */
const limpia = L => { const o = []; for (const v of L) { const u = o.at(-1); if (u && Math.hypot(v[0] - u[0], v[1] - u[1]) < .015) continue; o.push(v); } return o.filter((v, i) => { if (!i || i === o.length - 1) return true; const a = o[i - 1], b = o[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.hypot(v[0] - a[0], v[1] - a[1]) / (l || 1); return [0, 1, 2].some(k => Math.abs(a[k] + (b[k] - a[k]) * t - v[k]) > .004); }); };
const memo = new Map();
export function plan(p) { const k = [p.forma, p.w, p.d, p.h, p.sentido].join(); if (!memo.has(k)) { if (memo.size > 60) memo.clear(); memo.set(k, traza(p)); } return memo.get(k); }

// ------------------------------------------------------------ barandillas
/** Barrido de una sección a lo largo de un recorrido; `lo` y `hi`, alturas sobre él. */
export function barrido(L, a, lo, hi, suelo = 0) {
  return skin(L.map((v, i) => { const u = L[i - 1] || v, t = L[i + 1] || v, d1 = dir(u, v), d2 = dir(v, t), n1 = d1 || d2, n2 = d2 || d1, nx = -(n1[1] + n2[1]), ny = n1[0] + n2[0], k = 2 * a / Math.max(.6, nx * nx + ny * ny) , z0 = Math.max(suelo, v[2] + lo), z1 = Math.max(z0 + .015, v[2] + hi); return [[v[0] - nx * k, v[1] - ny * k, z0], [v[0] + nx * k, v[1] + ny * k, z0], [v[0] + nx * k, v[1] + ny * k, z1], [v[0] - nx * k, v[1] - ny * k, z1]]; }));
}
const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : null; };
/** Puntos cada `paso` metros, sin contar los extremos. */
function cada(L, paso) {
  const out = []; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / paso)); for (let j = i ? 0 : 1; j < k; j++) out.push(a.map((v, c) => v + (b[c] - v) * j / k)); } return out;
}
/** Tramo de barandilla sobre un recorrido. `esc`: va sobre peldaños, así que los barrotes bajan hasta la pisa. */
export function baranda(L, tipo, esc = false, h = ALTO) {
  const o = { barandilla: [], pasamanos: [], cristal: [] }, T = L.length > 6, quiebros = T ? [L[0], L[Math.floor(L.length / 2)], L.at(-1)] : L; if (tipo === 'Sin baranda' || L.length < 2) return o; const b = esc ? -.17 : 0;
  const poste = (r, top = h - .035) => quiebros.forEach(([x, y, z], i) => o.barandilla.push(box(r, r, top - (i && b), x, y, z + (i && b)))), libres = paso => cada(L, paso).filter(v => !quiebros.some(q => Math.hypot(q[0] - v[0], q[1] - v[1]) < .05));
  if (tipo === 'Maciza') { o.barandilla.push(barrido(L, .032, b - .1, h - .06)); o.pasamanos.push(barrido(L, .04, h - .059, h)); return o; }
  o.pasamanos.push(barrido(L, tipo === 'Torneada' ? .032 : .022, h - .034, h));
  if (tipo === 'Cristal') { o.cristal.push(barrido(L, .006, .05, h - .036)); quiebros.forEach(([x, y, z], i) => o.barandilla.push(box(.04, .04, h - .036 - (i && b), x, y, z + (i && b)))); }
  if (tipo === 'Cables') { poste(.045); for (const k of [.16, .32, .48, .64]) o.barandilla.push(barrido(L, .004, k, k + .008)); if (!T) for (const [x, y, z] of libres(1.1)) o.barandilla.push(box(.03, .03, h - .036 - b, x, y, z + b)); }
  if (tipo === 'Barrotes') { poste(.05); for (const [x, y, z] of libres(.15)) o.barandilla.push(box(.016, .016, h - .036 - b, x, y, z + b)); }
  if (tipo === 'Torneada') { poste(.085); for (const [x, y, z] of libres(.17)) { const t = h - .036; o.barandilla.push(...(b ? [box(.034, .034, .2, x, y, z + b)] : []), { ...lathe([[.017, .031], [.017, .12], [.011, .15], [.022, .3], [.012, .52], [.016, .6], [.011, t]], 0, 0, 1, 8), at: [x, y, z] }); } }
  return o;
}
const junta = (o, q) => { for (const k in q) (o[k] ||= []).push(...q[k]); };

// ------------------------------------------------------------ la escalera
const alto = p => p.h + (barandaDe(p) === 'Sin baranda' ? 0 : ALTO);
export const tamano = p => { const q = plan(p); return [...q.caja, alto(p)]; };
export function escalera(p) {
  const q = plan(p), { obra } = p, g = { Clásica: .035, Moderna: .06, Flotante: .075, Industrial: .03, Rústica: .08, Piedra: .05 }[obra], vuelo = { Clásica: .025, Rústica: .02, Piedra: .015 }[obra] || 0, o = { peldanos: [], estructura: [], barandilla: [], pasamanos: [], cristal: [] };
  for (const [i, t] of q.P.entries()) {
    const P = t.pts, u = dir(P[0], P[1]), nx = u[1], ny = -u[0], V = vuelo && i && !t.giro ? P.map((v, j) => j < 2 ? [v[0] + nx * vuelo, v[1] + ny * vuelo] : v) : P; o.peldanos.push(prism(V, g, [0, 0, t.z - g])); // un poco de vuelo
    if (obra === 'Clásica' && !q.columna) { const z = Math.max(0, t.z - q.s), e = .018, k = t.giro ? .012 : 0; o.estructura.push(prism([[P[0][0] + u[0] * k, P[0][1] + u[1] * k], [P[1][0] - u[0] * k, P[1][1] - u[1] * k], [P[1][0] - u[0] * k - nx * e, P[1][1] - u[1] * k - ny * e], [P[0][0] + u[0] * k - nx * e, P[0][1] + u[1] * k - ny * e]], t.z - g - z - .001, [0, 0, z])); } // tabica
    if (obra === 'Piedra') { const z = Math.max(0, t.z - (t.plano ? .28 : .46)); o.estructura.push(prism(P, t.z - g - z - .001, [0, 0, z])); }
    else if (t.plano) o.estructura.push(prism(encoge(P, .03), .1, [0, 0, t.z - g - .101]));
  }
  if (obra === 'Clásica' || obra === 'Industrial') for (const L of q.L) o.estructura.push(barrido(L, obra === 'Clásica' ? .02 : .006, obra === 'Clásica' ? -.34 : -.27, obra === 'Clásica' ? -.045 : .02, .004));
  if (obra === 'Flotante' && !q.columna) { const t = q.P[0], c = [0, 1].map(k => t.pts.reduce((s, v) => s + v[k], 0) / t.pts.length); o.estructura.push(box(.12, .12, t.z - g - .001, c[0], c[1], 0)); } // el primer peldaño toca el suelo
  if (obra === 'Rústica') for (const L of q.L) o.estructura.push(barrido(L, .045, -.36, -.1, .004));
  if (obra === 'Moderna') for (const L of q.ejes) if (L.length > 1) o.estructura.push(barrido(L, .055, -.42, -.24, .004));
  if (obra !== 'Piedra' && !q.columna) for (const t of q.P) if (t.plano && t.z > .5) { const B = [0, 1].map(k => t.pts.reduce((s, v) => s + v[k], 0) / t.pts.length); o.estructura.push(box(.1, .1, t.z - g - .102, B[0], B[1], 0)); } // el rellano apoya
  const tipo = barandaDe(p); for (const L of q.L) junta(o, baranda(L, tipo, true)); if (q.recto) junta(o, baranda(q.recto, tipo));
  if (q.columna) { const [x, y] = q.columna; o.estructura.push(rodZ(alto(p), obra === 'Piedra' || obra === 'Rústica' ? .09 : .055, x, y, alto(p) / 2)); }
  return Object.fromEntries(Object.entries(o).filter(([, L]) => L.length));
}
const encoge = (P, e) => { const c = [0, 1].map(k => P.reduce((s, v) => s + v[k], 0) / P.length); return P.map(v => v.map((a, k) => a + Math.sign(c[k] - a) * e)); };
/** Choques para el juego: rampas lisas, rellanos y barandillas que no dejan caer. */
export function choques(p) {
  const q = plan(p), out = [], baja = (l, z) => l.map(v => [v[0], v[1], v[2] - z]);
  const cuna = ([a, b]) => skin([[...baja(a, .16), ...a.slice().reverse()], [...baja(b, .16), ...b.slice().reverse()]]); out.push(...q.R.map(cuna)); for (const L of q.liso) out.push({ ...skin(L), concava: true, trozos: L.slice(1).map((r, i) => skin([L[i], r])) }); for (const t of q.F) out.push(prism(t.pts, .12, [0, 0, t.z - .12]));
  if (barandaDe(p) !== 'Sin baranda') for (const L of [...q.L, ...(q.recto ? [q.recto] : [])]) for (let i = 0; i + 1 < L.length; i++) out.push(barrido(L.slice(i, i + 2), .012, .3, ALTO)); if (q.columna) out.push(rodZ(p.h + ALTO, EJE + .02, ...q.columna, (p.h + ALTO) / 2)); return out;
}
/** Bordes del hueco de arriba que hay que proteger: [[x, y], [x, y]], ya sin la salida. */
export function guardas(p) {
  const q = plan(p), out = []; for (const P of region(q.H).loops()) P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], [ux, uy] = dir(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]), en = v => (v[0] - a[0]) * ux + (v[1] - a[1]) * uy, lejos = v => Math.abs((v[0] - a[0]) * uy - (v[1] - a[1]) * ux), C = q.S.map(([x, y, u, v]) => [[x, y], [u, v]]).filter(([c, e]) => lejos(c) < .02 && lejos(e) < .02).map(([c, e]) => [en(c), en(e)].sort((s, t) => s - t)).sort((s, t) => s[0] - t[0]);
    let z = 0; for (const [c, e] of [...C, [l, l]]) { if (c - z > .12) out.push([z, c].map(k => [a[0] + ux * k + uy * .035, a[1] + uy * k - ux * .035])); z = Math.max(z, e); }
  }); return out;
}
/** Sitio libre que hace falta para entrar y salir: [[x, y, ancho, fondo, planta]], en local. */
export function accesos(p, hondo = .75) {
  const q = plan(p), [x, y, dx, dy] = q.E, w = p.w * (p.forma === 'Imperial' ? 1.5 : 1), en = (cx, cy, nx, ny, l) => { const a = cx + nx * hondo / 2, b = cy + ny * hondo / 2, W = Math.abs(ny) * l + Math.abs(nx) * hondo, D = Math.abs(nx) * l + Math.abs(ny) * hondo; return [a - W / 2, b - D / 2, a + W / 2, b + D / 2]; };
  const abajo = p.forma === 'Caracol' ? null : en(x, y, dx, dy, w), dentro = (u, v) => q.H.some(([a, b, c, d]) => u > a && u < c && v > b && v < d);
  return { abajo, arriba: q.S.map(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b), mx = (a + c) / 2, my = (b + d) / 2; let n = [-(d - b) / l, (c - a) / l]; if (dentro(mx + n[0] * .05, my + n[1] * .05)) n = n.map(v => -v); return en(mx, my, ...n, l); }) };
}
