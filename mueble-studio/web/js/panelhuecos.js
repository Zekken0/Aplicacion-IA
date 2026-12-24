// Pestaña «Puertas y ventanas»: modelos con su dibujo, y los ajustes del hueco elegido.
import { STYLES, modelos, retrato, pintable, lamina } from './huecos.js';
import { VANOS, modelosVano, dibujaVano, encajar, esPuerta, seTocan } from './vanos.js';
import { HUECOS } from './trazo.js';
import { WALLS, wallLength, normalizeOpening, openingZ, altos } from './room.js';
import { sueltas } from './castillo.js';
import { DEF } from './catalog.js';

const memo = new Map(), TINTE = { vano: '#22282b', luz: '#ffd277', sillar: '#a59b8b', hierro: '#3b3f42', madera: '#7a5236', muro: '#b9b0a0' };
/** Dibujo de un modelo, como nodo nuevo. */
function dibujo(clase, m) {
  const k = clase + m; if (!memo.has(k)) memo.set(k, clase === 'vano' ? (() => { const [w, h] = VANOS[m], g = {}, o = { add: (c, ...L) => { (g[c] ||= []).push(...L.flat(3)); return o; }, fino: (c, ...L) => o.add(c, ...L) }; dibujaVano(o, { w, h, z: 0, tipo: m }); return lamina(Object.entries(g).map(([c, L]) => [TINTE[c], L]), w + .5, -.1, h + .3); })() : retrato(clase, m)); const s = document.createElement('span'); s.className = 'dib'; s.innerHTML = memo.get(k); return s;
}
/** ui: utilidades y acciones de app.js. */
export function openingPanels(ui) {
  const { $, el, studio, numField, selField, boolField, note, commit } = ui, H = studio.huecos, button = (t, onclick, more = {}) => el('button', { onclick, ...more }, t), m = (min, max, step = .01) => ({ min, max, step, unit: 'cm' });
  const build = el('div', { id: 'huecos' }), fort = () => studio.scope === 'castle'; let clase = 'ventana', key = '';
  const grupos = () => fort() ? modelosVano(clase).filter(g => g[1].length) : modelos(clase), activo = k => studio.poner && (fort() ? studio.poner.vano === k : studio.poner.kind === clase && studio.poner.style === k);
  function elegir(k) {
    if (activo(k)) return parar(); if (studio.mode === 'house' && studio.view === 'top' && studio.level === null) studio.frameView(true, '3d');
    ui.libres(); studio.sel = null; studio.hueco = null; studio.setPoner(fort() ? { vano: k } : { kind: clase, style: k }); ui.drawAll(); note(`Pulsa en una pared para poner ${clase === 'puerta' ? 'la puerta' : 'la ventana'}. Puedes poner varias; Esc termina`, true, 6000);
  }
  function parar() { if (!studio.poner) return; studio.setPoner(null); note('', true); draw(); }
  function draw() {
    const k = JSON.stringify([fort(), clase, studio.poner, studio.mode]); if (k === key) return; key = k;
    build.replaceChildren(el('div', { className: 'seg ancho' }, ...['ventana', 'puerta'].map(c => button(c === 'puerta' ? 'Puertas' : 'Ventanas', () => { clase = c; if (studio.poner) studio.setPoner(null); draw(); }, { 'aria-pressed': c === clase }))),
      el('p', { className: 'vacio' }, studio.poner ? 'Pulsa en la pared donde la quieras.' : fort() ? 'Elige un modelo y pulsa en una torre, un muro o un palacio.' : 'Elige un modelo y pulsa en la pared donde la quieras.'), ...(studio.poner ? [button('Terminar de poner', parar, { className: 'pri', style: 'width:100%' })] : []),
      ...grupos().flatMap(([g, L]) => [el('h3', {}, g), el('div', { className: 'modelos' }, ...L.map(k => button('', () => elegir(k), { 'aria-pressed': !!activo(k), 'data-modelo': k })).map((b, i) => { b.append(dibujo(fort() ? 'vano' : clase, L[i]), L[i]); return b; }))]));
  }
  // ------------------------------------------------------------ el hueco elegido
  /** Cambia el elegido si sigue cabiendo; si no, lo deja como estaba. */
  function cambia(f, again) {
    const c = studio.hueco, old = H.get(); if (!old) return; const b = { ...old }; f(b); let o = b; if (c.tipo === 'sala') { if (f.pared) delete b.other; o = normalizeOpening(b, H.sala(c).room, 0); } else if (c.tipo === 'castillo') { const it = H.pieza(c); o = encajar(it.type, it.p, b); }
    const cabe = o && H.cabe({ ...c, o }, c.i); if (cabe) H.cambiar(c, o); else note('Ahí no cabe', false, 1800); if (again || !cabe) ui.drawItem();
  }
  function galeria(clase, L, actual, fn) { return el('details', { className: 'tex', id: 'h-modelos' }, el('summary', {}, dibujo(clase, actual), el('span', {}, el('b', {}, actual), el('small', {}, 'Cambiar de modelo'))), ...L.flatMap(([g, K]) => K.length ? [el('h3', {}, g), el('div', { className: 'modelos' }, ...K.map(k => { const b = button('', () => { fn(k); commit(); }, { 'aria-pressed': k === actual }); b.append(dibujo(clase, k), k); return b; }))] : [])); }
  function fields(box) {
    const c = studio.hueco, o = H.get(); if (!o) return; const quitar = el('div', { className: 'fila' }, button('Duplicar', duplicar), button('Quitar', () => ui.remove()));
    if (c.tipo === 'sala') {
      const r = H.sala(c).room, L = wallLength(r, o.wall), [a, b] = openingZ(o, r), [h0, h1] = altos(o.kind, r), puerta = o.kind === 'puerta'; let color = [];
      if (pintable(o)) { const i = el('input', { type: 'color', id: 'h-color', value: o.color }); i.oninput = () => cambia(q => { q.color = i.value; }); i.onchange = () => commit(); color = [el('div', { className: 'campo' }, el('label', { htmlFor: 'h-color' }, puerta ? 'Color de la puerta' : 'Color de las contraventanas'), i)]; }
      return box.replaceChildren(el('div', { className: 'tit' }, el('b', {}, puerta ? 'Puerta' : 'Ventana'), el('span', {}, WALLS[o.wall].toLowerCase())), el('p', { className: 'vacio' }, 'Arrástrala por la pared para moverla.'),
        galeria(o.kind, modelos(o.kind), o.style, k => cambia(q => { q.style = k; delete q.w; delete q.color; }, true)), selField('h-pared', 'Pared', Object.entries(WALLS), o.wall, v => cambia(q => { q.wall = v; }, true)),
        numField('h-pos', 'Posición', m(-L / 2 + .15, L / 2 - .15), o.pos, v => cambia(q => { q.pos = v; })), numField('h-w', 'Ancho', m(.3, Math.min(STYLES[o.kind][o.style][1], L - .3)), o.w, v => cambia(q => { q.w = v; })), numField('h-h', 'Alto', m(h0, h1), b - a, v => cambia(q => { q.h = v; })),
        ...(puerta ? [] : [numField('h-z', 'Altura desde el suelo', m(.1, r.h - .5), a, v => cambia(q => { q.z = v; })), boolField('h-post', 'Contraventanas', !!o.postigos, v => cambia(q => { q.postigos = v; if (v) q.color = '#5b7a5a'; }, true))]), ...color, quitar);
    }
    if (c.tipo === 'castillo') return box.replaceChildren(el('div', { className: 'tit' }, el('b', {}, esPuerta(o) ? 'Puerta' : 'Ventana'), el('span', {}, DEF[H.pieza(c).type].name)), el('p', { className: 'vacio' }, 'Arrástrala por el muro para moverla.'), galeria('vano', modelosVano(esPuerta(o) ? 'puerta' : 'ventana'), o.tipo, k => cambia(q => { q.tipo = k; delete q.w; delete q.h; }, true)),
      numField('h-w', 'Ancho', m(.14, 5), o.w, v => cambia(q => { q.w = v; })), numField('h-h', 'Alto', m(.4, 8), o.h, v => cambia(q => { q.h = v; })), numField('h-z', 'Altura desde el pie', m(0, Math.max(1, H.pieza(c).p.h)), o.z, v => cambia(q => { q.z = v; })), quitar);
    box.replaceChildren(el('div', { className: 'tit' }, el('b', {}, o.tipo)), el('p', { className: 'vacio' }, 'Arrástrala por el muro para moverla.'), selField('h-tipo', 'Tipo', Object.keys(HUECOS), o.tipo, v => cambia(q => { q.tipo = v; q.w = HUECOS[v][0]; }, true)), numField('h-pos', 'Posición', { min: 0, max: 100, step: 1, unit: '%' }, o.pos * 100, v => cambia(q => { q.pos = v / 100; })), numField('h-w', 'Ancho', m(.5, 4), o.w, v => cambia(q => { q.w = v; })), quitar);
  }
  function duplicar() {
    const c = studio.hueco, o = H.get(); if (!o) return; for (let k = 1; k < 60; k++) for (const s of [1, -1]) { const d = s * k * .1; let n; if (c.tipo === 'sala') { const r = H.sala(c).room, pos = o.pos + d; if (Math.abs(pos) > wallLength(r, o.wall) / 2) continue; n = normalizeOpening({ ...o, pos }, r, 0); } else if (c.tipo === 'castillo') { const it = H.pieza(c), giro = it.type === 'ctorre' && it.p.forma === 'Redonda'; n = encajar(it.type, it.p, giro ? { ...o, a: o.a + s * k * 3 } : { ...o, u: o.u + d }); } else { if (o.pos + d / 5 < 0 || o.pos + d / 5 > 1) continue; n = { ...o, pos: o.pos + d / 5 }; }
      if (n && H.cabe({ ...c, o: n })) { studio.hueco = H.poner({ ...c, o: n }); studio.refresh(); ui.drawAll(); return commit(); } } note('No cabe otra igual en esta pared', false, 2500);
  }
  /** Botón de una pieza de castillo para soltar las ventanas que se reparten solas. */
  function piezaFields(it) {
    const d = DEF[it.type]; if (!d.vanos) return []; const L = it.p.huecos || [], autos = sueltas(it.type, { ...it.p, huecos: [] }).filter(v => !L.some(q => seTocan(it.type, it.p, v, q)));
    return [el('h2', {}, 'Puertas y ventanas'), el('p', { className: 'vacio' }, L.length ? `${L.length} puestas a mano. Pulsa una en la escena para cambiarla.` : 'Se reparten solas. Puedes soltarlas para mover cada una.'), el('div', { className: 'fila' }, ...(it.p.ventanas !== 'Sin ventanas' && autos.length ? [button('Mover las ventanas una a una', () => { ui.edit(i => { i.p.huecos = [...L, ...autos]; i.p.ventanas = 'Sin ventanas'; if ('puerta' in i.p) i.p.puerta = false; }); ui.drawItem(); commit(); note('Ahora cada una se elige y se arrastra', true, 3500); })] : []), button('Poner otra', () => ui.pestana('huecos')))];
  }
  return { build, draw, fields, parar, piezaFields };
}
