// Estilos, categorías de juego y secciones.
import { PESADAS } from './adornos.js';
import { RAREZAS, elementoNuevo, idLibre, modeloNuevo, objetoNuevo } from './schema.js';

const SONIDOS = {
  fantasia: { tocar: 'click_003.ogg', pasar: 'tick_002.ogg', abrir: 'bookOpen.ogg', cerrar: 'bookClose.ogg', pestana: 'bookFlip1.ogg', coger: 'handleSmallLeather.ogg', soltar: 'dropLeather.ogg', equipar: 'clothBelt.ogg', usar: 'glass_001.ogg', error: 'error_004.ogg', aviso: 'confirmation_002.ogg' },
  terror: { tocar: 'terror_tocar.ogg', pasar: 'terror_pasar.ogg', abrir: 'terror_abrir.ogg', cerrar: 'terror_cerrar.ogg', pestana: 'terror_pestana.ogg', coger: 'terror_coger.ogg', soltar: 'terror_soltar.ogg', equipar: 'terror_equipar.ogg', usar: 'terror_usar.ogg', error: 'terror_error.ogg', aviso: 'terror_aviso.ogg' },
  puzle: { tocar: 'pluck_001.ogg', pasar: 'tick_001.ogg', abrir: 'maximize_006.ogg', cerrar: 'minimize_006.ogg', pestana: 'select_002.ogg', coger: 'pluck_002.ogg', soltar: 'drop_002.ogg', equipar: 'drop_003.ogg', usar: 'confirmation_001.ogg', error: 'error_005.ogg', aviso: 'confirmation_003.ogg' },
  ciencia_ficcion: { tocar: 'select_006.ogg', pasar: 'tick_004.ogg', abrir: 'open_002.ogg', cerrar: 'close_002.ogg', pestana: 'switch_002.ogg', coger: 'toggle_001.ogg', soltar: 'toggle_002.ogg', equipar: 'switch_005.ogg', usar: 'confirmation_004.ogg', error: 'glitch_002.ogg', aviso: 'question_003.ogg' },
  retro: { tocar: 'retro_tocar.ogg', pasar: 'retro_pasar.ogg', abrir: 'retro_abrir.ogg', cerrar: 'retro_cerrar.ogg', pestana: 'retro_pestana.ogg', coger: 'retro_coger.ogg', soltar: 'retro_soltar.ogg', equipar: 'retro_equipar.ogg', usar: 'retro_usar.ogg', error: 'retro_error.ogg', aviso: 'retro_aviso.ogg' },
};
export const ESTILOS = [
  { id: 'cristal', nombre: 'Cristal', fuente: 'Exo 2', texto: '#ffffff', acento: '#ffffff', fondo: '#ffffff30', casilla: '#ffffff2b', borde: '#ffffff9c', grosorBorde: 2, radio: 20, desenfoque: 8, contorno: 4, sonidos: SONIDOS.puzle },
  { id: 'transparente', nombre: 'Transparente', fuente: 'Rajdhani', texto: '#ffffff', acento: '#ffe08a', fondo: '#00000000', casilla: '#00000033', borde: '#ffffffd9', grosorBorde: 2, radio: 6, contorno: 5, sonidos: SONIDOS.fantasia },
  { id: 'pergamino', nombre: 'Pergamino', fuente: 'MedievalSharp', texto: '#3b2412', acento: '#8c2f1b', fondo: '#f2dfb6f5', casilla: '#e0c593ff', borde: '#8a5a2b', grosorBorde: 3, radio: 6, sombra: 18, sonidos: SONIDOS.fantasia },
  { id: 'holograma', nombre: 'Holograma', fuente: 'Orbitron', texto: '#e4fdff', acento: '#6ff3ff', fondo: '#0fd7ff26', casilla: '#0fd7ff24', borde: '#6ff3ff', grosorBorde: 2, radio: 18, forma: 'cortada', contorno: 3, sonidos: SONIDOS.ciencia_ficcion },
  { id: 'caricatura', nombre: 'Caricatura', fuente: 'Fredoka', texto: '#4a2600', acento: '#ffffff', fondo: '#46a6ffeb', casilla: '#ffd84dff', borde: '#24509e', grosorBorde: 5, radio: 24, relieve: 8, sombra: 12, sonidos: SONIDOS.puzle },
  { id: 'nube', nombre: 'Claro', fuente: 'Exo 2', texto: '#25304a', acento: '#3f6fe0', fondo: '#ffffffee', casilla: '#edf2faff', borde: '#cfd9ea', grosorBorde: 2, radio: 18, sombra: 24, sonidos: SONIDOS.puzle },
  { id: 'madera', nombre: 'Madera', fuente: 'Fredoka', texto: '#ffeccb', acento: '#ffd27a', fondo: '#96623aff', casilla: '#6b4426ff', borde: '#40260f', grosorBorde: 5, radio: 14, relieve: 7, sombra: 14, sonidos: SONIDOS.fantasia },
  { id: 'rebelde', nombre: 'Rebelde', fuente: 'Bangers', texto: '#121212', acento: '#ffffff', fondo: '#e0243af2', casilla: '#ffffffff', borde: '#121212', grosorBorde: 5, radio: 0, inclinado: 10, sonidos: SONIDOS.puzle },
  { id: 'androide', nombre: 'Androide', fuente: 'Exo 2', texto: '#454138', acento: '#454138', fondo: '#dad4bbeb', casilla: '#c6bfa3ff', borde: '#6e6a58', grosorBorde: 1, radio: 0, sombra: 10, sonidos: SONIDOS.ciencia_ficcion },
  { id: 'puzle', nombre: 'Puzle', fuente: 'Exo 2', texto: '#2b3140', acento: '#e2694f', fondo: '#fff8ecf2', casilla: '#efe1cbff', borde: '#d9c3a0', grosorBorde: 3, radio: 20, relieve: 4, sonidos: SONIDOS.puzle },
  { id: 'fantasia', nombre: 'Fantasía', fuente: 'Cinzel', texto: '#f3ead9', acento: '#e8c98a', fondo: '#17191fe6', casilla: '#0e1014cc', borde: '#8c6d3f', grosorBorde: 2, radio: 8, sombra: 16, sonidos: SONIDOS.fantasia },
  { id: 'investigacion', nombre: 'Investigación', fuente: 'Barlow Condensed', texto: '#cfdccf', acento: '#eef5ea', fondo: '#0d1211d9', casilla: '#141a18b8', borde: '#a9bfae40', grosorBorde: 1, radio: 3, activo: '#a9bfae', tecla: '#bfd1c2', puesto: '#a9bfae66', desenfoque: 4, sonidos: { ...SONIDOS.terror, tocar: 'bookPlace1.ogg', abrir: 'bookOpen.ogg', cerrar: 'bookClose.ogg', pestana: 'bookFlip2.ogg', aviso: 'terror_abrir.ogg' } },
  { id: 'tinta', nombre: 'Tinta y acero', fuente: 'Shippori Mincho', texto: '#efe8d8', acento: '#fff4dc', fondo: '#14110de0', casilla: '#14110dd6', borde: '#8a6a3c', grosorBorde: 0, radio: 2, activo: '#d9741a', tecla: '#e9dcc0', puesto: '#d9741a8c', textura: 'pincelada', sonidos: { ...SONIDOS.fantasia, tocar: 'cloth1.ogg', abrir: 'drawKnife2.ogg', cerrar: 'cloth3.ogg', pestana: 'cloth2.ogg', equipar: 'drawKnife1.ogg', error: 'metalClick.ogg', aviso: 'bong_001.ogg' } },
  { id: 'reino', nombre: 'Reino olvidado', fuente: 'Cormorant Garamond', texto: '#eef0f6', acento: '#ffffff', fondo: '#04050ae0', casilla: '#0a0d1766', borde: '#eef0f600', grosorBorde: 0, radio: 6, sonidos: { ...SONIDOS.fantasia, tocar: 'pluck_002.ogg', pasar: 'tick_002.ogg', usar: 'glass_002.ogg', aviso: 'confirmation_001.ogg' } },
  { id: 'aventura', nombre: 'Aventura', fuente: 'Fira Sans', texto: '#f6f2df', acento: '#ffffff', fondo: '#041a10c7', casilla: '#03100ac2', borde: '#a9c4a859', grosorBorde: 1, radio: 0, desenfoque: 8, sonidos: SONIDOS.puzle },
  { id: 'maletin_cristal', nombre: 'Maletín de cristal', fuente: 'Barlow Condensed', texto: '#e6eaee', acento: '#ffffff', fondo: '#0b101a99', casilla: '#0e141c66', borde: '#aab4c066', grosorBorde: 1, radio: 0, desenfoque: 7, sonidos: SONIDOS.terror },
  { id: 'expediente', nombre: 'Expediente', fuente: 'Barlow', texto: '#d9dddc', acento: '#ffffff', fondo: '#060808b8', casilla: '#14181899', borde: '#8f9a9866', grosorBorde: 1, radio: 0, desenfoque: 12, sonidos: SONIDOS.terror },
  { id: 'terror', nombre: 'Terror', fuente: 'Rajdhani', texto: '#d3d7d0', acento: '#d0574c', fondo: '#0a0c0b99', casilla: '#161a1899', borde: '#5d6861', grosorBorde: 1, radio: 0, desenfoque: 5, sonidos: SONIDOS.terror },
  { id: 'ciencia_ficcion', nombre: 'Ciencia ficción', fuente: 'Orbitron', texto: '#d8f1ff', acento: '#4cc3ff', fondo: '#07131ee0', casilla: '#0c2233cc', borde: '#2b7ea6', grosorBorde: 2, radio: 12, forma: 'cortada', sonidos: SONIDOS.ciencia_ficcion },
  { id: 'retro', nombre: 'Píxel retro', fuente: 'Press Start 2P', texto: '#ffffff', acento: '#ffd23f', fondo: '#1d2b53ff', casilla: '#111a35ff', borde: '#ffffff', grosorBorde: 4, radio: 0, sonidos: SONIDOS.retro },
].map((e) => ({ forma: 'redonda', sombra: 0, relieve: 0, desenfoque: 0, contorno: 0, inclinado: 0, textura: 'ninguna', activo: '', tecla: '#dfe5e9e6', puesto: '#2980f2bf', ...e }));

/** Cambia letra, colores y bordes. Respeta posiciones, iconos y el relleno de las barras. */
export function aplicarEstilo(pantalla, e) {
  pantalla.estilo = e.id;
  for (const x of pantalla.elementos) {
    Object.assign(x, { acento: e.activo, colorTecla: e.tecla, colorPuesto: e.puesto });
    if (x.tipo === 'icono') { x.color = e.acento; continue; }
    if (x.tipo === 'adorno') { if (PESADAS.has(x.figura) || x.figura === 'imagen') continue; x.color = e.borde.slice(0, 7) + x.color.slice(7); continue; }
    x.fuente = e.fuente;
    x.contorno = e.contorno;
    if (['anillo', 'corazones', 'orbe'].includes(x.tipo)) { x.fondo = e.casilla; x.borde = e.borde; continue; }
    if (x.tipo !== 'barra') x.color = x.tipo === 'texto' && x.tamano >= 36 ? e.acento : e.texto;
    if (x.tipo === 'tablero') continue; // El papel no cambia de color con el estilo
    if (['boton', 'pestanas', 'ranuras'].includes(x.tipo)) x.textura = e.textura === 'pincelada' && x.tipo === 'ranuras' ? 'tinta' : e.textura;
    if (x.tipo === 'texto') continue;
    Object.assign(x, { fondo: x.tipo === 'panel' ? e.fondo : e.casilla, borde: e.borde, radio: x.tipo === 'panel' ? e.radio * 1.5 : e.radio, grosorBorde: e.grosorBorde, forma: e.forma,
      inclinado: ['panel', 'boton', 'barra', 'pestanas'].includes(x.tipo) ? (x.tipo === 'panel' ? e.inclinado * 0.3 : e.inclinado) : 0,
      relieve: ['panel', 'boton', 'pestanas'].includes(x.tipo) ? e.relieve : 0, sombra: x.tipo === 'panel' ? e.sombra : 0, desenfoque: x.tipo === 'panel' ? e.desenfoque : 0 });
  }
}
export const estiloDe = (p, pantalla) => p.estilos.find((e) => e.id === pantalla?.estilo) ?? p.estilos[0] ?? ESTILOS[0];

/** Los proyectos antiguos reciben los diseños que se han ido añadiendo. */
export function completarEstilos(p) {
  const hay = new Set(p.estilos.map((e) => e.id));
  p.estilos.push(...structuredClone(ESTILOS.filter((e) => !hay.has(e.id))));
  return p;
}

export function proyectoVacio(nombre = 'Proyecto sin título') {
  return { version: 1, nombre, objetos: [], pantallas: [], rarezas: { ...RAREZAS }, fichas: [], estilos: structuredClone(ESTILOS) };
}

export function pantallaNueva(p, nombre, cambios = {}) {
  const s = { id: idLibre(nombre, new Set(p.pantallas.map((x) => x.id)), 'pantalla'), nombre, ancho: 1920, alto: 1080, tipo: 'hud', tecla: '', pausa: false, estilo: '', vista: 'plana', lado: 'derecha', escala: 0.8, giro: -20, inclinacion: 4, modelo3d: true, ocultar: 0, icono: '', apagada: false, animacion: 0.25, elementos: [], ...cambios };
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
  const usadas = (x) => x.elementos.flatMap((e) => e.secciones), fuera = new Set([id]);
  for (let antes = 0; antes !== fuera.size;) {
    antes = fuera.size;
    const otras = new Set(p.pantallas.filter((x) => !fuera.has(x.id)).flatMap(usadas));
    for (const x of p.pantallas.filter((y) => fuera.has(y.id)).flatMap(usadas)) if (!otras.has(x)) fuera.add(x);
  }
  p.pantallas = p.pantallas.filter((x) => !fuera.has(x.id));
  for (const e of p.pantallas.flatMap((x) => x.elementos)) {
    e.secciones = e.secciones.filter((x) => !fuera.has(x));
    if (fuera.has(e.destino)) e.destino = '';
  }
}

/* ---------- Categorías de juego ---------- */
const objeto = (p, cambios) => p.objetos.push(objetoNuevo(new Set(p.objetos.map((o) => o.id)), cambios));
const ficha = (p, categoria, titulo, texto, objetivos = [], inicial = true) => p.fichas.push({ id: idLibre(titulo, new Set(p.fichas.map((f) => f.id)), 'ficha'), categoria, titulo, texto, objetivos, inicial, enlace: '', icono: '' });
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
  Object.assign(hud.elementos.find((x) => x.id === 'experiencia'), { grosorBorde: 0, radio: Math.min(e.radio, 5) });

  const v = pantallaNueva(p, 'Inventario', { tipo: 'ventana', tecla: 'I', vista: '3d' });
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

  const v = pantallaNueva(p, 'Maletín', { tipo: 'ventana', tecla: 'Tab', pausa: true, vista: '3d', lado: 'izquierda', giro: 18, escala: 0.75 });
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

/* Terror moderno. Composición inspirada en los menús de los últimos Resident Evil, con dibujos propios. */
const pon = (e, cambios) => Object.assign(e, cambios);
function velo(s, color, desenfoque, gris) {
  return () => { const v = s.elementos.find((x) => x.id === 'velo'); pon(v, { fondo: color, desenfoque, gris, grosorBorde: 0, radio: 0, sombra: 0, relieve: 0 }); };
}
const liso = { fondo: '#00000000', borde: '#00000000', grosorBorde: 0 };

function pantallasMaletin(p, e) {
  const hud = pantallaNueva(p, 'HUD de cristal', { ocultar: 6 });
  poner(hud, 'barra', 'vida', { x: 60, y: 980, ancho: 280, alto: 40, ancla: 'abajo_izquierda', dato: 'jugador.vida', valor: 0.8 });
  poner(hud, 'icono', 'arma', { x: 1560, y: 936, ancho: 150, alto: 90, ancla: 'abajo_derecha', icono: 'pistol-gun', dato: 'arma.objeto' });
  poner(hud, 'texto', 'cargador', { x: 1730, y: 940, ancho: 80, alto: 84, ancla: 'abajo_derecha', texto: '10', dato: 'arma.cargador', tamano: 72 });
  poner(hud, 'texto', 'reserva', { x: 1806, y: 966, ancho: 90, alto: 50, ancla: 'abajo_derecha', texto: '/ 8', dato: 'arma.reserva', tamano: 34 });
  aplicarEstilo(hud, e);
  const verde = { color: '#4fa87acc', fondo: '#0c1a1499', borde: '#9fc8b266' };
  pon(hud.elementos[0], verde);

  const v = pantallaNueva(p, 'Maletín', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ancla: 'centro' });
  poner(v, 'adorno', 'maletin', { x: 440, y: 50, ancho: 1040, alto: 860, ancla: 'centro', figura: 'maletin' });
  poner(v, 'barra', 'vida', { x: 484, y: 178, ancho: 270, alto: 50, ancla: 'centro', dato: 'jugador.vida', valor: 0.8 });
  poner(v, 'pestanas', 'secciones', { x: 830, y: 176, ancho: 260, alto: 64, ancla: 'centro', aspecto: 'carrusel', tamano: 28 });
  poner(v, 'icono', 'moneda', { x: 1270, y: 184, ancho: 34, alto: 34, ancla: 'centro', icono: 'two-coins' });
  poner(v, 'texto', 'dinero', { x: 1316, y: 178, ancho: 140, alto: 46, ancla: 'centro', texto: '100', dato: 'jugador.dinero', tamano: 34 });
  poner(v, 'boton', 'cerrar', { x: 1130, y: 1004, ancho: 170, alto: 48, ancla: 'abajo', texto: 'Cerrar', tecla: 'Tab', accion: 'cerrar', tamano: 24 });
  aplicarEstilo(v, e);
  velo(v, '#070c16a6', 9, 0.35)();
  for (const x of v.elementos) if (x.id === 'cerrar') pon(x, liso); else if (x.id === 'vida') pon(x, verde); else if (x.id === 'maletin') x.color = '#c9d2dc';
  const barra = v.elementos.find((x) => x.tipo === 'pestanas');

  const objetos = pantallaNueva(p, 'Objetos', { tipo: 'seccion', icono: 'briefcase' });
  poner(objetos, 'maletin', 'rejilla', { x: 610, y: 264, ancho: 700, alto: 452, ancla: 'centro', columnas: 10, filas: 6, separacion: 8, tamano: 26 });
  poner(objetos, 'detalle', 'detalle', { x: 610, y: 742, ancho: 700, alto: 110, ancla: 'centro', centrado: true, conAtributos: false, tamano: 25 });
  poner(objetos, 'boton', 'usar', { x: 430, y: 1004, ancho: 150, alto: 48, ancla: 'abajo', texto: 'Usar', tecla: 'F', accion: 'usar', tamano: 24 });
  poner(objetos, 'boton', 'girar', { x: 590, y: 1004, ancho: 150, alto: 48, ancla: 'abajo', texto: 'Girar', tecla: 'R', accion: 'girar', tamano: 24 });
  poner(objetos, 'boton', 'ordenar', { x: 750, y: 1004, ancho: 180, alto: 48, ancla: 'abajo', texto: 'Ordenar', tecla: 'H', accion: 'ordenar', tamano: 24 });
  poner(objetos, 'boton', 'tirar', { x: 940, y: 1004, ancho: 180, alto: 48, ancla: 'abajo', texto: 'Descartar', tecla: 'X', accion: 'soltar', tamano: 24 });
  aplicarEstilo(objetos, e);
  for (const x of objetos.elementos) if (['boton', 'detalle'].includes(x.tipo)) pon(x, liso);
  barra.secciones.push(objetos.id);
  for (const [nombre, icono] of [['Objetivos', 'compass'], ['Archivos', 'files']]) {
    const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono });
    poner(s, 'lista', 'lista', { x: 540, y: 270, ancho: 840, alto: 580, ancla: 'centro', categoria: nombre, tamano: 24 });
    aplicarEstilo(s, e);
    if (nombre === 'Archivos') s.elementos[0].fuente = 'Special Elite';
    barra.secciones.push(s.id);
  }
}

function pantallasExpediente(p, e) {
  const hud = pantallaNueva(p, 'HUD táctico', { ocultar: 8 }), der = { ancla: 'abajo_derecha' };
  poner(hud, 'anillo', 'marco', { x: 1620, y: 814, ancho: 168, alto: 168, ...der, valor: 1, grosor: 3, arco: 300, inicio: 60 });
  poner(hud, 'anillo', 'vida', { x: 1650, y: 844, ancho: 108, alto: 108, ...der, dato: 'jugador.vida', valor: 0.75, grosor: 11, arco: 270, inicio: 90, segmentos: 3, separacion: 3 });
  poner(hud, 'icono', 'arma', { x: 1724, y: 900, ancho: 110, alto: 76, ...der, icono: 'pistol-gun', dato: 'arma.objeto' });
  poner(hud, 'texto', 'cargador', { x: 1796, y: 838, ancho: 80, alto: 36, ...der, texto: '10', dato: 'arma.cargador', tamano: 32 });
  poner(hud, 'texto', 'reserva', { x: 1796, y: 874, ancho: 80, alto: 26, ...der, texto: '30', dato: 'arma.reserva', tamano: 20 });
  poner(hud, 'barra', 'filo', { x: 1632, y: 1000, ancho: 64, alto: 6, ...der, dato: 'cuchillo.filo', valor: 0.8 });
  poner(hud, 'icono', 'cuchillo', { x: 1708, y: 984, ancho: 76, alto: 40, ...der, icono: 'bowie-knife', dato: 'cuchillo.objeto' });
  aplicarEstilo(hud, e);
  for (const x of hud.elementos) {
    if (x.id === 'marco') pon(x, { color: '#c4cfcdb3', fondo: '#00000000' });
    if (x.id === 'vida') pon(x, { color: '#bfe6cb', fondo: '#0b0f0e80' });
    if (x.id === 'filo') pon(x, { color: '#a8e0b4', fondo: '#0b0f0ecc' });
    if (x.tipo === 'texto') pon(x, { fuente: 'Barlow Condensed', color: x.id === 'cargador' ? '#ffffff' : '#aeb8b6' });
  }

  const v = pantallaNueva(p, 'Expediente', { tipo: 'ventana', tecla: 'Tab', pausa: true }), c = { ancla: 'centro' };
  poner(v, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c });
  poner(v, 'adorno', 'sombra', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c, figura: 'humo' });
  poner(v, 'adorno', 'escaneo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c, figura: 'escaneo' });
  poner(v, 'texto', 'objetivo', { x: 96, y: 66, ancho: 500, alto: 50, ancla: 'arriba_izquierda', texto: 'Encuentra la salida', dato: 'mision.titulo', tamano: 28 });
  poner(v, 'adorno', 'linea', { x: 60, y: 82, ancho: 26, alto: 20, ancla: 'arriba_izquierda', figura: 'regla' });
  poner(v, 'adorno', 'subrayado', { x: 30, y: 114, ancho: 560, alto: 4, ancla: 'arriba_izquierda', figura: 'regla' });
  poner(v, 'pestanas', 'secciones', { x: 670, y: 46, ancho: 580, alto: 96, ancla: 'arriba', aspecto: 'iconos', tamano: 22 });
  poner(v, 'panel', 'fondo_dinero', { x: 1608, y: 74, ancho: 186, alto: 34, ancla: 'arriba_derecha' });
  poner(v, 'icono', 'moneda', { x: 1614, y: 78, ancho: 26, alto: 26, ancla: 'arriba_derecha', icono: 'token' });
  poner(v, 'texto', 'dinero', { x: 1730, y: 72, ancho: 60, alto: 38, ancla: 'arriba_derecha', texto: '250', dato: 'jugador.dinero', tamano: 28 });
  poner(v, 'boton', 'cerrar', { x: 1262, y: 1010, ancho: 180, alto: 46, ancla: 'abajo', texto: 'Cerrar', tecla: 'Tab', accion: 'cerrar', tamano: 24 });
  aplicarEstilo(v, e);
  velo(v, '#050707b3', 14, 0.9)();
  for (const x of v.elementos) {
    if (x.id === 'cerrar') pon(x, liso);
    if (x.id === 'sombra') x.color = '#000000e0';
    if (x.id === 'fondo_dinero') pon(x, { fondo: '#1c2424cc', borde: '#00000000', grosorBorde: 0, desenfoque: 0 });
    if (['pestanas', 'texto'].includes(x.tipo) && x.id !== 'objetivo') x.fuente = 'Barlow Condensed';
  }
  const barra = v.elementos.find((x) => x.tipo === 'pestanas');

  const objetos = pantallaNueva(p, 'Objetos', { tipo: 'seccion', icono: 'briefcase' });
  poner(objetos, 'maletin', 'rejilla', { x: 565, y: 150, ancho: 790, alto: 500, ...c, columnas: 11, filas: 7, separacion: 2, tamano: 26 });
  poner(objetos, 'adorno', 'marco_detalle', { x: 494, y: 760, ancho: 932, alto: 212, ...c, figura: 'esquinas' });
  poner(objetos, 'detalle', 'detalle', { x: 494, y: 780, ancho: 470, alto: 172, ...c, conAtributos: false, tamano: 24 });
  poner(objetos, 'atributos', 'atributos', { x: 1006, y: 780, ancho: 420, alto: 172, ...c, columnas: 2, separacion: 22, tamano: 22 });
  poner(objetos, 'adorno', 'rayas', { x: 1330, y: 768, ancho: 96, alto: 10, ...c, figura: 'placa' });
  const ayuda = { y: 1010, alto: 46, ancla: 'abajo', tamano: 24 };
  poner(objetos, 'boton', 'ordenar', { ...ayuda, x: 470, ancho: 180, texto: 'Ordenar', tecla: 'H', accion: 'ordenar' });
  poner(objetos, 'boton', 'girar', { ...ayuda, x: 670, ancho: 160, texto: 'Girar', tecla: 'R', accion: 'girar' });
  poner(objetos, 'boton', 'usar', { ...ayuda, x: 850, ancho: 160, texto: 'Usar', tecla: 'F', accion: 'usar' });
  poner(objetos, 'boton', 'tirar', { ...ayuda, x: 1030, ancho: 200, texto: 'Descartar', tecla: 'X', accion: 'soltar' });
  aplicarEstilo(objetos, e);
  for (const x of objetos.elementos) {
    if (x.tipo === 'boton') pon(x, liso);
    if (x.tipo === 'maletin') pon(x, { fuente: 'Barlow Condensed', borde: '#7c868559', fondo: '#0c0f0f66' });
    if (x.tipo === 'detalle') pon(x, { fondo: '#12171780', borde: '#00000000', grosorBorde: 0 });
  }
  barra.secciones.push(objetos.id);
  for (const [nombre, icono] of [['Objetivos', 'compass'], ['Archivos', 'files']]) {
    const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono });
    poner(s, 'adorno', 'marco', { x: 440, y: 170, ancho: 1040, alto: 780, ...c, figura: 'esquinas' });
    poner(s, 'lista', 'lista', { x: 470, y: 200, ancho: 980, alto: 720, ...c, categoria: nombre, tamano: 24 });
    aplicarEstilo(s, e);
    if (nombre === 'Archivos') s.elementos[1].fuente = 'Special Elite';
    barra.secciones.push(s.id);
  }
}
function contenidoTerrorModerno(p) {
  const gris = { colorPrincipal: '#737a80', colorSecundario: '#2b2e31', colorDetalle: '#a3abb0', metal: 0.85, rugosidad: 0.36 };
  const cosa = (nombre, base, w, h, x) => objeto(p, { nombre, imagen: 'modelo', celdasAncho: w, celdasAlto: h, ranura: 'ninguna', atributos: [], precio: 0, inicial: 1, ...x, modelo: { ...modeloNuevo(base), ...gris, ...x.modelo } });
  const tiro = (poder, cadencia, precision, estabilidad, recarga) => [['poder', poder], ['cadencia', cadencia], ['precisión', precision], ['estabilidad', estabilidad], ['recarga', recarga]].map(([clave, valor]) => ({ clave, valor }));
  cosa('Pistola Vigía', 'pistola', 3, 2, { icono: 'pistol-gun', descripcion: 'Pistola semiautomática fiable y fácil de manejar.', atributos: tiro(24, 52, 46, 48, 60) });
  cosa('Revólver Sepulcro', 'revolver', 3, 2, { icono: 'revolver', rareza: 'raro', descripcion: 'Seis balas de gran calibre. Haz que cuenten.', atributos: tiro(92, 18, 64, 22, 25) });
  cosa('Escopeta Cerrojo', 'escopeta', 5, 1, { icono: 'shotgun', descripcion: 'Escopeta de corredera. A corta distancia no perdona.', atributos: tiro(78, 26, 20, 35, 30), modelo: { colorSecundario: '#4a3a30' } });
  cosa('Cuchillo de campo', 'cuchillo', 2, 1, { icono: 'bowie-knife', descripcion: 'Hoja de acero con el filo algo mellado.', atributos: [{ clave: 'poder', valor: 14 }, { clave: 'filo', valor: 80 }] });
  cosa('Balas de 9 mm', 'municion', 2, 1, { icono: 'bullets', tipo: 'material', pila: 50, inicial: 30, descripcion: 'Munición para pistola.', modelo: { colorDetalle: '#b09a63', colorPrincipal: '#9a8a6a' } });
  cosa('Botiquín líquido', 'frasco', 1, 2, { icono: 'medicines', tipo: 'consumible', pila: 3, descripcion: 'Desinfectante fuerte. Cierra heridas graves.', atributos: [{ clave: 'cura', valor: 70 }], modelo: { colorPrincipal: '#8fa3a0', colorSecundario: '#e8ecec', colorDetalle: '#c2cac8', metal: 0.05, rugosidad: 0.25 } });
  cosa('Hierba curativa', 'hierba', 1, 1, { icono: 'herbs-bundle', tipo: 'consumible', rareza: 'poco_comun', pila: 3, inicial: 2, descripcion: 'Planta medicinal que alivia heridas leves.', atributos: [{ clave: 'cura', valor: 30 }], modelo: { colorPrincipal: '#5f8f5e', colorSecundario: '#6f5a49', colorDetalle: '#87b07b', metal: 0, rugosidad: 0.8 } });
  cosa('Llave del sótano', 'llave', 1, 1, { icono: 'key', tipo: 'mision', rareza: 'raro', descripcion: 'Está fría, aunque la sala no lo esté.', modelo: { colorPrincipal: '#a58f5c', colorDetalle: '#cdb878' } });
  ficha(p, 'Objetivos', 'Encuentra la salida', 'Las puertas principales están selladas. Tiene que haber otro camino.', ['Consigue una llave', 'Baja al sótano', 'Restablece la corriente']);
  ficha(p, 'Archivos', 'Nota del conserje', 'No bajes al sótano después de las once.\n\nHe cambiado la cerradura tres veces y siempre amanece abierta. Desde dentro.');
  ficha(p, 'Archivos', 'Informe 14-B', 'El paciente ya no parpadea. Sigue preguntando la hora, aunque retiramos todos los relojes.');
}

/* Metroidvania: aire, negro y filigranas. Composición inspirada en Hollow Knight, con dibujos propios. */
function pantallasReino(p, e) {
  const hud = pantallaNueva(p, 'HUD del reino');
  poner(hud, 'orbe', 'alma', { x: 70, y: 52, ancho: 128, alto: 128, dato: 'jugador.alma', valor: 0.65, color: '#f4f6ff', grosor: 5 });
  poner(hud, 'adorno', 'pluma', { x: 176, y: 48, ancho: 190, alto: 40, figura: 'corona' });
  poner(hud, 'corazones', 'vida', { x: 214, y: 84, ancho: 300, alto: 48, dato: 'jugador.vida', icono: 'bird-mask', segmentos: 5, columnas: 5, separacion: 15, valor: 0.8 });
  poner(hud, 'icono', 'moneda', { x: 216, y: 146, ancho: 36, alto: 36, icono: 'crystal-cluster' });
  poner(hud, 'texto', 'dinero', { x: 262, y: 140, ancho: 200, alto: 48, texto: '540', dato: 'jugador.dinero', tamano: 42 });
  aplicarEstilo(hud, e);
  for (const x of hud.elementos) if (x.id === 'alma') pon(x, { fondo: '#141a2ed9', borde: '#c9d0e4' }); else if (x.id === 'vida') pon(x, { color: '#f6f7ff', fondo: '#39405ab3' }); else if (x.id === 'pluma') x.color = '#dfe4f2'; else if (x.id === 'moneda') x.color = '#b9cfd6';

  const aviso = pantallaNueva(p, 'Aviso', { ocultar: 3 }), c = { ancla: 'centro' };
  poner(aviso, 'texto', 'titulo', { x: 360, y: 300, ancho: 1200, alto: 110, ...c, texto: 'Has conseguido un mapa', dato: 'anuncio.titulo', tamano: 78, centrado: true });
  poner(aviso, 'icono', 'objeto', { x: 880, y: 430, ancho: 160, alto: 130, ...c, icono: 'treasure-map', dato: 'anuncio.objeto' });
  poner(aviso, 'adorno', 'linea', { x: 460, y: 592, ancho: 1000, alto: 3, ...c, figura: 'divisor' });
  poner(aviso, 'texto', 'subtitulo', { x: 460, y: 612, ancho: 1000, alto: 60, ...c, texto: 'Ábrelo desde el cuaderno', dato: 'anuncio.subtitulo', tamano: 34, centrado: true });
  aplicarEstilo(aviso, e);
  pon(aviso.elementos[0], { fuente: 'Cinzel' }); aviso.elementos[2].color = '#eef0f6';

  const v = pantallaNueva(p, 'Cuaderno', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c });
  poner(v, 'adorno', 'esquinas', { x: 80, y: 130, ancho: 1760, alto: 860, ...c, figura: 'filigrana' });
  poner(v, 'adorno', 'corona', { x: 510, y: 96, ancho: 900, alto: 90, ...c, figura: 'corona' });
  poner(v, 'adorno', 'pie', { x: 660, y: 940, ancho: 600, alto: 70, ...c, figura: 'pie' });
  poner(v, 'adorno', 'flecha_izquierda', { x: 56, y: 470, ancho: 52, alto: 150, ...c, figura: 'rombo' });
  poner(v, 'adorno', 'flecha_derecha', { x: 1812, y: 470, ancho: 52, alto: 150, ...c, figura: 'rombo' });
  poner(v, 'pestanas', 'secciones', { x: 80, y: 52, ancho: 1760, alto: 62, ...c, aspecto: 'vecinas', tamano: 40 });
  aplicarEstilo(v, e);
  velo(v, '#030409d9', 3, 0.3)();
  for (const x of v.elementos) if (x.tipo === 'adorno') x.color = '#f4f5fb';
  const barra = v.elementos.find((x) => x.tipo === 'pestanas');
  const seccion = (nombre, icono, llenar) => { const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono }); llenar(s); aplicarEstilo(s, e); for (const x of s.elementos) { if (x.tipo === 'adorno') x.color = '#eef0f6'; if (['detalle', 'lista', 'boton'].includes(x.tipo)) pon(x, liso); } barra.secciones.push(s.id); return s; };
  const detalle = { x: 1290, y: 210, ancho: 440, alto: 600, ...c, centrado: true, conAtributos: false, tamano: 34 };

  seccion('Inventario', 'knapsack', (s) => {
    poner(s, 'icono', 'arma', { x: 160, y: 250, ancho: 330, alto: 500, ...c, icono: 'plain-dagger', dato: 'arma.objeto' });
    poner(s, 'icono', 'moneda', { x: 220, y: 830, ancho: 52, alto: 52, ...c, icono: 'crystal-cluster' });
    poner(s, 'texto', 'dinero', { x: 292, y: 820, ancho: 240, alto: 72, ...c, texto: '540', dato: 'jugador.dinero', tamano: 60 });
    poner(s, 'adorno', 'raya_1', { x: 590, y: 220, ancho: 3, alto: 640, ...c, figura: 'divisor' });
    poner(s, 'ranuras', 'objetos', { x: 640, y: 240, ancho: 540, alto: 560, ...c, columnas: 4, filas: 4, separacion: 24, contenedor: 'mochila', casilla: 'nada', seleccionada: 'esquinas' });
    poner(s, 'adorno', 'raya_2', { x: 1230, y: 220, ancho: 3, alto: 640, ...c, figura: 'divisor' });
    poner(s, 'detalle', 'detalle', detalle);
    poner(s, 'boton', 'usar', { x: 1430, y: 830, ancho: 160, alto: 56, ...c, texto: 'Usar', tecla: 'F', accion: 'usar', tamano: 32 });
  });
  seccion('Amuletos', 'gem-pendant', (s) => {
    poner(s, 'texto', 'puestos_titulo', { x: 300, y: 215, ancho: 300, alto: 50, ...c, texto: 'Puestos', tamano: 38 });
    poner(s, 'ranuras', 'puestos', { x: 300, y: 278, ancho: 330, alto: 100, ...c, columnas: 3, filas: 1, separacion: 15, contenedor: 'puestos', filtro: 'accesorio', casilla: 'punto', seleccionada: 'esquinas' });
    poner(s, 'adorno', 'raya_1', { x: 180, y: 410, ancho: 1000, alto: 3, ...c, figura: 'divisor' });
    poner(s, 'ranuras', 'amuletos', { x: 200, y: 450, ancho: 900, alto: 420, ...c, columnas: 9, filas: 4, separacion: 8, contenedor: 'mochila', filtro: 'accesorio', casilla: 'punto', escalonada: true, seleccionada: 'esquinas' });
    poner(s, 'detalle', 'detalle', detalle);
    poner(s, 'boton', 'usar', { x: 1390, y: 830, ancho: 260, alto: 56, ...c, texto: 'Poner o quitar', tecla: 'F', accion: 'usar', tamano: 32 });
  });
  seccion('Mapa', 'treasure-map', (s) => {
    poner(s, 'texto', 'zona', { x: 660, y: 210, ancho: 600, alto: 60, ...c, texto: 'Claro de los Faroles', dato: 'zona.nombre', tamano: 44, centrado: true });
    poner(s, 'minimapa', 'mapa', { x: 360, y: 290, ancho: 1200, alto: 600, ...c, redondo: false, alcance: 2400 });
  });
  seccion('Diario', 'open-book', (s) => poner(s, 'lista', 'lista', { x: 220, y: 220, ancho: 1480, alto: 660, ...c, categoria: 'Diario', tamano: 32 }));
  for (const s of p.pantallas) for (const x of s.elementos) if (x.id === 'mapa') pon(x, { fondo: '#0b1020cc', borde: '#8fa8c866', grosorBorde: 2, color: '#ffffff' });
}
function contenidoReino(p) {
  const sin = { atributos: [], modelo: modeloNuevo(), precio: 0, inicial: 1 };
  objeto(p, { ...sin, nombre: 'Espina gastada', descripcion: 'Un arma antigua. El filo está mellado por los años y el uso.', icono: 'plain-dagger', ranura: 'mano_derecha', atributos: [{ clave: 'ataque', valor: 5 }] });
  objeto(p, { ...sin, nombre: 'Mapa enrollado', tipo: 'mision', ranura: 'ninguna', descripcion: 'La tinta aún huele a musgo.', icono: 'scroll-unfurled' });
  objeto(p, { ...sin, nombre: 'Semilla de luz', tipo: 'consumible', ranura: 'ninguna', pila: 9, inicial: 3, descripcion: 'Late despacio, como si respirara.', icono: 'crystal-shine', rareza: 'raro' });
  objeto(p, { ...sin, nombre: 'Farol de musgo', tipo: 'mision', ranura: 'ninguna', descripcion: 'Alumbra lo justo para no perderse.', icono: 'old-lantern', rareza: 'legendario' });
  const amuleto = (nombre, icono, rareza, descripcion, clave, valor) => objeto(p, { ...sin, nombre, icono, rareza, descripcion, tipo: 'accesorio', ranura: 'accesorio', atributos: [{ clave, valor }] });
  amuleto('Caracola del eco', 'spiral-shell', 'comun', 'Quien la lleva escucha pasos que aún no se han dado.\n\nRevela las trampas cercanas.', 'percepción', 1);
  amuleto('Ala de polilla', 'butterfly', 'raro', 'Suave y casi sin peso.\n\nEl salto dura un poco más.', 'salto', 2);
  amuleto('Escarabajo fiel', 'scarab-beetle', 'poco_comun', 'Golpea el pecho cuando hay peligro.\n\nAumenta la defensa.', 'defensa', 2);
  amuleto('Corazón de raíz', 'heart-necklace', 'epico', 'Creció alrededor de algo que ya no está.\n\nAñade una máscara de vida.', 'vida', 1);
  ficha(p, 'Diario', 'Claro de los Faroles', 'Antes ardían mil faroles. Hoy queda uno, y nadie recuerda quién lo enciende.');
  ficha(p, 'Diario', 'La cartógrafa', 'Tararea mientras dibuja. Dice que los mapas se terminan caminando, no con tinta.');
}

/* Mundo abierto: cristal verde y líneas finas. Composición inspirada en Breath of the Wild, con dibujos propios. */
function pantallasAventura(p, e) {
  const vida = { x: 86, y: 46, ancho: 420, alto: 30, dato: 'jugador.vida', icono: 'hearts', segmentos: 12, columnas: 12, separacion: 5, valor: 0.9 };
  const hud = pantallaNueva(p, 'HUD de aventura'), der = { ancla: 'abajo_derecha' };
  poner(hud, 'corazones', 'vida', vida);
  poner(hud, 'anillo', 'energia', { x: 1030, y: 440, ancho: 74, alto: 74, ancla: 'centro', dato: 'jugador.energia', valor: 0.85, grosor: 13 });
  poner(hud, 'ranuras', 'accesos', { x: 86, y: 130, ancho: 250, alto: 74, columnas: 3, filas: 1, separacion: 14, contenedor: 'rapido' });
  poner(hud, 'minimapa', 'minimapa', { x: 1606, y: 786, ancho: 236, alto: 236, ...der, alcance: 60 });
  poner(hud, 'anillo', 'ruido', { x: 1530, y: 812, ancho: 54, alto: 54, ...der, dato: 'jugador.ruido', valor: 0.3, grosor: 5 });
  poner(hud, 'anillo', 'temperatura', { x: 1530, y: 876, ancho: 54, alto: 54, ...der, dato: 'mundo.temperatura', valor: 0.6, grosor: 5, arco: 270, inicio: -135 });
  poner(hud, 'icono', 'termometro', { x: 1544, y: 890, ancho: 26, alto: 26, ...der, icono: 'thermometer-scale' });
  poner(hud, 'icono', 'oido', { x: 1544, y: 826, ancho: 26, alto: 26, ...der, icono: 'human-ear' });
  poner(hud, 'panel', 'fondo_hora', { x: 1430, y: 972, ancho: 156, alto: 42, ...der });
  poner(hud, 'icono', 'clima', { x: 1442, y: 978, ancho: 30, alto: 30, ...der, icono: 'sun', dato: '' });
  poner(hud, 'texto', 'hora', { x: 1484, y: 970, ancho: 100, alto: 44, ...der, texto: '10:35', dato: 'mundo.hora', tamano: 28 });
  aplicarEstilo(hud, e);
  const pintar = { vida: { color: '#f0483f', fondo: '#2a1414b3' }, energia: { color: '#5fe07a', fondo: '#0d2413a6' }, ruido: { color: '#c77dff', fondo: '#0c1512cc' }, temperatura: { color: '#ffa63d', fondo: '#1b4a6acc' }, minimapa: { fondo: '#2c3a2ccc', borde: '#f6f2dfcc', grosorBorde: 3, color: '#ffd75e' }, fondo_hora: { fondo: '#04100ab3', radio: 21, grosorBorde: 0, desenfoque: 0 } };
  for (const x of hud.elementos) if (pintar[x.id]) pon(x, pintar[x.id]);

  const aviso = pantallaNueva(p, 'Título de zona', { ocultar: 3 }), c = { ancla: 'centro' };
  poner(aviso, 'texto', 'titulo', { x: 110, y: 220, ancho: 1700, alto: 150, ...c, texto: 'Bosque Susurrante', dato: 'anuncio.titulo', tamano: 118, centrado: true });
  poner(aviso, 'adorno', 'linea', { x: 610, y: 382, ancho: 700, alto: 3, ...c, figura: 'divisor' });
  poner(aviso, 'texto', 'subtitulo', { x: 460, y: 394, ancho: 1000, alto: 60, ...c, texto: 'Zona descubierta', dato: 'anuncio.subtitulo', tamano: 38, centrado: true });
  aplicarEstilo(aviso, e);
  pon(aviso.elementos[0], { fuente: 'Cinzel Decorative', contorno: 5 }); pon(aviso.elementos[2], { contorno: 3 }); aviso.elementos[1].color = '#ffffff';

  const v = pantallaNueva(p, 'Menú de aventura', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c });
  poner(v, 'adorno', 'raya_arriba', { x: 0, y: 160, ancho: 1920, alto: 2, ...c, figura: 'divisor' });
  poner(v, 'adorno', 'raya_abajo', { x: 0, y: 976, ancho: 1920, alto: 2, ...c, figura: 'divisor' });
  poner(v, 'corazones', 'vida', { ...vida, ancla: 'arriba_izquierda' });
  poner(v, 'pestanas', 'secciones', { x: 610, y: 48, ancho: 700, alto: 84, ancla: 'arriba', aspecto: 'vecinas', centrado: true, tamano: 38 });
  poner(v, 'icono', 'gema', { x: 1694, y: 52, ancho: 38, alto: 46, ancla: 'arriba_derecha', icono: 'emerald' });
  poner(v, 'texto', 'dinero', { x: 1742, y: 48, ancho: 130, alto: 54, ancla: 'arriba_derecha', texto: '7603', dato: 'jugador.dinero', tamano: 34 });
  poner(v, 'boton', 'cerrar', { x: 1640, y: 1000, ancho: 180, alto: 48, ancla: 'abajo_derecha', texto: 'Volver', tecla: 'Tab', accion: 'cerrar', tamano: 26 });
  aplicarEstilo(v, e);
  velo(v, '#04190fb8', 11, 0.25)();
  for (const x of v.elementos) { if (x.tipo === 'adorno') x.color = '#d5e6cf80'; if (x.id === 'cerrar') pon(x, liso); if (x.id === 'vida') pon(x, pintar.vida); if (x.id === 'gema') x.color = '#4fe08a'; }
  const barra = v.elementos.find((x) => x.id === 'secciones');
  const seccion = (destino, nombre, icono, llenar) => { const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono }); llenar(s); aplicarEstilo(s, e); destino.secciones.push(s.id); return s; };

  const inv = seccion(barra, 'Inventario', 'knapsack', (s) => {
    poner(s, 'pestanas', 'categorias', { x: 170, y: 186, ancho: 740, alto: 110, ...c, aspecto: 'iconos', tamano: 24 });
    poner(s, 'modelo', 'modelo', { x: 1080, y: 176, ancho: 660, alto: 500, ...c });
    poner(s, 'panel', 'ficha', { x: 1010, y: 690, ancho: 850, alto: 236, ...c });
    poner(s, 'detalle', 'detalle', { x: 1010, y: 690, ancho: 510, alto: 236, ...c, tamano: 27, conAtributos: false });
    poner(s, 'atributos', 'atributos', { x: 1520, y: 700, ancho: 330, alto: 200, ...c, columnas: 1, tamano: 24 });
    poner(s, 'boton', 'equipar', { x: 1230, y: 1000, ancho: 190, alto: 48, ancla: 'abajo_derecha', texto: 'Usar', tecla: 'F', accion: 'usar', tamano: 26 });
    poner(s, 'boton', 'tirar', { x: 1430, y: 1000, ancho: 190, alto: 48, ancla: 'abajo_derecha', texto: 'Soltar', tecla: 'X', accion: 'soltar', tamano: 26 });
  });
  for (const x of inv.elementos) if (['boton', 'atributos', 'detalle'].includes(x.tipo)) pon(x, liso); else if (x.id === 'ficha') pon(x, { fondo: '#03100ac2', desenfoque: 0 });
  const cats = inv.elementos.find((x) => x.id === 'categorias');
  for (const [nombre, icono, filtro] of [['Armas', 'broadsword', 'arma'], ['Protección', 'checked-shield', 'armadura'], ['Materiales', 'shiny-apple', 'material'], ['Comida', 'hot-meal', 'consumible'], ['Importante', 'star-medal', 'mision']]) {
    const s = seccion(cats, nombre, icono, (q) => poner(q, 'ranuras', 'rejilla', { x: 170, y: 322, ancho: 740, alto: 590, ...c, columnas: 5, filas: 4, separacion: 16, contenedor: 'mochila', filtro, seleccionada: 'esquinas' }));
    void s;
  }
  seccion(barra, 'Diario', 'open-book', (s) => { poner(s, 'adorno', 'marco', { x: 90, y: 200, ancho: 1740, alto: 740, ...c, figura: 'fina' }); poner(s, 'lista', 'lista', { x: 170, y: 250, ancho: 1580, alto: 640, ...c, categoria: 'Diario', tamano: 28 }); });
  seccion(barra, 'Sistema', 'cog', (s) => { ['Guardar', 'Cargar', 'Opciones', 'Salir'].forEach((t, i) => poner(s, 'boton', t.toLowerCase(), { x: 710, y: 310 + i * 110, ancho: 500, alto: 84, ...c, texto: t, tamano: 34 })); });
}
function contenidoAventura(p) {
  const cosa = (nombre, base, tipo, x) => objeto(p, { nombre, tipo, imagen: 'modelo', ranura: 'ninguna', atributos: [], precio: 0, inicial: 1, ...x, modelo: { ...modeloNuevo(base), ...x.modelo } });
  const at = (...l) => l.map(([clave, valor]) => ({ clave, valor }));
  cosa('Espada del vigía', 'espada', 'arma', { icono: 'broadsword', ranura: 'mano_derecha', descripcion: 'La llevaban los guardias de la frontera. Equilibrada y fiable.', atributos: at(['ataque', 24], ['aguante', 60]) });
  cosa('Hacha de leñador', 'hacha', 'arma', { icono: 'battle-axe', ranura: 'dos_manos', descripcion: 'Pensada para los árboles, aunque no hace distinciones.', atributos: at(['ataque', 36], ['aguante', 45]), modelo: { colorPrincipal: '#9aa3a8' } });
  cosa('Lanza de cristal', 'lanza', 'arma', { icono: 'spear-feather', ranura: 'dos_manos', rareza: 'raro', descripcion: 'La punta zumba cuando se acerca una tormenta.', atributos: at(['ataque', 30], ['aguante', 35]), modelo: { colorPrincipal: '#6fd6e8', colorDetalle: '#d8b25a', brillo: 0.4 } });
  cosa('Arco de fresno', 'arco', 'arma', { icono: 'high-shot', ranura: 'dos_manos', descripcion: 'Madera flexible y cuerda de lino.', atributos: at(['ataque', 18], ['alcance', 80]), modelo: { colorSecundario: '#8a5a32' } });
  cosa('Escudo de roble', 'escudo', 'armadura', { icono: 'round-shield', ranura: 'mano_izquierda', descripcion: 'También sirve para bajar cuestas, según dicen.', atributos: at(['defensa', 22]), modelo: { colorPrincipal: '#3f6fb0' } });
  cosa('Yelmo de viaje', 'yelmo', 'armadura', { icono: 'visored-helm', ranura: 'cabeza', descripcion: 'Abollado, pero de confianza.', atributos: at(['defensa', 8]) });
  cosa('Peto de exploración', 'coraza', 'armadura', { icono: 'breastplate', ranura: 'torso', descripcion: 'Ligero, para trepar sin agotarse.', atributos: at(['defensa', 14]), modelo: { colorPrincipal: '#4d8a78', metal: 0.4 } });
  cosa('Manzana roja', 'manzana', 'material', { icono: 'shiny-apple', pila: 99, inicial: 22, descripcion: 'Crujiente. Mejor aún si se asa.', atributos: at(['cura', 10]), modelo: { colorPrincipal: '#d5362c', colorSecundario: '#6a4a2c', colorDetalle: '#5fa544', metal: 0, rugosidad: 0.3 } });
  cosa('Seta de rocío', 'seta', 'material', { icono: 'mushroom', pila: 99, inicial: 12, descripcion: 'Crece junto a los arroyos y recupera el aliento.', atributos: at(['energía', 20]), modelo: { colorPrincipal: '#3f9ad6', colorSecundario: '#efe4cc', colorDetalle: '#eaf6ff', metal: 0, rugosidad: 0.55 } });
  cosa('Zafiro', 'gema', 'material', { icono: 'cut-diamond', pila: 99, inicial: 2, rareza: 'epico', descripcion: 'Guarda un poco del frío de la montaña.', modelo: { colorPrincipal: '#3a6bff', metal: 0.2, rugosidad: 0.1 } });
  cosa('Hierba de monte', 'hierba', 'material', { icono: 'herbs-bundle', pila: 99, inicial: 7, descripcion: 'Su olor espanta a los insectos.', modelo: { colorPrincipal: '#5f9f4e', colorSecundario: '#8a6a48', colorDetalle: '#b5d97a', metal: 0, rugosidad: 0.8 } });
  cosa('Elixir de vigor', 'pocion', 'consumible', { icono: 'health-potion', pila: 10, inicial: 3, descripcion: 'Devuelve los corazones perdidos.', atributos: at(['cura', 60]), modelo: { colorPrincipal: '#e2483f', metal: 0, rugosidad: 0.15 } });
  cosa('Llave de la torre', 'llave', 'mision', { icono: 'key', rareza: 'legendario', descripcion: 'La cerradura está muy, muy arriba.', modelo: { colorPrincipal: '#d9a441' } });
  ficha(p, 'Diario', 'Enciende las torres', 'Cuatro torres vigilaban el valle. Cuando la última se apagó, llegó la niebla.', ['Habla con la anciana del molino', 'Encuentra la llave', 'Sube a la primera torre']);
  ficha(p, 'Diario', 'Un puente roto', 'El carpintero necesita madera para arreglar el puente del río.', ['Reúne 10 troncos', 'Llévaselos al carpintero']);
}

/* Suspense: mesa de trabajo y tablero de casos. Composición inspirada en Alan Wake 2, con dibujos e historia propios. */
function pantallasInvestigacion(p, e) {
  const hud = pantallaNueva(p, 'HUD de investigación'), der = { ancla: 'abajo_derecha' }, c = { ancla: 'centro' };
  poner(hud, 'objetivos', 'objetivos', { x: 60, y: 60, ancho: 460, alto: 260, texto: 'OBJETIVOS', categoria: 'Objetivos', filas: 2, tamano: 25 });
  poner(hud, 'anillo', 'vida', { x: 1716, y: 890, ancho: 132, alto: 132, ...der, dato: 'jugador.vida', valor: 0.8, grosor: 11, arco: 250, inicio: 0 });
  poner(hud, 'icono', 'arma', { x: 1640, y: 928, ancho: 66, alto: 56, ...der, icono: 'pistol-gun', dato: 'arma.objeto' });
  poner(hud, 'texto', 'cargador', { x: 1722, y: 930, ancho: 50, alto: 50, ...der, texto: '12', dato: 'arma.cargador', tamano: 38, centrado: true });
  poner(hud, 'adorno', 'raya', { x: 1778, y: 926, ancho: 2, alto: 60, ...der, figura: 'divisor' });
  poner(hud, 'texto', 'reserva', { x: 1786, y: 930, ancho: 50, alto: 50, ...der, texto: '24', dato: 'arma.reserva', tamano: 38, centrado: true });
  poner(hud, 'icono', 'pila', { x: 1428, y: 1002, ancho: 28, alto: 28, ...der, icono: 'battery-pack' });
  poner(hud, 'texto', 'pilas', { x: 1462, y: 994, ancho: 34, alto: 42, ...der, texto: '2', dato: 'linterna.pilas', tamano: 28 });
  poner(hud, 'barra', 'linterna', { x: 1500, y: 1009, ancho: 200, alto: 11, ...der, dato: 'linterna.carga', segmentos: 4, separacion: 3, valor: 0.85 });
  aplicarEstilo(hud, e);
  for (const x of hud.elementos) { if (['vida', 'linterna'].includes(x.id)) pon(x, { color: '#c3d6c6', fondo: '#0d1211b3', grosorBorde: 0 }); if (x.tipo === 'adorno') x.color = '#c3d6c6'; }

  const aviso = pantallaNueva(p, 'Capítulo', { ocultar: 4 });
  poner(aviso, 'texto', 'subtitulo', { x: 460, y: 210, ancho: 1000, alto: 70, ...c, texto: 'R E G R E S O   1', dato: 'anuncio.subtitulo', tamano: 46, centrado: true });
  poner(aviso, 'texto', 'titulo', { x: 60, y: 300, ancho: 1800, alto: 460, ...c, texto: 'MAREA', dato: 'anuncio.titulo', tamano: 300, centrado: true });
  aplicarEstilo(aviso, e);
  pon(aviso.elementos[1], { fuente: 'Anton', color: '#a9bfae', tamano: 300 }); aviso.elementos[0].color = '#d5e2d5';

  const v = pantallaNueva(p, 'Estudio', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'adorno', 'mesa', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c, figura: 'mesa', color: '#7a4c2b' });
  poner(v, 'panel', 'franja', { x: 60, y: 40, ancho: 330, alto: 52, ancla: 'arriba_izquierda' });
  poner(v, 'boton', 'cerrar', { x: 66, y: 42, ancho: 320, alto: 48, ancla: 'arriba_izquierda', texto: 'ESTUDIO', tecla: 'Tab', accion: 'cerrar', tamano: 30 });
  poner(v, 'pestanas', 'secciones', { x: 700, y: 34, ancho: 520, alto: 100, ancla: 'arriba', aspecto: 'iconos', tamano: 28 });
  aplicarEstilo(v, e);
  pon(v.elementos[1], { desenfoque: 0, fondo: '#0d1211a6', grosorBorde: 0 }); pon(v.elementos[2], liso);
  const barra = v.elementos.find((x) => x.tipo === 'pestanas');
  const seccion = (nombre, icono, llenar) => { const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono }); llenar(s); aplicarEstilo(s, e); barra.secciones.push(s.id); return s; };

  const caso = seccion('Caso', 'pin', (s) => poner(s, 'tablero', 'tablero', { x: 0, y: 140, ancho: 1920, alto: 900, ...c, categoria: 'Caso', tamano: 26 }));
  pon(caso.elementos[0], { fuente: 'Caveat Brush', color: '#eef3ea', fondo: '#e6e2d2', borde: '#c68a76', acento: '#b3261e' });
  const objetos = seccion('Objetos', 'knapsack', (s) => {
    poner(s, 'panel', 'fondo', { x: 120, y: 170, ancho: 1680, alto: 800, ...c });
    poner(s, 'modelo', 'modelo', { x: 180, y: 200, ancho: 860, alto: 500, ...c });
    poner(s, 'detalle', 'detalle', { x: 180, y: 720, ancho: 860, alto: 200, ...c, tamano: 28, conAtributos: false });
    poner(s, 'texto', 'titulo', { x: 1120, y: 196, ancho: 600, alto: 50, ...c, texto: 'OBJETOS', tamano: 34 });
    poner(s, 'ranuras', 'lista', { x: 1120, y: 256, ancho: 600, alto: 620, ...c, columnas: 1, filas: 8, separacion: 8, contenedor: 'mochila', casilla: 'fila', tamano: 28 });
    poner(s, 'boton', 'usar', { x: 1120, y: 896, ancho: 160, alto: 50, ...c, texto: 'USAR', tecla: 'F', accion: 'usar', tamano: 28 });
    poner(s, 'boton', 'tirar', { x: 1290, y: 896, ancho: 200, alto: 50, ...c, texto: 'DEJAR', tecla: 'X', accion: 'soltar', tamano: 28 });
  });
  for (const x of objetos.elementos) if (['detalle', 'boton'].includes(x.tipo)) pon(x, liso);
  const paginas = seccion('Páginas', 'files', (s) => {
    poner(s, 'adorno', 'papel', { x: 340, y: 160, ancho: 1240, alto: 860, ...c, figura: 'papel', color: '#d8cfb6' });
    poner(s, 'lista', 'lista', { x: 400, y: 220, ancho: 1120, alto: 740, ...c, categoria: 'Páginas', tamano: 28 });
  });
  pon(paginas.elementos[1], { ...liso, fuente: 'Special Elite', color: '#2a231a' });
  seccion('Mapa', 'treasure-map', (s) => poner(s, 'minimapa', 'mapa', { x: 260, y: 170, ancho: 1400, alto: 820, ...c, redondo: false, alcance: 160 }));
  pon(p.pantallas.at(-1).elementos[0], { fondo: '#6f7a5ce6', borde: '#d8cfb6', grosorBorde: 10, color: '#ffe36b' });
}
function contenidoInvestigacion(p) {
  const gris = { colorPrincipal: '#737a80', colorSecundario: '#2b2e31', colorDetalle: '#a3abb0', metal: 0.8, rugosidad: 0.38 };
  const cosa = (nombre, base, x) => objeto(p, { nombre, tipo: 'mision', ranura: 'ninguna', imagen: 'modelo', celdasAncho: 2, atributos: [], precio: 0, inicial: 1, ...x, modelo: { ...modeloNuevo(base), ...gris, ...x.modelo } });
  cosa('Pistola reglamentaria', 'pistola', { icono: 'pistol-gun', tipo: 'arma', ranura: 'mano_derecha', descripcion: 'Doce balas. Nunca parecen suficientes.', atributos: [{ clave: 'poder', valor: 30 }] });
  cosa('Linterna de mano', 'linterna', { icono: 'flashlight', descripcion: 'La oscuridad no huye de ella. Solo da un paso atrás.', modelo: { colorDetalle: '#fff0b8', brillo: 1.2 } });
  cosa('Pilas', 'pila', { icono: 'battery-pack', tipo: 'material', pila: 8, inicial: 2, descripcion: 'Recargan la linterna.', modelo: { colorDetalle: '#c98a3a' } });
  cosa('Desinfectante', 'frasco', { icono: 'medicines', tipo: 'consumible', pila: 3, descripcion: 'Escuece. Buena señal.', atributos: [{ clave: 'cura', valor: 50 }], modelo: { colorPrincipal: '#7d9a90', colorSecundario: '#e8ecec', colorDetalle: '#c2cac8', metal: 0.05 } });
  cosa('Llave del faro', 'llave', { icono: 'key', descripcion: 'El llavero dice «NO SUBIR» con letra de niño.', modelo: { colorPrincipal: '#a58f5c', colorDetalle: '#cdb878' } });
  const clavar = (id, enlace, titulo, icono, texto, inicial = true) => p.fichas.push({ id, categoria: 'Caso', titulo, texto, objetivos: [], inicial, enlace, icono });
  clavar('caso_faro', '', 'El faro apagado', '', 'Tres desaparecidos en una semana. En las tres noches, el faro de Punta Hueca estuvo a oscuras.');
  clavar('quien_apaga', 'caso_faro', '¿Quién apaga el faro?', '', 'La puerta estaba cerrada por dentro. Nadie salió.');
  clavar('huellas', 'quien_apaga', 'Huellas mojadas', 'footprint', 'Suben la escalera. No hay ninguna que baje.');
  clavar('farero', 'quien_apaga', 'El farero', 'person', 'Jubilado hace once años. Los vecinos aún lo saludan por las mañanas.');
  clavar('que_quieren', 'caso_faro', '¿Qué une a las víctimas?', '', 'No se conocían. Los tres soñaron con el mismo pasillo.');
  clavar('cuaderno', 'que_quieren', 'Cuaderno', 'notebook', 'La misma frase en trescientas páginas: «la marea sube por dentro».');
  clavar('barca', 'que_quieren', 'Barca vacía', 'fishing-boat', 'Amarrada con un nudo que ya nadie enseña.');
  clavar('radio', 'que_quieren', 'La radio', 'radio-tower', 'Emite en una frecuencia que no existe. A veces dice tu nombre.', false);
  ficha(p, 'Objetivos', 'VUELVE A PUNTA HUECA', 'El coche está en el mirador.', ['Coge el coche hasta el faro', 'Encuentra otra entrada']);
  ficha(p, 'Páginas', 'Página 17', 'La inspectora leyó su propio nombre en la página y supo que ya era tarde para no abrir la puerta.\n\nAl otro lado, el mar esperaba de pie.');
  ficha(p, 'Páginas', 'Página 3', 'Todas las noches, a la misma hora, alguien contaba los escalones. Siempre faltaba uno.');
}

/* Acción samurái: madera, papel y tinta. Composición inspirada en Sekiro, con dibujos y textos propios. */
function pantallasTinta(p, e) {
  const izq = { ancla: 'abajo_izquierda' }, der = { ancla: 'abajo_derecha' }, c = { ancla: 'centro' };
  const hud = pantallaNueva(p, 'HUD de acero');
  poner(hud, 'corazones', 'renacer', { x: 108, y: 906, ancho: 150, alto: 42, ...izq, dato: 'jugador.renacer', icono: 'lotus', segmentos: 3, columnas: 3, separacion: 12, valor: 0.67 });
  poner(hud, 'barra', 'vida', { x: 108, y: 962, ancho: 540, alto: 15, ...izq, dato: 'jugador.vida', valor: 0.85 });
  poner(hud, 'barra', 'postura', { x: 660, y: 1010, ancho: 600, alto: 18, ancla: 'abajo', dato: 'jugador.postura', valor: 0.45, desdeCentro: true });
  poner(hud, 'ranuras', 'rapidos', { x: 1510, y: 930, ancho: 84, alto: 84, ...der, columnas: 1, filas: 1, contenedor: 'rapido' });
  poner(hud, 'panel', 'fondo_arma', { x: 1614, y: 896, ancho: 120, alto: 120, ...der });
  poner(hud, 'icono', 'arma', { x: 1626, y: 908, ancho: 96, alto: 96, ...der, icono: 'shuriken', dato: 'arma.objeto' });
  poner(hud, 'icono', 'emblema', { x: 1752, y: 976, ancho: 36, alto: 36, ...der, icono: 'japan' });
  poner(hud, 'texto', 'emblemas', { x: 1796, y: 970, ancho: 70, alto: 48, ...der, texto: '15', dato: 'jugador.emblemas', tamano: 32 });
  aplicarEstilo(hud, e);
  const roja = { color: '#a8452f', fondo: '#14110dcc', borde: '#d8c9a866', grosorBorde: 1, radio: 0 }, naranja = { color: '#f08a24', fondo: '#14110dcc', borde: '#fff0cf' };
  for (const x of hud.elementos) { if (x.id === 'vida') pon(x, roja); if (x.id === 'postura') pon(x, naranja); if (x.id === 'renacer') pon(x, { color: '#f0a3b4', fondo: '#2a2228cc' }); if (x.id === 'fondo_arma') pon(x, { radio: 14 }); }

  const jefe = pantallaNueva(p, 'Jefe', { apagada: true, animacion: 0.6 });
  poner(jefe, 'corazones', 'fases', { x: 108, y: 60, ancho: 90, alto: 28, ancla: 'arriba_izquierda', dato: 'jefe.fases', icono: 'plain-circle', segmentos: 2, columnas: 2, separacion: 10, valor: 1 });
  poner(jefe, 'barra', 'vida', { x: 108, y: 98, ancho: 420, alto: 14, ancla: 'arriba_izquierda', dato: 'jefe.vida', valor: 1 });
  poner(jefe, 'adorno', 'tinta', { x: 98, y: 118, ancho: 380, alto: 48, ancla: 'arriba_izquierda', figura: 'pincelada' });
  poner(jefe, 'texto', 'nombre', { x: 124, y: 118, ancho: 420, alto: 46, ancla: 'arriba_izquierda', texto: 'Guardián del Paso', dato: 'jefe.nombre', tamano: 28 });
  poner(jefe, 'barra', 'postura', { x: 560, y: 60, ancho: 800, alto: 20, ancla: 'arriba', dato: 'jefe.postura', valor: 0.7, desdeCentro: true });
  aplicarEstilo(jefe, e);
  for (const x of jefe.elementos) { if (x.id === 'vida') pon(x, roja); if (x.id === 'postura') pon(x, naranja); if (x.id === 'fases') pon(x, { color: '#e2412f', fondo: '#2a2228cc' }); if (x.id === 'tinta') x.color = '#14110dd9'; }

  const muerte = pantallaNueva(p, 'Muerte', { apagada: true, animacion: 1 });
  poner(muerte, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c });
  poner(muerte, 'adorno', 'circulo', { x: 710, y: 240, ancho: 500, alto: 500, ...c, figura: 'enso' });
  poner(muerte, 'texto', 'titulo', { x: 510, y: 410, ancho: 900, alto: 160, ...c, texto: 'Caíste', dato: 'muerte.titulo', tamano: 130, centrado: true });
  poner(muerte, 'boton', 'levantarse', { x: 800, y: 820, ancho: 320, alto: 70, ...c, texto: 'Levantarse', tamano: 34 });
  aplicarEstilo(muerte, e);
  velo(muerte, '#1a0605d1', 4, 0.6)(); muerte.elementos[1].color = '#c22626'; pon(muerte.elementos[2], { fuente: 'Caveat Brush', color: '#e8d9c4' });

  const hojaDe = (s, x, y, w, h) => {
    poner(s, 'adorno', 'papel', { x, y: y + 34, ancho: w, alto: h - 68, ...c, figura: 'papel', color: '#b9ab8d' });
    poner(s, 'adorno', 'cinta_arriba', { x: x + 4, y, ancho: w - 8, alto: 42, ...c, figura: 'cinta', color: '#3d3a5e' });
    poner(s, 'adorno', 'cinta_abajo', { x: x + 4, y: y + h - 42, ancho: w - 8, alto: 42, ...c, figura: 'cinta', color: '#3d3a5e' });
    poner(s, 'adorno', 'encabezado', { x: x + 20, y: y + 56, ancho: w - 40, alto: 62, ...c, figura: 'pincelada' });
  };
  const aviso = pantallaNueva(p, 'Hallazgo', { ocultar: 4 });
  hojaDe(aviso, 560, 260, 800, 520);
  poner(aviso, 'texto', 'titulo', { x: 600, y: 316, ancho: 720, alto: 62, ...c, texto: 'Hoja del Alba', dato: 'anuncio.titulo', tamano: 38, centrado: true });
  poner(aviso, 'adorno', 'mancha', { x: 610, y: 410, ancho: 210, alto: 60, ...c, figura: 'pincelada' });
  poner(aviso, 'panel', 'fondo_objeto', { x: 612, y: 410, ancho: 210, alto: 210, ...c });
  poner(aviso, 'icono', 'objeto', { x: 632, y: 430, ancho: 170, alto: 170, ...c, icono: 'katana', dato: 'anuncio.objeto' });
  poner(aviso, 'texto', 'subtitulo', { x: 850, y: 410, ancho: 470, alto: 210, ...c, texto: 'Ahora es tuya', dato: 'anuncio.subtitulo', tamano: 32 });
  aplicarEstilo(aviso, e);
  for (const x of aviso.elementos) { if (['encabezado', 'mancha'].includes(x.id)) x.color = '#14110de6'; if (x.id === 'subtitulo') x.color = '#2a2116'; if (x.id === 'fondo_objeto') pon(x, { radio: 16 }); }
  aviso.elementos = aviso.elementos.filter((x) => x.id !== 'mancha');

  const v = pantallaNueva(p, 'Morral', { tipo: 'ventana', tecla: 'Tab', pausa: true });
  poner(v, 'panel', 'velo', { x: 0, y: 0, ancho: 1920, alto: 1080, ...c });
  poner(v, 'adorno', 'tablon', { x: 50, y: 34, ancho: 1820, alto: 1012, ...c, figura: 'tablon', color: '#6d6a60' });
  poner(v, 'pestanas', 'secciones', { x: 170, y: 74, ancho: 1080, alto: 70, ...c, tamano: 32 });
  poner(v, 'adorno', 'raya', { x: 130, y: 156, ancho: 1660, alto: 3, ...c, figura: 'divisor' });
  poner(v, 'boton', 'cerrar', { x: 1590, y: 966, ancho: 200, alto: 48, ...c, texto: 'Cerrar', tecla: 'Tab', accion: 'cerrar', tamano: 26 });
  aplicarEstilo(v, e);
  velo(v, '#0a0806b8', 6, 0.5)(); pon(v.elementos.at(-1), { ...liso, textura: 'ninguna' }); v.elementos.find((x) => x.id === 'raya').color = '#0a0806';
  const barra = v.elementos.find((x) => x.tipo === 'pestanas');
  const rotulo = (s, id, texto, x, y, ancho) => { poner(s, 'adorno', `tinta_${id}`, { x: x - 14, y, ancho, alto: 46, ...c, figura: 'pincelada' }); poner(s, 'texto', id, { x: x + 12, y, ancho, alto: 44, ...c, texto, tamano: 28 }); };
  const seccion = (nombre, icono, llenar) => { const s = pantallaNueva(p, nombre, { tipo: 'seccion', icono }); llenar(s); aplicarEstilo(s, e); for (const x of s.elementos) { if (x.figura === 'pincelada' && x.tipo === 'adorno') x.color = '#14110dcc'; if (x.tipo === 'detalle' || x.tipo === 'lista') pon(x, { ...liso, color: '#2a2116' }); if (x.tecla) pon(x, { ...liso, textura: 'ninguna' }); } barra.secciones.push(s.id); return s; };
  const papel = (s) => { hojaDe(s, 1090, 180, 690, 620); s.elementos = s.elementos.filter((x) => x.id !== 'encabezado'); poner(s, 'modelo', 'modelo', { x: 1250, y: 250, ancho: 370, alto: 280, ...c }); poner(s, 'detalle', 'detalle', { x: 1130, y: 540, ancho: 610, alto: 220, ...c, tamano: 25, conAtributos: false }); poner(s, 'boton', 'usar', { x: 1390, y: 966, ancho: 180, alto: 48, ...c, texto: 'Usar', tecla: 'F', accion: 'usar', tamano: 26 }); };
  const base = (s) => {
    poner(s, 'panel', 'franja', { x: 130, y: 830, ancho: 1660, alto: 110, ...c });
    [['Vitalidad', '10', 'jugador.vitalidad', 'heart-beats'], ['Ataque', '12', 'jugador.ataque', 'katana'], ['Emblemas', '15', 'jugador.emblemas', 'japan'], ['Monedas', '340', 'jugador.dinero', 'two-coins']].forEach(([t, n, dato, icono], i) => {
      poner(s, 'icono', `icono_${i}`, { x: 160 + i * 410, y: 862, ancho: 44, alto: 44, ...c, icono });
      poner(s, 'texto', `nombre_${i}`, { x: 216 + i * 410, y: 860, ancho: 190, alto: 48, ...c, texto: t, tamano: 28 });
      poner(s, 'texto', `valor_${i}`, { x: 410 + i * 410, y: 860, ancho: 110, alto: 48, ...c, texto: n, dato, tamano: 28 });
    });
  };
  seccion('Equipo', 'samurai-helmet', (s) => {
    rotulo(s, 'puesto', 'Equipado', 160, 184, 330);
    poner(s, 'ranuras', 'equipo', { x: 150, y: 244, ancho: 620, alto: 260, ...c, columnas: 5, filas: 2, separacion: 14, contenedor: 'equipo', seleccionada: 'enso' });
    rotulo(s, 'rapidos', 'A mano', 160, 540, 330);
    poner(s, 'ranuras', 'acceso', { x: 150, y: 600, ancho: 620, alto: 130, ...c, columnas: 5, filas: 1, separacion: 14, contenedor: 'rapido', seleccionada: 'enso' });
    papel(s); base(s);
  });
  seccion('Objetos', 'knapsack', (s) => {
    rotulo(s, 'todo', 'En el morral', 160, 184, 330);
    poner(s, 'ranuras', 'mochila', { x: 150, y: 246, ancho: 890, alto: 550, ...c, columnas: 7, filas: 4, separacion: 14, contenedor: 'mochila', seleccionada: 'enso' });
    papel(s); base(s);
  });
  seccion('Recuerdos', 'scroll-unfurled', (s) => { poner(s, 'adorno', 'papel', { x: 170, y: 190, ancho: 1580, alto: 740, ...c, figura: 'papel', color: '#b9ab8d' }); poner(s, 'lista', 'lista', { x: 230, y: 240, ancho: 1460, alto: 640, ...c, categoria: 'Recuerdos', tamano: 30 }); });
  seccion('Opciones', 'cog', (s) => { ['Continuar', 'Guardar', 'Ajustes', 'Salir'].forEach((t, i) => poner(s, 'boton', t.toLowerCase(), { x: 730, y: 270 + i * 130, ancho: 460, alto: 92, ...c, texto: t, tamano: 36 })); });
}
function contenidoTinta(p) {
  const acero = { colorPrincipal: '#c9d2da', colorSecundario: '#1f2a3a', colorDetalle: '#b08d4a', metal: 0.85, rugosidad: 0.28 };
  const cosa = (nombre, base, x) => objeto(p, { nombre, imagen: 'modelo', ranura: 'ninguna', atributos: [], precio: 0, inicial: 1, ...x, modelo: { ...modeloNuevo(base), ...acero, ...x.modelo } });
  cosa('Hoja del Alba', 'katana', { icono: 'katana', ranura: 'mano_derecha', rareza: 'raro', descripcion: 'Forjada por quien juró no volver a encender la fragua. Corta mejor en silencio.', atributos: [{ clave: 'ataque', valor: 40 }] });
  cosa('Estrellas de hierro', 'shuriken', { icono: 'shuriken', tipo: 'consumible', pila: 20, inicial: 12, descripcion: 'Interrumpen a quien aún está en el aire.', modelo: { colorPrincipal: '#59626b' } });
  cosa('Calabaza de rocío', 'calabaza', { icono: 'round-bottom-flask', tipo: 'consumible', pila: 3, inicial: 3, descripcion: 'Se llena sola junto a los altares. Nadie sabe quién lo hace.', atributos: [{ clave: 'cura', valor: 60 }], modelo: { colorPrincipal: '#b06a34', colorSecundario: '#3a2412', colorDetalle: '#b8292a', metal: 0, rugosidad: 0.45 } });
  cosa('Máscara de vigía', 'yelmo', { icono: 'samurai-helmet', tipo: 'armadura', ranura: 'cabeza', descripcion: 'Deja ver sin ser visto.', atributos: [{ clave: 'defensa', valor: 9 }], modelo: { colorPrincipal: '#7a1f1c', metal: 0.4 } });
  cosa('Peto de láminas', 'coraza', { icono: 'breastplate', tipo: 'armadura', ranura: 'torso', descripcion: 'Láminas lacadas, cosidas con hilo de seda.', atributos: [{ clave: 'defensa', valor: 21 }], modelo: { colorPrincipal: '#2c3550', colorDetalle: '#b8292a' } });
  cosa('Llave del santuario', 'llave', { icono: 'key', tipo: 'mision', rareza: 'legendario', descripcion: 'Huele a incienso.', modelo: { colorPrincipal: '#b08d4a' } });
  ficha(p, 'Recuerdos', 'El juramento', 'Protege a quien no puede. Pierde, si hace falta, pero no olvides por qué empezaste.');
  ficha(p, 'Recuerdos', 'El puente nevado', 'Allí cruzaron espadas por primera vez. La nieve guardó las huellas hasta la primavera.');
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

/** Otros HUD, para sustituir al de la categoría o combinarlos. */
export const HUDS = {
  anillos: { nombre: 'Anillos', texto: 'Vida y energía en círculos, abajo a la izquierda.', estilo: 'transparente', crear(s) {
    poner(s, 'anillo', 'vida', { x: 48, y: 852, ancho: 180, alto: 180, ancla: 'abajo_izquierda', dato: 'jugador.vida', color: '#ff5d62', valor: 0.8, grosor: 16 });
    poner(s, 'anillo', 'mana', { x: 72, y: 876, ancho: 132, alto: 132, ancla: 'abajo_izquierda', dato: 'jugador.mana', color: '#58b4ff', valor: 0.6, grosor: 10, segmentos: 8 });
    poner(s, 'icono', 'retrato', { x: 104, y: 908, ancho: 68, alto: 68, ancla: 'abajo_izquierda', icono: 'visored-helm' });
    poner(s, 'texto', 'nivel', { x: 246, y: 962, ancho: 200, alto: 60, ancla: 'abajo_izquierda', texto: 'Nv 20', dato: 'jugador.nivel', tamano: 40 });
    poner(s, 'ranuras', 'barra_accion', { x: 1470, y: 942, ancho: 402, alto: 90, ancla: 'abajo_derecha', columnas: 4, filas: 1, separacion: 14, contenedor: 'rapido' });
  } },
  angular: { nombre: 'Angular', texto: 'Barras inclinadas por segmentos, con mucho carácter.', estilo: 'rebelde', crear(s) {
    poner(s, 'texto', 'nombre_jugador', { x: 70, y: 40, ancho: 420, alto: 64, texto: 'Aldara', dato: 'jugador.nombre', tamano: 54 });
    poner(s, 'barra', 'vida', { x: 60, y: 108, ancho: 560, alto: 40, dato: 'jugador.vida', color: '#ffd23c', valor: 0.8, segmentos: 10, separacion: 6 });
    poner(s, 'barra', 'mana', { x: 44, y: 158, ancho: 380, alto: 24, dato: 'jugador.mana', color: '#39c6ff', valor: 0.6, segmentos: 6, separacion: 6 });
    poner(s, 'ranuras', 'barra_accion', { x: 1390, y: 944, ancho: 480, alto: 90, ancla: 'abajo_derecha', columnas: 5, filas: 1, separacion: 12, contenedor: 'rapido' });
  } },
  discreto: { nombre: 'Discreto', texto: 'Líneas finas que se desvanecen cuando no pasa nada.', estilo: 'transparente', ocultar: 4, crear(s) {
    poner(s, 'barra', 'vida', { x: 760, y: 1010, ancho: 400, alto: 8, ancla: 'abajo', dato: 'jugador.vida', color: '#ffffff', valor: 0.8 });
    poner(s, 'barra', 'energia', { x: 810, y: 1028, ancho: 300, alto: 4, ancla: 'abajo', dato: 'jugador.energia', color: '#ffe08a', valor: 0.6 });
  }, ajustar(s) { for (const e of s.elementos) Object.assign(e, { grosorBorde: 0, radio: 4 }); } },
};
export function agregarHUD(p, clave, estiloElegido = null) {
  const h = HUDS[clave], s = pantallaNueva(p, `HUD ${h.nombre.toLowerCase()}`, { ocultar: h.ocultar ?? 0 });
  h.crear(s);
  aplicarEstilo(s, estiloElegido ?? estilo(p, h.estilo));
  h.ajustar?.(s);
  return s;
}

export const PLANTILLAS = {
  mmo: { nombre: 'MMO y rol', texto: 'Vida, maná, barra de acción, equipo, mochila, misiones e historia.', estilo: 'cristal', pantallas: pantallasMMO, contenido: contenidoMMO },
  terror: { nombre: 'Terror sencillo', texto: 'HUD mínimo y un maletín de 8 casillas que pausa el juego, con archivos para leer.', estilo: 'terror', pantallas: pantallasTerror, contenido: contenidoTerror },
  expediente: { nombre: 'Terror táctico', texto: 'Al estilo de Resident Evil Requiem: expediente gris, rejilla de 11×7, atributos y HUD de anillo con munición.', estilo: 'expediente', pantallas: pantallasExpediente, contenido: contenidoTerrorModerno },
  maletin: { nombre: 'Terror con maletín', texto: 'Al estilo de Resident Evil Village: maletín de cristal sobre el juego y objetos que se giran para que quepan.', estilo: 'maletin_cristal', pantallas: pantallasMaletin, contenido: contenidoTerrorModerno },
  metroidvania: { nombre: 'Metroidvania', texto: 'Al estilo de Hollow Knight: orbe y máscaras de vida, filigranas, amuletos y avisos.', estilo: 'reino', pantallas: pantallasReino, contenido: contenidoReino },
  aventura: { nombre: 'Aventura en mundo abierto', texto: 'Al estilo de Breath of the Wild: corazones, minimapa, inventario por categorías y modelo 3D.', estilo: 'aventura', pantallas: pantallasAventura, contenido: contenidoAventura },
  investigacion: { nombre: 'Suspense e investigación', texto: 'Al estilo de Alan Wake 2: tablero de casos con hilo rojo, objetivos, linterna y capítulos.', estilo: 'investigacion', pantallas: pantallasInvestigacion, contenido: contenidoInvestigacion },
  tinta: { nombre: 'Acción samurái', texto: 'Al estilo de Sekiro: pinceladas, madera y papel, barra de postura, jefe y muerte.', estilo: 'tinta', pantallas: pantallasTinta, contenido: contenidoTinta },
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
