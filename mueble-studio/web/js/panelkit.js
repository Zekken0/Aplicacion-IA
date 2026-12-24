// Paneles del modo Piezas: levantar un edificio, pintar piezas con clics y ajustes comunes del kit.
import { PORTADAS, tarjeta } from './portadas.js';
import { DEF, itemSize } from './catalog.js';
import { MATERIAL } from './materials.js';
import { PARTES, PENDIENTES } from './modular.js';
import { ESTILOS, MAX_PIEZAS, PLANTAS, RADIO, pieza, poner, junto, hilada, fit, sitio, levantar, resize, altura } from './kit.js';
import { ESTADOS, MUSGOS } from './superficies.js';
import { juntar } from './conjunto.js';

const nivel = l => l ? `Planta ${l}` : 'Planta baja';
/** ui: utilidades y acciones de app.js. */
export function kitPanels(ui) {
  const { $, el, studio, numField, selField, colorSelect, matGroups, note, commit } = ui, K = () => ui.project().kit, plan = { nx: 4, ny: 3, plantas: 2, tejado: 'Dos aguas' };
  const button = (t, onclick, more = {}) => el('button', { onclick, ...more }, t), tejado = t => !!DEF[t].modulo.tejado;
  const lleno = () => note(`Máximo ${MAX_PIEZAS} piezas`, false, 3500);
  /** Planta en la que cae una pieza nueva: la elegida o, para un tejado, encima de lo construido. */
  const planta = type => tejado(type) ? Math.min(PLANTAS, studio.level === null ? altura(K()) : studio.level) : studio.level ?? 0;

  // ------------------------------------------------------------ colocar
  function add(raw) {
    if (studio.brush) { studio.setBrush({ ...studio.brush, type: raw.type, p: raw.p }); press(); return; }
    const k = K(), ref = studio.selected(), it = pieza(k, raw.type, ui.newId(), { rot: raw.rot || 0, n: raw.n ?? (ref && !tejado(raw.type) && studio.level === null ? ref.n : planta(raw.type)), s: raw.s || 0, p: raw.p, m: raw.m });
    if (ref && ref.s && tejado(raw.type)) { it.n = ref.n; it.s = ref.s; } if (raw.w !== undefined) it.w = raw.w;
    if (!junto(k, it, ref)) return note('No queda sitio libre cerca: elige otra pieza u otra planta', false, 3500);
    if (tejado(it.type)) { it.s = hilada(k, it); fit(k, it); }
    if (!poner(k, it)) return lleno(); studio.setProject(ui.project()); ui.select(it.id); commit();
  }
  /** Mete en la cuadrícula las piezas de un conjunto guardado. */
  function addSet(set) {
    const k = K(), L = set.parts.filter(q => DEF[q.type].modulo); if (!L.length) return false; if (k.items.length + L.length > MAX_PIEZAS) { lleno(); return true; }
    const f = k.u / L[0].p.w, news = L.map(q => pieza(k, q.type, ui.newId(), { ...q, x: q.x * f, y: q.y * f, m: q.m })), a = fit(k, structuredClone(news[0])), dx = a.x - news[0].x, dy = a.y - news[0].y, used = new Set(k.items.map(sitio)); let go = null;
    const at = (i, j) => news.map(q => fit(k, { ...structuredClone(q), x: q.x + dx + i * k.u, y: q.y + dy + j * k.u })), inside = (i, j) => news.every(q => Math.max(Math.abs(q.x + dx + i * k.u), Math.abs(q.y + dy + j * k.u)) <= RADIO * k.u + .01);
    for (let r = 0; r <= RADIO * 2 && !go; r++) for (let i = -r; i <= r && !go; i++) for (let j = -r; j <= r && !go; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && inside(i, j)) { const T = at(i, j); if (T.every(q => !used.has(sitio(q)))) go = T; }
    if (!go) { note('No queda sitio en la cuadrícula para ese conjunto', false, 3500); return true; }
    k.items.push(...go); studio.setProject(ui.project()); ui.drawAll(); studio.frameView(true); commit(); return true;
  }
  /** `first`: pieza con la que empezó el trazo; los muros siguen su misma línea. */
  function ghost(e, first) {
    const b = studio.brush, k = K(); if (!b) return null; const n = planta(b.type), q = studio.floorPoint(e, n), R = (RADIO + 1) * k.u; if (!q || Math.max(Math.abs(q.x), Math.abs(q.y)) > R) return null;
    if (first && DEF[b.type].modulo.encaje === 'borde') { if (first.rot % 180) q.x = first.x; else q.y = first.y; }
    const it = fit(k, pieza(k, b.type, 0, { x: q.x, y: q.y, rot: first ? first.rot : b.rot, n, p: b.p }), !first); if (tejado(b.type)) { it.s = hilada(k, it); fit(k, it); } return it;
  }
  function paint(it) { const q = { ...structuredClone(it), id: ui.newId() }; if (!poner(K(), q)) return lleno(); studio.setProject(ui.project()); }
  function brush(on) {
    const it = studio.selected(); studio.sel = null; studio.setBrush(on ? { type: it?.type || 'mmuro', rot: it?.rot || 0, p: it && { ...it.p } } : null); ui.drawAll();
    note(on ? 'Haz clic o arrastra para poner piezas. R gira, Esc termina, botón derecho mueve la vista' : 'Pintado terminado', true, on ? 7000 : 1200);
  }
  function press() { ui.cards(c => c.d.id === studio.brush?.type); const b = $('k-pintar'); if (b) { b.setAttribute('aria-pressed', !!studio.brush); b.textContent = studio.brush ? 'Terminar de pintar' : 'Pintar piezas con clics'; } }
  function rotate(a) {
    const s = a < 0 ? 270 : 90, k = K(); if (studio.brush) { studio.setBrush({ ...studio.brush, rot: (studio.brush.rot + s) % 360 }); return; }
    const it = studio.selected(); if (!it) return; it.rot += s; fit(k, it); studio.refresh(); ui.drawItem(); commit();
  }

  // ------------------------------------------------------------ bloque izquierdo
  const build = el('div', { id: 'piezas' }), num = (k, label, min, max) => numField('k-' + k, label, { min, max, step: 1, unit: '' }, plan[k], v => { plan[k] = Math.round(v); });
  function raise() {
    const k = K(), had = k.items.length, L = levantar(k, plan, ui.newId); if (L.length > MAX_PIEZAS) return note(`Saldrían ${L.length} piezas y el máximo son ${MAX_PIEZAS}: hazlo más pequeño`, false, 4500);
    k.items = L; studio.sel = null; studio.level = null; studio.setBrush(null); studio.setProject(ui.project()); ui.drawAll(); studio.frameView(true); commit(); note(had ? 'Edificio nuevo. Con Deshacer vuelve el anterior' : `Edificio de ${L.length} piezas. Mueve o cambia las que quieras`, true, 4000);
  }
  build.append(el('button', { id: 'k-pintar', onclick: () => brush(!studio.brush), style: 'width:100%;min-height:38px;margin-top:8px' }, 'Pintar piezas con clics'),
    el('details', { open: true }, el('summary', {}, 'Levantar un edificio'), num('nx', 'Módulos de ancho', 1, 10), num('ny', 'Módulos de fondo', 1, 10), num('plantas', 'Plantas', 1, 4), selField('k-tejado', 'Tejado', ['Dos aguas', 'Plano', 'Sin tejado'], plan.tejado, v => { plan.tejado = v; }), button('Levantar', raise, { className: 'pri', id: 'k-levantar', style: 'width:100%;min-height:38px;margin-top:8px' })));

  // ------------------------------------------------------------ ajustes comunes
  const redo = () => { studio.setProject(ui.project()); };
  /** Cambia el material de una parte en el kit y en las piezas que lo seguían. */
  function part(key, value) {
    const k = K(), old = JSON.stringify(k.m[key]); if (value) k.m[key] = value; else return;
    for (const it of k.items) for (const s in it.m) if ((s === key || key === 'techo' && s === 'suelo') && JSON.stringify(it.m[s]) === old) it.m[s] = structuredClone(value); redo();
  }
  function style(name) {
    const k = K(), E = ESTILOS[name], roof = JSON.stringify(k.m.techo); k.estilo = name; const m = structuredClone(E.m);
    for (const it of k.items) {
      for (const s in it.m) if (m[s]) it.m[s] = structuredClone(s === 'suelo' && JSON.stringify(it.m[s]) === roof ? m.techo : m[s]); if ('acabado' in it.p) it.p.acabado = E.acabado;
      const f = { mventana: E.ventana, mpilar: E.pilar, mbaranda: E.baranda }[it.type] || it.type === 'mpuerta' && it.p.forma !== 'Hueco libre' && E.puerta; if (f) it.p.forma = f;
    }
    k.m = m; redo(); draw();
  }
  function draw() {
    const k = K(), m = (min, max, step) => ({ min, max, step, unit: 'cm' });
    $('sala').replaceChildren(el('div', { className: 'tit' }, el('b', {}, 'Todas las piezas'), el('span', {}, `${k.items.length} de ${MAX_PIEZAS}`)),
      el('div', { className: 'cartas', id: 'k-estilos' }, ...PORTADAS.filter(p => p.grupo === 'pieza').map(p => tarjeta(p, () => { style(p.id); commit(); }, p.id === k.estilo))),
      numField('k-u', 'Módulo', m(1, 4, .5), k.u, v => { resize(k, { u: Math.round(v * 2) / 2 }); redo(); }), numField('k-h', 'Altura de planta', m(2.2, 4, .1), k.h, v => { resize(k, { h: Math.round(v * 10) / 10 }); redo(); }),
      selField('k-k', 'Pendiente del tejado', Object.entries(PENDIENTES).map(([t, v]) => [v, t]), Object.values(PENDIENTES).reduce((a, b) => Math.abs(b - k.k) < Math.abs(a - k.k) ? b : a), v => { resize(k, { k: +v }); redo(); }),
      el('h2', {}, 'Materiales'),
      ...Object.entries(PARTES).map(([s, q]) => colorSelect('k-m-' + s, q.label, matGroups, k.m[s].id, k.m[s].color, v => { part(s, k.m[s].t ? { ...k.m[s], id: v } : { id: v, color: MATERIAL[v].color }); return k.m[s].color; }, v => part(s, { ...k.m[s], color: v }),
        { get: () => K().m[s].t, redraw: draw, kind: { muro: 'pared', suelo: 'suelo' }[s] || 'madera', size: 1, set: t => { const o = K().m[s]; part(s, t ? { ...o, color: o.t ? o.color : '#ffffff', t } : { id: o.id, color: MATERIAL[o.id].color }); } })),
      el('h2', {}, 'Desgaste'), selField('k-edad', 'Estado', ESTADOS.map((t, i) => [i, t]), k.wear.edad, v => { k.wear.edad = +v; redo(); }), selField('k-musgo', 'Musgo', MUSGOS.map((t, i) => [i, t]), k.wear.musgo, v => { k.wear.musgo = +v; redo(); }),
      ...(k.items.length ? [el('h2', {}, 'El edificio'), el('div', { className: 'fila' }, button('Guardar en mi biblioteca', () => ui.library()), button('Poner en mi casa', toHouse), button('Quitar todas las piezas', () => { k.items = []; studio.sel = null; redo(); ui.drawAll(); commit(); }))] : []));
  }
  /** Lleva una copia del edificio al terreno de la casa, como un solo objeto. */
  function toHouse() { const it = juntar(K().items, 'Edificio de piezas'); it.w = K().wear.edad; ui.toYard(it); }

  /** Controles propios de una pieza: planta, hilada y giro a cuartos. */
  function fields(it) {
    const k = K(), upd = f => { const q = studio.selected(); f(q); fit(k, q); studio.refresh(); };
    return [selField('i-planta', 'Planta', Array.from({ length: PLANTAS + 1 }, (_, i) => [i, nivel(i)]), it.n, v => upd(q => { q.n = +v; })), ...(tejado(it.type) ? [numField('i-hilada', 'Hilada', { min: 0, max: 12, step: 1, unit: '' }, it.s, v => upd(q => { q.s = v; }))] : []),
      selField('i-rot', 'Giro', [0, 90, 180, 270].map(a => [a, `${a}°`]), it.rot, v => upd(q => { q.rot = +v; })),
      el('div', { className: 'fila' }, button('Usar estos materiales en todas', () => { const q = studio.selected(); for (const s in q.m) if (PARTES[s]) { k.m[s] = structuredClone(q.m[s]); for (const o of k.items) if (o.m[s]) o.m[s] = structuredClone(q.m[s]); } redo(); commit(); note('Materiales puestos en todas las piezas', true, 2500); }))];
  }
  function drawLevels() {
    const k = K(), box = $('plantas'); box.hidden = studio.mode !== 'kit'; if (box.hidden) return; const top = Math.min(PLANTAS, Math.max(altura(k), studio.level || 0));
    box.replaceChildren(...[null, ...Array.from({ length: top + 1 }, (_, i) => top - i)].map(l => button(l === null ? 'Todo' : nivel(l), () => { studio.setLevel(l); if (studio.selected() && !studio.visibleKit(studio.selected())) studio.sel = null; studio.refresh(); ui.drawAll(); }, { 'aria-pressed': studio.level === l, title: l === null ? 'Se ven todas las piezas' : 'Oculta lo que hay por encima. Las piezas nuevas caen en esta planta' })));
  }
  function nuevo(k) { style(k); raise(); }
  return { nuevo, build, draw, drawLevels, add, addSet, ghost, paint, brush, rotate, press, fields };
}
