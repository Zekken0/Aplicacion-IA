// Interiores de castillo: muros con grueso, puertas y ventanas abiertas de verdad, plantas y escaleras.
// Cada función añade su geometría a la obra `o` y deja en o.choque los volúmenes convexos contra los que choca el jugador.
import { box as B, skin, poly, placed, gira } from './solids.js';
import { seq } from './casa.js';
import { arco, marco, cuerpo } from './castillo.js';
import { esquinas, mitad, orden } from './formas.js';
import { region } from './rects.js';
import { VANOS, dibujaVano, esPuerta, seTocan } from './vanos.js';

const RAD = Math.PI / 180, ANCHO = 1.05, CORTE = 1.05; export const PISO = .22; // PISO: grueso del suelo de abajo, por encima del césped del patio. // CORTE: lo que se ve de los muros al mirar una planta desde arriba
/** Perfil de muro recortado a una altura. */
const hasta = (P, z) => { const i = P.findIndex(q => q[1] >= z); if (i < 1) return P; const [r0, a] = P[i - 1], [r1, b] = P[i]; return [...P.slice(0, i), [r0 + (r1 - r0) * (z - a) / (b - a), z]]; };
/** Medidas del interior de una torre de radio r; null si no cabe. */
export function planTorre(r, z1) { const t = Math.max(.6, r * .26), rin = r - t; if (rin < 1.5 || z1 < 3.2) return null; const nf = Math.max(1, Math.round(z1 / 4)), w = Math.min(1.4, r * .6); return { t, rin, nf, H: z1 / nf, w, alto: Math.min(w * 1.75, z1 / nf - .5), paso: Math.min(1, rin * .44) }; }
/** Lo mismo para un edificio rectangular, con más plantas si la escalera saldría demasiado empinada. */
export function planBloque(w, d, z, t) { const iw = w - 2 * t, id = d - 2 * t; if (iw < 3.8 || id < 3.2 || z < 3) return null; const tramo = H => Math.min(iw - 1.05, Math.ceil(H / .2) * .28), sube = n => z / n / tramo(z / n) < .9; let nf = Math.max(1, Math.round(z / 4.3)); if (nf > 1 || !sube(1)) { let n = nf; while (!sube(n) && z / (n + 1) >= 2.45) n++; if (sube(n)) nf = n; } const H = z / nf, a = Math.min(2.2, w * .24); return { t, iw, id, nf, H, w: a, alto: Math.min(a * 1.65, H - .5), largo: tramo(H) }; }

// ------------------------------------------------------------ planta redonda o poligonal
const vuelta = (N, a) => { if (N > 8) return 1; const s = 360 / N, q = ((a + 90 + s / 2) % s + s) % s - s / 2; return 1 / Math.cos(q * RAD); };
function angulos(N, a, b) { const s = 360 / N, k0 = -90 - (N > 8 ? 0 : 180 / N), L = [a]; for (let k = Math.ceil((a - k0) / s + 1e-6); k0 + k * s < b - 1e-6; k++) L.push(k0 + k * s); return [...L, b]; }
/** Trozo de muro entre dos ángulos. ro: radio de fuera abajo y arriba. ja, jb: distancia de cada jamba al eje de su hueco, si la hay; son paralelas a él. */
function sector(N, [r0, r1], ri, z0, z1, a, b, ja = null, jb = null, za = 0) {
  const giro = (j, k) => j === null ? 0 : (N > 8 ? Math.asin(Math.max(-.99, Math.min(.99, j / ri))) : Math.atan2(j, ri)) / RAD + (N > 8 ? k : 0), ea = a + giro(ja, 2), eb = b + giro(jb, -2), I = angulos(N, Math.min(a, ea), Math.max(b, eb)).slice(1, -1), A = [a, ...I.filter(g => g > ea + (N > 8 ? .5 : .05) && g < eb - (N > 8 ? .5 : .05)), b], pt = (r, g, z, j, s) => { if (j !== null) { const c = s * RAD, y = N > 8 ? Math.sqrt(Math.max(.01, r * r - j * j)) : r, x = j; return [Math.cos(c) * y - Math.sin(c) * x, Math.sin(c) * y + Math.cos(c) * x, z]; } const f = r * vuelta(N, g); return [Math.cos(g * RAD) * f, Math.sin(g * RAD) * f, z]; };
  let l = 0; const S = [], R = A.map((g, i) => { if (i) l += (g - A[i - 1]) * RAD * r0; S.push(l); const j = i === 0 ? ja : i === A.length - 1 ? jb : null, c = i === 0 ? a : b, dz = za * i / (A.length - 1); return [pt(r0, g, z0 + dz, j, c), pt(ri, g, z0 + dz, j, c), pt(ri, g, z1 + dz, j, c), pt(r1, g, z1 + dz, j, c)]; }); return { ...skin(R), s: S };
}
/** Huecos en orden de giro, con el ángulo real de su centro: [ángulo, medio ancho, distancia al eje, centro]. */
const enOrden = (H, ri) => H.map(([a, j, x = 0]) => { const e = a + Math.atan2(x, ri) / RAD, g = ((e + 90) % 360 + 360) % 360 - 90; return [a + g - e, j, x, g]; }).sort((p, q) => p[3] - q[3]);
/** Muro completo entre dos alturas, con huecos en los ángulos dados: [ángulo, medio ancho, distancia al eje]. */
export function anillo(N, ro, ri, z0, z1, huecos = []) {
  if (!huecos.length) return [sector(N, ro, ri, z0, z1, -45, 135), sector(N, ro, ri, z0, z1, 135, 315)];
  const H = enOrden(huecos, ri); return H.map(([a, j, x], i) => { const [b, k, u] = i + 1 < H.length ? H[i + 1] : [H[0][0] + 360, H[0][1], H[0][2]]; return sector(N, ro, ri, z0, z1, a, b, x + j, u - k); });
}
/** Rincones de piedra que convierten un hueco recto en arco apuntado. */
const boca = (w, h, z0, y, fondo) => { const A = arco(w, h, z0), n = (A.length - 1) / 2, L = A.slice(1, n + 1), T = z0 + h + .03, X = w / 2 + .03, M = [[-X, L[0][1]], ...L, [0, T], [-X, T]]; return [poly(M, fondo, y), poly(M.map(([x, z]) => [-x, z]).reverse(), fondo, y)]; };
/** Marco, parteluz y luz de una ventana abierta; su centro en z = 0 y el muro hacia +Y. */
function ventana(o, tipo, k) {
  if (tipo === 'Saeteras') return; const w = .85 * k, h = 2.1 * k; o.fino('sillar', marco(w, h, -h / 2, .16 * k, .24, -.14), B(w + .5 * k, .34, .14 * k, 0, -.02, -h / 2 - .14 * k), B(.07 * k, .1, h * .84, 0, .1, -h / 2), B(w, .08, .06 * k, 0, .1, h * .1));
  if (tipo === 'Ojivas con luz') o.add('luz', poly(arco(w, h, -h / 2), .03, .2));
}
const medio = (tipo, k) => tipo === 'Saeteras' ? .09 * k : .425 * k, alto = (tipo, k) => tipo === 'Saeteras' ? 1.5 * k : 2.1 * k;

/** Subida continua en espiral para el juego: sin un solo canto en el que tropezar. */
function rampa(ro, ri, z, H, a0, giro, n) {
  const paso = giro / n, m = Math.ceil((giro + paso) / 6), P = (r, a, h) => [r * Math.cos(a * RAD), r * Math.sin(a * RAD), h], R = seq(m + 1).map(i => { const a = a0 - paso + (giro + paso) * i / m, h = z + H * (i / m); return [P(ro, a, h - .3), P(ri, a, h - .3), ...[0, .25, .5, .75, 1].map(f => P(ri + (ro - ri) * f, a, h))]; }), t = a0 - paso, k = H / ((giro + paso) * RAD) / ((ro + ri) / 2), R0 = R[0].map(v => [v[0] + Math.sin(t * RAD) * .24, v[1] - Math.cos(t * RAD) * .24, v[2] - .24 * k - .004]), L = [R0, ...R];
  return { ...skin(L), concava: true, trozos: L.slice(1).map((r, i) => skin([L[i], r])) };
}
/** Torre hueca. pie: [radio, altura]…; azotea: se sale a la terraza de arriba. vanos: [ángulo, altura]; propios: los puestos a mano, que mandan sobre los demás. */
export function torreHueca(o, { N, r, pie, z1, tipo, vanos: todos, k, azotea, plan, corte = null, propios = [], p }) {
  const { rin, nf, H, w, alto: hp, paso } = plan, mia = !propios.some(v => esPuerta(v) && !v.z), hv0 = alto(tipo, k), vanos = todos.filter(([a, z]) => !propios.some(v => seTocan('ctorre', p, v, { a: ((a + 180) % 360 + 360) % 360 - 180, u: 0, z: z - hv0 / 2, w: 2 * medio(tipo, k), h: hv0 }))), H0 = propios.filter(v => corte === null || Math.floor(v.z / H + .01) < corte || esPuerta(v) && Math.floor(v.z / H + .01) === corte), P = hasta([...pie, [r, z1 + (azotea ? .05 : 0)]], corte === null ? Infinity : corte * H + CORTE), filas = new Map(); for (const [a, z] of vanos) if (corte === null || Math.floor(z / H) < corte) { if (!filas.has(z)) filas.set(z, []); filas.get(z).push(a); }
  const hv = hv0, cortes = new Set(mia ? [hp] : []); for (const v of H0) { if (v.z) cortes.add(v.z); cortes.add(v.z + v.h); } for (const z of filas.keys()) { cortes.add(z - hv / 2); cortes.add(z + hv / 2); } const Z = [...cortes].sort((a, b) => a - b).filter((z, i, L) => !i || z - L[i - 1] > .003);
  for (let i = 0; i + 1 < P.length; i++) { const [ra, a] = P[i], [rb, b] = P[i + 1], R = z => ra + (rb - ra) * (z - a) / (b - a), L = [a, ...Z.filter(z => z > a + .04 && z < b - .04), b];
    for (let j = 0; j + 1 < L.length; j++) { const u = L[j], v = L[j + 1], m = (u + v) / 2, G = [...(m < hp && mia ? [[-90, w / 2]] : []), ...H0.filter(q => m > q.z && m < q.z + q.h).map(q => [q.a, q.w / 2, q.u])]; for (const [z, A] of filas) if (Math.abs(m - z) < hv / 2) for (const g of A) if (!(mia && m < hp && Math.abs(g + 90) < 40)) G.push([g, medio(tipo, k)]); o.add('muro', anillo(N, [R(u), R(v)], rin, u, v, G)); } }
  const ro = pie[0][0], y = -Math.sqrt(N > 8 ? ro * ro - w * w / 4 : ro * ro) - .04;
  if (corte !== 0 && mia) { o.add('muro', boca(w, hp, 0, -r + .1, plan.t * .7)); o.add('sillar', marco(w, hp, 0, .22, Math.max(.4, ro - r + .3), y)); hoja(o, w, hp, -rin - .02); }
  for (const v of H0) { if (corte !== null && Math.floor(v.z / H + .01) >= corte) continue; const R = v.z || !esPuerta(v) ? r : ro, c = N > 8 ? Math.sqrt(R * R - v.w * v.w / 4) : R, q = o.nueva(), a = v.a * RAD; rincones(q, v, R - r + .02, plan.t * .8); dibujaVano(q, v, { t: plan.t + R - r }); if (!v.z && esPuerta(v)) q.add('suelo', B(v.w - .02, plan.t + .3 + R - r, PISO - .01, 0, (plan.t + R - r) / 2, 0)); o.pon(q, v.a + 90, Math.cos(a) * c - Math.sin(a) * v.u, Math.sin(a) * c + Math.cos(a) * v.u, v.z); }
  if (tipo !== 'Saeteras') for (const [a, z] of vanos) { if (corte !== null && Math.floor(z / H) >= corte) continue; if (mia && z - hv / 2 < hp && Math.abs(a + 90) < 40) continue; const q = o.nueva(), c = (N > 8 ? Math.sqrt(r * r - medio(tipo, k) ** 2) : r); q.add('muro', boca(medio(tipo, k) * 2, hv, -hv / 2, .01, plan.t * .8)); ventana(q, tipo, k); o.pon(q, a + 90, Math.cos(a * RAD) * c, Math.sin(a * RAD) * c, z); }
  // plantas y escalera pegada al muro
  const rc = rin - paso, n = Math.ceil(H / .21), giro = Math.min(285, n * .29 / (rin - paso / 2) / RAD), a0 = -38, ah = a0 + giro * Math.min(.4, Math.max(.04, (H - 2.4) / H)), a1 = a0 + giro, tope = corte ?? Infinity, tramos = Math.min(tope, nf - (azotea ? 0 : 1));
  if (mia) o.add('suelo', B(w - .02, plan.t + .3, PISO - .01, 0, -rin - plan.t / 2 + .1, 0)); o.add('suelo', cuerpo(N, [[rin + .02, 0], [rin + .02, PISO]]));
  const D = [...(mia ? [{ a: -90, u: 0, z: 0, w, h: hp }] : []), ...propios.filter(esPuerta)], ZD = [...new Set([0, z1, ...D.flatMap(v => [v.z, v.z + v.h])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ZD.length; i++) { const u = ZD[i], v = ZD[i + 1], A = enOrden(D.filter(q => q.z < (u + v) / 2 && q.z + q.h > (u + v) / 2).map(q => [q.a, q.w / 2, q.u]), rin); if (v - u < .02) continue; const pieza = (a, b) => { const n = Math.ceil((b - a) / 30 - .01); for (let j = 0; j < n; j++) o.choque.push(sector(24, [r, r], rin, u, v, a + (b - a) * j / n, a + (b - a) * (j + 1) / n)); }; if (!A.length) pieza(-90, 270); A.forEach(([a, j, x], i) => { const [b, k, s] = i + 1 < A.length ? A[i + 1] : [A[0][0] + 360, A[0][1], A[0][2]], e = a + Math.atan2(x + j, rin) / RAD, f = b + Math.atan2(s - k, rin) / RAD; if (f > e + .5) pieza(e, f); }); }
  for (let f = 0; f < tramos; f++) { const z = f * H + (f ? 0 : .02); for (let i = 0; i < n; i++) { const u = a0 + giro * i / n, v = a0 + giro * (i + 1) / n + .3, t = f * H + H * (i + 1) / n; o.add('sillar', sector(N, [rin + .03, rin + .03], rc, Math.max(z, t - .42), t, u, v)); } if (!f) o.choque.push(cuerpo(12, [[rin, 0], [rin, PISO]])); o.choque.push(rampa(rin, rc, f * H, H, a0, giro, n)); }
  for (let f = 1; f <= Math.min(tope, nf - (azotea ? 0 : 1)); f++) { const z = f * H, mat = f === nf ? 'suelo' : 'madera'; o.add(mat, cuerpo(N, [[rc + .06, z - .235], [rc + .06, z - .004]]), sector(N, [rin + .03, rin + .03], rc, z - .24, z, a1, ah + 360)); o.choque.push(cuerpo(12, [[rc, z - .24], [rc, z]])); const T = ah + 360 - a1, m = Math.ceil(T / 40); for (let i = 0; i < m; i++) o.choque.push(sector(24, [rin, rin], rc, z - .24, z, a1 + T * i / m, a1 + T * (i + 1) / m)); }
}
/** Esquinas de piedra que dan su forma a un hueco cortado en rectángulo. */
const rincones = (q, v, y, fondo) => q.add('muro', esquinas(VANOS[v.tipo][2], v.w, v.h).map(P => poly(P, fondo, y)));
/** Hoja de madera abierta hacia dentro, junto a la jamba. */
function hoja(o, w, h, y) { const g = placed([poly(arco(w * .96, h * .98), .08, 0)], 78, 0, 0), c = Math.cos(78 * RAD), s = Math.sin(78 * RAD); o.add('madera', gira(placed(g, 0, -w / 2 + c * w * .48 + .1, y + .06 + s * w * .48), -w / 2 + .06, y + .06, 0, -78, { paso: true, ab: true, c: [0, y, 1.1] })); }

// ------------------------------------------------------------ planta rectangular
/** Media pared a un lado de un hueco; juntas forman el muro sin tapar nada. */
function pared(L, z0, z1, t, H) {
  if (!H.length) return [B(L, t, z1 - z0, 0, t / 2, z0)]; const out = []; H.sort((a, b) => a.u - b.u);
  H.forEach((q, i) => { const mid = (p, n) => (p.u + p.w / 2 + n.u - n.w / 2) / 2, xa = i ? mid(H[i - 1], q) : -L / 2, xb = i + 1 < H.length ? mid(q, H[i + 1]) : L / 2, a = q.w / 2, T = q.z + q.h, M = q.forma && mitad(q.forma, q.w, q.h).map(([x, z]) => [x, z + q.z]), C = M ? [...M.slice(0, -1).map(([x, z]) => [-x, z]), ...M.slice().reverse()] : q.punta ? arco(q.w, q.h, q.z) : [[-a, q.z], [-a, T], [0, T], [a, T], [a, q.z]], m = (C.length - 1) / 2, pie = q.z <= z0 + .001, izq = C.slice(0, m + 1), der = C.slice(m);
    out.push(...[[[xa, z0], ...(pie ? [] : [[q.u, z0], [q.u, q.z]]), ...izq.map(([x, z]) => [q.u + x, z]), [q.u, z1], [xa, z1]], [[xb, z0], [xb, z1], [q.u, z1], ...der.map(([x, z]) => [q.u + x, z]), ...(pie ? [] : [[q.u, q.z], [q.u, z0]])]].map(P => poly(q.forma ? orden(P) : P, t, 0))); });
  return out;
}
/** Edificio hueco de base w × d y muros hasta z. */
export function bloque(o, { w, d, z, tipo, k, sep, azotea, puerta: con0, lado = 0, plan, abiertas, corte = null, propios = [] }) {
  const puerta = con0 && !propios.some(v => esPuerta(v) && !v.z), deCara = c => propios.filter(v => Math.abs(v.a - (c === 3 ? 180 : c * 90 - 90)) < 1), { t, iw, id, nf, H, alto: hp, largo } = plan, kk = Math.min(k, (H - 1.6) / 2.1), tope = corte ?? Infinity, sube = Math.min(tope, nf - (azotea ? 0 : 1)), cara = [0, 1, 3][lado] ?? 0;
  for (let c = 0; c < 4; c++) for (let f = 0; f < Math.min(nf, tope + 1); f++) {
    const L = c % 2 ? d - 2 * t : w, D = c % 2 ? w : d, a = -90 + c * 90, n = Math.max(1, Math.round((L - 1.4) / sep)), q = o.nueva(), za = f * H, hv = alto(tipo, kk), zv = za + Math.min(1.05, H - .4 - hv), G = [], conPuerta = puerta && c === cara && !f;
    const mios = deCara(c).filter(v => Math.floor(v.z / H + .01) === f), P0 = [...(conPuerta ? [{ u: 0, w: plan.w, z: za, h: hp }] : []), ...mios.filter(esPuerta)];
    if (f === tope) { for (const [a, b, e, g] of region([[-L / 2, 0, L / 2, CORTE]], P0.map(v => [v.u - v.w / 2, -1, v.u + v.w / 2, 9])).strips()) q.add('muro', B(e - a, t, g - b, (a + e) / 2, t / 2, za + b)); o.pon(q, a + 90, Math.cos(a * RAD) * D / 2, Math.sin(a * RAD) * D / 2); continue; }
    if (tipo !== 'Sin ventanas' && kk > .25) for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * (L - 1) / n; if (conPuerta && Math.abs(u) < plan.w / 2 + medio(tipo, kk) + .45 || mios.some(v => Math.abs(v.u - u) < v.w / 2 + medio(tipo, kk) + .3)) continue; o.autos.push({ a, u, z: zv, w: 2 * medio(tipo, kk), h: hv, tipo }); if (abiertas) G.push({ u, w: medio(tipo, kk) * 2, h: hv, z: zv, punta: tipo !== 'Saeteras' }); const v = o.nueva(); if (abiertas) ventana(v, tipo, kk); else o.pintada(v, tipo, kk); q.pon(v, 0, u, 0, zv + hv / 2); }
    if (conPuerta) { G.push({ u: 0, w: plan.w, h: hp, z: 0, punta: true }); q.add('sillar', marco(plan.w, hp, 0, .28, .45, -.2)); hoja(q, plan.w, hp, t); }
    for (const v of mios) { if (conPuerta && Math.abs(v.u) < (plan.w + v.w) / 2 + .1) continue; const s = o.nueva(); G.push({ u: v.u, w: v.w, h: v.h, z: v.z, forma: VANOS[v.tipo][2] }); dibujaVano(s, v, { t }); if (!v.z && esPuerta(v)) s.add('suelo', B(v.w - .02, t + .1, PISO - .01, 0, t / 2, 0)); q.pon(s, 0, v.u, 0, v.z); }
    q.add('muro', pared(L, za, za + H + (azotea && f === nf - 1 ? .05 : 0), t, G)); o.pon(q, a + 90, Math.cos(a * RAD) * D / 2, Math.sin(a * RAD) * D / 2);
  }
  // zócalo y volúmenes de choque: por caras, con el hueco de la puerta en la suya
  const hz = Math.min(.9, H * .2), C = o.choque; for (let c = 0; c < 4; c++) {
    const lat = c % 2, L = lat ? d + .34 : w + .1, D = (lat ? w : d) / 2, Lm = lat ? d : w, a = -90 + c * 90, alza = hz - (lat ? .02 : 0), q = o.nueva(), P = [...(puerta && c === cara ? [{ u: 0, w: plan.w, z: 0, h: hp }] : []), ...deCara(c).filter(esPuerta)], caja = ([x0, z0, x1, z1], g, y) => B(x1 - x0, g, z1 - z0, (x0 + x1) / 2, y, z0);
    q.add('muro', region([[-L / 2, 0, L / 2, alza]], P.filter(v => v.z < hz).map(v => [v.u - v.w / 2 - .35, -1, v.u + v.w / 2 + .35, 9])).strips().map(s => caja(s, .26, -.07)));
    const m = region([[-Lm / 2, 0, Lm / 2, z]], P.map(v => [v.u - v.w / 2, v.z, v.u + v.w / 2, v.z + v.h])).strips().map(s => caja(s, t, t / 2));
    o.pon(q, a + 90, Math.cos(a * RAD) * D, Math.sin(a * RAD) * D); C.push(...placed(m, a + 90, Math.cos(a * RAD) * D, Math.sin(a * RAD) * D));
  }
  if (puerta) { const a = cara * Math.PI / 2 - Math.PI / 2, D = (cara % 2 ? w : d) / 2; o.pon(Object.assign(o.nueva(), { g: { suelo: [B(plan.w - .02, t + .1, PISO - .01, 0, t / 2, 0)] } }), a / RAD + 90, Math.cos(a) * D, Math.sin(a) * D); }
  o.add('suelo', B(iw + .04, id + .04, PISO, 0, 0, 0));
  C.push(B(iw, id, PISO, 0, 0, 0)); const x0 = -iw / 2 + .12, xh = x0 + largo * Math.min(.4, Math.max(.04, (H - 2.4) / H)), x1 = x0 + largo, y1 = id / 2, n = Math.ceil(H / .2);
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
