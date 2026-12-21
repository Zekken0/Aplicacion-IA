import { CATALOG, DEF, normalizeItem, itemSize, clamp } from './catalog.js';
import { MATERIALS, MATERIAL, FLOORS, FLOOR } from './materials.js';
import { WALLS, normalizeProject, normalizeOpening, wallLength, clampToRoom, findSpot } from './room.js';
import { PRESETS } from './presets.js';
import { Studio } from './studio.js';
import { renderPipe } from './pipe.js';
import { exportItem, exportRoom } from './export.js';
import { backend, connect, loadProject, autosave, flush, saveFile, bob } from './backend.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; };
const press = (nodes, f) => nodes.forEach(b => b.setAttribute('aria-pressed', f(b)));
const cm = v => Math.round(v * 100);

let project, past = [], future = [], last = '', tab = 'mueble', nextId = 1;
const studio = new Studio($('lienzo'), $('cotas'), {
  select: id => select(id), commit: () => commit(), open: () => setMode('item'),
  moving: it => { const r = $('i-rot'); if (r) for (const e of [r, $('i-rot-n')]) e.value = it.rot; },
  status: bad => { note(bad.size ? 'Hay muebles que se solapan' : ''); drawList(); },
});
let noteTimer;
function note(text, ok = false, ms = 0) {
  if (!text && noteTimer) return; clearTimeout(noteTimer); noteTimer = 0;
  $('aviso').textContent = text; $('aviso').className = ok ? 'ok' : '';
  if (ms) noteTimer = setTimeout(() => { noteTimer = 0; note(studio.bad?.size ? 'Hay muebles que se solapan' : ''); }, ms);
}

// ---------------------------------------------------------------- estado
function setProject(raw, { reframe = false, keep = false } = {}) {
  project = normalizeProject(raw); nextId = project.items.length + 1;
  if (!keep || !project.items.some(i => i.id === studio.sel)) studio.sel = null;
  if (studio.mode === 'item' && !studio.sel) setMode('room', false);
  $('nombre').value = project.name; studio.setProject(project, reframe); drawAll();
}
/** Punto de deshacer: se guarda el estado anterior solo si algo cambió. */
function commit() {
  const now = JSON.stringify(project); if (now === last) return;
  if (last) { past.push(last); if (past.length > 100) past.shift(); }
  future = []; last = now; autosave(now); history();
}
function history() { $('deshacer').disabled = !past.length; $('rehacer').disabled = !future.length; }
function step(from, to) {
  if (!from.length) return; to.push(last); last = from.pop();
  setProject(JSON.parse(last), { keep: true });
  autosave(last); history();
}
const replaceProject = raw => { setProject(raw, { reframe: true }); commit(); };

function select(id) { if (id === null && studio.mode === 'item') return; studio.select(id); if (id) tab = 'mueble'; drawAll(); }
function setMode(m, draw = true) {
  if (m === 'item' && !studio.selected()) { if (!project.items.length) return note('Añade primero un mueble del catálogo', true, 2500); studio.sel = project.items.at(-1).id; }
  studio.setMode(m); $('modo-room').setAttribute('aria-pressed', m === 'room'); $('modo-item').setAttribute('aria-pressed', m === 'item');
  $('vistas').hidden = m === 'item'; press($('vistas').querySelectorAll('button'), b => b.dataset.v === studio.view); if (draw) drawAll();
}
function add(raw) {
  const it = normalizeItem(raw, nextId++); project.items.push(it);
  const free = findSpot(it, project.items, project.room); studio.syncItem(it); select(it.id); if (studio.mode === 'item') studio.frameView(true); commit();
  if (!free && !DEF[it.type].flat) note('No queda hueco libre: muévelo o amplía la habitación', false, 3500);
}
function remove() {
  const it = studio.selected(); if (!it) return; project.items.splice(project.items.indexOf(it), 1); studio.sel = null;
  if (studio.mode === 'item') setMode('room', false); studio.setProject(project); drawAll(); commit();
}
function rotate(a) { const it = studio.selected(); if (!it) return; it.rot = (it.rot + a + 360) % 360; clampToRoom(it, project.room); studio.refresh(); drawItem(); commit(); }
/** Cambio en vivo de un mueble; se registra al soltar el control. */
function editItem(change) {
  const it = studio.selected(); if (!it) return; change(it);
  Object.assign(it, normalizeItem(it, it.id)); clampToRoom(it, project.room); studio.syncItem(it); studio.refresh(); heading(it);
}

// ---------------------------------------------------------------- controles
function numField(id, label, q, value, onInput) {
  const k = q.unit === 'cm' ? 100 : 1, dec = q.step * k < 1 ? 1 : 0, show = v => +(v * k).toFixed(dec);
  const range = el('input', { type: 'range', id, min: show(q.min), max: show(q.max), step: q.step * k }); range.value = show(value);
  const n = el('input', { type: 'number', id: id + '-n', min: show(q.min), max: show(q.max), step: q.step * k, value: show(value), ariaLabel: `${label}, valor` });
  range.oninput = () => { n.value = range.value; onInput(+range.value / k); };
  range.onchange = () => commit();
  n.onchange = () => { const v = clamp(+n.value || 0, show(q.min), show(q.max)); n.value = range.value = v; onInput(v / k); commit(); };
  n.onfocus = () => n.select();
  return el('div', { className: 'campo' }, el('label', { htmlFor: id }, label), el('span', { className: 'n' }, n, q.unit), range);
}
function selField(id, label, opts, value, fn) {
  const s = el('select', { id }, ...opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v }, t); })); s.value = value; s.onchange = () => { fn(s.value); commit(); };
  return el('div', { className: 'campo lin' }, el('label', { htmlFor: id }, label), s);
}
function boolField(id, label, value, fn) {
  const c = el('input', { type: 'checkbox', id, checked: value }); c.onchange = () => { fn(c.checked); commit(); };
  return el('div', { className: 'campo' }, el('label', { htmlFor: id }, label), c);
}
function colorSelect(id, label, groups, value, color, onSel, onColor) {
  const c = el('input', { type: 'color', id: id + '-c', value: color, ariaLabel: `Color de ${label.toLowerCase()}` }); c.oninput = () => onColor(c.value); c.onchange = () => commit();
  const s = el('select', { id }, ...groups.map(([g, L]) => g ? el('optgroup', { label: g }, ...L.map(m => el('option', { value: m.id }, m.name))) : el('option', { value: L[0].id }, L[0].name))); s.value = value;
  s.onchange = () => { c.value = onSel(s.value); commit(); };
  return el('div', { className: 'mat' }, el('label', { htmlFor: id }, label), c, s);
}
const matGroups = [...new Set(MATERIALS.map(m => m.group).filter(Boolean))].map(g => [g, MATERIALS.filter(m => m.group === g)]);

// ---------------------------------------------------------------- paneles
function heading(it) { const s = $('i-med'); if (s) s.textContent = itemSize(it).map(cm).join(' × ') + ' cm'; }
function drawItem() {
  const box = $('mueble'), it = studio.selected();
  if (!it) return box.replaceChildren(el('p', { className: 'vacio', style: 'margin-top:18px' }, 'Selecciona un mueble en la escena o añade uno del catálogo para cambiar sus medidas y materiales.'));
  const d = DEF[it.type];
  box.replaceChildren(el('div', { className: 'tit' }, el('b', {}, d.name), el('span', { id: 'i-med' })),
    ...d.params.map(q => q.t === 'num' ? numField('p-' + q.k, q.label, q, it.p[q.k], v => editItem(i => i.p[q.k] = v))
      : q.t === 'sel' ? selField('p-' + q.k, q.label, q.opts, it.p[q.k], v => { editItem(i => i.p[q.k] = v); }) : boolField('p-' + q.k, q.label, it.p[q.k], v => editItem(i => i.p[q.k] = v))),
    el('h2', {}, 'Materiales'),
    ...d.slots.filter(s => !s.fixed && !(s.k === 'vidrio')).map(s => colorSelect('m-' + s.k, s.label, matGroups, it.m[s.k].id, it.m[s.k].color,
      v => { editItem(i => i.m[s.k] = { id: v, color: MATERIAL[v].color }); return MATERIAL[v].color; }, v => editItem(i => i.m[s.k] = { ...i.m[s.k], color: v }))),
    el('h2', {}, 'Posición'),
    numField('i-rot', 'Giro', { min: 0, max: 345, step: 15, unit: '°' }, it.rot, v => { const i = studio.selected(); i.rot = v % 360; clampToRoom(i, project.room); studio.refresh(); }));
  heading(it);
}
function editRoom(change) { change(project.room); const p = normalizeProject(project); project.room = p.room; project.items.forEach(i => clampToRoom(i, project.room)); studio.syncRoom(); studio.refresh(); }
function drawRoom() {
  const r = project.room, m = (min, max) => ({ min, max, step: .05, unit: 'cm' });
  $('sala').replaceChildren(
    el('div', { className: 'tit' }, el('b', {}, 'Habitación'), el('span', { id: 'r-area' }, area())),
    ...[['w', 'Ancho', m(2, 12)], ['d', 'Fondo', m(2, 12)], ['h', 'Altura', m(2.2, 4)]].map(([k, l, q]) => numField('r-' + k, l, q, r[k], v => { editRoom(x => x[k] = v); $('r-area').textContent = area(); })),
    el('h2', {}, 'Acabados'),
    (() => { const c = el('input', { type: 'color', id: 'r-pared', value: r.wall }); c.oninput = () => editRoom(x => x.wall = c.value); c.onchange = () => commit(); return el('div', { className: 'campo' }, el('label', { htmlFor: 'r-pared' }, 'Color de las paredes'), c); })(),
    colorSelect('r-suelo', 'Suelo', FLOORS.map(f => ['', [f]]), r.floor, r.floorColor, v => { editRoom(x => { x.floor = v; x.floorColor = FLOOR[v].color; }); return FLOOR[v].color; }, v => editRoom(x => x.floorColor = v)),
    el('h2', {}, 'Puertas y ventanas'),
    el('div', { className: 'fila' }, ...['ventana', 'puerta'].map(k => el('button', { onclick: () => addOpening(k) }, `Añadir ${k}`))),
    ...r.openings.map((o, i) => { const L = wallLength(r, o.wall), upd = f => editRoom(x => f(x.openings[i]));
      return el('div', { className: 'hueco' }, selField(`h${i}-w`, o.kind === 'puerta' ? 'Puerta en' : 'Ventana en', Object.entries(WALLS), o.wall, v => { upd(q => q.wall = v); drawRoom(); }),
        numField(`h${i}-p`, 'Posición', m(-L / 2 + .15, L / 2 - .15), o.pos, v => upd(q => q.pos = v)), numField(`h${i}-a`, 'Ancho', m(.5, Math.min(4, L - .4)), o.w, v => upd(q => q.w = v)),
        el('button', { className: 'quitar', onclick: () => { editRoom(x => x.openings.splice(i, 1)); drawRoom(); commit(); } }, 'Quitar')); }));
}
const area = () => `${(project.room.w * project.room.d).toFixed(1).replace('.', ',')} m²`;
function addOpening(kind) {
  const r = project.room; if (r.openings.length >= 12) return note('Máximo 12 huecos', true, 2500);
  for (const wall of 'noes') for (const f of [0, -.3, .3]) {
    const o = normalizeOpening({ wall, kind, pos: f * wallLength(r, wall) }, r, 0);
    if (!r.openings.some(q => q.wall === wall && Math.abs(q.pos - o.pos) < (q.w + o.w) / 2 + .06)) { editRoom(x => x.openings.push(o)); drawRoom(); return commit(); }
  }
  note('No queda pared libre', true, 2500);
}
let listKey;
function drawList() {
  if (!project) return; const key = JSON.stringify([project.items.map(i => [i.id, i.type, itemSize(i)]), studio.sel, [...(studio.bad || [])]]); if (key === listKey) return; listKey = key;
  $('cuenta').textContent = project.items.length || '';
  $('lista').replaceChildren(...project.items.map(i => el('li', { className: studio.bad?.has(i.id) ? 'mal' : '' }, el('button', { onclick: () => { select(i.id); if (studio.mode === 'item') studio.frameView(true); }, 'aria-current': i.id === studio.sel }, DEF[i.type].name, el('small', {}, studio.bad?.has(i.id) ? 'se solapa' : itemSize(i).slice(0, 2).map(cm).join(' × '))))));
  if (!project.items.length) $('lista').append(el('li', { className: 'vacio' }, 'Todavía no hay muebles.'));
}
function drawTabs() {
  document.body.dataset.tab = tab; const t = tab === 'catalogo' ? 'mueble' : tab;
  $('mueble').hidden = t !== 'mueble'; $('sala').hidden = t !== 'sala'; press($('ajustes').querySelectorAll('.seg button'), b => b.dataset.t === t); press(document.querySelectorAll('nav button'), b => b.dataset.t === tab);
}
function drawAll() { drawItem(); drawRoom(); drawList(); drawTabs(); $('barra').hidden = !studio.selected(); $('barra').querySelector('[data-a=editar]').hidden = studio.mode === 'item'; }

// ---------------------------------------------------------------- diálogos
const dlg = $('dialogo'); let onClose = null;
dlg.addEventListener('close', () => { onClose?.(); onClose = null; });
function openDialog(title, big, ...kids) { $('d-titulo').textContent = title; dlg.classList.toggle('grande', big); $('d-cuerpo').replaceChildren(...kids); if (!dlg.open) dlg.showModal(); }
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyecto';
const option = (b, t, fn) => el('button', { onclick: fn }, el('b', {}, b), el('span', {}, t));
async function deliver(name, job, msg) {
  msg.textContent = 'Preparando el archivo…';
  try {
    const { blob, report } = await job(), ok = await saveFile(name, blob);
    if (!ok) return msg.textContent = 'No se guardó: se canceló o este visor no permite descargas.';
    const parts = report && Object.values(report.parts || {});
    msg.textContent = `Guardado ${name} (${Math.max(1, Math.round(blob.size / 1024))} KB).` + (parts ? parts.every(p => p.watertight) ? ' Malla cerrada, comprobada con bob.' : ' Atención: alguna malla no quedó cerrada.' : '');
  } catch (e) { msg.textContent = `No se pudo exportar: ${e.message}`; }
}
$('exportar').onclick = () => {
  const it = studio.selected(), msg = el('p', { role: 'status' }), box = el('div', { className: 'op' });
  if (it) {
    const n = `${slug(DEF[it.type].name)}-${itemSize(it).map(cm).join('x')}`, go = f => () => deliver(`${n}.${f}`, () => exportItem(it, f), msg);
    box.append(el('h3', {}, `${DEF[it.type].name} seleccionada`.replace(/(Sofá|Armario) seleccionada/, '$1 seleccionado')), option('GLB', 'Con materiales, para Blender, Unity, SketchUp o web', go('glb')), option('STL', 'Milímetros, para impresión 3D', go('stl')), option('OBJ', 'Milímetros, para cualquier programa 3D', go('obj')), option('PIPE', 'Script editable del motor bob', go('pipe')));
  } else box.append(el('p', {}, 'Selecciona un mueble para exportarlo por separado.'));
  const n = slug(project.name), all = f => () => deliver(`${n}.${f}`, () => exportRoom(studio, project, f), msg);
  box.append(el('h3', {}, 'Habitación completa'), option('GLB', 'Paredes, suelo y todos los muebles', all('glb')), option('PIPE', 'Script de bob de toda la escena', all('pipe')));
  openDialog('Exportar', false, box, msg);
};
$('archivo').onclick = () => {
  const msg = el('p', { role: 'status' });
  openDialog('Proyecto', false, el('div', { className: 'op' },
    option('Guardar', 'Un archivo para conservar o compartir', () => deliver(`${slug(project.name)}.json`, async () => ({ blob: new Blob([JSON.stringify(project, null, 1)], { type: 'application/json' }) }), msg)),
    option('Abrir', 'Carga un proyecto guardado', () => $('abrir').click()),
    el('h3', {}, 'Empezar desde una habitación'), el('div', { className: 'fila', style: 'margin:0' }, ...Object.keys(PRESETS).map(k => el('button', { style: 'display:block;min-height:40px', onclick: () => { replaceProject(PRESETS[k]); dlg.close(); } }, k)))),
    msg, el('p', {}, 'Los cambios se guardan solos. Si empiezas otra habitación puedes volver con Deshacer.'));
};
$('abrir').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const p = JSON.parse(await f.text()); if (!p || !p.room || !Array.isArray(p.items)) throw 0; replaceProject(p); dlg.close(); } catch { $('d-cuerpo').querySelector('[role=status]').textContent = 'Ese archivo no es un proyecto de Furniture & Home Studio.'; }
};
$('imagen').onclick = async () => {
  const img = el('img', { id: 'foto', alt: 'Imagen de la escena' }), msg = el('p', { role: 'status' }), row = el('div', { className: 'fila' }); let blob = await studio.snapshot(), url, ctl = null;
  const show = b => { blob = b; if (url) URL.revokeObjectURL(url); img.src = url = URL.createObjectURL(b); }; show(blob);
  row.append(el('button', { className: 'pri', onclick: () => deliver(`${slug(project.name)}.png`, async () => ({ blob }), msg) }, 'Guardar PNG'));
  if (backend.bob) {
    const run = async (size, spp) => {
      ctl?.abort(); const me = ctl = new AbortController(), t0 = performance.now(), tick = setInterval(() => msg.textContent = `bob está calculando la luz… ${((performance.now() - t0) / 1000).toFixed(0)} s`, 250);
      try { const only = studio.mode === 'item' ? studio.selected() : null, a = studio.camera.aspect, w = a >= 1 ? size : Math.round(size * a), h = Math.round(w / a);
        const r = await bob('render', { script: renderPipe(project, studio.bobCamera(), { size: [w, h], spp, only }) }, me.signal); show(await studio.onStage(r.blob)); msg.textContent = `Render de ${w} × ${h} en ${((performance.now() - t0) / 1000).toFixed(1)} s.`; }
      catch (e) { if (e.name !== 'AbortError') msg.textContent = `No se pudo renderizar: ${e.message}`; } finally { clearInterval(tick); }
    };
    row.append(el('button', { onclick: () => run(840, 32) }, 'Render rápido'), el('button', { onclick: () => run(1600, 200) }, 'Render de calidad'));
  } else msg.textContent = backend.app ? 'Es la vista actual. Para renders fotorrealistas hace falta WSL (Windows Subsystem for Linux).' : 'Es la vista actual. Los renders fotorrealistas con bob están en la aplicación de escritorio.';
  openDialog('Imagen', true, img, row, msg); onClose = () => { ctl?.abort(); URL.revokeObjectURL(url); };
};

// ---------------------------------------------------------------- eventos
$('deshacer').onclick = () => step(past, future); $('rehacer').onclick = () => step(future, past);
$('modo-room').onclick = () => setMode('room'); $('modo-item').onclick = () => setMode('item');
$('nombre').oninput = e => project.name = e.target.value; $('nombre').onchange = () => { project.name = project.name.trim() || 'Mi habitación'; $('nombre').value = project.name; commit(); };
$('vistas').onclick = e => { const v = e.target.dataset.v; if (!v) return; studio.frameView(true, v); press($('vistas').querySelectorAll('button'), b => b.dataset.v === v); };
const acts = { izq: () => rotate(15), der: () => rotate(-15), dup: () => { const i = studio.selected(); if (i) add(structuredClone(i)); }, editar: () => setMode('item'), del: remove };
$('barra').onclick = e => acts[e.target.closest('button')?.dataset.a]?.();
document.querySelectorAll('nav button,#ajustes>.seg button').forEach(b => b.onclick = () => { tab = b.dataset.t; drawTabs(); });
addEventListener('keydown', e => {
  if (dlg.open) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, typing = e.target.matches('input:not([type=range],[type=checkbox],[type=color]),select');
  if (typing && !(ctrl && k === 's')) return;
  const go = f => { e.preventDefault(); f(); };
  if (ctrl) { if (k === 'z') go(() => e.shiftKey ? step(future, past) : step(past, future)); if (k === 'y') go(() => step(future, past)); if (k === 'd') go(acts.dup); if (k === 's') go(() => { flush(); $('archivo').click(); }); return; }
  if (k === 'delete' || k === 'backspace') go(remove); if (k === 'r') go(() => rotate(e.shiftKey ? 15 : -15)); if (k === 'escape') go(() => studio.mode === 'item' ? setMode('room') : select(null));
  const m = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k], it = studio.selected();
  if (m && it && studio.mode === 'room' && e.target.type !== 'range') go(() => { const s = e.shiftKey ? .01 : .05; it.x += m[0] * s; it.y += m[1] * s; clampToRoom(it, project.room); studio.refresh(); });
});
addEventListener('keyup', e => e.key.startsWith('Arrow') && commit());

// ---------------------------------------------------------------- arranque
await connect();
const saved = await loadProject();
setProject(saved?.room ? saved : PRESETS.Dormitorio); last = JSON.stringify(project); history();
studio.frameView(false); $('cargando').remove(); setMode('room');
requestAnimationFrame(() => {
  const th = studio.thumbnails(CATALOG.map(d => normalizeItem({ type: d.id }, 0)));
  $('tarjetas').replaceChildren(...CATALOG.map((d, i) => el('button', { onclick: () => add({ type: d.id }), 'aria-label': `Añadir ${d.name.toLowerCase()}` }, th[i], d.name))); studio.invalidate(true);
});
if (matchMedia('(max-width:820px)').matches) { tab = 'catalogo'; drawTabs(); }
window.__studio = studio;
