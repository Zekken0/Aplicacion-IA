import { RECETAS, CATEGORIAS, COMUNES, SR, receta as buscaReceta } from '../sintesis/index.js';
import { codificaWav } from '../sintesis/wav.js';

const $ = (id) => document.getElementById(id);
const forja = window.forja;
const semillaNueva = () => crypto.getRandomValues(new Uint32Array(1))[0];
const seg = (d) => d.toFixed(d < 10 ? 2 : 1).replace('.', ',') + ' s';
const plural = (n) => `${n} ${n === 1 ? 'sonido' : 'sonidos'}`;

/** Crea un elemento; el texto siempre entra como texto, nunca como HTML. */
function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'color') e.style.setProperty('--c', `var(--${v})`);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...hijos);
  return e;
}
let relojAviso;
function avisa(texto, mal = false) {
  $('aviso').textContent = texto;
  $('aviso').className = 'ver' + (mal ? ' mal' : '');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { $('aviso').className = ''; }, mal ? 6000 : 2800);
}
/** Ejecuta algo que puede fallar y enseña el error en pantalla. */
const intenta = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); avisa(e.message, true); } };
const sinRechazo = (r) => intenta(() => r)();

// ---------- audio ----------
const ctx = new AudioContext({ sampleRate: SR });
const volumen = ctx.createGain();
volumen.connect(ctx.destination);
volumen.gain.value = 0.64;
$('volumen').oninput = (e) => { volumen.gain.value = (e.target.value / 100) ** 2; };

let actual = null; // { clave, nombre, buffer, bucle, color, nodo, inicio }
let turno = 0;
function aBuffer({ canales }) {
  const b = ctx.createBuffer(canales.length, canales[0].length, SR);
  canales.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}
const deBuffer = (b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
function picos(canales, n = 60) {
  const c = canales[0], out = [];
  for (let k = 0; k < n; k++) {
    let m = 0;
    for (let i = Math.floor(k * c.length / n); i < Math.floor((k + 1) * c.length / n); i++) m = Math.max(m, Math.abs(c[i]));
    out.push(Math.round(m * 100));
  }
  return out;
}
function para() {
  turno++;
  if (actual?.nodo) { actual.nodo.onended = null; actual.nodo.stop(); actual.nodo = null; }
  marca();
}
/** Reproduce y se resuelve al terminar (true) o al ser interrumpido (nunca). */
function toca(s) {
  para();
  ctx.resume();
  const nodo = ctx.createBufferSource();
  nodo.buffer = s.buffer; nodo.loop = !!s.bucle;
  nodo.connect(volumen);
  actual = { ...s, nodo, inicio: ctx.currentTime, picos: picos(deBuffer(s.buffer), 260) };
  $('suena').textContent = s.nombre;
  $('detalle').textContent = seg(s.buffer.duration) + (s.bucle ? ', bucle' : '');
  $('play').disabled = false;
  nodo.start();
  marca();
  requestAnimationFrame(pinta);
  return new Promise((ok) => { nodo.onended = () => { actual.nodo = null; marca(); ok(true); }; });
}
function marca() {
  const clave = actual?.nodo ? actual.clave : null;
  for (const b of document.querySelectorAll('[data-clave]')) {
    const on = b.dataset.clave === clave;
    b.classList.toggle('activo', on);
    b.setAttribute('aria-label', on ? 'Parar' : 'Reproducir');
    b.closest('li')?.classList.toggle('suena', on);
  }
  $('play').classList.toggle('activo', !!clave);
  $('play').setAttribute('aria-label', clave ? 'Parar' : 'Reproducir');
  pinta();
}
function pinta() {
  const c = $('onda'), g = c.getContext('2d'), r = devicePixelRatio, w = c.clientWidth, alto = c.clientHeight;
  if (c.width !== Math.round(w * r)) { c.width = w * r; c.height = alto * r; }
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, alto);
  if (!actual) return;
  const d = actual.buffer.duration, t = actual.nodo ? ctx.currentTime - actual.inicio : 0;
  const x = actual.nodo ? (actual.bucle ? t % d : Math.min(t, d)) / d : 0;
  const css = getComputedStyle(document.documentElement), n = actual.picos.length, paso = w / n;
  actual.picos.forEach((p, i) => {
    g.fillStyle = i / n < x ? css.getPropertyValue('--acento') : css.getPropertyValue(`--${actual.categoria}`);
    g.globalAlpha = i / n < x ? 1 : 0.6;
    const a = Math.max(1, p / 100 * alto);
    g.fillRect(i * paso, (alto - a) / 2, Math.max(1, paso - 1), a);
  });
  if (actual.nodo) requestAnimationFrame(pinta);
}
new ResizeObserver(pinta).observe($('onda'));
function alterna() { if (actual?.nodo) para(); else if (actual) toca(actual); }
$('play').onclick = alterna;
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.target.closest('input, textarea, select, button, dialog')) { e.preventDefault(); alterna(); }
});
function mini(p) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), t = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', `0 0 ${p.length || 1} 100`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'mini'); svg.setAttribute('aria-hidden', 'true');
  t.setAttribute('d', p.map((v, i) => { const a = Math.max(2, v) / 2; return `M${i + 0.15} ${50 - a}h.7v${a * 2}h-.7z`; }).join(''));
  t.setAttribute('fill', 'currentColor');
  svg.append(t);
  return svg;
}

// ---------- síntesis en segundo plano ----------
const obrero = new Worker('worker.js', { type: 'module' });
const esperas = new Map();
let nPeticion = 0;
obrero.onmessage = ({ data }) => {
  const e = esperas.get(data.n);
  esperas.delete(data.n);
  if (data.error) e.mal(new Error(data.error)); else e.ok(data.s);
};
const sintetiza = (receta, valores, semilla) => new Promise((ok, mal) => {
  esperas.set(++nPeticion, { ok, mal });
  obrero.postMessage({ n: nPeticion, receta, valores, semilla });
});

const entrada = (canales, datos) => ({
  datos: { ...datos, duracion: canales[0].length / SR, picos: picos(canales) },
  wav: codificaWav(canales, SR, datos.bucle),
});

// ---------- biblioteca ----------
let sonidos = [], categoria = '', vista = 'biblioteca';
const elegidos = new Set();
async function recarga() { sonidos = await forja.lista(); pintaBiblioteca(); }

function visibles() {
  const limpia = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = limpia($('buscar').value.trim()).split(/\s+/);
  return sonidos.filter((s) => (!categoria || s.categoria === categoria) && (!$('soloFav').checked || s.favorito) && (!$('soloBucle').checked || s.bucle)
    && q.every((p) => limpia(`${s.nombre} ${s.descripcion ?? ''}`).includes(p)));
}
const ORIGEN = { sintesis: 'Síntesis', ia: 'IA', importado: 'Importado' };

function pintaCategorias() {
  const boton = (id, nombre, n) => h('button', { 'aria-current': String(categoria === id), color: id || 'suave', onclick: () => { categoria = id; muestra('biblioteca'); pintaBiblioteca(); } },
    h('span', { className: 'marca' }), nombre, h('span', { className: 'num' }, String(n)));
  $('categorias').replaceChildren(boton('', 'Todas', sonidos.length), ...CATEGORIAS.map((c) => boton(c.id, c.nombre, sonidos.filter((s) => s.categoria === c.id).length)));
}
const tocaGuardado = intenta(async (s) => {
  if (actual?.nodo && actual.clave === s.id) return para();
  para();
  const mio = turno;
  const buffer = await ctx.decodeAudioData(new Uint8Array(await forja.audio(s.id)).buffer);
  if (mio === turno) toca({ clave: s.id, nombre: s.nombre, categoria: s.categoria, bucle: s.bucle, buffer });
});
const edita = intenta(async (s, cambios) => { Object.assign(s, await forja.edita(s.id, cambios)); });

function fila(s) {
  const nombre = h('span', { className: 'nombre', title: s.descripcion || s.nombre }, s.nombre);
  const renombra = () => {
    const campo = h('input', { className: 'nombre', value: s.nombre, maxLength: 80, 'aria-label': 'Nombre' });
    let hecho = false;
    const cierra = async (guarda) => {
      if (hecho) return;
      hecho = true;
      if (guarda && campo.value.trim() && campo.value.trim() !== s.nombre) await edita(s, { nombre: campo.value });
      nombre.textContent = s.nombre;
      campo.replaceWith(nombre);
      li.draggable = true;
    };
    campo.onblur = () => cierra(true);
    campo.onkeydown = (e) => { if (e.key === 'Enter') cierra(true); if (e.key === 'Escape') cierra(false); };
    li.draggable = false;
    nombre.replaceWith(campo);
    campo.select();
  };
  nombre.ondblclick = renombra;
  const fav = h('button', { className: 'fav', 'aria-label': 'Favorito', 'aria-pressed': String(s.favorito), title: 'Favorito' }, s.favorito ? '★' : '☆');
  fav.onclick = async () => { await edita(s, { favorito: !s.favorito }); fav.textContent = s.favorito ? '★' : '☆'; fav.setAttribute('aria-pressed', String(s.favorito)); };
  const li = h('li', { draggable: true, color: s.categoria, ondragstart: (e) => { e.preventDefault(); forja.arrastra(s.id); } },
    h('input', { type: 'checkbox', checked: elegidos.has(s.id), 'aria-label': `Elegir ${s.nombre}`, onchange: (e) => { if (e.target.checked) elegidos.add(s.id); else elegidos.delete(s.id); pintaSeleccion(); } }),
    h('button', { className: 'redondo', 'data-clave': s.id, 'aria-label': 'Reproducir', onclick: () => tocaGuardado(s) }),
    mini(s.picos), nombre,
    h('select', { 'aria-label': 'Categoría', onchange: async (e) => { await edita(s, { categoria: e.target.value }); pintaBiblioteca(); } }, ...CATEGORIAS.map((c) => h('option', { value: c.id, selected: c.id === s.categoria }, c.nombre))),
    h('span', { className: 'origen' }, ORIGEN[s.origen]),
    h('span', { className: 'dur', title: s.bucle ? 'Bucle' : '' }, (s.bucle ? '⟳ ' : '') + seg(s.duracion)),
    h('span', { className: 'acciones' }, fav,
      h('button', { onclick: renombra }, 'Renombrar'),
      ...(s.origen === 'importado' ? [] : [h('button', { onclick: () => retoca(s) }, 'Retocar')])));
  return li;
}
function pintaBiblioteca() {
  pintaCategorias();
  const v = visibles();
  $('lista').replaceChildren(...v.map(fila));
  $('barraSel').hidden = !v.length;
  $('vacio').hidden = !!v.length;
  if (!v.length) {
    $('vacio').replaceChildren(...(sonidos.length
      ? [h('h2', {}, 'No hay sonidos con esos filtros'), h('p', { className: 'nota' }, 'Prueba con otra búsqueda o crea uno nuevo.')]
      : [h('h2', {}, 'Tu biblioteca está vacía'),
        h('p', { className: 'nota' }, 'Genera el paquete inicial para tener una base de todas las categorías, o crea tu primer sonido.'),
        h('div', { className: 'fila' }, h('button', { className: 'principal', id: 'paquete', onclick: paqueteInicial }, 'Generar paquete inicial'), h('button', { onclick: () => muestra('crear') }, 'Crear un sonido'))]));
  }
  pintaSeleccion();
  marca();
}
function pintaSeleccion() {
  const v = visibles(), n = elegidos.size;
  $('cuenta').textContent = n ? `${n} elegidos` : plural(v.length);
  $('todos').checked = v.length > 0 && v.every((s) => elegidos.has(s.id));
  $('borrar').hidden = !n;
  $('exportar').textContent = n ? `Exportar ${n}` : 'Exportar todos';
}
$('todos').onchange = (e) => { for (const s of visibles()) { if (e.target.checked) elegidos.add(s.id); else elegidos.delete(s.id); } pintaBiblioteca(); };
for (const id of ['buscar', 'soloFav', 'soloBucle']) $(id).oninput = pintaBiblioteca;
$('exportar').onclick = intenta(async () => {
  const r = await forja.exporta(elegidos.size ? [...elegidos] : visibles().map((s) => s.id));
  if (r) avisa(`${plural(r.n)} en ${r.carpeta}`);
});
$('borrar').onclick = () => {
  $('pregunta').textContent = `¿Borrar ${plural(elegidos.size)} de la biblioteca? No se puede deshacer.`;
  $('confirma').returnValue = 'no';
  $('confirma').showModal();
};
$('confirma').onclose = intenta(async () => {
  if ($('confirma').returnValue !== 'si') return;
  if (elegidos.has(actual?.clave)) para();
  await forja.borra([...elegidos]);
  elegidos.clear();
  await recarga();
});

const paqueteInicial = intenta(async () => {
  const b = $('paquete');
  b.disabled = true;
  try {
    for (const [i, r] of RECETAS.entries()) {
      if (b.isConnected) b.textContent = `Generando ${i + 1} de ${RECETAS.length}`;
      const lote = [], n = r.bucle ? 1 : r.categoria === 'pasos' ? 4 : 2;
      for (let k = 1; k <= n; k++) {
        const semilla = semillaNueva(), s = await sintetiza(r.id, {}, semilla);
        lote.push(entrada(s.canales, { nombre: n > 1 ? `${r.nombre} ${k}` : r.nombre, categoria: r.categoria, origen: 'sintesis', bucle: r.bucle, receta: r.id, valores: {}, semilla }));
      }
      await forja.agrega(lote);
    }
    avisa('Paquete inicial listo');
  } finally { await recarga(); }
});

const importa = intenta(async (archivos) => {
  const lote = [], fallos = [];
  for (const f of archivos) {
    try {
      const b = await ctx.decodeAudioData(await f.arrayBuffer());
      lote.push(entrada(deBuffer(b).slice(0, 2), { nombre: f.name.replace(/\.[^.]+$/, ''), categoria: categoria || 'objetos', origen: 'importado' }));
    } catch { fallos.push(f.name); }
  }
  if (lote.length) { await forja.agrega(lote); await recarga(); }
  if (fallos.length) avisa(`No se pudo leer: ${fallos.join(', ')}`, true);
  else avisa(`${plural(lote.length)} en la biblioteca`);
});
$('importar').onclick = () => $('archivos').click();
$('archivos').onchange = async (e) => { await importa([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) importa([...e.dataTransfer.files]); });

// ---------- resultados sin guardar (comunes a síntesis e IA) ----------
function pintaResultados(caja, lista) {
  if (!lista.length) return caja.replaceChildren();
  const guarda = intenta(async (cuales) => {
    cuales = cuales.filter((x) => !x.guardado);
    cuales.forEach((x) => { x.guardado = true; }); // evita guardar dos veces con doble clic
    try { await forja.agrega(cuales.map((x) => entrada(x.canales, x.datos))); } catch (e) { cuales.forEach((x) => { x.guardado = false; }); throw e; } finally { pintaResultados(caja, lista); }
    await recarga();
    avisa(`${plural(cuales.length)} en la biblioteca`);
  });
  const pon = (x) => ({ clave: x.clave, nombre: x.datos.nombre, categoria: x.datos.categoria, bucle: x.datos.bucle, buffer: (x.buffer ??= aBuffer(x)) });
  caja.replaceChildren(
    h('div', { className: 'cab' }, h('strong', {}, 'Resultados'), h('span', { className: 'hueco' }),
      ...(lista.length > 1 && !lista[0].datos.bucle ? [h('button', { type: 'button', onclick: async () => { for (const x of lista) await toca(pon(x)); } }, 'Escuchar seguidos')] : []),
      h('button', { type: 'button', disabled: lista.every((x) => x.guardado), onclick: () => guarda(lista) }, 'Guardar todos')),
    ...lista.map((x) => h('div', { className: 'tarjeta', color: x.datos.categoria },
      h('button', { type: 'button', className: 'redondo', 'data-clave': x.clave, 'aria-label': 'Reproducir', onclick: () => (actual?.nodo && actual.clave === x.clave ? para() : toca(pon(x))) }),
      mini(picos(x.canales, 120)),
      h('span', { className: 'dur' }, seg(x.canales[0].length / SR)),
      h('button', { type: 'button', disabled: !!x.guardado, onclick: () => guarda([x]) }, x.guardado ? 'Guardado' : 'Guardar'))));
  marca();
}

// ---------- crear por síntesis ----------
let elegida = RECETAS[0], valores = {}, semillas = [], pedido = 0;
$('recetas').append(...CATEGORIAS.flatMap((c) => [
  h('h3', { color: c.id }, h('span', { className: 'marca' }), c.nombre),
  ...RECETAS.filter((r) => r.categoria === c.id).map((r) => h('button', { 'data-receta': r.id, title: r.nombre, onclick: () => abreReceta(r) }, r.nombre)),
]));
function abreReceta(r, v = {}, s = null) {
  elegida = r;
  valores = { ...v };
  $('titulo').textContent = r.nombre;
  for (const b of $('recetas').querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.receta === r.id));
  const defs = [...r.params, ...COMUNES, ...(r.bucle ? [{ id: 'duracion', nombre: 'Duración (s)', min: 4, max: 60, def: r.duracion }] : [])];
  $('controles').replaceChildren(...defs.map((d) => {
    const salida = h('output', {}, String(valores[d.id] ?? d.def));
    return h('label', {}, d.nombre, salida, h('input', {
      type: 'range', min: d.min, max: d.max, value: valores[d.id] ?? d.def,
      oninput: (e) => { salida.textContent = e.target.value; },
      onchange: (e) => { valores[d.id] = Number(e.target.value); creaSintesis(true); },
    }));
  }));
  $('variantes').value = s ? 1 : r.bucle ? 1 : 4;
  semillas = s ? [s] : [];
  return creaSintesis(false);
}
/** Mueve los controles sin cambiar de semilla: se oye el mismo sonido, retocado. */
const creaSintesis = intenta(async (suena) => {
  const n = Math.min(12, Math.max(1, Math.round(Number($('variantes').value)) || 1)), mio = ++pedido, r = elegida, v = { ...valores };
  semillas.length = Math.min(semillas.length, n);
  while (semillas.length < n) semillas.push(semillaNueva());
  const lista = [];
  for (const [i, semilla] of [...semillas].entries()) {
    const s = await sintetiza(r.id, v, semilla);
    if (mio !== pedido) return;
    lista.push({ clave: `s${mio}-${i}`, canales: s.canales, datos: { nombre: n > 1 ? `${r.nombre} ${i + 1}` : r.nombre, categoria: r.categoria, origen: 'sintesis', bucle: r.bucle, receta: r.id, valores: v, semilla } });
  }
  pintaResultados($('resSintesis'), lista);
  if (suena) $('resSintesis').querySelector('.tarjeta .redondo').click();
});
$('nuevas').onclick = () => { semillas = []; creaSintesis(true); };
$('variantes').onchange = () => creaSintesis(false);
$('restaurar').onclick = () => abreReceta(elegida);

function retoca(s) {
  if (s.origen === 'ia') {
    $('descripcion').value = s.descripcion;
    $('iaCategoria').value = s.categoria;
    $('iaBucle').checked = s.bucle;
    return muestra('ia');
  }
  const r = buscaReceta(s.receta);
  if (!r) return avisa('La receta de este sonido ya no existe.', true);
  muestra('crear');
  abreReceta(r, s.valores, s.semilla);
}

// ---------- crear con IA ----------
const IDEAS = [
  ['Pasos en metal', 'pasos', false, 'Heavy boots walking slowly on a metal catwalk, single footsteps, dry, close-up, game sound effect'],
  ['Pasos en hierba', 'pasos', false, 'Footsteps walking on dry grass, soft rustle, close-up foley, no background noise'],
  ['Zambullida', 'agua', false, 'Character jumping into deep water, big splash with bubbles, game sound effect'],
  ['Arroyo tranquilo', 'agua', true, 'Gentle forest stream flowing over rocks, calm, seamless ambience'],
  ['Viento en montaña', 'clima', true, 'Cold mountain wind howling with gusts, seamless ambience'],
  ['Golpe de espada', 'golpes', false, 'Sword hitting a metal shield, sharp impact with short ring, game sound effect'],
  ['Aves al amanecer', 'animales', true, 'Various birds singing at dawn in a forest, natural, seamless ambience'],
  ['Taberna medieval', 'ambientes', true, 'Medieval tavern ambience, murmuring crowd, clinking mugs, crackling fireplace'],
  ['Rugido de monstruo', 'animales', false, 'Large monster roar, deep and guttural, game creature sound effect'],
];
$('iaCategoria').append(...CATEGORIAS.map((c) => h('option', { value: c.id }, c.nombre)));
$('ideas').append(...IDEAS.map(([nombre, cat, bucle, texto]) => h('button', { type: 'button', onclick: () => { $('descripcion').value = texto; $('iaCategoria').value = cat; $('iaBucle').checked = bucle; } }, nombre)));
let nIA = 0;
$('formIA').onsubmit = intenta(async (e) => {
  e.preventDefault();
  if (!(await forja.hayClave())) return abreAjustes();
  const descripcion = $('descripcion').value.trim(), n = Number($('iaVariantes').value), bucle = $('iaBucle').checked, cat = $('iaCategoria').value, b = $('iaGenera');
  const peticion = { descripcion, bucle, duracion: Number($('iaDuracion').value) || null, fidelidad: $('iaFidelidad').value / 100 };
  const lista = [];
  b.disabled = true;
  try {
    for (let i = 0; i < n; i++) {
      b.textContent = `Generando ${i + 1} de ${n}`;
      const audio = await ctx.decodeAudioData(new Uint8Array(await forja.ia(peticion)).buffer);
      lista.push({ clave: `ia${++nIA}`, canales: deBuffer(audio).slice(0, 2), datos: { nombre: descripcion.slice(0, 60) + (n > 1 ? ` ${i + 1}` : ''), categoria: cat, origen: 'ia', bucle, descripcion } });
      pintaResultados($('resIA'), lista); // lo ya pagado se ve aunque falle la siguiente
    }
  } finally { b.disabled = false; b.textContent = 'Generar con IA'; }
});

// ---------- ajustes ----------
async function estadoClave() {
  const hay = await forja.hayClave();
  $('sinClave').hidden = hay;
  $('quitaClave').hidden = !hay;
  $('estadoClave').textContent = hay ? 'Ya hay una clave guardada. Pega otra para cambiarla.' : 'Todavía no hay ninguna clave guardada.';
}
const abreAjustes = intenta(async () => { await estadoClave(); $('clave').value = ''; $('ajustes').showModal(); });
$('abreAjustes').onclick = $('ponClave').onclick = abreAjustes;
$('web').onclick = () => sinRechazo(forja.webElevenLabs());
$('clave').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('guardaClave').click(); } };
$('guardaClave').onclick = intenta(async () => {
  if (!$('clave').value.trim()) return $('clave').focus();
  await forja.guardaClave($('clave').value);
  $('clave').value = '';
  $('ajustes').close();
  await estadoClave();
  avisa('Clave guardada');
});
$('quitaClave').onclick = intenta(async () => { await forja.guardaClave(''); await estadoClave(); });

// ---------- navegación ----------
function muestra(v) {
  vista = v;
  for (const id of ['biblioteca', 'crear', 'ia']) $(id).hidden = id !== v;
  for (const b of $('vistas').children) b.setAttribute('aria-current', String(b.dataset.vista === vista));
  if (v === 'crear' && !$('controles').children.length) abreReceta(elegida);
}
for (const b of $('vistas').children) b.onclick = () => muestra(b.dataset.vista);
muestra('biblioteca');
sinRechazo(Promise.all([recarga(), estadoClave()]));
