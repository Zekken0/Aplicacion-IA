// Lo que se enciende y se apaga: lámparas, fuegos, pantallas y neones. Sin three.js.
// Cada sólido que brilla lleva `lz`: { t tipo, p de dónde sale la luz, on, c color, f fuerza, v dibujo de la pantalla, oc si apagado no se ve }.

const L = 'lampara', F = 'fuego', P = 'pantalla', N = 'neon', C = 'calor';
/** tipo: color de la luz, fuerza respecto a una lámpara y alcance en metros. */
export const TIPOS = { lampara: ['#ffd6a0', 1, 5], fuego: ['#ff9d50', 1, 4.5], pantalla: ['#8fb8ff', .35, 3], neon: [null, .6, 4], calor: [null, .3, 2.5] };
const alto = (p, d) => [0, 0, d.light(p)], cara = (z, sale = .2) => p => [0, -p.d / 2 - sale, p.h * z];
/** objeto: [tipo, partes que brillan, de dónde sale la luz, otras cosas] */
const LUZ = {
  lampara: [L, ['pantalla'], alto], sobremesa: [L, ['pantalla'], alto], flexo: [L, ['bombilla'], alto], colgante: [L, ['bombilla'], alto], aranalamp: [L, ['bombilla'], alto], plafon: [L, ['difusor'], alto], aplique: [L, ['pantalla'], alto],
  ventiladortecho: [L, ['luz'], alto], farola: [L, ['luz'], alto], navidad: [L, ['estrella'], alto, { f: .5 }],
  velas: [F, ['llama'], p => [0, 0, p.h * 1.1], { f: .4 }], candelabro: [F, ['luz'], alto], antorcha: [F, ['fuego'], alto], chimenea: [F, ['fuego'], alto], hogar: [F, ['fuego'], alto], hoguera: [F, ['llama'], p => [0, 0, p.h]],
  televisor: [P, ['pantalla'], cara(.55), { v: 'tele' }], televisorpared: [P, ['pantalla'], cara(.5), { v: 'tele' }], televisorantiguo: [P, ['pantalla'], cara(.45)], portero: [P, ['pantalla'], cara(.6, .1), { f: .1 }],
  ordenador: [P, ['pantalla'], cara(.6, 0), { v: 'pc', f: .25 }], portatil: [P, ['pantalla'], cara(.6, -.15), { v: 'pc', f: .2 }],
  panelpared: [N, ['luces'], cara(.5), { f: .3 }], consola: [N, ['luces'], alto, { oc: ['holograma'] }], columnaluz: [N, ['luces'], alto], generador: [N, ['nucleo'], alto], parabolica: [N, ['luz'], null],
  calefactor: [C, ['resistencia'], cara(.5, .1)],
};
/** Para las luces que se definen en otro archivo. */
export const registra = (id, r) => { LUZ[id] = r; };
/** ¿Se puede encender? */
export const seEnciende = it => it.parts ? it.parts.some(seEnciende) : Object.hasOwn(LUZ, it.type);
/** Las pantallas y el calefactor vienen apagados; lo demás, encendido. */
const deSerie = type => ![P, C].includes(LUZ[type][0]);
/** Lámparas, fuegos y neones; las pantallas y el calefactor no cuentan para saber si hay luz. */
export const esLampara = it => it.parts ? it.parts.some(esLampara) : Object.hasOwn(LUZ, it.type) && deSerie(it.type);
/** Las que maneja un interruptor de pared: lámparas y neones, no fuegos ni pantallas. */
export const vaConInterruptor = it => it.parts ? it.parts.some(vaConInterruptor) : Object.hasOwn(LUZ, it.type) && [L, N].includes(LUZ[it.type][0]) && it.type !== 'navidad';
export const encendido = it => it.parts ? it.parts.some(q => seEnciende(q) && encendido(q)) : it.on ?? deSerie(it.type);
/** Copia del objeto encendida o apagada. */
export function pon(it, on) {
  if (it.parts) { const q = Object.create(Object.getPrototypeOf(it), Object.getOwnPropertyDescriptors(it)); q.parts = it.parts.map(i => seEnciende(i) ? pon(i, on) : i); return q; }
  const { on: _, ...q } = it; return on === deSerie(it.type) ? q : { ...q, on };
}
export const normalizaLuz = (out, raw) => { if (typeof raw.on === 'boolean' && Object.hasOwn(LUZ, out.type) && raw.on !== deSerie(out.type)) out.on = raw.on; };
function luz(it, def) {
  const [t, partes, sitio, o = {}] = LUZ[it.type], [c, f, a] = TIPOS[t], p = sitio ? sitio(it.p, def) : [0, 0, 0];
  const mio = o.tinte && it.m[partes[0]]?.color; return { t, p, on: encendido(it), c: mio && !['#fff1d6', '#ffffff'].includes(mio) ? mio : c || it.m[partes[0]].color, f: sitio ? o.f ?? f : 0, a, ...(o.v && { v: o.v }) };
}
/** Apunta en los sólidos que brillan de quién son. */
export function conLuz(out, it, def) {
  if (!Object.hasOwn(LUZ, it.type)) return out; const [t, partes, , o = {}] = LUZ[it.type], z = { ...luz(it, def), ...(it.tv && { tv: it.tv }) }, oculta = { ...z, oc: true };
  for (const k of [...partes, ...(t === P ? ['imagen'] : [])]) if (out[k]) out[k] = out[k].map(s => ({ ...s, lz: t === F ? oculta : z, ...(z.v && k !== 'imagen' && !it.m[k].t && { fit: [0, 2] }) }));
  for (const k of o.oc || []) if (out[k]) out[k] = out[k].map(s => ({ ...s, lz: oculta })); return out;
}
/** Sólidos separados por lo que brillan: [[sólidos, lz o null]]. */
export function porLuz(solids) {
  if (!solids.some(s => s.lz)) return [[solids, null]]; const by = new Map(); for (const s of solids) { const k = s.lz ? `${s.lz.t}${s.lz.on}${s.lz.v || ''}` : ''; by.has(k) ? by.get(k)[0].push(s) : by.set(k, [[s], s.lz || null]); } return [...by.values()];
}
/** Puntos de luz de un objeto, en su sitio: { x, y, z, c, f, a, on }. */
export function focos(it, DEF) {
  const L = it.parts ? it.parts.flatMap(q => focos(q, DEF)) : Object.hasOwn(LUZ, it.type) ? [luz(it, DEF[it.type])].map(({ p, ...q }) => ({ ...q, x: p[0], y: p[1], z: p[2] })) : [], a = it.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return L.map(q => ({ ...q, x: it.x + q.x * c - q.y * s, y: it.y + q.x * s + q.y * c, z: it.z + q.z }));
}
/** Solo los que alumbran ahora, primero los más fuertes. */
export const alumbran = (items, DEF) => items.flatMap(i => focos(i, DEF)).filter(q => q.on && q.f).sort((a, b) => b.f - a.f);
/** En el paquete de Godot todo se dibuja encendido y el guion lo apaga. */
export const JUEGO = { vivo: false, godot: false };
