import '@fontsource/exo-2/latin-400.css'; import '@fontsource/exo-2/latin-700.css';
import '@fontsource/cinzel/latin-700.css'; import '@fontsource/medievalsharp/latin-400.css'; import '@fontsource/pirata-one/latin-400.css';
import '@fontsource/orbitron/latin-700.css'; import '@fontsource/rajdhani/latin-700.css'; import '@fontsource/press-start-2p/latin-400.css';
import { ANCLAS, BASES, FUENTES, RANURAS, RAREZAS, TIPOS, TIPOS_ELEMENTO, elementoNuevo, idLibre, objetoDesdeIA, objetoNuevo, pantallaDesdeIA, rejilla } from '../core/schema.js';
import { iconosUsados, tieneModelo } from '../core/exportar.js';
import { proyectoEjemplo, proyectoVacio } from '../core/ejemplo.js';
import { Visor, aGLB } from './modelos3d.js';
import { campo, campoColor, h, legible, nombresIconos, pngIcono, prepararImagen, resolverIcono, svgIcono } from './util.js';

const $ = (s) => document.querySelector(s);
const vista = $('#vista'), dialogo = $('#dialogo');
let p = proyectoEjemplo(), pestana = 'objetos', selObj = p.objetos[0].id, selPan = p.pantallas[0].id, selEl = null, filtro = '';
let sucio = false, visor = null;
const referencias = new Map(); // id de pantalla -> { url, opacidad }; no se guarda en el proyecto

/* ---------- Estado ---------- */
let pasado = [], futuro = [], ultimaClave = null, ultimaVez = 0;
const foto = () => JSON.stringify(p);
/** clave: agrupa en un solo paso de deshacer los cambios seguidos del mismo campo. */
function cambiar(fn, clave = null) {
  const ahora = Date.now();
  if (!clave || clave !== ultimaClave || ahora - ultimaVez > 1200) { pasado.push(foto()); if (pasado.length > 100) pasado.shift(); }
  ultimaClave = clave; ultimaVez = ahora; futuro = [];
  fn(); marcar(true);
}
function mover(de, a) {
  if (!de.length) return;
  a.push(foto()); p = JSON.parse(de.pop()); ultimaClave = null; marcar(true); pintar();
}
function marcar(v) {
  $('#estado').textContent = v ? 'Sin guardar' : '';
  if (v !== sucio) { sucio = v; window.lumbre.sinGuardar(v); }
}
let reloj;
function avisar(texto, error = false) {
  const a = $('#aviso'); a.textContent = texto; a.className = 'ver' + (error ? ' error' : '');
  clearTimeout(reloj); reloj = setTimeout(() => { a.className = ''; }, error ? 7000 : 3200);
}
async function llamar(canal, ...args) {
  const r = await window.lumbre[canal](...args);
  if (r.error) throw new Error(r.error);
  return r.ok;
}
const intentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { avisar(e.message, true); } };
const nombreTipo = (t) => (t === 'boton' ? 'botón' : t);
const ids = (lista) => new Set(lista.map((x) => x.id));
const objeto = () => p.objetos.find((o) => o.id === selObj);
const pantalla = () => p.pantallas.find((s) => s.id === selPan);
const elemento = () => pantalla()?.elementos.find((e) => e.id === selEl);

function reiniciar(nuevo) {
  p = nuevo; pasado = []; futuro = []; ultimaClave = null; referencias.clear();
  selObj = p.objetos[0]?.id ?? null; selPan = p.pantallas[0]?.id ?? null; selEl = null; filtro = '';
  marcar(false); pintar();
}
function pintar() {
  if (!objeto()) selObj = p.objetos[0]?.id ?? null;
  if (!pantalla()) selPan = p.pantallas[0]?.id ?? null;
  if (!elemento()) selEl = null;
  $('#nombre-proyecto').value = p.nombre;
  document.querySelectorAll('#pestanas button').forEach((b) => b.classList.toggle('activa', b.dataset.vista === pestana));
  vista.className = pestana === 'exportar' ? '' : 'tres';
  ({ objetos: vistaObjetos, interfaces: vistaInterfaces, exportar: vistaExportar })[pestana]();
}

/* ---------- Objetos ---------- */
function vistaObjetos() {
  const lista = h('div', { class: 'lista' }), caja = h('section', { class: 'visor' }), ficha = h('aside');
  const o = objeto();
  const pintarLista = () => {
    const f = filtro.toLowerCase();
    lista.replaceChildren(...p.objetos.filter((x) => `${x.nombre} ${x.tipo} ${x.rareza}`.toLowerCase().includes(f)).map((x) => h('button', {
      class: x.id === selObj ? 'activa' : '', onclick: () => { selObj = x.id; pintar(); },
    }, h('i', { html: svgIcono(x.icono, RAREZAS[x.rareza]), style: 'display:flex' }), h('span', {}, x.nombre))));
  };
  const nuevo = () => { cambiar(() => { const n = objetoNuevo(ids(p.objetos)); p.objetos.push(n); selObj = n.id; }); filtro = ''; pintar(); };
  vista.replaceChildren(
    h('aside', {}, h('div', { class: 'fila' }, h('button', { class: 'principal', onclick: nuevo }, 'Nuevo objeto'), h('button', { onclick: dialogoObjetoIA }, 'Crear con IA')),
      h('input', { placeholder: 'Buscar por nombre, tipo o rareza', 'aria-label': 'Buscar', value: filtro, oninput: (e) => { filtro = e.target.value; pintarLista(); } }), lista),
    caja, ficha);
  pintarLista();
  visor ??= new Visor();
  visor.montar(caja);
  if (!o) { visor.mostrar(null); caja.append(h('div', { class: 'vacio' }, h('h2', {}, 'Aún no hay objetos'), h('p', {}, 'Crea el primero o descríbeselo a la IA.'))); return; }
  const ver = (encuadrar = false) => visor.mostrar(o.modelo, encuadrar).catch((e) => avisar(e.message, true));
  ver(true);
  caja.append(tieneModelo(o) ? h('div', { class: 'pie' }, 'Arrastra para girar. Rueda para acercar.') : h('div', { class: 'vacio' }, h('p', {}, 'Este objeto no tiene modelo 3D.')));

  const pon = (clave, extra) => (v) => { cambiar(() => { o[clave] = v; }, `${o.id}.${clave}`); extra?.(); };
  const ponM = (clave) => (v) => { cambiar(() => { o.modelo[clave] = v; }, `${o.id}.m.${clave}`); ver(); };
  const atributos = h('div', { class: 'campo' });
  const pintarAtributos = () => atributos.replaceChildren(...o.atributos.map((a, i) => h('div', { class: 'fila' },
    h('input', { value: a.clave, 'aria-label': 'Atributo', maxLength: 60, oninput: (e) => cambiar(() => { a.clave = e.target.value; }, `${o.id}.a${i}`) }),
    h('input', { type: 'number', step: 'any', value: a.valor, 'aria-label': 'Valor', oninput: (e) => { if (e.target.value !== '') cambiar(() => { a.valor = e.target.valueAsNumber; }, `${o.id}.v${i}`); } }),
    h('button', { class: 'fijo', 'aria-label': 'Quitar atributo', onclick: () => { cambiar(() => o.atributos.splice(i, 1)); pintarAtributos(); } }, '×'))),
  h('button', { onclick: () => { cambiar(() => o.atributos.push({ clave: 'atributo', valor: 0 })); pintarAtributos(); } }, 'Añadir atributo'));
  pintarAtributos();
  const m = o.modelo;
  const med = { min: 0.3, max: 3, paso: 0.05, deslizar: true }, uno = { min: 0, max: 1, paso: 0.05, deslizar: true };
  ficha.append(
    h('div', { class: 'fila' }, h('button', { class: 'fijo', 'aria-label': 'Cambiar icono', style: 'width:58px;height:58px;padding:6px', html: svgIcono(o.icono, RAREZAS[o.rareza]), onclick: () => elegirIcono((i) => { cambiar(() => { o.icono = i; }); pintar(); }) }), campo('Nombre', o.nombre, pon('nombre', pintarLista), { max: 120 })),
    campo('Descripción', o.descripcion, pon('descripcion'), { largo: true }),
    h('div', { class: 'fila' }, campo('Tipo', o.tipo, pon('tipo'), { opciones: TIPOS }), campo('Rareza', o.rareza, pon('rareza', pintar), { opciones: Object.keys(RAREZAS) })),
    h('div', { class: 'fila' }, campo('Se equipa en', o.ranura, pon('ranura'), { opciones: RANURAS }), campo('Nivel', o.nivel, pon('nivel'), { min: 0 })),
    h('div', { class: 'fila' }, campo('Precio', o.precio, pon('precio'), { min: 0 }), campo('Peso', o.peso, pon('peso'), { min: 0, paso: 'any' }), campo('Apilable', o.pila, pon('pila'), { min: 1, max: 9999 })),
    h('h2', {}, 'Atributos'), atributos,
    h('h2', {}, 'Modelo 3D'),
    m.archivo ? h('p', {}, `Modelo importado: ${m.archivo}`) : campo('Modelo base', m.base, (v) => { cambiar(() => { m.base = v; }); pintar(); }, { opciones: BASES }),
    ...(m.archivo || m.base === 'ninguno' ? [] : [
      h('div', { class: 'fila' }, campo('Largo', m.largo, ponM('largo'), med), campo('Ancho', m.ancho, ponM('ancho'), med), campo('Grosor', m.grosor, ponM('grosor'), med)),
      h('div', { class: 'fila' }, campo('Principal', m.colorPrincipal, ponM('colorPrincipal'), { tipo: 'color' }), campo('Secundario', m.colorSecundario, ponM('colorSecundario'), { tipo: 'color' }), campo('Detalle', m.colorDetalle, ponM('colorDetalle'), { tipo: 'color' })),
      h('div', { class: 'fila' }, campo('Metal', m.metal, ponM('metal'), uno), campo('Rugosidad', m.rugosidad, ponM('rugosidad'), uno), campo('Brillo', m.brillo, ponM('brillo'), { ...uno, max: 3 })),
    ]),
    m.archivo ? h('button', { onclick: () => { cambiar(() => { m.archivo = null; }); pintar(); } }, 'Volver al modelo base')
      : h('button', { onclick: intentar(async () => { const f = await llamar('importarModelo'); if (f) { cambiar(() => { m.archivo = f; }); pintar(); } }) }, 'Importar modelo .glb'),
    h('div', { class: 'fila' },
      h('button', { onclick: () => { cambiar(() => { const { id: _, ...resto } = structuredClone(o); const c = objetoNuevo(ids(p.objetos), { ...resto, nombre: `${o.nombre} (copia)`.slice(0, 120) }); p.objetos.push(c); selObj = c.id; }); pintar(); } }, 'Duplicar'),
      h('button', { class: 'peligro', onclick: () => { cambiar(() => { p.objetos = p.objetos.filter((x) => x !== o); }); pintar(); avisar('Objeto eliminado. Ctrl+Z para recuperarlo.'); } }, 'Eliminar')));
}

/* ---------- Interfaces ---------- */
function dibujar(e) {
  const d = h('div', { class: 'el' + (e.id === selEl ? ' sel' : '') });
  d.dataset.id = e.id;
  Object.assign(d.style, { left: `${e.x}px`, top: `${e.y}px`, width: `${e.ancho}px`, height: `${e.alto}px` });
  const caja = (n, fondo) => Object.assign(n.style, { background: fondo, border: `${e.grosorBorde}px solid ${e.borde}`, borderRadius: `${e.radio}px` });
  if (['panel', 'barra', 'boton'].includes(e.tipo)) caja(d, e.fondo);
  if (e.tipo === 'barra') { d.style.overflow = 'hidden'; d.append(h('div', { style: `height:100%;width:${e.valor * 100}%;background:${e.color}` })); }
  if (['texto', 'boton'].includes(e.tipo)) {
    Object.assign(d.style, { fontFamily: `"${e.fuente}"`, fontWeight: FUENTES[e.fuente].peso, fontSize: `${e.tamano}px`, color: e.color, display: 'flex', alignItems: 'center', justifyContent: e.tipo === 'boton' ? 'center' : 'start', overflow: 'hidden', whiteSpace: 'pre', lineHeight: 1 });
    d.append(e.texto);
  }
  if (e.tipo === 'icono') d.innerHTML = svgIcono(e.icono, e.color);
  if (e.tipo === 'ranuras') {
    const g = rejilla(e);
    for (let i = 0; i < e.columnas * e.filas; i++) {
      const c = h('div'); caja(c, e.fondo);
      Object.assign(c.style, { position: 'absolute', width: `${g.lado}px`, height: `${g.lado}px`, padding: `${g.lado * 0.1}px`, left: `${g.dx + (i % e.columnas) * (g.lado + e.separacion)}px`, top: `${g.dy + Math.floor(i / e.columnas) * (g.lado + e.separacion)}px` });
      const o = p.objetos[i]; // Vista previa con los objetos del catálogo; no se exporta.
      if (o) c.innerHTML = svgIcono(o.icono, RAREZAS[o.rareza]);
      d.append(c);
    }
  }
  return d;
}

let obsLienzo;
function vistaInterfaces() {
  const s = pantalla(), caja = h('section', { class: 'visor' }), ficha = h('aside'), capas = h('div', { class: 'lista' });
  const nueva = () => { cambiar(() => { const n = { id: idLibre('pantalla', ids(p.pantallas)), nombre: 'Pantalla nueva', ancho: 1920, alto: 1080, elementos: [] }; p.pantallas.push(n); selPan = n.id; }); selEl = null; pintar(); };
  vista.replaceChildren(h('aside', {},
    h('div', { class: 'fila' }, h('button', { onclick: nueva }, 'Nueva pantalla'), h('button', { class: 'principal', onclick: dialogoImagenIA }, 'Desde una imagen')),
    s && campo('Pantalla', s.id, (v) => { selPan = v; selEl = null; pintar(); }, { opciones: p.pantallas.map((x) => [x.id, x.nombre]) }),
    s && h('div', { class: 'anadir' }, TIPOS_ELEMENTO.map((t) => h('button', { onclick: () => { cambiar(() => { const e = elementoNuevo(t, ids(s.elementos)); s.elementos.push(e); selEl = e.id; }); pintar(); } }, `+ ${nombreTipo(t)}`))),
    s && h('h2', {}, 'Capas, de delante hacia atrás'), capas), caja, ficha);
  obsLienzo?.disconnect();
  if (!s) { caja.append(h('div', { class: 'vacio' }, h('h2', {}, 'Aún no hay pantallas'), h('p', {}, 'Crea una vacía o pásale a la IA la imagen de un HUD que te guste.'))); return; }

  const ref = referencias.get(s.id);
  const lienzo = h('div', { class: 'lienzo' + (ref ? ' damero' : ''), style: `width:${s.ancho}px;height:${s.alto}px` });
  let z = 1, tirador;
  caja.append(lienzo);
  const encajar = () => {
    if (!caja.clientWidth) return;
    z = Math.min((caja.clientWidth - 40) / s.ancho, (caja.clientHeight - 40) / s.alto);
    lienzo.style.transform = `translate(${(caja.clientWidth - s.ancho * z) / 2}px,${(caja.clientHeight - s.alto * z) / 2}px) scale(${z})`;
    lienzo.style.setProperty('--z', z);
  };
  obsLienzo = new ResizeObserver(encajar); obsLienzo.observe(caja);
  const colocar = (e) => { tirador?.remove(); if (e) { tirador = h('div', { class: 'tirador', style: `left:${e.x + e.ancho}px;top:${e.y + e.alto}px` }); lienzo.append(tirador); } };
  const redibujar = () => {
    lienzo.replaceChildren(...s.elementos.map(dibujar));
    if (ref) lienzo.append(h('img', { src: ref.url, alt: '', style: `opacity:${ref.opacidad}` }));
    colocar(elemento());
  };
  const elegir = (id) => { selEl = id; redibujar(); pintarCapas(); pintarFicha(); };
  lienzo.addEventListener('pointerdown', (ev) => {
    const estira = ev.target === tirador;
    const id = estira ? selEl : ev.target.closest('.el')?.dataset.id ?? null;
    document.activeElement?.blur();
    if (id !== selEl) elegir(id);
    const e = elemento();
    if (!e) return;
    const ini = { mx: ev.clientX, my: ev.clientY, x: e.x, y: e.y, ancho: e.ancho, alto: e.alto }, clave = `arrastre${ev.timeStamp}`;
    lienzo.setPointerCapture(ev.pointerId);
    const al = (m) => {
      const dx = Math.round((m.clientX - ini.mx) / z), dy = Math.round((m.clientY - ini.my) / z);
      if (!dx && !dy && e.x === ini.x && e.y === ini.y && e.ancho === ini.ancho && e.alto === ini.alto) return;
      ultimaVez = Date.now();
      cambiar(() => { if (estira) { e.ancho = Math.max(4, ini.ancho + dx); e.alto = Math.max(4, ini.alto + dy); } else { e.x = ini.x + dx; e.y = ini.y + dy; } }, clave);
      lienzo.querySelector('.el.sel').replaceWith(dibujar(e)); colocar(e);
    };
    lienzo.addEventListener('pointermove', al);
    lienzo.addEventListener('lostpointercapture', () => { lienzo.removeEventListener('pointermove', al); pintarFicha(); }, { once: true });
  });
  const pintarCapas = () => capas.replaceChildren(...s.elementos.toReversed().map((e) => h('button', { class: e.id === selEl ? 'activa' : '', onclick: () => elegir(e.id) }, h('span', {}, `${legible(e.id)} · ${nombreTipo(e.tipo)}`))));
  const pintarFicha = () => {
    const e = elemento();
    if (!e) {
      ficha.replaceChildren(h('h2', {}, 'Pantalla'),
        campo('Nombre', s.nombre, (v) => cambiar(() => { s.nombre = v; }, `${s.id}.n`), { max: 120 }),
        h('div', { class: 'fila' }, campo('Ancho', s.ancho, (v) => { cambiar(() => { s.ancho = v; }, `${s.id}.w`); lienzo.style.width = `${v}px`; encajar(); }, { min: 64, max: 7680 }), campo('Alto', s.alto, (v) => { cambiar(() => { s.alto = v; }, `${s.id}.h`); lienzo.style.height = `${v}px`; encajar(); }, { min: 64, max: 4320 })),
        ...(ref ? [campo('Opacidad de la imagen de referencia', ref.opacidad, (v) => { ref.opacidad = v; redibujar(); }, { min: 0, max: 1, paso: 0.05, deslizar: true }), h('button', { onclick: () => { referencias.delete(s.id); pintar(); } }, 'Quitar referencia')] : []),
        h('p', {}, 'Selecciona un elemento para editarlo.'),
        h('button', { class: 'peligro', onclick: () => { cambiar(() => { p.pantallas = p.pantallas.filter((x) => x !== s); }); pintar(); avisar('Pantalla eliminada. Ctrl+Z para recuperarla.'); } }, 'Eliminar pantalla'));
      return;
    }
    const pon = (k) => (v) => { cambiar(() => { e[k] = v; }, `${s.id}.${e.id}.${k}`); redibujar(); };
    const orden = (d) => () => { const i = s.elementos.indexOf(e), j = i + d; if (j < 0 || j >= s.elementos.length) return; cambiar(() => { s.elementos.splice(i, 1); s.elementos.splice(j, 0, e); }); redibujar(); pintarCapas(); };
    const letras = ['texto', 'boton'].includes(e.tipo), conCaja = !['texto', 'icono'].includes(e.tipo);
    const muestra = h('div', { class: 'muestra' }, '0123456789 ñÁ');
    const ponMuestra = () => { muestra.style.fontFamily = `"${e.fuente}"`; muestra.style.fontWeight = FUENTES[e.fuente].peso; };
    ponMuestra();
    const nombre = campo('Identificador', e.id, () => {});
    nombre.querySelector('input').onchange = (ev) => { const v = idLibre(ev.target.value, new Set(s.elementos.filter((x) => x !== e).map((x) => x.id))); cambiar(() => { e.id = v; }); elegir(v); };
    ficha.replaceChildren(nombre,
      h('div', { class: 'fila' }, campo('X', e.x, pon('x'), { paso: 'any' }), campo('Y', e.y, pon('y'), { paso: 'any' }), campo('Ancho', e.ancho, pon('ancho'), { min: 1, paso: 'any' }), campo('Alto', e.alto, pon('alto'), { min: 1, paso: 'any' })),
      campo('Se ancla a', e.ancla, pon('ancla'), { opciones: Object.keys(ANCLAS) }),
      ...(letras ? [campo('Texto', e.texto, pon('texto')), h('div', { class: 'fila' }, campo('Fuente', e.fuente, (v) => { pon('fuente')(v); ponMuestra(); }, { opciones: Object.entries(FUENTES).map(([k, f]) => [k, `${k} (${f.estilo})`]) }), campo('Tamaño', e.tamano, pon('tamano'), { min: 4, max: 300 })), muestra] : []),
      ...(e.tipo === 'icono' ? [h('button', { onclick: () => elegirIcono((i) => { pon('icono')(i); }) }, 'Elegir icono')] : []),
      ...(e.tipo === 'barra' ? [campo('Relleno de muestra', e.valor, pon('valor'), { min: 0, max: 1, paso: 0.01, deslizar: true })] : []),
      ...(e.tipo === 'ranuras' ? [h('div', { class: 'fila' }, campo('Columnas', e.columnas, pon('columnas'), { min: 1, max: 30 }), campo('Filas', e.filas, pon('filas'), { min: 1, max: 30 }), campo('Separación', e.separacion, pon('separacion'), { min: 0, max: 100 }))] : []),
      ...(['texto', 'boton', 'icono', 'barra'].includes(e.tipo) ? [campoColor('Color', e.color, pon('color'))] : []),
      ...(conCaja ? [campoColor('Fondo', e.fondo, pon('fondo')), campoColor('Borde', e.borde, pon('borde')), h('div', { class: 'fila' }, campo('Grosor del borde', e.grosorBorde, pon('grosorBorde'), { min: 0, max: 60 }), campo('Esquinas', e.radio, pon('radio'), { min: 0, max: 999 }))] : []),
      ...(['texto', 'boton', 'barra'].includes(e.tipo) ? [campo('Dato del juego que muestra', e.dato, pon('dato'), { max: 80 })] : []),
      h('div', { class: 'fila' }, h('button', { onclick: orden(1) }, 'Traer adelante'), h('button', { onclick: orden(-1) }, 'Enviar atrás')),
      h('button', { class: 'peligro', onclick: borrarElemento }, 'Eliminar elemento'));
  };
  redibujar(); pintarCapas(); pintarFicha();
}
function borrarElemento() {
  const s = pantalla(), e = elemento();
  if (!e) return;
  cambiar(() => { s.elementos = s.elementos.filter((x) => x !== e); }); selEl = null; pintar();
}

/* ---------- Exportar ---------- */
function vistaExportar() {
  const boton = (motor, nombre) => {
    const b = h('button', { class: 'principal', onclick: intentar(async () => {
      b.disabled = true; b.textContent = 'Exportando…';
      try {
        const binarios = { iconos: {}, modelos: {} };
        for (const i of iconosUsados(p)) binarios.iconos[i] = await pngIcono(i);
        for (const o of p.objetos.filter(tieneModelo)) binarios.modelos[o.id] = await aGLB(o.modelo);
        const r = await llamar('exportar', motor, p, binarios);
        if (r) avisar(`${r.total} archivos exportados en ${r.destino}`);
      } finally { b.disabled = false; b.textContent = `Exportar a ${nombre}`; }
    }) }, `Exportar a ${nombre}`);
    return b;
  };
  vista.replaceChildren(h('div', { class: 'pagina' },
    h('div', {}, h('h1', {}, 'Exportar a tu motor'), h('p', {}, `${p.objetos.length} objetos y ${p.pantallas.length} pantallas. Al volver a exportar se reemplazan los archivos generados por Lumbre.`)),
    h('div', { class: 'motores' },
      h('section', {}, h('h2', {}, 'Godot 4'), h('p', {}, 'Escenas .tscn listas para instanciar, catálogo de objetos, modelos, iconos y fuentes. Elige la carpeta donde está project.godot.'), boton('godot', 'Godot')),
      h('section', {}, h('h2', {}, 'Unity'), h('p', {}, 'Pantallas para UI Toolkit (UXML), catálogo en C#, iconos y modelos. Los modelos necesitan el paquete glTFast. Elige la carpeta Assets.'), boton('unity', 'Unity')),
      h('section', {}, h('h2', {}, 'Unreal'), h('p', {}, 'DataTable de objetos con su struct, modelos, iconos y fuentes. Las pantallas salen como datos: aún no se convierten en widgets UMG.'), boton('unreal', 'Unreal'))),
    h('p', {}, 'Los iconos son de game-icons.net (CC BY 3.0). El archivo CREDITOS.txt trae el texto que debes incluir en tu juego.')));
}

/* ---------- Diálogos ---------- */
function abrirDialogo(...contenido) {
  const f = h('form', { method: 'dialog' }, ...contenido);
  dialogo.replaceChildren(f); dialogo.showModal();
  return f;
}
const cancelar = () => h('button', { type: 'button', onclick: () => dialogo.close() }, 'Cancelar');

function elegirIcono(al) {
  const zona = h('div', { class: 'iconos' });
  const buscar = (t) => {
    const q = t.toLowerCase().trim();
    zona.replaceChildren(...[...nombresIconos].filter((n) => n.replaceAll('-', ' ').includes(q)).slice(0, 240).map((n) => h('button', { type: 'button', title: n, 'aria-label': n, html: svgIcono(n), onclick: () => { dialogo.close(); al(n); } })));
  };
  abrirDialogo(h('h1', {}, 'Elegir icono'), h('input', { placeholder: 'Busca en inglés: sword, helmet, potion…', 'aria-label': 'Buscar icono', oninput: (e) => buscar(e.target.value) }), zona, cancelar());
  buscar('');
}

function dialogoIA({ titulo, texto, ejemplo, exigeImagen, accion, trabajar }) {
  let imagen = null;
  const previa = h('img', { class: 'previa', alt: 'Imagen de referencia', hidden: true }), notas = h('textarea', { placeholder: ejemplo, maxLength: 2000 });
  const usar = intentar(async (archivo) => { if (!archivo?.type.startsWith('image/')) return; imagen = await prepararImagen(archivo); previa.src = imagen.vista; previa.hidden = false; });
  const enviar = h('button', { class: 'principal', type: 'button' }, accion);
  let vigente = true;
  enviar.onclick = intentar(async () => {
    if (exigeImagen && !imagen) throw new Error('Añade primero una imagen.');
    if (!imagen && !notas.value.trim()) throw new Error('Escribe una descripción o añade una imagen.');
    enviar.disabled = true; enviar.textContent = 'Trabajando… puede tardar un minuto';
    try { await trabajar({ imagen: imagen && { datos: imagen.datos, ancho: imagen.ancho, alto: imagen.alto }, notas: notas.value.trim() }, imagen, () => vigente); if (vigente) dialogo.close(); }
    finally { enviar.disabled = false; enviar.textContent = accion; }
  });
  dialogo.addEventListener('close', () => { vigente = false; }, { once: true });
  const f = abrirDialogo(h('h1', {}, titulo), h('p', {}, texto),
    h('label', { class: 'campo' }, 'Imagen (también puedes pegarla o arrastrarla aquí)', h('input', { type: 'file', accept: 'image/*', onchange: (e) => usar(e.target.files[0]) })), previa,
    h('label', { class: 'campo' }, 'Indicaciones', notas), h('p', {}, 'La imagen y el texto se envían a la API de Claude con tu clave.'), h('div', { class: 'fila' }, cancelar(), enviar));
  f.addEventListener('paste', (e) => usar([...e.clipboardData.files][0]));
  f.addEventListener('dragover', (e) => e.preventDefault());
  f.addEventListener('drop', (e) => { e.preventDefault(); usar(e.dataTransfer.files[0]); });
}
const dialogoImagenIA = () => dialogoIA({
  titulo: 'Interfaz desde una imagen', exigeImagen: true, accion: 'Crear pantalla', ejemplo: 'Por ejemplo: cambia el rojo por verde y añade una barra de energía',
  texto: 'La IA reconstruye el HUD o menú como elementos que puedes mover y editar.',
  async trabajar(datos, imagen, vigente) {
    const ia = await llamar('imagenAPantalla', datos);
    if (!vigente()) return;
    if (!ia.elementos.length) throw new Error('No se encontró ninguna interfaz en la imagen.');
    const n = pantallaDesdeIA(ia, imagen, { ancho: 1920, alto: 1080 }, resolverIcono, idLibre(ia.nombre, ids(p.pantallas), 'pantalla'));
    cambiar(() => p.pantallas.push(n));
    referencias.set(n.id, { url: imagen.vista, opacidad: 0.25 });
    selPan = n.id; selEl = null; pestana = 'interfaces'; pintar(); avisar(`Pantalla creada con ${n.elementos.length} elementos`);
  },
});
const dialogoObjetoIA = () => dialogoIA({
  titulo: 'Crear objeto con IA', accion: 'Crear objeto', ejemplo: 'Por ejemplo: un hacha de hielo legendaria para guerreros de nivel 30',
  texto: 'Describe el objeto, añade una foto o ambas cosas. La IA rellena sus datos y ajusta el modelo base más parecido.',
  async trabajar(datos, _imagen, vigente) {
    const ia = await llamar('crearObjeto', datos);
    if (!vigente()) return;
    const n = objetoDesdeIA(ia, ids(p.objetos), resolverIcono);
    cambiar(() => p.objetos.push(n)); selObj = n.id; filtro = ''; pintar(); avisar(`${n.nombre} añadido`);
  },
});

async function dialogoAjustes() {
  const a = await llamar('ajustes');
  const clave = h('input', { type: 'password', autocomplete: 'off', placeholder: a.hayClave ? 'Guardada. Escribe otra para cambiarla' : 'sk-ant-…' });
  const modelo = h('select', {}, h('option', { value: a.modelo }, a.modelo || 'Pulsa «Cargar modelos»'));
  const cargar = h('button', { type: 'button', onclick: intentar(async () => {
    cargar.disabled = true;
    try {
      if (clave.value.trim()) { await llamar('guardarAjustes', { clave: clave.value.trim() }); clave.value = ''; clave.placeholder = 'Guardada. Escribe otra para cambiarla'; }
      const lista = await llamar('modelosIA');
      if (!lista.length) throw new Error('Tu cuenta no tiene modelos compatibles con imágenes.');
      modelo.replaceChildren(...lista.map((m) => h('option', { value: m.id }, m.nombre)));
      // Opus es el que mejor lee interfaces; el usuario puede cambiarlo por uno más barato.
      modelo.value = lista.some((m) => m.id === a.modelo) ? a.modelo : (lista.find((m) => m.id.includes('opus')) ?? lista[0]).id;
    } finally { cargar.disabled = false; }
  }) }, 'Cargar modelos');
  abrirDialogo(h('h1', {}, 'Ajustes de IA'), h('p', {}, 'Las funciones de IA usan la API de Claude y se pagan por uso en tu cuenta de platform.claude.com. El resto de Lumbre funciona sin clave.'),
    h('label', { class: 'campo' }, 'Clave de API', clave), h('div', { class: 'fila', style: 'align-items:end' }, h('label', { class: 'campo' }, 'Modelo', modelo), cargar),
    h('div', { class: 'fila' }, cancelar(), h('button', { type: 'button', class: 'principal', onclick: intentar(async () => { await llamar('guardarAjustes', { clave: clave.value.trim(), modelo: modelo.value }); dialogo.close(); avisar('Ajustes guardados'); }) }, 'Guardar ajustes')));
}

/* ---------- Barra superior y teclado ---------- */
const guardar = intentar(async () => { const antes = foto(); const r = await llamar('guardar', p); if (r) { if (foto() === antes) marcar(false); avisar(`Guardado en ${r.carpeta}`); } });
const seguro = () => !sucio || confirm('Hay cambios sin guardar. ¿Continuar y perderlos?');
$('#guardar').onclick = guardar;
$('#abrir').onclick = intentar(async () => { if (!seguro()) return; const r = await llamar('abrir'); if (r) reiniciar(r.proyecto); });
$('#nuevo').onclick = intentar(async () => { if (!seguro()) return; await llamar('sinGuardar', 'nuevo'); sucio = true; reiniciar(proyectoVacio()); });
$('#ajustes').onclick = intentar(dialogoAjustes);
$('#nombre-proyecto').oninput = (e) => { if (e.target.value.trim()) cambiar(() => { p.nombre = e.target.value; }, 'proyecto'); };
$('#nombre-proyecto').onblur = (e) => { e.target.value = p.nombre; };
$('#pestanas').onclick = (e) => { if (e.target.dataset.vista) { pestana = e.target.dataset.vista; pintar(); } };
addEventListener('keydown', (e) => {
  if (dialogo.open) return;
  const ctrl = e.ctrlKey || e.metaKey, t = e.key.toLowerCase();
  if (ctrl && t === 's') { e.preventDefault(); guardar(); return; }
  if (ctrl && (t === 'z' || t === 'y')) { e.preventDefault(); if (t === 'y' || e.shiftKey) mover(futuro, pasado); else mover(pasado, futuro); return; }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || pestana !== 'interfaces' || !elemento()) return;
  if (t === 'delete' || t === 'backspace') { e.preventDefault(); borrarElemento(); return; }
  const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[t];
  if (d) { e.preventDefault(); const el = elemento(), n = e.shiftKey ? 10 : 1; cambiar(() => { el.x += d[0] * n; el.y += d[1] * n; }, `flecha.${el.id}`); pintar(); }
});
pintar();
