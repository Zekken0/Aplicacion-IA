// Castillos completos: a partir de un estilo, un tamaño y una semilla reparte piezas de castillo.js.
// El resultado son objetos normales: cada torre o muralla se mueve, cambia o borra por separado.
import { DEF, itemSize, normalizeItem } from './catalog.js';
import { MATERIAL } from './materials.js';
import { normalizeTex } from './textures.js';
import { PARTES } from './castillo.js';
import { INTERIOR, despejar, vaciar, amueblar, contenido } from './salas.js';

export const MAX_CASTILLO = 400, RADIO_CASTILLO = 100;
export const TAMANOS = { Pequeño: .72, Mediano: 1, Grande: 1.3 }, DETALLES = ['Completo', 'Ligero'];
const RAD = Math.PI / 180, HEX = /^#[0-9a-f]{6}$/i, limpio = v => Math.round(v * 1000) / 1000 || 0;
const M = (id, color) => ({ id, color }), base = Object.fromEntries(Object.entries(PARTES).filter(([, v]) => v[0]).map(([k, v]) => [k, M(v[1], v[2])]));
/** Aspecto de cada estilo; `plano` reparte las piezas. */
export const ESTILOS = {
  'Medieval clásico': { real: 'r_sillar r_teja', m: { muro: M('sillar', '#b4aea2'), sillar: M('hormigon', '#a29a8c'), tejado: M('teja', '#9c5136') }, wear: [1, 1], suelo: '#8ea26d', plano: clasico },
  'Alcázar sobre la roca': { real: 'r_caliza r_pizarra', m: { muro: M('sillar', '#d0ae7c'), sillar: M('hormigon', '#c2a274'), tejado: M('pizarra', '#46505c'), roca: M('hormigon', '#a88f6a') }, wear: [1, 0], suelo: '#7f955c', plano: alcazar },
  'Fortaleza nocturna': { real: 'r_lajas r_pizarrafina #b9bcc4', m: { muro: M('sillar', '#77716a'), sillar: M('hormigon', '#6d675f'), tejado: M('pizarra', '#3b424c'), hierba: M('cesped', '#5f7746') }, wear: [1, 0], suelo: '#5f7746', hora: 20.25, plano: nocturna },
  'Cuento gótico': { real: 'r_mamposteria r_pizarrafina #fff4e2', m: { muro: M('sillar', '#c4ac84'), sillar: M('hormigon', '#b49c78'), tejado: M('pizarra', '#4b443e') }, wear: [0, 0], suelo: '#8ea26d', plano: gotico },
  'Gran fortaleza nevada': { real: 'r_lajas r_pizarra #d5dfe2', m: { muro: M('ladrillo', '#93a596'), sillar: M('hormigon', '#a5b5a6'), tejado: M('pizarra', '#8b8074'), madera: M('roble', '#a87848'), roca: M('hormigon', '#7d8688'), hierba: M('estuco', '#eef3f6'), suelo: M('piedra', '#a9b0ac') }, wear: [0, 0], suelo: '#e9eff2', plano: nevada },
  'Castillo de tejas rojas': { real: 'r_mamposteria r_teja #fff8ec', m: { muro: M('piedra', '#c9b795'), sillar: M('hormigon', '#bcaa8a'), tejado: M('teja', '#a8432f'), madera: M('nogal', '#4c3424') }, wear: [1, 0], suelo: '#7f9a58', plano: burgo },
  'Patio redondo': { real: 'r_ladrillo r_teja', m: { muro: M('sillar', '#8f8a82'), sillar: M('hormigon', '#85807a'), tejado: M('teja', '#8a5a3c'), suelo: M('hormigon', '#cdb48a'), roca: M('hormigon', '#7f7d79'), hierba: M('hormigon', '#b9a27c') }, wear: [1, 1], suelo: '#a99a78', plano: redondo },
  'Ruina en el bosque': { real: 'r_musgo r_tejavieja', m: { muro: M('sillar', '#bdb9a8'), sillar: M('hormigon', '#b1ad9c') }, wear: [2, 2], suelo: '#6f8a4a', plano: ruina },
};

/** Acabado de todo el castillo: el dibujado de siempre o fotos de piedra, teja y madera. */
export const ACABADOS = ['Realista', 'Ilustrado'];
function reales(estilo) { const [muro, tejado, tinte = '#ffffff'] = ESTILOS[estilo].real.split(' '), nieve = estilo === 'Gran fortaleza nevada'; return { muro: M(muro, tinte), sillar: M('r_sillar', tinte), tejado: M(tejado, tejado === 'r_teja' ? '#e4d8cc' : '#ffffff'), madera: M('r_tablones', '#e8d6c0'), roca: M('r_roca', tinte), suelo: M(estilo === 'Patio redondo' || nieve ? 'r_adoquin' : 'r_losas', '#ffffff') }; }

const num = (v, d, a, b) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : d));
/** El castillo de un proyecto; los objetos los añade project.js. */
export function normalizeCastle(raw, ids) {
  const estilo = Object.hasOwn(ESTILOS, raw?.estilo) ? raw.estilo : 'Medieval clásico', m = {}, acabado = ACABADOS.includes(raw?.acabado) ? raw.acabado : raw?.items?.length ? 'Ilustrado' : 'Realista', propios = materiales(estilo, acabado);
  for (const k in base) { const v = raw?.m?.[k], ok = v && Object.hasOwn(MATERIAL, v.id); m[k] = ok ? { id: v.id, color: (HEX.test(v.color) ? v.color : MATERIAL[v.id].color).toLowerCase() } : propios[k]; const t = ok && normalizeTex(v.t, ids); if (t) m[k].t = t; }
  return { estilo, tam: Object.hasOwn(TAMANOS, raw?.tam) ? raw.tam : 'Mediano', det: DETALLES.includes(raw?.det) ? raw.det : 'Completo', dentro: INTERIOR.includes(raw?.dentro) ? raw.dentro : raw?.items?.length ? 'Macizo' : INTERIOR[0], acabado, semilla: Math.round(num(raw?.semilla, 1, 1, 999999)), suelo: HEX.test(raw?.suelo) ? raw.suelo.toLowerCase() : ESTILOS[estilo].suelo, wear: { edad: Math.round(num(raw?.wear?.edad, 0, 0, 3)), musgo: Math.round(num(raw?.wear?.musgo, 0, 0, 3)) }, m, items: [] };
}
export const materiales = (estilo, acabado) => structuredClone({ ...base, ...ESTILOS[estilo].m, ...(acabado === 'Realista' ? reales(estilo) : {}) });
/** Materiales comunes que usa un tipo de pieza. */
export const vestir = (C, type) => Object.fromEntries(DEF[type].slots.filter(s => C.m[s.k]).map(s => [s.k, structuredClone(C.m[s.k])]));

// ------------------------------------------------------------ alturas
/** Altura a la que se apoya lo que está en (x, y): la del peñón más alto que haya debajo. */
export function apoyo(items, x, y, menos = null) {
  let z = 0; for (const i of items) if (i !== menos && i.type === 'cpenon') { const a = -i.rot * RAD, dx = x - i.x, dy = y - i.y, u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) / (i.p.w / 2), v = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) / (i.p.d / 2); if (u ** 3 + v ** 3 <= 1.02) z = Math.max(z, i.z + i.p.h); } return z;
}
/** El castillo sin su base de hierba y roca, para ponerlo en otro mundo: lo de encima baja al suelo y la subida, que ya no lleva a nada, se quita. */
export function sinBase(items) {
  const R = items.filter(i => i.type === 'cpenon'); if (!R.length) return items; const top = Math.max(...R.map(r => r.z + r.p.h));
  return items.flatMap(i => {
    if (R.includes(i)) return []; const h = apoyo(R, i.x, i.y) || (i.z >= top - .3 ? top : 0); if (h && i.z >= h - .3) return [{ ...i, z: Math.max(0, i.z - h), castle: true }];
    return ['cescalinata', 'cpuente'].includes(i.type) && i.z < .3 && i.p.h > top * .7 && i.p.h < top + .3 ? [] : [{ ...i, castle: true }];
  });
}
/** Lo que descansa sobre un peñón. */
export function encima(items, r) { if (r.type !== 'cpenon') return contenido(items, r); const L = items.filter(i => i !== r && Math.abs(i.z - r.z - r.p.h) < .3 && apoyo([r], i.x, i.y) > 0); return [...new Set(L.flatMap(i => [i, ...contenido(items, i)]))]; }
/** Aplica un cambio a una pieza: el peñón se lleva lo que tenga encima, y las demás siguen el relieve. */
export function mover(items, it, cambio) {
  const L = encima(items, it), a = { x: it.x, y: it.y, rot: it.rot, z: it.z + (it.p?.h || 0) }, posada = Math.abs(it.z - apoyo(items, it.x, it.y, it)) < .02; cambio(it);
  if (posada && it.type !== 'cpenon' && (it.x !== a.x || it.y !== a.y)) it.z = apoyo(items, it.x, it.y, it);
  const d = (it.rot - a.rot) * RAD, c = Math.cos(d), s = Math.sin(d), alza = it.z + (it.p?.h || 0) - a.z; for (const o of L) { const x = o.x - a.x, y = o.y - a.y; o.x = it.x + x * c - y * s; o.y = it.y + x * s + y * c; o.rot = ((o.rot + it.rot - a.rot) % 360 + 360) % 360; o.z += alza; }
}

// ------------------------------------------------------------ reparto
class Plano {
  L = []; constructor(k, det, r) { this.k = k; this.det = det; this.r = r; this.z = 0; }
  /** Medida con una variación de ±v según la semilla. */
  v(n, v = .1) { return n * this.k * (1 + (this.r() * 2 - 1) * v); }
  uno(...L) { return L[Math.floor(this.r() * L.length)]; }
  pon(type, x, y, p = {}, rot = 0, z = this.z) { const q = { type, x: limpio(x), y: limpio(y), z: limpio(z), rot: Math.round(((rot % 360) + 360) % 360), p: { ...p, det: this.det } }; this.L.push(q); return q; }
  /** Peñón cuya meseta deja sitio para una planta de w × d. */
  roca(w, d, h, falda = .3, y = 0) { h = Math.max(1, h); this.pon('cpenon', 0, y, { w: w * 1.3, d: d * 1.3, h, falda, forma: 1 + Math.floor(this.r() * 12) }, 0, 0); this.z = h; this.borde = d * .65 - y; this.salida = this.borde * (1 + falda); }
  /** Muralla recta entre dos puntos; el lado de fuera queda a la derecha del avance. */
  muro(A, B, p, corta = 0) { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); return this.pon('cmuralla', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, { ...p, w: Math.max(2, l - 2 * corta) }, Math.atan2(dy, dx) / RAD); }
  /** Recinto rectangular con torres en las esquinas y puerta en el centro del frente. */
  recinto(w, d, { muro, torre, puerta, y = 0, media = null }) {
    const X = w / 2, Y = d / 2, P = [[-X, y - Y], [X, y - Y], [X, y + Y], [-X, y + Y]], r = (torre?.w || 0) / 2 * .8;
    P.forEach((A, i) => { const B = P[(i + 1) % 4]; if (!i && puerta) { const g = puerta.w / 2 - .6; this.muro([A[0] + r, A[1]], [-g, A[1]], muro); this.muro([g, B[1]], [B[0] - r, B[1]], muro); this.pon('cpuerta', 0, A[1], puerta); } else this.muro(A, B, muro, r); if (media && i) this.pon('ctorre', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, media); });
    if (torre) P.forEach((A, i) => this.pon('ctorre', A[0], A[1], typeof torre.cada === 'function' ? { ...torre, ...torre.cada(i), cada: undefined } : torre));
  }
  /** Subida hasta la puerta: puente sobre la falda y escalinata hasta el suelo. */
  subida(y, ancho, arcos = 3) { if (this.z < .3) return; const z = this.z, fin = -this.salida - .5, L = Math.max(4, y - fin), e = Math.min(20, Math.max(2, z * 1.6)); if (z > 2.2) { this.pon('cpuente', 0, y - L / 2, { w: L, d: ancho, h: z, arcos, tipo: 'Piedra' }, 90, 0); this.pon('cescalinata', 0, y - L - e / 2 + .02, { w: ancho, d: e, h: z }, 0, 0); } else { const b = -this.borde + .5, D = Math.max(e * .8, b - fin); this.pon('cescalinata', 0, b - D / 2, { w: ancho, d: D, h: z + .05 }, 0, 0); if (y - b > 1) this.pon('cpatio', 0, (y + 3 + b) / 2, { w: Math.max(3, ancho * .8), d: y + 3 - b, h: .12, forma: 'Rectangular' }); } }
}
const garras = { base: 'Talud', ventanas: 'Saeteras' };

function clasico(o) {
  const w = o.v(26), d = o.v(20), h = o.v(8), R = o.v(6.4, .06), T = o.v(15); o.roca(w + R, d + R, 1.6 * o.k, .16);
  o.recinto(w, d, { muro: { h, d: 1.8, remate: 'Almenas' }, torre: { w: R, h: T, ...garras, remate: 'Almenas voladas', bandera: true, cada: i => ({ h: T * [1, .94, 1.08, 1.02][i], remate: i === o.f ? 'Cono sobre almenas' : 'Almenas voladas', bandera: i !== o.f }) }, puerta: { w: 8 * o.k, h: h * 1.35, d: 4.5, torres: 'Sin torres', remate: 'Almenas voladas', hoja: 'Rastrillo' } });
  o.pon('chomenaje', o.lado * w * .12, d * .2, { w: 7.5 * o.k, d: 7.5 * o.k, h: o.v(25, .08), tejado: 'Almenas', garitas: false, ventanas: 'Saeteras' });
  o.pon('cpalacio', -o.lado * w * .27, d * .12, { w: d * .62, d: 6.5 * o.k, h: h * 1.6, tejado: 'Dos aguas', pend: .75, escalonado: true, ventanas: 'Ojivas', chimenea: true }, 90);
  o.pon('cpalacio', o.lado * w * .33, -d * .1, { w: d * .5, d: 5.5 * o.k, h: h * 1.25, tejado: 'Dos aguas', pend: .7, ventanas: 'Ojivas', chimenea: false }, 90);
  o.pon('cgarita', o.lado * w * .29, -d / 2 - .9, { w: 1.7 * o.k, h: 4.6 * o.k }, 0, o.z + h * .5); o.subida(-d / 2 - 2, 4 * o.k, 2);
}
function alcazar(o) {
  const w = o.v(24), d = o.v(30), h = o.v(7), H = o.v(26, .06), a = 11 * o.k; o.roca(w + 5, d + 5, o.v(12, .15), .22);
  o.recinto(w, d, { muro: { h, d: 1.8, remate: 'Almenas', contrafuertes: false }, torre: { w: 3.6 * o.k, h: o.v(15), ...garras, remate: 'Aguja', cada: i => i < 2 ? {} : { h: 17 * o.k } }, puerta: { w: 8 * o.k, h: h * 1.35, d: 4, torres: 'Sin torres', remate: 'Almenas voladas', hoja: 'Madera' } });
  const y = d * .02; o.pon('chomenaje', 0, y, { w: a * 1.25, d: a, h: H, tejado: 'Almenas', garitas: true, ventanas: 'Ojivas' }); // la torre alta, con su cubo redondo delante
  o.pon('ctorre', 0, y - a / 2, { w: 6.4 * o.k, h: H * 1.42, base: 'Talud', remate: 'Aguja', ventanas: 'Saeteras' }); for (const s of [-1, 1]) o.pon('ctorre', s * a * .5, y - a / 2, { w: 2.5 * o.k, h: H * 1.14, base: 'Recta', remate: 'Aguja', ventanas: 'Saeteras' });
  o.pon('cpalacio', 0, d * .32, { w: w * .82, d: 8 * o.k, h: h * 2.4, tejado: 'Cuatro aguas', pend: .9, ventanas: 'Ojivas', buhardillas: true }); for (const s of [-1, 1]) o.pon('ctorre', s * w * .41, d * .32 - 4 * o.k, { w: 2.8 * o.k, h: h * 2.9, base: 'Recta', remate: 'Cono', ventanas: 'Saeteras' }); o.subida(-d / 2 - 1.8, 4 * o.k, 4);
}
function nocturna(o) {
  const w = o.v(34), d = o.v(26), h = o.v(9), T = o.v(16), luz = 'Ojivas con luz'; o.roca(w + 6, d + 6, 1.4 * o.k, .14);
  o.recinto(w, d, { muro: { h, d: 2, remate: 'Almenas', contrafuertes: true }, torre: { w: o.v(5.4, .05), h: T, ...garras, remate: 'Cono', ventanas: luz }, media: { w: 4.2 * o.k, h: T * .86, ...garras, remate: 'Cono', ventanas: luz }, puerta: { w: 12 * o.k, h: h * 1.45, d: 5, torres: 'Redondas', remate: 'Cono', hoja: 'Rastrillo', ventanas: luz } });
  const y = d * .1, a = o.v(12, .05), H = o.v(26, .06); o.pon('cpalacio', 0, y, { w: a * 1.35, d: a, h: H, tejado: 'Cuatro aguas', pend: 1, ventanas: luz, buhardillas: true }); o.pon('ctorre', -o.lado * a * .6, y - a * .45, { w: 5 * o.k, h: H * 1.32, base: 'Recta', remate: 'Aguja', ventanas: luz }); for (const [x, q, t] of [[.7, -.54, .92], [.7, .54, .98], [-.7, .54, .9]]) o.pon('ctorre', o.lado * x * a, y + q * a, { w: 3 * o.k, h: H * t, base: 'Recta', remate: 'Cono', ventanas: luz });
  o.subida(-d / 2 - 2.4, 4.5 * o.k);
}
function gotico(o) {
  const h = o.v(9.5, .06), a = 9.5 * o.k, luz = 'Ojivas con luz', X = o.v(10, .05), t = 7 * o.k, g = o.uno('Octogonal', 'Redonda'), y = 0; o.pon('cpatio', 0, 1.2 * o.k, { w: 2 * X + t * 1.5, d: a * 2 + t * 1.6, h: 1, forma: 'Rectangular' }, 0, 0); o.pon('cpatio', 0, 1.2 * o.k, { w: 2 * X + t * 1.3, d: a * 2 + t * 1.4, h: 1, forma: 'Rectangular' }, 0, 1); o.z = 2;
  o.pon('chomenaje', 0, y + a * .3, { w: a, d: a, h: o.v(33, .05), tejado: 'Pirámide', garitas: true, ventanas: luz }); const f = -a * .62; o.pon('cpuerta', 0, f, { w: a * 1.05, h: h * 1.25, d: a * .8, torres: 'Sin torres', remate: 'Almenas voladas', hoja: 'Madera', ventanas: luz });
  for (const s of [-1, 1]) { o.pon('ctorre', s * X, f + a * .15, { w: t, h: h * 1.7, forma: g, base: 'Escalonada', remate: 'Cono sobre almenas', ventanas: luz }); o.pon('ctorre', s * X * .72, a * .55, { w: t * 1.02, h: h * 2.35, forma: g, base: 'Escalonada', remate: 'Cono', ventanas: luz }); o.pon('ctorre', s * X, a * 1.05, { w: t * .9, h: h * 1.9, forma: g, base: 'Escalonada', remate: 'Cono', ventanas: luz }); o.pon('cmuralla', s * X * .56, f + .3, { w: X * .6, h, d: 2, remate: 'Almenas voladas', ventanas: luz }); o.muro(s > 0 ? [X, f] : [-X, a], s > 0 ? [X, a] : [-X, f], { h: h * 1.05, d: 2, remate: 'Almenas', ventanas: luz }, t * .3); }
  o.pon('cpalacio', 0, a * 1.08, { w: X * 1.9, d: a * .7, h: h * 1.7, tejado: 'Cuatro aguas', pend: .9, ventanas: luz, chimenea: false }); const e = 7 * o.k; o.pon('cescalinata', 0, f - a * .4 - e / 2 - .1, { w: a * .5, d: e, h: 2.06 }, 0, 0);
}
function nevada(o) {
  const w = o.v(32), d = o.v(28), h = o.v(9), P = 'Octogonal', sin = 'Saeteras'; o.roca(w + 6, d + 6, o.v(6, .2), .4);
  o.recinto(w, d, { muro: { h, d: 2, remate: 'Almenas' }, torre: { w: 6 * o.k, h: h * 1.45, forma: P, ventanas: sin, base: 'Recta', remate: 'Almenas voladas' }, media: { w: 5 * o.k, h: h * 1.6, forma: P, ventanas: sin, base: 'Recta', remate: 'Almenas voladas' }, puerta: { w: 8.5 * o.k, h: h * 1.3, d: 4.5, torres: 'Sin torres', remate: 'Almenas', hoja: 'Madera' } });
  const a = o.v(12, .05), y = d * .08, H = o.v(42, .06); o.pon('chomenaje', 0, y, { w: a, d: a, h: H, tejado: 'Aguja', garitas: false, ventanas: 'Ojivas' }); for (const x of [-1, 1]) for (const q of [-1, 1]) o.pon('cgarita', x * a / 2, y + q * a / 2, { w: 1 * o.k, h: H * .34, cuelga: false }, 0, o.z + H * .5);
  o.pon('cpalacio', 0, y - a * .72, { w: a * .82, d: a * .7, h: H * .56, tejado: 'Dos aguas', pend: 1.1, ventanas: 'Ojivas', buhardillas: false, chimenea: false }, 90); for (const s of [-1, 1]) { o.pon('ctorre', s * a * .4, y - a * 1.08, { w: 2.4 * o.k, h: H * .54, base: 'Recta', remate: 'Cono', ventanas: sin }); o.pon('ctorre', s * a * .82, y + s * o.lado * a * .3, { w: 5 * o.k, h: H * (s === o.lado ? .66 : .56), base: 'Recta', remate: 'Cono', ventanas: 'Ojivas' }); }
  o.subida(-d / 2 - 2, 4.5 * o.k, 3);
}
function burgo(o) {
  const w = o.v(32), d = o.v(24), h = o.v(7), s = o.lado, H = o.v(19, .06); o.roca(w + 7, d + 7, o.v(5, .2), .35);
  o.recinto(w, d, { muro: { h, d: 1.6, remate: 'Tejadillo' }, torre: { w: 5 * o.k, h: h * 1.8, ...garras, remate: 'Cono' }, puerta: { w: 9 * o.k, h: h * 1.5, d: 4.5, torres: 'Cuadradas', remate: 'Cono', hoja: 'Madera' } });
  o.pon('ctorre', s * w * .36, -d * .36, { w: 8.5 * o.k, h: H * 1.25, base: 'Talud', remate: 'Galería de madera', ventanas: 'Saeteras' }); // la gran torre redonda
  o.pon('chomenaje', s * w * .1, d * .2, { w: 7 * o.k, d: 7 * o.k, h: H * 1.75, tejado: 'Pirámide', garitas: true, ventanas: 'Ojivas' }); const cx = -s * w * .16, cy = d * .06; o.pon('cpalacio', cx, cy, { w: d * .62, d: 7.5 * o.k, h: H * .98, tejado: 'Dos aguas', pend: 1.1, ventanas: 'Ojivas', chimenea: false }, 90); // capilla
  o.pon('ctorre', cx + s * 3.6 * o.k, cy - 3 * o.k, { w: 1.9 * o.k, h: H * 1.55, forma: 'Octogonal', base: 'Recta', remate: 'Aguja', ventanas: 'Ojivas' }); o.pon('cpalacio', -s * w * .34, d * .1, { w: d * .7, d: 6.5 * o.k, h: H * .75, tejado: 'Cuatro aguas', pend: .8, ventanas: 'Ojivas', buhardillas: true }, 90); o.pon('cpalacio', s * w * .32, d * .2, { w: d * .5, d: 6 * o.k, h: H * .62, tejado: 'Dos aguas', pend: .8, escalonado: true, ventanas: 'Ojivas' }, 90); o.subida(-d / 2 - 2, 4 * o.k, 4);
}
function redondo(o) {
  const R = o.v(15, .06), n = 6, h = o.v(7.5), z = 2 * o.k, libre = 1.7 * o.k / R; o.roca(2 * R + 8, 2 * R + 8, z, .2); o.pon('cpatio', 0, 0, { w: 2 * R - 2, d: 2 * R - 2, h: .14, forma: 'Redondo' });
  for (let i = 0; i < n; i++) { // torre en cada unión y muro curvo entre medias; el primero es la puerta
    const a = -90 + i * 360 / n, b = a + 180 / n, grande = i === 2 || i === 4; if (i) o.pon('cmuralla', Math.cos(a * RAD) * R, Math.sin(a * RAD) * R, { w: R * (2 * Math.PI / n - 2 * libre), h, d: 1.8, curva: 360 / n - 2 * libre / RAD, remate: 'Almenas', ventanas: 'Saeteras' }, a + 90);
    const x = Math.cos(b * RAD) * R, y = Math.sin(b * RAD) * R; o.pon('ctorre', x, y, grande || i === 1 ? { w: 6 * o.k, h: h * (grande ? 2.6 : 1.9) * (i === 2 ? 1 : .9), forma: 'Cuadrada', base: 'Talud', remate: i === 1 ? 'Cono' : 'Almenas voladas', ventanas: 'Saeteras' } : { w: 4 * o.k, h: h * 1.75, base: 'Talud', remate: 'Cono', ventanas: 'Saeteras' }, b + 90);
  }
  const c = 2 * R * Math.sin(30 * RAD), y = -R * Math.cos(30 * RAD); o.pon('cpuerta', 0, y, { w: 9 * o.k, h: h * 1.3, d: 4, torres: 'Cuadradas', remate: 'Almenas', hoja: 'Rastrillo' }); for (const s of [-1, 1]) o.pon('cmuralla', s * (c / 4 + 2.1 * o.k), y, { w: Math.max(2, c / 2 - 3.6 * o.k), h, d: 1.8, remate: 'Almenas' });
  const Y = R * .5; o.pon('cpalacio', 0, Y, { w: R * .85, d: R * .5, h: h * 1.75, tejado: 'Cuatro aguas', pend: .7, ventanas: 'Ojivas con luz', puerta: true, chimenea: true }); o.pon('cescalinata', 0, Y - R * .25 - 1.6, { w: 5 * o.k, d: 2, h: .8 }, 0); o.subida(y - 1.8, 4 * o.k);
}
function ruina(o) {
  const s = o.lado, h = o.v(8), R = 6 * o.k; o.roca(38 * o.k, 24 * o.k, 1 * o.k, .2);
  o.pon('ctorre', -s * 11 * o.k, -1, { w: R, h: o.v(17), base: 'Escalonada', remate: 'Almenas voladas', ventanas: 'Ojivas', puerta: true }); o.pon('cpalacio', -s * 4.2 * o.k, 0, { w: 9 * o.k, d: 7 * o.k, h: h * 1.25, tejado: 'Almenas', ventanas: 'Ojivas', puerta: true, chimenea: false });
  o.pon('cpuerta', s * 4.2 * o.k, 0, { w: 8.4 * o.k, h: h * 1.1, d: 1.8, torres: 'Octogonales', remate: 'Almenas', hoja: 'Abierta' }); o.pon('cpalacio', s * 11.8 * o.k, .4, { w: 7.6 * o.k, d: 6 * o.k, h: h * .85, tejado: 'Almenas', ventanas: 'Ojivas', chimenea: false }); o.pon('ctorre', s * 16 * o.k, 1, { w: 4.4 * o.k, h: h * 1.35, base: 'Talud', remate: 'Almenas voladas', ventanas: 'Saeteras' });
  const y = 9.5 * o.k; o.pon('ctorre', s * 10 * o.k, y, { w: 5.4 * o.k, h: h * 1.5, base: 'Talud', remate: 'Ruina', ventanas: 'Saeteras' }); o.muro([s > 0 ? 8.5 * o.k : 13 * o.k, y], [s > 0 ? -13 * o.k : -8.5 * o.k, y], { h: h * .8, d: 1.4, remate: 'Ruina', ventanas: 'Sin ventanas' }); o.muro([-s * 12.6 * o.k, s > 0 ? y : 1], [-s * 12.6 * o.k, s > 0 ? 1 : y], { h: h * .7, d: 1.4, remate: 'Ruina', ventanas: 'Sin ventanas' });
  for (const [x, q] of [[-2, 6.5], [7, 6], [1, -5.6], [14, -5]]) o.pon('cescombros', s * x * o.k, q * o.k, { w: o.v(4, .3), d: o.v(3, .3), h: o.v(.9, .3) }, Math.floor(o.r() * 360));
}

/** Rehace las piezas de un castillo según su estilo, tamaño, detalle y semilla. */
export function construir(C, newId) {
  let q = (C.semilla * 48271 + 11) % 2147483647; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) r();
  const o = new Plano(TAMANOS[C.tam], C.det, r); o.lado = r() < .5 ? -1 : 1; o.f = Math.floor(r() * 4); ESTILOS[C.estilo].plano(o);
  const L = o.L.map(it => { const n = normalizeItem({ ...it, m: vestir(C, it.type) }, newId()); n.z = it.z; return n; }); if (C.dentro !== 'Macizo') vaciar(despejar(L, (it, cambio) => mover(L, it, cambio)));
  return C.dentro === 'Con muebles' ? [...L, ...amueblar(L, newId, r, MAX_CASTILLO - 20 - L.length)] : L;
}
/** Cambia el estilo: materiales, suelo y desgaste propios. */
export function vestirEstilo(C, estilo) { const E = ESTILOS[estilo]; C.estilo = estilo; C.m = materiales(estilo, C.acabado); C.suelo = E.suelo; C.wear = { edad: E.wear[0], musgo: E.wear[1] }; return C; }
/** Hueco para una pieza nueva: al lado de la marcada, o delante del castillo. */
export function colocar(C, it, ref) {
  const [w, d] = itemSize(it); if (ref) { it.x = ref.x + (itemSize(ref)[0] + w) / 2; it.y = ref.y; it.rot = it.rot || 0; it.z = apoyo(C.items, it.x, it.y, it); return; }
  let y = 0; for (const o of C.items) y = Math.min(y, o.y - Math.max(...itemSize(o).slice(0, 2)) / 2); it.x = 0; it.y = C.items.length ? y - d / 2 - 1 : 0; it.z = apoyo(C.items, it.x, it.y, it);
}
