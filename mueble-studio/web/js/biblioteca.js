// Mi biblioteca: objetos y conjuntos propios, guardados aparte del proyecto para usarlos en cualquiera.
import { normalizeItem, itemSize, itemName, DEF } from './catalog.js';
import { IMAGES } from './images.js';
import { MAX_LIBROS, normalizeLibrary, libraryText } from './libros.js';
import { juntar } from './conjunto.js';
import { holding, surfacesReady } from './acabados.js';
import { loadLibrary, saveLibrary } from './backend.js';

export function library(ui) {
  const { $, el, studio, note } = ui; let L = null;
  const load = async () => L ||= normalizeLibrary(await loadLibrary());
  /** Guarda y, si falla, deja la lista como estaba. */
  async function change(f, msg) { const old = L; L = f([...L]); try { await saveLibrary(libraryText(L)); return true; } catch (e) { L = old; msg.textContent = `No se pudo guardar la biblioteca: ${e.message}`; return false; } }
  async function thumb(it) { return holding(async () => { studio.thumbnails([it], 8); await surfacesReady(); return studio.thumbnails([it], 160)[0].toDataURL('image/webp', .85); }); }
  async function open() {
    const msg = el('p', { role: 'status' }), box = el('div', { className: 'libros' }), p = ui.project(), it = studio.selected(), kit = studio.scope === 'kit'; await load();
    const keep = make => async e => {
      const b = e.currentTarget; if (L.length >= MAX_LIBROS) return msg.textContent = `La biblioteca admite ${MAX_LIBROS} elementos.`; b.disabled = true; msg.textContent = 'Guardando…';
      const src = make(), item = normalizeItem(JSON.parse(JSON.stringify(src)), 0, Object.fromEntries([...IMAGES.keys()].map(k => [k, k]))); item.x = item.y = 0; if (!item.parts && ui.wear(src) !== undefined) item.w = ui.wear(src);
      if (item.parts || DEF[item.type].mount === 'suelo') item.z = 0; item.rot = 0; delete item.n; delete item.s;
      const names = new Set(L.map(q => q.name)), base = itemName(item); let name = base, n = 2; while (names.has(name)) name = `${base} ${n++}`;
      const q = { id: Math.random().toString(36).slice(2, 12), name: name.slice(0, 40), thumb: await thumb(item), item }; if (await change(A => [q, ...A], msg)) { msg.textContent = `«${q.name}» está en tu biblioteca.`; draw(); } b.disabled = false;
    };
    function draw() {
      box.replaceChildren(...(L.length ? L.map(q => {
        const name = el('input', { value: q.name, maxLength: 40, ariaLabel: 'Nombre' }); name.onchange = async () => { const v = name.value.trim() || q.name; name.value = v; await change(A => A.map(o => o.id === q.id ? { ...o, name: v } : o), msg); draw(); };
        const del = el('button', { className: 'borrar', onclick: async () => { if (del.textContent === 'Borrar') { del.textContent = '¿Seguro?'; return; } if (await change(A => A.filter(o => o.id !== q.id), msg)) { msg.textContent = `«${q.name}» borrado.`; draw(); } } }, 'Borrar'); del.onblur = () => { del.textContent = 'Borrar'; };
        const size = itemSize(q.item).map(v => Math.round(v * 100)).join(' × ');
        return el('div', { className: 'libro' }, el('img', { src: q.thumb, alt: '' }), el('div', {}, name, el('small', {}, `${q.item.parts ? `${q.item.parts.length} objetos · ` : ''}${size} cm`)), el('button', { className: 'pri', onclick: () => { ui.close(); ui.place({ ...JSON.parse(JSON.stringify(q.item)), ...(q.item.parts ? { name: q.name } : {}) }); } }, 'Poner'), del);
      }) : [el('p', { className: 'vacio' }, 'Aún está vacía. Guarda aquí un objeto o un conjunto y podrás usarlo en cualquier proyecto.')]));
    }
    const opt = ui.option, add = el('div', { className: 'op' });
    if (it) add.append(opt('Guardar', `Lo seleccionado: ${itemName(it).toLowerCase()}`, keep(() => it)));
    if (kit && p.kit.items.length) add.append(opt('Guardar', `El edificio entero: ${p.kit.items.length} piezas`, keep(() => juntar(p.kit.items, p.name))));
    if (studio.scope === 'castle' && p.castle.items.length) add.append(opt('Guardar', `El castillo entero: ${p.castle.items.length} piezas`, keep(() => { const c = juntar(p.castle.items, p.castle.estilo); c.castle = true; return c; })));
    if (studio.scope === 'room' && p.items.length > 1) add.append(opt('Guardar', `Todos los muebles de «${p.entry.name}», como conjunto`, keep(() => juntar(p.items, p.entry.name))));
    if (!add.children.length) add.append(el('p', {}, 'Selecciona un objeto para guardarlo aquí.'));
    const file = $('abrir-biblioteca'); file.onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const N = normalizeLibrary(JSON.parse(await f.text())); if (!N.length) throw 0; const have = new Set(L.map(q => JSON.stringify(q.item))), M = N.filter(q => !have.has(JSON.stringify(q.item))), ids = new Set(L.map(q => q.id)); for (const q of M) if (ids.has(q.id)) q.id = Math.random().toString(36).slice(2, 12); if (await change(A => [...M, ...A].slice(0, MAX_LIBROS), msg)) { msg.textContent = M.length ? `Añadidos: ${M.length}.` : 'Ya lo tenías todo.'; draw(); } } catch { msg.textContent = 'Ese archivo no es una biblioteca de Furniture & Home Studio.'; } };
    draw(); ui.dialog('Mi biblioteca', add, box, msg, el('div', { className: 'fila' }, el('button', { onclick: () => file.click() }, 'Añadir desde un archivo'), el('button', { onclick: () => L.length ? ui.deliver('mi-biblioteca.json', async () => ({ blob: new Blob([libraryText(L)], { type: 'application/json' }) }), msg) : msg.textContent = 'Todavía no hay nada que guardar.' }, 'Guardar en un archivo')));
  }
  return { open };
}
