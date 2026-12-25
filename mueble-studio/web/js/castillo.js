// Piezas de castillo: torres, murallas, puertas, palacios, puentes y peñones. Son grandes y por fuera; por dentro son macizas.
// Todas comparten los nombres de sus partes, para poder cambiar el material del castillo entero de una vez.
// Lo marcado con `fino` (ménsulas, marcos, rejas) desaparece en los niveles de detalle lejanos.
import { box as B, skin, loft, lathe, leg, rodZ, poly, placed, alza, gira, corre } from './solids.js';
import { num, int, sel, bool, seq } from './casa.js';
import { torreHueca, bloque, anillo, planTorre, planBloque, salasDe } from './dentro.js';
import { esquinas } from './formas.js';
import { region } from './rects.js';
import { VANOS, dibujaVano, pintarVanos, esPuerta, seTocan, encajar, lugar } from './vanos.js';

const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, azar = i => { const s = Math.sin(i * 91.7 + 4.3) * 24634.6345; return s - Math.floor(s); };
/** Partes: [etiqueta, material, color]. Las que no llevan etiqueta no se editan. */
export const PARTES = {
  muro: ['Piedra', 'sillar', '#b9ac96'], sillar: ['Adornos', 'hormigon', '#a59a86'], tejado: ['Tejados', 'pizarra', '#4a525a'], madera: ['Madera', 'nogal', '#5f412b'], roca: ['Roca', 'hormigon', '#8d8069'], suelo: ['Suelo', 'piedra', '#b5a582'],
  tela: ['Banderas', 'lino', '#a5352c'], hierba: ['Hierba', 'cesped', '#7c9550'], agua: ['Agua', 'agua', '#3d7f8c'], hierro: ['', 'negro', '#26282a'], vano: ['', 'hoja', '#1b1a19'], luz: ['', 'luz', '#ffb648'],
};
const fino = L => L.map(s => ({ ...s, fino: true }));
/** Reúne sólidos por parte; `pon` añade otro grupo girado y trasladado. */
class Obra {
  g = {}; choque = []; autos = []; // autos: ventanas repartidas solas, por si se quieren mover una a una
  constructor(det = true) { this.det = det; }
  nueva() { return new Obra(this.det); }
  /** Ventana sin abrir, para el detalle ligero. */
  pintada(o, tipo, k) { o.pon(hueco(tipo, false, k)); }
  add(k, ...L) { (this.g[k] ||= []).push(...L.flat()); return this; }
  fino(k, ...L) { if (this.det) this.add(k, fino(L.flat())); return this; }
  pon(o, deg = 0, x = 0, y = 0, z = 0) { for (const k in o.g) this.add(k, alza(placed(o.g[k], deg, x, y), z)); return this; }
}

// ------------------------------------------------------------ formas
/** Tubo redondo con la piedra siguiendo la curva. pares: [radio, altura]. */
export function redondo(pares, n = 24, tile = 4.8) {
  const R = Math.max(...pares.map(p => p[0])), v = [0]; for (let i = 1; i < pares.length; i++) v.push(v[i - 1] + Math.hypot(pares[i][0] - pares[i - 1][0], pares[i][1] - pares[i - 1][1]));
  return { ...lathe(pares.map(([r, z]) => [Math.max(r, .015), z]), 0, 0, 1, n), rot: [0, 0, 90], cil: { L: Math.max(1, Math.round(2 * Math.PI * R / tile)) * tile, v } };
}
/** Prisma de N lados con un lado mirando al frente; r es la distancia al centro de cada lado. */
const planta = (N, r) => seq(N).map(i => { const a = (-90 - 180 / N + i * 360 / N) * RAD, R = r / Math.cos(Math.PI / N); return [Math.cos(a) * R, Math.sin(a) * R]; });
const lados = (N, pares) => skin(pares.map(([r, z]) => planta(N, Math.max(r, .012)).map(([x, y]) => [x, y, z])));
export const cuerpo = (N, pares, tile) => N > 8 ? redondo(pares, N, tile) : lados(N, pares);
/** Tronco de pirámide de base rectangular. */
const tronco = (w0, d0, z0, w1, d1, z1) => skin([[w0, d0, z0], [w1, d1, z1]].map(([w, d, z]) => [[-w / 2, -d / 2, z], [w / 2, -d / 2, z], [w / 2, d / 2, z], [-w / 2, d / 2, z]]));
/** Contorno de un arco en punta o de medio punto, de izquierda a derecha y con el pie en z0. */
export function arco(w, h, z0 = 0, punta = true, n = 5) {
  const a = w / 2, f = punta ? w * .866 : a, s = z0 + h - f, L = seq(n + 1).map(i => punta ? [a - w * Math.cos(i / n * 60 * RAD), s + w * Math.sin(i / n * 60 * RAD)] : [-a * Math.cos(i / n * 90 * RAD), s + a * Math.sin(i / n * 90 * RAD)]);
  return [[-a, z0], ...L, ...L.slice(0, -1).reverse().map(([x, z]) => [-x, z]), [a, z0]];
}
/** Marco que rodea un arco, abierto por abajo. */
export function marco(w, h, z0, t, d, y0, punta = true) { const I = arco(w, h, z0, punta), O = arco(w + 2 * t, h + t * (punta ? 1.6 : 1), z0, punta); return poly([...O, ...I.reverse()], d, y0); }

/** Hueco pintado sobre el muro, mirando a -Y en y = 0. */
function hueco(tipo, det, k = 1) {
  const o = new Obra(det); if (tipo === 'Saeteras') { o.add('vano', B(.14 * k, .12, 1.5 * k, 0, 0, -.75 * k)); o.fino('vano', B(.42 * k, .115, .13 * k, 0, 0, .1 * k)); return o; }
  const w = .85 * k, h = 2.1 * k; o.add(tipo === 'Ojivas con luz' ? 'luz' : 'vano', poly(arco(w, h, -h / 2), .16, -.05)); o.fino('sillar', marco(w, h, -h / 2, .16 * k, .24, -.14), B(w + .5 * k, .34, .14 * k, 0, -.02, -h / 2 - .14 * k)); o.fino(tipo === 'Ojivas con luz' ? 'hierro' : 'sillar', B(.07 * k, .1, h * .84, 0, -.03, -h / 2), B(w, .08, .06 * k, 0, -.03, h * .1)); return o;
}
/** Medidas de una ventana de las que se reparten solas. */
const tipoVano = (tipo, k) => tipo === 'Saeteras' ? { w: .18 * k, h: 1.5 * k } : { w: .85 * k, h: 2.1 * k };
const VENTANAS = ['Saeteras', 'Ojivas', 'Ojivas con luz', 'Sin ventanas'];

/** Recorre el borde de una planta cerrada: f(x, y, giro, paso) por cada almena. */
function borde(N, r, paso, f) {
  if (N > 8) { const n = Math.max(6, Math.round(2 * Math.PI * r / paso)); for (const i of seq(n)) { const a = i / n * 360; f(Math.cos(a * RAD) * r, Math.sin(a * RAD) * r, a + 90, 2 * Math.PI * r / n); } return; }
  const L = 2 * r * Math.tan(Math.PI / N), n = Math.max(1, Math.round(L / paso)); for (const s of seq(N)) { const a = -90 + s * 360 / N, c = Math.cos(a * RAD), q = Math.sin(a * RAD); for (const i of seq(n)) { const u = (i + .5 - n / 2) * L / n; f(c * r - q * u, q * r + c * u, a + 90, L / n); } }
}
/** Coronación almenada sobre una planta de N lados. Devuelve la altura del remate. */
function almenas(o, N, r, z, volada, k = 1, terraza = false) {
  const e = volada ? .42 * k : 0, R = r + e, t = .4 * k, p = .62 * k, H = .85 * k, z0 = volada ? z - .55 * k : z;
  if (volada) borde(N, r, 1.05 * k, (x, y, g) => o.fino('sillar', placed([{ ...tronco(.3 * k, .1, 0, .34 * k, e * 2, .6 * k), at: [0, 0, z0 - .55 * k] }], g, x, y)));
  if (terraza) { if (volada) o.add('muro', anillo(N, [R - .01, R - .01], r - .1, z0, z + .05)); o.add('muro', anillo(N, [R, R], R - t, z, z + p)); } else o.add('muro', cuerpo(N, [[volada ? r + .02 : r, z0], [R, z0 + (volada ? .02 : 0)], [R, z + p], [R - t, z + p], [R - t, z + .05], [(R - t) * .5, z + .05]]));
  borde(N, R - t / 2, 1.5 * k, (x, y, g, paso) => o.add('muro', placed([B(paso * .56, t, H, 0, 0, z + p - .02)], g, x, y))); return z + p + H;
}
/** Tejado en punta con su aguja. */
function cono(o, N, r, z, h, det) { const R = r * 1.16; o.add('tejado', cuerpo(N, [[R, z], [R, z + .08], [R * .8, z + h * .17], [.03, z + h]], 3)); o.add('hierro', leg([0, 0, z + h * 1.14], [0, 0, z + h * .96], .012, .05)); if (det) borde(N, r, 1.15, (x, y, g) => o.fino('sillar', placed([B(.26, .34, .3, 0, 0, z - .3)], g, x, y))); }
function bandera(o, x, y, z, h = 3, k = 1) {
  o.add('hierro', rodZ(h, .035 * k, x, y, z + h / 2)); const L = 1.5 * k, H = .85 * k, n = 6;
  o.add('tela', skin(seq(n + 1).map(i => { const t = i / n, u = x + .03 + L * t, v = y + Math.sin(t * 6) * .13 * k * t, a = z + h - .1 - t * .16 * k, b = a - H * (1 - t * .45); return [[u, v - .012, b], [u, v + .012, b], [u, v + .012, a], [u, v - .012, a]]; })));
}
/** Torre entera, con el pie en el suelo. */
function torre({ N = 24, r, h, base = 'Talud', remate = 'Almenas', ventanas = 'Saeteras', puerta = false, bandera: b = false, det = true, giro = 0, techo = 1.7, interior = false, corte = null, p = null }) {
  const o = new Obra(det), punta = remate === 'Cono' || remate === 'Aguja', kc = Math.min(1, Math.max(.55, r / 2.4)), alto = remate === 'Aguja' ? r * 4.2 : r * 2 * techo, mixto = remate === 'Cono sobre almenas', gal = remate === 'Galería de madera', G = Math.min(2.6, r * .8);
  const z1 = punta ? Math.max(h * .4, h - alto) : gal ? Math.max(h * .4, h - r * 2 - G) : mixto ? Math.max(h * .4, h - alto * .7 - 1.4 * kc) : h - 1.47 * kc, tb = Math.min(h * .16, 2.4), pie = base === 'Recta' ? [[r, 0]] : base === 'Talud' ? [[r * 1.17, 0], [r, tb]] : [[r * 1.2, 0], [r * 1.2, tb * .3], [r * 1.13, tb * .36], [r * 1.13, tb * .62], [r * 1.06, tb * .68], [r * 1.06, tb * .95], [r, tb]];
  const alto1 = remate === 'Ruina' ? h * .5 : z1, plan = interior && remate !== 'Ruina' ? planTorre(r, z1) : null, hueca = !!plan, azotea = hueca && remate.startsWith('Almenas'), kv = Math.min(1, r / 1.7), abre = det && ventanas !== 'Sin ventanas' ? ventanas : 'Saeteras', vanos = [];
  const filas = Math.max(1, Math.round((alto1 - 2.5) / 4.2)), cada = N === 4 ? 4 : r > 2 ? 4 : 3, tipoFila = f => f === filas - 1 || ventanas === 'Saeteras' ? ventanas : 'Saeteras';
  if (hueca && det && ventanas !== 'Sin ventanas') for (let f = 0; f < plan.nf; f++) for (const i of seq(4)) if (f || i) { const a = -90 + i * 90 + (N <= 8 ? 0 : f % 2 * 45), z = f * plan.H + Math.min(plan.H - 1.35, 2.1), s = tipoVano(abre, kv); vanos.push([a, z]); o.autos.push({ a, u: 0, z: z - s.h / 2, ...s, tipo: abre }); }
  if (remate === 'Ruina') {
    const n = Math.max(N, 12), T = seq(n).map(i => { const a = i / n * 2 * Math.PI; return h * (.66 + .2 * Math.sin(a + 1.2) + .14 * azar(i + Math.round(r * 10))); }), e = Math.min(.8, r * .28), P = (q, z) => seq(n).map(i => { const a = i / n * 2 * Math.PI; return [Math.cos(a) * q, Math.sin(a) * q, typeof z === 'number' ? z : z[i]]; });
    o.add('muro', { ...skin([...pie.map(([q, z]) => P(q, z)), P(r, T), P(r - e, T), P(r - e, h * .3)]), cil: { L: Math.max(1, Math.round(2 * Math.PI * r / 4.8)) * 4.8, z: true } });
    for (const i of seq(7)) { const a = azar(i) * 6.28, q = r * (1.25 + azar(i + 9) * .5), s = .3 + azar(i + 20) * .5; o.fino('muro', { ...B(s * 1.4, s, s * .8, Math.cos(a) * q, Math.sin(a) * q, 0, 0, [0, 0, azar(i + 5) * 180]) }); }
  } else {
    if (hueca) torreHueca(o, { N, r, pie, z1, tipo: abre, vanos, k: kv, azotea, plan, corte, p, propios: p?.huecos }); else o.add('muro', cuerpo(N, [...pie, [r, z1 + (punta ? 0 : .02)]])); if (hueca && corte !== null) return o; if (h > 7) { const z = z1 * .62; o.fino('sillar', cuerpo(N, [[r * .99, z], [r + .1, z + .05], [r + .1, z + .22], [r * .99, z + .27]])); }
    if (gal) { const e = r * 1.26; o.add('muro', cuerpo(N, [[r, z1 - .1], [r * .96, z1 + G]])); o.add('madera', cuerpo(N, [[r * .99, z1 - .75], [e, z1], [e, z1 + G * .5], [e - .16, z1 + G * .5], [e - .16, z1 + .14], [r * .9, z1 + .14]])); borde(N, e - .1, 1.3, (x, y, g) => o.add('madera', placed([B(.16, .16, G * .55, 0, 0, z1 + G * .48)], g, x, y))); cono(o, N, e * .97, z1 + G, h - z1 - G, false); }
    else if (punta) cono(o, N, r, z1, h - z1, det); else { const top = almenas(o, N, r, z1, remate !== 'Almenas', kc, azotea); if (mixto) { o.add('muro', cuerpo(N, [[r * .72, z1], [r * .72, z1 + 1.5 * kc]])); cono(o, N, r * .74, z1 + 1.5 * kc, h - z1 - 1.5 * kc, false); } else if (b) bandera(o, azotea ? -r * .1 : 0, 0, z1, 4.4 * kc, kc); }
    if (remate === 'Aguja') for (const i of seq(4)) { const a = (45 + i * 90) * RAD; o.add('sillar', { ...cuerpo(4, [[r * .1, z1 - .4], [r * .1, z1 + r * .7], [.012, z1 + r * 1.7]]), at: [Math.cos(a) * r * (N === 4 ? 1.3 : 1), Math.sin(a) * r * (N === 4 ? 1.3 : 1), 0] }); }
  }
  if (ventanas !== 'Sin ventanas' && !(hueca && det)) { for (const f of seq(filas)) for (const i of seq(cada)) { const a = -90 + giro + i * 360 / cada + (N === 8 || N === 4 ? 0 : (f % 2) * 180 / cada), z = lerp(Math.min(3.6, alto1 * .5), alto1 - 1.6, filas > 1 ? f / (filas - 1) : .8); if (puerta && !f && a === -90) continue; { const s = tipoVano(tipoFila(f), Math.min(1, r / 1.7)), v = { a: ((a + 180) % 360 + 360) % 360 - 180, u: 0, z: z - s.h / 2, ...s }; if (p?.huecos?.some(q => seTocan('ctorre', p, q, v))) continue; o.autos.push({ ...v, tipo: tipoFila(f) }); } o.pon(hueco(tipoFila(f), det, Math.min(1, r / 1.7)), a + 90, Math.cos(a * RAD) * r, Math.sin(a * RAD) * r, z); } }
  if (p?.huecos && !hueca) pintarVanos(o, 'ctorre', p);
  if (puerta && !hueca) { const w = Math.min(1.5, r * .8), H = w * 1.75, y = -r * (base === 'Recta' ? 1 : 1.17) - .06; o.add('madera', poly(arco(w, H), r * .3, y)); o.add('sillar', marco(w, H, 0, .24, r * .3 + .1, y - .12)); o.fino('hierro', ...[.25, .6].map(t => B(w * .9, .03, .07, 0, y - .012, H * t))); }
  return o;
}

// ------------------------------------------------------------ muros
/** Tramo que sigue una curva: at(s) da el punto, y el lado de fuera mira a -Y. */
export function linea(w, grados) { const R = grados ? w / (grados * RAD) : 0; return { R, S: grados ? seq(Math.ceil(grados / 9) + 1).map(i => -w / 2 + w * i / Math.ceil(grados / 9)) : [-w / 2, w / 2], at: s => { const a = R ? s / R : 0; return R ? [R * Math.sin(a), R - R * Math.cos(a), a / RAD] : [s, 0, 0]; } }; }
/** Banda de muro entre dos distancias hacia fuera (e0 < e1) y dos alturas. */
const banda = (L, e0, e1, z0, z1, S = L.S) => ({ ...skin(S.map(s => { const [x, y, g] = L.at(s), c = Math.cos(g * RAD), n = Math.sin(g * RAD), q = (e, z) => [x + n * e, y - c * e, z]; return [q(e1, z0), q(e0, z0), q(e0, z1), q(e1, z1)]; })), ...(L.R ? { s: S } : {}) });
const aqui = (L, s, solids, fuera = 0) => { const [x, y, g] = L.at(s), n = g * RAD; return placed(solids, g, x + Math.sin(n) * fuera, y - Math.cos(n) * fuera); };
/** Puntos de la línea entre dos distancias, con los suyos propios. */
const tramo = (L, a, b) => [a, ...L.S.filter(s => s > a + .02 && s < b - .02), b];
/** Puertas que atraviesan una muralla, con su distancia por el lado de fuera. */
const pasos = p => p.remate === 'Ruina' ? [] : (p.huecos || []).filter(esPuerta).map(v => ({ ...v, s: v.a < 0 ? v.u : -v.u }));
function muralla(p) {
  const o = new Obra(p.det !== 'Ligero'), { w, h, d } = p, L = linea(w, p.curva), f = d / 2;
  if (p.remate === 'Ruina') {
    const n = Math.max(4, Math.round(w / 1.1)), Z = seq(n + 1).map(i => h * (.45 + .4 * Math.abs(Math.sin(i * .55 + w)) + .15 * azar(i + Math.round(w)))); for (const i of seq(n)) { const a = -w / 2 + w * i / n, b = a + w / n + (i < n - 1 ? .01 : 0); o.add('muro', { ...banda(L, -f, f, 0, Math.min(h, Z[i]), [a, b]), ...(L.R ? {} : { s: undefined }) }); }
    for (const i of seq(Math.round(w / 2.5))) { const s = .3 + azar(i + 3) * .5; o.fino('muro', aqui(L, (azar(i + 7) - .5) * w * .9, [B(s * 1.5, s, s * .8, 0, 0, 0, 0, [0, 0, azar(i) * 90])], f + .5 + azar(i + 1) * .9)); }
  } else {
    const almenado = p.remate.startsWith('Almenas'), vol = p.remate === 'Almenas voladas' && h >= 3.2, e = vol ? .4 : 0, z = altoMuro('cmuralla', p), P = pasos(p), tiras = (e0, e1, z1, m = 0) => region([[-w / 2, 0, w / 2, z1]], P.map(v => [v.s - v.w / 2 - m, v.z - 1, v.s + v.w / 2 + m, v.z + v.h + m])).strips().map(([a, b, c, d]) => banda(L, e0, e1, b, d, tramo(L, a, c))); o.add('muro', tiras(-f, f, z));
    o.add('muro', tiras(f - .02, f + .22, Math.min(1.1, h * .2), .3));
    for (const v of P) { const q = o.nueva(); q.add('muro', esquinas(VANOS[v.tipo][2], v.w, v.h).map(K => poly(K, d - .02, .01))); dibujaVano(q, v, { t: d }); const s = o.nueva(); dibujaVano(s, v, { t: d, revés: true }); q.pon(s, 180, 0, d); q.add('suelo', B(v.w - .02, d + .3, .06, 0, d / 2, 0)); const { x, y, a } = lugar('cmuralla', p, v); o.pon(q, a + 90, x, y, v.z); } if (h > 4) o.fino('sillar', banda(L, f - .02, f + .09, z * .6, z * .6 + .2));
    if (almenado) {
      o.add('muro', banda(L, f + e - .42, f + e, z - (vol ? .5 : .02), z + .62)); const n = Math.max(1, Math.round(w / 1.6)); for (const i of seq(n)) o.add('muro', aqui(L, -w / 2 + w * (i + .5) / n, [B(w / n * .56, .42, .85, 0, 0, z + .6)], f + e - .21));
      if (vol) for (const i of seq(Math.round(w / 1.05))) o.fino('sillar', aqui(L, -w / 2 + w * (i + .5) / Math.round(w / 1.05), [{ ...tronco(.3, .08, 0, .34, .8, .55), at: [0, 0, z - 1.03] }], f));
    }
    if (p.remate === 'Tejadillo') o.add('tejado', { ...skin(L.S.map(s => { const [x, y, g] = L.at(s), c = Math.cos(g * RAD), n = Math.sin(g * RAD), q = (e, z) => [x + n * e, y - c * e, z]; return [q(f + .35, z - .1), q(-f - .35, z - .1), q(-f - .35, z), q(0, h), q(f + .35, z)]; })) });
    if (p.ventanas !== 'Sin ventanas') { const n = Math.max(1, Math.round(w / (p.ventanas === 'Saeteras' ? 3 : 4))); for (const i of seq(n)) { const k = Math.min(1, h / 5, z * .6), t = tipoVano(p.ventanas, k), v = { a: -90, u: -w / 2 + w * (i + .5) / n, z: z * .48 - t.h / 2, ...t }; if (p.huecos?.some(q => seTocan('cmuralla', p, q, v))) continue; o.autos.push({ ...v, tipo: p.ventanas }); const u = hueco(p.ventanas, o.det, k); for (const k in u.g) o.add(k, aqui(L, -w / 2 + w * (i + .5) / n, u.g[k].map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + z * .48] })), f)); } }
    if (p.huecos) pintarVanos(o, 'cmuralla', { ...p, huecos: p.huecos.filter(v => !esPuerta(v)) });
    if (p.contrafuertes) { const n = Math.max(2, Math.round(w / 5) + 1); for (const i of seq(n)) if (!P.some(v => Math.abs(v.s - (-.5 + i / (n - 1)) * (w - .9)) < v.w / 2 + .9)) o.add('muro', aqui(L, (-.5 + i / (n - 1)) * (w - .9), [{ ...tronco(.9, 1.7, 0, .9, .5, z * .78), at: [0, 0, 0] }], f)); }
  }
  return o;
}
/** Ancho del pasaje de una puerta fortificada. */
export const pasaje = ({ w, h, torres }) => { const con = torres !== 'Sin torres', W = w - 2 * (con ? Math.min(w * .19, 2.6) : 0), z = h - (con ? Math.min(2.6, h * .3) : 1.45); return Math.min(3.4, W * .52, (z - .7) * .95); };
function puerta(p) {
  const { w, h, d } = p, o = new Obra(p.det !== 'Ligero'), con = p.torres !== 'Sin torres', r = con ? Math.min(w * .19, 2.6) : 0, W = w - 2 * r, z = h - (con ? Math.min(2.6, h * .3) : 1.45), a = pasaje(p), H = Math.min(z - .6, Math.max(a * .95, Math.min(h * .52, a * 1.45))), y = -d / 2, A = arco(a, H);
  o.add('muro', poly([[-W / 2, 0], ...A, [W / 2, 0], [W / 2, z], [-W / 2, z]], d, y)); o.add('sillar', marco(a - .03, H - .015, 0, .38, .3, y - .16)); o.add('suelo', B(a + .02, d + .3, .06, 0, 0, 0));
  const vol = p.remate !== 'Almenas', e = vol ? .4 : 0, n = Math.max(2, Math.round(W / 1.5)); for (const s of [-1, 1]) { o.add('muro', B(W, .42, .64, 0, s * (d / 2 + e - .21), z - .02), ...seq(n).map(i => B(W / n * .56, .42, .85, -W / 2 + W * (i + .5) / n, s * (d / 2 + e - .21), z + .6))); if (vol) { o.add('muro', B(W - .02, e + .3, .3, 0, s * (d / 2 + e / 2 - .15), z - .31)); o.fino('sillar', seq(Math.round(W / .8)).map(i => B(.3, e + .1, .4, -W / 2 + W * (i + .5) / Math.round(W / .8), s * (d / 2 + e / 2 - .1), z - .7))); } }
  if (p.hoja === 'Madera abierta') for (const s of [-1, 1]) o.add('madera', gira([B(.14, Math.min(a / 2, d * .6), H * .62, s * (a / 2 - .08), y + d * .3 + Math.min(a / 2, d * .6) / 2, .07)], s * (a / 2 - .02), y + d * .3, .07, s * 90, { paso: true, ab: true, c: [0, y + d * .3, 1.2] }));
  if (p.hoja === 'Madera') for (const s of [-1, 1]) { // dos hojas hacia dentro
    const yh = y + d * .3, G = L => gira(L, s * a / 2, yh + .2, .02, -s * 92, { paso: true, c: [0, yh, 1.2] }), A = arco(a + .04, H + .02), i = A.length >> 1, P = s < 0 ? [...A.slice(0, i + 1), [0, 0]] : [...A.slice(i), [0, 0]]; o.add('madera', G([poly(P, .22, yh)]));
    o.fino('hierro', G([.2, .5, .78].map(t => B(a * .47 - .03, .05, .1, s * (a * .235 + .015), yh - .02, H * t * .9)))); if (s < 0) o.fino('hierro', G([B(.05, .06, H * .9, -.028, yh - .01, .02)])); }
  if (p.hoja === 'Rastrillo subido') { // la reja entera, escondida en el muro de encima: baja hasta el suelo
    const m = Math.round(a / .42), s = H - a * .866, l = Math.max(.3, Math.min(H * .92, z + .5 - s)); o.add('hierro', corre([...seq(m - 1).map(i => B(.09, .09, l, -a / 2 + a * (i + 1) / m, y + d * .22, s)), ...seq(Math.max(1, Math.floor((l - .3) / .45) + 1)).map(i => B(a + .02, .06, .08, 0, y + d * .22, s + .12 + i * .45))], [0, y + d * .22, 0], [0, 0, .12 - s], { paso: true, ab: true, c: [0, y + d * .22, 1.2] })); }
  if (p.hoja === 'Rastrillo') { const sube = L => corre(L, [0, y + d * .22, 0], [0, 0, Math.min(H * .9, z + 1.2 - H)], { paso: true, c: [0, y + d * .22, 1.2] }), m = Math.round(a / .42), top = x => { const q = a / 2 - Math.abs(x), s = H - a * .866; return s + Math.sqrt(Math.max(0, a * a - (a - q) ** 2)); }; o.add('hierro', sube([...seq(m - 1).map(i => { const x = -a / 2 + a * (i + 1) / m; return B(.09, .09, top(x) - .15, x, y + d * .22, .2); }), ...seq(Math.floor((H - a * .8) / .45) + 1).map(i => B(a + .02, .06, .08, 0, y + d * .22, .55 + i * .45))])); }
  if (z - H > 3.4) o.pon(hueco(p.ventanas === 'Saeteras' || p.ventanas === 'Sin ventanas' ? 'Saeteras' : p.ventanas, o.det, .95), 0, 0, y, H + (z - H) * .56); 
  if (p.huecos) pintarVanos(o, 'cpuerta', p);
  if (con) for (const s of [-1, 1]) o.pon(torre({ N: p.torres === 'Redondas' ? 20 : p.torres === 'Octogonales' ? 8 : 4, r: r * .86, h, base: 'Talud', remate: p.remate, ventanas: p.ventanas, det: o.det }), 0, s * (w / 2 - r), y + r * .35);
  return o;
}

// ------------------------------------------------------------ edificios
/** Filas de ventanas en las cuatro caras de un bloque. */
function filas(o, w, d, z0, z1, tipo, det, k = 1, paso = 3.2, propios = [], caras = [0, 1, 2, 3]) {
  if (tipo === 'Sin ventanas') return; const F = Math.max(1, Math.round((z1 - z0) / 4)); for (const f of seq(F)) for (const c of caras) { const L = c % 2 ? d : w, n = Math.max(1, Math.round((L - 1.4) / paso)), D = c % 2 ? w : d, a = -90 + c * 90; for (const i of seq(n)) { const u = (i + .5 - n / 2) * (L - 1) / n, t = tipoVano(tipo, k), v = { a: a === 180 ? 180 : a, u, z: z0 + (z1 - z0) * (f + .5) / F - t.h / 2, ...t }; if (propios.some(q => seTocan('cpalacio', null, q, v))) continue; o.autos.push({ ...v, tipo }); o.pon(hueco(tipo, det, k), a + 90, Math.cos(a * RAD) * D / 2 - Math.sin(a * RAD) * u, Math.sin(a * RAD) * D / 2 + Math.cos(a * RAD) * u, z0 + (z1 - z0) * (f + .5) / F); } }
}
/** Coronación almenada de un bloque rectangular. */
function corona(o, w, d, z, vol, terraza = false) {
  const e = vol ? .42 : 0, W = w + 2 * e, D = d + 2 * e, t = .42, z0 = vol ? z - .5 : z - .02; if (vol && !terraza) o.add('muro', B(W, D, .48, 0, 0, z0)); else if (vol) for (const s of [-1, 1]) o.add('muro', B(W - .02, .7, .55, 0, s * (D / 2 - .36), z0), B(.7, D - 1.4, .55, s * (W / 2 - .36), 0, z0));
  for (const s of [-1, 1]) { o.add('muro', B(W, t, .64, 0, s * (D - t) / 2, z - .02), B(t, D - 2 * t, .64, s * (W - t) / 2, 0, z - .02)); const n = Math.max(2, Math.round(W / 1.6)), m = Math.max(1, Math.round((D - 1.6) / 1.6)); o.add('muro', seq(n).map(i => B(W / n * .56, t, .85, (i + .5 - n / 2) * (W - .35) / n, s * (D - t) / 2, z + .6)), seq(m).map(i => B(t, (D - 1.6) / m * .56, .85, s * (W - t) / 2, (i + .5 - m / 2) * (D - 1.6) / m, z + .6)));
    if (vol) o.fino('sillar', seq(Math.round(w / 1.05)).map(i => B(.32, e, .5, (i + .5 - Math.round(w / 1.05) / 2) * w / Math.round(w / 1.05), s * (d + e) / 2, z0 - .5)), seq(Math.round(d / 1.05)).map(i => B(e, .32, .5, s * (w + e) / 2, (i + .5 - Math.round(d / 1.05) / 2) * d / Math.round(d / 1.05), z0 - .5))); }
}
function garita(r, h, det, luz, cuelga = true) {
  const o = new Obra(det), c = cuelga ? h * .24 : 0, t = h * .62; o.add('muro', redondo([...(cuelga ? [[r * .12, 0], [r * .45, c * .35], [r * .5, c * .42], [r * .8, c * .75], [r * .84, c * .8]] : [[r, 0]]), [r, c + .02], [r, t]], 14)); cono(o, 14, r, t, h - t, false); for (const i of seq(4)) { const a = -90 + i * 90; o.pon(hueco(luz ? 'Ojivas con luz' : 'Saeteras', false, luz ? .42 : .55), a + 90, Math.cos(a * RAD) * r, Math.sin(a * RAD) * r, lerp(c, t, .55)); } return o;
}
/** Imposta que rodea un edificio por fuera sin cruzar el interior. */
const cinta = (w, d, z) => [-1, 1].flatMap(s => [B(w + .3, .3, .24, 0, s * d / 2, z), B(.3, d - .3, .24, s * w / 2, 0, z)]);
function homenaje(p) {
  const { w, h } = p, o = new Obra(p.det !== 'Ligero'), d = p.d, m = Math.min(w, d), tej = p.tejado !== 'Almenas', z = altoMuro('chomenaje', p), tb = Math.min(2, h * .1);
  const plan = p.interior ? planBloque(w, d, z, Math.max(.65, m * .085)) : null; o.plan = plan; if (plan) { bloque(o, { w, d, z, tipo: p.ventanas, k: Math.min(1.1, w / 6.5), sep: p.ventanas === 'Saeteras' ? 2.6 : 3, azotea: !tej, puerta: true, lado: ACCESOS.indexOf(p.acceso), plan, abiertas: o.det, corte: p.corte, propios: p.huecos }); if (p.corte >= 0) return o; o.fino('sillar', cinta(w, d, z * .7)); } else { o.add('muro', tronco(w * 1.12, d * 1.12, 0, w, d, tb), B(w, d, z - tb + .02, 0, 0, tb - .02)); o.fino('sillar', ...[.36, .7].map(t => B(w + .22, d + .22, .24, 0, 0, z * t))); }
  if (p.contrafuertes) for (const x of [-1, 1]) for (const y of [-1, 1]) o.add('muro', { ...tronco(1.3, 1.3, 0, 1, 1, z * .52), at: [x * w / 2, y * d / 2, 0] });
  if (!plan) filas(o, w, d, Math.max(3.4, tb + 1), z - .8, p.ventanas, o.det, Math.min(1.1, w / 6.5), p.ventanas === 'Saeteras' ? 2.6 : 3, p.huecos); if (!plan) pintarVanos(o, 'chomenaje', p);
  if (p.tejado === 'Almenas') { corona(o, w, d, z, true, !!plan); bandera(o, 0, 0, z, 4.6); } else {
    const W = w + .8, D = d + .8; for (const s of [-1, 1]) o.fino('sillar', seq(Math.round(w / .9)).map(i => B(.3, .4, .4, (i + .5 - Math.round(w / .9) / 2) * .9, s * (d / 2 + .15), z - .4)), seq(Math.round(d / .9)).map(i => B(.4, .3, .4, s * (w / 2 + .15), (i + .5 - Math.round(d / .9) / 2) * .9, z - .4)));
    const q = Math.max(0, w - d) * .55, v = Math.max(0, d - w) * .55; o.add('tejado', p.tejado === 'Aguja' ? skin([[1, 0], [1, .08], [.56, .38], [.5, .42], [.01, 1]].map(([k, t]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * W / 2 * k, y * D / 2 * k, z + (h - z) * t]))) : tronco(W, D, z, q + .04, v + .04, h)); o.add('hierro', leg([0, 0, h + 1.6], [0, 0, h - .2], .015, .06));
    if (p.tejado === 'Aguja') for (const c of [0, 1]) { const a = c * 180 - 90, L = d; o.pon(buhardilla(m * .42, m * .5, m * .5, o.det, p.ventanas), a + 90, 0, Math.sin(a * RAD) * L * .36, z); }
  }
  if (p.garitas) { const r = Math.max(.7, m * .15), gh = Math.min(Math.max(4, m * 1.05), (z - .6) * 2); for (const x of [-1, 1]) for (const y of [-1, 1]) o.pon(garita(r, gh, o.det, p.ventanas === 'Ojivas con luz'), 0, x * w / 2, y * d / 2, z - gh * .5); }
  if (p.puerta && !plan) { const a = Math.min(2.2, w * .3), y = -d / 2 * 1.12; o.add('madera', poly(arco(a, a * 1.7), 1, y - .05)); o.add('sillar', marco(a, a * 1.7, 0, .3, 1.1, y - .2)); }
  return o;
}
/** Ventana de tejado con su frontón, mirando a -Y. */
function buhardilla(w, h, d, det, tipo) { const o = new Obra(det); o.add('muro', poly([[-w / 2, 0], [w / 2, 0], [w / 2, h * .62], [0, h], [-w / 2, h * .62]], d, -d / 2)); const e = .12, t = .12; for (const s of [-1, 1]) o.add('tejado', poly(s > 0 ? [[0, h], [w / 2 + e, h * .62 - e * .7], [w / 2 + e, h * .62 - e * .7 + t], [0, h + t]] : [[0, h], [0, h + t], [-w / 2 - e, h * .62 - e * .7 + t], [-w / 2 - e, h * .62 - e * .7]], d + .3, -d / 2 - .18)); o.pon(hueco(tipo === 'Sin ventanas' ? 'Ojivas' : tipo === 'Saeteras' ? 'Ojivas' : tipo, false, Math.min(.8, h * .24)), 0, 0, -d / 2, h * .42); return o; }
function palacio(p) {
  const { w, d, h } = p, o = new Obra(p.det !== 'Ligero'), alm = p.tejado === 'Almenas', R = h - altoMuro('cpalacio', p), z = h - R, plan = p.interior ? planBloque(w, d, z, .6) : null; o.plan = plan; if (plan) { bloque(o, { w, d, z, tipo: p.ventanas, k: Math.min(1, z / 4.5), sep: 3, azotea: alm, puerta: true, lado: ACCESOS.indexOf(p.acceso), plan, abiertas: o.det, corte: p.corte, propios: p.huecos }); if (p.corte >= 0) return o; if (!alm) o.fino('sillar', cinta(w, d, z - .28)); } else { o.add('muro', B(w, d, z, 0, 0, 0), B(w + .4, d + .4, Math.min(.9, z * .2), 0, 0, 0)); o.fino('sillar', B(w + .2, d + .2, .22, 0, 0, z * .5), ...(alm ? [] : [B(w + .3, d + .3, .28, 0, 0, z - .28)])); }
  if (!plan) filas(o, w, d, Math.min(1.6, z * .2), z - .3, p.ventanas, o.det, Math.min(1, z / 4.5), 3, p.huecos); if (!plan) pintarVanos(o, 'cpalacio', p);
  if (alm) corona(o, w, d, z, true, !!plan);
  if (p.tejado === 'Cuatro aguas') o.add('tejado', tronco(w + .8, d + .8, z, Math.max(.05, w - d * .8), .05, h));
  if (p.tejado === 'Dos aguas') { // hastiales de piedra que asoman por encima del tejado
    const e = .4, k = R / (d / 2 + e); o.add('tejado', skin([-1, 1].map(s => [[s * (w / 2 - .3), -d / 2 - e, z - .05], [s * (w / 2 - .3), d / 2 + e, z - .05], [s * (w / 2 - .3), 0, h - .05]])));
    const pas = p.escalonado ? 5 : 0, G = pas ? (() => { const L = [[-d / 2, 0]]; for (const i of seq(pas)) { const y = -d / 2 + (d / 2) * i / pas, v = R * (i + 1) / pas + .35; L.push([y, v], [y + d / 2 / pas, v]); } return [...L, ...L.slice().reverse().map(([y, v]) => [-y, v])].filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > 1e-6); })() : [[-d / 2, 0], [-d / 2, .25], [0, R + .35], [d / 2, .25], [d / 2, 0]];
    for (const s of [-1, 1]) o.add('muro', placed([{ ...poly(G.slice().reverse(), .5, -.25), at: [0, .25, z - .02] }], s * 90, s * (w / 2 - .25), 0)); if (o.det) for (const s of [-1, 1]) o.pon(hueco(p.ventanas === 'Ojivas con luz' ? p.ventanas : 'Ojivas', true, Math.min(1.1, R * .2)), s * 90, s * w / 2, 0, z + R * .38);
  }
  if (p.buhardillas && !alm) { const n = Math.max(1, Math.round(w / 5)), b = Math.min(1.8, w / n * .5); for (const s of [0, 1]) for (const i of seq(n)) { const a = s * 180, y = (s ? 1 : -1) * d * .3; o.pon(buhardilla(b, b * 1.35, d * .3, o.det, p.ventanas), a, (i + .5 - n / 2) * w * (p.tejado === 'Cuatro aguas' ? .62 : .84) / n, y, z + R * .22); } }
  if (p.chimenea) { const x = w * .24; o.add('muro', B(.9, .8, R * .75 + 1.2, x, d * .16, z + R * .35)); o.add('sillar', B(1.1, 1, .2, x, d * .16, z + R * 1.1 + 1.1)); }
  if (p.puerta && !plan) { const a = Math.min(1.9, w * .25), y = -d / 2 - .2; o.add('madera', poly(arco(a, a * 1.65), .4, y - .05)); o.add('sillar', marco(a, a * 1.65, 0, .28, .5, y - .18)); }
  return o;
}

// ------------------------------------------------------------ alrededores
function puente(p) {
  const { w, d, h } = p, o = new Obra(p.det !== 'Ligero'); if (p.tipo === 'Levadizo') { o.add('madera', ...seq(Math.round(w / .4)).map(i => B(w / Math.round(w / .4) - .03, d, .16, -w / 2 + w * (i + .5) / Math.round(w / .4), 0, h - .16)), ...[-1, 1].map(s => B(w, .24, .22, 0, s * d * .36, h - .36))); o.add('muro', ...[-1, 1].map(s => B(.7, d, h - .37, s * (w / 2 - .35), 0, 0))); o.add('hierro', ...[-1, 1].map(s => leg([w / 2 - .05, s * (d / 2 - .15), h + w * .7], [-w / 2 + .3, s * (d / 2 - .15), h - .02], .04, .04))); return o; }
  const n = p.arcos, L = w / n, a = L * .72, sube = Math.min(a / 2, (h - .3) * .8), pie = Math.max(.04, (h - .5 - sube) * .85), P = [[-w / 2, 0]]; for (const i of seq(n)) { const x = -w / 2 + L * (i + .5); P.push([x - a / 2, 0], ...seq(13).map(j => { const t = j / 12 * Math.PI; return [x - Math.cos(t) * a / 2, pie + Math.sin(t) * sube]; }), [x + a / 2, 0]); } P.push([w / 2, 0], [w / 2, h], [-w / 2, h]);
  o.add('muro', poly(P, d, -d / 2)); o.add('suelo', B(w, d - .7, .06, 0, 0, h)); for (const s of [-1, 1]) { o.add('muro', B(w, .35, .85, 0, s * (d / 2 - .175), h)); o.add('sillar', B(w + .1, .47, .14, 0, s * (d / 2 - .175), h + .85)); for (const i of seq(n + 1)) o.add('muro', { ...tronco(L - a + .1, .9, 0, (L - a) * .8, .3, h * .72), at: [Math.max(-w / 2 + (L - a) / 2 + .05, Math.min(w / 2 - (L - a) / 2 - .05, -w / 2 + L * i)), s * (d / 2 + .1), 0] }); } return o;
}
function escalinata(p) { const { w, d, h } = p, o = new Obra(p.det !== 'Ligero'), n = Math.max(2, Math.round(h / .19)), e = .5; o.add('sillar', poly([...seq(n).flatMap(i => [[-d / 2 + d * i / n, h * i / n], [-d / 2 + d * i / n, h * (i + 1) / n]]), [d / 2, h], [d / 2, 0]].slice().reverse(), w - 2 * e, -w / 2 + e)); o.g.sillar = placed(o.g.sillar, 90, 0, 0); for (const s of [-1, 1]) { o.add('muro', { ...skin([-1, 1].map(k => { const x = s * (w / 2 - e / 2) + k * e / 2; return [[x, -d / 2 - .3, 0], [x, d / 2, 0], [x, d / 2, h + .8], [x, -d / 2 - .3, .8]]; })) }); o.add('sillar', B(e + .25, .7, 1.25, s * (w / 2 - e / 2), -d / 2 - .3, 0)); } return o; }
/** Peñón: w y d son los de la meseta de arriba; la roca se abre hacia abajo. */
function penon(p) {
  const { w, d, h } = p, o = new Obra(), N = 30, K = Math.max(4, Math.round(h / 1.6)), sem = Math.round(p.forma * 13), ring = t => seq(N).map(i => { const a = i / N * 2 * Math.PI, q = 1 + .045 * Math.sin(a * 3 + sem) + .03 * Math.sin(a * 7 + sem * 2), capa = t < 1 ? (azar(Math.round(t * K) * 7 + sem) - .3) * .05 + (azar(i * 3 + Math.round(t * K) * 31 + sem) - .5) * .07 : 0, f = q + (1 - t) ** 1.25 * p.falda + capa; const s = v => Math.sign(v) * Math.abs(v) ** .667; return [s(Math.cos(a)) * w / 2 * f, s(Math.sin(a)) * d / 2 * f, h * t + (t > 0 && t < 1 ? (azar(i + Math.round(t * K) * 13) - .5) * h / K * .45 : 0)]; });
  const T = seq(K + 1).map(i => i / K); o.add('roca', skin(T.map(ring))); const top = ring(1); o.add('hierba', skin([top.map(([x, y]) => [x * .985, y * .985, h - .02]), top.map(([x, y]) => [x * .97, y * .97, h + .07])]));
  for (const i of seq(12)) { const a = azar(i + sem) * 6.283, f = 1.03 + p.falda + azar(i + 40) * .1, s = .5 + azar(i + 60) * Math.min(1.6, h * .15); o.fino('roca', { ...loft([[0, 0, 0, s, s * .8, .8], [0, 0, s * .6, s * .9, s * .7, .8], [0, 0, s, s * .35, s * .3, .8]], 7), at: [Math.cos(a) * w / 2 * f, Math.sin(a) * d / 2 * f, 0], rot: [0, 0, i * 50] }); } return o;
}
function patio(p) { const o = new Obra(); if (p.forma === 'Redondo') { o.add('suelo', { ...lathe([[p.w / 2, 0], [p.w / 2, p.h]], 0, 0, p.d / p.w, 36) }); o.fino('sillar', lathe([[p.w * .13, p.h - .01], [p.w * .13, p.h + .12], [p.w * .1, p.h + .24], [p.w * .02, p.h + .24]], 0, 0, 1, 24)); } else o.add('suelo', B(p.w, p.d, p.h, 0, 0, 0)); return o; }
function foso(p) { const o = new Obra(), r = p.w / 2, a = Math.min(p.ancho, r * .6); for (const s of [0, 1]) { const S = seq(17).map(i => i / 16 * 180 + s * 180), tira = (r0, r1, z0, z1) => skin(S.map(g => { const c = Math.cos(g * RAD), n = Math.sin(g * RAD); return [[r1 * c, r1 * n, z0], [r0 * c, r0 * n, z0], [r0 * c, r0 * n, z1], [r1 * c, r1 * n, z1]]; })); if (p.agua) o.add('agua', tira(r - a, r, 0, .06)); o.add('roca', tira(r - .02, r + .6, 0, .32), tira(r - a - .6, r - a + .02, 0, .32)); } return o; }
function escombros(p) { const o = new Obra(); for (const i of seq(Math.round(10 + p.w * 5))) { const a = azar(i) * 6.283, q = Math.sqrt(azar(i + 50)), s = (.18 + azar(i + 90) * .4) * Math.min(1.4, .5 + p.h * .5), x = Math.cos(a) * q * (p.w / 2 - s), y = Math.sin(a) * q * (p.d / 2 - s); o.add('muro', B(s * 1.5, s, s * .8, x, y, Math.max(0, (1 - q) * p.h - s * .8), 0, [0, 0, azar(i + 20) * 180])); } return o; }

// ------------------------------------------------------------ definiciones
export const ACCESOS = ['Delante', 'Derecha', 'Izquierda'];
const REMATES = ['Almenas', 'Almenas voladas', 'Cono', 'Cono sobre almenas', 'Aguja', 'Ruina', 'Galería de madera'], con = (q, def) => ({ ...q, def }), m = (k, l, v, a, b, s = .1) => num(k, l, v, a, b, s), DET = sel('det', 'Detalle', 'Completo', 'Ligero');
export const PIEZAS = [];
const C = (id, name, params, partes, obra, extra = {}) => PIEZAS.push({ id, name, cat: 'Castillo', mount: 'suelo', castillo: true, params, slots: partes.split(' ').map(k => ({ k, label: PARTES[k][0], def: PARTES[k][1], color: PARTES[k][2], fixed: !PARTES[k][0] })), build: p => obra(p).g, obra, size: p => medida(id, p), ...extra });
const memo = new Map();
/** Lo que ocupa de verdad una pieza, con sus vuelos. */
function medida(id, p) {
  const key = id + JSON.stringify(p); if (memo.has(key)) return memo.get(key); let x = 0, y = 0, z = 0; const g = PIEZAS.find(d => d.id === id).build(p), pt = (s, a, b, c) => { const r = s.rot || [0, 0, 0]; let q = [a, b, c]; for (const [k, i, j] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) if (r[k]) { const n = Math.cos(r[k] * RAD), t = Math.sin(r[k] * RAD), u = q[i], v = q[j]; q[i] = u * n - v * t; q[j] = u * t + v * n; } x = Math.max(x, Math.abs(q[0] + s.at[0])); y = Math.max(y, Math.abs(q[1] + s.at[1])); z = Math.max(z, q[2] + s.at[2]); };
  for (const L of Object.values(g)) for (const s of L) { if (s.skin) for (const r of s.skin) for (const q of r) pt(s, ...q); else if (s.t === 'box') for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) pt(s, i * s.s[0] / 2, j * s.s[1] / 2, k * s.s[2] / 2); else if (s.t === 'poly') for (const [a, b] of s.pts) { pt(s, a, b, 0); pt(s, a, b, s.depth); } else for (const [a, b, c, u, v] of s.rings) for (const i of seq(8)) pt(s, a + u * Math.cos(i * Math.PI / 4), b + v * Math.sin(i * Math.PI / 4), c); }
  if (memo.size > 400) memo.clear(); const out = [2 * x, 2 * y, z]; memo.set(key, out); return out;
}
const choques = (id, p) => { if (!p.interior) return null; const c = PIEZAS.find(d => d.id === id).obra(p).choque; return c.length ? c : null; };
/** Salas de una pieza hueca, en sus coordenadas; [] si es maciza. */
export function salas(it) {
  if (!it.p?.interior) return []; const key = it.type + JSON.stringify(it.p); if (!sabidas.has(key)) { if (sabidas.size > 400) sabidas.clear(); sabidas.set(key, calcular(it)); } return sabidas.get(key);
}
const sabidas = new Map();
function calcular(it) {
  const p = it.p; if (it.type === 'ctorre') { if (p.remate === 'Ruina') return []; const z = altoTorre(p), q = planTorre(p.w / 2, z); return q ? salasDe(q, true, p.remate.startsWith('Almenas')) : []; }
  const o = PIEZAS.find(d => d.id === it.type).obra(p); return o.plan ? salasDe(o.plan, false, p.tejado === 'Almenas') : [];
}
/** Altura a la que terminan los muros de una torre y empieza su remate. */
export function altoMuro(type, p) {
  const { w, d, h } = p, m = Math.min(w, d); if (type === 'ctorre') return p.remate === 'Ruina' ? h * .5 : altoTorre(p); if (type === 'cmuralla') return p.remate.startsWith('Almenas') ? h - 1.45 : p.remate === 'Tejadillo' ? h - d * .65 - .1 : p.remate === 'Ruina' ? h * .45 : h;
  if (type === 'chomenaje') return Math.max(h * .5, h - (p.tejado === 'Almenas' ? 1.45 : p.tejado === 'Aguja' ? m * 1.5 : m * .85)); if (type === 'cpalacio') return h - (p.tejado === 'Almenas' ? 1.45 : Math.min(h * .55, d * p.pend)); return h - (p.torres !== 'Sin torres' ? Math.min(2.6, h * .3) : 1.45);
}
/** Ancho y alto del pasaje de una puerta fortificada. */
altoMuro.paso = p => { const a = pasaje(p), z = altoMuro('cpuerta', p); return [a, Math.min(z - .6, Math.max(a * .95, Math.min(p.h * .52, a * 1.45)))]; };
/** Ventanas y puerta que la pieza reparte sola, como huecos que se pueden mover uno a uno. */
export function sueltas(type, p) {
  const o = PIEZAS.find(d => d.id === type).obra(p), T = { Saeteras: 'Saetera', Ojivas: 'Ojiva', 'Ojivas con luz': 'Ojiva con luz' }, L = o.autos.map(v => ({ ...v, tipo: T[v.tipo] }));
  if (p.puerta || o.plan || type === 'ctorre' && p.interior) { const lado = { Derecha: 0, Izquierda: 180 }[p.acceso] ?? -90; if (!(p.huecos || []).some(v => esPuerta(v) && !v.z)) L.push({ a: p.interior ? lado : -90, u: 0, z: 0, tipo: 'Puerta de madera', ...(type === 'ctorre' ? { w: Math.min(1.4, p.w * .3), h: Math.min(2.4, p.w * .5) } : {}) }); }
  return L.map(v => encajar(type, p, v)).filter(Boolean);
}
function altoTorre({ w, h, remate }) { const r = w / 2, kc = Math.min(1, Math.max(.55, r / 2.4)), m = h * .4; return remate === 'Cono' || remate === 'Aguja' ? Math.max(m, h - (remate === 'Aguja' ? r * 4.2 : r * 3.4)) : remate === 'Galería de madera' ? Math.max(m, h - r * 2 - Math.min(2.6, r * .8)) : remate === 'Cono sobre almenas' ? Math.max(m, h - r * 3.4 * .7 - 1.4 * kc) : h - 1.47 * kc; }
const LADOS = { Redonda: 24, Octogonal: 8, Cuadrada: 4 }, solido = (w, d, h, x = 0, y = 0, z = 0) => B(w, d, h, x, y, z);
C('ctorre', 'Torre de castillo', [m('w', 'Diámetro', 5, 1.6, 14), m('h', 'Alto', 12, 4, 45), sel('forma', 'Forma', ...Object.keys(LADOS)), con(sel('remate', 'Remate', ...REMATES), 'Almenas voladas'), sel('base', 'Pie', 'Talud', 'Recta', 'Escalonada'), sel('ventanas', 'Ventanas', ...VENTANAS), bool('interior', 'Hueca por dentro', false), bool('puerta', 'Puerta', false), bool('bandera', 'Bandera', false), DET], 'muro sillar tejado madera suelo tela hierro vano luz',
  p => torre({ N: LADOS[p.forma], r: p.w / 2, h: p.h, base: p.base, remate: p.remate, ventanas: p.ventanas, puerta: p.puerta, bandera: p.bandera, det: p.det !== 'Ligero', interior: p.interior, corte: p.corte ?? null, p }), { vanos: true, colliders: p => choques('ctorre', p) || [p.forma === 'Cuadrada' ? solido(p.w, p.w, p.h) : loft([[0, 0, 0, p.w / 2, p.w / 2, 1], [0, 0, p.h, p.w / 2, p.w / 2, 1]], 10)] });
C('cmuralla', 'Muralla de castillo', [m('w', 'Largo', 12, 2, 50), m('h', 'Alto', 6, 2, 20), m('d', 'Grueso', 1.6, .6, 5), num('curva', 'Curva', 0, 0, 180, 5, '°'), sel('remate', 'Remate', 'Almenas', 'Almenas voladas', 'Tejadillo', 'Liso', 'Ruina'), sel('ventanas', 'Ventanas', ...VENTANAS), bool('contrafuertes', 'Contrafuertes', false), DET], 'muro sillar tejado madera suelo hierro vano luz', muralla,
  { vanos: true, colliders: p => { const L = linea(p.w, p.curva), P = pasos(p); if (P.length) return region([[-p.w / 2, 0, p.w / 2, p.h]], P.map(v => [v.s - v.w / 2, -1, v.s + v.w / 2, v.h])).strips().flatMap(([a, b, c, d]) => { const S = tramo(L, a, c); return S.slice(1).map((s, i) => { const [x, y, g] = L.at((s + S[i]) / 2); return B(s - S[i], p.d, d - b, x, y, b, 0, [0, 0, g]); }); }); return L.S.slice(1).map((s, i) => { const [x, y, g] = L.at((s + L.S[i]) / 2); return B(s - L.S[i] + .05, p.d, p.h, x, y, 0, 0, [0, 0, g]); }); } });
C('cpuerta', 'Puerta fortificada', [m('w', 'Ancho', 11, 5, 24), m('h', 'Alto', 10, 5, 26), m('d', 'Fondo', 4.5, 1.5, 12), sel('torres', 'Torres', 'Redondas', 'Octogonales', 'Cuadradas', 'Sin torres'), con(sel('remate', 'Remate', ...REMATES.slice(0, 4)), 'Almenas voladas'), sel('hoja', 'Cierre', 'Madera', 'Rastrillo', 'Abierta', 'Madera abierta', 'Rastrillo subido'), sel('ventanas', 'Ventanas', ...VENTANAS), DET], 'muro sillar tejado madera suelo hierro vano luz', puerta,
  { vanos: true, colliders: p => { const r = p.torres === 'Sin torres' ? 0 : Math.min(p.w * .19, 2.6), W = p.w - 2 * r, a = Math.min(3.4, W * .52, p.h * .55), H = Math.min(p.h * .52, a * 1.45), s = (p.w - a) / 2; return [solido(s, p.d, p.h, -(a + s) / 2), solido(s, p.d, p.h, (a + s) / 2), solido(a, p.d, p.h - H, 0, 0, H), ...(!['Madera', 'Rastrillo'].includes(p.hoja) ? [] : [{ ...solido(a, .3, H, 0, -p.d * .2), cierre: true }])]; } });
C('chomenaje', 'Torre del homenaje', [m('w', 'Ancho', 9, 4, 24), m('d', 'Fondo', 9, 4, 24), m('h', 'Alto', 24, 8, 55), sel('tejado', 'Remate', 'Pirámide', 'Aguja', 'Almenas'), con(sel('ventanas', 'Ventanas', ...VENTANAS), 'Ojivas'), bool('garitas', 'Torrecillas en las esquinas', true), bool('contrafuertes', 'Contrafuertes', false), bool('interior', 'Hueca por dentro', false), sel('acceso', 'Entrada', ...ACCESOS), bool('puerta', 'Puerta', false), DET], 'muro sillar tejado madera suelo tela hierro vano luz', homenaje, { vanos: true, colliders: p => choques('chomenaje', p) || [solido(p.w, p.d, p.h * .8)] });
C('cpalacio', 'Palacio', [m('w', 'Ancho', 14, 4, 40), m('d', 'Fondo', 9, 4, 24), m('h', 'Alto', 13, 5, 34), con(sel('tejado', 'Tejado', 'Cuatro aguas', 'Dos aguas', 'Almenas'), 'Cuatro aguas'), num('pend', 'Caída del tejado', .6, .3, 1.1, .05, ''), con(sel('ventanas', 'Ventanas', ...VENTANAS), 'Ojivas'), bool('buhardillas', 'Buhardillas', false), bool('escalonado', 'Hastial escalonado', false), bool('chimenea', 'Chimenea', true), bool('interior', 'Hueco por dentro', false), sel('acceso', 'Entrada', ...ACCESOS), bool('puerta', 'Puerta', false), DET], 'muro sillar tejado madera suelo hierro vano luz', palacio, { vanos: true, colliders: p => choques('cpalacio', p) || [solido(p.w, p.d, p.h * .8)] });
C('cgarita', 'Torrecilla colgada', [m('w', 'Diámetro', 1.8, .8, 4), m('h', 'Alto', 6, 2.5, 14), bool('luz', 'Con luz', false), bool('cuelga', 'Sale de la pared', true)], 'muro sillar tejado hierro vano luz', p => garita(p.w / 2, p.h, true, p.luz, p.cuelga));
C('cpuente', 'Puente de castillo', [m('w', 'Largo', 14, 3, 40), m('d', 'Ancho', 4, 2, 9), m('h', 'Alto', 3.2, .6, 16), int('arcos', 'Arcos', 3, 1, 8), sel('tipo', 'Tipo', 'Piedra', 'Levadizo')], 'muro sillar suelo madera hierro', puente, { colliders: p => [solido(p.w, p.d, .3, 0, 0, p.h - .3), ...(p.tipo === 'Piedra' ? [-1, 1].map(s => solido(p.w, .35, 1, 0, s * (p.d / 2 - .175), p.h)) : [])] });
C('cescalinata', 'Escalinata', [m('w', 'Ancho', 4, 1.6, 14), m('d', 'Fondo', 5, 1, 20), m('h', 'Alto', 2.4, .4, 12)], 'muro sillar', escalinata, { colliders: p => [skin([-1, 1].map(s => [[s * p.w / 2, -p.d / 2, 0], [s * p.w / 2, p.d / 2, 0], [s * p.w / 2, p.d / 2, p.h], [s * p.w / 2, -p.d / 2, .05]]))] });
C('cpenon', 'Peñón', [m('w', 'Ancho de arriba', 30, 6, 90, .5), m('d', 'Fondo de arriba', 22, 6, 90, .5), m('h', 'Alto', 9, 1, 35), num('falda', 'Falda', .3, .05, .9, .05, ''), int('forma', 'Variante', 1, 1, 12)], 'roca hierba', penon, { colliders: p => [loft([[0, 0, 0, p.w / 2 * (1 + p.falda), p.d / 2 * (1 + p.falda), 1], [0, 0, p.h, p.w / 2, p.d / 2, 1]], 16)] });
C('cpatio', 'Patio de armas', [m('w', 'Ancho', 14, 3, 60), m('d', 'Fondo', 14, 3, 60), num('h', 'Alto', .15, .05, 1.5, .05), sel('forma', 'Forma', 'Redondo', 'Rectangular')], 'suelo sillar', patio);
C('cfoso', 'Foso', [m('w', 'Diámetro', 40, 8, 120, .5), m('ancho', 'Ancho del foso', 4, 1, 12), bool('agua', 'Con agua', true)], 'agua roca', foso, { colliders: () => [] });
C('cbandera', 'Estandarte', [m('h', 'Alto', 5, 2, 14)], 'tela hierro', p => { const o = new Obra(); bandera(o, 0, 0, 0, p.h, Math.min(1.6, p.h / 4)); return o; }, { colliders: () => [] });
C('cescombros', 'Escombros', [m('w', 'Ancho', 4, 1, 12), m('d', 'Fondo', 3, 1, 12), m('h', 'Alto', .8, .2, 2.5)], 'muro', escombros);
