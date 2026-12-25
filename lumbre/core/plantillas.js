// Estilos, categorías de juego y secciones.
import { elementoNuevo, idLibre, modeloNuevo, objetoNuevo } from './schema.js';

export const ESTILOS = [
  { id: 'fantasia', nombre: 'Fantasía', fuente: 'Cinzel', texto: '#f3ead9', acento: '#e8c98a', fondo: '#17191fe6', casilla: '#0e1014cc', borde: '#8c6d3f', grosorBorde: 2, radio: 8,
    sonidos: { tocar: 'click_003.ogg', pasar: 'tick_002.ogg', abrir: 'bookOpen.ogg', cerrar: 'bookClose.ogg', pestana: 'bookFlip1.ogg', coger: 'handleSmallLeather.ogg', soltar: 'dropLeather.ogg', equipar: 'clothBelt.ogg', usar: 'glass_001.ogg', error: 'error_004.ogg', aviso: 'confirmation_002.ogg' } },
  { id: 'terror', nombre: 'Terror', fuente: 'Rajdhani', texto: '#c9cdc6', acento: '#b8463c', fondo: '#0a0c0beb', casilla: '#161a18e6', borde: '#4a524d', grosorBorde: 1, radio: 0,
    sonidos: { tocar: 'terror_tocar.ogg', pasar: 'terror_pasar.ogg', abrir: 'terror_abrir.ogg', cerrar: 'terror_cerrar.ogg', pestana: 'terror_pestana.ogg', coger: 'terror_coger.ogg', soltar: 'terror_soltar.ogg', equipar: 'terror_equipar.ogg', usar: 'terror_usar.ogg', error: 'terror_error.ogg', aviso: 'terror_aviso.ogg' } },
  { id: 'puzle', nombre: 'Puzle', fuente: 'Exo 2', texto: '#2b3140', acento: '#e2694f', fondo: '#fff8ecf2', casilla: '#efe1cbff', borde: '#d9c3a0', grosorBorde: 3, radio: 20,
    sonidos: { tocar: 'pluck_001.ogg', pasar: 'tick_001.ogg', abrir: 'maximize_006.ogg', cerrar: 'minimize_006.ogg', pestana: 'select_002.ogg', coger: 'pluck_002.ogg', soltar: 'drop_002.ogg', equipar: 'drop_003.ogg', usar: 'confirmation_001.ogg', error: 'error_005.ogg', aviso: 'confirmation_003.ogg' } },
  { id: 'ciencia_ficcion', nombre: 'Ciencia ficción', fuente: 'Orbitron', texto: '#d8f1ff', acento: '#4cc3ff', fondo: '#07131ee0', casilla: '#0c2233cc', borde: '#2b7ea6', grosorBorde: 2, radio: 4,
    sonidos: { tocar: 'select_006.ogg', pasar: 'tick_004.ogg', abrir: 'open_002.ogg', cerrar: 'close_002.ogg', pestana: 'switch_002.ogg', coger: 'toggle_001.ogg', soltar: 'toggle_002.ogg', equipar: 'switch_005.ogg', usar: 'confirmation_004.ogg', error: 'glitch_002.ogg', aviso: 'question_003.ogg' } },
  { id: 'retro', nombre: 'Píxel retro', fuente: 'Press Start 2P', texto: '#ffffff', acento: '#ffd23f', fondo: '#1d2b53ff', casilla: '#111a35ff', borde: '#ffffff', grosorBorde: 4, radio: 0,
    sonidos: { tocar: 'retro_tocar.ogg', pasar: 'retro_pasar.ogg', abrir: 'retro_abrir.ogg', cerrar: 'retro_cerrar.ogg', pestana: 'retro_pestana.ogg', coger: 'retro_coger.ogg', soltar: 'retro_soltar.ogg', equipar: 'retro_equipar.ogg', usar: 'retro_usar.ogg', error: 'retro_error.ogg', aviso: 'retro_aviso.ogg' } },
];

/** Cambia letra, colores y bordes. Respeta posiciones, iconos y el relleno de las barras. */
export function aplicarEstilo(pantalla, e) {
  pantalla.estilo = e.id;
  for (const x of pantalla.elementos) {
    if (x.tipo === 'icono') { x.color = e.acento; continue; }
    x.fuente = e.fuente;
    if (x.tipo !== 'barra') x.color = x.tipo === 'texto' && x.tamano >= 36 ? e.acento : e.texto;
    if (x.tipo === 'texto') continue;
    Object.assign(x, { fondo: x.tipo === 'panel' ? e.fondo : e.casilla, borde: e.borde, radio: x.tipo === 'panel' ? e.radio * 1.5 : e.radio, grosorBorde: e.grosorBorde });
  }
}
export const estiloDe = (p, pantalla) => p.estilos.find((e) => e.id === pantalla?.estilo) ?? p.estilos[0] ?? ESTILOS[0];

export function proyectoVacio(nombre = 'Proyecto sin título') {
  return { version: 1, nombre, objetos: [], pantallas: [], fichas: [], estilos: structuredClone(ESTILOS) };
}

export function pantallaNueva(p, nombre, cambios = {}) {
  const s = { id: idLibre(nombre, new Set(p.pantallas.map((x) => x.id)), 'pantalla'), nombre, ancho: 1920, alto: 1080, tipo: 'hud', tecla: '', pausa: false, estilo: '', elementos: [], ...cambios };
  p.pantallas.push(s);
  return s;
}
const poner = (s, tipo, id, cambios) => { const e = elementoNuevo(tipo, new Set(s.elementos.map((x) => x.id)), { id, ...cambios }); s.elementos.push(e); return e; };

/* ---------- Secciones ---------- */
export const CLASES_SECCION = { misiones: 'Misiones', historia: 'Historia', lista: 'Otra lista (tú eliges el nombre)', vacia: 'Vacía' };
const panelMayor = (s) => s.elementos.filter((e) => e.tipo === 'panel').sort((a, b) => b.ancho * b.alto - a.ancho * a.alto)[0];

/** La primera vez reparte la ventana: el marco se queda y su contenido pasa a ser la primera pestaña. */
function asegurarPestanas(p, ventana) {
  let barra = ventana.elementos.find((e) => e.tipo === 'pestanas');
  if (barra) return barra;
  const marco = panelMayor(ventana);
  const seQueda = (e) => e === marco || (e.tipo === 'boton' && e.accion === 'cerrar');
  const contenido = ventana.elementos.filter((e) => !seQueda(e));
  ventana.elementos = ventana.elementos.filter(seQueda);
  const caja = marco ?? { x: 460, y: 200, ancho: 1000 };
  barra = poner(ventana, 'pestanas', 'pestanas', { ancla: 'centro', x: caja.x, y: Math.max(0, caja.y - 64), ancho: caja.ancho, alto: 56, tamano: 24 });
  if (contenido.length) {
    const s = pantallaNueva(p, ventana.nombre, { tipo: 'seccion', ancho: ventana.ancho, alto: ventana.alto, estilo: ventana.estilo, elementos: contenido });
    barra.secciones.push(s.id);
  }
  return barra;
}
export function agregarSeccion(p, ventana, { nombre, clase = 'vacia', estilo = null }) {
  const barra = asegurarPestanas(p, ventana), m = panelMayor(ventana) ?? { x: 460, y: 200, ancho: 1000, alto: 700 };
  const s = pantallaNueva(p, nombre, { tipo: 'seccion', ancho: ventana.ancho, alto: ventana.alto });
  const base = { ancla: 'centro', x: m.x + 50, ancho: m.ancho - 100 };
  if (estilo && estilo.id !== ventana.estilo) {
    poner(s, 'panel', 'fondo', { ancla: 'centro', x: m.x, y: m.y, ancho: m.ancho, alto: m.alto });
    // Ese fondo tapa el botón de cerrar de la ventana, así que la sección lleva el suyo.
    for (const { id, tipo, ...b } of ventana.elementos.filter((e) => e.accion === 'cerrar')) poner(s, tipo, id, structuredClone(b));
  }
  poner(s, 'texto', 'titulo', { ...base, y: m.y + 26, alto: 60, texto: nombre, tamano: 42 });
  if (clase !== 'vacia') poner(s, 'lista', 'lista', { ...base, y: m.y + 100, alto: m.alto - 220, categoria: clase === 'lista' ? nombre : CLASES_SECCION[clase], tamano: 22 });
  aplicarEstilo(s, estilo ?? estiloDe(p, ventana));
  barra.secciones.push(s.id);
  aplicarEstilo(ventana, estiloDe(p, ventana));
  return s;
}
/** Elimina una pantalla, las secciones que solo ella usa y las referencias que quedarían rotas. */
export function quitarPantalla(p, id) {
  const s = p.pantallas.find((x) => x.id === id);
  const usadas = (x) => x.elementos.flatMap((e) => e.secciones);
  const otras = new Set(p.pantallas.filter((x) => x !== s).flatMap(usadas));
  const fuera = new Set([id, ...usadas(s).filter((x) => !otras.has(x))]);
  p.pantallas = p.pantallas.filter((x) => !fuera.has(x.id));
  for (const e of p.pantallas.flatMap((x) => x.elementos)) {
    e.secciones = e.secciones.filter((x) => !fuera.has(x));
    if (fuera.has(e.destino)) e.destino = '';
  }
}

/* ---------- Categorías de juego ---------- */
const objeto = (p, cambios) => p.objetos.push(objetoNuevo(new Set(p.objetos.map((o) => o.id)), cambios));
const ficha = (p, categoria, titulo, texto, objetivos = [], inicial = true) => p.fichas.push({ id: idLibre(titulo, new Set(p.fichas.map((f) => f.id)), 'ficha'), categoria, titulo, texto, objetivos, inicial });
const estilo = (p, id) => p.estilos.find((e) => e.id === id) ?? ESTILOS.find((e) => e.id === id);

function pantallasMMO(p, e) {
  const hud = pantallaNueva(p, 'HUD principal');
  poner(hud, 'panel', 'marco_jugador', { x: 40, y: 36, ancho: 540, alto: 150 });
  poner(hud, 'icono', 'retrato', { x: 62, y: 58, ancho: 104, alto: 104, icono: 'visored-helm' });
  poner(hud, 'texto', 'nombre_jugador', { x: 184, y: 48, ancho: 280, alto: 40, texto: 'Aldara', dato: 'jugador.nombre' });
  poner(hud, 'texto', 'nivel', { x: 484, y: 48, ancho: 80, alto: 40, texto: '20', dato: 'jugador.nivel', tamano: 34 });
  poner(hud, 'barra', 'vida', { x: 184, y: 96, ancho: 376, alto: 30, dato: 'jugador.vida', valor: 0.82 });
  poner(hud, 'barra', 'mana', { x: 184, y: 136, ancho: 376, alto: 22, dato: 'jugador.mana', color: '#3f7fd6', valor: 0.6 });
  poner(hud, 'ranuras', 'barra_accion', { x: 604, y: 962, ancho: 712, alto: 82, ancla: 'abajo', columnas: 8, filas: 1, contenedor: 'rapido' });
  poner(hud, 'barra', 'experiencia', { x: 604, y: 1052, ancho: 712, alto: 10, ancla: 'abajo', dato: 'jugador.experiencia', color: '#f0a030', valor: 0.35 });
  poner(hud, 'icono', 'icono_oro', { x: 1688, y: 44, ancho: 44, alto: 44, ancla: 'arriba_derecha', icono: 'coins' });
  poner(hud, 'texto', 'oro', { x: 1744, y: 40, ancho: 140, alto: 52, ancla: 'arriba_derecha', texto: '12 480', dato: 'jugador.oro', tamano: 32 });
  aplicarEstilo(hud, e);
  hud.elementos.find((x) => x.id === 'experiencia').grosorBorde = 0;

  const v = pantallaNueva(p, 'Inventario', { tipo: 'ventana', tecla: 'I' });
  poner(v, 'panel', 'fondo', { x: 360, y: 262, ancho: 1200, alto: 680, ancla: 'centro' });
  poner(v, 'texto', 'titulo', { x: 410, y: 284, ancho: 600, alto: 60, ancla: 'centro', texto: 'Inventario', tamano: 42 });
  poner(v, 'ranuras', 'equipo', { x: 410, y: 360, ancho: 180, alto: 460, ancla: 'centro', columnas: 2, filas: 5, separacion: 12, contenedor: 'equipo' });
  poner(v, 'ranuras', 'mochila', { x: 640, y: 360, ancho: 560, alto: 460, ancla: 'centro', columnas: 6, filas: 5, separacion: 8, contenedor: 'mochila' });
  poner(v, 'detalle', 'detalle', { x: 1230, y: 360, ancho: 280, alto: 460, ancla: 'centro', tamano: 20 });
  poner(v, 'boton', 'usar', { x: 640, y: 852, ancho: 200, alto: 60, ancla: 'centro', texto: 'Usar', accion: 'usar' });
  poner(v, 'boton', 'soltar', { x: 860, y: 852, ancho: 200, alto: 60, ancla: 'centro', texto: 'Soltar', accion: 'soltar' });
  poner(v, 'boton', 'cerrar', { x: 1310, y: 852, ancho: 200, alto: 60, ancla: 'centro', texto: 'Cerrar', accion: 'cerrar' });
  aplicarEstilo(v, e);
  agregarSeccion(p, v, { nombre: 'Misiones', clase: 'misiones' });
  agregarSeccion(p, v, { nombre: 'Historia', clase: 'historia' });
}
function contenidoMMO(p) {
  objeto(p, { nombre: 'Espada del Alba', descripcion: 'Forjada con la primera luz del día.', rareza: 'legendario', icono: 'broadsword', nivel: 20, precio: 4500, peso: 3.2, inicial: 1,
    atributos: [{ clave: 'ataque', valor: 86 }, { clave: 'fuego', valor: 24 }], modelo: { ...modeloNuevo('espada'), largo: 1.2, colorPrincipal: '#f2d9a0', colorDetalle: '#f0a030', brillo: 0.25 } });
  objeto(p, { nombre: 'Hacha de Guerra', rareza: 'raro', ranura: 'dos_manos', icono: 'battle-axe', nivel: 12, precio: 900, peso: 7, atributos: [{ clave: 'ataque', valor: 64 }], modelo: modeloNuevo('hacha'), inicial: 1 });
  objeto(p, { nombre: 'Bastón Arcano', rareza: 'epico', ranura: 'dos_manos', icono: 'wizard-staff', nivel: 15, precio: 2100, peso: 2, atributos: [{ clave: 'magia', valor: 72 }], modelo: { ...modeloNuevo('baston'), colorDetalle: '#9a5be0', brillo: 1.2 } });
  objeto(p, { nombre: 'Escudo de Roble', tipo: 'armadura', ranura: 'mano_izquierda', rareza: 'poco_comun', icono: 'round-shield', nivel: 5, precio: 180, peso: 5, atributos: [{ clave: 'defensa', valor: 22 }], modelo: { ...modeloNuevo('escudo'), colorPrincipal: '#7d5534' }, inicial: 1 });
  objeto(p, { nombre: 'Yelmo de Vigía', tipo: 'armadura', ranura: 'cabeza', rareza: 'raro', icono: 'visored-helm', nivel: 10, precio: 420, peso: 2.5, atributos: [{ clave: 'defensa', valor: 18 }], modelo: modeloNuevo('yelmo'), inicial: 1 });
  objeto(p, { nombre: 'Coraza de Placas', tipo: 'armadura', ranura: 'torso', rareza: 'epico', icono: 'breastplate', nivel: 18, precio: 1900, peso: 12, atributos: [{ clave: 'defensa', valor: 55 }], modelo: modeloNuevo('coraza') });
  objeto(p, { nombre: 'Poción de Vida', tipo: 'consumible', ranura: 'ninguna', icono: 'health-potion', precio: 25, peso: 0.3, pila: 20, atributos: [{ clave: 'cura', valor: 50 }], modelo: { ...modeloNuevo('pocion'), colorPrincipal: '#d23b45', metal: 0, rugosidad: 0.15 }, inicial: 5 });
  objeto(p, { nombre: 'Lingote de Hierro', tipo: 'material', ranura: 'ninguna', icono: 'metal-bar', precio: 8, peso: 1, pila: 99, atributos: [], modelo: modeloNuevo('lingote'), inicial: 12 });
  ficha(p, 'Misiones', 'La fragua apagada', 'El herrero de Brasas necesita ayuda para volver a encender su fragua.', ['Habla con el herrero', 'Consigue 10 lingotes de hierro', 'Enciende la fragua']);
  ficha(p, 'Historia', 'El reino de Brasas', 'Hace cien inviernos, el primer fuego cayó del cielo y los hombres aprendieron a darle forma.');
}

function pantallasTerror(p, e) {
  const hud = pantallaNueva(p, 'HUD de terror');
  poner(hud, 'icono', 'estado', { x: 1640, y: 948, ancho: 56, alto: 56, ancla: 'abajo_derecha', icono: 'heart-beats' });
  poner(hud, 'barra', 'vida', { x: 1710, y: 970, ancho: 160, alto: 12, ancla: 'abajo_derecha', dato: 'jugador.vida', color: '#7fa36b', valor: 0.7 });
  poner(hud, 'texto', 'municion', { x: 1710, y: 990, ancho: 160, alto: 44, ancla: 'abajo_derecha', texto: '12 / 30', dato: 'arma.municion', tamano: 32 });
  aplicarEstilo(hud, e);

  const v = pantallaNueva(p, 'Maletín', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'panel', 'fondo', { x: 260, y: 170, ancho: 1400, alto: 740, ancla: 'centro' });
  poner(v, 'detalle', 'detalle', { x: 310, y: 230, ancho: 480, alto: 520, ancla: 'centro', tamano: 26 });
  poner(v, 'ranuras', 'mochila', { x: 830, y: 230, ancho: 780, alto: 520, ancla: 'centro', columnas: 4, filas: 2, separacion: 8, contenedor: 'mochila' });
  poner(v, 'boton', 'usar', { x: 830, y: 800, ancho: 220, alto: 60, ancla: 'centro', texto: 'Usar', accion: 'usar' });
  poner(v, 'boton', 'soltar', { x: 1070, y: 800, ancho: 220, alto: 60, ancla: 'centro', texto: 'Descartar', accion: 'soltar' });
  poner(v, 'boton', 'cerrar', { x: 1390, y: 800, ancho: 220, alto: 60, ancla: 'centro', texto: 'Volver', accion: 'cerrar' });
  aplicarEstilo(v, e);
  agregarSeccion(p, v, { nombre: 'Archivos', clase: 'lista' });
}
function contenidoTerror(p) {
  const sin = { ranura: 'ninguna', atributos: [], modelo: modeloNuevo(), precio: 0 };
  objeto(p, { ...sin, nombre: 'Pistola', descripcion: 'Una 9 mm con el seguro gastado.', ranura: 'mano_derecha', icono: 'pistol-gun', atributos: [{ clave: 'daño', valor: 20 }], inicial: 1 });
  objeto(p, { ...sin, nombre: 'Balas de pistola', tipo: 'material', descripcion: 'Munición de 9 mm.', icono: 'bullets', pila: 30, inicial: 12 });
  objeto(p, { ...sin, nombre: 'Hierba verde', tipo: 'consumible', descripcion: 'Alivia las heridas leves.', icono: 'herbs-bundle', rareza: 'poco_comun', pila: 3, atributos: [{ clave: 'cura', valor: 30 }], inicial: 1 });
  objeto(p, { ...sin, nombre: 'Llave del ala este', tipo: 'mision', descripcion: 'Fría y con el número 6 grabado.', icono: 'key', rareza: 'raro' });
  ficha(p, 'Archivos', 'Nota del conserje', 'No bajes al sótano después de las once. He cambiado la cerradura tres veces y siempre amanece abierta.');
}

function pantallasPuzle(p, e) {
  const hud = pantallaNueva(p, 'Barra de objetos');
  poner(hud, 'panel', 'fondo', { x: 530, y: 934, ancho: 860, alto: 126, ancla: 'abajo' });
  poner(hud, 'ranuras', 'mochila', { x: 554, y: 948, ancho: 812, alto: 98, ancla: 'abajo', columnas: 8, filas: 1, separacion: 4, contenedor: 'mochila' });
  aplicarEstilo(hud, e);
}
function contenidoPuzle(p) {
  const sin = { ranura: 'ninguna', tipo: 'mision', atributos: [], modelo: modeloNuevo(), precio: 0 };
  objeto(p, { ...sin, nombre: 'Llave de latón', icono: 'key', rareza: 'legendario', descripcion: 'Abre algo pequeño.', inicial: 1 });
  objeto(p, { ...sin, nombre: 'Engranaje', icono: 'gears', descripcion: 'Le falta un diente.', inicial: 1 });
  objeto(p, { ...sin, nombre: 'Gema azul', icono: 'cut-diamond', rareza: 'raro', descripcion: 'Encaja en una ranura redonda.' });
}

export const PLANTILLAS = {
  mmo: { nombre: 'MMO y rol', texto: 'Vida, maná, barra de acción, equipo, mochila, misiones e historia.', estilo: 'fantasia', pantallas: pantallasMMO, contenido: contenidoMMO },
  terror: { nombre: 'Terror y supervivencia', texto: 'HUD mínimo y un maletín de 8 casillas que pausa el juego, con archivos para leer.', estilo: 'terror', pantallas: pantallasTerror, contenido: contenidoTerror },
  puzle: { nombre: 'Puzle', texto: 'Solo una barra de objetos abajo.', estilo: 'puzle', pantallas: pantallasPuzle, contenido: contenidoPuzle },
};
/** Añade las pantallas de una categoría al proyecto, con su estilo o con otro. */
export function agregarPlantilla(p, clave, estiloElegido = null) {
  const antes = p.pantallas.length;
  PLANTILLAS[clave].pantallas(p, estiloElegido ?? estilo(p, PLANTILLAS[clave].estilo));
  return p.pantallas[antes];
}
export function proyectoDe(clave, nombre) {
  const p = proyectoVacio(nombre);
  if (PLANTILLAS[clave]) { agregarPlantilla(p, clave); PLANTILLAS[clave].contenido(p); }
  return p;
}
export const proyectoEjemplo = () => proyectoDe('mmo', 'Reino de Brasas');
