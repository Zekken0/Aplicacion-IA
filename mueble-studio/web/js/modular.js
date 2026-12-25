// Piezas modulares: todas miden un múltiplo del módulo y encajan en una cuadrícula.
//   celda: ocupa un cuadro · borde: va sobre una línea · nudo: en un cruce de líneas
// El origen de cada pieza es su punto de encaje, así que en un motor de juego basta con colocarlas a saltos del módulo.
import { CASA, sel, bool, seq } from './casa.js';
import { box as B, cyl, poly, skin, gira } from './solids.js';
import { plates } from './rects.js';

export const GROSOR = .2, LOSA = .1; // grueso de muro y de forjado
export const PENDIENTES = { Suave: .4, Media: .7, Alta: .95 };
const T = GROSOR, ALERO = .4, VUELO = .3, CAPA = .12;
const kit = (k, label, def, min, max, step = .05, unit = 'cm') => ({ k, label, t: 'num', def, min, max, step, unit, kit: true });
const MEDIDAS = [kit('w', 'Módulo', 2, 1, 4), kit('h', 'Altura de planta', 3, 2.2, 4), kit('k', 'Pendiente del tejado', .7, .4, .95, .01, '')];
const S = { muro: ['muro', 'Muro', 'estuco', '#e8dabb'], adorno: ['adorno', 'Adornos', 'nogal', '#4a3425'], marco: ['marco', 'Marcos', 'nogal', '#4a3425'], hoja: ['hoja', 'Puerta', 'roble', '#7a5236'], vidrio: ['vidrio', '', 'vidrio'], suelo: ['suelo', 'Suelo', 'roble', '#8a6442'], techo: ['techo', 'Cubierta', 'teja', '#8f4a36'], herraje: ['herraje', 'Herrajes', 'negro'] };
/** Partes que comparten todas las piezas: cambiar el material en el kit las cambia todas a la vez. */
export const PARTES = Object.fromEntries(Object.values(S).filter(s => s[1]).map(([k, label, id, color]) => [k, { label, id, color }]));
export const MODULOS = [];
/** grupo: dos piezas del mismo grupo no caben en el mismo sitio. */
function M(id, name, encaje, grupo, slots, build, size, params = [], more = {}) {
  const d = { id, name, cat: 'Modular', mount: 'suelo', modulo: { encaje, grupo, ...more.modulo }, build, size, params: [...MEDIDAS, ...params], slots: slots.map(k => { const [q, label, def, color] = S[k]; return { k: q, label, def, color, fixed: !label }; }), fitTile: p => [p.w, p.h], colliders: more.colliders || (p => { const [w, d, h] = size(p); return [B(w, d, h)]; }) };
  CASA.push(d); MODULOS.push(d);
}

// ------------------------------------------------------------ muros
const ACABADO = sel('acabado', 'Acabado', 'Liso', 'Entramado', 'Zócalo', 'Listones', 'Cornisa');
const muro = (w, h, holes = [], z0 = 0) => plates([[-w / 2, z0, w / 2, h]], holes.map(([a, b, c, d]) => [a, b, c, d]), T, [0, T / 2, 0], [90, 0, 0]);
const arco = (a, zs, r, dir = 1, n = 14) => seq(n + 1).map(i => { const t = Math.PI * i / n; return [dir * -a / 2 * Math.cos(t), zs + r * Math.sin(t)]; });
/** Muro con un hueco en arco que empieza en z0. */
const muroArco = (w, h, a, z0, zs, r) => poly([[-w / 2, z0], [-a / 2, z0], ...arco(a, zs, r), [a / 2, z0], [w / 2, z0], [w / 2, h], [-w / 2, h]], T, -T / 2);
const cerco = (a, z0, zs, r, t, d) => poly([[-a / 2, z0], ...arco(a, zs, r), [a / 2, z0], [a / 2 - t, z0], ...arco(a - 2 * t, zs, r - t, -1), [-a / 2 + t, z0]], d, -d / 2);
/** Adornos por las dos caras. hueco: [x0, z0, x1, z1]. */
function adornos(p, h, hueco = null) {
  const { w } = p, out = [], both = (x0, z0, x1, z1, e = .03) => { if (x1 - x0 > .02 && z1 - z0 > .02) for (const s of [-1, 1]) out.push(B(x1 - x0, e, z1 - z0, (x0 + x1) / 2, s * (T / 2 + e / 2 - .001), z0)); };
  const fila = (z0, z1, a = -w / 2, b = w / 2) => { if (!hueco || hueco[1] >= z1 - .001 || hueco[3] <= z0 + .001) both(a, z0, b, z1); else { both(a, z0, hueco[0], z1); both(hueco[2], z0, b, z1); } };
  if (p.acabado === 'Zócalo') fila(0, Math.min(.4, h * .3));
  if (p.acabado === 'Cornisa') { fila(h - .16, h); fila(0, .16); }
  if (p.acabado === 'Listones') { const n = Math.max(2, Math.round(w / .4)); for (const i of seq(n)) { const x = -w / 2 + w * (i + .5) / n, a = x - .03, b = x + .03; if (hueco && b > hueco[0] && a < hueco[2]) { both(a, 0, b, hueco[1]); both(a, hueco[3], b, h); } else both(a, 0, b, h); } }
  if (p.acabado === 'Entramado') {
    const t = .08, b = .14; both(-w / 2, 0, -w / 2 + t, h); both(w / 2 - t, 0, w / 2, h); fila(0, b, -w / 2 + t, w / 2 - t); fila(h - b, h, -w / 2 + t, w / 2 - t);
    if (hueco) { for (const [x0, x1] of [[hueco[0] - .1, hueco[0]], [hueco[2], hueco[2] + .1]]) if (x0 > -w / 2 + t && x1 < w / 2 - t) both(x0, b, x1, h - b); }
    else if (h > 1.2) { // aspa
      const W = w - 2 * t, H = h - 2 * b, L = Math.hypot(W, H), g = Math.atan2(H, W) * 180 / Math.PI, m = .11 * (W + H) / L, X = W / 2, z = b;
      for (const s of [-1, 1]) out.push(poly([[-X, z], [-X + m, z], [X, z + H - m * H / W], [X, z + H], [X - m, z + H], [-X, z + m * H / W]], .03, s > 0 ? T / 2 - .001 : -T / 2 - .029));
    }
  }
  return out;
}
const fondo = p => p.acabado && p.acabado !== 'Liso' ? T + .058 : T;
const tapas = (w, h, [a, b, c, d]) => [[-w / 2, 0, a, h], [c, 0, w / 2, h], [a, 0, c, b], [a, d, c, h]].filter(([x, z, X, Z]) => X - x > .01 && Z - z > .01).map(([x, z, X, Z]) => B(X - x, T, Z - z, (x + X) / 2, 0, z));

M('mmuro', 'Muro', 'borde', 'pared', ['muro', 'adorno'], p => ({ muro: muro(p.w, p.h), adorno: adornos(p, p.h) }), p => [p.w, fondo(p), p.h], [ACABADO]);
function hueco(p) { // ventana: [ancho, z0, z1]
  const w = p.w, top = Math.min(2.15, p.h - .3);
  return { Normal: [Math.min(1.2, w - .4), .95, top], Ventanal: [w - .36, .25, top], Alta: [w - .5, top - .5, top], 'En arco': [Math.min(1.1, w - .4), .85, top] }[p.forma];
}
M('mventana', 'Muro con ventana', 'borde', 'pared', ['muro', 'adorno', 'marco', 'vidrio'], p => {
  const [a, z0, z1] = hueco(p), t = .06, D = T + .05, r = Math.min(a / 2, z1 - z0 - .2), zs = z1 - r, arc = p.forma === 'En arco', H = z1 - z0, marco = [], vidrio = [], nx = Math.max(1, Math.round(a / .8));
  if (arc) { marco.push(cerco(a, z0 + t, zs, r, t, D), B(a, D, t, 0, 0, z0), B(.035, .05, H - t * 1.5, 0, 0, z0 + t)); vidrio.push(poly([[-a / 2 + .03, z0 + .03], ...arco(a - .06, zs, r - .03), [a / 2 - .03, z0 + .03]], .015, -.0075)); }
  else { for (const s of [-1, 1]) marco.push(B(t, D, H, s * (a - t) / 2, 0, z0)); marco.push(B(a - 2 * t, D, t, 0, 0, z0), B(a - 2 * t, D, t, 0, 0, z1 - t)); for (const i of seq(nx - 1)) marco.push(B(.045, .05, H - 2 * t, -a / 2 + a * (i + 1) / nx, 0, z0 + t)); if (H > 1 && p.forma !== 'Normal') marco.push(B(a - 2 * t, .035, .035, 0, 0, z0 + H * .66)); const q = a / nx, abre = p.forma === 'Normal', m = { c: [0, 0, (z0 + z1) / 2] }; if (!abre) vidrio.push(B(a - 2 * t + .01, .015, H - 2 * t + .01, 0, 0, z0 + t - .005));
    else for (const i of seq(nx)) { // una hoja por paño
      const x0 = i ? -a / 2 + q * i + .024 : -a / 2 + t, x1 = i < nx - 1 ? -a / 2 + q * (i + 1) - .024 : a / 2 - t, w = x1 - x0, x = (x0 + x1) / 2, Z = H - 2 * t, izq = i < nx / 2, G = L => gira(L, izq ? x0 : x1, .02, z0, izq ? 88 : -88, m);
      marco.push(...G([...[-1, 1].map(s => B(.035, .04, Z, x + s * (w - .035) / 2, 0, z0 + t)), ...[z0 + t, z1 - t - .035].map(z => B(w - .066, .04, .035, x, 0, z)), ...(H > 1 ? [B(w - .06, .035, .035, x, 0, z0 + H * .66)] : [])])); vidrio.push(...G([B(w - .04, .015, Z - .04, x, 0, z0 + t + .02)])); } }
  return { muro: arc ? [...muro(p.w, z0), muroArco(p.w, p.h, a, z0, zs, r)] : muro(p.w, p.h, [[-a / 2, z0, a / 2, z1]]), adorno: adornos(p, p.h, [-a / 2, z0, a / 2, z1]), marco, vidrio };
}, p => [p.w, Math.max(T + .05, fondo(p)), p.h], [sel('forma', 'Ventana', 'Normal', 'Ventanal', 'Alta', 'En arco'), ACABADO], { colliders: p => { const [a, b, c] = hueco(p); return [...tapas(p.w, p.h, [-a / 2, b, a / 2, c]), B(a, .05, c - b, 0, 0, b)]; } });
const paso = p => { const top = Math.min(2.2, p.h - .15); return { Puerta: [Math.min(.95, p.w - .24), top], Doble: [Math.min(1.7, p.w - .24), top], 'En arco': [Math.min(1.1, p.w - .24), top], 'Hueco libre': [Math.min(1.1, p.w - .24), top] }[p.forma]; };
M('mpuerta', 'Muro con puerta', 'borde', 'pared', ['muro', 'adorno', 'marco', 'hoja', 'herraje'], p => {
  const [a, z1] = paso(p), t = .07, D = T + .05, arc = p.forma === 'En arco', r = Math.min(a / 2, .55), zs = z1 - r, marco = [], hoja = [], herraje = [], g = .05, L = LOSA, m = { paso: true, c: [0, 0, 1] }, pomo = x => { for (const s of [-1, 1]) herraje.push(B(.03, .05, .16, x, s * (g / 2 + .024), 1.02, .008)); };
  if (arc) { marco.push(cerco(a, 0, zs, r, t, D)); hoja.push(poly([[-a / 2 + t - .005, L], ...arco(a - 2 * t + .01, zs, r - t + .005), [a / 2 - t + .005, L]], g, -g / 2)); pomo(a / 2 - t - .08); for (const Q of [hoja, herraje]) Q.push(...gira(Q.splice(0), -a / 2 + t, 0, L, 95, m)); }
  else { for (const s of [-1, 1]) marco.push(B(t, D, z1, s * (a - t) / 2, 0, 0)); marco.push(B(a - 2 * t, D, t, 0, 0, z1 - t)); if (p.forma !== 'Hueco libre') { const n = p.forma === 'Doble' ? 2 : 1, W = a - 2 * t; for (const i of seq(n)) { const c = -W / 2 + W * (i + .5) / n, k = [hoja.length, herraje.length]; hoja.push(B(W / n - .006, g, z1 - t - L, c, 0, L)); for (const s of [-1, 1]) for (const [z, h] of [[L + .2, .75], [L + 1.12, z1 - t - L - 1.3]]) if (h > .1) hoja.push(B(W / n - .24, .012, h, c, s * (g / 2 + .005), z)); pomo(n === 2 ? (i ? .06 : -.06) : W / 2 - .07); [hoja, herraje].forEach((Q, j) => Q.push(...gira(Q.splice(k[j]), i ? W / 2 : -W / 2, 0, L, i ? -95 : 95, m))); } } }
  return { muro: [...(arc ? [muroArco(p.w, p.h, a, 0, zs, r)] : muro(p.w, p.h, [[-a / 2, 0, a / 2, z1]])), B(a - 2 * t, T, L, 0, 0, 0)], adorno: adornos(p, p.h, [-a / 2, 0, a / 2, z1]), marco, hoja, herraje };
}, p => [p.w, Math.max(T + .05, fondo(p)), p.h], [sel('forma', 'Puerta', 'Puerta', 'Doble', 'En arco', 'Hueco libre'), ACABADO], { colliders: p => { const [a, z] = paso(p); return tapas(p.w, p.h, [-a / 2, 0, a / 2, z]); } });
const vano = p => [p.w - .4, Math.min(2.6, p.h - .25)];
M('marco', 'Arco abierto', 'borde', 'pared', ['muro', 'marco'], p => { const [a, z] = vano(p), r = Math.min(a / 2, 1.1); return { muro: [muroArco(p.w, p.h, a, 0, z - r, r)], marco: [cerco(a + .1, 0, z - r, r + .05, .1, T + .06)] }; }, p => [p.w, T + .06, p.h], [], { colliders: p => { const [a, z] = vano(p); return tapas(p.w, p.h, [-a / 2, 0, a / 2, z]); } });
M('mbajo', 'Muro bajo', 'borde', 'pared', ['muro', 'adorno'], p => ({ muro: muro(p.w, .95), adorno: [B(p.w, T + .08, .07, 0, 0, .95)] }), p => [p.w, T + .08, 1.02]);
M('mhastial', 'Hastial', 'borde', 'pared', ['muro'], p => { const { w } = p, r = w * p.k; return { muro: p.forma === 'Relleno' ? muro(w, r) : [poly(p.forma === 'Rampa' ? [[-w / 2, 0], [w / 2, 0], [w / 2, r]] : [[-w / 2, 0], [w / 2, 0], [0, r / 2]], T, -T / 2)] }; }, p => [p.w, T, p.w * p.k * (p.forma === 'Pico' ? .5 : 1)], [sel('forma', 'Forma', 'Rampa', 'Pico', 'Relleno')], { modulo: { tejado: true }, colliders: p => p.forma === 'Relleno' ? [B(p.w, T, p.w * p.k)] : MODULO.mhastial.build(p).muro });
M('mpilar', 'Pilar de esquina', 'nudo', 'pilar', ['adorno'], p => { const t = T + .08, h = p.h; return { adorno: p.forma === 'Columna' ? [cyl(.13, .115, h - .24, 0, 0, .12, 28), B(.34, .34, .121, 0, 0, 0), B(.34, .34, .121, 0, 0, h - .121)] : p.forma === 'Sillares' ? seq(Math.round(h / .3)).map((i, _, L) => { const a = h / L.length, big = i % 2; return B(big ? t + .05 : t, big ? t : t + .05, a - .006, 0, 0, i * a + .003, .012); }).concat(B(t - .03, t - .03, h)) : [B(t, t, h)] }; }, p => p.forma === 'Columna' ? [.34, .34, p.h] : p.forma === 'Sillares' ? [T + .13, T + .13, p.h] : [T + .08, T + .08, p.h], [sel('forma', 'Forma', 'Liso', 'Sillares', 'Columna')]);
M('mviga', 'Viga', 'borde', 'viga', ['adorno'], p => ({ adorno: [B(p.w, .16, .24, 0, 0, p.h - .24)] }), p => [p.w, .16, p.h], [], { colliders: p => [B(p.w, .16, .24, 0, 0, p.h - .24)] });
M('mbaranda', 'Barandilla', 'borde', 'pared', ['marco', 'vidrio'], p => {
  const { w } = p, z = LOSA, H = .95, marco = [B(w, .06, .05, 0, 0, z + H - .05)], vidrio = [], n = Math.max(3, Math.round(w / .13));
  for (const s of [-1, 1]) marco.push(B(.05, .05, H - .05, s * (w / 2 - .025), 0, z));
  if (p.forma === 'Barrotes') { marco.push(B(w - .1, .04, .04, 0, 0, z + .08)); for (const i of seq(n - 1)) marco.push(B(.022, .022, H - .17, -w / 2 + w * (i + 1) / n, 0, z + .12)); }
  if (p.forma === 'Listones') for (const i of seq(4)) marco.push(B(w - .1, .025, .1, 0, 0, z + .1 + i * .2));
  if (p.forma === 'Vidrio') vidrio.push(B(w - .1, .014, H - .13, 0, 0, z + .06));
  return { marco, vidrio };
}, p => [p.w, .06, LOSA + .95], [sel('forma', 'Forma', 'Barrotes', 'Listones', 'Vidrio')], { colliders: p => [B(p.w, .06, .95, 0, 0, LOSA)] });

// ------------------------------------------------------------ suelos y escaleras
M('msuelo', 'Suelo', 'celda', 'suelo', ['suelo'], p => ({ suelo: [B(p.w, p.w, LOSA)] }), p => [p.w, p.w, LOSA]);
/** Cuadros que ocupa la escalera a lo largo. */
export const tramo = p => Math.max(1, Math.ceil(p.h * 1.1 / p.w - .001));
M('mescalera', 'Escalera', 'escalera', 'escalera', ['suelo', 'adorno'], p => {
  const L = tramo(p) * p.w, n = Math.ceil(p.h / .185), r = p.h / n, g = L / n, W = Math.min(1.3, p.w - .2), suelo = [], adorno = [];
  for (const i of seq(n)) { const y = -L / 2 + g * (i + .5), z = LOSA + r * (i + 1); suelo.push(B(W, g + .02, .05, 0, y - .01 + (i ? 0 : .01), z - .05)); }
  for (const s of [-1, 1]) adorno.push({ t: 'poly', pts: [[-L / 2, LOSA], [-L / 2 + g, LOSA], [L / 2, p.h + LOSA - r - .12], [L / 2, p.h + LOSA - .051], [-L / 2, LOSA + r - .051]], depth: .05, at: [s > 0 ? W / 2 - .05 : -W / 2, 0, 0], rot: [90, 0, 90] });
  return { suelo, adorno };
}, p => [Math.min(1.3, p.w - .2), tramo(p) * p.w, p.h + LOSA], [], { colliders: p => MODULO.mescalera.build(p).suelo });

// ------------------------------------------------------------ tejados
/** Perfil [y, z] extruido a lo ancho entre x0 y x1. */
const perfil = (pts, x0, x1) => ({ t: 'poly', pts, depth: x1 - x0, at: [x0, 0, 0], rot: [90, 0, 90] });
const LADO = sel('lado', 'Vuelo lateral', 'Ninguno', 'Izquierda', 'Derecha', 'Los dos'), vuelos = p => [-p.w / 2 - (/Izq|dos/.test(p.lado) ? VUELO : 0), p.w / 2 + (/Der|dos/.test(p.lado) ? VUELO : 0)];
/** Medidas con los vuelos que tenga puestos, contados a los dos lados porque la pieza gira sobre su origen. */
const cubre = (p, e, h) => [p.w + (p.lado && p.lado !== 'Ninguno' ? 2 * VUELO : 0), p.w + (p.alero ? 2 * e : 0), h + CAPA + (p.alero ? e * p.k : 0)];
const agua = (p, y0, y1, z) => { const q = y => z + (y - y0) * p.k; return [[y0, q(y0)], [y1, q(y1)], [y1, q(y1) + CAPA], [y0, q(y0) + CAPA]]; };
const faldon = p => { const a = -p.w / 2 - (p.alero ? ALERO : 0); return perfil(agua(p, a, p.w / 2, -(p.alero ? ALERO : 0) * p.k), ...vuelos(p)); };
M('mfaldon', 'Tejado: faldón', 'celda', 'techo', ['techo'], p => ({ techo: [faldon(p)] }), p => cubre(p, ALERO, p.w * p.k), [bool('alero', 'Con alero', false), LADO], { modulo: { tejado: true }, colliders: p => [faldon(p)] });
const cumbre = p => { const a = p.alero ? ALERO : 0, m = p.w / 2, top = m * p.k, [x0, x1] = vuelos(p), half = [[-m - a, -a * p.k], [0, top], [0, top + CAPA], [-m - a, -a * p.k + CAPA]]; return [perfil(half, x0, x1), perfil(half.map(([y, z]) => [-y, z]).reverse(), x0, x1)]; };
M('mcumbrera', 'Tejado: cumbrera', 'celda', 'techo', ['techo'], p => ({ techo: cumbre(p) }), p => cubre(p, ALERO, p.w * p.k / 2), [bool('alero', 'Con alero', false), LADO], { modulo: { tejado: true }, colliders: cumbre });
/** Cuña entre tres esquinas [x, y, z], de grueso CAPA. `giro` orienta las hiladas con la pendiente. */
function cuna(P, giro) { const a = -giro * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), Q = P.map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]); return { ...skin([Q, Q.map(([x, y, z]) => [x, y, z + CAPA])]), rot: giro ? [0, 0, giro] : null }; }
const esquina = p => { const b = p.w / 2, a = -b - (p.alero ? ALERO : 0), z = (p.alero ? -ALERO : 0) * p.k, r = p.w * p.k; return [cuna([[a, a, z], [b, a, z], [b, b, r]], 0), cuna([[a, a, z], [b, b, r], [a, b, z]], -90)]; };
M('mesquina', 'Tejado: esquina', 'celda', 'techo', ['techo'], p => ({ techo: esquina(p) }), p => { const e = p.alero ? 2 * ALERO : 0; return [p.w + e, p.w + e, p.w * p.k + CAPA + e / 2 * p.k]; }, [bool('alero', 'Con alero', false)], { modulo: { tejado: true }, colliders: esquina });
const rincon = p => { const b = p.w / 2, r = p.w * p.k; return [cuna([[-b, -b, 0], [b, -b, r], [b, b, r]], -90), cuna([[-b, -b, 0], [b, b, r], [-b, b, r]], 0)]; };
M('mrincon', 'Tejado: rincón', 'celda', 'techo', ['techo'], p => ({ techo: rincon(p) }), p => [p.w, p.w, p.w * p.k + CAPA], [], { modulo: { tejado: true }, colliders: rincon });
const teja = p => { const a = .2, z = CAPA, t = .05, [x0, x1] = vuelos(p); return perfil([[-a, z - a * p.k], [0, z - .02], [a, z - a * p.k], [a, z - a * p.k + t], [0, z + t], [-a, z - a * p.k + t]], x0, x1); };
M('mcaballete', 'Tejado: caballete', 'borde', 'caballete', ['techo'], p => ({ techo: [teja(p)] }), p => [cubre(p, 0, 0)[0], .4, Math.max(CAPA + .05, .4 * p.k * .5 + .05)], [LADO], { modulo: { tejado: true }, colliders: () => [] });

export const MODULO = Object.fromEntries(MODULOS.map(d => [d.id, d]));
