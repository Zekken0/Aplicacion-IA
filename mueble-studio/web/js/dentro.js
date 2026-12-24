// Interiores de castillo: muros con grueso, puertas y ventanas abiertas de verdad, plantas y escaleras.
// Cada función añade su geometría a la obra `o` y deja en o.choque los volúmenes convexos contra los que choca el jugador.
import { box as B, skin, poly, placed } from './solids.js';
import { seq } from './casa.js';
import { arco, marco, cuerpo } from './castillo.js';

const RAD = Math.PI / 180, ANCHO = 1.05, CORTE = 1.05, PISO = .22; // PISO: grueso del suelo de abajo, por encima del césped del patio. // CORTE: lo que se ve de los muros al mirar una planta desde arriba
/** Perfil de muro recortado a una altura. */
const hasta = (P, z) => { const i = P.findIndex(q => q[1] >= z); if (i < 1) return P; const [r0, a] = P[i - 1], [r1, b] = P[i]; return [...P.slice(0, i), [r0 + (r1 - r0) * (z - a) / (b - a), z]]; };
/** Medidas del interior de una torre de radio r; null si no cabe. */
export function planTorre(r, z1) { const t = Math.max(.6, r * .26), rin = r - t; if (rin < 1.5 || z1 < 3.2) return null; const nf = Math.max(1, Math.round(z1 / 4)), w = Math.min(1.4, r * .6); return { t, rin, nf, H: z1 / nf, w, alto: Math.min(w * 1.75, z1 / nf - .5), paso: Math.min(1, rin * .44) }; }
/** Lo mismo para un edificio rectangular. */
export function planBloque(w, d, z, t) { const iw = w - 2 * t, id = d - 2 * t; if (iw < 3.8 || id < 3.2 || z < 3) return null; const nf = Math.max(1, Math.round(z / 4.3)), H = z / nf, a = Math.min(2.2, w * .24); return { t, iw, id, nf, H, w: a, alto: Math.min(a * 1.65, H - .5), largo: Math.min(iw - 1.05, Math.ceil(H / .2) * .28) }; }

// ------------------------------------------------------------ planta redonda o poligonal
const vuelta = (N, a) => { if (N > 8) return 1; const s = 360 / N, q = ((a + 90 + s / 2) % s + s) % s - s / 2; return 1 / Math.cos(q * RAD); };
function angulos(N, a, b) { const s = 360 / N, k0 = -90 - (N > 8 ? 0 : 180 / N), L = [a]; for (let k = Math.ceil((a - k0) / s + 1e-6); k0 + k * s < b - 1e-6; k++) L.push(k0 + k * s); return [...L, b]; }
/** Trozo de muro entre dos ángulos. ro: radio de fuera abajo y arriba. ja, jb: medio ancho del hueco en cada extremo, con jambas paralelas. */
function sector(N, [r0, r1], ri, z0, z1, a, b, ja = 0, jb = 0, za = 0) {
  const lim = j => j ? Math.asin(Math.min(.99, j / ri)) / RAD + 2 : 0, A = angulos(N, a, b).filter((g, i, L) => !i || i === L.length - 1 || (g - a > lim(ja) + .5 && b - g > lim(jb) + .5)), pt = (r, g, z, j, s) => { if (j) { const c = s * RAD, y = N > 8 ? Math.sqrt(Math.max(.01, r * r - j * j)) : r, k = g ? 1 : -1, x = k * j; return [Math.cos(c) * y - Math.sin(c) * x, Math.sin(c) * y + Math.cos(c) * x, z]; } const f = r * vuelta(N, g); return [Math.cos(g * RAD) * f, Math.sin(g * RAD) * f, z]; };
  let l = 0; const S = [], R = A.map((g, i) => { if (i) l += (g - A[i - 1]) * RAD * r0; S.push(l); const j = i === 0 ? ja : i === A.length - 1 ? jb : 0, q = i === 0 ? 1 : 0, c = i === 0 ? a : b, dz = za * i / (A.length - 1); return [pt(r0, j ? q : g, z0 + dz, j, c), pt(ri, j ? q : g, z0 + dz, j, c), pt(ri, j ? q : g, z1 + dz, j, c), pt(r1, j ? q : g, z1 + dz, j, c)]; }); return { ...skin(R), s: S };
}
/** Muro completo entre dos alturas, con huecos en los ángulos dados: [ángulo, medio ancho]. */
export function anillo(N, ro, ri, z0, z1, huecos = []) {
  if (!huecos.length) return [sector(N, ro, ri, z0, z1, -45, 135), sector(N, ro, ri, z0, z1, 135, 315)];
  const H = huecos.map(([a, j]) => [((a + 90) % 360 + 360) % 360 - 90, j]).sort((p, q) => p[0] - q[0]); return H.map(([a, j], i) => { const [b, k] = i + 1 < H.length ? H[i + 1] : [H[0][0] + 360, H[0][1]]; return sector(N, ro, ri, z0, z1, a, b, j, k); });
}
/** Rincones de piedra que convierten un hueco recto en arco apuntado. */
const boca = (w, h, z0, y, fondo) => { const A = arco(w, h, z0), n = (A.length - 1) / 2, L = A.slice(1, n + 1), T = z0 + h + .03, X = w / 2 + .03, M = [[-X, L[0][1]], ...L, [0, T], [-X, T]]; return [poly(M, fondo, y), poly(M.map(([x, z]) => [-x, z]).reverse(), fondo, y)]; };
/** Marco, parteluz y luz de una ventana abierta; su centro en z = 0 y el muro hacia +Y. */
function ventana(o, tipo, k) {
  if (tipo === 'Saeteras') return; const w = .85 * k, h = 2.1 * k; o.fino('sillar', marco(w, h, -h / 2, .16 * k, .24, -.14), B(w + .5 * k, .34, .14 * k, 0, -.02, -h / 2 - .14 * k), B(.07 * k, .1, h * .84, 0, .1, -h / 2), B(w, .08, .06 * k, 0, .1, h * .1));
  if (tipo === 'Ojivas con luz') o.add('luz', poly(arco(w, h, -h / 2), .03, .2));
}
const medio = (tipo, k) => tipo === 'Saeteras' ? .09 * k : .425 * k, alto = (tipo, k) => tipo === 'Saeteras' ? 1.5 * k : 2.1 * k;

/** Torre hueca. pie: [radio, altura]…; azotea: se sale a la terraza de arriba. vanos: [ángulo, altura] */
export function torreHueca(o, { N, r, pie, z1, tipo, vanos, k, azotea, plan, corte = null }) {
  const { rin, nf, H, w, alto: hp, paso } = plan, P = hasta([...pie, [r, z1 + (azotea ? .05 : 0)]], corte === null ? Infinity : corte * H + CORTE), filas = new Map(); for (const [a, z] of vanos) if (corte === null || Math.floor(z / H) < corte) { if (!filas.has(z)) filas.set(z, []); filas.get(z).push(a); }
  const hv = alto(tipo, k), cortes = new Set([hp]); for (const z of filas.keys()) { cortes.add(z - hv / 2); cortes.add(z + hv / 2); } const Z = [...cortes].sort((a, b) => a - b);
  for (let i = 0; i + 1 < P.length; i++) { const [ra, a] = P[i], [rb, b] = P[i + 1], R = z => ra + (rb - ra) * (z - a) / (b - a), L = [a, ...Z.filter(z => z > a + .04 && z < b - .04), b];
    for (let j = 0; j + 1 < L.length; j++) { const u = L[j], v = L[j + 1], m = (u + v) / 2, G = m < hp ? [[-90, w / 2]] : []; for (const [z, A] of filas) if (Math.abs(m - z) < hv / 2) for (const g of A) if (!(m < hp && Math.abs(g + 90) < 40)) G.push([g, medio(tipo, k)]); o.add('muro', anillo(N, [R(u), R(v)], rin, u, v, G)); } }
  const ro = pie[0][0], y = -Math.sqrt(N > 8 ? ro * ro - w * w / 4 : ro * ro) - .04;
  if (corte !== 0) o.add('muro', boca(w, hp, 0, -r + .1, plan.t * .7)); if (corte !== 0) o.add('sillar', marco(w, hp, 0, .22, Math.max(.4, ro - r + .3), y)); if (corte !== 0) hoja(o, w, hp, -rin - .02);
  if (tipo !== 'Saeteras') for (const [a, z] of vanos) { if (corte !== null && Math.floor(z / H) >= corte) continue; if (z - hv / 2 < hp && Math.abs(a + 90) < 40) continue; const q = o.nueva(), c = (N > 8 ? Math.sqrt(r * r - medio(tipo, k) ** 2) : r); q.add('muro', boca(medio(tipo, k) * 2, hv, -hv / 2, .01, plan.t * .8)); ventana(q, tipo, k); o.pon(q, a + 90, Math.cos(a * RAD) * c, Math.sin(a * RAD) * c, z); }
  // plantas y escalera pegada al muro
  const rc = rin - paso, n = Math.ceil(H / .21), giro = Math.min(285, n * .29 / (rin - paso / 2) / RAD), a0 = -38, ah = a0 + giro * .4, a1 = a0 + giro, tope = corte ?? Infinity, tramos = Math.min(tope, nf - (azotea ? 0 : 1));
  o.add('suelo', B(w - .02, plan.t + .3, PISO - .01, 0, -rin - plan.t / 2 + .1, 0), cuerpo(N, [[rin + .02, 0], [rin + .02, PISO]]));
  for (let i = 0; i < 12; i++) { const a = -75 + i * 30; if (i < 11) o.choque.push(sector(24, [r, r], rin, 0, z1, a, a + 30)); else { const g = Math.asin(w / 2 / rin) / RAD; for (const [u, v] of [[-105, -90 - g], [-90 + g, -75]]) if (v > u + .5) o.choque.push(sector(24, [r, r], rin, 0, z1, u, v)); o.choque.push(sector(24, [r, r], rin, hp, z1, -90 - g, -90 + g)); } }
  for (let f = 0; f < tramos; f++) { const z = f * H + (f ? 0 : .02); for (let i = 0; i < n; i++) { const u = a0 + giro * i / n, v = a0 + giro * (i + 1) / n + .3, t = f * H + H * (i + 1) / n; o.add('sillar', sector(N, [rin + .03, rin + .03], rc, Math.max(z, t - .42), t, u, v)); } const m = Math.ceil(giro / 30); for (let i = 0; i < m; i++) { const z = f * H + H * i / m; if (!i && !f) o.choque.push(cuerpo(12, [[rin, 0], [rin, PISO]])); o.choque.push(sector(24, [rin, rin], rc, z - .25, z + .04, a0 + giro * i / m, a0 + giro * (i + 1) / m, 0, 0, H / m)); } }
  for (let f = 1; f <= Math.min(tope, nf - (azotea ? 0 : 1)); f++) { const z = f * H, mat = f === nf ? 'suelo' : 'madera'; o.add(mat, cuerpo(N, [[rc + .06, z - .235], [rc + .06, z - .004]]), sector(N, [rin + .03, rin + .03], rc, z - .24, z, a1, ah + 360)); o.choque.push(cuerpo(12, [[rc, z - .24], [rc, z]])); const T = ah + 360 - a1, m = Math.ceil(T / 40); for (let i = 0; i < m; i++) o.choque.push(sector(24, [rin, rin], rc, z - .24, z, a1 + T * i / m, a1 + T * (i + 1) / m)); }
}
/** Hoja de madera abierta hacia dentro, junto a la jamba. */
function hoja(o, w, h, y) { const g = placed([poly(arco(w * .96, h * .98), .08, 0)], 78, 0, 0), c = Math.cos(78 * RAD), s = Math.sin(78 * RAD); o.add('madera', placed(g, 0, -w / 2 + c * w * .48 + .1, y + .06 + s * w * .48)); }

// ------------------------------------------------------------ planta rectangular
/** Media pared a un lado de un hueco; juntas forman el muro sin tapar nada. */
function pared(L, z0, z1, t, H) {
  if (!H.length) return [B(L, t, z1 - z0, 0, t / 2, z0)]; const out = []; H.sort((a, b) => a.u - b.u);
  H.forEach((q, i) => { const mid = (p, n) => (p.u + p.w / 2 + n.u - n.w / 2) / 2, xa = i ? mid(H[i - 1], q) : -L / 2, xb = i + 1 < H.length ? mid(q, H[i + 1]) : L / 2, a = q.w / 2, T = q.z + q.h, C = q.punta ? arco(q.w, q.h, q.z) : [[-a, q.z], [-a, T], [0, T], [a, T], [a, q.z]], m = (C.length - 1) / 2, pie = q.z <= z0 + .001, izq = C.slice(0, m + 1), der = C.slice(m);
    out.push(poly([[xa, z0], ...(pie ? [] : [[q.u, z0], [q.u, q.z]]), ...izq.map(([x, z]) => [q.u + x, z]), [q.u, z1], [xa, z1]], t, 0), poly([[xb, z0], [xb, z1], [q.u, z1], ...der.map(([x, z]) => [q.u + x, z]), ...(pie ? [] : [[q.u, q.z], [q.u, z0]])], t, 0)); });
  return out;
}
/** Edificio hueco de base w × d y muros hasta z. */
export function bloque(o, { w, d, z, tipo, k, sep, azotea, puerta, lado = 0, plan, abiertas, corte = null }) {
  const { t, iw, id, nf, H, alto: hp, largo } = plan, kk = Math.min(k, (H - 1.6) / 2.1), tope = corte ?? Infinity, sube = Math.min(tope, nf - (azotea ? 0 : 1)), cara = [0, 1, 3][lado] ?? 0;
  for (let c = 0; c < 4; c++) for (let f = 0; f < Math.min(nf, tope + 1); f++) {
    const L = c % 2 ? d - 2 * t : w, D = c % 2 ? w : d, a = -90 + c * 90, n = Math.max(1, Math.round((L - 1.4) / sep)), q = o.nueva(), za = f * H, hv = alto(tipo, kk), zv = za + Math.min(1.05, H - .4 - hv), G = [], conPuerta = puerta && c === cara && !f;
    if (f === tope) { if (conPuerta) for (const s of [-1, 1]) q.add('muro', B((L - plan.w) / 2, t, CORTE, s * (L + plan.w) / 4, t / 2, za)); else q.add('muro', B(L, t, CORTE, 0, t / 2, za)); o.pon(q, a + 90, Math.cos(a * RAD) * D / 2, Math.sin(a * RAD) * D / 2); continue; }
    if (tipo !== 'Sin ventanas' && kk > .25) for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * (L - 1) / n; if (conPuerta && Math.abs(u) < plan.w / 2 + medio(tipo, kk) + .45) continue; if (abiertas) G.push({ u, w: medio(tipo, kk) * 2, h: hv, z: zv, punta: tipo !== 'Saeteras' }); const v = o.nueva(); if (abiertas) ventana(v, tipo, kk); else o.pintada(v, tipo, kk); q.pon(v, 0, u, 0, zv + hv / 2); }
    if (conPuerta) { G.push({ u: 0, w: plan.w, h: hp, z: 0, punta: true }); q.add('sillar', marco(plan.w, hp, 0, .28, .45, -.2)); hoja(q, plan.w, hp, t); }
    q.add('muro', pared(L, za, za + H + (azotea && f === nf - 1 ? .05 : 0), t, G)); o.pon(q, a + 90, Math.cos(a * RAD) * D / 2, Math.sin(a * RAD) * D / 2);
  }
  // zócalo y volúmenes de choque: por caras, con el hueco de la puerta en la suya
  const hz = Math.min(.9, H * .2), C = o.choque; for (let c = 0; c < 4; c++) {
    const lat = c % 2, L = lat ? d + .34 : w + .1, D = (lat ? w : d) / 2, Lm = lat ? d : w, a = -90 + c * 90, con = puerta && c === cara, alza = hz - (lat ? .02 : 0), dw = plan.w / 2 + .35, q = o.nueva(), m = [];
    if (con) { q.add('muro', ...[-1, 1].map(s => B(L / 2 - dw, .26, alza, s * (L / 2 + dw) / 2, -.07, 0))); m.push(...[-1, 1].map(s => B((Lm - plan.w) / 2, t, z, s * (Lm + plan.w) / 4, t / 2, 0)), B(plan.w, t, z - hp, 0, t / 2, hp)); } else { q.add('muro', B(L, .26, alza, 0, -.07, 0)); m.push(B(Lm, t, z, 0, t / 2, 0)); }
    o.pon(q, a + 90, Math.cos(a * RAD) * D, Math.sin(a * RAD) * D); C.push(...placed(m, a + 90, Math.cos(a * RAD) * D, Math.sin(a * RAD) * D));
  }
  if (puerta) { const a = cara * Math.PI / 2 - Math.PI / 2, D = (cara % 2 ? w : d) / 2; o.pon(Object.assign(o.nueva(), { g: { suelo: [B(plan.w - .02, t + .1, PISO - .01, 0, t / 2, 0)] } }), a / RAD + 90, Math.cos(a) * D, Math.sin(a) * D); }
  o.add('suelo', B(iw + .04, id + .04, PISO, 0, 0, 0));
  C.push(B(iw, id, PISO, 0, 0, 0)); const x0 = -iw / 2 + .12, xh = x0 + largo * .4, x1 = x0 + largo, y1 = id / 2, n = Math.ceil(H / .2);
  for (let f = 0; f < sube; f++) { // peldaños arriba y losa inclinada debajo
    const v = f * H, b = f ? 0 : .03, g = largo / n, e = H / n, P = [[x0, v + b], [x0 + g * 1.7, v + b], [x1, v + H - .34 - e], [x1, v + H]]; for (let i = n - 1; i >= 0; i--) { P.push([x0 + g * i, v + e * (i + 1)]); if (i) P.push([x0 + g * i, v + e * i]); } o.add('sillar', poly(P, ANCHO, y1 - ANCHO));
    C.push(skin([y1, y1 - ANCHO].map(y => [[x0, y, f * H - .3], [x0, y, f * H + .02], [x1, y, f * H + H], [x1, y, f * H + H - .3]]))); }
  for (let f = 1; f <= sube; f++) { const v = f * H, e = .26, L = [[-iw / 2 - .02, xh], [x1, iw / 2 + .02]].filter(([a, b]) => b - a > .05).map(([a, b]) => B(b - a, ANCHO + .02, e, (a + b) / 2, y1 - ANCHO / 2 + .01, v - e)); L.push(B(iw + .04, id - ANCHO + .02, e, 0, -ANCHO / 2 - .01, v - e)); o.add(f === nf ? 'suelo' : 'madera', L); C.push(...L);
    const yb = y1 - ANCHO - .06, ln = x1 - xh - .1; o.fino('madera', B(ln, .07, .07, (xh + x1) / 2, yb, v + .92), ...seq(Math.max(2, Math.round(ln / .7)) + 1).map((_, i, A) => B(.06, .06, .92, xh + .05 + ln * i / (A.length - 1), yb, v)), B(.07, ANCHO, .07, xh + .02, y1 - ANCHO / 2, v + .92)); }
}
/** Suelo útil de cada planta: { z, x, y, w, d, h, planta, puerta } en coordenadas de la pieza. */
export function salasDe(plan, redonda, azotea) {
  return seq(plan.nf).map(f => { const con = f < plan.nf - (azotea ? 0 : 1) || f > 0, z = f * plan.H + (f ? 0 : PISO), h = plan.H - .3; if (redonda) { const s = (plan.rin - (con ? plan.paso : 0)) * 1.4; return { z, x: 0, y: 0, w: s, d: s, h, planta: f, puerta: f ? 0 : plan.w }; } const q = con ? ANCHO + .15 : 0; return { z, x: 0, y: -q / 2, w: plan.iw, d: plan.id - q, h, planta: f, puerta: f ? 0 : plan.w }; });
}
