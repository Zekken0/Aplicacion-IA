// Selector del aspecto visual, sobre la vista.
import { ASPECTOS, NOTAS } from './aspecto.js';

export function aspectoPanel({ $, el, studio, project, commit, note }) {
  const foto = i => { const s = el('span', { className: 'faz' }); s.style.backgroundPosition = `${i * 100 / (ASPECTOS.length - 1)}% 0`; return s; };
  const boton = el('button', { id: 'aspecto', type: 'button', 'aria-expanded': false, 'aria-haspopup': true, title: 'Aspecto de toda la escena' }), lista = el('div', { id: 'aspectos', role: 'group', ariaLabel: 'Aspecto', hidden: true });
  const abre = v => { lista.hidden = !v; boton.setAttribute('aria-expanded', v); if (v) draw(); };
  function elige(k) { const p = project(); if (p.aspecto !== k) { p.aspecto = k; studio.setProject(p); commit(); note(`Aspecto: ${k.toLowerCase()}`, true, 1800); } draw(); abre(false); boton.focus(); }
  function draw() {
    const k = project().aspecto, i = ASPECTOS.indexOf(k); boton.replaceChildren(foto(i), el('span', {}, el('small', {}, 'Aspecto'), el('b', {}, k)));
    lista.replaceChildren(...ASPECTOS.map((a, j) => el('button', { type: 'button', 'aria-pressed': a === k, onclick: () => elige(a) }, foto(j), el('span', {}, el('b', {}, a), el('small', {}, NOTAS[a])))));
  }
  boton.onclick = () => abre(lista.hidden); addEventListener('pointerdown', e => { if (!lista.hidden && !lista.contains(e.target) && !boton.contains(e.target)) abre(false); }); lista.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); abre(false); boton.focus(); } };
  $('escena').append(boton, lista); return { draw };
}
