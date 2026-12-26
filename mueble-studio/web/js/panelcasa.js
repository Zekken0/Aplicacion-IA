// Paneles del modo Casa: construir habitaciones y plantas, tejado, fachada, terreno y cercado.
import { ponEscalera, llegada } from './paso.js';
import { ponInterruptores, esInterruptor } from './interruptores.js';
import { vaConInterruptor } from './luces.js';
import { houseColliders } from './juego.js';
import { vestida } from './escaleras.js';
import { normalizeItem, itemSize } from './catalog.js';
import { MATERIAL } from './materials.js';
import { normalizeRoom, findSpot, settle, overlaps } from './room.js';
import { normalizeHouse, ROOFS, LOWS, GROUNDS, SIDES, DECOS, ZONES, MAX_LEVELS, levels, placeRoom, connect, fitPlot, resizeRoom, hitsHouse, yardSpot, despeja, HASTIALES } from './house.js';
import { GRADOS } from './ruina.js';
import { FENCES } from './exterior.js';
import { ESTADOS, MUSGOS } from './superficies.js';
import { ROOMS } from './presets.js';
import { PORTADAS, tarjeta } from './portadas.js';
import { abrirSeccion } from './paleta.js';
import { EPOCAS, TAMANOS, nombre, generate, restyle } from './generador.js';

export const levelName = l => l ? `Planta ${l}` : 'Planta baja';
/** ui: utilidades y acciones de app.js. */
export function housePanels(ui) {
  const { $, el, studio, numField, selField, boolField, colorSelect, matGroups, note, commit } = ui, P = () => ui.project(), m = (min, max, step = .05) => ({ min, max, step, unit: 'cm' });
  const upd = (f, again) => { const p = P(); f(p.house); p.house = normalizeHouse(p.house); fitPlot(p); studio.refresh(); if (again) draw(); };
  const button = (t, onclick, more = {}) => el('button', { onclick, ...more }, t);

  // ------------------------------------------------------------ construir
  function addRoom(k) {
    const p = P(), src = ROOMS[k]; if (p.rooms.length >= 40) return note('La casa ya tiene 40 habitaciones', false, 3000);
    const level = studio.level ?? 0, same = p.rooms.filter(r => r.level === level), n = p.rooms.filter(r => r.name.startsWith(k === 'Vacía' ? 'Habitación' : k)).length;
    const r = { id: p.rooms.length + 1, name: (k === 'Vacía' ? 'Habitación' : k) + (n ? ` ${n + 1}` : ''), level, x: 0, y: 0, room: normalizeRoom(structuredClone(src.room)), items: [] };
    if (same.length) r.room.h = same[0].room.h; r.items = src.items.map(i => normalizeItem(i, ui.newId())).filter(Boolean);
    if (r.room.openings.length > 1 || k !== 'Recibidor' && k !== 'Garaje') r.room.openings = r.room.openings.filter(o => o.kind === 'ventana'); // las puertas se abren hacia las vecinas
    p.rooms.push(r); placeRoom(p, r); connect(p, r); settle(r); fitPlot(p); clearYard(p); studio.level = level; studio.setProject(p); ui.pickRoom(r.id); studio.frameView(true); commit();
  }
  /** Aparta lo del jardín que haya quedado bajo una habitación nueva. */
  function clearYard(p) { for (const i of p.yard) if (hitsHouse(p, i)) yardSpot(p, i, q => p.yard.some(o => o !== q && overlaps(q, o))); }
  /** Planta nueva con las mismas habitaciones que la de abajo, vacías, y una escalera para subir. */
  function addLevel() {
    const p = P(), l = levels(p); if (l >= MAX_LEVELS) return note(`Máximo ${MAX_LEVELS} plantas`, false, 3000); const below = p.rooms.filter(r => r.level === l - 1); let k = 0, up = true;
    if (p.rooms.length + below.length > 40) return note('La casa ya tiene demasiadas habitaciones', false, 3000);
    if (!below.some(r => !/garaje/i.test(r.name) && r.items.some(i => i.type === 'escaleracasa'))) up = stairs([...below].filter(r => !/garaje/i.test(r.name) || below.length === 1).sort((a, b) => b.room.w * b.room.d - a.room.w * a.room.d));
    const fresh = below.filter(r => !/garaje/i.test(r.name)); if (!fresh.length) fresh.push(below[0]);
    for (const b of fresh) { const r = { id: p.rooms.length + 1, name: `Habitación ${l}.${++k}`, level: l, x: b.x, y: b.y, room: normalizeRoom({ w: b.room.w, d: b.room.d, h: b.room.h, wall: '#e9e2d6', floor: 'roble', openings: b.room.openings.map(o => o.kind === 'ventana' ? { wall: o.wall, kind: o.kind, pos: o.pos, w: Math.min(o.w, 1.6) } : o.style === 'Interior' || o.style === 'Hueco sin puerta' ? { wall: o.wall, kind: o.kind, pos: o.pos, w: o.w, style: 'Interior' } : null).filter(Boolean) }), items: [] }; p.rooms.push(r); }
    studio.level = l; studio.setProject(p); ui.drawAll(); studio.frameView(true); commit(); note(up ? 'Planta añadida, con escalera para subir' : 'Planta añadida. No cabía una escalera: haz sitio en una habitación de abajo', up, 4500);
  }
  /** Pone una escalera en la primera habitación donde quepa y se pueda usar. */
  function stairs(rooms) {
    const p = P(); for (const r of rooms) { const it = ponEscalera(p, r, { formas: ['Recta', 'Dos tramos', 'En L compensada', 'En L', 'Caracol'], id: ui.newId(), base: { d: 2.1, w: .9 }, m: vestida('Clásica') }); if (it) { settle(r); return r; } }
    return null;
  }
  /** Un interruptor junto a la puerta de cada habitación con lámparas. */
  function addInterruptores() {
    const p = P(), faltan = p.rooms.filter(r => !r.items.some(esInterruptor) && r.items.some(vaConInterruptor)).length, n = ponInterruptores(p, ui.newId); if (n) { studio.setProject(p); ui.drawAll(); commit(); }
    note(n ? `${n === 1 ? 'Un interruptor puesto' : `${n} interruptores puestos`} junto a las puertas${n < faltan ? `. En ${faltan - n} no había sitio` : ''}. Pasea por la casa para probarlos` : faltan ? 'No hay sitio libre junto a las puertas' : 'No hace falta: las habitaciones con lámparas ya tienen, y las demás no tienen qué encender', !!n || !faltan, 5000);
  }
  function addStairs() {
    const p = P(), l = studio.level ?? 0, sel = studio.picked(), r = stairs(sel ? [sel] : p.rooms.filter(q => q.level === l).sort((a, b) => b.room.w * b.room.d - a.room.w * a.room.d));
    if (!r) return note('No hay hueco para la escalera: haz sitio en la habitación', false, 4000); const id = r.items.at(-1).id; ui.openRoom(r.id, id); commit();
    note(r.level < levels(p) - 1 ? 'Escalera puesta: el hueco de arriba se abre solo' : 'Escalera puesta. Añade otra planta en el modo Casa para que lleve a algún sitio', true, 5000);
  }
  function removeRoom(r = studio.picked()) {
    const p = P(); if (!r) return; if (p.rooms.length < 2) return note('La casa necesita al menos una habitación', false, 3000);
    const raw = JSON.parse(JSON.stringify(p)); raw.rooms.splice(p.rooms.indexOf(r), 1); raw.active = 1; ui.replace(raw); commit();
  }
  // ------------------------------------------------------------ generador y estilos
  const G = { estilo: 'Medieval', tam: 'Mediana', plantas: 2, estado: '', semilla: 1 + Math.floor(Math.random() * 9999) }, seed = el('input', { type: 'number', id: 'g-semilla', min: 1, max: 999999, value: G.semilla });
  const choose = (id, label, opts, k) => { const s = el('select', { id }, ...opts.map(([v, t]) => el('option', { value: v }, t))); s.value = G[k]; s.onchange = () => { G[k] = k === 'plantas' ? +s.value : s.value; }; return el('div', { className: 'campo lin' }, el('label', { htmlFor: id }, label), s); };
  const make = next => { G.semilla = next ? 1 + Math.floor(Math.random() * 9999) : Math.min(999999, Math.max(1, Math.round(+seed.value) || 1)); seed.value = G.semilla; ui.fresh(generate(G)); note(`${EPOCAS[G.estilo].grupo ? G.estilo : `Casa ${nombre(G.estilo)}`}, con semilla ${G.semilla}. La anterior vuelve con Deshacer`, true, 4000); };
  const estilos = el('div', { id: 'g-estilos' }), pinta = () => estilos.replaceChildren(...[['Casas', 'casa'], ['De montaña', 'montana'], ['De bosque', 'bosque'], ['Abandonadas y en ruinas', 'ruina']].flatMap(([t, g]) => [el('h3', {}, t), el('div', { className: 'cartas' }, ...PORTADAS.filter(p => p.grupo === g && !p.fija).map(p => tarjeta(p, () => estilo(p.id), G.estilo === p.id)))]));
  /** Marca un estilo, con el tamaño y las plantas que le van. */
  function estilo(k) { G.estilo = k; const E = EPOCAS[k]; if (E.plantas) { G.plantas = E.plantas; G.tam = E.tam || 'Mediana'; } const a = $('g-plantas'), b = $('g-tam'); if (a) { a.value = G.plantas; b.value = G.tam; } pinta(); }
  pinta();
  const gen = el('details', { id: 'generador', className: 'tex', open: true }, el('summary', {}, 'Generar una casa'), estilos, choose('g-tam', 'Tamaño', TAMANOS.map(k => [k, k]), 'tam'), choose('g-plantas', 'Plantas', [[1, '1'], [2, '2'], [3, '3']], 'plantas'), choose('g-estado', 'Estado', [['', 'Del estilo'], ...ESTADOS.map((n, i) => [String(i), n])], 'estado'),
    el('div', { className: 'campo' }, el('label', { htmlFor: 'g-semilla' }, 'Semilla'), el('span', { className: 'n' }, seed)), el('div', { className: 'fila' }, button('Generar otra', () => make(true), { className: 'pri' }), button('Usar semilla', () => make(false), { title: 'La misma semilla da siempre la misma casa' })),
    el('div', { className: 'fila' }, button('Aplicar el estilo a mi casa', () => { ui.fresh(restyle(P(), G.estilo)); note(`Estilo ${G.estilo.toLowerCase()} aplicado`, true, 3000); }, { title: 'Conserva el plano y los muebles' })));
  const build = el('div', { id: 'construir' }, gen, el('h2', {}, 'Añadir habitación'), el('div', { className: 'chips' }, ...Object.keys(ROOMS).map(k => button(k, () => addRoom(k)))),
    el('h2', {}, 'Añadir a la casa'), el('div', { className: 'chips' }, button('Escalera', addStairs), button('Interruptores', addInterruptores, { title: 'Uno en cada habitación con lámparas, junto a la puerta' }), button('Planta', addLevel), button('Chimenea', () => ui.add({ type: 'chimeneatejado' })), button('Placas solares', () => ui.add({ type: 'panelsolar' })), button('Porche', () => ui.add({ type: 'porche' })), button('Cerca', () => { upd(h => { if (h.fence.tipo === 'Ninguna') h.fence.tipo = 'Estacas'; delete h.m.valla; delete h.m.postes; }); ui.show('sala'); abrirSeccion('Cerca'); draw(); $('c-cerca').scrollIntoView({ block: 'start' }); commit(); })));

  // ------------------------------------------------------------ ajustes
  const mat = (k, label, kind) => { const v = P().house.m[k]; return colorSelect('c-' + k, label, matGroups, v.id, v.color, id => { upd(h => { h.m[k] = h.m[k].t ? { ...h.m[k], id } : { id, color: MATERIAL[id].color }; }); return P().house.m[k].color; }, c => upd(h => { h.m[k] = { ...h.m[k], color: c }; }), { get: () => P().house.m[k].t, redraw: draw, kind, size: 1, set: t => upd(h => { const q = h.m[k]; h.m[k] = t ? { ...q, color: q.t ? q.color : '#ffffff', t } : { id: q.id, color: MATERIAL[q.id].color }; }) }); };
  function roomBox(r) {
    const p = P(), name = el('input', { type: 'text', id: 'c-nombre', value: r.name, maxLength: 40, ariaLabel: 'Nombre de la habitación' }); name.oninput = () => { r.name = name.value; }; name.onchange = () => { r.name = name.value.trim() || 'Habitación'; ui.drawList(); commit(); };
    const size = (k, side) => v => { resizeRoom(r, side, v - r.room[k]); r.room = normalizeRoom(r.room); fitPlot(p); studio.refresh(); };
    return [el('div', { className: 'tit' }, name), el('button', { className: 'pri', style: 'width:100%;margin-top:12px;min-height:40px', onclick: () => ui.openRoom(r.id) }, 'Abrir y amueblar'),
      numField('c-w', 'Ancho', m(1, 14), r.room.w, size('w', 'e')), numField('c-d', 'Fondo', m(1, 14), r.room.d, size('d', 'n')),
      selField('c-planta', 'Planta', Array.from({ length: Math.min(MAX_LEVELS, levels(p) + 1) }, (_, l) => [l, l === levels(p) ? 'Planta nueva' : levelName(l)]), r.level, v => { const raw = JSON.parse(JSON.stringify(p)); raw.rooms[r.id - 1].level = +v; studio.level = +v; ui.replace(raw, r.id); }),
      el('div', { className: 'fila' }, button('Abrir puertas a las vecinas', () => { connect(p, r); studio.refresh(); commit(); }), button('Duplicar', () => { const q = JSON.parse(JSON.stringify(r)); q.id = p.rooms.length + 1; q.name = `${r.name} (copia)`.slice(0, 40); q.items = q.items.map(i => normalizeItem(i, ui.newId())); p.rooms.push(q); placeRoom(p, q); fitPlot(p); clearYard(p); studio.setProject(p); ui.pickRoom(q.id); commit(); }), button('Eliminar', () => removeRoom(r)))];
  }
  /** Quita lo que se quedaría en el aire y vuelve a dibujar. Deshacer lo devuelve. */
  function romper() { const n = q => q.yard.length + q.rooms.reduce((s, r) => s + r.items.length, 0), a = n(P()); despeja(P()); const k = a - n(P()); studio.setProject(P()); ui.drawAll(); if (k) note(`${k === 1 ? 'Se ha quitado un objeto que quedaba' : `Se han quitado ${k} objetos que quedaban`} en el aire. Deshacer lo devuelve`, true, 4000); }
  function draw() {
    const p = P(), h = p.house, f = h.fence, r = studio.picked(), many = levels(p) > 1, L = p.rooms.reduce((s, q) => s + q.room.w * q.room.d, 0);
    const gates = f.gates.map((g, i) => { const len = g.side === 's' || g.side === 'n' ? h.plot.w : h.plot.d, big = g.tipo === 'Portón', u = (fn, again) => upd(x => fn(x.fence.gates[i]), again); return el('div', { className: 'hueco' }, selField(`g${i}-t`, 'Tipo', [['Puerta', 'Puerta de paso'], ['Portón', 'Portón ancho']], g.tipo, v => u(q => { q.tipo = v; delete q.w; }, true)), selField(`g${i}-s`, 'Lado', Object.entries(SIDES), g.side, v => u(q => { q.side = v; }, true)),
      numField(`g${i}-p`, 'Posición', m(-len / 2 + 1, len / 2 - 1), g.pos, v => u(q => { q.pos = v; })), numField(`g${i}-w`, 'Ancho', m(.8, big ? 6 : 1.8), g.w, v => u(q => { q.w = v; })), button('Quitar', () => { upd(x => x.fence.gates.splice(i, 1), true); commit(); }, { className: 'quitar' })); });
    $('sala').replaceChildren(...(r ? roomBox(r) : [el('div', { className: 'tit' }, el('b', {}, 'Casa'), el('span', {}, `${L.toFixed(0)} m² · ${p.rooms.length} hab.`)), el('p', { className: 'vacio' }, 'Pulsa una habitación para cambiarla. Elige una planta para moverlas arrastrando; con doble clic se abre.')]),
      el('h2', {}, 'Tejado'), selField('c-forma-tejado', 'Forma', ROOFS, h.roof.tipo, v => upd(x => { x.roof.tipo = v; }, true)),
      ...(['Plano', 'Sin tejado'].includes(h.roof.tipo) ? [] : [numField('c-incl', 'Inclinación', { min: 5, max: 62, step: 1, unit: '°' }, h.roof.pitch, v => upd(x => { x.roof.pitch = v; })), numField('c-alero', 'Alero', m(0, 1.2), h.roof.alero, v => upd(x => { x.roof.alero = v; })), boolField('c-giro', 'Girar la cumbrera', h.roof.giro, v => upd(x => { x.roof.giro = v; }))]),
      ...(many ? [selField('c-bajo', 'Sobre plantas bajas', LOWS, h.roof.bajo, v => upd(x => { x.roof.bajo = v; }))] : []), mat('tejado', 'Material del tejado', 'pared'), ...(h.remates && !['Plano', 'Sin tejado'].includes(h.roof.tipo) ? [boolField('c-canalon', 'Canalones y bajantes', h.canalones, v => upd(x => { x.canalones = v; }, true)), ...(h.canalones ? [mat('canalon', 'Material de los canalones', 'metal')] : [])] : []),
      el('h2', {}, 'Fachada'), mat('fachada', 'Paredes de fuera', 'pared'), boolField('c-dosfach', 'Planta baja distinta', !!h.m.bajo, v => upd(x => { if (v) x.m.bajo = { id: 'piedra', color: MATERIAL.piedra.color }; else delete x.m.bajo; }, true)), ...(h.m.bajo ? [mat('bajo', 'Paredes de la planta baja', 'piedra')] : []), mat('zocalo', 'Zócalo', 'piedra'), mat('marcos', 'Marcos de puertas y ventanas', 'madera'), boolField('c-remates', 'Detalles de obra y cortinas', h.remates, v => upd(x => { x.remates = v; }, true)),
      selField('c-deco', 'Adorno', DECOS, h.deco.tipo, v => upd(x => { x.deco.tipo = v; delete x.m.adorno; }, true)), ...(h.deco.tipo === 'Ninguno' ? [] : [...(many ? [selField('c-zona', 'Adorno en', ZONES, h.deco.zona, v => upd(x => { x.deco.zona = v; }))] : []), mat('adorno', 'Material del adorno', 'madera')]),
      ...(h.roof.tipo === 'Dos aguas' ? [selField('c-hastial', 'Hastial', HASTIALES, h.deco.hastial || HASTIALES[0], v => upd(x => { x.deco.hastial = v; }))] : []), ...(many ? [boolField('c-balcon', 'Balcón delantero', !!h.deco.balcon, v => upd(x => { x.deco.balcon = v; }))] : []),
      el('h2', {}, 'Abandono y ruina'), selField('c-ruina', 'La casa está', [['Entera', 'Entera'], ['Abandonada', 'Abandonada'], ['Derrumbada', 'Derrumbada'], ['Sin terminar', 'En obras']], h.ruina?.tipo || 'Entera', v => { upd(x => { x.ruina = { grado: 2, semilla: 1, ...x.ruina, tipo: v }; }); romper(); }),
      ...(h.ruina ? [selField('c-grado', 'Cuánto', GRADOS.map((n, i) => [i + 1, n]), h.ruina.grado, v => { upd(x => { x.ruina.grado = +v; }); romper(); }), button('Romper de otra manera', () => { upd(x => { x.ruina.semilla = 1 + Math.floor(Math.random() * 9998); }); romper(); commit(); }, { style: 'width:100%;margin-top:8px' })] : []),
      el('h2', {}, 'Desgaste'), selField('c-estado', 'Estado', ESTADOS.map((n, i) => [i, n]), h.wear.edad, v => upd(x => { x.wear.edad = +v; })), selField('c-musgo', 'Musgo', MUSGOS.map((n, i) => [i, n]), h.wear.musgo, v => upd(x => { x.wear.musgo = +v; })), boolField('c-dentro', 'También por dentro', h.wear.dentro, v => upd(x => { x.wear.dentro = v; })),
      el('h2', { id: 'c-cerca' }, 'Cerca'), selField('c-valla', 'Tipo', ['Ninguna', ...Object.keys(FENCES)], f.tipo, v => upd(x => { x.fence.tipo = v; delete x.m.valla; delete x.m.postes; }, true)),
      ...(f.tipo === 'Ninguna' ? [] : [numField('c-vh', 'Altura', m(.4, 2.6), f.h, v => upd(x => { x.fence.h = v; })), mat('valla', 'Material de la cerca', 'madera'), mat('postes', 'Postes y pilares', 'madera'), el('div', { className: 'fila' }, ...[['Puerta', 'Añadir puerta'], ['Portón', 'Añadir portón']].map(([t, l]) => button(l, () => { if (f.gates.length >= 6) return note('Máximo 6 puertas', false, 2500); const side = ['s', 'e', 'o', 'n'].find(s => !f.gates.some(g => g.side === s)) || 's', at = f.gates.filter(g => g.side === side).length ? 5 : 0; upd(x => x.fence.gates.push({ side, pos: at, tipo: t }), true); commit(); }))), ...gates]),
      ...ui.relief(), el('h2', {}, 'Terreno'), numField('c-tw', 'Ancho', m(6, 60, .5), h.plot.w, v => upd(x => { x.plot.w = v; })), numField('c-td', 'Fondo', m(6, 60, .5), h.plot.d, v => upd(x => { x.plot.d = v; })), selField('c-suelo', 'Suelo', Object.keys(GROUNDS), h.ground, v => upd(x => { x.ground = v; delete x.m.terreno; }, true)), mat('terreno', 'Material del terreno', 'suelo'));
  }
  function drawLevels() {
    const p = P(), n = levels(p), box = $('plantas'); box.hidden = studio.mode !== 'house'; if (studio.mode === 'house' && studio.paseo?.on) return box.replaceChildren(button('Salir del paseo', () => studio.paseo.stop())); const set = l => { studio.setLevel(l); if (l !== null && studio.picked() && studio.picked().level !== l) studio.selectRoom(null); ui.drawAll(); };
    box.replaceChildren(...[null, ...Array.from({ length: n }, (_, i) => n - 1 - i)].map(l => el('button', { onclick: () => set(l), 'aria-pressed': studio.level === l, title: l === null ? 'La casa completa, con su tejado' : 'Corta la casa por esta planta' }, l === null ? 'Casa entera' : levelName(l))), ...(n < MAX_LEVELS ? [button('Añadir planta', addLevel)] : []), button('Pasear', () => pasear(studio.picked()), { id: 'h-pasear', title: 'Recorrer la casa a pie. Con una habitación elegida, se empieza en ella' }));
  }
  let vuelve = null;
  /** Recorre la casa a pie, desde la entrada o desde una habitación. `volver`: habitación que se abre al salir. */
  function pasear(r = null, volver = null) {
    const p = P(), q = llegada(p, r); vuelve = volver; ui.libres(); studio.walk(q.x, q.y, q.z, q.rumbo, houseColliders(p, { muebles: true, jardin: true }).map(c => c.s));
    note('Anda con W A S D o las flechas y arrastra para mirar. Apunta a la perilla y mantén E para abrir. Esc para salir', true, 7000);
  }
  /** Al terminar el paseo se vuelve a donde se estaba. */
  function alSalir() { const id = vuelve; vuelve = null; if (id !== null) setTimeout(() => { if (studio.mode === 'house' && !studio.paseo.on) ui.openRoom(id); }); }
  /** Lista de habitaciones, por plantas. */
  function rows() {
    const p = P(), out = []; for (let l = 0; l < levels(p); l++) { if (levels(p) > 1) out.push(el('li', { className: 'planta' }, levelName(l))); for (const r of p.rooms.filter(q => q.level === l)) { const bad = studio.lost?.has(r.id); out.push(el('li', { className: bad ? 'mal' : '' }, el('button', { onclick: () => ui.pickRoom(r.id), ondblclick: () => ui.openRoom(r.id), 'aria-current': r.id === studio.roomSel }, r.name, el('small', {}, bad ? 'se pisa' : `${(r.room.w * r.room.d).toFixed(1).replace('.', ',')} m²`)))); } }
    return out;
  }
  return { build, pasear, alSalir, draw, drawLevels, rows, removeRoom, estilo };
}
