// Formas libres: dibujar muros con clics, editar sus huecos, esculpir el terreno y elegir la hora.
import { normalizeItem } from './catalog.js';
import { FORMAS, HUECOS, segments, closed, esConvexo, recenter } from './trazo.js';
import { FORMAS as RELIEVES, PINCELES, shape } from './relieve.js';
import { MOMENTOS, HORA, clock, normalizeHour } from './luz.js';

/** ui: utilidades y acciones de app.js. */
export function freePanels(ui) {
  const { $, el, studio, numField, selField, note, commit } = ui, P = () => ui.project(), m = (min, max, step = .05) => ({ min, max, step, unit: 'cm' });
  const button = (t, onclick, more = {}) => el('button', { onclick, ...more }, t), pincel = { op: 'subir', radio: 3, fuerza: .15 }; let seed = 1;

  // ------------------------------------------------------------ dibujar
  const start = button('Dibujar un muro', () => studio.dibujo ? studio.endDraw(false) : (stop(), studio.select(null), studio.startDraw(), press(), note('Haz clic en cada esquina. Pulsa el primer punto para cerrar, Intro para terminar o Esc para dejarlo', true, 9000)), { id: 'l-dibujar', style: 'width:100%;min-height:38px' });
  const build = el('div', { id: 'libres' }, el('h2', {}, 'Muros libres'), start, el('div', { className: 'chips' }, ...Object.keys(FORMAS).map(k => button(k, () => add(FORMAS[k], k !== 'Mirador')))), el('h2', { id: 'l-fuera' }, 'Exterior y jardín'));
  function make(pts, cerrado, more = {}) { const fuera = studio.scope === 'yard', h = fuera ? 2.6 : P().room.h; return normalizeItem({ type: 'trazo', pts, ...more, p: { cerrado, h, techo: fuera && cerrado ? 'En punta' : 'Sin techo', suelo: fuera, ...more.p } }, ui.newId()); }
  function add(pts, cerrado) { const it = make(pts, cerrado, { ops: cerrado ? [{ tramo: 0, pos: .5, tipo: 'Puerta en arco' }, { tramo: 1, pos: .5, tipo: 'Ventana en arco' }] : [] }); ui.place(it); }
  /** Termina un dibujo: pts en coordenadas del suelo. */
  function drawn(pts, cerrado) { press(); note('', true); if (pts.length < 2) return note('El muro necesita al menos dos puntos', false, 2500); const it = recenter(make(pts.map(q => [...q, 0]), cerrado)); ui.put(it); note('Arrastra los puntos blancos para mover esquinas y los naranjas para curvar', true, 7000); }
  function press() { $('l-fuera').hidden = studio.mode !== 'house'; start.setAttribute('aria-pressed', !!studio.dibujo); start.textContent = studio.dibujo ? 'Terminar el muro' : 'Dibujar un muro'; }
  function stop() { if (studio.dibujo || studio.pincel) note('Terminado', true, 1200); if (studio.dibujo) studio.endDraw(true); if (studio.pincel) { studio.setSculpt(null); if (studio.mode === 'house') ui.redraw(); } press(); }

  // ------------------------------------------------------------ huecos de un muro libre
  function fields(it) {
    const S = segments(it), upd = (f, again) => { ui.edit(f); if (again) ui.drawItem(); }, tramos = S.map((_, i) => [i, `Tramo ${i + 1}`]);
    const add = tipo => { const o = { tipo, pos: .5, tramo: 0, n: 0 }, len = S.map(g => Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) * (1 + Math.abs(g.c) * .57)), room = i => len[i] - it.ops.filter(q => q.tramo === i).reduce((s, q) => s + q.w + .3, 0); o.tramo = S.reduce((b, _, i) => room(i) > room(b) + .01 ? i : b, 0); const k = it.ops.filter(q => q.tramo === o.tramo).length; o.pos = [.5, .2, .8, .35, .65][k % 5]; upd(i => { i.ops = [...i.ops, o]; }, true); commit(); };
    return [...(closed(it) && ['En punta', 'Cúpula'].includes(it.p.techo) && !esConvexo(it) ? [el('p', { className: 'vacio' }, 'Con entrantes el tejado sale plano: la punta y la cúpula necesitan una forma sin entrantes.')] : []),
      el('h2', {}, 'Puertas, arcos y ventanas'), el('div', { className: 'fila' }, button('Añadir puerta', () => add('Puerta')), button('Añadir arco', () => add('Paso en arco')), button('Añadir ventana', () => add('Ventana'))),
      ...it.ops.map((o, i) => { const u = (f, again) => upd(q => { q.ops = q.ops.map((x, j) => j === i ? f({ ...x }) : x); }, again); return el('div', { className: 'hueco' }, selField(`t${i}-t`, 'Tipo', Object.keys(HUECOS), o.tipo, v => u(x => ({ ...x, tipo: v, w: HUECOS[v][0] }), true)), ...(S.length > 1 ? [selField(`t${i}-s`, 'En', tramos, o.tramo, v => u(x => ({ ...x, tramo: +v })))] : []), ...(it.p.plantas > 1 ? [selField(`t${i}-n`, 'Planta', Array.from({ length: it.p.plantas }, (_, n) => [n, n ? `Planta ${n}` : 'Planta baja']), o.n, v => u(x => ({ ...x, n: +v })))] : []),
        numField(`t${i}-p`, 'Posición', { min: 0, max: 100, step: 1, unit: '%' }, o.pos * 100, v => u(x => ({ ...x, pos: v / 100 }))), numField(`t${i}-w`, 'Ancho', m(.5, 4), o.w, v => u(x => ({ ...x, w: v }))), button('Quitar', () => { upd(q => { q.ops = q.ops.filter((_, j) => j !== i); }, true); commit(); }, { className: 'quitar' })); })];
  }

  // ------------------------------------------------------------ terreno
  function relief() {
    const h = P().house, set = r => { if (r) h.relief = r; else delete h.relief; studio.refresh(); commit(); }, tool = op => { if (studio.dibujo) studio.endDraw(true); if (studio.pincel?.op === op) studio.setSculpt(null); else { pincel.op = op; studio.setSculpt(pincel); note('Arrastra sobre el terreno. El botón derecho gira la vista y Esc termina', true, 6000); } marks(); };
    const tools = Object.entries(PINCELES).map(([k, t]) => button(t, () => tool(k), { 'data-op': k })), marks = () => tools.forEach(b => b.setAttribute('aria-pressed', studio.pincel?.op === b.getAttribute('data-op'))); marks();
    return [el('h2', {}, 'Relieve'), selField('c-relieve', 'Forma', [['', 'Elegir…'], ...RELIEVES.map(k => [k, k])], '', v => { if (v) set(shape(v, seed = seed % 40 + 1)); $('c-relieve').value = ''; }), el('div', { className: 'chips', id: 'c-pinceles' }, ...tools),
      numField('c-radio', 'Tamaño del pincel', m(.8, 10, .1), pincel.radio, v => { pincel.radio = v; }), numField('c-fuerza', 'Fuerza', { min: 1, max: 100, step: 1, unit: '%' }, pincel.fuerza * 200, v => { pincel.fuerza = v / 200; }), el('p', { className: 'vacio' }, 'Bajo la casa, los caminos y lo que apoya en plano, el suelo se allana solo.')];
  }

  // ------------------------------------------------------------ hora
  const range = el('input', { type: 'range', min: 0, max: 23.75, step: .25, id: 'hora', ariaLabel: 'Hora del día' }), text = el('output', { htmlFor: 'hora' }), put = v => { P().house.hora = normalizeHour(v); studio.relight(); hour(); };
  const pick = el('select', { ariaLabel: 'Momento del día' }, ...[...Object.keys(MOMENTOS), 'Otra hora'].map(k => el('option', { value: k, hidden: k === 'Otra hora' }, k))), clockBox = el('div', { id: 'luz', role: 'group', ariaLabel: 'Luz del día' }, pick, range, text); pick.onchange = () => { put(MOMENTOS[pick.value]); commit(); };
  range.oninput = () => put(+range.value); range.onchange = () => commit(); $('escena').append(clockBox);
  function hour() { const h = P().house.hora ?? HORA; range.value = h; text.textContent = clock(h); pick.value = Object.keys(MOMENTOS).find(k => MOMENTOS[k] === h) || 'Otra hora'; clockBox.hidden = studio.mode === 'item'; }
  return { build, fields, drawn, relief, stop, hour, press };
}
