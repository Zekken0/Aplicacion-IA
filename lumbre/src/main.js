import '@fontsource/exo-2/latin-400.css'; import '@fontsource/exo-2/latin-700.css';
import '@fontsource/cinzel/latin-700.css'; import '@fontsource/medievalsharp/latin-400.css'; import '@fontsource/pirata-one/latin-400.css';
import '@fontsource/fredoka/latin-700.css'; import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow-condensed/latin-500.css'; import '@fontsource/special-elite/latin-400.css';
import '@fontsource/cormorant-garamond/latin-600.css'; import '@fontsource/cinzel-decorative/latin-700.css'; import '@fontsource/fira-sans/latin-500-italic.css';
import '@fontsource/anton/latin-400.css'; import '@fontsource/caveat-brush/latin-400.css'; import '@fontsource/shippori-mincho/latin-600.css';
import '@fontsource/orbitron/latin-700.css'; import '@fontsource/rajdhani/latin-700.css'; import '@fontsource/press-start-2p/latin-400.css';
import { ACCIONES, ANCLAS, ASPECTOS, CASILLAS, BASES, CON_LETRA, CONTENEDORES, EVENTOS_SONIDO, FORMAS, LADOS, SELECCIONES, FUENTES, RANURAS, RAREZAS, TIPOS, TIPOS_ELEMENTO, activo, colorActivo, colorContorno, colorLegible, esPropio, infoFuente,  elementoNuevo, idLibre, objetoDesdeIA, objetoNuevo, pantallaDesdeIA, rejilla, zona } from '../core/schema.js';
import { ESCENAS, urlEscena } from './escenas.js';
import { FIGURAS, PESADAS, TEXTURAS, adornoSVG, disenoPestanas, teclasSeccion, texturaSVG } from '../core/adornos.js';
import { TARJETAS, giroTarjeta, tenderTablero } from '../core/tablero.js';
import { acomodar } from '../core/maletin.js';
import { adornosUsados, colorTarjeta, medidaTextura, conFoto, esAnuncio, iconosUsados, seccionesDe, tieneModelo } from '../core/exportar.js';
import { GUION_EJEMPLO } from '../core/guion.js';
import { CLASES_SECCION, HUDS, PLANTILLAS, agregarHUD, agregarPlantilla, agregarSeccion, aplicarEstilo, estiloDe, pantallaNueva, proyectoDe, proyectoEjemplo, quitarPantalla } from '../core/plantillas.js';
import { Visor, aGLB, foto as fotografiar } from './modelos3d.js';
import { bibliotecaSonidos, campo, campoColor, h, legible, nombresIconos, pngDeSVG, propios, pngIcono, prepararImagen, resolverIcono, svgIcono, tocarSonido } from './util.js';

const $ = (s) => document.querySelector(s);
const vista = $('#vista'), dialogo = $('#dialogo');
let p = proyectoEjemplo(), pestana = 'objetos', selObj = p.objetos[0].id, selPan = p.pantallas[0].id, selEl = null, selFicha = null, filtro = '';
let sucio = false, visor = null;
let escena = 'valle', escenaPropia = null, jugando = false; // Fondo de prueba y vista previa; no se guardan en el proyecto
const fondoEscena = () => (escena === 'propia' ? escenaPropia : escena === 'liso' ? '' : urlEscena(escena));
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
  const a = $('#aviso'); (dialogo.open ? dialogo : document.body).append(a); a.textContent = texto; a.className = 'ver' + (error ? ' error' : '');
  clearTimeout(reloj); reloj = setTimeout(() => { a.className = ''; }, error ? 7000 : 3200);
}
async function llamar(canal, ...args) {
  const r = await window.lumbre[canal](...args);
  if (r.error) throw new Error(r.error);
  return r.ok;
}
const intentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { avisar(e.message, true); } };
const nombreTipo = (t) => ({ boton: 'botón', pestanas: 'pestañas' })[t] ?? t;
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
  alLlegarFotos = null;
  ({ objetos: vistaObjetos, fichas: vistaFichas, interfaces: vistaInterfaces, exportar: vistaExportar })[pestana]();
}

/* ---------- Objetos ---------- */
function vistaObjetos() {
  const lista = h('div', { class: 'lista' }), caja = h('section', { class: 'visor' }), ficha = h('aside');
  const o = objeto();
  const pintarLista = () => {
    const f = filtro.toLowerCase();
    lista.replaceChildren(...p.objetos.filter((x) => `${x.nombre} ${x.tipo} ${x.rareza}`.toLowerCase().includes(f)).map((x) => h('button', {
      class: x.id === selObj ? 'activa' : '', onclick: () => { selObj = x.id; pintar(); },
    }, retrato(x), h('span', {}, x.nombre))));
  };
  const nuevo = () => { cambiar(() => { const n = objetoNuevo(ids(p.objetos)); p.objetos.push(n); selObj = n.id; }); filtro = ''; pintar(); };
  vista.replaceChildren(
    h('aside', {}, h('div', { class: 'fila' }, h('button', { class: 'principal', onclick: nuevo }, 'Nuevo objeto'), h('button', { onclick: dialogoObjetoIA }, 'Crear con IA')),
      h('input', { placeholder: 'Buscar por nombre, tipo o rareza', 'aria-label': 'Buscar', value: filtro, oninput: (e) => { filtro = e.target.value; pintarLista(); } }), lista),
    caja, ficha);
  pintarLista();
  alLlegarFotos = pintarLista;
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
    h('div', { class: 'fila' }, h('button', { class: 'fijo', 'aria-label': 'Cambiar icono', style: 'width:58px;height:58px;padding:6px', html: svgIcono(o.icono, p.rarezas[o.rareza]), onclick: () => elegirIcono((i) => { cambiar(() => { o.icono = i; }); pintar(); }) }), campo('Nombre', o.nombre, pon('nombre', pintarLista), { max: 120 })),
    campo('Descripción', o.descripcion, pon('descripcion'), { largo: true }),
    h('div', { class: 'fila' }, campo('Tipo', o.tipo, pon('tipo'), { opciones: TIPOS }), campo('Rareza', o.rareza, pon('rareza', pintar), { opciones: Object.keys(RAREZAS) }), campo('Su color', p.rarezas[o.rareza], (v) => { cambiar(() => { p.rarezas[o.rareza] = v; }, `rareza.${o.rareza}`); pintarLista(); }, { tipo: 'color' })),
    h('div', { class: 'fila' }, campo('Se equipa en', o.ranura, pon('ranura'), { opciones: RANURAS }), campo('Nivel', o.nivel, pon('nivel'), { min: 0 })),
    h('div', { class: 'fila' }, campo('Precio', o.precio, pon('precio'), { min: 0 }), campo('Peso', o.peso, pon('peso'), { min: 0, paso: 'any' }), campo('Apilable', o.pila, pon('pila'), { min: 1, max: 9999 }), campo('Al empezar', o.inicial, pon('inicial'), { min: 0, max: 9999 })),
    h('div', { class: 'fila' }, campo('Imagen', o.imagen, pon('imagen', pintar), { opciones: [['icono', 'Icono plano'], ['modelo', 'Foto del modelo 3D']] }), campo('Casillas de ancho', o.celdasAncho, pon('celdasAncho'), { min: 1, max: 8 }), campo('de alto', o.celdasAlto, pon('celdasAlto'), { min: 1, max: 8 })),
    h('h2', {}, 'Atributos'), atributos,
    h('h2', {}, 'Modelo 3D'),
    m.archivo ? h('p', {}, m.guion ? 'Forjado con Bob' : `Modelo importado: ${m.archivo}`) : campo('Modelo base', m.base, (v) => { cambiar(() => { m.base = v; }); pintar(); }, { opciones: BASES }),
    ...(m.archivo || m.base === 'ninguno' ? [] : [
      h('div', { class: 'fila' }, campo('Largo', m.largo, ponM('largo'), med), campo('Ancho', m.ancho, ponM('ancho'), med), campo('Grosor', m.grosor, ponM('grosor'), med)),
      h('div', { class: 'fila' }, campo('Principal', m.colorPrincipal, ponM('colorPrincipal'), { tipo: 'color' }), campo('Secundario', m.colorSecundario, ponM('colorSecundario'), { tipo: 'color' }), campo('Detalle', m.colorDetalle, ponM('colorDetalle'), { tipo: 'color' })),
      h('div', { class: 'fila' }, campo('Metal', m.metal, ponM('metal'), uno), campo('Rugosidad', m.rugosidad, ponM('rugosidad'), uno), campo('Brillo', m.brillo, ponM('brillo'), { ...uno, max: 3 })),
    ]),
    h('div', { class: 'fila' }, h('button', { class: 'principal', onclick: intentar(async () => { await llamar('puedoForjar'); dialogoForja(o); }) }, m.guion ? 'Mejorar con IA' : 'Forjar con IA'), h('button', { onclick: intentar(async () => { await llamar('puedoForjar'); dialogoGuion(o); }) }, 'Editar guion')),
    m.archivo ? h('button', { onclick: () => { cambiar(() => { m.archivo = null; }); pintar(); } }, 'Volver al modelo base')
      : h('button', { onclick: intentar(async () => { const f = await llamar('importarModelo'); if (f) { cambiar(() => { m.archivo = f; m.guion = null; }); pintar(); } }) }, 'Importar modelo .glb'),
    h('div', { class: 'fila' },
      h('button', { onclick: () => { cambiar(() => { const { id: _, ...resto } = structuredClone(o); const c = objetoNuevo(ids(p.objetos), { ...resto, nombre: `${o.nombre} (copia)`.slice(0, 120) }); p.objetos.push(c); selObj = c.id; }); pintar(); } }, 'Duplicar'),
      h('button', { class: 'peligro', onclick: () => { cambiar(() => { p.objetos = p.objetos.filter((x) => x !== o); }); pintar(); avisar('Objeto eliminado. Ctrl+Z para recuperarlo.'); } }, 'Eliminar')));
}

/* ---------- Historia, misiones y otras fichas ---------- */
function vistaFichas() {
  const f = p.fichas.find((x) => x.id === selFicha) ?? p.fichas[0], lista = h('div', { class: 'lista' });
  const categorias = [...new Set(['Misiones', 'Historia', ...p.pantallas.flatMap((s) => s.elementos.map((e) => e.categoria)), ...p.fichas.map((x) => x.categoria)])].filter(Boolean);
  const nueva = () => { cambiar(() => { const n = { id: idLibre('ficha', ids(p.fichas)), categoria: f?.categoria ?? 'Misiones', titulo: 'Sin título', texto: '', objetivos: [], inicial: true }; p.fichas.push(n); selFicha = n.id; }); pintar(); };
  const pintarLista = () => lista.replaceChildren(...categorias.flatMap((c) => {
    const suyas = p.fichas.filter((x) => x.categoria === c);
    return suyas.length ? [h('h2', {}, c), ...suyas.map((x) => h('button', { class: x === f ? 'activa' : '', onclick: () => { selFicha = x.id; pintar(); } }, h('span', {}, x.titulo)))] : [];
  }));
  pintarLista();
  const centro = h('section', { class: 'pagina' });
  vista.replaceChildren(h('aside', {}, h('button', { class: 'principal', onclick: nueva }, 'Nueva ficha'), lista), centro, h('aside', {}, h('h2', {}, 'Dónde se ven'),
    h('p', {}, 'Cada ficha aparece en las listas de su misma categoría. Para mostrar una categoría nueva, abre una ventana en Interfaces y pulsa «Añadir sección».')));
  if (!f) { centro.append(h('h1', {}, 'Aún no hay fichas'), h('p', {}, 'Escribe aquí las misiones, la historia, los documentos o lo que quiera contar tu juego.')); return; }
  const pon = (k, extra) => (v) => { cambiar(() => { f[k] = v; }, `${f.id}.${k}`); extra?.(); };
  const categoria = h('input', { value: f.categoria, maxLength: 60, onchange: () => { if (categoria.value.trim()) cambiar(() => { f.categoria = categoria.value.trim(); }); pintar(); } });
  categoria.setAttribute('list', 'categorias');
  const id = campo('Identificador para tu código', f.id, () => {}); id.querySelector('input').readOnly = true;
  centro.append(campo('Título', f.titulo, pon('titulo', pintarLista), { max: 160 }),
    h('div', { class: 'fila' }, h('label', { class: 'campo' }, 'Categoría (elige una o escribe otra)', categoria, h('datalist', { id: 'categorias' }, categorias.map((c) => h('option', { value: c })))), id),
    campo('Texto', f.texto, pon('texto'), { largo: true, max: 20000 }),
    h('div', { class: 'fila', style: 'align-items:end' }, campo('En un tablero, cuelga de', f.enlace, pon('enlace'), { opciones: [['', 'Nada: es la carpeta del caso'], ...p.fichas.filter((x) => x !== f && x.categoria === f.categoria).map((x) => [x.id, x.titulo])] }),
      h('button', { class: 'fijo', onclick: () => elegirIcono((i) => { cambiar(() => { f.icono = i; }); pintar(); }) }, f.icono ? h('i', { class: 'icono-boton', html: svgIcono(f.icono) }) : '', f.icono ? 'Cambiar foto' : 'Ponerle foto'), ...(f.icono ? [h('button', { class: 'fijo', onclick: () => { cambiar(() => { f.icono = ''; }); pintar(); } }, 'Quitar foto')] : [])),
    campo('Objetivos, uno por línea (opcional)', f.objetivos.join('\n'), (v) => pon('objetivos')(v.split('\n').map((x) => x.trim().slice(0, 300)).filter(Boolean).slice(0, 50)), { largo: true, max: 15000 }),
    h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: f.inicial, onchange: (e) => pon('inicial')(e.target.checked) }), 'Visible desde el principio. Si no, tu juego la desbloquea.'),
    h('button', { class: 'peligro', style: 'align-self:start', onclick: () => { cambiar(() => { p.fichas = p.fichas.filter((x) => x !== f); }); pintar(); avisar('Ficha eliminada. Ctrl+Z para recuperarla.'); } }, 'Eliminar ficha'));
}

/* ---------- Archivos propios: letras e imágenes ---------- */
const cssFuente = (f) => { const i = infoFuente(f); return { fontFamily: `"${i.familia}"`, fontWeight: i.peso, fontStyle: i.cursiva }; };
const TIPO = { ttf: 'font/ttf', otf: 'font/otf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
async function cargarPropio(x) {
  if (!esPropio(x) || propios.has(x)) return;
  const datos = await llamar('leerRecurso', x), url = URL.createObjectURL(new Blob([datos], { type: TIPO[x.split('.').at(-1)] }));
  if (/\.(ttf|otf)$/.test(x)) document.fonts.add(await new FontFace(infoFuente(x).familia, `url(${url})`).load());
  propios.set(x, url);
}
/** Al abrir un proyecto carga todo lo que nombra como «propio/…» y avisa de lo que falte. */
async function cargarPropios() {
  const faltan = [];
  for (const x of new Set(JSON.stringify(p).match(/propio\/[a-z0-9_]+\.(?:ttf|otf|png|jpg|webp|svg)/g) ?? [])) await cargarPropio(x).catch(() => faltan.push(x.slice(7)));
  if (faltan.length) avisar(`Faltan archivos en la carpeta «recursos»: ${faltan.join(', ')}`, true);
}
const anadirPropio = (clase, al) => intentar(async () => { const x = await llamar('importarRecurso', clase); if (x) { await cargarPropio(x); al(x); } });
function campoFuente(valor, al) {
  const mias = [...new Set([...propios.keys(), valor])].filter((x) => /^propio\/.*\.(ttf|otf)$/.test(x));
  const c = campo('Letra', valor, (v) => { if (v !== '+') return al(v); c.querySelector('select').value = valor; anadirPropio('letra', (x) => { c.querySelector('select').prepend(h('option', { value: x }, `Mía: ${x.slice(7)}`)); c.querySelector('select').value = x; al(x); })(); },
    { opciones: [...mias.map((x) => [x, `Mía: ${x.slice(7)}`]), ...Object.entries(FUENTES).map(([k, f]) => [k, `${k} (${f.estilo})`]), ['+', 'Añadir mi letra (.ttf, .otf)…']] });
  return c;
}
/** Un color que puede quedarse «como el borde». */
function campoColorOpcional(etiqueta, valor, respaldo, al) {
  const caja = h('div', {}), pintar_ = (v) => caja.replaceChildren(v ? campoColor(etiqueta, v, al) : h('label', { class: 'campo' }, etiqueta, h('button', { type: 'button', onclick: () => { al(respaldo); pintar_(respaldo); } }, 'Automático. Elegir color')), ...(v ? [h('button', { type: 'button', class: 'mini-boton', onclick: () => { al(''); pintar_(''); } }, 'Volver a automático')] : []));
  pintar_(valor); return caja;
}

/* ---------- Imagen de cada objeto ---------- */
const listas = new Map(); // Fotos ya hechas: clave del objeto -> url
const claveFoto = (o) => JSON.stringify([o.modelo, o.celdasAncho, o.celdasAlto]);
let porRepintar;
/** Su foto en 3D si la usa (mientras se hace, el icono), o su icono. */
function retrato(o) {
  if (!conFoto(o)) return h('i', { class: 'retrato', html: svgIcono(o.icono, p.rarezas[o.rareza]) });
  const k = claveFoto(o), i = h('i', { class: 'retrato' });
  if (listas.has(k)) i.append(h('img', { src: listas.get(k), alt: '' }));
  else {
    i.innerHTML = svgIcono(o.icono, '#8b9298');
    fotografiar(o).then((url) => { listas.set(k, url); clearTimeout(porRepintar); porRepintar = setTimeout(() => dispatchEvent(new Event('fotos')), 60); }, () => {});
  }
  return i;
}

/* ---------- Interfaces ---------- */
function dibujar(e, s = pantalla()) {
  const d = h('div', { class: 'el' + (e.id === selEl ? ' sel' : '') });
  d.dataset.id = e.id;
  Object.assign(d.style, { left: `${e.x}px`, top: `${e.y}px`, width: `${e.ancho}px`, height: `${e.alto}px` });
  let caja = (n, fondo) => Object.assign(n.style, {
    background: fondo, border: `${e.grosorBorde}px solid ${e.borde}`, borderBottomWidth: `${e.grosorBorde + (e.grosorBorde ? e.relieve : 0)}px`, borderRadius: `${e.radio}px`,
    cornerShape: e.forma === 'cortada' ? 'bevel' : '', boxShadow: e.sombra ? `0 ${e.sombra / 3}px ${e.sombra}px #0005` : '',
    transform: e.inclinado ? `skewX(${-e.inclinado}deg)` : '', backdropFilter: e.desenfoque ? `blur(${e.desenfoque}px) grayscale(${e.gris})` : '',
  });
  if (e.textura !== 'ninguna' && ['boton', 'pestanas', 'ranuras'].includes(e.tipo)) {
    const lisa = caja, [tw, th] = medidaTextura(e).map(Math.round);
    caja = (n, fondo) => { lisa(n, fondo); Object.assign(n.style, { background: `url("data:image/svg+xml,${encodeURIComponent(texturaSVG(e.textura, tw, th, fondo))}") center/100% 100% no-repeat`, borderColor: 'transparent', boxShadow: '' }); };
  }
  const recto = (texto) => h('span', { style: e.inclinado ? `transform:skewX(${e.inclinado}deg)` : '' }, texto);
  const porTramos = e.tipo === 'barra' && (e.segmentos > 1 || e.desdeCentro);
  if (['panel', 'barra', 'boton'].includes(e.tipo) && !porTramos) caja(d, e.fondo);
  if (e.tipo === 'barra' && e.desdeCentro) {
    const huso = (q, alto) => h('div', { style: `position:absolute;left:${50 - q / 2}%;width:${q}%;top:${50 - alto / 2}%;height:${alto}%;clip-path:polygon(0 50%,6% 0,94% 0,100% 50%,94% 100%,6% 100%);background:` });
    const a = huso(100, 100), b = huso(e.valor * 100, 72); a.style.background = e.fondo; b.style.background = e.color;
    d.append(a, b, h('div', { style: `position:absolute;left:calc(50% - 1.5px);width:3px;top:-25%;height:150%;background:${e.borde}` }));
  } else if (porTramos) {
    Object.assign(d.style, { display: 'flex', gap: `${e.separacion}px` });
    for (let i = 0; i < e.segmentos; i++) {
      const lleno = Math.min(1, Math.max(0, e.valor * e.segmentos - i)) * 100, t = h('div'); caja(t, `linear-gradient(90deg,${e.color} ${lleno}%,${e.fondo} ${lleno}%)`); t.style.flex = 1; d.append(t);
    }
  }
  if (e.tipo === 'anillo') {
    const lado = Math.min(e.ancho, e.alto), r = Math.max(1, (lado - e.grosor) / 2), vuelta = 2 * Math.PI * r, paso = (vuelta * e.arco) / 360 / e.segmentos, corte = e.segmentos > 1 ? e.separacion : 0;
    const arco = (color, desde, largo) => (largo > 0 ? `<circle cx="${e.ancho / 2}" cy="${e.alto / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${e.grosor}" stroke-dasharray="${largo} ${vuelta}" stroke-dashoffset="${-desde}" transform="rotate(${e.inicio - 90} ${e.ancho / 2} ${e.alto / 2})"/>` : '');
    d.innerHTML = `<svg viewBox="0 0 ${e.ancho} ${e.alto}">${Array.from({ length: e.segmentos }, (_, i) => arco(e.fondo, paso * i + corte / 2, paso - corte) + arco(e.color, paso * i + corte / 2, (paso - corte) * Math.min(1, Math.max(0, e.valor * e.segmentos - i)))).join('')}</svg>`;
  }
  if (e.tipo === 'barra' && !porTramos) { d.style.overflow = 'hidden'; d.append(h('div', { style: `height:100%;width:${e.valor * 100}%;background:${e.color}` })); }
  const letra = { ...cssFuente(e.fuente), fontSize: `${e.tamano}px`, color: e.color, lineHeight: 1.2, ...(e.contorno ? { webkitTextStroke: `${e.contorno * 0.9}px ${colorContorno(e.color)}`, paintOrder: 'stroke fill' } : {}) };
  if (e.tipo === 'detalle') {
    caja(d, e.fondo); Object.assign(d.style, letra, { padding: '16px', whiteSpace: 'pre-wrap', overflow: 'hidden' });
    const o = p.objetos[0];
    if (e.centrado) d.style.textAlign = 'center';
    d.append(...(o ? [h('span', { style: 'font-size:1.25em' }, o.nombre), `${e.centrado ? '\n' : '\n\n'}${o.descripcion}${e.conAtributos ? '\n\n' + o.atributos.map((a) => `${legible(a.clave)}: ${a.valor}`).join('\n') : ''}`] : ['Nombre y descripción del objeto elegido']));
  }
  if (e.tipo === 'lista') {
    const suyas = p.fichas.filter((f) => f.categoria === e.categoria), f = suyas[0];
    const col = (ancho, t) => { const c = h('div', {}, t); caja(c, e.fondo); Object.assign(c.style, letra, { flex: ancho, padding: '16px', whiteSpace: 'pre-wrap', overflow: 'hidden' }); return c; };
    Object.assign(d.style, { display: 'flex', gap: '12px' });
    d.append(col(0.6, suyas.map((x) => x.titulo).join('\n') || `Sin fichas de «${e.categoria}»`), col(1, f ? [f.titulo, '', f.texto, '', ...f.objetivos.map((x) => `[  ] ${x}`)].join('\n') : ''));
  }
  if (e.tipo === 'adorno') {
    if (e.figura === 'imagen') d.append(propios.has(e.imagen) ? h('img', { src: propios.get(e.imagen), alt: '', draggable: false, style: `width:100%;height:100%;opacity:${e.color.length > 7 ? parseInt(e.color.slice(7), 16) / 255 : 1}` }) : h('div', { class: 'hueco' }, 'Elige una imagen'));
    else if (PESADAS.has(e.figura)) d.style.background = `url("data:image/svg+xml,${encodeURIComponent(adornoSVG(e))}") 0 0/100% 100%`;
    else d.innerHTML = adornoSVG(e);
  }
  if (e.tipo === 'objetivos') {
    const suyas = p.fichas.filter((f) => f.categoria === e.categoria && f.objetivos.length), t = e.tamano;
    const cuadro = (texto, sangra) => h('div', { style: `display:flex;gap:.4em;align-items:center;margin-top:.35em;padding-left:${sangra}px` }, h('i', { style: `flex:none;width:.62em;height:.62em;border:1.5px solid` }), texto);
    const c = h('div', { style: 'padding:14px 18px' }, h('div', { style: `color:${e.acento || e.color};border-bottom:1px solid ${e.color.slice(0, 7)}4d;padding-bottom:.25em` }, `${e.texto}  ${suyas.length}`), ...suyas.slice(0, e.filas).flatMap((f) => [cuadro(f.titulo, 0), cuadro(f.objetivos[0], t * 0.9)]));
    caja(c, e.fondo); Object.assign(d.style, letra, { overflow: 'hidden', whiteSpace: 'nowrap' }); d.append(c);
  }
  if (e.tipo === 'tablero') {
    const t = tenderTablero(p.fichas.filter((f) => f.categoria === e.categoria));
    if (!t.length) d.append(h('div', { class: 'hueco' }, `Crea fichas de la categoría «${e.categoria}»`));
    else {
      const x0 = Math.min(...t.map((q) => q.x - TARJETAS[q.clase][0] / 2)) - 40, y0 = Math.min(...t.map((q) => q.y - TARJETAS[q.clase][1] / 2)) - 40, x1 = Math.max(...t.map((q) => q.x + TARJETAS[q.clase][0] / 2)) + 40, y1 = Math.max(...t.map((q) => q.y + TARJETAS[q.clase][1] / 2)) + 40;
      const k = Math.min(1.15, Math.max(0.3, Math.min(e.ancho / (x1 - x0), e.alto / (y1 - y0)))), alfiler = (q) => [q.x, q.y - TARJETAS[q.clase][1] * 0.44];
      const capa_ = h('div', { style: `position:absolute;left:${e.ancho / 2 - ((x0 + x1) / 2) * k}px;top:${e.alto / 2 - ((y0 + y1) / 2) * k}px;transform:scale(${k});transform-origin:0 0` });
      for (const q of t) {
        const [w, al] = TARJETAS[q.clase], n = h('div', { class: `tarjeta ${q.clase}`, style: `left:${q.x - w / 2}px;top:${q.y - al / 2}px;width:${w}px;height:${al}px;rotate:${giroTarjeta(q.ficha.id)}deg;background:url("data:image/svg+xml,${encodeURIComponent(adornoSVG({ figura: q.clase, ancho: w, alto: al, color: colorTarjeta(e, q.clase) }))}")` });
        Object.assign(n.style, cssFuente(e.fuente));
        if (q.clase === 'foto') n.append(h('i', { html: svgIcono(q.ficha.icono, '#d1e0d6') }));
        n.append(h('b', {}, q.ficha.titulo), ...(q.clase === 'nota' ? [h('p', {}, q.ficha.texto)] : []));
        capa_.append(n);
      }
      const hilos = t.flatMap((q) => { const o = t.find((z) => z.ficha.id === q.desde); if (!o || o === q) return []; const [a, b] = [alfiler(o), alfiler(q)]; return [`<path d="M${a.join(' ')}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.1} ${b.join(' ')}" fill="none"/>`]; });
      capa_.append(h('div', { class: 'hilos', style: `color:${activo(e)}`, html: `<svg width="1" height="1" overflow="visible" stroke="currentColor" stroke-width="3">${hilos.join('')}${t.map((q) => { const [a, b] = alfiler(q); return `<circle cx="${a}" cy="${b}" r="7" fill="currentColor" stroke="none"/><circle cx="${a - 2}" cy="${b - 2}" r="2.5" fill="#fff9" stroke="none"/>`; }).join('')}</svg>` }));
      d.style.overflow = 'hidden'; d.append(capa_);
    }
  }
  if (e.tipo === 'atributos') {
    caja(d, e.fondo);
    const ats = (p.objetos.find((o) => o.atributos.length > 2) ?? p.objetos[0])?.atributos ?? [];
    Object.assign(d.style, letra, { display: 'grid', gridTemplateColumns: `repeat(${e.columnas},1fr)`, gap: `0 ${e.separacion}px`, padding: '18px', alignContent: 'start', overflow: 'hidden' });
    d.append(...ats.map((a) => h('div', { style: `height:${e.tamano * 1.95}px` }, h('div', { style: 'display:flex;justify-content:space-between;line-height:1.2' }, legible(a.clave), h('span', { style: 'opacity:.7' }, String(a.valor))),
      h('div', { style: `height:3px;margin-top:4px;outline:0 solid;border-inline:2px solid ${e.color};background:linear-gradient(90deg,${e.color} ${Math.min(100, a.valor)}%,${e.color.slice(0, 7)}40 ${Math.min(100, a.valor)}%)` }))));
  }
  if (e.tipo === 'corazones') {
    const filas = Math.ceil(e.segmentos / e.columnas), lado = Math.min((e.ancho - e.separacion * (e.columnas - 1)) / e.columnas, (e.alto - e.separacion * (filas - 1)) / filas);
    for (let i = 0; i < e.segmentos; i++) {
      const lleno = Math.ceil(Math.min(1, Math.max(0, e.valor * e.segmentos - i)) * 4 - 0.001) / 4;
      d.append(h('div', { class: 'corazon', style: `left:${(i % e.columnas) * (lado + e.separacion)}px;top:${Math.floor(i / e.columnas) * (lado + e.separacion)}px;width:${lado}px;height:${lado}px` }, h('i', { html: svgIcono(e.icono, e.fondo) }), h('i', { html: svgIcono(e.icono, e.color), style: `clip-path:inset(0 ${100 - lleno * 100}% 0 0)` })));
    }
  }
  if (e.tipo === 'orbe') Object.assign(d.style, { borderRadius: '50%', border: `${e.grosor}px solid ${e.borde}`, background: `linear-gradient(0deg,${e.color} ${e.valor * 100}%,${e.fondo} ${e.valor * 100}%)`, aspectRatio: 1 });
  if (e.tipo === 'minimapa') {
    d.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="color:${e.color}"><path fill="none" stroke="currentColor" stroke-opacity=".28" d="M-60 30Q0 10 40 34T160 24M-60 62Q10 50 50 70T160 60M-60 88Q20 76 60 92T160 86"/><path fill="none" stroke="#7fb8d8" stroke-opacity=".6" stroke-width="4" d="M-60 78Q14 40 58 52T160 10"/><path fill="currentColor" d="M50 43L55 56 50 53 45 56Z"/></svg>`;
    Object.assign(d.style, { background: e.fondo, border: `${Math.max(1, e.grosorBorde)}px solid ${e.borde}`, borderRadius: e.redondo ? '50%' : 0, overflow: 'hidden' });
  }
  if (e.tipo === 'modelo') {
    const o = p.objetos.find(tieneModelo);
    if (o) d.append(retrato({ ...o, imagen: 'modelo', celdasAncho: 3, celdasAlto: Math.max(1, Math.round((3 * e.alto) / e.ancho)) })); else d.append(h('div', { style: 'display:grid;place-items:center;height:100%;font-size:26px' }, 'Modelo del objeto elegido'));
  }
  if (e.tipo === 'maletin') {
    const g = rejilla(e), t = g.lado + e.separacion, borde = activo(e).slice(0, 7);
    const en = (x, y, w, al, fondo) => { const c = h('div'); caja(c, fondo); Object.assign(c.style, { position: 'absolute', left: `${g.dx + x * t}px`, top: `${g.dy + y * t}px`, width: `${w * t - e.separacion}px`, height: `${al * t - e.separacion}px` }); return c; };
    for (let y = 0; y < e.filas; y++) for (let x = 0; x < e.columnas; x++) { const c = en(x, y, 1, 1, e.fondo); c.classList.add('celda'); c.style.color = `${e.color.slice(0, 7)}29`; d.append(c); }
    acomodar(p.objetos.filter((o) => o.inicial > 0), e.columnas, e.filas).forEach((f, i) => {
      const c = en(f.x, f.y, f.ancho, f.alto, borde + (i ? '38' : '88')), im = retrato(f.objeto);
      if (f.girado) { im.classList.add('girado'); Object.assign(im.style, { width: `${f.alto * t}px`, height: `${f.ancho * t}px` }); }
      c.append(im, ...(f.objeto.pila > 1 ? [h('b', { style: `font:${infoFuente(e.fuente).peso} ${e.tamano}px "${infoFuente(e.fuente).familia}";color:${e.color}` }, String(Math.min(f.objeto.inicial, f.objeto.pila)))] : []));
      if (!i) c.append(h('u', { style: `background:${e.color}` }));
      c.classList.add('ficha'); d.append(c);
    });
  }
  if (e.tipo === 'pestanas' && e.aspecto !== 'normal') {
    const lista = seccionesDe(p, e), activa = lista.find((x) => cadena(pantalla()).includes(x)) ?? lista[0];
    const piezas = disenoPestanas(e, lista, s.tipo === 'seccion'), suya = piezas.find((z) => z.seccion === activa);
    for (const z of piezas) {
      const c = h('div', { style: `position:absolute;left:${z.sigue && suya ? suya.x + suya.ancho / 2 - z.ancho / 2 : z.x}px;top:${z.y}px;width:${z.ancho}px;height:${z.alto}px;display:grid;place-items:center` });
      if (z.tipo === 'titulo') { Object.assign(c.style, letra); c.append(activa?.nombre ?? 'Sin secciones'); }
      else if (z.tipo === 'vecina') { const n = lista.length; Object.assign(c.style, letra, { fontSize: `${e.tamano * 0.72}px`, placeItems: ['center start', 'center', 'center end'][z.alinea], whiteSpace: 'nowrap' }); c.append(lista[(lista.indexOf(activa) + z.paso + n) % n]?.nombre ?? ''); }
      else if (z.tecla) { c.className = 'tecla'; Object.assign(c.style, cssFuente(e.fuente), { fontSize: `${z.alto * 0.68}px`, background: e.colorTecla, color: colorLegible('#14171a', e.colorTecla) }); c.append(z.texto); }
      else if (z.tipo === 'paso') { Object.assign(c.style, letra, { fontSize: `${e.tamano * 1.4}px` }); c.append(z.texto); }
      else {
        const si = z.seccion === activa;
        c.style.opacity = si ? 1 : e.aspecto === 'iconos' ? 0.6 : 0.35;
        if (z.tipo === 'punto') { c.style.background = e.color; c.style.borderRadius = '9px'; }
        else { c.innerHTML = z.seccion.icono ? svgIcono(z.seccion.icono, e.color) : ''; if (si) { caja(c, '#ffffff14'); } }
      }
      d.append(c);
    }
  }
  if (e.tipo === 'pestanas' && e.aspecto === 'normal') {
    Object.assign(d.style, { display: 'flex', gap: '6px', flexDirection: e.alto > e.ancho ? 'column' : 'row' });
    const lista = seccionesDe(p, e), activa = (lista.find((x) => cadena(pantalla()).includes(x)) ?? lista[0])?.id;
    for (const x of lista) { const b = h('div', {}, recto(x.nombre)); caja(b, x.id === activa ? activo(e) : e.fondo); Object.assign(b.style, letra, { color: x.id === activa ? colorActivo(e) : e.color, flex: 1, display: 'grid', placeItems: 'center', overflow: 'hidden' }); d.append(b); }
    if (!lista.length) { d.append('Sin secciones'); Object.assign(d.style, letra); }
  }
  if (['texto', 'boton'].includes(e.tipo)) {
    Object.assign(d.style, letra, { display: 'flex', alignItems: 'center', justifyContent: e.tipo === 'boton' || e.centrado ? 'center' : 'start', overflow: 'hidden', whiteSpace: 'pre', lineHeight: 1 });
    if (e.tipo === 'boton' && e.tecla) {
      const lado = Math.min(e.alto * 0.62, e.tamano * 1.35);
      d.style.justifyContent = 'start';
      d.append(h('span', { class: 'tecla', style: `margin:0 ${e.tamano * 0.45}px 0 ${e.tamano * 0.35}px;min-width:${lado * Math.max(1, e.tecla.length * 0.45)}px;height:${lado}px;font-size:${lado * 0.68}px;background:${e.colorTecla};color:${colorLegible('#14171a', e.colorTecla)}` }, e.tecla));
    }
    d.append(recto(e.texto));
  }
  if (e.tipo === 'icono') d.innerHTML = svgIcono(e.icono, e.color);
  if (e.tipo === 'ranuras') {
    const g = rejilla(e), muestras = p.objetos.filter((o) => !e.filtro || o.tipo === e.filtro);
    for (let i = 0; i < e.columnas * e.filas; i++) {
      const c = h('div'); if (['caja', 'fila'].includes(e.casilla)) caja(c, e.fondo);
      const corre = e.escalonada && Math.floor(i / e.columnas) % 2 ? (g.an + e.separacion) / 2 : 0;
      Object.assign(c.style, { position: 'absolute', width: `${g.an}px`, height: `${g.al}px`, padding: `${g.lado * 0.1}px`, left: `${g.dx + corre + (i % e.columnas) * (g.an + e.separacion)}px`, top: `${g.dy + Math.floor(i / e.columnas) * (g.al + e.separacion)}px` });
      const o = e.contenedor === 'mochila' ? muestras[i] : null; // Vista previa con los objetos del catálogo; no se exporta.
      if (o && e.casilla === 'fila') { Object.assign(c.style, letra, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 14px' }); const im = retrato(o); Object.assign(im.style, { width: `${g.al * 2}px`, flex: 'none' }); c.append(o.nombre + (o.inicial > 1 ? `  ×${o.inicial}` : ''), im); }
      else if (o) c.append(retrato(o), ...(o.inicial > 1 ? [h('b', { class: 'cuantos' }, String(o.inicial))] : []));
      else if (e.casilla === 'punto') c.append(h('s', { class: 'punto', style: `color:${e.color}` }));
      if (o && !i && e.seleccionada === 'esquinas') c.append(h('u', { class: 'marco', style: `color:${e.color}` }));
      if (o && !i && e.seleccionada === 'enso') c.append(h('u', { class: 'enso', html: adornoSVG({ figura: 'enso', ancho: 160, alto: 160, color: activo(e) }) }));
      d.append(c);
    }
  }
  return d;
}

let obsLienzo, alLlegarFotos = null;
const ventanaDe = (s) => p.pantallas.find((x) => x.elementos.some((e) => e.secciones.includes(s.id)));
/** De la ventana a la pantalla: [ventana, sección, subsección…]. */
function cadena(s) { const c = []; for (let x = s; x && !c.includes(x); x = x.tipo === 'seccion' ? ventanaDe(x) : null) c.unshift(x); return c; }
/** Lo que se ve dentro de una pantalla: su primera sección, la primera de esa, y así. */
function interior(s) { const c = []; for (let x = s; x;) { const e = x.elementos.find((y) => y.tipo === 'pestanas'), n = e && seccionesDe(p, e)[0]; if (!n || c.includes(n) || n === s) break; c.push(n); x = n; } return c; }
const ventanaMostrada = (s) => cadena(s).find((x) => x.tipo === 'ventana') ?? null;
/** Lo mismo que se verá en Godot: los HUD y, encima, la ventana con su sección, plana o en 3D. */
function vistaJuego(s) {
  const v = ventanaMostrada(s), quieto = (x) => x.elementos.map((e) => { const d = dibujar(e, x); d.classList.remove('sel'); return d; });
  const huds = s.tipo === 'hud' ? [s] : p.pantallas.filter((x) => x.tipo === 'hud' && !x.apagada && !esAnuncio(x)).slice(0, 1);
  const capas = huds.map((x) => h('div', { class: 'capa' }, quieto(x)));
  if (!v) return capas;
  const hoja = h('div', { class: 'capa ventana' }, [...cadena(s), ...interior(s)].flatMap(quieto));
  if (v.vista !== '3d') return [...capas, hoja];
  // Mismos números que panel3d.gd: cámara de 40° y margen de 100 px.
  const z = zona(v), cx = z.x + z.ancho / 2, cy = z.y + z.alto / 2, lado = LADOS.indexOf(v.lado) - 1;
  const x = v.ancho / 2 + lado * Math.max(0, v.ancho / 2 - z.ancho * v.escala / 2 - 100);
  Object.assign(hoja.style, { transformOrigin: `${cx}px ${cy}px` });
  const pose = (giro, escala) => `translate(${x - cx}px,${v.alto / 2 - cy}px) rotateX(${-v.inclinacion}deg) rotateY(${giro}deg) scale(${escala})`;
  hoja.style.transform = pose(v.giro, v.escala);
  hoja.animate([{ transform: pose(v.giro + (v.giro > 0 ? 70 : -70), v.escala * 0.7), opacity: 0 }, { transform: pose(v.giro, v.escala), opacity: 1 }], { duration: v.animacion * 1000, easing: 'cubic-bezier(.2,.8,.3,1)' });
  return [...capas, h('div', { class: 'capa', style: `perspective:${v.alto / 2 / Math.tan(Math.PI / 9)}px` }, hoja)];
}
const capa = (s) => s && h('div', { style: 'position:absolute;inset:0;pointer-events:none;opacity:.55' }, s.elementos.map((e) => { const d = dibujar(e, s); d.classList.remove('sel'); return d; }));
const nombrePantalla = (s) => cadena(s).map((x) => x.nombre).join(' › ');
function vistaInterfaces() {
  const s = pantalla(), caja = h('section', { class: 'visor' }), ficha = h('aside'), capas = h('div', { class: 'lista' });
  vista.replaceChildren(h('aside', {},
    h('div', { class: 'fila' }, h('button', { onclick: dialogoPantalla }, 'Nueva pantalla'), h('button', { class: 'principal', onclick: dialogoImagenIA }, 'Desde una imagen')),
    s && campo('Pantalla', s.id, (v) => { selPan = v; selEl = null; pintar(); }, { opciones: p.pantallas.map((x) => [x.id, nombrePantalla(x)]) }),
    s && h('div', { class: 'anadir' }, TIPOS_ELEMENTO.map((t) => h('button', { onclick: () => { cambiar(() => { const e = elementoNuevo(t, ids(s.elementos)); s.elementos.push(e); selEl = e.id; }); pintar(); } }, `+ ${nombreTipo(t)}`))),
    s && h('h2', {}, 'Capas, de delante hacia atrás'), capas), caja, ficha);
  vista.classList.toggle('en-juego', jugando && Boolean(s));
  obsLienzo?.disconnect();
  if (!s) { caja.append(h('div', { class: 'vacio' }, h('h2', {}, 'Aún no hay pantallas'), h('p', {}, 'Crea una vacía o pásale a la IA la imagen de un HUD que te guste.'))); return; }

  const ref = referencias.get(s.id);
  const lienzo = h('div', { class: 'lienzo' + (ref ? ' damero' : ''), style: `width:${s.ancho}px;height:${s.alto}px` });
  const vestir = () => { lienzo.style.backgroundImage = !ref && fondoEscena() ? `url("${fondoEscena()}")` : ''; };
  vestir();
  const elegirEscena = campo('Fondo de prueba', escena, (v) => {
    if (v !== 'propia') { escena = v; vestir(); return; }
    const f = h('input', { type: 'file', accept: 'image/*', onchange: intentar(async () => { if (f.files[0]) { escenaPropia = (await prepararImagen(f.files[0])).vista; escena = 'propia'; } pintar(); }), oncancel: () => pintar() });
    f.click();
  }, { opciones: [...Object.entries(ESCENAS).map(([k, x]) => [k, x[0]]), ['liso', 'Liso'], ['propia', 'Una captura de mi juego…']] });
  const verJuego = h('button', { class: jugando ? 'principal' : '', onclick: () => { jugando = !jugando; if (jugando && !ventanaMostrada(s) && p.pantallas.some((x) => x.tipo === 'ventana')) avisar('Abre una ventana para verla sobre el HUD.'); pintar(); } }, jugando ? 'Volver a editar' : 'Ver en el juego');
  caja.append(h('div', { class: 'mandos' }, elegirEscena, verJuego));
  let z = 1, tirador;
  caja.append(lienzo);
  const encajar = () => {
    if (!caja.clientWidth) return;
    z = Math.min((caja.clientWidth - 40) / s.ancho, (caja.clientHeight - 130) / s.alto);
    lienzo.style.transform = `translate(${(caja.clientWidth - s.ancho * z) / 2}px,${(caja.clientHeight - s.alto * z) / 2}px) scale(${z})`;
    lienzo.style.setProperty('--z', z);
  };
  obsLienzo = new ResizeObserver(encajar); obsLienzo.observe(caja);
  const colocar = (e) => { tirador?.remove(); if (e) { tirador = h('div', { class: 'tirador', style: `left:${e.x + e.ancho}px;top:${e.y + e.alto}px` }); lienzo.append(tirador); } };
  const redibujar = () => {
    lienzo.classList.toggle('jugando', jugando);
    if (jugando) { lienzo.replaceChildren(...vistaJuego(s)); return; }
    lienzo.replaceChildren(...cadena(s).slice(0, -1).map(capa), ...s.elementos.map((e) => dibujar(e, s)), ...interior(s).map(capa));
    if (ref) lienzo.append(h('img', { src: ref.url, alt: '', style: `opacity:${ref.opacidad}` }));
    colocar(elemento());
  };
  const elegir = (id) => { selEl = id; redibujar(); pintarCapas(); pintarFicha(); };
  lienzo.addEventListener('pointerdown', (ev) => {
    if (jugando) return;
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
      lienzo.querySelector('.el.sel').replaceWith(dibujar(e, s)); colocar(e);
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
        campo('Tipo', s.tipo, (v) => { cambiar(() => { s.tipo = v; }); pintar(); }, { opciones: [['hud', 'HUD, siempre visible'], ['ventana', 'Ventana que se abre'], ['seccion', 'Sección de una ventana']] }),
        ...(s.tipo === 'seccion' ? [h('div', { class: 'fila' }, h('i', { style: 'display:flex;width:34px;flex:none', html: svgIcono(s.icono) }), h('button', { onclick: () => elegirIcono((i) => { cambiar(() => { s.icono = i; }); pintar(); }) }, 'Icono de la sección'))] : []),
        ...(esAnuncio(s) ? [h('p', {}, 'Es un aviso: solo aparece con $Lumbre.anunciar("título", "subtítulo").')] : []),
        ...(s.tipo === 'hud' && !esAnuncio(s) ? [h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: s.apagada, onchange: (ev) => cambiar(() => { s.apagada = ev.target.checked; }) }), `Empieza apagado. Se enciende con $Lumbre.mostrar_hud("${s.id}")`)] : []),
        ...(s.tipo !== 'seccion' ? [campo('Segundos de animación al aparecer', s.animacion, (v) => cambiar(() => { s.animacion = v; }, `${s.id}.an`), { min: 0, max: 3, paso: 0.05 })] : []),
        ...(s.tipo === 'hud' ? [campo('Se oculta tras estos segundos sin cambios (0, nunca)', s.ocultar, (v) => cambiar(() => { s.ocultar = v; }, `${s.id}.o`), { min: 0, max: 60 })] : []),
        ...(s.tipo === 'ventana' ? [
          campo('Cómo aparece', s.vista, (v) => { cambiar(() => { s.vista = v; }); jugando = true; pintar(); }, { opciones: [['3d', 'En 3D, girada a un lado'], ['plana', 'Plana, donde la dibujas']] }),
          ...(s.vista === '3d' ? [
            campo('Lado', s.lado, (v) => { cambiar(() => { s.lado = v; const g = Math.abs(s.giro); s.giro = v === 'centro' ? 0 : v === 'izquierda' ? g || 20 : -(g || 20); }); jugando = true; pintar(); }, { opciones: LADOS }),
            ...[['Tamaño', 'escala', { min: 0.3, max: 1.2, paso: 0.05 }], ['Giro', 'giro', { min: -60, max: 60 }], ['Inclinación', 'inclinacion', { min: -45, max: 45 }]].map(([t, k, o]) => campo(t, s[k], (v) => { cambiar(() => { s[k] = v; }, `${s.id}.${k}`); if (jugando) redibujar(); }, { ...o, deslizar: true })),
            h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: s.modelo3d, onchange: (ev) => cambiar(() => { s.modelo3d = ev.target.checked; }) }), 'Mostrar el modelo 3D del objeto elegido')] : []),
          h('div', { class: 'fila' }, campoTecla(s), h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: s.pausa, onchange: (ev) => cambiar(() => { s.pausa = ev.target.checked; }) }), 'Pausa el juego')),
          ] : []),
        ...(s.tipo === 'ventana' || s.elementos.some((x) => x.tipo === 'pestanas') ? [h('h2', {}, 'Secciones'), ...listaSecciones(s), h('button', { onclick: () => dialogoSeccion(s) }, 'Añadir sección')] : []),
        h('h2', {}, 'Estilo y sonidos'),
        h('button', { class: 'principal', onclick: () => dialogoDisenos(s) }, `Diseño: ${p.estilos.find((x) => x.id === s.estilo)?.nombre ?? 'sin elegir'}`),
        h('div', { class: 'fila' }, h('button', { onclick: () => dialogoEstilo(s) }, 'Editar estilo'), h('button', { onclick: () => { const x = estiloDe(p, s); cambiar(() => p.pantallas.forEach((y) => aplicarEstilo(y, x))); pintar(); avisar(`Estilo ${x.nombre} en todas las pantallas`); } }, 'Usar en todas')),
        ...(ref ? [campo('Opacidad de la imagen de referencia', ref.opacidad, (v) => { ref.opacidad = v; redibujar(); }, { min: 0, max: 1, paso: 0.05, deslizar: true }), h('button', { onclick: () => { referencias.delete(s.id); pintar(); } }, 'Quitar referencia')] : []),
        h('p', {}, 'Selecciona un elemento para editarlo.'),
        h('button', { class: 'peligro', onclick: () => { cambiar(() => quitarPantalla(p, s.id)); pintar(); avisar('Pantalla eliminada. Ctrl+Z para recuperarla.'); } }, 'Eliminar pantalla'));
      return;
    }
    const pon = (k) => (v) => { cambiar(() => { e[k] = v; }, `${s.id}.${e.id}.${k}`); redibujar(); };
    const orden = (d) => () => { const i = s.elementos.indexOf(e), j = i + d; if (j < 0 || j >= s.elementos.length) return; cambiar(() => { s.elementos.splice(i, 1); s.elementos.splice(j, 0, e); }); redibujar(); pintarCapas(); };
    const letras = CON_LETRA.includes(e.tipo), conCaja = !['texto', 'icono', 'anillo', 'adorno', 'orbe', 'corazones', 'modelo', 'tablero'].includes(e.tipo);
    const muestra = h('div', { class: 'muestra' }, '0123456789 ñÁ');
    const ponMuestra = () => Object.assign(muestra.style, cssFuente(e.fuente));
    ponMuestra();
    const nombre = campo('Identificador', e.id, () => {});
    nombre.querySelector('input').onchange = (ev) => { const v = idLibre(ev.target.value, new Set(s.elementos.filter((x) => x !== e).map((x) => x.id))); cambiar(() => { e.id = v; }); elegir(v); };
    ficha.replaceChildren(nombre,
      h('div', { class: 'fila' }, campo('X', e.x, pon('x'), { paso: 'any' }), campo('Y', e.y, pon('y'), { paso: 'any' }), campo('Ancho', e.ancho, pon('ancho'), { min: 1, paso: 'any' }), campo('Alto', e.alto, pon('alto'), { min: 1, paso: 'any' })),
      campo('Se ancla a', e.ancla, pon('ancla'), { opciones: Object.keys(ANCLAS) }),
      ...(['texto', 'boton'].includes(e.tipo) ? [campo('Texto', e.texto, pon('texto'))] : []),
      ...(letras ? [h('div', { class: 'fila' }, campoFuente(e.fuente, (v) => { pon('fuente')(v); ponMuestra(); }), campo('Tamaño', e.tamano, pon('tamano'), { min: 4, max: 300 })), muestra] : []),
      ...(['icono', 'corazones'].includes(e.tipo) ? [h('button', { onclick: () => elegirIcono((i) => { pon('icono')(i); }) }, 'Elegir icono')] : []),
      ...(['barra', 'anillo', 'orbe', 'corazones'].includes(e.tipo) ? [campo('Relleno de muestra', e.valor, pon('valor'), { min: 0, max: 1, paso: 0.01, deslizar: true })] : []),
      ...(['barra', 'anillo', 'corazones'].includes(e.tipo) ? [h('div', { class: 'fila' }, campo(e.tipo === 'corazones' ? 'Cantidad' : 'Segmentos', e.segmentos, pon('segmentos'), { min: 1, max: 40 }), campo('Separación', e.separacion, pon('separacion'), { min: 0, max: 100 }), ...(e.tipo === 'anillo' ? [campo('Grosor', e.grosor, pon('grosor'), { min: 1, max: 200 })] : []))] : []),
      ...(e.tipo === 'pestanas' ? [campo('Aspecto', e.aspecto, pon('aspecto'), { opciones: ASPECTOS.map((x) => [x, { normal: 'Pestañas con texto', iconos: 'Iconos con teclas Q y E', carrusel: 'Una a una, con flechas', vecinas: 'Título y vecinas a los lados' }[x]]) })] : []),
      ...((e.tipo === 'pestanas' && e.aspecto === 'vecinas') || e.tipo === 'texto' ? [h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: e.centrado, onchange: (ev) => pon('centrado')(ev.target.checked) }), 'Centrado')] : []),
      ...(e.tipo === 'ranuras' ? [
        campo('Solo muestra', e.filtro, pon('filtro'), { opciones: [['', 'Todo'], ...TIPOS.map((x) => [x, legible(x)])] }),
        h('div', { class: 'fila' }, campo('Casillas vacías', e.casilla, pon('casilla'), { opciones: CASILLAS.map((x) => [x, { caja: 'Cajas', punto: 'Puntos', nada: 'Nada', fila: 'Filas con nombre' }[x]]) }), campo('Al elegir', e.seleccionada, pon('seleccionada'), { opciones: SELECCIONES.map((x) => [x, { brillo: 'Brilla', esquinas: 'Esquinas', enso: 'Círculo de tinta' }[x]]) })),
        h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: e.escalonada, onchange: (ev) => pon('escalonada')(ev.target.checked) }), 'Filas escalonadas')] : []),
      ...(['tablero', 'objetivos'].includes(e.tipo) ? [campo('Categoría de fichas que muestra', e.categoria, pon('categoria'), { max: 60 })] : []),
      ...(e.tipo === 'tablero' ? [h('p', {}, 'Cada ficha elige de cuál cuelga en Historia y misiones. En el juego se arrastra, se acerca con la rueda y se pulsa para leer.'), campoColor('Papel', e.fondo, pon('fondo')), campoColor('Carpeta', e.borde, pon('borde')), campoColorOpcional('Hilo y alfileres', e.acento, e.borde, pon('acento'))] : []),
      ...(e.tipo === 'objetivos' ? [campo('Título', e.texto, pon('texto')), campo('Cuántos muestra', e.filas, pon('filas'), { min: 1, max: 30 })] : []),
      ...(e.tipo === 'barra' ? [h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: e.desdeCentro, onchange: (ev) => pon('desdeCentro')(ev.target.checked) }), 'Crece desde el centro')] : []),
      ...(e.tipo === 'pestanas' ? [h('div', { class: 'fila' }, campoTecla(e, `${s.id}.${e.id}.a`, redibujar, 'teclaAntes', 'Tecla anterior', teclasSeccion(e, s.tipo === 'seccion')[0]), campoTecla(e, `${s.id}.${e.id}.d`, redibujar, 'teclaDespues', 'Tecla siguiente', teclasSeccion(e, s.tipo === 'seccion')[1]))] : []),
      ...(e.figura === 'imagen' && e.tipo === 'adorno' ? [h('button', { class: 'principal', onclick: anadirPropio('imagen', (x) => { pon('imagen')(x); }) }, e.imagen ? `Cambiar imagen (${e.imagen.slice(7)})` : 'Elegir mi imagen…')] : []),
      ...(['boton', 'pestanas', 'ranuras'].includes(e.tipo) ? [campo('Textura del fondo', e.textura, pon('textura'), { opciones: Object.entries(TEXTURAS) })] : []),
      ...(['boton', 'pestanas', 'ranuras', 'maletin', 'objetivos'].includes(e.tipo) ? [campoColorOpcional({ boton: 'Al señalarlo', pestanas: 'Pestaña activa', objetivos: 'Título' }[e.tipo] ?? 'Lo elegido', e.acento, e.borde, pon('acento'))] : []),
      ...(e.tipo === 'ranuras' ? [campoColor('Lo equipado', e.colorPuesto, pon('colorPuesto'))] : []),
      ...((e.tipo === 'boton' && e.tecla) || e.tipo === 'maletin' || (e.tipo === 'pestanas' && ['iconos', 'vecinas'].includes(e.aspecto)) ? [campoColor('Dibujo de las teclas', e.colorTecla, pon('colorTecla'))] : []),
      ...(e.tipo === 'minimapa' ? [h('p', {}, 'Llama a $Lumbre.seguir($Jugador) para que muestre tu mundo, en 2D o en 3D.'), h('div', { class: 'fila' }, campo('Mundo visible (m o px)', e.alcance, pon('alcance'), { min: 1, max: 20000 }), h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: e.redondo, onchange: (ev) => pon('redondo')(ev.target.checked) }), 'Redondo'))] : []),
      ...(e.tipo === 'modelo' ? [h('p', {}, 'Muestra girando el objeto elegido. Con $Lumbre.personaje enseña a tu personaje.')] : []),
      ...(e.tipo === 'orbe' ? [campo('Grosor del aro', e.grosor, pon('grosor'), { min: 1, max: 200 }), campoColor('Aro', e.borde, pon('borde'))] : []),
      ...(e.tipo === 'corazones' ? [h('div', { class: 'fila' }, campo('Por fila', e.columnas, pon('columnas'), { min: 1, max: 30 }))] : []),
      ...(e.tipo === 'adorno' ? [campo('Dibujo', e.figura, pon('figura'), { opciones: Object.entries(FIGURAS) }), campoColor('Color', e.color, pon('color'))] : []),
      ...(e.tipo === 'anillo' ? [h('div', { class: 'fila' }, campo('Arco (grados)', e.arco, pon('arco'), { min: 30, max: 360 }), campo('Empieza en', e.inicio, pon('inicio'), { min: -360, max: 360 }))] : []),
      ...(e.tipo === 'detalle' ? [['centrado', 'Texto centrado'], ['conAtributos', 'Incluir los atributos']].map(([k, t]) => h('label', { class: 'marca-si' }, h('input', { type: 'checkbox', checked: e[k], onchange: (ev) => pon(k)(ev.target.checked) }), t)) : []),
      ...(e.tipo === 'atributos' ? [h('div', { class: 'fila' }, campo('Columnas', e.columnas, pon('columnas'), { min: 1, max: 30 }), campo('Separación', e.separacion, pon('separacion'), { min: 0, max: 100 }))] : []),
      ...(e.tipo === 'maletin' ? [h('p', {}, 'En el juego se arrastra, se gira con R o clic derecho y se junta lo repetido. Las casillas de cada objeto se eligen en su ficha.')] : []),
      ...(['ranuras', 'maletin'].includes(e.tipo) ? [h('div', { class: 'fila' }, campo('Columnas', e.columnas, pon('columnas'), { min: 1, max: 30 }), campo('Filas', e.filas, pon('filas'), { min: 1, max: 30 }), campo('Separación', e.separacion, pon('separacion'), { min: 0, max: 100 }))] : []),
      ...(e.tipo === 'ranuras' ? [campo('Qué contiene', e.contenedor, pon('contenedor'), { opciones: CONTENEDORES.map((x) => [x, { ninguno: 'Nada, lo lleno por código', mochila: 'Mochila', equipo: 'Equipo puesto', rapido: 'Acceso rápido (teclas 1 a 9)', puestos: 'Lo equipado de la mochila' }[x]]) })] : []),
      ...(e.tipo === 'boton' ? [campo('Al pulsarlo', e.accion, (v) => { pon('accion')(v); pintarFicha(); }, { opciones: ACCIONES.map((x) => [x, { girar: 'Gira el objeto elegido', ordenar: 'Ordena el maletín', ninguna: 'Avisa a tu código', usar: 'Usa el objeto elegido', soltar: 'Suelta el objeto elegido', cerrar: 'Cierra la ventana', abrir: 'Abre otra ventana' }[x]]) })] : []),
      ...(e.tipo === 'boton' ? [campoTecla(e, `${s.id}.${e.id}`, redibujar)] : []),
      ...(e.accion === 'abrir' ? [campo('Ventana', e.destino, pon('destino'), { opciones: [['', 'Elige una'], ...p.pantallas.filter((x) => x.tipo !== 'hud').map((x) => [x.id, nombrePantalla(x)])] })] : []),
      ...(e.tipo === 'lista' ? [campo('Categoría de fichas que muestra', e.categoria, pon('categoria'), { max: 60 })] : []),
      ...(e.tipo === 'pestanas' ? [h('p', {}, 'Las secciones se añaden y ordenan en el panel de la ventana.')] : []),
      ...([...CON_LETRA, 'icono', 'barra', 'anillo', 'orbe', 'corazones', 'minimapa'].includes(e.tipo) ? [campoColor('Color', e.color, pon('color'))] : []),
      ...(['anillo', 'orbe', 'corazones'].includes(e.tipo) ? [campoColor('Fondo', e.fondo, pon('fondo'))] : []),
      ...(letras ? [campo('Contorno de la letra', e.contorno, pon('contorno'), { min: 0, max: 12 })] : []),
      ...(conCaja ? [campoColor('Fondo', e.fondo, pon('fondo')), campoColor('Borde', e.borde, pon('borde')), h('div', { class: 'fila' }, campo('Grosor del borde', e.grosorBorde, pon('grosorBorde'), { min: 0, max: 60 }), campo('Esquinas', e.radio, pon('radio'), { min: 0, max: 999 })), camposAcabado(e, pon)] : []),
      ...(['texto', 'boton', 'barra', 'anillo', 'icono', 'orbe', 'corazones'].includes(e.tipo) ? [campo('Dato del juego que muestra', e.dato, pon('dato'), { max: 80 })] : []),
      h('div', { class: 'fila' }, h('button', { onclick: orden(1) }, 'Traer adelante'), h('button', { onclick: orden(-1) }, 'Enviar atrás')),
      h('button', { class: 'peligro', onclick: borrarElemento }, 'Eliminar elemento'));
  };
  redibujar(); pintarCapas(); pintarFicha();
  alLlegarFotos = redibujar;
}
function borrarElemento() {
  const s = pantalla(), e = elemento();
  if (!e) return;
  cambiar(() => { s.elementos = s.elementos.filter((x) => x !== e); }); selEl = null; pintar();
}

const camposAcabado = (e, pon) => h('div', { class: 'dos' },
  campo('Forma', e.forma, pon('forma'), { opciones: FORMAS.map((x) => [x, { redonda: 'Redonda', cortada: 'Cortada' }[x]]) }), campo('Inclinado', e.inclinado, pon('inclinado'), { min: -30, max: 30, paso: 'any' }),
  campo('Relieve', e.relieve, pon('relieve'), { min: 0, max: 30 }), campo('Sombra', e.sombra, pon('sombra'), { min: 0, max: 60 }), campo('Cristal', e.desenfoque, pon('desenfoque'), { min: 0, max: 20 }),
  ...(e.tipo === 'panel' ? [campo('Quita color', e.gris, pon('gris'), { min: 0, max: 1, paso: 0.05, deslizar: true })] : []));

function campoTecla(s, clave = null, al = null, prop = 'tecla', etiqueta = 'Tecla (haz clic y púlsala)', vacia = 'Ninguna') {
  const i = h('input', { value: s[prop], readOnly: true, placeholder: vacia });
  i.onkeydown = (ev) => {
    if (ev.key === 'Escape') return i.blur();
    ev.preventDefault(); ev.stopPropagation();
    const t = /^[a-z0-9]$/i.test(ev.key) ? ev.key.toUpperCase() : { Tab: 'Tab', ' ': 'Space', Enter: 'Enter', Backspace: '' }[ev.key] ?? (/^F\d+$/.test(ev.key) ? ev.key : null);
    if (t === null) return;
    const otra = t && !clave && p.pantallas.find((x) => x !== s && x.tipo === 'ventana' && x.tecla === t);
    if (otra) return avisar(`${otra.nombre} ya usa esa tecla`, true);
    cambiar(() => { s[prop] = t; }); i.value = t; i.blur(); al?.();
  };
  return h('label', { class: 'campo' }, etiqueta, i);
}
function listaSecciones(s) {
  const barra = s.elementos.find((e) => e.tipo === 'pestanas');
  if (!barra) return [h('p', {}, 'Todavía ninguna. Al añadir la primera, lo que ya hay en la ventana pasa a ser otra pestaña.')];
  return seccionesDe(p, barra).map((x, i) => h('div', { class: 'fila' }, h('button', { onclick: () => { selPan = x.id; selEl = null; pintar(); } }, x.nombre),
    h('button', { class: 'fijo', 'aria-label': `Subir ${x.nombre}`, disabled: !i, onclick: () => { cambiar(() => { const j = barra.secciones.indexOf(x.id); barra.secciones.splice(j, 1); barra.secciones.splice(j - 1, 0, x.id); }); pintar(); } }, '↑')));
}

/* ---------- Exportar ---------- */
function vistaExportar() {
  const boton = (motor, nombre) => {
    const b = h('button', { class: 'principal', onclick: intentar(async () => {
      b.disabled = true; b.textContent = 'Exportando…';
      try {
        const binarios = { iconos: {}, modelos: {}, objetos: {}, adornos: {} };
        for (const o of p.objetos.filter(conFoto)) binarios.objetos[o.id] = new Uint8Array(await (await fetch(await fotografiar(o))).arrayBuffer());
        for (const x of adornosUsados(p)) binarios.adornos[x.nombre] = await pngDeSVG(x.svg, x.ancho, x.alto);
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
      h('section', {}, h('h2', {}, 'Godot 4'), h('p', {}, 'Una sola escena, juego.tscn, con el HUD, las ventanas, los sonidos y el inventario ya funcionando: arrástrala a tu juego. Elige la carpeta donde está project.godot.'), boton('godot', 'Godot')),
      h('section', {}, h('h2', {}, 'Unity'), h('p', {}, 'Pantallas para UI Toolkit (UXML), catálogo en C#, iconos, sonidos y modelos. El inventario aún no trae lógica. Los modelos necesitan el paquete glTFast. Elige la carpeta Assets.'), boton('unity', 'Unity')),
      h('section', {}, h('h2', {}, 'Unreal'), h('p', {}, 'DataTable de objetos con su struct, modelos, iconos y fuentes. Las pantallas salen como datos: aún no se convierten en widgets UMG.'), boton('unreal', 'Unreal'))),
    h('p', {}, 'Los iconos son de game-icons.net (CC BY 3.0). Los sonidos son de Kenney (CC0). El archivo CREDITOS.txt trae el texto que debes incluir en tu juego.')));
}

/* ---------- Diálogos ---------- */
function abrirDialogo(...contenido) {
  const f = h('form', { method: 'dialog' }, ...contenido);
  document.body.append($('#aviso')); dialogo.replaceChildren(f); dialogo.showModal();
  dialogo.addEventListener('close', () => document.body.append($('#aviso')), { once: true });
  return f;
}
const cancelar = () => h('button', { type: 'button', onclick: () => dialogo.close() }, 'Cancelar');

const opcionesEstilo = () => p.estilos.map((x) => [x.id, x.nombre]);
const tarjetas = (al) => h('div', { class: 'tarjetas' }, Object.entries(PLANTILLAS).map(([k, t]) => h('button', { type: 'button', onclick: () => al(k) }, h('b', {}, t.nombre), h('span', {}, t.texto))));

function dialogoNuevo() {
  const crear = intentar(async (k) => { await llamar('sinGuardar', 'nuevo'); propios.clear(); dialogo.close(); reiniciar(proyectoDe(k, PLANTILLAS[k] ? `Mi juego de ${PLANTILLAS[k].nombre}` : 'Proyecto sin título')); if (k !== 'vacio') pestana = 'interfaces'; pintar(); marcar(true); });
  abrirDialogo(h('h1', {}, '¿Qué tipo de juego es?'), h('p', {}, 'Empiezas con un HUD, un inventario y unos objetos de muestra. Luego puedes cambiarlo todo y mezclar categorías.'), tarjetas(crear), h('div', { class: 'fila' }, cancelar(), h('button', { type: 'button', onclick: () => crear('vacio') }, 'Empezar vacío')));
}
function dialogoPantalla() {
  let estilo = '';
  const lista = () => p.estilos.find((x) => x.id === estilo) ?? null;
  const ir = (s) => { selPan = s.id; selEl = null; dialogo.close(); pintar(); };
  abrirDialogo(h('h1', {}, 'Nueva pantalla'), campo('Estilo', '', (v) => { estilo = v; }, { opciones: [['', 'El propio de cada categoría'], ...opcionesEstilo()] }),
    h('h2', {}, 'Pantallas de una categoría'), tarjetas((k) => { let s; cambiar(() => { s = agregarPlantilla(p, k, lista()); }); ir(s); }),
    h('h2', {}, 'Otros HUD'), h('div', { class: 'tarjetas' }, Object.entries(HUDS).map(([k, t]) => h('button', { type: 'button', onclick: () => { let s; cambiar(() => { s = agregarHUD(p, k, lista()); }); ir(s); } }, h('b', {}, t.nombre), h('span', {}, t.texto)))),
    h('h2', {}, 'O empieza desde cero'), h('div', { class: 'fila' }, ...[['hud', 'HUD vacío', 'HUD nuevo'], ['ventana', 'Ventana vacía', 'Ventana nueva']].map(([tipo, t, nombre]) => h('button', { type: 'button', onclick: () => {
      let s; cambiar(() => {
        s = pantallaNueva(p, nombre, { tipo });
        if (tipo === 'ventana') s.elementos.push(elementoNuevo('panel', new Set(), { id: 'fondo', ancla: 'centro', x: 460, y: 200, ancho: 1000, alto: 700 }), elementoNuevo('boton', new Set(['fondo']), { id: 'cerrar', ancla: 'centro', x: 1210, y: 810, ancho: 200, alto: 60, texto: 'Cerrar', accion: 'cerrar' }));
        aplicarEstilo(s, lista() ?? p.estilos[0]);
      }); ir(s);
    } }, t))), cancelar());
}
/** Cada diseño, dibujado de verdad sobre el fondo de prueba. */
function dialogoDisenos(s) {
  const muestra = { id: '', elementos: [], tipo: 'hud' }, pieza = (tipo, x, y, ancho, alto, extra) => muestra.elementos.push(elementoNuevo(tipo, new Set(muestra.elementos.map((e) => e.id)), { x, y, ancho, alto, ...extra }));
  pieza('panel', 30, 30, 540, 300); pieza('texto', 60, 46, 300, 50, { texto: 'Inventario', tamano: 38 }); pieza('barra', 60, 108, 480, 26, { valor: 0.7 });
  pieza('ranuras', 60, 152, 480, 84, { columnas: 5, filas: 1, separacion: 12 }); pieza('boton', 60, 256, 200, 50, { texto: 'Usar', tamano: 26 }); pieza('boton', 340, 256, 200, 50, { texto: 'Cerrar', tamano: 26 });
  const usar = (x) => { const suyas = [], bajar = (x) => x.elementos.flatMap((e) => seccionesDe(p, e)).forEach((y) => { if (!suyas.includes(y)) { suyas.push(y); bajar(y); } }); bajar(s); cambiar(() => [s, ...suyas].forEach((y) => aplicarEstilo(y, x))); dialogo.close(); pintar(); };
  abrirDialogo(h('h1', {}, 'Elige un diseño'), h('p', {}, s.tipo === 'ventana' ? 'Se aplica a la ventana y a sus secciones. Luego puedes dar otro a una sección.' : 'Se aplica a esta pantalla.'),
    h('div', { class: 'disenos' }, p.estilos.map((x) => {
      const m = structuredClone(muestra); aplicarEstilo(m, x);
      return h('button', { type: 'button', 'aria-label': x.nombre, class: x.id === s.estilo ? 'activa' : '', onclick: () => usar(x) },
        h('div', { class: 'mini', style: fondoEscena() ? `background-image:url("${fondoEscena()}")` : '' }, h('div', { class: 'mini-lienzo' }, m.elementos.map((e) => { const d = dibujar(e, m); d.classList.remove('sel'); return d; }))), x.nombre);
    })), cancelar());
}
function dialogoSeccion(v) {
  let nombre = 'Misiones', clase = 'misiones', estilo = v.estilo;
  const n = campo('Nombre', nombre, (x) => { nombre = x; }, { max: 60 });
  abrirDialogo(h('h1', {}, `Añadir sección a ${v.nombre}`),
    campo('Contenido', clase, (x) => { clase = x; if (['misiones', 'historia'].includes(x)) { nombre = CLASES_SECCION[x]; n.querySelector('input').value = nombre; } else { nombre = ''; n.querySelector('input').value = ''; n.querySelector('input').focus(); } }, { opciones: Object.entries(CLASES_SECCION) }), n,
    campo('Estilo', estilo, (x) => { estilo = x; }, { opciones: p.estilos.map((x) => [x.id, x.id === v.estilo ? `${x.nombre} (el de la ventana)` : x.nombre]) }),
    h('div', { class: 'fila' }, cancelar(), h('button', { type: 'button', class: 'principal', onclick: () => {
      if (!nombre.trim()) return avisar('Ponle un nombre a la sección.', true);
      cambiar(() => { const s = agregarSeccion(p, v, { nombre: nombre.trim(), clase, estilo: p.estilos.find((x) => x.id === estilo) }); selPan = s.id; selEl = null; });
      dialogo.close(); pintar();
    } }, 'Añadir')));
}
function dialogoEstilo(s) {
  const original = estiloDe(p, s), e = structuredClone(original), usan = p.pantallas.filter((x) => x.estilo === e.id).length;
  const pon = (k) => (v) => { e[k] = v; };
  const propios = new Set(p.estilos.flatMap((x) => Object.values(x.sonidos)).filter((x) => x.startsWith('propio/')));
  const opciones = () => [['', 'Silencio'], ...[...propios].map((x) => [x, `Tuyo: ${x.slice(7)}`]), ...bibliotecaSonidos.map((x) => [x, x.replace('.ogg', '')])];
  const filas = h('div', { class: 'sonidos' });
  const pintarSonidos = () => filas.replaceChildren(...Object.entries(EVENTOS_SONIDO).map(([k, t]) => h('div', { class: 'fila', style: 'align-items:end' },
    campo(t, e.sonidos[k], (v) => { e.sonidos[k] = v; oir(v); }, { opciones: opciones() }),
    h('button', { type: 'button', class: 'fijo', 'aria-label': `Oír: ${t}`, onclick: () => oir(e.sonidos[k]) }, '▶'),
    h('button', { type: 'button', class: 'fijo', onclick: intentar(async () => { const x = await llamar('importarSonido'); if (x) { propios.add(x); e.sonidos[k] = x; pintarSonidos(); oir(x); } }) }, 'Tuyo…'))));
  const oir = intentar(async (x) => { if (x) await tocarSonido(x, () => llamar('leerSonido', x)); });
  pintarSonidos();
  const aplicar = (nuevo) => () => {
    if (!e.nombre.trim()) return avisar('Ponle un nombre al estilo.', true);
    cambiar(() => {
      if (nuevo) { e.id = idLibre(e.nombre, ids(p.estilos), 'estilo'); p.estilos.push(e); aplicarEstilo(s, e); }
      else { p.estilos[p.estilos.findIndex((x) => x.id === e.id)] = e; p.pantallas.filter((x) => x.estilo === e.id || x === s).forEach((x) => aplicarEstilo(x, e)); }
    });
    dialogo.close(); pintar();
  };
  abrirDialogo(h('h1', {}, 'Editar estilo'),
    h('div', { class: 'fila' }, campo('Nombre', e.nombre, pon('nombre'), { max: 60 }), campoFuente(e.fuente, pon('fuente'))),
    h('div', { class: 'dos' }, campoColor('Texto', e.texto, pon('texto')), campoColor('Títulos e iconos', e.acento, pon('acento')), campoColor('Fondo', e.fondo, pon('fondo')), campoColor('Casillas y botones', e.casilla, pon('casilla')), campoColor('Bordes', e.borde, pon('borde')), campoColorOpcional('Lo activo y elegido', e.activo, e.borde, pon('activo')), campoColor('Lo equipado', e.puesto, pon('puesto')), campoColor('Dibujo de las teclas', e.tecla, pon('tecla')), campo('Fondo de botones y casillas', e.textura, pon('textura'), { opciones: Object.entries(TEXTURAS) }),
      h('div', { class: 'fila' }, campo('Grosor del borde', e.grosorBorde, pon('grosorBorde'), { min: 0, max: 60 }), campo('Esquinas', e.radio, pon('radio'), { min: 0, max: 600 })), campo('Contorno de las letras', e.contorno, pon('contorno'), { min: 0, max: 12 })), camposAcabado(e, pon),
    h('h2', {}, 'Sonidos'), filas,
    h('p', {}, `Al guardar se actualizan las pantallas que usan este estilo (${usan}), incluidos los colores que cambiaste a mano en ellas.`),
    h('div', { class: 'fila' }, cancelar(), h('button', { type: 'button', onclick: aplicar(true) }, 'Guardar como estilo nuevo'), h('button', { type: 'button', class: 'principal', onclick: aplicar(false) }, 'Guardar')));
}

function elegirIcono(al) {
  const zona = h('div', { class: 'iconos' });
  const buscar = (t) => {
    const q = t.toLowerCase().trim();
    zona.replaceChildren(...[...nombresIconos].filter((n) => n.replaceAll('-', ' ').includes(q)).slice(0, 240).map((n) => h('button', { type: 'button', title: n, 'aria-label': n, html: svgIcono(n), onclick: () => { dialogo.close(); al(n); } })));
  };
  const mio = anadirPropio('imagen', (x) => { dialogo.close(); al(x); });
  abrirDialogo(h('div', { class: 'fila' }, h('h1', {}, 'Elegir icono'), h('button', { type: 'button', class: 'fijo', onclick: mio }, 'Usar mi imagen…')),
    ...([...propios.keys()].some((x) => !/\.(ttf|otf)$/.test(x)) ? [h('div', { class: 'iconos mias' }, [...propios.keys()].filter((x) => !/\.(ttf|otf)$/.test(x)).map((x) => h('button', { type: 'button', title: x.slice(7), html: svgIcono(x), onclick: () => { dialogo.close(); al(x); } })))] : []), h('input', { placeholder: 'Busca en inglés: sword, helmet, potion…', 'aria-label': 'Buscar icono', oninput: (e) => buscar(e.target.value) }), zona, cancelar());
  buscar('');
}

function dialogoIA({ titulo, texto, ejemplo, inicial = '', extra = null, espera = 'un minuto', exigeImagen, accion, trabajar }) {
  let imagen = null;
  const previa = h('img', { class: 'previa', alt: 'Imagen de referencia', hidden: true }), notas = h('textarea', { placeholder: ejemplo, maxLength: 2000, value: inicial });
  const usar = intentar(async (archivo) => { if (!archivo?.type.startsWith('image/')) return; imagen = await prepararImagen(archivo); previa.src = imagen.vista; previa.hidden = false; });
  const enviar = h('button', { class: 'principal', type: 'button' }, accion);
  let vigente = true;
  enviar.onclick = intentar(async () => {
    if (exigeImagen && !imagen) throw new Error('Añade primero una imagen.');
    if (!imagen && !notas.value.trim()) throw new Error('Escribe una descripción o añade una imagen.');
    enviar.disabled = true; enviar.textContent = `Trabajando… puede tardar ${espera}`;
    try { await trabajar({ imagen: imagen && { datos: imagen.datos, ancho: imagen.ancho, alto: imagen.alto }, notas: notas.value.trim() }, imagen, () => vigente); if (vigente) dialogo.close(); }
    finally { enviar.disabled = false; enviar.textContent = accion; }
  });
  dialogo.addEventListener('close', () => { vigente = false; }, { once: true });
  const f = abrirDialogo(h('h1', {}, titulo), h('p', {}, texto),
    h('label', { class: 'campo' }, 'Imagen (también puedes pegarla o arrastrarla aquí)', h('input', { type: 'file', accept: 'image/*', onchange: (e) => usar(e.target.files[0]) })), previa,
    h('label', { class: 'campo' }, 'Indicaciones', notas), extra, h('p', {}, 'La imagen y el texto se envían a la API de Claude con tu clave.'), h('div', { class: 'fila' }, cancelar(), enviar));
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

/** Pone en el objeto el modelo recién forjado. */
function estrenar(idObjeto, r) {
  const o = p.objetos.find((x) => x.id === idObjeto);
  if (!o) throw new Error('El objeto ya no existe.');
  cambiar(() => { o.modelo.archivo = r.archivo; o.modelo.guion = r.guion; });
  selObj = o.id; pintar();
  avisar(r.avisos.length ? `Modelo forjado. Aviso de Bob: ${r.avisos[0]}` : 'Modelo forjado');
}
function dialogoForja(o) {
  const mejora = Boolean(o.modelo.guion), revisar = h('input', { type: 'checkbox', checked: true, style: 'width:auto' });
  dialogoIA({
    titulo: mejora ? `Mejorar ${o.nombre}` : `Forjar ${o.nombre}`, accion: mejora ? 'Aplicar cambios' : 'Forjar', espera: 'varios minutos',
    texto: mejora ? 'Di qué quieres cambiar y la IA modifica el modelo actual.' : 'La IA diseña un modelo detallado pieza a pieza y Bob lo construye.',
    ejemplo: mejora ? 'Por ejemplo: hoja más ancha, runas en la guarda y pomo con forma de lobo' : 'Describe forma, materiales y adornos',
    inicial: mejora ? '' : [o.nombre, o.descripcion].filter(Boolean).join('. '),
    extra: h('label', { style: 'display:flex;gap:8px;align-items:center' }, revisar, 'Que la IA mire el resultado y lo pula (más detalle, gasta más)'),
    async trabajar(datos, _imagen, vigente) {
      const r = await llamar('forjarConIA', { ...datos, nombre: o.id, guion: o.modelo.guion, revisar: revisar.checked });
      if (vigente()) estrenar(o.id, r);
    },
  });
}
function dialogoGuion(o) {
  const texto = h('textarea', { value: o.modelo.guion ?? GUION_EJEMPLO, spellcheck: false, maxLength: 60000, style: 'height:46vh;font-family:monospace;font-size:13px', 'aria-label': 'Guion' });
  const boton = h('button', { type: 'button', class: 'principal', onclick: intentar(async () => {
    boton.disabled = true;
    try { const r = await llamar('forjarGuion', { nombre: o.id, guion: texto.value }); dialogo.close(); estrenar(o.id, r); } finally { boton.disabled = false; }
  }) }, 'Forjar');
  abrirDialogo(h('h1', {}, 'Guion de Bob'), h('p', {}, 'Cambia medidas, colores o piezas y vuelve a forjar. No gasta IA.'), texto, h('div', { class: 'fila' }, cancelar(), boton));
}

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
  const rutaBob = h('p', { style: 'overflow-wrap:anywhere' }, a.bob || 'Sin configurar');
  const elegirBob = h('button', { type: 'button', class: 'fijo', onclick: intentar(async () => { const r = await llamar('elegirBob'); if (r) { rutaBob.textContent = r.ruta; avisar(`Bob ${r.version} listo`); } }) }, 'Elegir programa');
  abrirDialogo(h('h1', {}, 'Ajustes'), h('p', {}, 'Las funciones de IA usan la API de Claude y se pagan por uso en tu cuenta de platform.claude.com. El resto de Lumbre funciona sin clave.'),
    h('label', { class: 'campo' }, 'Clave de API', clave), h('div', { class: 'fila', style: 'align-items:end' }, h('label', { class: 'campo' }, 'Modelo', modelo), cargar),
    h('h2', {}, 'Bob, para modelos detallados'), h('div', { class: 'fila' }, rutaBob, elegirBob),
    h('div', { class: 'fila' }, cancelar(), h('button', { type: 'button', class: 'principal', onclick: intentar(async () => { await llamar('guardarAjustes', { clave: clave.value.trim(), modelo: modelo.value }); dialogo.close(); avisar('Ajustes guardados'); }) }, 'Guardar ajustes')));
}

/* ---------- Barra superior y teclado ---------- */
const guardar = intentar(async () => { const antes = foto(); const r = await llamar('guardar', p); if (r) { if (foto() === antes) marcar(false); avisar(`Guardado en ${r.carpeta}`); } });
const seguro = () => !sucio || confirm('Hay cambios sin guardar. ¿Continuar y perderlos?');
$('#guardar').onclick = guardar;
$('#abrir').onclick = intentar(async () => { if (!seguro()) return; const r = await llamar('abrir'); if (r) { propios.clear(); reiniciar(r.proyecto); await cargarPropios(); pintar(); } });
$('#nuevo').onclick = () => { if (seguro()) dialogoNuevo(); };
$('#ajustes').onclick = intentar(dialogoAjustes);
$('#nombre-proyecto').oninput = (e) => { if (e.target.value.trim()) cambiar(() => { p.nombre = e.target.value; }, 'proyecto'); };
$('#nombre-proyecto').onblur = (e) => { e.target.value = p.nombre; };
$('#pestanas').onclick = (e) => { if (e.target.dataset.vista) { pestana = e.target.dataset.vista; pintar(); } };
addEventListener('fotos', () => alLlegarFotos?.());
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
