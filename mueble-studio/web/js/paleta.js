// Selector de materiales con una imagen de cada uno, y secciones plegables de los paneles.
import { MATERIALS, FLOORS } from './materials.js';

/** Orden de las muestras en img/materiales.webp (tools/portadas.cjs). */
export const MUESTRAS = [...MATERIALS.filter(m => m.group), ...FLOORS.filter(f => !f.foto)], COLS = 10;
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; };
export function muestra(m) {
  const i = MUESTRAS.indexOf(m), s = el('span', { className: 'muestra' }); if (i < 0) { s.style.background = '#5f9350'; return s; }
  const f = Math.ceil(MUESTRAS.length / COLS) - 1; s.style.backgroundPosition = `${i % COLS / (COLS - 1) * 100}% ${Math.floor(i / COLS) / f * 100}%`; return s;
}
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let caja = null, dueño = null, cerrar = () => {};
export const cerrarPaleta = () => cerrar();
function abrir(boton, titulo, grupos, actual, elegir) {
  if (dueño === boton) return cerrar(); cerrar(); dueño = boton; boton.setAttribute('aria-expanded', 'true');
  const busca = el('input', { type: 'search', placeholder: 'Buscar material…', ariaLabel: 'Buscar material' }), zona = el('div', { className: 'zona' });
  const pinta = () => { const q = plain(busca.value.trim()); zona.replaceChildren(...grupos.flatMap(([g, L]) => { const K = L.filter(m => plain(`${m.name} ${g}`).includes(q)); return K.length ? [...(g ? [el('h3', {}, g)] : []), el('div', { className: 'muestras' }, ...K.map(m => el('button', { ariaPressed: String(m.id === actual), onclick: () => { actual = m.id; elegir(m); for (const b of zona.querySelectorAll('button')) b.ariaPressed = String(b.dataset.id === m.id); }, title: m.name }, muestra(m), el('span', {}, m.name)))) ] : []; })); let i = 0; const V = grupos.flatMap(([g, L]) => L.filter(m => plain(`${m.name} ${g}`).includes(q))); for (const b of zona.querySelectorAll('button')) b.dataset.id = V[i++].id; if (!i) zona.append(el('p', { className: 'vacio' }, 'Ningún material con ese nombre.')); };
  caja = el('div', { id: 'paleta', role: 'dialog', ariaLabel: `Material: ${titulo}` }, el('div', { className: 'cab' }, el('b', {}, titulo), el('button', { onclick: () => cerrar(), ariaLabel: 'Cerrar materiales' }, 'Listo')), ...(grupos.flatMap(g => g[1]).length > 8 ? [busca] : []), zona); busca.oninput = pinta; pinta(); document.body.append(caja);
  const b = boton.getBoundingClientRect(); if (innerWidth > 820) { caja.style.right = `${innerWidth - document.getElementById('ajustes').getBoundingClientRect().left + 8}px`; caja.style.top = `${Math.max(64, Math.min(b.top - 60, innerHeight - caja.offsetHeight - 12))}px`; }
  zona.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
  const fuera = e => { if (!caja.contains(e.target) && !boton.contains(e.target)) cerrar(); }, tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); cerrar(); boton.focus(); } };
  addEventListener('pointerdown', fuera, true); addEventListener('keydown', tecla, true);
  cerrar = () => { removeEventListener('pointerdown', fuera, true); removeEventListener('keydown', tecla, true); caja.remove(); dueño?.setAttribute('aria-expanded', 'false'); dueño = null; cerrar = () => {}; };
}
/** Botón que enseña el material puesto y abre la paleta. `elegir(id)` se llama en cada pulsación. */
export function elegirMaterial(id, titulo, grupos, valor, elegir) {
  const todos = grupos.flatMap(g => g[1]); let m = todos.find(x => x.id === valor) || todos[0]; const b = el('button', { id, type: 'button', className: 'elige', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }), pon = () => { b.replaceChildren(muestra(m), el('span', {}, m.name)); b.dataset.valor = m.id; }; pon();
  b.onclick = () => abrir(b, titulo, grupos, m.id, x => { m = x; pon(); elegir(x.id); }); return b;
}

// ------------------------------------------------------------ secciones plegables
const cerradas = new Set(['Desgaste', 'Cerca', 'Relieve', 'Terreno', 'Color del terreno']);
export const abrirSeccion = t => cerradas.delete(t);
/** Convierte cada título de un panel en una sección que se pliega; recuerda cuáles están abiertas. */
export function plegar(caja) {
  const hazlo = () => {
    const T = [...caja.children].filter(n => n.tagName === 'H2'); for (const h of T) { const t = h.textContent, d = el('details', { className: 'seccion', open: !cerradas.has(t) }, el('summary', {}, t)); if (h.id) d.id = h.id; d.ontoggle = () => { d.open ? cerradas.delete(t) : cerradas.add(t); }; const K = []; for (let n = h.nextElementSibling; n && n.tagName !== 'H2'; n = n.nextElementSibling) K.push(n); h.replaceWith(d); d.append(el('div', { className: 'dentro' }, ...K)); }
  }; new MutationObserver(hazlo).observe(caja, { childList: true });
}
