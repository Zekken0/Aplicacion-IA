// Paneles del modo Castillo: levantar uno entero y cambiar lo que comparten todas sus piezas.
import { DEF, normalizeItem, itemSize } from './catalog.js';
import { MATERIAL } from './materials.js';
import { PARTES } from './castillo.js';
import { ESTILOS, TAMANOS, DETALLES, ACABADOS, MAX_CASTILLO, materiales, construir, vestirEstilo, vestir, colocar, mover } from './castillos.js';
import { INTERIOR, cambiarInterior, amueblar, contenido, entrada, llegada, plantas, sitioDe } from './salas.js';
import { salas } from './castillo.js';
import { PORTADAS, tarjeta } from './portadas.js';
import { ESTADOS, MUSGOS } from './superficies.js';
import { juntar, separar } from './conjunto.js';
import { HORA, light } from './luz.js';

/** ui: utilidades y acciones de app.js. */
export function castlePanels(ui) {
  const { $, el, studio, numField, selField, colorSelect, matGroups, note, commit } = ui, C = () => ui.project().castle, button = (t, onclick, more = {}) => el('button', { onclick, ...more }, t);
  const redo = () => studio.setProject(ui.project()), lleno = () => note(`Máximo ${MAX_CASTILLO} piezas`, false, 3500);
  /** Añade una pieza, o las de un castillo guardado. */
  function add(raw) {
    const c = C(), ref = studio.selected(), L = raw.type === 'conjunto' ? separar(normalizeItem({ ...raw, x: 0, y: 0, z: 0, rot: 0 }, 0)).map(q => { const n = normalizeItem(q, ui.newId()); n.z = q.z; return n; }) : [normalizeItem({ m: vestir(c, raw.type), ...raw }, ui.newId())];
    if (c.items.length + L.length > MAX_CASTILLO) return lleno(); if (L.length === 1) { const n = L[0], dentro = studio.level !== null && !DEF[n.type].castillo && (ref && c.items.find(i => contenido(c.items, i).includes(ref)) || ref); if (dentro && salas(dentro).length) { const S = salas(dentro), s = S[Math.min(studio.level, S.length - 1)]; [n.x, n.y, n.z] = sitioDe(dentro, s); n.rot = dentro.rot; if (DEF[n.type].mount === 'pared') n.z += 1.5; if (DEF[n.type].mount === 'techo') n.z += Math.max(0, s.h - itemSize(n)[2]); } else colocar(c, n, ref); } c.items.push(...L); redo(); if (L.length === 1) ui.select(L[0].id); else { ui.drawAll(); studio.frameView(true); } commit();
  }
  function raise(next) {
    const c = C(), had = c.items.length, p = ui.project(); if (next) c.semilla = 1 + Math.floor(Math.random() * 999999); c.items = construir(c, ui.newId);
    const h = ESTILOS[c.estilo].hora; if (h) p.house.hora = h; else if (light(p.house.hora ?? HORA).noche > .5) p.house.hora = HORA;
    studio.sel = null; redo(); studio.relight(); draw(); ui.drawAll(); studio.frameView(true); commit(); note(had ? 'Castillo nuevo. Con Deshacer vuelve el anterior' : `Castillo de ${c.items.length} piezas. Mueve o cambia las que quieras`, true, 4000);
  }
  // ------------------------------------------------------------ bloque izquierdo
  const build = el('div', { id: 'castillo' }), seed = el('input', { type: 'number', id: 'c-semilla', min: 1, max: 999999, step: 1 }); seed.onchange = () => { C().semilla = Math.min(999999, Math.max(1, Math.round(+seed.value) || 1)); raise(false); };
  let plan = ''; function nuevo(k, otra = true) { vestirEstilo(C(), k); raise(otra); }
  function drawBuild() {
    const c = C(), k = JSON.stringify([c.estilo, c.tam, c.det, c.dentro, c.acabado]); seed.value = c.semilla; if (k === plan) return; plan = k;
    build.replaceChildren(el('details', { open: true }, el('summary', {}, 'Construir un castillo'),
      el('div', { className: 'cartas', id: 'c-estilos' }, ...PORTADAS.filter(p => p.grupo === 'castillo').map(p => tarjeta(p, () => nuevo(p.id, false), p.id === c.estilo))), selField('c-tam', 'Tamaño', Object.keys(TAMANOS), c.tam, v => { C().tam = v; raise(false); }),
      selField('c-det', 'Detalle', DETALLES, c.det, v => { const q = C(); q.det = v; for (const i of q.items) if ('det' in i.p) i.p.det = v; redo(); draw(); }),
      selField('c-dentro', 'Por dentro', INTERIOR, c.dentro, v => { const q = C(); q.dentro = v; q.items = cambiarInterior(q.items, v, ui.newId, Math.random, MAX_CASTILLO - 20); studio.sel = null; if (v === 'Macizo') studio.level = null; redo(); ui.drawAll(); }),
      selField('c-acabado', 'Acabado', ACABADOS, c.acabado, v => { const q = C(); q.acabado = v; const m = materiales(q.estilo, v); for (const k in m) part(k, m[k]); draw(); if (v === 'Realista') note('Piedra, tejas y madera con fotos reales', true, 3000); }),
      el('div', { className: 'campo lin' }, el('label', { htmlFor: 'c-semilla' }, 'Número'), seed),
      button(c.items.length ? 'Construir otro distinto' : 'Construir', () => raise(C().items.length > 0), { className: 'pri', id: 'c-levantar', style: 'width:100%;min-height:38px;margin-top:8px' })));
  }
  // ------------------------------------------------------------ ajustes comunes
  /** Cambia un material en el castillo y en las piezas que lo seguían. */
  function part(k, value) { const c = C(), old = JSON.stringify(c.m[k]); c.m[k] = value; for (const i of c.items) if (i.m[k] && JSON.stringify(i.m[k]) === old) i.m[k] = structuredClone(value); redo(); }
  function draw() {
    plan = c0() ? plan : ''; drawBuild(); const c = C(), suelo = el('input', { type: 'color', id: 'c-suelo', value: c.suelo }); suelo.oninput = () => { c.suelo = suelo.value; studio.refresh(); }; suelo.onchange = () => commit();
    $('sala').replaceChildren(el('div', { className: 'tit' }, el('b', {}, 'Todo el castillo'), el('span', {}, `${c.items.length} de ${MAX_CASTILLO} piezas`)), el('h2', {}, 'Materiales'),
      ...Object.keys(c.m).map(k => colorSelect('c-m-' + k, PARTES[k][0], matGroups, c.m[k].id, c.m[k].color, v => { part(k, c.m[k].t ? { ...c.m[k], id: v } : { id: v, color: MATERIAL[v].color }); return c.m[k].color; }, v => part(k, { ...c.m[k], color: v }),
        { get: () => C().m[k].t, redraw: draw, kind: { muro: 'pared', sillar: 'piedra', roca: 'piedra', suelo: 'suelo', tela: 'tela' }[k] || 'madera', size: 2, set: t => { const o = C().m[k]; part(k, t ? { ...o, color: o.t ? o.color : '#ffffff', t } : { id: o.id, color: MATERIAL[o.id].color }); } })),
      el('div', { className: 'campo' }, el('label', { htmlFor: 'c-suelo' }, 'Color del terreno'), suelo),
      el('h2', {}, 'Desgaste'), selField('c-edad', 'Estado', ESTADOS.map((t, i) => [i, t]), c.wear.edad, v => { c.wear.edad = +v; redo(); }), selField('c-musgo', 'Musgo', MUSGOS.map((t, i) => [i, t]), c.wear.musgo, v => { c.wear.musgo = +v; redo(); }),
      ...(c.items.length ? [el('div', { className: 'fila' }, button('Guardar en mi biblioteca', () => ui.library()), button('Quitar todas las piezas', () => { c.items = []; studio.sel = null; redo(); ui.drawAll(); commit(); }))] : []));
  }
  let vacio = null; const c0 = () => { const v = !C().items.length, same = v === vacio; vacio = v; return same; };
  /** Altura y giro de una pieza suelta. */
  function fields(it) {
    const upd = f => { mover(C().items, studio.selected(), f); studio.refresh(); };
    const S = salas(it); return [...(S.length ? [el('div', { className: 'fila' }, button('Entrar', () => walk(it), { className: 'pri' }), button('Amueblar sus salas', () => { const c = C(), viejos = new Set(contenido(c.items, it)); c.items = c.items.filter(i => !viejos.has(i)); c.items.push(...amueblar(c.items, ui.newId, Math.random, MAX_CASTILLO - c.items.length, c.items.find(i => i.id === it.id))); redo(); ui.drawAll(); commit(); note('Salas amuebladas. Elige una planta para verlas', true, 3000); }))] : []), numField('i-z', 'Altura desde el suelo', { min: 0, max: 60, step: .05, unit: 'cm' }, it.z, v => upd(i => { i.z = v; })), numField('i-rot', 'Giro', { min: 0, max: 345, step: 15, unit: '°' }, it.rot, v => upd(i => { i.rot = v % 360; })),
      el('div', { className: 'fila' }, button('Usar estos materiales en todo el castillo', () => { const q = studio.selected(), c = C(); for (const k in q.m) if (c.m[k]) { c.m[k] = structuredClone(q.m[k]); for (const o of c.items) if (o.m[k]) o.m[k] = structuredClone(q.m[k]); } redo(); draw(); commit(); note('Materiales puestos en todo el castillo', true, 2500); }))];
  }
  /** Entra a pie: en la pieza hueca dada, o por la puerta del castillo. */
  function walk(it) { const L = C().items, q = it ? entrada(L, it, studio.level || 0) : llegada(L); if (!q) return note('Construye antes un castillo', false, 3000); ui.select(null); studio.walk(q.x, q.y, q.z, q.rumbo); note('Arrastra para mirar. Apunta a la perilla de una puerta o a un tirador y mantén E para abrir. Anda con W A S D o las flechas. Esc para salir', true, 6000); }
  function drawLevels() {
    const box = $('plantas'), n = plantas(C().items); if (studio.mode !== 'castle') return; box.hidden = !C().items.length; if (box.hidden) return; const on = !!studio.paseo?.on;
    const set = l => { studio.paseo?.stop(); studio.setLevel(l); ui.drawAll(); };
    box.replaceChildren(...(on ? [button('Salir del paseo', () => studio.paseo.stop())] : [...(n ? [null, ...Array.from({ length: n }, (_, i) => n - 1 - i)].map(l => button(l === null ? 'Todo' : l ? `Planta ${l}` : 'Planta baja', () => set(l), { 'aria-pressed': studio.level === l, title: l === null ? 'El castillo entero, por fuera' : 'Las salas de esa planta, vistas desde arriba' })) : []), button('Pasear', () => { const it = studio.selected(); walk(it && salas(it).length ? it : null); }, { id: 'c-pasear', title: 'Recorrer el castillo a pie' })]));
  }
  return { nuevo, build, draw, drawLevels, add, fields, valid: raw => !!(DEF[raw.type].castillo || raw.type === 'conjunto' && raw.parts?.some(q => DEF[q.type]?.castillo)), set: () => juntar(C().items, C().estilo) };
}
