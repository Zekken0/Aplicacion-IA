// Puertas y ventanas puestas a mano en las piezas de castillo. Cada una es { a, u, z, w, h, tipo }:
//   a: hacia dónde mira la cara, en grados · u: distancia al centro de la cara · z: altura del pie, desde la base de la pieza
import { box as B, poly, placed, gira } from './solids.js';
import { mitad, contorno, aro, ancho } from './formas.js';
import { altoMuro, linea } from './castillo.js';
import { planTorre, planBloque, PISO } from './dentro.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(a, v)), seq = n => Array.from({ length: Math.max(0, n) }, (_, i) => i), r4 = v => Math.round(v * 1e4) / 1e4;
/** [ancho, alto, contorno, clase, estética] */
export const VANOS = {
  Saetera: [.2, 1.4, 'recta', 'ventana', 'Medieval'], 'Saetera en cruz': [.2, 1.5, 'recta', 'ventana', 'Medieval'], 'Con reja': [.9, 1.3, 'recta', 'ventana', 'Medieval'], 'Medio punto': [.9, 1.8, 'arco', 'ventana', 'Medieval'], Óculo: [.8, .8, 'redonda', 'ventana', 'Medieval'],
  Ojiva: [.85, 2.1, 'punta', 'ventana', 'Gótica'], 'Ojiva con luz': [.85, 2.1, 'punta', 'ventana', 'Gótica'], 'Ojiva doble': [1.5, 2.5, 'punta', 'ventana', 'Gótica'], Vidriera: [1.2, 3, 'punta', 'ventana', 'Gótica'], Rosetón: [2, 2, 'redonda', 'ventana', 'Gótica'],
  'Puerta de madera': [1.4, 2.4, 'punta', 'puerta', 'Medieval'], 'Puerta en arco': [1.4, 2.3, 'arco', 'puerta', 'Medieval'], 'Puerta con rejilla': [1.1, 2.1, 'recta', 'puerta', 'Medieval'], 'Puerta doble': [2.2, 3.2, 'punta', 'puerta', 'Gótica'], Rastrillo: [2, 2.9, 'arco', 'puerta', 'Medieval'], 'Paso abierto': [1.4, 2.4, 'punta', 'puerta', 'Medieval'], Balcón: [1.1, 2.2, 'arco', 'puerta', 'Gótica'],
};
export const MAX_VANOS = 60;
export const esPuerta = v => VANOS[v.tipo]?.[3] === 'puerta';
/** Modelos de una clase por estética: [[estética, [modelos]]]. */
export const modelosVano = clase => ['Medieval', 'Gótica'].map(e => [e, Object.keys(VANOS).filter(k => VANOS[k][3] === clase && VANOS[k][4] === e)]);

// ------------------------------------------------------------ caras de cada pieza
const LADOS = { Redonda: 24, Octogonal: 8, Cuadrada: 4 };
/** Interior de una pieza hueca, o null si es maciza. */
export function planDe(type, p) { if (!p.interior) return null; const z = altoMuro(type, p); return type === 'ctorre' ? p.remate === 'Ruina' ? null : planTorre(p.w / 2, z) : type === 'chomenaje' ? planBloque(p.w, p.d, z, Math.max(.65, Math.min(p.w, p.d) * .085)) : type === 'cpalacio' ? planBloque(p.w, p.d, z, .6) : null; }
/** Distancia del centro a una cara, a cierta altura. */
function lejos(type, p, a, z) {
  const lado = Math.abs(Math.cos(a * RAD)) > .5; if (type === 'ctorre') { const r = p.w / 2, tb = Math.min(p.h * .16, 2.4); return p.base === 'Recta' || z >= tb ? r : p.base === 'Talud' ? r * (1.17 - .17 * z / tb) : r * (z < tb * .36 ? 1.2 : z < tb * .68 ? 1.13 : 1.06); }
  if (type === 'cpuerta') return p.d / 2; const D = (lado ? p.w : p.d) / 2; if (planDe(type, p)) return D; if (type === 'chomenaje') { const tb = Math.min(2, p.h * .1); return z >= tb ? D : D * (1.12 - .12 * z / tb); } return z < Math.min(.9, altoMuro(type, p) * .2) ? D + .2 : D;
}
/** De un punto de la superficie, en coordenadas de la pieza, a la cara y la distancia a su centro. */
export function tocar(type, p, x, y) {
  if (type === 'cmuralla') { const { R } = linea(p.w, p.curva); if (!R) return { a: y > 0 ? 90 : -90, u: y > 0 ? -x : x }; const s = Math.atan2(x, R - y) * R, fuera = Math.hypot(x, R - y) > R; return { a: fuera ? -90 : 90, u: fuera ? s : -s }; }
  if (type === 'cpuerta') return { a: y > 0 ? 90 : -90, u: y > 0 ? -x : x };
  const N = type === 'ctorre' ? LADOS[p.forma] : 0; let a = Math.atan2(y, x) / RAD; if (N > 8) return { a: Math.round(a), u: 0 };
  if (N) a = -90 + Math.round((a + 90) * N / 360) * 360 / N; else a = Math.abs(x) / p.w > Math.abs(y) / p.d ? (x > 0 ? 0 : 180) : y > 0 ? 90 : -90; return { a, u: -Math.sin(a * RAD) * x + Math.cos(a * RAD) * y };
}
/** Punto del muro en el que va un hueco y hacia dónde mira: { x, y, a }. */
export function lugar(type, p, v) {
  if (type === 'cmuralla') { const [x, y, g] = linea(p.w, p.curva).at(v.a < 0 ? v.u : -v.u), n = g * RAD, e = v.a < 0 ? p.d / 2 : -p.d / 2; return { x: x + Math.sin(n) * e, y: y - Math.cos(n) * e, a: v.a + g }; }
  const D = lejos(type, p, v.a, v.z), c = Math.cos(v.a * RAD), s = Math.sin(v.a * RAD); return { x: c * D - s * v.u, y: s * D + c * v.u, a: v.a };
}
/** Largo útil de una cara a cada lado de su centro. */
function media(type, p, a) {
  if (type === 'cmuralla') return p.w / 2 - .15; if (type === 'cpuerta') return p.w / 2 - (p.torres === 'Sin torres' ? 0 : 2 * Math.min(p.w * .19, 2.6)) - .1; const plan = planDe(type, p);
  if (type === 'ctorre') return LADOS[p.forma] > 8 ? 0 : (plan ? plan.rin : p.w / 2) * Math.tan(Math.PI / LADOS[p.forma]) - .15; const lado = Math.abs(Math.cos(a * RAD)) > .5; return plan ? (lado ? plan.id : plan.iw) / 2 - .1 : (lado ? p.d : p.w) / 2 - .3;
}
/** Encaja un hueco en su pieza, con medidas que caben; null si no tiene sentido. En las piezas huecas no cruza de una planta a otra. */
export function encajar(type, p, v) {
  const M = Object.hasOwn(VANOS, v?.tipo) && VANOS[v.tipo]; if (!M || ![v.a, v.z].every(Number.isFinite)) return null; const N = type === 'ctorre' ? LADOS[p.forma] : 0, top = altoMuro(type, p) - (type === 'cmuralla' ? 0 : .25), puerta = M[3] === 'puerta', plan = planDe(type, p);
  let a = ((v.a + 180) % 360 + 360) % 360 - 180; if (type === 'cmuralla' || type === 'cpuerta') a = a > 0 ? 90 : -90; else if (N <= 8) { const k = N || 4; a = -90 + Math.round((a + 90) * k / 360) * 360 / k; if (a >= 180) a -= 360; } else if (a === -180) a = 180; if (a === -180) a = 180;
  const F = media(type, p, a), rmax = plan ? plan.rin : p.w / 2, ancha = N > 8 ? rmax * 1.1 : 2 * F, min = Math.min(M[0], puerta ? .7 : .14), planta = plan ? plan.H : top; let w = Number.isFinite(v.w) ? v.w : Math.min(M[0], ancha * .8), h = Number.isFinite(v.h) ? v.h : Math.min(M[1], planta * .72);
  w = clamp(w, min, Math.min(M[2] === 'recta' && !puerta && M[0] < .5 ? .5 : 5, ancha)); h = clamp(h, puerta ? 1.6 : v.tipo === 'Ojiva doble' ? .9 : .4, Math.min(8, planta - .45)); if (M[2] !== 'recta') w = Math.max(min, Math.min(w, h * 1.5)); let z = v.z;
  if (plan) { const f = clamp(Math.floor((puerta ? z + .6 : z + h / 2) / plan.H), 0, plan.nf - 1), b = f * plan.H; z = puerta ? b : clamp(z, b + (f ? .1 : PISO + .1), b + plan.H - .3 - h); } else z = type === 'cmuralla' && puerta ? 0 : clamp(puerta && z < 1 ? 0 : z, 0, top - h);
  const l = Math.max(0, F - w / 2), out = { a: r4(a), u: N > 8 ? 0 : r4(clamp(Number.isFinite(v.u) ? v.u : 0, -l, l)), z: r4(z), w: r4(w), h: r4(h), tipo: v.tipo };
  if (type === 'cpuerta') { const [q, H] = altoMuro.paso(p); if (Math.abs(out.u) < (q + w) / 2 + .4 && out.z < H + .5) { out.z = r4(H + .5); if (out.z + h > top) { out.z = 0; const s = out.u < 0 ? -1 : 1, x = (q + w) / 2 + .4; if (x + w / 2 > F) return null; out.u = r4(s * x); } } }
  return out;
}
/** ¿Se pisan dos huecos de la misma pieza? Las puertas de una muralla la atraviesan, así que cuentan por las dos caras. */
export function seTocan(type, p, v, q, e = .12) {
  const plan = type === 'chomenaje' || type === 'cpalacio' ? p && planDe(type, p) : null, f = s => Math.floor((s.z + s.h / 2) / plan.H); // en un edificio hueco no caben dos en la misma vertical de una planta
  if (plan ? f(v) !== f(q) : v.z >= q.z + q.h + e || q.z >= v.z + v.h + e) return false; if (type === 'cmuralla') { if (v.a !== q.a && !esPuerta(v) && !esPuerta(q)) return false; return Math.abs((v.a < 0 ? v.u : -v.u) - (q.a < 0 ? q.u : -q.u)) < (v.w + q.w) / 2 + e; }
  let d = Math.abs(v.a - q.a) % 360; d = Math.min(d, 360 - d); if (type === 'ctorre' && p.forma === 'Redonda') { const r = planDe(type, p)?.rin || p.w / 2, k = s => Math.asin(Math.min(.99, s / 2 / r)) / RAD; return d < k(v.w) + k(q.w) + e / r / RAD; } return d < 1 && Math.abs(v.u - q.u) < (v.w + q.w) / 2 + e;
}
/** Deja solo los huecos válidos, sin repetidos ni pisados. */
export function ajustarVanos(type, p, L) { const out = []; for (const v of (Array.isArray(L) ? L : []).slice(0, MAX_VANOS)) { const q = encajar(type, p, v); if (q && !out.some(o => seTocan(type, p, o, q, -.001))) out.push(q); } return out; }

// ------------------------------------------------------------ carpintería y piedra
/** Dibuja un hueco con el pie en z = 0 y el muro hacia +Y. t: grueso del muro si está abierto; 0 si es macizo. `fondo`: cuánto se mete en un muro inclinado. */
export function dibujaVano(o, v, { t = 0, fondo = .12, revés = false } = {}) {
  const { w, h, tipo } = v, [, , forma, clase] = VANOS[tipo], win = clase === 'ventana', k = Math.min(1.3, w / .85), abre = t > 0, y = abre ? .1 : -.03, C = (e = 0) => contorno(forma, w - 2 * e, h - e * (win ? 2 : 1), win ? e : 0), luz = /luz|Vidriera/.test(tipo);
  const ver = (m, x, g, d = .1, e = 0) => { const P = mitad(forma, w, h), hi = P.filter((q, i) => i && Math.abs(x) <= Math.max(q[0], P[i - 1][0]) + 1e-6), a = Math.abs(x); let lo = h, up = 0; for (let i = 0; i <= 40; i++) if (ancho(forma, w, h, h * i / 40) >= a) { lo = Math.min(lo, h * i / 40); up = Math.max(up, h * i / 40); } if (hi.length && up > lo) o.fino(m, B(g, d, up - lo, x, y + e, lo)); }, hor = (m, z, g, d = .08, e = 0) => { const q = ancho(forma, w, h, z); if (q > .05) o.fino(m, B(2 * q, d, g, 0, y + e, z - g / 2)); };
  if (tipo.startsWith('Saetera')) { if (!abre) o.add('vano', B(w, .12, h, 0, 0, 0)); if (tipo !== 'Saetera') o.add('vano', B(w * 3.2, .11, w, 0, 0, h * .55)); o.fino('sillar', ...aro('recta', w + .24, h + .24, -.12, .12, .16, -.08, true)); return; }
  if (win) {
    if (!abre || luz) o.add(luz ? 'luz' : 'vano', poly(C(), abre ? .03 : .16, abre ? .2 : -.05)); const g = .16 * k; o.fino('sillar', ...aro(forma, w + 2 * g, h + 2 * g, -g, g, .24, -.14, true)); if (forma !== 'redonda') o.fino('sillar', B(w + .5 * k, .34, .14 * k, 0, -.02, -.14 * k));
    if (tipo === 'Con reja') { const n = Math.max(3, Math.round(w / .2)), m = Math.max(2, Math.round(h / .3)); for (const i of seq(n - 1)) ver('hierro', -w / 2 + w * (i + 1) / n, .035, .035, -.06); for (const i of seq(m - 1)) hor('hierro', h * (i + 1) / m, .035, .045, -.06); }
    else if (tipo === 'Vidriera') { const n = Math.max(3, Math.round(w / .3)), m = Math.max(4, Math.round(h / .4)); for (const i of seq(n - 1)) ver('hierro', -w / 2 + w * (i + 1) / n, .035, .09, abre ? .08 : 0); for (const i of seq(m - 1)) hor('hierro', h * (i + 1) / m, .035, .08, abre ? .08 : 0); }
    else if (tipo === 'Ojiva doble') { const q = w / 2, z = h * .7; for (const s of [-1, 1]) o.fino('sillar', aro('punta', q + .02, z, 0, .07, .12, y - .06).map(p => ({ ...p, at: [s * q / 2, p.at[1], p.at[2]] }))); const r = Math.min(w * .15, h * .11); o.fino('sillar', aro('redonda', 2 * r, 2 * r, z - r * .3, .06, .12, y - .06, true)); }
    else if (tipo === 'Rosetón') { const a = w / 2, b = h / 2; o.fino('sillar', aro('redonda', a * .6, b * .6, b * .7, .07, .13, y - .065, true)); for (const i of seq(8)) { const g = i * Math.PI / 4, L = Math.hypot(Math.cos(g) * a, Math.sin(g) * b) * .74; o.fino('sillar', { ...B(.065, .1 + i % 2 * .012, L, Math.cos(g) * a * .63, y, b + Math.sin(g) * b * .63 - L / 2), rot: [0, 90 - Math.atan2(Math.sin(g) * b, Math.cos(g) * a) / RAD, 0] }); } }
    else { ver(luz ? 'hierro' : 'sillar', 0, .07 * k); hor('sillar', h * (tipo === 'Óculo' ? .5 : .6), .06 * k); } return;
  }
  const g = .24; o.add('sillar', ...aro(forma, w + 2 * g, h + g, 0, g, .36, -.2)); if (revés) return;
  if (tipo === 'Balcón') { o.add('sillar', B(w + 1.3, 1.15, .2, 0, -.46, -.2)); if (v.z > .8) for (const s of [-1, 1]) o.fino('sillar', B(.24, .7, .4, s * w * .42, -.3, -.58)); const X = w / 2 + .56, n = Math.max(4, Math.round(2 * X / .3)); o.add('sillar', B(2 * X + .18, .18, .12, 0, -.94, .82), ...[-1, 1].map(s => B(.18, .84, .12, s * X, -.44, .82))); o.add('sillar', seq(n + 1).map(i => B(.1, .1, .84, -X + 2 * X * i / n, -.94, -.01)), ...[-1, 1].map(s => seq(2).map(i => B(.1, .1, .84, s * X, -.62 + i * .3, -.01)))); if (!abre) o.add('luz', poly(C(), .16, -.05)); return; }
  if (abre) {
    if (tipo === 'Rastrillo') { const n = Math.max(3, Math.round(w / .4)), z = h * .72; for (const i of seq(n - 1)) { const x = -w / 2 + w * (i + 1) / n; let up = 0; for (let j = 0; j <= 40; j++) if (ancho(forma, w, h, h * j / 40) >= Math.abs(x)) up = h * j / 40; if (up > z + .1) o.add('hierro', B(.08, .08, up - z, x, t * .3, z)); } o.add('hierro', B(2 * ancho(forma, w, h, z + .14) + .02, .06, .08, 0, t * .3, z + .1)); return; }
    if (tipo === 'Paso abierto') return; const doble = tipo === 'Puerta doble', c = Math.cos(78 * RAD), s = Math.sin(78 * RAD); // hojas abiertas hacia dentro
    for (const q of doble ? [-1, 1] : [-1]) { const W = doble ? w / 2 : w, P = doble ? mitad(forma, w * .96, h * .98).map(([x, z]) => [x - w * .24, z]) : null, H = doble ? [[-w * .24, 0], ...P] : contorno(forma, W * .96, h * .98), G = placed([poly(q < 0 && doble ? H.map(([x, z]) => [-x, z]).reverse() : H, .08, 0)], q < 0 ? 78 : -78, 0, 0); o.add('madera', gira(placed(G, 0, q * (w / 2 - c * W * .48 - .1), t + .06 + s * W * .48), q * (w / 2 - .06), t + .06, 0, -(q < 0 ? 78 : -78), { paso: true, ab: true, c: [0, t, 1.1] })); } return;
  }
  const e = fondo + .05; if (tipo === 'Rastrillo' || tipo === 'Paso abierto') { o.add('vano', poly(C(), e, -.04)); if (tipo === 'Rastrillo') { const n = Math.max(3, Math.round(w / .4)); for (const i of seq(n - 1)) ver('hierro', -w / 2 + w * (i + 1) / n, .08, .08, -.03); for (const i of seq(Math.floor(h / .5))) hor('hierro', .4 + i * .5, .07, .06, -.03); } return; }
  o.add('madera', poly(C(), e, -.05)); for (const q of [.14, .46, .74]) hor('hierro', h * q, .09, .05, -.03); if (tipo === 'Puerta doble') ver('hierro', 0, .04, .05, -.02); if (tipo === 'Puerta con rejilla') { o.fino('vano', B(.34, .05, .34, 0, -.045, h * .56)); o.fino('hierro', ...[-.08, .08].map(x => B(.03, .07, .34, x, -.05, h * .56))); } else o.fino('hierro', B(.16, .05, .16, tipo === 'Puerta doble' ? .22 : w * .32, -.07, h * .36));
}
/** Pone en una obra maciza los huecos a mano. */
export function pintarVanos(o, type, p) { for (const v of p.huecos || []) { const { x, y, a } = lugar(type, p, v), q = o.nueva(); dibujaVano(q, v, { fondo: esPuerta(v) ? .3 + lejos(type, p, v.a, v.z) - lejos(type, p, v.a, 99) : .12 }); o.pon(q, a + 90, x, y, v.z); } }
