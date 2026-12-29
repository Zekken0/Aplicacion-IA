import { VISTE_MARCO } from './arte.js';
import { vestida } from './escaleras.js';
import { CARDS, CATEGORIES, DEF, normalizeItem, itemSize, itemName, clamp } from './catalog.js';
import { addImage, IMAGES } from './images.js';
import { direccion, esTele, pega } from './tele.js';
import { abreVideo, guardaVideo } from './videos.js';
import { CINTA } from './cinta.js';
import { usedImages, bakeTextures, fromZip, SITES, KINDS } from './textures.js';
import { aspectoPanel } from './panelaspecto.js';
import { plano } from './aspecto.js';
import { openImage, cutout, record } from './imagetools.js';
import { MATERIALS, MATERIAL, FLOORS, FLOOR } from './materials.js';
import { itemWear } from './house.js';
import { WALLS, STYLES, normalizeRoom, normalizeOpening, overlaps, collisions, wallLength, clampToRoom, findSpot, hang, wallOf, alongWall, riders, carry, settle } from './room.js';
import { normalizeProject, settleAll, allItems } from './project.js';
import { yardSpot, neighbours, resizeRoom, borrowed, fitPlot } from './house.js';
import { housePanels } from './panelcasa.js';
import { kitPanels } from './panelkit.js';
import { library } from './biblioteca.js';
import { PESOS } from './ligero.js';
import { freePanels } from './panellibre.js';
import { separar } from './conjunto.js';
import { MODULOS } from './modular.js';
import { fit, pieza } from './kit.js';
import { openingPanels } from './panelhuecos.js';
import { retrato } from './huecos.js';
import { elegirMaterial, plegar, cerrarPaleta } from './paleta.js';
import { PORTADAS, GRUPOS, tarjeta } from './portadas.js';
import { EPOCAS, generate } from './generador.js';
import { castlePanels } from './panelcastillo.js';
import { mover } from './castillos.js';
import { PRESETS, CASAS } from './presets.js';
import { Studio } from './studio.js';
import { renderPipe } from './pipe.js';
import { encendido, esLampara, seEnciende } from './luces.js';
import { esInterruptor, lamparasDe, algunaEncendida } from './interruptores.js';
import { exportItem, exportRoom, exportHouse } from './export.js';
import { ESTADOS } from './superficies.js';
import { exportGame, exportGameItem, blenderJob, blenderScene, exportKit, kitSet, weights, MOTORES } from './juego.js';
import { backend, connect, loadProject, autosave, flush, saveFile, bob, blender, openPage } from './backend.js';

const $ = id => document.getElementById(id), dlg = $('dialogo');
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; };
const press = (nodes, f) => nodes.forEach(b => b.setAttribute('aria-pressed', f(b)));
const cm = v => Math.round(v * 100);

let project, past = [], future = [], last = '', tab = 'mueble', nextId = 1; const izq = { house: 'construir', room: 'objetos', kit: 'construir', castle: 'construir', item: 'objetos' };
const studio = new Studio($('lienzo'), $('cotas'), {
  hueco: () => { if (!studio.poner) { tab = 'mueble'; drawAll(); } else { drawItem(); drawList(); huecos.draw(); } }, nocabe: pared => note(pared ? 'Ahí no cabe: hay otra o falta pared' : studio.mode === 'castle' ? 'Pulsa en una torre, un muro o un palacio' : 'Pulsa en una pared', false, 2000),
  select: id => select(id), commit: () => commit(), open: () => setMode('item'),
  drawn: (pts, close) => pts ? free.drawn(pts, close) : free.press(),
  ghost: (e, first) => pieces.ghost(e, first), paint: it => pieces.paint(it),
  moving: it => { const z = $('i-z'); if (z) for (const e of [z, $('i-z-n')]) e.value = Math.round(it.z * 100); const r = $('i-rot'); if (r) for (const e of [r, $('i-rot-n')]) if (e) e.value = it.rot; },
  status: () => { note(trouble()); drawList(); drawAbrir(); },
  walk: on => { document.body.classList.toggle('paseando', on); drawAll(); if (!on) panels.alSalir(); }, selectRoom: id => pickRoom(id), openRoom: id => openRoom(id), roomMoved: () => { fitPlot(project); studio.refresh(); },
});
const trouble = () => studio.lost?.size ? 'Hay habitaciones que se pisan: sepáralas' : studio.bad?.size ? studio.mode === 'kit' ? 'Hay piezas repetidas en el mismo sitio' : studio.mode === 'house' ? 'Hay objetos que chocan con otros o con la casa' : 'Hay muebles que se solapan' : '';
let noteTimer;
function note(text, ok = false, ms = 0) {
  if (!text && noteTimer) return; clearTimeout(noteTimer); noteTimer = 0;
  $('aviso').textContent = text; $('aviso').className = ok ? 'ok' : '';
  if (ms) noteTimer = setTimeout(() => { noteTimer = 0; note(trouble()); }, ms);
}

// ---------------------------------------------------------------- estado
function setProject(raw, { reframe = false, keep = false } = {}) {
  project = normalizeProject(raw); nextId = Math.max(0, ...allItems(project).map(i => i.id)) + 1; studio.project = project;
  if (!keep || !studio.selected()) studio.sel = null; if (!keep || !project.rooms.some(r => r.id === studio.roomSel)) studio.roomSel = null; if (!keep) studio.level = null;
  if (studio.mode === 'item' && !studio.sel) setMode(home(), false);
  $('nombre').value = project.name; if (!keep) studio.olvida(); studio.setProject(project, reframe); faz.draw(); drawAll();
}
/** Proyecto con sus imágenes dentro, para guardarlo en disco. */
const fullText = () => JSON.stringify({ ...project, images: usedImages(project) });
backend.full = () => note('No cabe en el navegador: guarda el proyecto en un archivo', false, 6000);
/** Punto de deshacer: se guarda el estado anterior solo si algo cambió. */
function commit() {
  const now = JSON.stringify(project); if (now === last) return;
  if (last) { past.push(last); if (past.length > 100) past.shift(); }
  future = []; last = now; autosave(fullText); history();
}
function history() { $('deshacer').disabled = !past.length; $('rehacer').disabled = !future.length; }
function step(from, to) {
  if (!from.length) return; to.push(last); last = from.pop();
  studio.hueco = null; if (tab === 'mueble' && !studio.selected()) tab = 'sala'; setProject(JSON.parse(last), { keep: true });
  autosave(fullText); history();
}
const cambia = (...a) => replaceProject(...a), replaceProject = (raw, mode = raw.rooms?.length > 1 ? 'house' : 'room') => { setProject(raw); setMode(mode); commit(); };
/** Modo al que se vuelve desde el taller. */
const home = () => studio.scope === 'castle' ? 'castle' : studio.scope === 'kit' ? 'kit' : studio.scope === 'yard' ? 'house' : 'room';
function pickRoom(id) { studio.selectRoom(id); const r = studio.picked(); if (r && studio.level !== null && r.level !== studio.level) studio.setLevel(r.level); tab = 'sala'; drawAll(); }
function openRoom(id, item = null) { project.active = id; studio.sel = item; studio.roomSel = null; if (studio.mode === 'room') studio.setProject(project, true); setMode('room'); if (item) { tab = 'mueble'; drawTabs(); } }

function select(id) { if (id === null && studio.mode === 'item') return; studio.select(id); if (id) tab = 'mueble'; else if (tab === 'mueble') tab = 'sala'; drawAll(); }
function setMode(m, draw = true) {
  if (m !== studio.mode) { free.stop(); huecos.parar(); cerrarPaleta(); }
  if (m === 'item' && !studio.selected()) { const L = studio.list(); if (!L.length) return note('Añade primero un objeto del catálogo', true, 2500); studio.sel = L.at(-1).id; }
  studio.paseo?.stop(); const was = studio.mode; if (m !== 'item' && ({ house: 'yard', kit: 'kit', castle: 'castle' }[m] || 'room') !== studio.scope && was !== m && !(m === 'room' && studio.selectedIn(project.items))) studio.sel = null; if (['kit', 'castle'].includes(m) && was !== m && was !== 'item') tab = 'sala'; if (m === 'house' && was === 'room') { studio.sel = null; tab = tab === 'mueble' ? 'sala' : tab; }
  studio.setMode(m); document.body.dataset.modo = m; $('modo-casa').setAttribute('aria-pressed', m === 'house'); $('modo-kit').setAttribute('aria-pressed', m === 'kit'); $('modo-castillo').setAttribute('aria-pressed', m === 'castle'); if (m !== 'item' && m !== 'castle' && $('categoria').value === 'Castillo') $('categoria').value = ''; if (m === 'castle') $('categoria').value = 'Castillo'; else if (was !== m && (m === 'house') !== ['Exterior', 'Medieval', 'Futurista'].includes($('categoria').value)) $('categoria').value = m === 'house' ? 'Exterior' : ''; drawCards(); $('modo-room').setAttribute('aria-pressed', m === 'room'); $('modo-item').setAttribute('aria-pressed', m === 'item');
  $('vistas').hidden = m === 'item'; $('v-pasear').hidden = m !== 'room'; press($('vistas').querySelectorAll('[data-v]'), b => b.dataset.v === studio.view); if (draw) drawAll();
}
function add(raw) {
  if (studio.scope === 'castle') { if (castle.valid(raw) || !DEF[raw.type].modulo && raw.type !== 'conjunto' && (DEF[raw.type].mount === 'suelo' || studio.level !== null && DEF[raw.type].mount !== 'tejado')) return castle.add(raw); setMode('room'); } else if (castle.valid(raw) && raw.type !== 'conjunto') { setMode('castle'); return castle.add(raw); }
  const mod = DEF[raw.type].modulo, set = raw.type === 'conjunto'; if (mod && studio.scope !== 'kit') setMode('kit'); if (mod) return pieces.add(raw);
  if (studio.scope === 'kit') { if (set) { const s = normalizeItem(raw, 0); if (s && pieces.addSet(s)) return; } setMode('room'); }
  if (set && studio.scope === 'room' && raw.parts.some(q => DEF[q.type]?.modulo)) setMode('house'); // un edificio va fuera
  if (studio.scope === 'yard' && ['pared', 'techo'].includes(DEF[raw.type].mount)) { setMode('room'); note(`${DEF[raw.type].name}: colocado dentro de «${project.entry.name}»`, true, 3500); }
  const yard = studio.scope === 'yard', it = normalizeItem(raw, nextId++), L = studio.list(); L.push(it); if (yard && DEF[it.type].mount === 'tejado' && studio.level !== null) studio.level = null;
  if (yard) fitPlot(project); const place = () => yardSpot(project, it, i => L.some(o => o !== i && overlaps(i, o))), plot = project.house.plot; let free = yard ? place() : findSpot(it, L, project.room); while (yard && set && !free && Math.max(plot.w, plot.d) < 60) { plot.w = Math.min(60, plot.w + 4); plot.d = Math.min(60, plot.d + 4); free = place(); } // el terreno crece hasta que quepa
  studio.syncItem(it); select(it.id); if (studio.mode === 'item') studio.frameView(true); commit();
  if (!free && !DEF[it.type].flat) note(yard ? 'No queda sitio libre: muévelo o amplía el terreno' : 'No queda hueco libre: muévelo o amplía la habitación', false, 3500);
}
function remove() {
  if (studio.hueco) { const c = studio.hueco; studio.hueco = null; studio.huecos.quitar(c); drawAll(); return commit(); }
  const it = studio.selected(), L = studio.list(); if (!it) return studio.picked() ? panels.removeRoom() : undefined; L.splice(L.indexOf(it), 1); studio.sel = null;
  if (studio.mode === 'item') setMode(home(), false); studio.setProject(project); drawAll(); commit();
}
/** Cambia la posición de un mueble y se lleva lo que tenga encima. */
function moveItem(it, change) { if (studio.scope === 'castle') { mover(studio.list(), it, change); return studio.refresh(); } if (studio.scope === 'kit') { change(it); return studio.refresh(); } const list = riders(it, studio.list()); change(it); if (DEF[it.type].mount !== 'pared') clampToRoom(it, studio.bounds()); carry(it, list); studio.refresh(); }
function rotate(a) {
  if (studio.scope === 'kit' && studio.mode !== 'item') return pieces.rotate(a); const it = studio.selected(); if (!it) return;
  if (DEF[it.type].mount === 'pared') hang(it, project.room, 'neso'['neso'.indexOf(wallOf(it)) + (a < 0 ? 1 : 3) & 3], 0); else moveItem(it, i => i.rot = (i.rot + a + 360) % 360);
  studio.refresh(); drawItem(); commit();
}
/** Cambio en vivo de un mueble; se registra al soltar el control. */
function editItem(change) {
  const it = studio.selected(); if (!it) return; if (studio.scope === 'castle') mover(studio.list(), it, change); else change(it);
  const z = it.z; Object.assign(it, normalizeItem(it, it.id)); it.z = z; settleAll(project); studio.syncItem(it); studio.refresh(); heading(it);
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
function colorSelect(id, label, groups, value, color, onSel, onColor, tex) {
  const c = el('input', { type: 'color', id: id + '-c', value: color, ariaLabel: `Color de ${label.toLowerCase()}` }); c.oninput = () => onColor(c.value); c.onchange = () => commit();
  const s = elegirMaterial(id, label, groups, value, v => { c.value = onSel(v); commit(); });
  return el('div', { className: 'mat' }, el('label', { htmlFor: id }, label), c, s, ...(tex ? [texField(id, label, tex)] : []));
}
/** Controles de la textura de una parte. tex = { get, set(t), redraw, size, kind, all? } */
function texField(id, label, tex) {
  const t = tex.get(), pick = () => askTexture(label, tex);
  if (!t) return el('button', { className: 'poner', id: id + '-t', onclick: pick }, 'Poner una textura');
  const upd = (k, v) => tex.set({ ...tex.get(), [k]: v }), im = el('img', { src: IMAGES.get(t.img).src, alt: '' });
  return el('details', { className: 'tex', open: texOpen === id, ontoggle: e => { if (e.target.open) texOpen = id; else if (texOpen === id) texOpen = ''; } }, el('summary', {}, im, 'Ajustar textura'),
    numField(id + '-ts', 'Tamaño', { min: .02, max: 4, step: .01, unit: 'cm' }, t.size, v => upd('size', v)), numField(id + '-tr', 'Giro', { min: 0, max: 345, step: 15, unit: '°' }, t.rot, v => upd('rot', v)),
    numField(id + '-tb', 'Brillo', { min: 0, max: 100, step: 5, unit: '%' }, 100 - t.rough * 100, v => upd('rough', 1 - v / 100)), numField(id + '-tl', 'Relieve', { min: 0, max: 100, step: 5, unit: '%' }, t.relief * 100, v => upd('relief', v / 100)),
    boolField(id + '-tj', 'Disimular uniones', t.soft, v => upd('soft', v)),
    el('div', { className: 'fila' }, el('button', { onclick: pick }, 'Cambiar'), ...(tex.all ? [el('button', { onclick: () => { tex.all(tex.get()); tex.redraw(); commit(); } }, 'En todo el objeto')] : []), el('button', { onclick: () => { tex.set(null); tex.redraw(); commit(); } }, 'Quitar')));
}
let texOpen = '';
const KIND = { Madera: 'madera', Laca: 'madera', Metal: 'metal', Tela: 'tela', Piedra: 'piedra', Otros: 'pared' };
const matGroups = [...new Set(MATERIALS.map(m => m.group).filter(Boolean))].map(g => [g, MATERIALS.filter(m => m.group === g)]);

// ---------------------------------------------------------------- paneles
function heading(it) { const s = $('i-med'); if (s) s.textContent = itemSize(it).map(cm).join(' × ') + ' cm'; }
function drawItem() {
  const box = $('mueble'), it = studio.selected(); if (studio.hueco && studio.huecos.get()) return huecos.fields(box);
  if (!it) return box.replaceChildren(el('p', { className: 'vacio', style: 'margin-top:18px' }, 'Selecciona un objeto en la escena o añade uno del catálogo para cambiar sus medidas y materiales.'));
  const d = DEF[it.type]; if (it.parts) return drawSet(box, it);
  box.replaceChildren(el('div', { className: 'tit' }, el('b', {}, d.name), el('span', { id: 'i-med' })),
    ...(d.img ? [el('div', { className: 'fila' }, el('button', { onclick: () => askImage(d.id) }, it.img ? 'Cambiar imagen' : 'Poner una imagen'), ...(it.img && !d.hidden ? [el('button', { onclick: () => { editItem(i => delete i.img); drawItem(); commit(); } }, 'Quitar')] : []))] : []),
    ...d.params.filter(q => !q.kit).map(q => q.t === 'num' ? numField('p-' + q.k, q.label, q, it.p[q.k], v => editItem(i => { if (d.aspect && i.img) { const k = v / i.p[q.k]; if (q.k === 'w') i.p.h *= k; if (q.k === 'h') i.p.w *= k; } i.p[q.k] = v; }))
      : q.t === 'sel' ? selField('p-' + q.k, q.label, q.opts, it.p[q.k], v => { editItem(i => { i.p[q.k] = v; if (q.k === 'obra' && i.type === 'escaleracasa') i.m = { ...i.m, ...vestida(v) }; if (q.k === 'tipo' && i.m.obra && VISTE_MARCO[v]) i.m = { ...i.m, marco: { id: VISTE_MARCO[v][0], color: VISTE_MARCO[v][1] } }; }); }) : boolField('p-' + q.k, q.label, it.p[q.k], v => editItem(i => i.p[q.k] = v))),
    ...(esTele(it) ? teleFields(it) : []), ...(it.pts ? free.fields(it) : []),
    el('h2', {}, 'Materiales'),
    ...d.slots.filter(s => !s.fixed && !(d.build && s.k === 'vidrio')).map(s => colorSelect('m-' + s.k, s.label, s.natural ? [[s.def === 'hojareal' ? 'Plantas' : 'El suyo', [MATERIAL[s.def]]], ...matGroups] : matGroups, it.m[s.k].id, it.m[s.k].color,
      v => { editItem(i => { const q = i.m[s.k]; i.m[s.k] = q.t ? { ...q, id: v } : { id: v, color: MATERIAL[v].color }; }); return studio.selected().m[s.k].color; }, v => editItem(i => i.m[s.k] = { ...i.m[s.k], color: v }), {
        get: () => studio.selected()?.m[s.k].t, redraw: drawItem, kind: s.natural ? 'planta' : KIND[MATERIAL[it.m[s.k].id].group], size: Math.min(.6, Math.max(.05, Math.max(...itemSize(it)) * .6)),
        set: t => editItem(i => { const q = i.m[s.k]; i.m[s.k] = t ? { ...q, color: q.t ? q.color : '#ffffff', t } : { id: q.id, color: MATERIAL[q.id].color }; }),
        all: t => editItem(i => { for (const o of d.slots) if (!o.fixed && i.m[o.k] && MATERIAL[i.m[o.k].id].id !== 'vidrio') i.m[o.k] = { ...i.m[o.k], color: i.m[s.k].color, t: { ...t } }; }) })),
    ...(studio.scope === 'castle' && studio.mode !== 'item' ? huecos.piezaFields(it) : []), el('h2', {}, 'Desgaste'), selField('i-desgaste', 'Estado', [['', d.modulo ? 'Como todas las piezas' : studio.scope === 'castle' ? 'Como el castillo' : studio.scope === 'yard' ? 'Como la casa' : 'Como el interior de la casa'], ...ESTADOS.map((n, i) => [i, n])], it.w ?? '', v => editItem(i => { if (v === '') delete i.w; else i.w = +v; })),
    el('h2', {}, 'Posición'),
    ...(d.modulo ? pieces.fields(it) : studio.scope === 'castle' ? castle.fields(it) : [d.mount === 'pared' ? numField('i-z', 'Altura desde el suelo', { min: 0, max: Math.max(.05, project.room.h - itemSize(it)[2]), step: .01, unit: 'cm' }, it.z, v => { studio.selected().z = v; studio.refresh(); })
      : numField('i-rot', 'Giro', { min: 0, max: 345, step: 15, unit: '°' }, it.rot, v => moveItem(studio.selected(), i => i.rot = v % 360))]));
  heading(it);
}
/** Lo que pone un televisor: un vídeo del equipo o una página web. */
function teleFields(it) {
  const pone = tv => { const i = studio.selected(); if (tv) { i.tv = { ...tv, ...(i.tv?.bucle === false && { bucle: false }) }; if (!encendido(i)) studio.enciende([i], true, false); } else delete i.tv; studio.syncItem(i); studio.refresh(); drawItem(); drawAbrir(); commit(); };
  const link = el('input', { type: 'url', id: 'i-enlace', placeholder: 'https://…', value: it.tv?.web || '', ariaLabel: 'Enlace de la página' }), va = () => { const u = direccion(link.value); if (!u) return note('Ese enlace no parece correcto. Cópialo entero, con https://', false, 4500); pone({ web: u }); note(pega(u) || 'Enlace puesto. La página se verá en el juego', !pega(u), 6500); }; link.onkeydown = e => { if (e.key === 'Enter') va(); };
  const elige = () => { const f = el('input', { type: 'file', accept: 'video/*', id: 'elegir-video', hidden: true }); f.onchange = async () => { const q = f.files[0]; f.remove(); if (!q) return; note('Guardando el vídeo…', true, 60000); try { const u = URL.createObjectURL(q); try { const v = await abreVideo(u); const min = v.duration / 60; if (!v.videoWidth) throw new Error('Ese archivo no tiene imagen'); pone({ video: await guardaVideo(q), nombre: q.name.replace(/\.[^.]+$/, '') }); note(min > CINTA.minutos ? `Vídeo puesto. Al juego solo pasan los primeros ${CINTA.minutos} minutos; para algo más largo, mira el LEEME` : 'Vídeo puesto y televisor encendido', min <= CINTA.minutos, 6000); } finally { URL.revokeObjectURL(u); } } catch (e) { note(e.message, false, 6000); } }; document.body.append(f); f.click(); };
  return [el('h2', {}, 'Qué se ve'), ...(it.tv ? [el('p', { className: 'vacio', id: 'i-tele' }, it.tv.web ? `Página: ${new URL(it.tv.web).hostname}` : `Vídeo: ${it.tv.nombre}`)] : []), el('div', { className: 'fila' }, el('button', { onclick: elige }, it.tv?.video ? 'Cambiar vídeo' : 'Poner un vídeo'), ...(it.tv ? [el('button', { onclick: () => pone(null) }, 'Quitar')] : [])),
    el('div', { className: 'campo enlace' }, el('label', { htmlFor: 'i-enlace' }, 'O una página web'), link, el('button', { onclick: va }, 'Poner enlace')), ...(it.tv?.video ? [boolField('i-bucle', 'Repetir al terminar', it.tv.bucle !== false, v => { const i = studio.selected(); if (v) delete i.tv.bucle; else i.tv.bucle = false; studio.syncItem(i); studio.refresh(); })] : [])];
}
/** Panel de un conjunto: nombre, desgaste, giro y volver a separarlo. */
function drawSet(box, it) {
  const name = el('input', { type: 'text', id: 'c-nombre', value: it.name, maxLength: 40, ariaLabel: 'Nombre del conjunto' }); name.onchange = () => { it.name = name.value = name.value.trim() || 'Conjunto'; commit(); drawList(); };
  const loose = !it.parts.some(q => DEF[q.type].modulo) && (studio.scope === 'room' || !it.parts.some(q => ['pared', 'techo'].includes(DEF[q.type].mount)));
  box.replaceChildren(el('div', { className: 'tit' }, name), el('p', { className: 'vacio' }, `Conjunto de ${it.parts.length} objetos, `, el('span', { id: 'i-med' })),
    selField('i-desgaste', 'Desgaste', [['', studio.scope === 'yard' ? 'Como la casa' : 'Como el interior de la casa'], ...ESTADOS.map((n, i) => [i, n])], it.w ?? '', v => { if (v === '') delete it.w; else it.w = +v; studio.syncItem(it); studio.refresh(); }),
    numField('i-rot', 'Giro', { min: 0, max: 345, step: 15, unit: '°' }, it.rot, v => moveItem(studio.selected(), i => i.rot = v % 360)),
    ...(loose ? [el('div', { className: 'fila' }, el('button', { onclick: () => { const L = studio.list(), K = separar(it).map(q => normalizeItem(q, nextId++)); L.splice(L.indexOf(it), 1, ...K); studio.sel = null; if (studio.mode === 'item') setMode(home(), false); settleAll(project); studio.setProject(project); drawAll(); commit(); } }, 'Separar en objetos sueltos'))] : []));
  heading(it);
}
function editRoom(change) {
  const e = project.entry, r = structuredClone(e.room); change(r); const n = normalizeRoom(r);
  if (project.rooms.length > 1) for (const [k, a, b] of [['w', 'e', 'o'], ['d', 'n', 's']]) { // en una casa crece hacia el lado libre y los vecinos no se mueven
    const delta = n[k] - e.room[k]; if (!delta) continue; const free = s => !neighbours(project, e, s).length; e.room = { ...n, w: e.room.w, d: e.room.d, openings: e.room.openings }; resizeRoom(e, free(a) || !free(b) ? a : b, delta); n[k] = e.room[k]; n.openings = e.room.openings;
  }
  e.room = normalizeRoom(n); for (const q of project.rooms) if (q.level === e.level && q.room.h !== e.room.h) { q.room.h = e.room.h; settle(q); }
  settle(e); studio.syncRoom(); studio.refresh();
}
const roomTex = (k, color, back, kind) => ({ get: () => project.room[k], redraw: drawRoom, kind, size: 1, set: t => editRoom(x => { x[color] = !t ? back(x) : x[k] ? x[color] : '#ffffff'; if (t) x[k] = t; else delete x[k]; }) });
function drawRoom() {
  if (studio.scope === 'castle') return castle.draw(); if (studio.scope === 'kit') return pieces.draw();
  if (studio.mode === 'house' || studio.scope === 'yard') return panels.draw();
  const name = el('input', { type: 'text', id: 'r-nombre', value: project.entry.name, maxLength: 40, ariaLabel: 'Nombre de la habitación' }); name.oninput = () => { project.entry.name = name.value; }; name.onchange = () => { project.entry.name = name.value.trim() || 'Habitación'; commit(); };
  const r = project.room, m = (min, max) => ({ min, max, step: .05, unit: 'cm' });
  $('sala').replaceChildren(
    el('div', { className: 'tit' }, name, el('span', { id: 'r-area' }, area())),
    ...(project.rooms.length > 1 ? [selField('r-ir', 'Ir a', project.rooms.map(q => [q.id, q.name]), project.active, v => openRoom(+v))] : []),
    ...[['w', 'Ancho', m(1, 14)], ['d', 'Fondo', m(1, 14)], ['h', 'Altura', m(2.2, 4)]].map(([k, l, q]) => numField('r-' + k, l, q, r[k], v => { editRoom(x => x[k] = v); $('r-area').textContent = area(); })),
    el('h2', {}, 'Acabados'),
    (() => { const c = el('input', { type: 'color', id: 'r-pared', value: r.wall }); c.oninput = () => editRoom(x => x.wall = c.value); c.onchange = () => commit(); return el('div', { className: 'campo' }, el('label', { htmlFor: 'r-pared' }, 'Color de las paredes'), c); })(),
    el('div', { className: 'mat' }, texField('r-pared', 'Paredes', roomTex('wallT', 'wall', () => '#e9e2d6', 'pared'))),
    colorSelect('r-suelo', 'Suelo', [['', FLOORS]], r.floor, r.floorColor, v => { editRoom(x => { x.floor = v; if (!x.floorT) x.floorColor = FLOOR[v].color; }); return project.room.floorColor; }, v => editRoom(x => x.floorColor = v), roomTex('floorT', 'floorColor', x => FLOOR[x.floor].color, 'suelo')),
    el('h2', {}, 'Puertas y ventanas'), el('button', { onclick: () => { izq.room = 'huecos'; tab = matchMedia('(max-width:820px)').matches ? 'catalogo' : tab; drawAll(); }, style: 'width:100%' }, 'Poner puertas y ventanas'),
    el('div', { className: 'filas' }, ...r.openings.map((o, i) => { const b = el('button', { onclick: () => { studio.sel = null; studio.hueco = { tipo: 'sala', room: project.active, i }; studio.refresh(); tab = 'mueble'; drawAll(); }, 'aria-current': studio.hueco?.i === i }), d = el('span', { className: 'dib' }); d.innerHTML = retrato(o.kind, o.style, o.kind === 'puerta' ? o.color : null); b.append(d, el('span', {}, o.style, el('small', {}, `${o.kind === 'puerta' ? 'Puerta' : 'Ventana'} · ${WALLS[o.wall].toLowerCase()}`))); return b; })));
}
const area = () => `${(project.room.w * project.room.d).toFixed(1).replace('.', ',')} m²`;
let listKey;
function drawList() {
  if (!project) return; const yard = studio.scope === 'yard', kit = studio.scope === 'kit', L = studio.list(), key = JSON.stringify([L.map(i => [i.id, i.type, i.name, kit ? i.n : itemSize(i)]), studio.sel, [...(studio.bad || [])], yard && [studio.roomSel, [...(studio.lost || [])], project.rooms.map(r => [r.name, r.level, r.room.w, r.room.d])], project.active]); if (key === listKey) return; listKey = key;
  const fort = studio.scope === 'castle'; $('donde').textContent = fort ? 'En el castillo' : kit ? 'Piezas colocadas' : yard ? 'En la casa' : 'En la habitación'; $('cuenta').textContent = yard ? '' : L.length || '';
  $('lista').replaceChildren(...(yard ? [...panels.rows(), ...(L.length ? [el('li', { className: 'planta' }, 'Exterior')] : [])] : []), ...L.map(i => el('li', { className: studio.bad?.has(i.id) ? 'mal' : '' }, el('button', { onclick: () => { select(i.id); if (studio.mode === 'item') studio.frameView(true); }, 'aria-current': i.id === studio.sel }, itemName(i), el('small', {}, kit ? studio.bad?.has(i.id) ? 'repetida' : i.n ? `planta ${i.n}` : 'planta baja' : studio.bad?.has(i.id) ? yard ? 'choca' : 'se solapa' : itemSize(i).slice(0, 2).map(cm).join(' × '))))));
  if (!L.length && !yard) $('lista').append(el('li', { className: 'vacio' }, fort ? 'Todavía no hay piezas. Construye un castillo o elige una torre arriba.' : kit ? 'Todavía no hay piezas. Levanta un edificio o elige una arriba.' : 'Todavía no hay muebles.'));
}
function drawTabs() {
  document.body.dataset.tab = tab; const t = tab === 'catalogo' ? 'mueble' : tab;
  $('mueble').hidden = t !== 'mueble'; $('sala').hidden = t !== 'sala'; press($('ajustes').querySelectorAll('.seg button'), b => b.dataset.t === t); press(document.querySelectorAll('nav button'), b => b.dataset.t === tab);
}
function drawAll() { drawPestanas(); free.build.hidden = !['house', 'room'].includes(studio.mode); free.press(); free.hour(); const h = studio.scope === 'yard', kit = studio.scope === 'kit'; const fort = studio.scope === 'castle'; pieces.build.hidden = !kit; castle.build.hidden = !fort; $('desde-imagen').hidden = $('categoria').hidden = kit || fort && studio.level === null; if (fort && studio.level !== null && ['', 'Castillo'].includes($('categoria').value)) $('categoria').value = 'Medieval'; else if (fort && studio.level === null) $('categoria').value = 'Castillo'; drawCards(); document.querySelectorAll('[data-t=sala]').forEach(b => { b.textContent = fort ? 'Castillo' : kit ? 'Edificio' : h ? 'Casa' : 'Habitación'; }); $('v-in').hidden = studio.mode === 'house' || kit || fort; panels.build.hidden = !h; $('volver').hidden = studio.mode !== 'room'; panels.drawLevels(); if (kit) pieces.drawLevels(); if (fort) castle.drawLevels(); pieces.press(); drawItem(); drawRoom(); drawList(); drawTabs(); $('barra').hidden = !studio.selected(); $('barra').querySelector('[data-a=editar]').hidden = studio.mode === 'item'; }

// ---------------------------------------------------------------- catálogo
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COLS = 12; // miniaturas por fila en img/catalogo.webp (ver tools/miniaturas.cjs)
$('categoria').append(el('option', { value: '' }, 'Toda la casa'), ...CATEGORIES.filter(c => c !== 'Modular' && c !== 'Castillo').map(c => el('option', { value: c }, c)));
const cards = CARDS.map((d, i) => {
  const m = el('span', { className: 'mini' }); m.style.backgroundPosition = `${-(i % COLS) * 88}px ${-Math.floor(i / COLS) * 88}px`;
  return { d, key: plain(`${d.name} ${d.cat}`), node: el('button', { onclick: () => add({ type: d.id }), 'aria-label': `Añadir ${d.name.toLowerCase()}` }, m, d.name) };
});
function drawCards() {
  const q = plain($('buscar').value.trim()).split(/\s+/), c = $('categoria').value, h = studio.scope === 'yard', kit = studio.scope === 'kit', fort = studio.scope === 'castle', L = cards.filter(k => fort ? (studio.level !== null ? !k.d.modulo && !k.d.castillo && k.d.mount !== 'tejado' && (q.join('') || k.d.cat === c) : q.join('') ? !k.d.modulo && k.d.mount === 'suelo' : k.d.castillo) && q.every(w => k.key.includes(w)) : !!k.d.modulo === kit && !k.d.castillo && (h ? !['pared', 'techo'].includes(k.d.mount) && k.d.id !== 'escaleracasa' : k.d.mount !== 'tejado') && (kit || !c || k.d.cat === c) && q.every(w => k.key.includes(w)));
  $('tarjetas').replaceChildren(...(L.length ? L.map(k => k.node) : [el('p', { className: 'vacio' }, 'Nada con ese nombre. Prueba otra palabra o créalo desde una imagen.')]));
}
$('buscar').oninput = drawCards; $('categoria').onchange = drawCards;

// ---------------------------------------------------------------- crear desde una imagen
const USES = [ // [tipo, etiqueta, ¿recorta el fondo?, alto inicial]
  ['recorte', 'Silueta 3D recortada', true, .5], ['torneado', 'Objeto redondo (jarrón, lámpara, botella)', true, .35], ['cuadro', 'Cuadro', false, .7],
  ['cartel', 'Póster', false, .85], ['televisorpared', 'Pantalla de televisor', false, 0], ['alfombra', 'Alfombra', false, 1.6]];
let target = null;
function askImage(type = null) { target = type; $('elegir-imagen').click(); }
$('desde-imagen').onclick = () => askImage();
$('elegir-imagen').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importImage(f, target); };
/** Medidas del objeto con las proporciones de la imagen. */
function sized(type, ar, h) {
  const q = k => DEF[type].params.find(x => x.k === k), fitTo = (k, v) => clamp(v, q(k).min, q(k).max);
  if (type === 'alfombra') { const s = Math.min(1, q('w').max / (h * ar), q('d').max / h); return { w: fitTo('w', h * ar * s), d: fitTo('d', h * s), forma: 'Rectangular' }; }
  const s = Math.min(1, q('w').max / (h * ar), q('h').max / h), p = { w: fitTo('w', h * ar * s), h: fitTo('h', h * s) }; if (type === 'recorte') p.d = clamp(h * s * .08, .01, .2); return p;
}
async function importImage(file, into = null) {
  if (typeof into === 'function') return into(file);
  let src; try { src = await openImage(file); } catch (e) { return note(e.message, false, 4500); }
  const it = studio.selected();
  if (into && it?.type === into && !DEF[into].hidden) { const id = addImage(record(src)); editItem(i => i.img = id); drawItem(); return commit(); }
  let use = USES.find(u => u[0] === into) || USES[0], tol = 22, cut = null, height = use[3];
  const box = el('div', { className: 'previa' }), msg = el('p', { role: 'status' }), extra = el('div'), ok = el('button', { className: 'pri', style: 'margin-top:14px;min-height:42px;width:100%' }, 'Crear y colocar');
  const btns = USES.map(u => el('button', { onclick: () => { use = u; height = u[3]; redraw(true); } }, u[1]));
  function redraw(fields) {
    btns.forEach((b, i) => b.setAttribute('aria-pressed', USES[i] === use)); cut = use[2] ? cutout(src, tol) : null; let view = src;
    if (cut) {
      const s = cut.canvas, c = el('canvas', { width: s.width, height: s.height }), g = c.getContext('2d'); g.beginPath();
      if (use[0] === 'torneado') { const n = cut.profile.length, y = i => s.height * (1 - i / (n - 1)); cut.profile.forEach((r, i) => g.lineTo(s.width * (.5 - r), y(i))); [...cut.profile].reverse().forEach((r, i) => g.lineTo(s.width * (.5 + r), y(n - 1 - i))); }
      else cut.outline.forEach(([x, y]) => g.lineTo((x + .5) * s.width, (1 - y) * s.height));
      g.closePath(); g.clip(); g.drawImage(s, 0, 0); view = c;
    }
    box.replaceChildren(view); ok.disabled = use[2] && !cut;
    msg.textContent = !use[2] ? '' : cut ? use[0] === 'torneado' ? 'Se gira el contorno alrededor de su eje, así que sirve para objetos redondos vistos de frente.' : 'Se recorta el objeto y se le da grosor, con la foto por delante y por detrás.' : 'No se distingue el objeto del fondo. Ajusta el recorte o usa una foto con fondo liso.';
    if (fields) extra.replaceChildren(...(use[2] ? [numField('im-tol', 'Recorte del fondo', { min: 4, max: 120, step: 1, unit: '' }, tol, v => { tol = v; redraw(); })] : []), ...(use[3] ? [numField('im-alto', use[0] === 'alfombra' ? 'Fondo' : 'Alto', { min: .05, max: 2.4, step: .01, unit: 'cm' }, height, v => { height = v; })] : []));
  }
  ok.onclick = () => {
    const id = addImage(record(cut ? cut.canvas : src, cut)), type = use[0]; if (!id) return void (msg.textContent = 'La imagen pesa demasiado.');
    dlg.close(); add({ type, img: id, p: use[3] ? sized(type, cut ? cut.ar : src.width / src.height, height) : {} });
  };
  redraw(true); openDialog('Crear desde una imagen', false, box, el('div', { className: 'usos' }, ...btns), extra, msg, ok);
}
// ---------------------------------------------------------------- texturas
let onDrop = null; // con el diálogo de texturas abierto, lo que se suelta o pega va a él
function askTexture(label, tex) {
  const msg = el('p', { role: 'status' }), t = tex.get();
  const put = img => { dlg.close(); tex.set(t ? { ...t, img } : { img, size: tex.size, rot: 0, rough: .6, relief: 0, soft: true }); tex.redraw(); commit(); };
  const load = async file => {
    msg.textContent = 'Preparando la textura…';
    try { const f = /\.zip$/i.test(file.name) || /zip/.test(file.type) ? await fromZip(file) : file, id = addImage(record(await openImage(f, 1024))); if (!id) throw new Error('No se pudo usar esa imagen: es demasiado alargada o pesada.'); mine.add(id); put(id); }
    catch (e) { msg.textContent = e.message; }
  };
  const have = [...new Set([...mine, ...Object.keys(usedImages(project))])].filter(k => IMAGES.has(k));
  const links = el('div', { className: 'webs' }), kind = el('select', { id: 'web-tipo', ariaLabel: 'Tipo de textura' }, ...Object.entries(KINDS).map(([k, v]) => el('option', { value: k }, v))); kind.value = tex.kind || 'madera';
  const draw = () => links.replaceChildren(...SITES.filter(s => s.url[kind.value]).map(s => { const u = s.at(s.url[kind.value]); return el('a', { href: u, target: '_blank', rel: 'noopener', onclick: e => { e.preventDefault(); openPage(u); } }, el('b', {}, s.name), s.note); })); kind.onchange = draw; draw();
  openDialog(`Textura: ${label.toLowerCase()}`, false,
    el('button', { className: 'pri', id: 'tex-importar', style: 'min-height:42px;width:100%', onclick: () => { target = load; $('elegir-textura').click(); } }, 'Importar textura de mi equipo'),
    ...(have.length ? [el('h3', {}, 'Tus texturas'), el('div', { className: 'mias' }, ...have.map((k, i) => { const b = el('button', { onclick: () => put(k), ariaLabel: `Usar la textura ${i + 1}` }); b.style.backgroundImage = `url(${IMAGES.get(k).src})`; return b; }))] : []),
    el('section', { className: 'web' }, el('h3', {}, 'Buscar texturas gratis'), kind, links, el('p', {}, 'Se abren en tu navegador. Descarga la de 1K o 2K en JPG e impórtala aquí: también vale el ZIP completo, sin descomprimir.')), msg);
  onDrop = load; const prev = onClose; onClose = () => { onDrop = null; prev?.(); };
}
const mine = new Set(); // importadas en esta sesión
$('elegir-textura').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f && typeof target === 'function') target(f); };

const stage = $('escena'), hasFile = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); stage.classList.add('suelta'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) stage.classList.remove('suelta'); });
addEventListener('drop', e => { if (!hasFile(e)) return; e.preventDefault(); stage.classList.remove('suelta'); const f = e.dataTransfer.files[0]; if (f && onDrop) onDrop(f); else if (f && !dlg.open) importImage(f); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f && (onDrop || !dlg.open)) { e.preventDefault(); (onDrop || importImage)(f); } });

// ---------------------------------------------------------------- diálogos
let onClose = null;
dlg.addEventListener('close', () => { onClose?.(); onClose = null; });
const faz = aspectoPanel({ $, el, studio, project: () => project, commit, note });
const panels = housePanels({ libres: () => { free.stop(); huecos.parar(); }, relief: () => free.relief(), $, el, studio, numField, selField, boolField, colorSelect, matGroups, note, commit, drawList, drawAll, pickRoom, openRoom, add, project: () => project, newId: () => nextId++, show: t => { tab = t; drawTabs(); }, fresh: raw => replaceProject(raw, 'house'),
  freeIn: (it, r) => { clampToRoom(it, r.room); return !r.items.some(o => overlaps(it, o)); }, replace: (raw, sel = null) => { const l = studio.level; setProject(raw, { keep: true }); studio.level = l === null ? null : Math.min(l, Math.max(...project.rooms.map(r => r.level))); studio.roomSel = sel; studio.sel = null; studio.setProject(project); drawAll(); } });
const pieces = kitPanels({ $, el, studio, numField, selField, colorSelect, matGroups, note, commit, drawAll, drawItem, select, project: () => project, newId: () => nextId++, cards: f => cards.forEach(c => c.node.setAttribute('aria-pressed', f(c))), library: () => shelf.open(), toYard: it => { setMode('house'); add(it); studio.frameView(true); } });
const castle = castlePanels({ $, el, studio, numField, selField, colorSelect, matGroups, note, commit, drawAll, select, project: () => project, newId: () => nextId++, library: () => shelf.open() });
const huecos = openingPanels({ $, el, studio, numField, selField, boolField, note, commit, drawAll, drawItem: () => { drawItem(); drawList(); }, remove, libres: () => { free.stop(); if (studio.brush) pieces.brush(false); }, edit: f => editItem(f), pestana: k => { izq[studio.mode] = k; tab = tab === 'catalogo' || !matchMedia('(max-width:820px)').matches ? tab : 'catalogo'; drawAll(); } });
const shelf = library({ $, el, studio, note, option: (...a) => option(...a), project: () => project, wear: it => itemWear(project, it)?.edad, close: () => dlg.close(), place: raw => add(raw), dialog: (t, ...k) => openDialog(t, false, ...k), deliver: (...a) => deliver(...a) });
const free = freePanels({ $, el, studio, numField, selField, note, commit, project: () => project, newId: () => nextId++, place: it => add(it), put: it => { studio.list().push(it); studio.syncItem(it); select(it.id); commit(); }, edit: f => editItem(f), drawItem: () => drawItem(), redraw: () => drawRoom() });
$('biblioteca').onclick = () => shelf.open(); $('p-construir').append(panels.build, pieces.build, castle.build, free.build); $('p-huecos').append(huecos.build); plegar($('sala')); plegar($('mueble'));
$('pestanas').onclick = e => { const k = e.target.closest('button')?.dataset.p; if (!k) return; if (k !== 'huecos') huecos.parar(); izq[studio.mode] = k; drawPestanas(); };
/** Pestaña del panel izquierdo; cada modo recuerda la suya. */
function drawPestanas() {
  const m = studio.mode, item = m === 'item', kit = studio.scope === 'kit'; if (kit && izq.kit === 'huecos') izq.kit = 'construir'; const k = item ? 'objetos' : izq[m]; $('pestanas').hidden = item;
  for (const b of $('pestanas').children) { b.setAttribute('aria-pressed', b.dataset.p === k); if (b.dataset.p === 'huecos') b.hidden = kit; if (b.dataset.p === 'objetos') b.textContent = kit || studio.scope === 'castle' && studio.level === null ? 'Piezas' : 'Objetos'; if (b.dataset.p === 'construir') b.textContent = m === 'room' ? 'Muros' : 'Construir'; }
  for (const q of ['construir', 'huecos', 'objetos', 'lista']) $('p-' + q).hidden = q !== k; huecos.draw();
}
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
const button = (t, onclick) => el('button', { onclick }, t);
/** Controles de Blender dentro de Exportar, o cómo conseguirlo si no está. */
function blenderPanel(zone, { version, aviso }, { it, n, msg, check }) {
  if (!version) {
    const ruta = el('input', { type: 'text', id: 'b-ruta', placeholder: 'C:\\Blender\\blender.exe', autocomplete: 'off', spellcheck: false }), use = button('Usar este', async () => { msg.textContent = 'Comprobando Blender…'; try { const r = await blender.use(ruta.value); msg.textContent = `Blender ${r.version} conectado.`; blenderPanel(zone, r, { it, n, msg, check }); } catch (e) { msg.textContent = `No se pudo usar: ${e.message}`; } });
    return zone.replaceChildren(el('p', {}, aviso ? `No puedo usar tu Blender: ${aviso}.` : 'Blender es gratis y no lo encuentro en este equipo. Con él puedes sacar FBX, suavizar cantos y unir texturas.'), option('Web', 'Descargar Blender de su página oficial', () => openPage('https://www.blender.org/download/')),
      el('div', { className: 'juego' }, el('div', { className: 'campo ruta' }, el('label', { htmlFor: 'b-ruta' }, 'Si ya lo tienes, ruta de blender.exe'), ruta), el('div', { className: 'fila' }, use, button('Buscar otra vez', async () => { msg.textContent = 'Buscando Blender…'; const r = await blender.find(); msg.textContent = r.version ? `Blender ${r.version} conectado.` : 'Sigue sin aparecer.'; blenderPanel(zone, r, { it, n, msg, check }); }))));
  }
  const work = async job => {
    const stop = new AbortController(), cancel = button('Cancelar', () => stop.abort()), t0 = performance.now(), say = t => { msg.textContent = `${t}… ${Math.round((performance.now() - t0) / 1000)} s`; }; $('dialogo').addEventListener('close', () => stop.abort(), { once: true, signal: stop.signal });
    for (const b of zone.querySelectorAll('button')) b.disabled = true; msg.after(cancel); say('Preparando el modelo');
    try { await job(stop.signal, t => say(`Blender: ${t}`)); } catch (e) { msg.textContent = stop.signal.aborted ? 'Cancelado.' : `No se pudo: ${e.message}`; }
    cancel.remove(); for (const b of zone.querySelectorAll('button')) b.disabled = false;
  };
  const pack = solo => () => work(async (signal, say) => {
    const r = await blender.run('', await blenderJob(project, solo, { ...game, kit: grupo() }), signal, say), blob = await r.blob(), rep = JSON.parse(r.headers.get('X-Bob-Report') || 'null'), name = `${solo ? slug(itemName(solo)) : n}-blender.zip`, ok = await saveFile(name, blob);
    msg.textContent = ok ? `Guardado ${name} (${(blob.size / 1048576).toFixed(1).replace('.', ',')} MB).` + (rep ? ` Triángulos por nivel: ${rep.modelos[0].lods.map(l => l[0].toLocaleString('es')).join(', ')}.` : '') : 'No se guardó.';
  });
  const show = solo => () => work(async (signal, say) => { const r = await (await blender.run(`/abrir?nombre=${solo ? slug(itemName(solo)) : n}`, await blenderScene(project, solo, { ...game, kit: grupo() }), signal, say)).json(); msg.textContent = `Abriendo Blender. El archivo está en ${r.archivo}`; });
  const kind = game.motor === 'Godot' ? 'GLB' : 'FBX', one = it && itemName(it).toLowerCase();
  zone.replaceChildren(el('p', {}, `Blender ${version} conectado. Usa el motor y las opciones de «Para un juego».`), el('div', { className: 'juego' }, check('biselar', 'Suavizar cantos'), check('hornear', 'Una sola textura por modelo, con sombras de contacto (tarda más)'), check('blend', 'Incluir archivo de Blender editable')),
    option(kind, grupo() ? 'El conjunto y cada pieza por separado, listos para montar' : 'La casa con niveles de detalle, colisiones y texturas', pack(null)), ...(it ? [option(kind, `Solo ${one}, igual de completo`, pack(it))] : []), option('Abrir', grupo() ? 'El conjunto en Blender, pieza a pieza' : 'La casa en Blender, para seguir editándola', show(null)), ...(it ? [option('Abrir', `Solo ${one} en Blender`, show(it))] : []));
}
/** Qué se exporta como grupo de piezas: el edificio modular (true), el castillo o nada. */
const grupo = () => studio.scope === 'castle' ? 'castillo' : studio.scope === 'kit';
const game = { motor: 'Godot', peso: 'Equilibrado', muebles: true, jardin: true, sueltos: false, base: false, abribles: true, cerca: true, biselar: true, hornear: false, blend: true };
try { const m = localStorage.getItem('fhs-motor'); if (MOTORES.includes(m)) game.motor = m; } catch { /* sin memoria */ }
$('exportar').onclick = () => {
  const fort = studio.scope === 'castle', kit = studio.scope === 'kit' || fort, it = studio.selected(), msg = el('p', { role: 'status' }), box = el('div', { className: 'op' });
  if (kit && !studio.list().length) return note('Coloca primero alguna pieza', true, 2500);
  if (it) {
    const n = `${slug(itemName(it))}-${itemSize(it).map(cm).join('x')}`, go = f => () => deliver(`${n}.${f}`, () => exportItem(it, f, project), msg);
    box.append(el('h3', {}, `Solo lo seleccionado: ${itemName(it).toLowerCase()}`), option('GLB', 'Con materiales pero sin colisiones: para Blender, SketchUp o web', go('glb')), option('STL', 'Milímetros, para impresión 3D', go('stl')), option('OBJ', 'Milímetros, para cualquier programa 3D', go('obj')), option('PIPE', 'Script editable del motor bob', go('pipe')));
  } else box.append(el('p', {}, 'Selecciona un mueble para exportarlo por separado.'));
  const n = slug(fort ? project.castle.estilo : project.name), one = project.rooms.length > 1 ? `${n}-${slug(project.entry.name)}` : n, all = f => () => deliver(`${one}.${f}`, () => exportRoom(studio, project, f), msg), whole = f => () => deliver(`${n}-casa.${f}`, () => exportHouse(project, f), msg);
  const check = (k, label) => { const c = el('input', { type: 'checkbox', id: 'j-' + k, checked: game[k] }); c.onchange = () => { game[k] = c.checked; }; return el('div', { className: 'campo' }, el('label', { htmlFor: 'j-' + k }, label), c); }, eng = el('select', { id: 'j-motor' }, ...MOTORES.map(m => el('option', { value: m }, m))); eng.value = game.motor; eng.onchange = () => { game.motor = eng.value; try { localStorage.setItem('fhs-motor', game.motor); } catch { /* sin memoria */ } for (const b of box.querySelectorAll('#con-blender button b')) if (/^(FBX|GLB)$/.test(b.textContent)) b.textContent = game.motor === 'Godot' ? 'GLB' : 'FBX'; };
  const heavy = el('select', { id: 'j-peso' }, ...Object.keys(PESOS).map(k => el('option', { value: k }, k))), hint = el('p', { className: 'vacio', id: 'j-nota' }), table = el('div', { id: 'j-tabla' }), tell = () => { hint.textContent = `${PESOS[game.peso].nota}.`; for (const r of table.querySelectorAll('tbody tr')) r.classList.toggle('este', r.dataset.peso === game.peso); }; heavy.value = game.peso; heavy.onchange = () => { game.peso = heavy.value; tell(); }; tell();
  const compare = el('button', { type: 'button', onclick: async () => {
    compare.disabled = true; compare.textContent = 'Midiendo…'; const n = v => v.toLocaleString('es', { maximumFractionDigits: 1 });
    try { const L = await weights(project, it && !kit ? it : null, { ...game, kit: grupo() }); table.replaceChildren(el('table', {}, el('caption', {}, it && !kit ? itemName(it) : fort ? 'El castillo entero' : kit ? 'El edificio entero' : 'La casa entera'), el('thead', {}, el('tr', {}, ...['Peso', 'Triángulos cerca', 'Lejos', 'Materiales cerca', 'Lejos', 'Texturas'].map(t => el('th', { scope: 'col' }, t)))), el('tbody', {}, ...L.map(q => { const r = el('tr', {}, el('th', { scope: 'row' }, q.peso), ...[n(q.tris[0]), n(q.tris[2]), n(q.mats[0]), n(q.mats[2]), `${n(q.mb)} MB`].map(t => el('td', {}, t))); r.dataset.peso = q.peso; return r; })))); tell(); }
    catch (e) { msg.textContent = `No se pudo medir: ${e.message}`; } compare.disabled = false; compare.textContent = 'Comparar cuánto consume';
  } }, 'Comparar cuánto consume');
  const pack = (name, job) => async () => { let rows = null; await deliver(name, async () => { const r = await job(); rows = r.rows; return { blob: r.blob }; }, msg); if (rows && /^Guardado/.test(msg.textContent)) msg.textContent += ` Triángulos por nivel: ${rows.slice(0, 3).map(r => r[1].toLocaleString('es')).join(', ')}.`; };
  box.append(el('h3', {}, 'Para un juego'), el('div', { className: 'juego' }, el('div', { className: 'campo lin' }, el('label', { htmlFor: 'j-motor' }, 'Motor'), eng), el('div', { className: 'campo lin' }, el('label', { htmlFor: 'j-peso' }, 'Peso'), heavy), hint, ...(fort ? [check('base', 'Con la base de hierba y roca')] : kit ? [] : [check('muebles', 'Con los muebles de dentro'), check('jardin', 'Con la cerca y lo de fuera'), check('sueltos', 'Además, cada objeto por separado'), el('p', { className: 'vacio' }, 'El suelo del terreno no se exporta: pones el de tu mundo.')]), check('abribles', 'Con puertas y cajones que se abren, y luces que se encienden'), ...(it && !kit && studio.mode === 'item' ? [] : [check('cerca', 'En Godot, cargar lo de dentro solo al acercarse')]), compare, table),
    ...(kit ? [option('ZIP', `${fort ? 'El castillo' : 'El edificio'}, cada pieza por separado y dónde va cada una`, pack(`${n}-piezas.zip`, () => exportKit(project, { kit: grupo(), base: game.base, abribles: game.abribles, cerca: game.cerca, motor: game.motor, peso: game.peso, progress: t => { msg.textContent = t; } }))),
      ...(fort ? [] : [option('ZIP', `Las ${MODULOS.length} piezas del catálogo en este estilo`, pack(`piezas-${slug(project.kit.estilo)}.zip`, () => exportKit({ ...project, name: `Piezas ${project.kit.estilo}`, kit: { ...project.kit, items: muestrario() } }, { abribles: game.abribles, cerca: game.cerca, motor: game.motor, peso: game.peso, progress: t => { msg.textContent = t; } })))])] : []), ...(kit ? [] : [option('ZIP', 'La casa en tres niveles de detalle, con colisiones y guía', pack(`${n}-juego.zip`, () => exportGame(project, { ...game, progress: t => { msg.textContent = t; } })))]), ...(it ? [option('ZIP', `Solo ${itemName(it).toLowerCase()}, en tres niveles de detalle y con colisión`, pack(`${slug(itemName(it))}-juego.zip`, () => exportGameItem(it, game.motor, project, game.peso, game.abribles)))] : []));
  if (backend.app) { box.append(el('h3', {}, 'Acabado en Blender')); const zone = el('div', { className: 'op', id: 'con-blender' }, el('p', {}, 'Buscando Blender en este equipo…')); box.append(zone); blender.find().then(r => blenderPanel(zone, r, { it, n, msg, check })); }
  if (kit) { const k = f => () => deliver(`${n}${fort ? '' : '-edificio'}.${f}`, () => exportItem(kitSet(project, grupo(), game.base), f, project), msg); box.append(el('h3', {}, fort ? 'El castillo entero, en un archivo' : 'El edificio entero, en un archivo'), option('GLB', 'Con materiales pero sin colisiones: para Blender, SketchUp o web', k('glb')), option('STL', 'Milímetros a tamaño real', k('stl')), option('OBJ', 'Milímetros, para cualquier programa 3D', k('obj')), option('PIPE', 'Script de bob editable', k('pipe'))); }
  else box.append(el('h3', {}, 'Casa completa, con muebles y lo de fuera'), option('GLB', 'Con materiales pero sin colisiones: para Blender, SketchUp o web', whole('glb')), option('STL', 'Milímetros a tamaño real', whole('stl')), option('OBJ', 'Milímetros, para cualquier programa 3D', whole('obj')), option('PIPE', 'Script de bob de toda la casa', whole('pipe')));
  if (studio.scope === 'room') box.append(el('h3', {}, `Solo la habitación: ${project.entry.name}`), option('GLB', 'Paredes, suelo y todos los muebles', all('glb')), option('PIPE', 'Script de bob de toda la escena', all('pipe')));
  openDialog('Exportar', false, box, el('div', { className: 'estado' }, msg));
};
/** Una pieza de cada clase, separadas en filas. */
const muestrario = () => MODULOS.map((d, i) => { const K = project.kit, it = fit(K, pieza(K, d.id, i + 1)); it.x = (i % 4 - 1.5) * K.u * 3; it.y = (1.5 - Math.floor(i / 4)) * K.u * 3; return it; });
$('archivo').onclick = () => {
  const msg = el('p', { role: 'status' });
  openDialog('Proyecto', false, el('div', { className: 'op' },
    option('Guardar', 'Un archivo para conservar o compartir', () => deliver(`${slug(project.name)}.json`, async () => ({ blob: new Blob([fullText()], { type: 'application/json' }) }), msg)),
    option('Abrir', 'Carga un proyecto guardado', () => $('abrir').click()),
    option('Nuevo', 'Casas, castillos, edificios por piezas o habitaciones', () => { dlg.close(); inicio(); }),
    option('Vacío', 'Un terreno con una sola habitación', () => { replaceProject({ name: 'Mi casa', rooms: [{ ...PRESETS['Vacía'], name: 'Habitación' }] }, 'house'); dlg.close(); })),
    msg, el('p', {}, 'Los cambios se guardan solos. Si empiezas otro proyecto puedes volver con Deshacer.'));
};
$('abrir').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const p = JSON.parse(await f.text()); if (!p || !(Array.isArray(p.rooms) && p.rooms.length) && !(p.room && Array.isArray(p.items))) throw 0; replaceProject(p); dlg.close(); } catch { $('d-cuerpo').querySelector('[role=status]').textContent = 'Ese archivo no es un proyecto de Furniture & Home Studio.'; }
};
$('imagen').onclick = async () => {
  const img = el('img', { id: 'foto', alt: 'Imagen de la escena' }), msg = el('p', { role: 'status' }), row = el('div', { className: 'fila' }); let blob = await studio.snapshot(), url, ctl = null;
  const show = b => { blob = b; if (url) URL.revokeObjectURL(url); img.src = url = URL.createObjectURL(b); }; show(blob);
  row.append(el('button', { className: 'pri', onclick: () => deliver(`${slug(project.name)}.png`, async () => ({ blob }), msg) }, 'Guardar PNG'));
  row.append(el('button', { onclick: async () => show(await studio.snapshot(2560)) }, 'Captura grande'));
  if (backend.bob) {
    const run = async (size, spp) => {
      ctl?.abort(); const me = ctl = new AbortController(), t0 = performance.now(), tick = setInterval(() => msg.textContent = `bob está calculando la luz… ${((performance.now() - t0) / 1000).toFixed(0)} s`, 250);
      try { const only = studio.mode === 'item' ? studio.selected() : null, a = studio.camera.aspect, w = a >= 1 ? size : Math.round(size * a), h = Math.round(w / a);
        const textures = new Map(), script = renderPipe(project, studio.bobCamera(), { size: [w, h], spp, only, textures }), r = await bob('render', { script, files: await bakeTextures(textures) }, me.signal); show(await studio.onStage(r.blob)); msg.textContent = `Render de ${w} × ${h} en ${((performance.now() - t0) / 1000).toFixed(1)} s.`; }
      catch (e) { if (e.name !== 'AbortError') msg.textContent = `No se pudo renderizar: ${e.message}`; } finally { clearInterval(tick); }
    };
    row.append(el('button', { onclick: () => run(840, 32) }, 'Render rápido'), el('button', { onclick: () => run(1600, 200) }, 'Render de calidad'));
    msg.textContent = backend.tarjeta ? `Los renders usan tu tarjeta gráfica: ${backend.tarjeta}. El primero tarda unos segundos más.` : 'Los renders usan el procesador del equipo.'; if (backend.bob && plano()) msg.textContent += ' Llevan los colores planos, pero no el contorno ni las sombras por escalones: para eso, la captura.';
  } else msg.textContent = backend.app ? 'Es la vista actual. El motor de renders no arranca en este equipo: puede que el antivirus lo haya bloqueado o que el procesador sea anterior a 2013.' : 'Es la vista actual. Los renders fotorrealistas con bob están en la aplicación de escritorio.';
  openDialog('Imagen', true, img, row, msg); onClose = () => { ctl?.abort(); URL.revokeObjectURL(url); };
};

// ---------------------------------------------------------------- eventos
$('deshacer').onclick = () => step(past, future); $('rehacer').onclick = () => step(future, past);
$('nuevo').onclick = () => inicio();
$('modo-casa').onclick = $('volver').onclick = () => setMode('house'); $('modo-room').onclick = () => { const r = studio.picked(); if (r) openRoom(r.id); else setMode('room'); }; $('modo-item').onclick = () => setMode('item'); $('modo-kit').onclick = () => project.kit.items.length ? setMode('kit') : inicio('pieza'); $('modo-castillo').onclick = () => project.castle.items.length ? setMode('castle') : inicio('castillo');
$('nombre').oninput = e => project.name = e.target.value; $('nombre').onchange = () => { project.name = project.name.trim() || 'Mi casa'; $('nombre').value = project.name; commit(); };
$('v-pasear').onclick = () => { const r = project.rooms.find(q => q.id === project.active); setMode('house'); panels.pasear(r, r.id); };
$('vistas').onclick = e => { const v = e.target.dataset.v; if (!v) return; studio.frameView(true, v); press($('vistas').querySelectorAll('[data-v]'), b => b.dataset.v === v); };
/** Botones de abrir y cerrar, según lo que haya a la vista. */
function drawAbrir() {
  const it = studio.selected(), q = it && studio.items.get(it.id)?.userData.abre, L = studio.abribles(), m = L.some(i => studio.movido(i)); $('b-abrir').hidden = !q; if (q) $('b-abrir').textContent = esInterruptor(it) ? algunaEncendida(lamparasDe(project, it)) ? 'Apagar la luz' : 'Encender la luz' : studio.movido(it.id) === (q === 2) ? 'Abrir' : 'Cerrar';
  $('abre-todo').hidden = !L.length || !!it || studio.mode === 'item' || studio.paseo?.on; $('abre-todo').textContent = m ? 'Cerrar todo' : 'Abrir todo'; $('sonido').hidden = $('abre-todo').hidden; $('sonido').setAttribute('aria-pressed', studio.altavoz.on);
  const l = it && seEnciende(it), todas = studio.luces(), farol = studio.farol(); $('b-luz').hidden = !l; if (l) $('b-luz').textContent = encendido(it) ? 'Apagar' : 'Encender';
  $('luces').hidden = !todas.length && !farol || !!it || studio.mode === 'item' || studio.paseo?.on; $('luces').textContent = hayLuz() ? 'Apagar luces' : 'Encender luces'; if (!$('luces').hidden) $('sonido').hidden = false;
}
/** Las pantallas no cuentan: suelen estar apagadas y no por eso está la casa a oscuras. */
const hayLuz = () => studio.luces().some(i => esLampara(i) && encendido(i)) || studio.farol() && project.house.farol !== false;
const luzUna = () => { const it = studio.selected(); if (it && seEnciende(it)) { studio.enciende([it], !encendido(it)); commit(); drawAbrir(); } };
/** Enciende las lámparas; al apagar, también las pantallas. */
const luzTodo = () => {
  const on = !hayLuz(), L = studio.luces().filter(i => encendido(i) !== on && (!on || esLampara(i))); if (studio.farol()) { if (on) delete project.house.farol; else project.house.farol = false; }
  if (L.length) studio.enciende(L, on); else { studio.altavoz.toca('luz', on); studio.refresh(); } commit(); drawAbrir();
};
const abreUno = () => { const it = studio.selected(); if (it && studio.items.get(it.id)?.userData.abre) { if (esInterruptor(it) && !lamparasDe(project, it).length) return note('No hay lámparas en esta habitación', false, 2500); studio.alterna(it.id); if (esInterruptor(it)) commit(); drawAbrir(); } }, abreTodo = () => { const L = studio.abribles(), m = L.some(i => studio.movido(i)) ? 0 : 1; for (const id of L) if (!m || id === '*' || studio.items.get(id).userData.abre === 1) studio.alterna(id, null, m); drawAbrir(); };
$('abre-todo').onclick = abreTodo; $('luces').onclick = luzTodo; $('sonido').onclick = () => { if (studio.altavoz.cambia()) studio.altavoz.toca('armario', false); drawAbrir(); };
const acts = { abrir: abreUno, luz: luzUna, izq: () => rotate(15), der: () => rotate(-15), dup: () => { const i = studio.selected(); if (i) add(structuredClone(i)); }, editar: () => setMode('item'), del: remove };
$('barra').onclick = e => acts[e.target.closest('button')?.dataset.a]?.();
document.querySelectorAll('nav button,#ajustes>.seg button').forEach(b => b.onclick = () => { tab = b.dataset.t; drawTabs(); });
// ---------------------------------------------------------------- pantalla de inicio
const ini = $('inicio'); let filtro = '';
/** Tarjetas de todo lo que se puede empezar, separadas por tipo. */
function inicio(grupo = '') {
  filtro = grupo; const draw = () => {
    $('ini-filtro').replaceChildren(...[['', 'Todo'], ...Object.entries(GRUPOS).map(([k, v]) => [k, v[0]])].map(([k, t]) => el('button', { onclick: () => { filtro = k; draw(); $('ini-lista').scrollTop = 0; }, 'aria-pressed': k === filtro }, t)));
    $('ini-lista').replaceChildren(...Object.entries(GRUPOS).filter(([k]) => !filtro || k === filtro).map(([k, [t, nota]]) => el('section', {}, el('h3', {}, t, el('small', {}, nota)), el('div', { className: 'cartas' }, ...PORTADAS.filter(p => p.grupo === k).map(p => tarjeta(p, () => { ini.close(); empezar(p); }))))));
  }; draw(); if (!ini.open) ini.showModal();
}
$('ini-cerrar').onclick = () => ini.close();
function empezar(p, semilla = 1 + Math.floor(Math.random() * 9999)) {
  const replaceProject = (raw, modo) => cambia({ ...raw, aspecto: project.aspecto }, modo); // lo nuevo sigue con el aspecto elegido
  if (p.grupo === 'sala') return replaceProject(PRESETS[p.id], 'room'); if (p.fija) return replaceProject(CASAS[p.id], 'house');
  if (p.grupo === 'castillo') { if (studio.mode !== 'castle') setMode('castle'); return castle.nuevo(p.id); } if (p.grupo === 'pieza') { if (studio.mode !== 'kit') setMode('kit'); return pieces.nuevo(p.id); }
  panels.estilo(p.id); const E = EPOCAS[p.id]; replaceProject(generate({ estilo: p.id, tam: E.tam || 'Mediana', plantas: E.plantas || 2, semilla }), 'house');
}
addEventListener('keydown', e => {
  if (dlg.open || ini.open || studio.paseo?.on) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, typing = e.target.matches('input:not([type=range],[type=checkbox],[type=color]),select');
  if (typing && !(ctrl && k === 's')) return;
  const go = f => { e.preventDefault(); f(); };
  if (ctrl) { if (k === 'z') go(() => e.shiftKey ? step(future, past) : step(past, future)); if (k === 'y') go(() => step(future, past)); if (k === 'd') go(acts.dup); if (k === 's') go(() => { flush(); $('archivo').click(); }); return; }
  if (k === 'enter' && studio.dibujo) return go(() => studio.endDraw(false));
  if (k === 'e' && !e.repeat) go(() => { const it = studio.selected(); if (!it) abreTodo(); else if (studio.items.get(it.id)?.userData.abre) abreUno(); else luzUna(); }); if (k === 'l' && !e.repeat) go(() => studio.selected() && seEnciende(studio.selected()) ? luzUna() : $('luces').hidden || luzTodo());
  if (k === 'delete' || k === 'backspace') go(remove); if (k === 'r') go(() => rotate(e.shiftKey ? 15 : -15)); if (k === 'escape') go(() => studio.poner ? huecos.parar() : studio.dibujo || studio.pincel ? free.stop() : studio.brush ? pieces.brush(false) : studio.mode === 'item' ? setMode(home()) : select(null));
  const m = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k], it = studio.selected();
  const rm = studio.picked(); if (m && rm && e.target.type !== 'range') go(() => { const s = e.shiftKey ? .01 : .05; rm.x += m[0] * s; rm.y += m[1] * s; fitPlot(project); studio.refresh(); });
  if (m && it && studio.mode !== 'item' && e.target.type !== 'range') go(() => {
    const s = studio.scope === 'kit' ? project.kit.u : studio.scope === 'castle' ? e.shiftKey ? .05 : .5 : e.shiftKey ? .01 : .05;
    if (DEF[it.type].mount === 'pared') { const w = wallOf(it); it.z += m[1] * s; hang(it, project.room, w, alongWall(it) + m[0] * s * (w === 's' || w === 'e' ? -1 : 1)); studio.refresh(); }
    else moveItem(it, i => { i.x += m[0] * s; i.y += m[1] * s; });
  });
});
addEventListener('keyup', e => e.key.startsWith('Arrow') && commit());

// ---------------------------------------------------------------- arranque
await connect();
const saved = await loadProject();
setProject(saved?.room || saved?.rooms ? saved : CASAS['Casa de una planta']); last = JSON.stringify(project); history();
studio.frameView(false); $('cargando').remove(); setMode(project.rooms.length > 1 ? 'house' : 'room'); studio.frameView(false);
drawCards(); studio.invalidate(true);
if (matchMedia('(max-width:820px)').matches) { tab = 'catalogo'; drawTabs(); }
window.__studio = studio; studio.empezar = (i, s) => empezar(PORTADAS[i], s); if (!saved) inicio();
