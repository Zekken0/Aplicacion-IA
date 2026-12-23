// Generador de casas: la misma semilla y las mismas opciones dan siempre la misma casa.
import { DEF, normalizeItem, itemSize } from './catalog.js';
import { clampToRoom, halfExtent, overlaps, settle, wallLength, findSpot, normalizeRoom, STYLES } from './room.js';
import { normalizeProject, settleAll } from './project.js';
import { connect, neighbours, yardSpot, viewRoom, hitsHouse, normalizeHouse, fitPlot, levels, DECOS, ZONES } from './house.js';

const c = (id, color) => color ? { id, color } : { id }, V = '#6b4a32';
/** Cada estilo: tejado, materiales y adornos (`house`), carpintería, interior, mobiliario y jardín. */
export const EPOCAS = {
  Medieval: {
    wear: { edad: 1, musgo: 1, dentro: true },
    house: { roof: { tipo: 'Dos aguas', pitch: 50, alero: .45, bajo: 'Tejado' }, deco: { tipo: DECOS[1], zona: ZONES[1] }, ground: 'Tierra', fence: { tipo: 'Troncos', h: 1.05 }, m: { fachada: c('estuco', '#e8dabb'), bajo: c('piedra', '#a89f90'), zocalo: c('piedra', '#8b8478'), marcos: c('nogal', '#4a3425'), adorno: c('nogal', '#4a3425'), terreno: c('cesped', '#7d9450') } },
    alt: [{ tejado: c('teja', '#8f4a36') }, { tejado: c('pizarra', '#5b5a58') }, { tejado: c('paja') }, { tejado: c('teja', '#6e4636'), fachada: c('estuco', '#d8c39a') }, { tejado: c('pizarra', '#4a4643'), fachada: c('estuco', '#efe6d2') }],
    win: ['Emplomada', 'Cuarterones'], door: ['Tablones', 1.15], inner: 'Tablones', ww: 1, h: 2.5, wall: ['#e6d9bf', '#dccbaa', '#e9dfca'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: { Salón: ['hogar', 'mesalarga+', 'bancotosco', 'barril', 'cofre', 'estandarte', 'antorcha', 'candelabro'], Cocina: ['hogar', 'mesalarga+', 'barril', 'barril', 'cajon', 'antorcha'], Dormitorio: ['camadosel', 'cofre', 'silla', 'antorcha', 'estandarte'], Taller: ['mesalarga', 'bancotosco', 'cajon', 'cajon', 'barril', 'paja', 'antorcha'], Baño: ['cofre', 'barril', 'cajon', 'antorcha'], Vestíbulo: ['cofre', 'antorcha'] },
    yard: ['pozo', 'carro', 'arbol', 'barril', 'barril', 'cajon', 'paja', 'paja', 'arbol', 'letrero', 'huerto', 'arbusto'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('piedra') }], path: c('piedra', '#8f887b'),
  },
  Rústico: {
    wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 38, alero: .6, bajo: 'Tejado' }, deco: { tipo: DECOS[3], zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Estacas', h: .95 }, m: { fachada: c('tablilla', '#94683f'), zocalo: c('piedra'), marcos: c('pino', '#caa471'), adorno: c('nogal', '#93663f'), valla: c('pino', '#a87d50'), postes: c('pino', '#a87d50') } },
    alt: [{ tejado: c('pizarra', '#4f5a55') }, { tejado: c('teja', '#8c4a38') }, { tejado: c('tablilla', '#5d5145') }], win: ['Cuarterones', 'Normal'], door: ['Tablones', 1.05], inner: 'Interior', ww: 1.3, h: 2.5, shutters: ['#5b7a5a', '#7b3a2e', '#40606e'], wall: ['#d8b98f', '#e9dcc0', '#cfa77b'], floor: ['roble', 'nogal'], wood: c('pino'),
    rooms: { Salón: ['hogar', 'sofa', 'mesacentro+', 'estanteria', 'lamparapie', 'planta'], Cocina: ['nevera', 'cocina', 'fregadero', 'mesalarga+', 'barril'], Dormitorio: ['cama', 'mesita', 'armario', 'alfombra+'], Taller: ['escritorio', 'estanteria', 'cajon', 'cofre'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['zapatero', 'planta'] },
    yard: ['pinoarbol', 'pinoarbol', 'bancojardin', 'huerto', 'arbusto', 'rocas', 'pinoarbol', 'mesapicnic', 'casetaperro'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('hormigon') }], path: c('piedra'),
  },
  Moderno: {
    house: { roof: { tipo: 'Plano', bajo: 'Terraza' }, deco: { tipo: DECOS[0] }, ground: 'Césped', fence: { tipo: 'Listones', h: 1.3 }, m: { fachada: c('estuco', '#f1efe9'), zocalo: c('hormigon'), marcos: c('negro'), valla: c('nogal'), postes: c('negro') } },
    alt: [{ bajo: c('tablilla', '#9a6b45') }, { bajo: c('hormigon') }, { bajo: c('piedra', '#8d8a86') }, { bajo: c('ladrillo', '#8c4f3b') }], win: ['Ventanal', 'Ventanal', 'Franja'], door: ['Principal', 1.2, '#2e3234'], inner: 'Interior', ww: 2.4, h: 2.8, wall: ['#f0ede6', '#e4e2dc', '#dfe3e0'], floor: ['roble', 'hormigon'],
    rooms: { Salón: ['muebletv', 'sofa', 'mesacentro+', 'estanteria', 'lamparapie', 'planta'], Cocina: ['nevera', 'cocina', 'fregadero', 'isla+'], Dormitorio: ['cama', 'mesita', 'armario', 'alfombra+'], Taller: ['escritorio', 'sillaoficina', 'estanteria'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['zapatero', 'planta'] },
    yard: ['piscina', 'tumbona', 'tumbona', 'palmera', 'arbusto', 'macetero', 'macetero', 'coche', 'arbol'], chimney: ['panelsolar', null], path: c('hormigon', '#c9c6bf'),
  },
  Futurista: {
    house: { roof: { tipo: 'Plano', bajo: 'Terraza' }, deco: { tipo: DECOS[4], zona: ZONES[0] }, ground: 'Grava', fence: { tipo: 'Ninguna' }, m: { fachada: c('panel', '#e3e9ed'), zocalo: c('panel', '#39434c'), marcos: c('panel', '#39434c'), terreno: c('hormigon', '#8f989d') } },
    alt: [{ adorno: c('neon') }, { adorno: c('neon', '#ff4fc3'), fachada: c('panel', '#4a525c') }, { adorno: c('neon', '#5dffb0'), bajo: c('panel', '#59636c') }, { adorno: c('neon', '#ffb13d'), fachada: c('panel', '#d8d2c6') }], win: ['Franja', 'Ventanal'], door: ['Compuerta', 1.6], inner: 'Compuerta', ww: 2.6, h: 2.8, wall: ['#e8eef2', '#dbe4ea', '#cfd8de'], floor: ['hormigon', 'baldosa'],
    rooms: { Salón: ['mesaflotante+', 'sillonnucleo', 'sillonnucleo', 'panelpared', 'columnaluz', 'columnaluz'], Cocina: ['nevera', 'cocina', 'fregadero', 'mesaflotante+', 'columnaluz'], Dormitorio: ['capsula', 'contenedorcarga', 'panelpared', 'columnaluz'], Taller: ['consola', 'consola', 'sillonnucleo', 'contenedorcarga', 'panelpared'], Baño: ['inodoro', 'lavabo', 'columnaluz'], Vestíbulo: ['columnaluz', 'panelpared'] },
    yard: ['plataforma', 'deslizador', 'generador', 'parabolica', 'columnaluz', 'columnaluz', 'contenedorcarga', 'contenedorcarga', 'modulo'], chimney: ['antena', null], path: c('panel', '#59636c'),
  },
};
/** El estilo en femenino, para «casa …». */
export const nombre = e => e.toLowerCase().replace(/o$/, 'a');
export const TAMANOS = ['Pequeña', 'Mediana', 'Grande'];
export function random(seed) { let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0) || 1; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Coloca un objeto contra una pared libre, sin tapar puertas ni el hueco de la escalera. `+` en el tipo: hacia el centro. */
function place(r, view, type, id, R, wood) {
  const middle = type.endsWith('+'), t = middle ? type.slice(0, -1) : type, def = DEF[t]; if (!def) return null; const it = normalizeItem({ type: t }, id), { w, d } = r.room;
  if (wood && t === 'silla') for (const k in it.m) if (!def.slots.find(s => s.k === k)?.fixed && k !== 'asiento') it.m[k] = { ...it.m[k], ...wood };
  if (def.mount !== 'suelo') return findSpot(it, r.items, view) ? it : null;
  const zones = view.openings.filter(o => o.kind === 'puerta').map(o => { const s = o.wall === 'n' || o.wall === 's', q = .95, k = o.wall === 'n' || o.wall === 'e' ? 1 : -1; return s ? [o.pos - o.w / 2, k * (d / 2 - q / 2) - q / 2, o.pos + o.w / 2, k * (d / 2 - q / 2) + q / 2] : [k * (w / 2 - q / 2) - q / 2, o.pos - o.w / 2, k * (w / 2 - q / 2) + q / 2, o.pos + o.w / 2]; }).concat(view.voids || []);
  const free = () => { const [ex, ey] = halfExtent(it); if (ex > w / 2 - .02 || ey > d / 2 - .02) return false; return !r.items.some(o => overlaps(it, o)) && (def.flat || !zones.some(([a, b, e, f]) => it.x - ex < e && it.x + ex > a && it.y - ey < f && it.y + ey > b)); };
  if (middle) { for (const rot of w >= d ? [0, 90] : [90, 0]) for (const [x, y] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4], [.8, .3], [-.8, -.3]]) { Object.assign(it, { x, y, rot }); if (free()) return it; } return null; }
  const walls = ['n', 'e', 's', 'o'].map(s => [R(), s]).sort((a, b) => a[0] - b[0]).map(q => q[1]), high = itemSize(it)[2] > 1.2;
  for (const s of walls) {
    it.rot = { n: 0, e: 270, s: 180, o: 90 }[s]; const [ex, ey] = halfExtent(it), h = s === 'n' || s === 's', L = wallLength(r.room, s) / 2 - (h ? ex : ey) - .02; if (L < 0) continue;
    const from = R() > .5 ? 1 : -1; for (let k = 0; k <= 12; k++) { const u = from * (L - 2 * L * k / 12); it.x = h ? u : (s === 'e' ? 1 : -1) * (w / 2 - ex - .02); it.y = h ? (s === 'n' ? 1 : -1) * (d / 2 - ey - .02) : u; if (high && view.openings.some(o => o.wall === s && Math.abs(o.pos - u) < o.w / 2 + (h ? ex : ey))) continue; if (free()) { clampToRoom(it, r.room); return it; } }
  }
  return null;
}

/** Casa nueva: un vestíbulo que la atraviesa, con habitaciones a uno o a los dos lados, y a veces un ala baja. */
export function generate({ estilo = 'Medieval', tam = 'Mediana', plantas = 2, semilla = 1, muebles = true, estado = '' } = {}) {
  const E = EPOCAS[estilo], R = random(semilla), pick = L => L[Math.floor(R() * L.length)], span = (a, b) => Math.round((a + R() * (b - a)) * 20) / 20, G = .12, big = TAMANOS.indexOf(tam), N = Math.max(1, Math.min(3, plantas));
  const hallW = N > 1 ? 2.3 : 1.8, D = span(6.8, 7.8) + big * .7, sides = big ? [-1, 1] : [pick([-1, 1])], rooms = [], add = (name, level, x0, y0, x1, y1) => rooms.push({ name, level, x: (x0 + x1) / 2, y: (y0 + y1) / 2, room: { w: x1 - x0, d: y1 - y0, h: E.h, wall: pick(E.wall), floor: E.floor[0], openings: [] }, items: [] });
  const col = sides.map(s => { const w = span(3.6, 4.4) + big * .35, front = R() > .55 ? span(.6, 1.4) : 0, back = big === 2 && R() > .5 ? span(.6, 1.2) : 0; return { s, w, y0: -D / 2 + front, y1: D / 2 - back }; });
  const drop = N > 1 && big && R() > .5 ? pick([-1, 1]) : 0;
  for (let l = 0; l < N; l++) {
    add(l ? 'Distribuidor' : 'Vestíbulo', l, -hallW / 2, -D / 2, hallW / 2, D / 2);
    for (const q of col) {
      if (l && l === N - 1 && q.s === drop) continue; const a = q.s * (hallW / 2 + G), b = a + q.s * q.w, x0 = Math.min(a, b), x1 = Math.max(a, b), len = q.y1 - q.y0, cut = q.y0 + len * (.42 + R() * .16);
      const names = l ? ['Dormitorio', pick(['Dormitorio', 'Baño', 'Taller'])] : q === col[0] ? ['Salón', 'Cocina'] : [pick(['Taller', 'Dormitorio']), pick(['Dormitorio', 'Baño'])]; if (R() > .5) names.reverse();
      add(names[0], l, x0, q.y0, x1, cut - G / 2); add(names[1], l, x0, cut + G / 2, x1, q.y1);
    }
  }
  if (big === 2) { const q = pick(col), a = q.s * (hallW / 2 + G + q.w + G), b = a + q.s * span(3, 3.8), y0 = q.y0 + span(.5, 1.2); add('Taller', 0, Math.min(a, b), y0, Math.max(a, b), y0 + span(3.4, 4.2)); }
  for (const r of rooms) { const L = r.room, small = /Baño|Vest|Distr/.test(r.name); if (/Cocina|Baño/.test(r.name)) L.floor = E.floor[1]; else if (R() > .8) L.floor = pick(E.floor); const style = pick(E.win), post = E.shutters && style !== 'Franja' ? { postigos: true, color: E.shutters[semilla % E.shutters.length] } : {}; for (const w of 'nsoe') { const len = w === 'n' || w === 's' ? L.w : L.d; if (small && len > 4) continue; const ww = Math.min(E.ww * (small ? .75 : 1), len - .9, STYLES.ventana[style][1]); if (ww < .5) continue; const k = Math.max(1, Math.min(3, Math.floor(len / (ww + 1.5)))); for (let i = 0; i < k; i++) L.openings.push({ wall: w, kind: 'ventana', style, w: ww, pos: -len / 2 + len * (i + .5) / k, ...post }); } }
  const hall = rooms[0]; hall.room.openings = [{ wall: 's', kind: 'puerta', style: E.door[0], w: Math.min(E.door[1], hallW - .3), pos: 0, color: E.door[2] }, ...hall.room.openings.filter(o => o.wall === 'n')];
  const house = structuredClone(E.house); Object.assign(house.m, pick(E.alt)); house.wear = estado === '' ? E.wear : { edad: +estado, musgo: estilo === 'Moderno' || estilo === 'Futurista' ? Math.max(0, estado - 1) : +estado, dentro: +estado > 0 }; if (house.deco.zona === ZONES[1] && N === 1) delete house.m.bajo;
  house.roof.pitch = (house.roof.pitch || 30) + Math.round((R() - .5) * 8); if (estilo === 'Medieval' && R() > .8) house.roof.tipo = 'Cuatro aguas';
  const wide = Math.max(...rooms.map(r => Math.max(Math.abs(r.x - r.room.w / 2), Math.abs(r.x + r.room.w / 2)))); house.plot = { w: Math.round(2 * wide + 10 + big * 2), d: Math.round(D + 12 + big) }; house.fence.gates = [{ side: 's', pos: 0, tipo: 'Puerta', w: 1.5 }];
  const p = normalizeProject({ name: `Casa ${nombre(estilo)} ${semilla}`, rooms, house, active: 1 }); let id = 1;
  for (const r of p.rooms) { connect(p, r); for (const o of r.room.openings) if (o.kind === 'puerta' && o.style === 'Interior') Object.assign(o, { style: E.inner, w: E.inner === 'Compuerta' ? 1.1 : .9, color: E.inner === 'Tablones' ? V : E.inner === 'Compuerta' ? '#aeb9c0' : o.color }); }
  // escaleras: en extremos alternos del vestíbulo para que no se pisen entre plantas
  for (let l = 0; l < N - 1; l++) { const h = p.rooms.find(r => r.level === l && r.x === 0), s = normalizeItem({ type: 'escaleracasa', p: { forma: 'Caracol', w: .88 }, y: (l % 2 ? -1 : 1) * 99, rot: l % 2 ? 0 : 180, ...(E.wood ? { m: { peldanos: E.wood, estructura: E.wood } } : {}) }, id++); if (l % 2) s.rot = 0; h.items.push(s); settle(h); }
  if (muebles) for (const r of p.rooms) { const view = viewRoom(p, r), k = r.name === 'Distribuidor' ? 'Vestíbulo' : r.name; for (const t of E.rooms[k] || []) { const it = place(r, view, t, id, R, E.wood); if (it) { r.items.push(it); id++; } } settle(r); }
  // jardín: camino hasta la puerta, chimenea o antena y lo propio del estilo
  const south = Math.min(...p.rooms.filter(r => !r.level).map(r => r.y - r.room.d / 2)) - .22, len = p.house.plot.d / 2 + south - .35, put = raw => { const it = normalizeItem(raw, id); if (!it) return null; id++; return it; }, clash = q => p.yard.some(o => o !== q && overlaps(q, o));
  if (len > .8) p.yard.push(put({ type: 'camino', x: 0, y: south - .45 - (len - .45) / 2, p: { w: 1.4, d: len - .45, ...(estilo === 'Futurista' ? { tipo: 'Continuo' } : {}) }, m: { losas: E.path } })); p.yard.push(put({ type: 'escalones', x: 0, y: south - .24, p: { w: 1.7, d: .45 }, m: { escalones: E.path } }));
  if (E.chimney) { const it = put({ type: E.chimney[0], ...(E.chimney[1] ? { m: E.chimney[1] } : {}), ...(E.chimney[0] === 'chimeneatejado' ? { p: { h: 2.2 } } : {}) }); if (it && yardSpot(p, it, clash)) p.yard.push(it); }
  const { w: pw, d: pd } = p.house.plot; for (const t of E.yard) { const it = put({ type: t, rot: ['arbol', 'pinoarbol', 'palmera', 'barril'].includes(t) ? Math.floor(R() * 360) : pick([0, 90, 180, 270]) }); if (!it) continue; let ok = false; const [ex, ey] = halfExtent(it); for (let k = 0; k < 60 && !ok; k++) { it.x = (R() - .5) * (pw - 2 * ex - 1.2); it.y = (R() - .5) * (pd - 2 * ey - 1.2); ok = pw > 2 * ex + 1.2 && Math.abs(it.x) + 0 > ex + .8 | it.y > 0 && !hitsAny(p, it, ex, ey) && !clash(it); } if (ok) p.yard.push(it); }
  settleAll(p); return JSON.parse(JSON.stringify(p));
}
const hitsAny = (p, it, ex, ey) => hitsHouse(p, it) || p.rooms.some(r => !r.level && Math.abs(it.x - r.x) < ex + r.room.w / 2 + .5 && Math.abs(it.y - r.y) < ey + r.room.d / 2 + .5);

/** Viste una casa ya hecha con otro estilo: tejado, materiales, adornos, carpintería y paredes. No toca plano ni muebles. */
export function restyle(raw, estilo) {
  const E = EPOCAS[estilo], p = normalizeProject(raw), old = p.house, many = levels(p) > 1, house = structuredClone(E.house); Object.assign(house.m, E.alt[0]); if (!many && house.deco.zona === ZONES[1]) delete house.m.bajo;
  p.house = normalizeHouse({ ...house, wear: old.wear, plot: old.plot, fence: { ...old.fence, ...house.fence } }); let k = 0;
  for (const r of p.rooms) { r.room.wall = E.wall[k++ % E.wall.length]; delete r.room.wallT; r.room.openings = r.room.openings.map(o => o.kind === 'ventana' ? { ...o, style: E.win[0], w: Math.min(o.w, STYLES.ventana[E.win[0]][1]), postigos: !!E.shutters, color: E.shutters?.[0] } : ['Garaje', 'Cristalera', 'Hueco sin puerta'].includes(o.style) ? o : outside(p, r, o) ? { ...o, style: E.door[0], w: Math.max(o.w, 1), color: E.door[2] } : { ...o, style: E.inner, color: E.inner === 'Tablones' ? V : undefined }); r.room = normalizeRoom(r.room); }
  fitPlot(p); return JSON.parse(JSON.stringify(p));
}
const outside = (p, r, o) => !neighbours(p, r, o.wall).some(q => q.a < o.pos && q.b > o.pos);
