// Modelo de datos de Lumbre. Todo lo que se guarda, exporta o llega de la IA pasa por aquí.
import { z } from 'zod';
import { FIGURAS, TEXTURAS } from './adornos.js';

z.config({ jitless: true }); // La ventana prohíbe eval por seguridad.

export const TIPOS = ['arma', 'armadura', 'consumible', 'material', 'accesorio', 'mision'];
export const RANURAS = ['ninguna', 'mano_derecha', 'mano_izquierda', 'dos_manos', 'cabeza', 'torso', 'manos', 'piernas', 'pies', 'accesorio'];
export const RAREZAS = {
  comun: '#98a2b3', poco_comun: '#62c370', raro: '#4c9be8', epico: '#b06be0', legendario: '#f0a030',
};
export const BASES = ['ninguno', 'espada', 'hacha', 'martillo', 'baston', 'lanza', 'escudo', 'yelmo', 'coraza', 'pocion', 'lingote', 'pistola', 'revolver', 'escopeta', 'cuchillo', 'municion', 'frasco', 'hierba', 'llave', 'arco', 'manzana', 'seta', 'gema', 'katana', 'shuriken', 'linterna', 'calabaza', 'pila'];
export const FUENTES = {
  Cinzel: { paquete: 'cinzel', peso: 700, estilo: 'Fantasía clásica' },
  MedievalSharp: { paquete: 'medievalsharp', peso: 400, estilo: 'Medieval' },
  'Pirata One': { paquete: 'pirata-one', peso: 400, estilo: 'Gótica' },
  Orbitron: { paquete: 'orbitron', peso: 700, estilo: 'Ciencia ficción' },
  Rajdhani: { paquete: 'rajdhani', peso: 700, estilo: 'Números compactos' },
  'Exo 2': { paquete: 'exo-2', peso: 700, estilo: 'Moderna' },
  Fredoka: { paquete: 'fredoka', peso: 700, estilo: 'Caricatura' },
  Bangers: { paquete: 'bangers', peso: 400, estilo: 'Cómic' },
  'Barlow Condensed': { paquete: 'barlow-condensed', peso: 500, estilo: 'Técnica estrecha' },
  Barlow: { paquete: 'barlow', peso: 500, estilo: 'Sobria' },
  'Cormorant Garamond': { paquete: 'cormorant-garamond', peso: 600, estilo: 'Cuento antiguo' },
  'Cinzel Decorative': { paquete: 'cinzel-decorative', peso: 700, estilo: 'Títulos épicos' },
  'Fira Sans': { paquete: 'fira-sans', peso: 500, cursiva: true, estilo: 'Aventura, en cursiva' },
  Anton: { paquete: 'anton', peso: 400, estilo: 'Titulares enormes' },
  'Caveat Brush': { paquete: 'caveat-brush', peso: 400, estilo: 'Escrita a mano' },
  'Shippori Mincho': { paquete: 'shippori-mincho', peso: 600, estilo: 'Japón clásico' },
  'Special Elite': { paquete: 'special-elite', peso: 400, estilo: 'Máquina de escribir' },
  'Press Start 2P': { paquete: 'press-start-2p', peso: 400, estilo: 'Pixel retro' },
};
export const TIPOS_ELEMENTO = ['panel', 'barra', 'texto', 'boton', 'icono', 'ranuras', 'pestanas', 'lista', 'detalle', 'anillo', 'maletin', 'atributos', 'adorno', 'corazones', 'orbe', 'minimapa', 'modelo', 'tablero', 'objetivos'];
export const ASPECTOS = ['normal', 'iconos', 'carrusel', 'vecinas'];
export const CASILLAS = ['caja', 'punto', 'nada', 'fila'];
export const SELECCIONES = ['brillo', 'esquinas', 'enso'];
export const TIPOS_IMAGEN = TIPOS_ELEMENTO.slice(0, 6); // Los que la IA puede reconocer en una captura
export const CON_LETRA = ['texto', 'boton', 'pestanas', 'lista', 'detalle', 'maletin', 'atributos', 'tablero', 'objetivos'];
/** hud: siempre visible. ventana: se abre con una tecla. seccion: contenido de una pestaña de una ventana. */
export const TIPOS_PANTALLA = ['hud', 'ventana', 'seccion'];
export const VISTAS = ['plana', '3d'];
export const LADOS = ['izquierda', 'centro', 'derecha'];
export const CONTENEDORES = ['ninguno', 'mochila', 'equipo', 'rapido', 'puestos'];
export const ACCIONES = ['ninguna', 'usar', 'soltar', 'cerrar', 'abrir', 'girar', 'ordenar'];
/** Qué se equipa en cada casilla de una rejilla «equipo», por orden. */
export const CASILLAS_EQUIPO = ['cabeza', 'torso', 'manos', 'piernas', 'pies', 'mano_derecha', 'mano_izquierda', 'accesorio', 'accesorio', 'accesorio'];
export const ANCLAS = {
  arriba_izquierda: [0, 0], arriba: [0.5, 0], arriba_derecha: [1, 0],
  izquierda: [0, 0.5], centro: [0.5, 0.5], derecha: [1, 0.5],
  abajo_izquierda: [0, 1], abajo: [0.5, 1], abajo_derecha: [1, 1],
};

/** Los archivos que añade el usuario se nombran «propio/…» y viven en la carpeta «recursos» de su proyecto. */
export const esPropio = (x) => /^propio\/[a-z0-9_]{1,64}\.(ttf|otf|png|jpg|webp|svg)$/.test(x);
export const archivoPropio = (x) => x.replace('propio/', 'propio_');
/** Familia, peso y cursiva de una letra incluida o propia. */
export const infoFuente = (f) => (FUENTES[f] ? { familia: f, peso: FUENTES[f].peso, cursiva: FUENTES[f].cursiva ? 'italic' : 'normal' } : { familia: archivoPropio(f).replace(/\W/g, '_'), peso: 400, cursiva: 'normal' });
const letraValida = z.string().refine((f) => Object.hasOwn(FUENTES, f) || (esPropio(f) && /\.(ttf|otf)$/.test(f)), 'letra desconocida');
const enumDe = (o) => z.enum(Array.isArray(o) ? o : Object.keys(o));
const color = z.string().regex(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
const colorOpcional = z.union([z.literal(''), color]).default('');
// Los id acaban en nombres de archivo: nada de barras ni puntos.
const tecla = z.string().regex(/^[A-Za-z0-9 ]{0,20}$/);
const id = z.string().regex(/^[a-z0-9_]{1,64}$/);

export const Modelo = z.object({
  base: enumDe(BASES),
  archivo: z.string().regex(/^[a-z0-9_]{1,64}\.glb$/).nullable(),
  guion: z.string().max(60000).nullable().default(null), // Guion de Bob del que salió `archivo`
  largo: z.number().min(0.3).max(3),
  ancho: z.number().min(0.3).max(3),
  grosor: z.number().min(0.3).max(3),
  colorPrincipal: color, colorSecundario: color, colorDetalle: color,
  metal: z.number().min(0).max(1),
  rugosidad: z.number().min(0).max(1),
  brillo: z.number().min(0).max(3),
});

export const Objeto = z.object({
  id, nombre: z.string().max(120), descripcion: z.string().max(1000),
  tipo: enumDe(TIPOS), ranura: enumDe(RANURAS), rareza: enumDe(RAREZAS),
  icono: z.string(), nivel: z.number().int().min(0), precio: z.number().int().min(0),
  peso: z.number().min(0), pila: z.number().int().min(1).max(9999),
  atributos: z.array(z.object({ clave: z.string().max(60), valor: z.number() })),
  modelo: Modelo,
  celdasAncho: z.number().int().min(1).max(8).default(1), celdasAlto: z.number().int().min(1).max(8).default(1), // Lo que ocupa en un maletín
  imagen: z.enum(['icono', 'modelo']).default('icono'), // Se ve como icono plano o como foto de su modelo 3D
  inicial: z.number().int().min(0).max(9999).default(0), // Cantidad que lleva el jugador al empezar
});

/** Acabado de cajas y letras, común a elementos y estilos. */
export const FORMAS = ['redonda', 'cortada'];
const acabado = {
  forma: enumDe(FORMAS).default('redonda'), // Esquinas
  sombra: z.number().min(0).max(60).default(0),
  relieve: z.number().min(0).max(30).default(0), // Canto inferior más grueso, como una tecla
  desenfoque: z.number().min(0).max(20).default(0), // Difumina el juego detrás de los paneles
  inclinado: z.number().min(-30).max(30).default(0), // Grados que se tumban las cajas
  contorno: z.number().min(0).max(12).default(0), // Borde de las letras, para leer sobre cualquier fondo
};

export const Elemento = z.object({
  id, tipo: enumDe(TIPOS_ELEMENTO), ancla: enumDe(ANCLAS),
  x: z.number(), y: z.number(), ancho: z.number().min(1), alto: z.number().min(1),
  texto: z.string().max(500), icono: z.string(), dato: z.string().max(80),
  fuente: letraValida, tamano: z.number().min(4).max(300),
  color, fondo: color, borde: color,
  grosorBorde: z.number().min(0).max(60), radio: z.number().min(0).max(999),
  valor: z.number().min(0).max(1),
  columnas: z.number().int().min(1).max(30), filas: z.number().int().min(1).max(30),
  separacion: z.number().min(0).max(100),
  contenedor: enumDe(CONTENEDORES).default('ninguno'),
  accion: enumDe(ACCIONES).default('ninguna'), destino: z.string().max(64).default(''),
  categoria: z.string().max(60).default(''),
  secciones: z.array(id).max(20).default([]),
  segmentos: z.number().int().min(1).max(40).default(1), grosor: z.number().min(1).max(200).default(14), // Barras y anillos
  aspecto: enumDe(ASPECTOS).default('normal'), // Pestañas
  tecla: tecla.default(''), // Botones
  figura: enumDe(FIGURAS).default('esquinas'), // Adornos
  arco: z.number().min(30).max(360).default(360), inicio: z.number().min(-360).max(360).default(0), // Anillos, en grados
  centrado: z.boolean().default(false), conAtributos: z.boolean().default(true), // Detalle
  casilla: enumDe(CASILLAS).default('caja'), escalonada: z.boolean().default(false), seleccionada: enumDe(SELECCIONES).default('brillo'), // Ranuras
  filtro: z.enum(['', ...TIPOS]).default(''), // Ranuras: solo objetos de este tipo
  alcance: z.number().min(1).max(20000).default(40), redondo: z.boolean().default(true), // Minimapa: cuánto mundo se ve
  textura: enumDe(TEXTURAS).default('ninguna'), // Botones, pestañas y ranuras
  desdeCentro: z.boolean().default(false), // Barras que crecen desde el medio
  acento: colorOpcional, // Pestaña activa, botón señalado, casilla elegida, hilos… Vacío: el del borde
  colorPuesto: color.default('#2980f2bf'), colorTecla: color.default('#dfe5e9e6'),
  imagen: z.string().refine((x) => x === '' || esPropio(x), 'imagen no válida').default(''), // Adornos con imagen propia
  teclaAntes: tecla.default(''), teclaDespues: tecla.default(''), // Pestañas. Vacío: Q y E, o Z y C si van dentro de otra sección
  gris: z.number().min(0).max(1).default(0), // Panel de cristal que quita color al juego
  ...acabado,
});

/** Entrada de historia, misión, documento o de cualquier categoría que invente el usuario. */
export const Ficha = z.object({
  id, categoria: z.string().min(1).max(60), titulo: z.string().max(160), texto: z.string().max(20000),
  objetivos: z.array(z.string().max(300)).max(50), inicial: z.boolean(),
  enlace: z.string().max(64).default(''), icono: z.string().default(''), // En un tablero: de qué ficha cuelga y qué foto lleva
});
/** Momentos de la interfaz que pueden sonar. */
export const EVENTOS_SONIDO = {
  tocar: 'Pulsar un botón', pasar: 'Pasar el ratón', abrir: 'Abrir una ventana', cerrar: 'Cerrar una ventana', pestana: 'Cambiar de sección',
  coger: 'Coger un objeto', soltar: 'Dejar un objeto', equipar: 'Equipar', usar: 'Usar', error: 'No se puede', aviso: 'Historia o misión nueva',
};
// Un nombre suelto es de la biblioteca de Lumbre; «propio/…» está en la carpeta del proyecto; vacío es silencio.
const sonido = z.string().regex(/^$|^(propio\/)?[A-Za-z0-9_]{1,64}\.(ogg|wav)$/).default('');
const Sonidos = z.object(Object.fromEntries(Object.keys(EVENTOS_SONIDO).map((k) => [k, sonido])));
export const Estilo = z.object({
  id, nombre: z.string().max(60), fuente: letraValida, texto: color, acento: color,
  fondo: color, casilla: color, borde: color, grosorBorde: z.number().min(0).max(60), radio: z.number().min(0).max(999),
  ...acabado, textura: enumDe(TEXTURAS).default('ninguna'), activo: colorOpcional, tecla: color.default('#dfe5e9e6'), puesto: color.default('#2980f2bf'),
  sonidos: Sonidos.default(() => Sonidos.parse({})),
});

export const Pantalla = z.object({
  id, nombre: z.string().max(120), ancho: z.number().int().min(64).max(7680), alto: z.number().int().min(64).max(4320),
  tipo: enumDe(TIPOS_PANTALLA).default('hud'), tecla: tecla.default(''), icono: z.string().default(''), pausa: z.boolean().default(false), estilo: z.string().max(64).default(''),
  // Solo ventanas: «3d» la muestra girada en el espacio, a un lado, en vez de pegada a la pantalla.
  vista: enumDe(VISTAS).default('plana'), lado: enumDe(LADOS).default('derecha'), escala: z.number().min(0.3).max(1.2).default(0.8),
  giro: z.number().min(-60).max(60).default(-20), inclinacion: z.number().min(-45).max(45).default(4), modelo3d: z.boolean().default(true),
  apagada: z.boolean().default(false), // HUD que espera a que tu juego lo encienda
  animacion: z.number().min(0).max(3).default(0.25), // Segundos que tarda en abrirse
  ocultar: z.number().min(0).max(60).default(0), // Solo HUD: segundos sin cambios hasta desvanecerse; 0 es nunca
  elementos: z.array(Elemento).max(400),
});

export const Proyecto = z.object({
  version: z.literal(1), nombre: z.string().min(1).max(120),
  objetos: z.array(Objeto), pantallas: z.array(Pantalla),
  rarezas: z.object(Object.fromEntries(Object.entries(RAREZAS).map(([k, c]) => [k, color.default(c)]))).default(() => ({ ...RAREZAS })),
  fichas: z.array(Ficha).default([]), estilos: z.array(Estilo).default([]),
}).superRefine((p, ctx) => {
  const unicos = (lista, ruta) => {
    const vistos = new Set();
    for (const { id: v } of lista) {
      if (vistos.has(v)) ctx.addIssue({ code: 'custom', message: `id repetido: ${v}`, path: ruta });
      vistos.add(v);
    }
  };
  unicos(p.objetos, ['objetos']);
  unicos(p.pantallas, ['pantallas']);
  unicos(p.fichas, ['fichas']);
  unicos(p.estilos, ['estilos']);
  p.pantallas.forEach((s, i) => unicos(s.elementos, ['pantallas', i, 'elementos']));
});

export function slug(texto, respaldo = 'elemento') {
  const s = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50).replace(/_+$/, '');
  return s || respaldo;
}
export function idLibre(texto, usados, respaldo) {
  const base = slug(texto, respaldo);
  let v = base;
  for (let n = 2; usados.has(v); n++) v = `${base}_${n}`;
  return v;
}

export const modeloNuevo = (base = 'ninguno') => ({
  base, archivo: null, guion: null, largo: 1, ancho: 1, grosor: 1,
  colorPrincipal: '#c4ccd6', colorSecundario: '#6b4630', colorDetalle: '#d9a441',
  metal: 0.85, rugosidad: 0.35, brillo: 0,
});
export const objetoNuevo = (usados = new Set(), cambios = {}) => {
  const nombre = cambios.nombre ?? 'Objeto nuevo';
  return {
    nombre, descripcion: '', tipo: 'arma', ranura: 'mano_derecha', rareza: 'comun', icono: 'broadsword',
    nivel: 1, precio: 10, peso: 1, pila: 1, atributos: [{ clave: 'ataque', valor: 10 }], modelo: modeloNuevo('espada'), inicial: 0, celdasAncho: 1, celdasAlto: 1, imagen: 'icono',
    ...cambios, id: idLibre(nombre, usados, 'objeto'),
  };
};
export const elementoNuevo = (tipo, usados = new Set(), cambios = {}) => ({
  tipo, ancla: 'arriba_izquierda', x: 100, y: 100,
  ...{
    panel: { ancho: 420, alto: 260 }, barra: { ancho: 360, alto: 30 }, texto: { ancho: 300, alto: 48 },
    boton: { ancho: 240, alto: 64 }, icono: { ancho: 72, alto: 72 }, ranuras: { ancho: 392, alto: 312 },
    pestanas: { ancho: 800, alto: 56 }, lista: { ancho: 900, alto: 480 }, detalle: { ancho: 420, alto: 300 }, anillo: { ancho: 140, alto: 140 }, maletin: { ancho: 792, alto: 504 }, atributos: { ancho: 420, alto: 190 }, adorno: { ancho: 600, alto: 300 }, corazones: { ancho: 400, alto: 40 }, orbe: { ancho: 130, alto: 130 }, minimapa: { ancho: 240, alto: 240 }, modelo: { ancho: 500, alto: 500 }, tablero: { ancho: 1400, alto: 800 }, objetivos: { ancho: 420, alto: 220 },
  }[tipo],
  texto: tipo === 'texto' ? 'Texto' : tipo === 'boton' ? 'Botón' : '', icono: ['icono', 'corazones'].includes(tipo) ? 'hearts' : '', dato: '',
  fuente: 'Cinzel', tamano: 28, color: ['barra', 'anillo', 'corazones'].includes(tipo) ? '#c8423b' : '#f3ead9', fondo: '#17191fe6', borde: '#8c6d3f',
  grosorBorde: ['texto', 'icono'].includes(tipo) ? 0 : 2, radio: 6, valor: 0.75, columnas: 5, filas: 4, separacion: 8,
  contenedor: tipo === 'ranuras' ? 'mochila' : 'ninguno', accion: 'ninguna', destino: '', categoria: '', secciones: [],
  forma: 'redonda', sombra: 0, relieve: 0, desenfoque: 0, contorno: 0, inclinado: 0, segmentos: 1, grosor: 14,
  aspecto: 'normal', tecla: '', figura: 'esquinas', arco: 360, inicio: 0, centrado: false, conAtributos: true, gris: 0,
  casilla: 'caja', escalonada: false, seleccionada: 'brillo', filtro: '', alcance: 40, redondo: true,
  textura: 'ninguna', desdeCentro: false, acento: '', colorPuesto: '#2980f2bf', colorTecla: '#dfe5e9e6', imagen: '', teclaAntes: '', teclaDespues: '',
  ...cambios, id: idLibre(cambios.id ?? tipo, usados),
});

/** Ajusta números y colores aproximados (los que da la IA) a los límites del esquema. */
const acotar = (v, min, max) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
export const colorSeguro = (c, respaldo) => {
  const s = String(c).trim();
  if (/^#[0-9a-f]{3}$/i.test(s)) return '#' + [...s.slice(1)].map((x) => x + x).join('');
  return color.safeParse(s).success ? s.toLowerCase() : respaldo;
};

/** Pasa la respuesta de la IA (coordenadas en píxeles de la imagen enviada) a una pantalla válida. */
export function pantallaDesdeIA(ia, imagen, lienzo, icono, idPantalla) {
  const escala = Math.min(lienzo.ancho / imagen.ancho, lienzo.alto / imagen.alto);
  const dx = (lienzo.ancho - imagen.ancho * escala) / 2, dy = (lienzo.alto - imagen.alto * escala) / 2;
  const usados = new Set();
  const elementos = ia.elementos.slice(0, 400).map((e) => {
    const el = elementoNuevo(e.tipo, usados, {
      id: e.nombre, ancla: e.ancla,
      x: Math.round(e.x * escala + dx), y: Math.round(e.y * escala + dy),
      ancho: Math.max(1, Math.round(e.ancho * escala)), alto: Math.max(1, Math.round(e.alto * escala)),
      texto: e.texto.slice(0, 500), dato: e.dato.slice(0, 80), fuente: e.fuente,
      icono: e.icono ? icono(e.icono) : '',
      tamano: Math.round(acotar(e.tamano * escala, 4, 300)),
      color: colorSeguro(e.color, '#ffffff'), fondo: colorSeguro(e.fondo, '#00000000'), borde: colorSeguro(e.borde, '#00000000'),
      grosorBorde: Math.round(acotar(e.grosorBorde * escala, 0, 60)), radio: Math.round(acotar(e.radio * escala, 0, 999)),
      valor: acotar(e.valor, 0, 1),
      columnas: Math.round(acotar(e.columnas, 1, 30)), filas: Math.round(acotar(e.filas, 1, 30)),
      separacion: Math.round(acotar(e.separacion * escala, 0, 100)),
    });
    usados.add(el.id);
    return el;
  });
  return Pantalla.parse({ id: idPantalla, nombre: ia.nombre.slice(0, 120) || 'Pantalla de IA', ancho: lienzo.ancho, alto: lienzo.alto, elementos });
}

export function objetoDesdeIA(ia, usados, icono) {
  const m = ia.modelo;
  const nombre = ia.nombre.slice(0, 120) || 'Objeto de IA';
  return Objeto.parse({
    inicial: 0, celdasAncho: 1, celdasAlto: 1, imagen: 'icono',
    id: idLibre(nombre, usados, 'objeto'), nombre, descripcion: ia.descripcion.slice(0, 1000),
    tipo: ia.tipo, ranura: ia.ranura, rareza: ia.rareza, icono: icono(ia.icono),
    nivel: Math.round(acotar(ia.nivel, 0, 1e6)), precio: Math.round(acotar(ia.precio, 0, 1e9)),
    peso: acotar(ia.peso, 0, 1e6), pila: Math.round(acotar(ia.pila, 1, 9999)),
    atributos: ia.atributos.map((a) => ({ clave: slug(a.clave, 'atributo'), valor: Number.isFinite(a.valor) ? a.valor : 0 })),
    modelo: {
      base: m.base, archivo: null,
      largo: acotar(m.largo, 0.3, 3), ancho: acotar(m.ancho, 0.3, 3), grosor: acotar(m.grosor, 0.3, 3),
      colorPrincipal: colorSeguro(m.colorPrincipal, '#c4ccd6').slice(0, 7),
      colorSecundario: colorSeguro(m.colorSecundario, '#6b4630').slice(0, 7),
      colorDetalle: colorSeguro(m.colorDetalle, '#d9a441').slice(0, 7),
      metal: acotar(m.metal, 0, 1), rugosidad: acotar(m.rugosidad, 0, 1), brillo: acotar(m.brillo, 0, 3),
    },
  });
}

/** Tamaño de celda de una rejilla de inventario (cuadrada, centrada en su caja). */
export function rejilla(e) {
  const lado = Math.max(1, Math.floor(Math.min(
    (e.ancho - e.separacion * (e.columnas - 1)) / e.columnas,
    (e.alto - e.separacion * (e.filas - 1)) / e.filas,
  )));
  if (e.casilla === 'fila') return { lado, an: Math.floor((e.ancho - e.separacion * (e.columnas - 1)) / e.columnas), al: Math.floor((e.alto - e.separacion * (e.filas - 1)) / e.filas), dx: 0, dy: 0 };
  return {
    lado, an: lado, al: lado,
    dx: Math.floor((e.ancho - lado * e.columnas - e.separacion * (e.columnas - 1)) / 2),
    dy: Math.floor((e.alto - lado * e.filas - e.separacion * (e.filas - 1)) / 2),
  };
}

/** Rectángulo que ocupa lo dibujado en una pantalla. */
export function zona(s) {
  if (!s.elementos.length) return { x: 0, y: 0, ancho: s.ancho, alto: s.alto };
  const x = Math.min(...s.elementos.map((e) => e.x)), y = Math.min(...s.elementos.map((e) => e.y));
  return { x, y, ancho: Math.max(...s.elementos.map((e) => e.x + e.ancho)) - x, alto: Math.max(...s.elementos.map((e) => e.y + e.alto)) - y };
}
const luz = (hex) => [1, 3, 5].reduce((t, i, k) => t + (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2 * [0.2126, 0.7152, 0.0722][k], 0);
/** El color pedido si se lee sobre ese fondo; si no, blanco o negro. */
export function colorLegible(color, fondo) {
  const a = luz(color), b = luz(fondo);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3 ? color : b > 0.2 ? '#14161c' : '#ffffff';
}
/** Letra sobre una pestaña o botón activos, cuyo fondo es el color del borde. El contorno ya basta para leerla. */
export const activo = (e) => e.acento || e.borde;
export const colorActivo = (e) => (e.contorno ? e.color : colorLegible(e.color, activo(e)));
/** Contorno que contrasta con un color de letra. */
export function colorContorno(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 128 ? '#14161ccc' : '#ffffffcc';
}

/** Busca un icono por nombre exacto o por palabras parecidas. */
export function buscarIcono(texto, nombres, respaldo = 'perspective-dice-six-faces-random') {
  const conjunto = nombres instanceof Set ? nombres : new Set(nombres);
  const palabras = slug(texto).split('_');
  const exacto = palabras.join('-');
  if (conjunto.has(exacto)) return exacto;
  let mejor = respaldo, puntos = 0;
  for (const n of conjunto) {
    const partes = n.split('-');
    const p = palabras.filter((w) => partes.includes(w)).length * 10 - partes.length;
    if (p > puntos) { puntos = p; mejor = n; }
  }
  return mejor;
}
