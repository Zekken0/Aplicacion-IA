// Generador de casas: la misma semilla y las mismas opciones dan siempre la misma casa.
import { OBRAS as OBRAS_ARTE, VISTE_MARCO } from './arte.js';
import { ponInterruptores } from './interruptores.js';
import { esLampara } from './luces.js';
import { shape, terrain } from './relieve.js';
import { DEF, normalizeItem, itemSize } from './catalog.js';
import { FLOOR } from './materials.js';
import { clampToRoom, halfExtent, overlaps, settle, wallLength, findSpot, normalizeRoom, STYLES, collisions, hang, wallOf, alongWall } from './room.js';
import { normalizeProject, settleAll } from './project.js';
import { ponEscalera, transitable } from './paso.js';
import { vestida } from './escaleras.js';
import { connect, neighbours, yardSpot, viewRoom, hitsHouse, normalizeHouse, fitPlot, levels, despeja, DECOS, ZONES } from './house.js';

const TITULOS_ARTE = OBRAS_ARTE.map(o => o[0]);
const c = (id, color) => color ? { id, color } : { id }, V = '#6b4a32';
const ROPA = { Salón: ['hogar', 'sofa', 'mesacentro+', 'estanteria', 'lampara', 'planta'], Cocina: ['nevera', 'cocina', 'fregadero', 'mesa+'], Dormitorio: ['cama', 'mesilla', 'armario', 'alfombra+'], Taller: ['escritorio', 'sillaoficina', 'estanteria'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['zapatero', 'planta'], Garaje: ['estanteria', 'cajon'] };
const SUELO = c('cesped', '#77773f'), POCO = { Salón: ['hogar', 'silla', 'cajon'], Cocina: ['cocina', 'mesalarga+', 'barril'], Dormitorio: ['cama', 'cofre'], Taller: ['cajon', 'estanteria'], Baño: ['banera', 'inodoro'], Vestíbulo: ['cajon'] }, OBRA = { Salón: ['ladrillos', 'escaleramano'], Cocina: ['sacos'], Dormitorio: ['sacos'], Taller: ['ladrillos', 'sacos'], Baño: ['sacos'] };
/** Cada estilo: tejado, materiales y adornos (`house`), carpintería, interior, mobiliario y jardín. */
export const EPOCAS = {
  Medieval: {
    wear: { edad: 1, musgo: 1, dentro: true },
    house: { roof: { tipo: 'Dos aguas', pitch: 50, alero: .45, bajo: 'Tejado' }, deco: { tipo: DECOS[1], zona: ZONES[1] }, ground: 'Tierra', fence: { tipo: 'Troncos', h: 1.05 }, m: { fachada: c('estuco', '#e8dabb'), bajo: c('piedra', '#a89f90'), zocalo: c('piedra', '#8b8478'), marcos: c('nogal', '#4a3425'), adorno: c('nogal', '#4a3425'), terreno: c('cesped', '#7d9450') } },
    alt: [{ tejado: c('teja', '#8f4a36') }, { tejado: c('pizarra', '#5b5a58') }, { tejado: c('paja') }, { tejado: c('teja', '#6e4636'), fachada: c('estuco', '#d8c39a') }, { tejado: c('pizarra', '#4a4643'), fachada: c('estuco', '#efe6d2') }],
    win: ['Emplomada', 'Cuarterones'], door: ['Tablones', 1.15], inner: 'Tablones', ww: 1, h: 2.5, wall: ['#e6d9bf', '#dccbaa', '#e9dfca'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: { Salón: ['hogar', 'mesalarga+', 'bancotosco', 'barril', 'cofre', 'estandarte', 'antorcha', 'candelabro'], Cocina: ['hornopan', 'pilapiedra', 'mesalarga+', 'barraollas', 'barril', 'barril', 'cajon', 'antorcha'], Dormitorio: ['camadosel', 'cofre', 'silla', 'antorcha', 'estandarte'], Taller: ['mesalarga', 'bancotosco', 'cajon', 'cajon', 'barril', 'paja', 'antorcha'], Baño: ['tinamadera', 'letrina', 'palanganero', 'cubomadera', 'antorcha'], Vestíbulo: ['cofre', 'antorcha'] },
    yard: ['pozo', 'carro', 'barril', 'barril', 'cajon', 'paja', 'paja', 'letrero', 'huerto'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('piedra') }], path: c('piedra', '#8f887b'),
  },
  Rústico: {
    wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 38, alero: .6, bajo: 'Tejado' }, deco: { tipo: DECOS[3], zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Estacas', h: .95 }, m: { fachada: c('tablilla', '#94683f'), zocalo: c('piedra'), marcos: c('pino', '#caa471'), adorno: c('nogal', '#93663f'), valla: c('pino', '#a87d50'), postes: c('pino', '#a87d50') } },
    alt: [{ tejado: c('pizarra', '#4f5a55') }, { tejado: c('teja', '#8c4a38') }, { tejado: c('tablilla', '#5d5145') }], win: ['Cuarterones', 'Normal'], door: ['Tablones', 1.05], inner: 'Interior', ww: 1.3, h: 2.5, shutters: ['#5b7a5a', '#7b3a2e', '#40606e'], wall: ['#d8b98f', '#e9dcc0', '#cfa77b'], floor: ['roble', 'nogal'], wood: c('pino'),
    rooms: { Salón: ['hogar', 'sofa', 'mesacentro+', 'estanteria', 'lampara', 'planta'], Cocina: ['nevera', 'cocina', 'fregadero', 'mesalarga+', 'barril'], Dormitorio: ['cama', 'mesilla', 'armario', 'alfombra+'], Taller: ['escritorio', 'estanteria', 'cajon', 'cofre'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['zapatero', 'planta'] },
    yard: ['bancojardin', 'huerto', 'rocas', 'mesapicnic', 'casetaperro'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('hormigon') }], path: c('piedra'),
  },
  Moderno: {
    house: { roof: { tipo: 'Plano', bajo: 'Terraza' }, deco: { tipo: DECOS[0] }, ground: 'Césped', fence: { tipo: 'Listones', h: 1.3 }, m: { fachada: c('estuco', '#f1efe9'), zocalo: c('hormigon'), marcos: c('negro'), valla: c('nogal'), postes: c('negro') } },
    alt: [{ bajo: c('tablilla', '#9a6b45') }, { bajo: c('hormigon') }, { bajo: c('piedra', '#8d8a86') }, { bajo: c('ladrillo', '#8c4f3b') }], win: ['Ventanal', 'Ventanal', 'Franja'], door: ['Principal', 1.2, '#2e3234'], inner: 'Interior', ww: 2.4, h: 2.8, wall: ['#f0ede6', '#e4e2dc', '#dfe3e0'], floor: ['roble', 'hormigon'],
    rooms: { Salón: ['muebletv', 'sofa', 'mesacentro+', 'estanteria', 'lampara', 'planta'], Cocina: ['nevera', 'cocina', 'fregadero', 'isla+'], Dormitorio: ['cama', 'mesilla', 'armario', 'alfombra+'], Taller: ['escritorio', 'sillaoficina', 'estanteria'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['zapatero', 'planta'] },
    yard: ['piscina', 'tumbona', 'tumbona', 'macetero', 'macetero'], chimney: ['panelsolar', null], path: c('hormigon', '#c9c6bf'),
  },
  Futurista: {
    house: { roof: { tipo: 'Plano', bajo: 'Terraza' }, deco: { tipo: DECOS[4], zona: ZONES[0] }, ground: 'Grava', fence: { tipo: 'Ninguna' }, m: { fachada: c('panel', '#e3e9ed'), zocalo: c('panel', '#39434c'), marcos: c('panel', '#39434c'), terreno: c('hormigon', '#8f989d') } },
    alt: [{ adorno: c('neon') }, { adorno: c('neon', '#ff4fc3'), fachada: c('panel', '#4a525c') }, { adorno: c('neon', '#5dffb0'), bajo: c('panel', '#59636c') }, { adorno: c('neon', '#ffb13d'), fachada: c('panel', '#d8d2c6') }], win: ['Franja', 'Ventanal'], door: ['Compuerta', 1.6], inner: 'Compuerta', ww: 2.6, h: 2.8, wall: ['#e8eef2', '#dbe4ea', '#cfd8de'], floor: ['hormigon', 'baldosa'],
    rooms: { Salón: ['mesaflotante+', 'sillonnucleo', 'sillonnucleo', 'panelpared', 'columnaluz', 'columnaluz'], Cocina: ['nevera', 'cocina', 'fregadero', 'mesaflotante+', 'columnaluz'], Dormitorio: ['capsula', 'contenedorcarga', 'panelpared', 'columnaluz'], Taller: ['consola', 'consola', 'sillonnucleo', 'contenedorcarga', 'panelpared'], Baño: ['inodoro', 'lavabo', 'columnaluz'], Vestíbulo: ['columnaluz', 'panelpared'] },
    yard: ['plataforma', 'generador', 'parabolica', 'columnaluz', 'columnaluz', 'contenedorcarga', 'contenedorcarga', 'modulo'], chimney: ['antena', null], path: c('panel', '#59636c'),
  },
  // Casas de montaña: las de Nueva Zelanda, las del norte de Europa y las de piedra y pizarra.
  'Neozelandesa moderna': {
    grupo: 'Montaña', titulo: 'neozelandesa moderna', plantas: 1, garaje: '#8b9296', relieve: 'Ondulado',
    house: { roof: { tipo: 'Dos aguas', pitch: 24, alero: .55, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Césped', fence: { tipo: 'Listones', h: .9 }, m: { tejado: c('chapa', '#8f979a'), zocalo: c('hormigon'), marcos: c('negro'), valla: c('nogal', '#8a5a3a'), postes: c('negro') } },
    alt: [{ fachada: c('tablavertical', '#b57441') }, { fachada: c('tablavertical', '#eceeed') }, { fachada: c('tablavertical', '#6f787b') }], win: ['Normal', 'Ventanal'], door: ['Pivotante', 1.2, '#33393c'], inner: 'Interior', ww: 1.7, h: 2.6, wall: ['#f0ede6', '#e6e2da'], floor: ['roble', 'baldosa'],
    rooms: ROPA, yard: ['tarima', 'macetero', 'macetero', 'bancojardin', 'flores', 'buzonpie'], chimney: ['panelsolar', null], path: c('hormigon', '#c2c2bd'),
  },
  'Refugio con terraza': {
    grupo: 'Montaña', titulo: 'refugio con terraza', plantas: 2, frente: 'tarima', relieve: 'Colinas',
    house: { roof: { tipo: 'Dos aguas', pitch: 26, alero: .8, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Césped', fence: { tipo: 'Troncos', h: .9 }, m: { fachada: c('tablilla', '#5b4a40'), bajo: c('piedra', '#8f867a'), tejado: c('chapa', '#4a4f52'), zocalo: c('piedra'), marcos: c('negro'), valla: c('nogal'), postes: c('nogal') } },
    alt: [{}, { fachada: c('tablilla', '#3f3a38') }, { fachada: c('tablilla', '#7a5a42') }], win: ['Ventanal', 'Panorámica', 'Normal'], door: ['Acero y vidrio', 1.4], inner: 'Interior', ww: 2.2, h: 2.6, wall: ['#e9dcc6', '#ded3c2'], floor: ['roble', 'nogal'], wood: c('roble'),
    rooms: ROPA, yard: ['tumbona', 'tumbona', 'mesapicnic', 'rocas', 'rocas'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('hormigon') }], path: c('piedra'),
  },
  'Casa de campo blanca': {
    grupo: 'Montaña', titulo: 'casa de campo blanca', plantas: 2, frente: 'porche', relieve: 'Ondulado',
    house: { roof: { tipo: 'Dos aguas', pitch: 48, alero: .4, bajo: 'Tejado' }, deco: { tipo: 'Molduras caladas', zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Estacas', h: .9 }, m: { fachada: c('tablavertical', '#f2f3f0'), tejado: c('chapa', '#c9cecd'), zocalo: c('piedra', '#8d8a84'), marcos: c('laca', '#ffffff'), adorno: c('laca', '#39424d'), valla: c('laca', '#ffffff'), postes: c('laca', '#ffffff') } },
    alt: [{}, { tejado: c('chapa', '#7d3a33') }, { fachada: c('tablavertical', '#e6dfc9'), tejado: c('chapa', '#5f6f66') }], win: ['Guillotina', 'Guillotina', 'Con frontón'], door: ['Vidriera', 1], inner: 'Interior', ww: .95, h: 2.7, wall: ['#f1ece0', '#e4e8e0', '#eadfd0'], floor: ['roble', 'baldosa'],
    rooms: ROPA, yard: ['bancojardin', 'flores', 'flores', 'huerto', 'columpio'], chimney: ['chimeneatejado', { cuerpo: c('ladrillo') }], path: c('piedra', '#b3aca0'),
  },
  'Casa roja del norte': {
    grupo: 'Montaña', titulo: 'casa roja del norte', plantas: 2, frente: 'tarima', relieve: 'Colinas',
    house: { roof: { tipo: 'Dos aguas', pitch: 42, alero: .45, bajo: 'Tejado' }, deco: { tipo: 'Molduras', zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablavertical', '#a3271f'), tejado: c('pizarra', '#4d5358'), zocalo: c('hormigon', '#8b8a86'), marcos: c('laca', '#ffffff'), adorno: c('laca', '#ffffff') } },
    alt: [{}, { fachada: c('tablavertical', '#8c2f22'), tejado: c('chapa', '#3f4447') }, { fachada: c('tablavertical', '#c98a2b') }, { fachada: c('tablavertical', '#35566b') }], win: ['Cuarterones'], door: ['Principal', 1, '#f2f1ec'], inner: 'Interior', ww: 1.15, h: 2.5, wall: ['#f3efe6', '#dfe5e4'], floor: ['roble'], wood: c('pino'),
    rooms: ROPA, yard: ['rocas', 'rocas', 'bancojardin', 'flores'], chimney: ['chimeneatejado', { cuerpo: c('negro'), remate: c('negro'), tubo: c('acero') }], path: c('piedra'),
  },
  'Cabaña con tejado de hierba': {
    grupo: 'Montaña', titulo: 'cabaña con tejado de hierba', plantas: 1, tam: 'Pequeña', relieve: 'Colinas', wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 32, alero: .5, bajo: 'Tejado' }, deco: { tipo: 'Molduras', zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Ninguna' }, m: { tejado: c('cesped', '#8c9a4a'), zocalo: c('piedra', '#8b8478'), marcos: c('laca', '#ffffff') } },
    alt: [{ fachada: c('tablavertical', '#9b2b22'), adorno: c('laca', '#ffffff') }, { fachada: c('tablilla', '#b7772f'), adorno: c('nogal', '#4a3b2a'), marcos: c('nogal', '#5d4a34') }, { fachada: c('tablilla', '#8a5a34'), adorno: c('nogal', '#3f3124') }], win: ['Cuarterones'], door: ['Tablones', 1, '#8a5428'], inner: 'Tablones', ww: 1.05, h: 2.4, wall: ['#e2cda6', '#efe8d8'], floor: ['roble', 'nogal'], wood: c('pino'),
    rooms: { Salón: ['hogar', 'bancotosco', 'mesalarga+', 'estanteria'], Cocina: ['cocina', 'fregadero', 'mesalarga+', 'barril'], Dormitorio: ['cama', 'cofre', 'silla'], Taller: ['mesalarga', 'cajon', 'barril'], Baño: ['banera', 'inodoro', 'lavabo'], Vestíbulo: ['cofre'] },
    yard: ['rocas', 'rocas', 'rocas', 'bancojardin', 'barril'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('piedra') }], path: c('piedra', '#8f887b'),
  },
  'Piedra y pizarra': {
    grupo: 'Montaña', titulo: 'casa de piedra y pizarra', plantas: 2, relieve: 'Ladera', wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Cuatro aguas', pitch: 32, alero: .35, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Césped', fence: { tipo: 'Muro de piedra', h: .9 }, m: { fachada: c('piedra', '#b39a76'), tejado: c('pizarra', '#4a505c'), zocalo: c('piedra', '#8b7f6c'), marcos: c('nogal', '#8a4a26'), valla: c('piedra', '#8b8478') } },
    alt: [{}, { fachada: c('piedra', '#9c9082') }, { fachada: c('piedra', '#a88a62') }], win: ['Cuarterones', 'Normal'], door: ['Tablones', 1.1, '#5e2f1c'], inner: 'Tablones', ww: .95, h: 2.5, wall: ['#ece3d0', '#dccfb6'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: ROPA, yard: ['bancojardin', 'huerto', 'barril', 'farola', 'macetero'], chimney: ['chimeneatejado', { cuerpo: c('piedra', '#a08a6a'), remate: c('pizarra') }], path: c('piedra', '#8f887b'),
  },
  'Chalet alpino': {
    grupo: 'Montaña', titulo: 'chalet alpino', plantas: 2, frontal: true, relieve: 'Ladera',
    house: { roof: { tipo: 'Dos aguas', pitch: 27, alero: 1.1, bajo: 'Tejado' }, deco: { tipo: 'Molduras caladas', zona: ZONES[1], hastial: 'Con ventana', balcon: true }, ground: 'Césped', fence: { tipo: 'Troncos', h: .85 }, m: { fachada: c('tablilla', '#9a6234'), bajo: c('estuco', '#f3eee2'), tejado: c('tablilla', '#6b5c4d'), zocalo: c('piedra', '#8d8a84'), marcos: c('nogal', '#6b4227'), adorno: c('nogal', '#6b4227'), valla: c('pino', '#a87d50'), postes: c('pino', '#a87d50') } },
    alt: [{}, { fachada: c('tablilla', '#6f4526') }, { fachada: c('tablilla', '#b57f45'), tejado: c('pizarra', '#565c62') }], win: ['Cuarterones'], door: ['Tablones', 1.15, '#6b3f22'], inner: 'Tablones', shutters: ['#3f6b45', '#8a2f26', '#6b4227'], ww: 1.1, h: 2.5, wall: ['#ecd9b4', '#f1e8d6'], floor: ['roble', 'nogal'], wood: c('pino'),
    rooms: ROPA, yard: ['lenera', 'mesapicnic', 'flores', 'flores', 'bancojardin', 'rocas'], chimney: ['chimeneatejado', { cuerpo: c('estuco', '#efe8da'), remate: c('piedra') }], path: c('piedra', '#a29a8c'),
  },
  'Refugio de alta montaña': {
    grupo: 'Montaña', titulo: 'refugio de alta montaña', plantas: 2, tam: 'Pequeña', relieve: 'Colinas', wear: { edad: 1, musgo: 0, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 45, alero: .35, bajo: 'Tejado' }, deco: { tipo: DECOS[2], zona: ZONES[0], hastial: 'Con ventana' }, ground: 'Césped', fence: { tipo: 'Ninguna' }, m: { fachada: c('piedra', '#9a948b'), tejado: c('chapa', '#9b3328'), zocalo: c('piedra', '#7d7870'), marcos: c('laca', '#ffffff'), adorno: c('piedra', '#c4bcab'), terreno: c('cesped', '#8b9660') } },
    alt: [{}, { tejado: c('chapa', '#43505a') }, { fachada: c('piedra', '#a89a86') }], win: ['Cuarterones'], door: ['Tablones', 1.05, '#8a2f26'], inner: 'Tablones', shutters: ['#9b2f26', '#2f5a7a', '#c9a13a'], ww: .85, h: 2.4, wall: ['#e2cda6', '#ece3d0'], floor: ['nogal', 'roble'], wood: c('pino'),
    rooms: { ...ROPA, Salón: ['hogar', 'mesalarga+', 'bancotosco', 'bancotosco', 'estanteria'], Dormitorio: ['cama', 'cama', 'cofre', 'silla'] }, yard: ['lenera', 'rocas', 'rocas', 'rocas', 'hoguera', 'mesapicnic'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('piedra') }], path: c('piedra', '#8f887b'),
  },
  'Casa negra nórdica': {
    grupo: 'Montaña', titulo: 'casa negra nórdica', plantas: 2, frente: 'tarima', frontal: true, relieve: 'Ondulado',
    house: { roof: { tipo: 'Dos aguas', pitch: 42, alero: .12, bajo: 'Tejado' }, deco: { tipo: DECOS[0], hastial: 'Acristalado' }, ground: 'Césped', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablavertical', '#2f3234'), tejado: c('chapa', '#2b2f32'), zocalo: c('hormigon'), marcos: c('negro') } },
    alt: [{}, { fachada: c('tablavertical', '#3b3732') }, { bajo: c('tablavertical', '#b98a58') }], win: ['Ventanal', 'Panorámica'], door: ['Pivotante', 1.2, '#b98a58'], inner: 'Interior', ww: 2, h: 2.6, wall: ['#f3f0ea', '#e8e3da'], floor: ['roble', 'hormigon'], wood: c('roble'),
    rooms: ROPA, yard: ['tumbona', 'tumbona', 'hoguera', 'rocas', 'lenera'], chimney: ['chimeneatejado', { cuerpo: c('negro'), remate: c('negro'), tubo: c('acero') }], path: c('hormigon', '#aeb0ac'),
  },
  // Casas de bosque.
  'Cabaña de troncos': {
    grupo: 'Bosque', titulo: 'cabaña de troncos', plantas: 1, frente: 'porche', relieve: 'Ondulado', wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 36, alero: .7, bajo: 'Tejado' }, deco: { tipo: DECOS[3], zona: ZONES[0], hastial: 'Con ventana' }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablilla', '#8a5c36'), tejado: c('tablilla', '#5b5042'), zocalo: c('piedra', '#8b8478'), marcos: c('pino', '#caa471'), adorno: c('nogal', '#94633c'), terreno: SUELO } },
    alt: [{}, { adorno: c('nogal', '#7a4e30'), tejado: c('chapa', '#4d5a4c') }, { adorno: c('nogal', '#a5774c') }], win: ['Cuarterones'], door: ['Tablones', 1.05, '#5e3a22'], inner: 'Tablones', ww: 1.1, h: 2.5, wall: ['#cfa77b', '#d8b98f'], floor: ['nogal', 'roble'], wood: c('pino'),
    rooms: ROPA, yard: ['lenera', 'hoguera', 'tocon', 'tocon', 'troncocaido', 'setas', 'rocas', 'bancojardin'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('piedra') }], path: c('piedra', '#8f887b'),
  },
  'Cabaña en A': {
    grupo: 'Bosque', titulo: 'cabaña en A', plantas: 1, tam: 'Pequeña', frente: 'tarima', frontal: true, relieve: 'Ondulado',
    house: { roof: { tipo: 'Dos aguas', pitch: 58, alero: 1.15, bajo: 'Tejado' }, deco: { tipo: DECOS[0], hastial: 'Acristalado' }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablavertical', '#8c5a34'), tejado: c('chapa', '#3f4a45'), zocalo: c('piedra', '#8b8478'), marcos: c('negro'), terreno: SUELO } },
    alt: [{}, { tejado: c('tablilla', '#54483c') }, { fachada: c('tablavertical', '#3a3632'), tejado: c('chapa', '#2f3436') }], win: ['Normal', 'Ventanal'], door: ['Vidriera', 1.05, '#33393c'], inner: 'Interior', ww: 1.5, h: 2.5, wall: ['#d9b98c', '#e9dcc6'], floor: ['roble', 'nogal'], wood: c('pino'),
    rooms: ROPA, yard: ['hoguera', 'tocon', 'tocon', 'lenera', 'troncocaido', 'setas', 'tumbona'], chimney: ['chimeneatejado', { cuerpo: c('negro'), remate: c('negro'), tubo: c('acero') }], path: c('piedra', '#8f887b'),
  },
  'Casita de cuento': {
    grupo: 'Bosque', titulo: 'casita de cuento', plantas: 2, tam: 'Pequeña', relieve: 'Colinas', wear: { edad: 1, musgo: 2, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 55, alero: .6, bajo: 'Tejado' }, deco: { tipo: DECOS[1], zona: ZONES[1], hastial: 'Con ventana' }, ground: 'Césped', fence: { tipo: 'Estacas', h: .8 }, m: { fachada: c('estuco', '#efe0bd'), bajo: c('piedra', '#a89a86'), tejado: c('paja'), zocalo: c('piedra', '#8b8478'), marcos: c('nogal', '#5d4028'), adorno: c('nogal', '#5d4028'), valla: c('pino', '#a87d50'), postes: c('pino', '#a87d50') } },
    alt: [{}, { fachada: c('estuco', '#f2d9c2'), tejado: c('tablilla', '#6b4a35') }, { fachada: c('estuco', '#dfe3c6') }], win: ['Redonda', 'Emplomada', 'En arco'], door: ['En arco', 1.1, '#3f6b45'], inner: 'Tablones', ww: 1, h: 2.4, wall: ['#f0dfba', '#e6d9bf'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: ROPA, yard: ['pozo', 'flores', 'flores', 'setas', 'setas', 'setas', 'tocon', 'huerto', 'farola'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('ladrillo') }], path: c('piedra', '#a29a8c'),
  },
  'Casa del guardabosques': {
    grupo: 'Bosque', titulo: 'casa del guardabosques', plantas: 2, frente: 'porche', relieve: 'Ondulado', wear: { edad: 1, musgo: 1, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 38, alero: .6, bajo: 'Tejado' }, deco: { tipo: 'Molduras', zona: ZONES[1], hastial: 'Con ventana' }, ground: 'Tierra', fence: { tipo: 'Troncos', h: .95 }, m: { fachada: c('tablilla', '#4d6146'), bajo: c('piedra', '#8f867a'), tejado: c('tablilla', '#574a3d'), zocalo: c('piedra'), marcos: c('laca', '#e9dfca'), adorno: c('laca', '#e9dfca'), terreno: SUELO, valla: c('pino', '#8a6a48'), postes: c('pino', '#8a6a48') } },
    alt: [{}, { fachada: c('tablilla', '#6b5238') }, { fachada: c('tablilla', '#3f5560') }], win: ['Guillotina', 'Cuarterones'], door: ['Principal', 1.05, '#7b3a2e'], inner: 'Interior', ww: 1.05, h: 2.5, wall: ['#e9dcc0', '#dfe0cf'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: ROPA, yard: ['lenera', 'letrero', 'troncocaido', 'tocon', 'barril', 'mesapicnic', 'casetaperro'], chimney: ['chimeneatejado', { cuerpo: c('piedra'), remate: c('hormigon') }], path: c('piedra', '#8f887b'),
  },
  'Casa moderna del bosque': {
    grupo: 'Bosque', titulo: 'casa moderna del bosque', plantas: 1, tam: 'Mediana', frente: 'tarima', relieve: 'Ondulado',
    house: { roof: { tipo: 'Un agua', pitch: 12, alero: .9, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablavertical', '#7a5236'), tejado: c('chapa', '#3a3f41'), zocalo: c('hormigon'), marcos: c('negro'), terreno: SUELO } },
    alt: [{}, { fachada: c('tablavertical', '#3a3834') }, { fachada: c('hormigon', '#a9a69e') }], win: ['Panorámica', 'Ventanal'], door: ['Pivotante', 1.25, '#2e3234'], inner: 'Interior', ww: 2.8, h: 2.8, wall: ['#efeae0', '#d9b98c'], floor: ['roble', 'hormigon'], wood: c('roble'),
    rooms: ROPA, yard: ['hoguera', 'tumbona', 'tumbona', 'lenera', 'troncocaido', 'rocas'], chimney: ['panelsolar', null], path: c('hormigon', '#a5a49e'),
  },
  'Cabaña cubierta de musgo': {
    grupo: 'Bosque', titulo: 'cabaña cubierta de musgo', plantas: 1, tam: 'Pequeña', relieve: 'Colinas', wear: { edad: 2, musgo: 3, dentro: false },
    house: { roof: { tipo: 'Dos aguas', pitch: 40, alero: .65, bajo: 'Tejado' }, deco: { tipo: DECOS[2], zona: ZONES[0], hastial: 'Con ventana' }, ground: 'Césped', fence: { tipo: 'Muro de piedra', h: .7 }, m: { fachada: c('r_musgo'), tejado: c('cesped', '#6f8a3c'), zocalo: c('piedra', '#6f6c62'), marcos: c('nogal', '#4a3425'), adorno: c('piedra', '#8b8878'), terreno: c('cesped', '#66803e'), valla: c('r_musgo') } },
    alt: [{}, { tejado: c('paja', '#a39355') }], win: ['Redonda', 'Cuarterones'], door: ['En arco', 1.05, '#4a3425'], inner: 'Tablones', ww: .95, h: 2.4, wall: ['#dccbaa', '#cbb893'], floor: ['nogal', 'roble'], wood: c('nogal', V),
    rooms: { ...ROPA, Salón: ['hogar', 'mesalarga+', 'bancotosco', 'estanteria', 'cofre'] }, yard: ['setas', 'setas', 'setas', 'troncocaido', 'tocon', 'rocas', 'rocas', 'barril'], chimney: ['chimeneatejado', { cuerpo: c('piedra', '#7d7a6c'), remate: c('piedra', '#7d7a6c') }], path: c('piedra', '#7d7a6c'),
  },
  // Abandonadas, derrumbadas y a medio construir.
  'Cabaña abandonada en el bosque': {
    grupo: 'Ruina', titulo: 'cabaña abandonada en el bosque', plantas: 1, tam: 'Pequeña', frente: 'porche', relieve: 'Ondulado', wear: { edad: 3, musgo: 3, dentro: true }, ruina: ['Abandonada', 3],
    house: { hora: 18.6, roof: { tipo: 'Dos aguas', pitch: 36, alero: .55, bajo: 'Tejado' }, deco: { tipo: DECOS[3], zona: ZONES[0] }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablilla', '#6b5641'), tejado: c('tablilla', '#4f483d'), zocalo: c('piedra', '#6f6c62'), marcos: c('nogal', '#5a4636'), adorno: c('nogal', '#6b533d'), terreno: SUELO } },
    alt: [{}, { tejado: c('chapa', '#6b5a4c') }], win: ['Cuarterones'], door: ['Tablones', 1, '#4a3a2c'], inner: 'Tablones', ww: 1, h: 2.4, wall: ['#a99a80', '#b3a78f'], floor: ['nogal'], wood: c('nogal', V), rooms: POCO, yard: ['cercarota', 'cercarota', 'troncocaido', 'troncocaido', 'tocon', 'setas', 'setas', 'barril', 'rocas'], chimney: ['chimeneatejado', { cuerpo: c('piedra', '#7d7a6c'), remate: c('piedra', '#7d7a6c') }], path: c('piedra', '#7d7a6c'),
  },
  'Caserón abandonado': {
    grupo: 'Ruina', titulo: 'caserón abandonado', plantas: 2, tam: 'Grande', frente: 'porche', relieve: 'Ondulado', wear: { edad: 3, musgo: 2, dentro: true }, ruina: ['Abandonada', 2],
    house: { hora: 19, roof: { tipo: 'Dos aguas', pitch: 50, alero: .45, bajo: 'Tejado' }, deco: { tipo: 'Molduras caladas', zona: ZONES[0] }, ground: 'Tierra', fence: { tipo: 'Barrotes', h: 1.4 }, m: { fachada: c('tablilla', '#8b8a80'), tejado: c('pizarra', '#43474c'), zocalo: c('ladrillo', '#7a5347'), marcos: c('laca', '#b9b3a3'), adorno: c('laca', '#6e6a60'), terreno: SUELO } },
    alt: [{}, { fachada: c('tablilla', '#6f7a78') }, { fachada: c('ladrillo', '#7d4d40') }], win: ['Guillotina', 'Con frontón'], door: ['Doble', 1.4, '#3d332b'], inner: 'Interior', ww: 1, h: 2.8, wall: ['#a8a08c', '#9aa093', '#b09a86'], floor: ['nogal', 'baldosa'], wood: c('nogal', V), rooms: { ...POCO, Salón: ['hogar', 'sofa', 'estanteria', 'cajon'], Dormitorio: ['cama', 'armario', 'silla'] }, yard: ['cercarota', 'fuente', 'troncocaido', 'rocas', 'farola', 'bancojardin'], chimney: ['chimeneatejado', { cuerpo: c('ladrillo', '#7d4d40') }], path: c('piedra', '#8b8478'),
  },
  'Casa derrumbada': {
    grupo: 'Ruina', titulo: 'casa derrumbada', plantas: 2, relieve: 'Ondulado', wear: { edad: 3, musgo: 1, dentro: true }, ruina: ['Derrumbada', 2],
    house: { roof: { tipo: 'Dos aguas', pitch: 34, alero: .4, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('ladrillo', '#9a5a48'), tejado: c('teja', '#8a4a38'), zocalo: c('hormigon'), marcos: c('laca', '#cfc9ba'), terreno: c('cesped', '#83875a') } },
    alt: [{}, { fachada: c('estuco', '#cfc3a8') }, { fachada: c('ladrillo', '#8a6a58') }], win: ['Normal', 'Guillotina'], door: ['Principal', 1, '#5b4636'], inner: 'Interior', ww: 1.3, h: 2.6, wall: ['#b9c0b4', '#c9b9a0', '#a9b4bb'], floor: ['roble', 'baldosa'], rooms: ROPA, yard: ['cercarota', 'rocas', 'cajon', 'contenedor'], chimney: ['chimeneatejado', { cuerpo: c('ladrillo', '#8a5344') }], path: c('hormigon', '#a5a096'),
  },
  'Ruinas de piedra': {
    grupo: 'Ruina', titulo: 'ruinas de piedra', plantas: 2, relieve: 'Colinas', wear: { edad: 3, musgo: 3, dentro: true }, ruina: ['Derrumbada', 3],
    house: { roof: { tipo: 'Dos aguas', pitch: 45, alero: .3, bajo: 'Tejado' }, deco: { tipo: DECOS[2], zona: ZONES[0] }, ground: 'Césped', fence: { tipo: 'Ninguna' }, m: { fachada: c('piedra', '#8f8a7d'), tejado: c('pizarra', '#4d5150'), zocalo: c('piedra', '#75726a'), marcos: c('nogal', '#4a3425'), adorno: c('piedra', '#a39c8a'), terreno: c('cesped', '#6f8746') } },
    alt: [{}, { fachada: c('piedra', '#a08d70') }], win: ['En arco', 'Cuarterones'], door: ['En arco', 1.15, '#4a3425'], inner: 'Paso en arco', ww: 1, h: 2.8, wall: ['#8f8a7d', '#9a9485'], floor: ['hormigon'], wood: c('nogal', V), rooms: { Salón: ['hogar'], Cocina: ['barril'], Taller: ['cajon'] }, yard: ['rocas', 'rocas', 'rocas', 'troncocaido', 'setas', 'setas', 'pozo'], chimney: ['chimeneatejado', { cuerpo: c('piedra', '#8f8a7d'), remate: c('piedra', '#8f8a7d') }], path: c('piedra', '#7d7a6c'),
  },
  'Casa quemada': {
    grupo: 'Ruina', titulo: 'casa quemada', plantas: 2, relieve: 'Ondulado', wear: { edad: 0, musgo: 0, dentro: false }, ruina: ['Derrumbada', 2],
    house: { hora: 18, roof: { tipo: 'Dos aguas', pitch: 40, alero: .4, bajo: 'Tejado' }, deco: { tipo: DECOS[0] }, ground: 'Tierra', fence: { tipo: 'Ninguna' }, m: { fachada: c('tablilla', '#2f2a27'), bajo: c('ladrillo', '#5d4038'), tejado: c('tablilla', '#26231f'), zocalo: c('piedra', '#55514b'), marcos: c('nogal', '#231d19'), terreno: c('hormigon', '#6a6053') } },
    alt: [{}, { fachada: c('tablavertical', '#38302a') }], win: ['Guillotina', 'Normal'], door: ['Principal', 1, '#2b2420'], inner: 'Hueco sin puerta', ww: 1.1, h: 2.5, wall: ['#5b5149', '#6a5f55'], floor: ['hormigon'], wood: c('nogal', '#2b2420'), rooms: { Salón: ['hogar'], Cocina: ['cocina', 'nevera'], Baño: ['banera'] }, yard: ['cercarota', 'tocon', 'tocon', 'troncocaido', 'rocas'], chimney: ['chimeneatejado', { cuerpo: c('ladrillo', '#5d4038') }], path: c('piedra', '#6f6a62'),
  },
  'Casa en obras': {
    grupo: 'Ruina', titulo: 'casa en obras', plantas: 2, ruina: ['Sin terminar', 1],
    house: { roof: { tipo: 'Dos aguas', pitch: 32, alero: .45, bajo: 'Plano' }, deco: { tipo: DECOS[0] }, ground: 'Tierra', fence: { tipo: 'Malla', h: 1.8 }, m: { fachada: c('ladrillo', '#b8694c'), tejado: c('teja'), zocalo: c('hormigon'), terreno: c('hormigon', '#a08a68') } },
    alt: [{}], win: ['Normal'], door: ['Principal', 1.1], inner: 'Hueco sin puerta', ww: 1.4, h: 2.6, wall: ['#b7b2a8'], floor: ['hormigon'], rooms: OBRA, yard: ['andamio', 'ladrillos', 'ladrillos', 'hormigonera', 'arena', 'sacos', 'escaleramano', 'contenedor'], path: c('hormigon', '#8f8674'),
  },
  'Obra abandonada': {
    grupo: 'Ruina', titulo: 'obra abandonada', plantas: 3, wear: { edad: 3, musgo: 2, dentro: true }, ruina: ['Sin terminar', 3],
    house: { hora: 18, roof: { tipo: 'Plano', bajo: 'Plano' }, deco: { tipo: DECOS[0] }, ground: 'Tierra', fence: { tipo: 'Malla', h: 1.8 }, m: { fachada: c('hormigon', '#9d9a92'), zocalo: c('hormigon', '#7d7a74'), terreno: SUELO } },
    alt: [{}, { bajo: c('ladrillo', '#8f5a48') }], win: ['Ventanal'], door: ['Doble', 1.5], inner: 'Hueco sin puerta', ww: 2, h: 2.7, wall: ['#9d9a92'], floor: ['hormigon'], rooms: { Salón: ['cajon'], Cocina: ['sacos'], Taller: ['cajon'] }, yard: ['ladrillos', 'arena', 'rocas', 'cercarota', 'troncocaido', 'andamio'], path: c('hormigon', '#7d766a'),
  },
};
/** Lo que se cuelga y se pone encima según el estilo: { pared, encima, suelo }. */
const ADORNOS = {
  rustico: { pared: [['pintura', { tipo: 'Rústico' }], ['macrame'], ['platos'], ['pintura', { tipo: 'Con paspartú' }]], encima: [['ramas'], ['farolmadera'], ['relojantiguo'], ['velero'], ['elefantemadera'], ['retratos'], ['quinque'], ['jarra'], ['candelero'], ['cestamimbre'], ['gatopiedra'], ['enciclopedia'], ['farollaton'], ['hervidorantiguo']], suelo: [['mecedora'], ['farolsuelo'], ['taburetemadera']] },
  moderno: { pared: [['triptico'], ['lienzo'], ['galeria', { reparto: 'Cuadrícula', tipo: 'Moderno' }], ['pintura', { tipo: 'Flotante' }], ['letreroneon']], encima: [['escultura'], ['cuenco'], ['ramas'], ['geoda'], ['sujetalibros'], ['pareja'], ['jarronbotella'], ['ballenabronce'], ['mantabronce'], ['camara'], ['lamparaseta'], ['lamparaluna'], ['lamparalava']], suelo: [['lamparapie'], ['sillonrelax'], ['esferaluz'], ['sillonmoderno']] },
  clasico: { pared: [['pintura', { tipo: 'Clásico dorado' }], ['galeria'], ['espejosol'], ['espejoantiguo'], ['pintura', { tipo: 'Ovalado', w: .6, h: .75 }]], encima: [['busto'], ['globo'], ['relojantiguo'], ['retratos'], ['bailarina'], ['ajedrez'], ['caballobronce'], ['jarronantiguo'], ['jarronlaton'], ['candeleros'], ['juegote'], ['lamparabanquero']], suelo: [['relojpie'], ['sillonclasico'], ['escabel'], ['bustopedestal']] },
};
const aire = e => /Moderno|Futurista|moderna|negra/i.test(e) ? 'moderno' : /campo|roja|chalet/i.test(e) ? 'clasico' : 'rustico';
/** Lámparas de techo que van con cada aire. */
const TECHO = { moderno: ['lineal', 'aros', 'racimo', 'globoscolgantes', 'lamparapapel', 'carril', 'colgante'], clasico: ['aranaclasica', 'aranavelas', 'aranacristal', 'aranalamp', 'colgante'], rustico: ['colgante', 'industrialtecho', 'racimo', 'farolcolgante', 'lamparapapel', 'farolchino'] };
/** Sofás, comedores, cocinas y baños que van con cada aire. */
const ASIENTOS = {
  moderno: { sofa: ['sofacurvo', 'sofabajo', 'sofarinconera', 'sofa', 'sofanordico'], sillon: ['sillonbarril', 'sillonhuevo', 'sillonmariposa', 'sillonrelax', 'sillonclub'], comedor: ['comedortulipan', 'comedorelegante', 'comedorrejilla', 'comedorindustrial', 'comedorbistro'],
    cocina: ['cocinalineal', 'cocinaoscura', 'cocinalineal'], extra: ['estantecocina', 'carritococina', 'botellero'], banera: ['baneraexenta', 'duchaabierta', 'duchacurva', 'baneraobra'], inodoro: ['inodorosuspendido', 'inodoro'], lavabo: ['lavabosuspendido', 'lavabodoble', 'lavabo'], espejo: ['espejoluz', 'armarioespejo'], bano: ['radiadortoallero', 'estantebano', 'escaleratoallas'], suelo: ['a_hexagono', 'a_gresite', 'a_dedo', 'a_mosaico'] },
  clasico: { sofa: ['sofafunda', 'sofachester', 'sofaantiguo', 'sofavintage', 'sofa'], sillon: ['orejero', 'sillonchester', 'sillonfunda', 'sillaverde', 'sillonmimbre'], comedor: ['comedorgranja', 'comedornordico', 'comedorbistro', 'rinconcomedor', 'comedor'],
    cocina: ['cocinashaker', 'cocinalineal', 'cocinarustica'], extra: ['alacena', 'barraollas', 'estantecocina'], banera: ['banerapatas', 'baneraobra', 'duchacurva', 'banera'], inodoro: ['inodoroantiguo', 'inodoro'], lavabo: ['lavabopedestal', 'lavabodoble', 'lavabo'], espejo: ['espejoantiguo', 'armarioespejo', 'espejoluz'], bano: ['toallero', 'estantebano', 'escaleratoallas'], suelo: ['a_damero', 'a_hidraulico', 'a_estrella', 'a_hexagono'] },
  rustico: { sofa: ['sofanordico', 'sofafunda', 'sofareclinable', 'sofachester', 'sofa'], sillon: ['mecedora', 'orejero', 'sillonreclinable', 'sillonnordico', 'papasan'], comedor: ['comedorgranja', 'comedorindustrial', 'comedornordico', 'comedorbistro'], banco: ['escano', 'bancopintado'],
    cocina: ['cocinarustica', 'cocinashaker', 'cocinalineal'], extra: ['alacenaantigua', 'barraollas', 'botellero', 'armariopintado'], banera: ['banerapatas', 'baneraobra', 'duchaabierta'], inodoro: ['inodoroantiguo', 'inodoro'], lavabo: ['palanganero', 'lavabopedestal', 'lavabosuspendido', 'lavabo'], espejo: ['espejoantiguo', 'espejoluz'], bano: ['escaleratoallas', 'toallero', 'cestaredonda'], suelo: ['a_barro', 'a_gres', 'a_estrella', 'a_hidraulico'] },
  medieval: { comedor: ['comedormedieval', 'mesalarga'], banco: ['escano', 'sitial', 'bancotosco'] },
};
const FORMA_ARTE = ['Aro', 'Ola', 'Nudo', 'Arcos', 'Infinito', 'Piedras en equilibrio'];
/** Cuadros, figuras y recuerdos en salones, dormitorios y pasillos. Lleva su propio azar: no cambia el resto de la casa. */
function decora(p, estilo, E, semilla, nuevo) {
  const R = random(semilla * 7919 + 17), A = ADORNOS[aire(estilo)], uno = L => L[Math.floor(R() * L.length)];
  for (const r of p.rooms) {
    if (/Baño|Garaje/.test(r.name)) continue; const grande = /Salón/.test(r.name), view = viewRoom(p, r), pon = ([type, q = {}]) => { const x = { ...q }; if (type === 'escultura') x.forma = uno(FORMA_ARTE); if (DEF[type].params.some(v => v.k === 'obra')) x.obra = uno(TITULOS_ARTE); if (type === 'galeria') x.serie = 1 + Math.floor(R() * 16); if (['galeria', 'triptico'].includes(type)) x.w = 1.5;
      const v = VISTE_MARCO[x.tipo], it = normalizeItem({ type, p: x, ...(v ? { m: { marco: { id: v[0], color: v[1] } } } : {}) }, 0); if (DEF[type].mount === 'suelo') { const q = place(r, view, type, 0, R); if (!q) return false; Object.assign(it, { x: q.x, y: q.y, rot: q.rot }); } else if (!findSpot(it, r.items, view)) return false; it.id = nuevo(); r.items.push(it); settle(r); if (DEF[type].mount === 'encima' && it.z < .05 || collisions(r.items).has(it.id) || !transitable(p, r)) { r.items.pop(); return false; } return true; };
    for (let k = 0, n = grande ? 2 : 1; k < n; k++) pon(uno(A.pared)); const apoyos = r.items.filter(i => DEF[i.type].top && DEF[i.type].mount === 'suelo').length; for (let k = 0; k < Math.min(apoyos, grande ? 3 : 1); k++) pon(uno(A.encima)); if (grande && A.suelo.length && R() > .5) pon(uno(A.suelo));
  }
}
const OBRA_ESCALERA = (estilo, E) => /Medieval|cuento|guardabosques|troncos|Rústico|abandonad|musgo|Caserón/i.test(estilo) ? ['Rústica'] : /obra/i.test(estilo) ? ['Industrial'] : /piedra|derrumbada|quemada/i.test(estilo) ? ['Piedra', 'Rústica'] : /Moderno|moderna|negra/i.test(estilo) ? ['Moderna', 'Flotante', 'Industrial'] : estilo === 'Futurista' ? ['Flotante', 'Moderna'] : ['Clásica', 'Clásica', 'Rústica'];
/** El estilo en femenino, para «casa …». */
export const nombre = e => EPOCAS[e]?.titulo || e.toLowerCase().replace(/o$/, 'a');
export const TAMANOS = ['Pequeña', 'Mediana', 'Grande'];
export function random(seed) { let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0) || 1; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Cuelga un espejo encima del lavabo, si no hay una ventana. */
function espeja(r, view, lav, type, nuevo) {
  const wall = wallOf(lav), it = normalizeItem({ type }, 0), [w, , h] = itemSize(it), u = alongWall(lav); it.z = Math.max(1.12, lav.z + itemSize(lav)[2] + .03); if (it.z + h > r.room.h - .05 || view.openings.some(o => o.wall === wall && Math.abs(o.pos - u) < (o.w + w) / 2)) return; hang(it, r.room, wall, u); it.id = nuevo(); r.items.push(it); if (collisions(r.items).has(it.id)) r.items.pop();
}
/** Coloca un objeto contra una pared libre, sin tapar puertas ni el hueco de la escalera. `+` en el tipo: hacia el centro. */
function place(r, view, type, id, R, wood) {
  let P; if (Array.isArray(type)) [type, P] = type;
  const middle = type.endsWith('+'), t = middle ? type.slice(0, -1) : type, def = DEF[t]; if (!def) return null; const it = normalizeItem({ type: t, ...(P && { p: P }) }, id), { w, d } = r.room;
  if (wood && t === 'silla') for (const k in it.m) if (!def.slots.find(s => s.k === k)?.fixed && k !== 'asiento') it.m[k] = { ...it.m[k], ...wood };
  if (def.mount !== 'suelo') return findSpot(it, r.items, view) ? it : null;
  const zones = view.openings.filter(o => o.kind === 'puerta').map(o => { const s = o.wall === 'n' || o.wall === 's', q = .95, k = o.wall === 'n' || o.wall === 'e' ? 1 : -1; return s ? [o.pos - o.w / 2, k * (d / 2 - q / 2) - q / 2, o.pos + o.w / 2, k * (d / 2 - q / 2) + q / 2] : [k * (w / 2 - q / 2) - q / 2, o.pos - o.w / 2, k * (w / 2 - q / 2) + q / 2, o.pos + o.w / 2]; }).concat(view.voids || []);
  const free = () => { const [ex, ey] = halfExtent(it); if (ex > w / 2 - .02 || ey > d / 2 - .02) return false; return !r.items.some(o => overlaps(it, o)) && (def.flat || !zones.some(([a, b, e, f]) => it.x - ex < e && it.x + ex > a && it.y - ey < f && it.y + ey > b)); };
  if (middle) { for (const rot of w >= d ? [0, 90] : [90, 0]) for (const [x, y] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4], [.8, .3], [-.8, -.3]]) { Object.assign(it, { x, y, rot }); if (free()) return it; } return null; }
  const walls = ['n', 'e', 's', 'o'].map(s => [R(), s]).sort((a, b) => a[0] - b[0]).map(q => q[1]), high = itemSize(it)[2] > 1.2;
  for (const s of walls) {
    it.rot = { n: 0, e: 270, s: 180, o: 90 }[s]; const [ex, ey] = halfExtent(it), h = s === 'n' || s === 's', L = wallLength(r.room, s) / 2 - (h ? ex : ey) - .02; if (L < 0) continue;
    const from = R() > .5 ? 1 : -1; for (let k = 0; k <= 12; k++) { const u = from * (L - 2 * L * k / 12); it.x = h ? u : (s === 'e' ? 1 : -1) * (w / 2 - ex - .02); it.y = h ? (s === 'n' ? 1 : -1) * (d / 2 - ey - .02) : u; if (high && view.openings.some(o => o.wall === s && Math.abs(o.pos - u) < o.w / 2 + (h ? ex : ey))) continue; if (free()) { clampToRoom(it, r.room); return it; } }
  }
  return null;
}

/** Casa nueva: un vestíbulo que la atraviesa, con habitaciones a uno o a los dos lados, y a veces un ala baja. */
export function generate({ estilo = 'Medieval', tam = 'Mediana', plantas = 2, semilla = 1, muebles = true, estado = '' } = {}) {
  const E = EPOCAS[estilo], R = random(semilla), pick = L => L[Math.floor(R() * L.length)], span = (a, b) => Math.round((a + R() * (b - a)) * 20) / 20, G = .12, big = TAMANOS.indexOf(tam), N = Math.max(1, Math.min(3, plantas));
  const senorial = N > 1 && big === 2 && !['Medieval', 'Futurista'].includes(estilo) && R() > .45, hallW = senorial ? 3.8 : N > 1 ? 2.6 : 1.8, D = span(6.8, 7.8) + big * .7 + (N > 1 ? .7 : 0), sides = big ? [-1, 1] : [pick([-1, 1])], rooms = [], add = (name, level, x0, y0, x1, y1) => rooms.push({ name, level, x: (x0 + x1) / 2, y: (y0 + y1) / 2, room: { w: x1 - x0, d: y1 - y0, h: E.h, wall: pick(E.wall), floor: E.floor[0], openings: [] }, items: [] });
  const col = sides.map(s => { const w = span(3.6, 4.4) + big * .35, front = !E.frente && R() > .55 ? span(.6, 1.4) : 0, back = big === 2 && R() > .5 ? span(.6, 1.2) : 0; return { s, w, y0: -D / 2 + front, y1: D / 2 - back }; });
  const drop = N > 1 && big && R() > .5 ? pick([-1, 1]) : 0;
  for (let l = 0; l < N; l++) {
    add(l ? 'Distribuidor' : 'Vestíbulo', l, -hallW / 2, -D / 2, hallW / 2, D / 2);
    for (const q of col) {
      if (l && l === N - 1 && q.s === drop) continue; const a = q.s * (hallW / 2 + G), b = a + q.s * q.w, x0 = Math.min(a, b), x1 = Math.max(a, b), len = q.y1 - q.y0, corte = q.y0 + len * (.42 + R() * .16), cut = N > 1 ? N > 2 ? 0 : Math.min(corte, D / 2 - 4) : corte;
      const names = l ? ['Dormitorio', pick(['Dormitorio', 'Baño', 'Taller'])] : q === col[0] ? ['Salón', 'Cocina'] : [pick(['Taller', 'Dormitorio']), pick(['Dormitorio', 'Baño'])]; if (R() > .5) names.reverse();
      add(names[0], l, x0, q.y0, x1, cut - G / 2); add(names[1], l, x0, cut + G / 2, x1, q.y1);
    }
  }
  if (big === 2) { const q = pick(col), a = q.s * (hallW / 2 + G + q.w + G), b = a + q.s * span(3, 3.8), y0 = q.y0 + span(.5, 1.2); add('Taller', 0, Math.min(a, b), y0, Math.max(a, b), y0 + span(3.4, 4.2)); }
  if (E.garaje) { const q = pick(col), a = Math.max(...rooms.filter(r => Math.sign(r.x) === q.s).map(r => Math.abs(r.x) + r.room.w / 2)) + G, b = a + 3.4; add('Garaje', 0, Math.min(q.s * a, q.s * b), q.y0, Math.max(q.s * a, q.s * b), q.y0 + 5.4); }
  for (const r of rooms) { const L = r.room, small = /Baño|Vest|Distr/.test(r.name); if (/Cocina|Baño/.test(r.name)) L.floor = E.floor[1]; else if (R() > .8) L.floor = pick(E.floor); const style = pick(E.win), post = E.shutters && style !== 'Franja' ? { postigos: true, color: E.shutters[semilla % E.shutters.length] } : {}; for (const w of 'nsoe') { const len = w === 'n' || w === 's' ? L.w : L.d; if (small && len > 4) continue; const ww = Math.min(E.ww * (small ? .75 : 1), len - .9, STYLES.ventana[style][1]); if (ww < .5) continue; const k = Math.max(1, Math.min(3, Math.floor(len / (ww + 1.2)))); for (let i = 0; i < k; i++) L.openings.push({ wall: w, kind: 'ventana', style, w: ww, pos: -len / 2 + len * (i + .5) / k, ...post }); } }
  for (const r of rooms) if (r.name === 'Garaje') { r.room.floor = 'hormigon'; r.room.openings = [{ wall: 's', kind: 'puerta', style: 'Garaje', w: 2.6, pos: 0, color: E.garaje }, { wall: 'n', kind: 'ventana', style: 'Alta', pos: 0 }]; }
  if (E.frente === 'porche' && N === 1) for (const r of rooms) r.room.h = Math.max(E.h, 2.85); // el porche entra por debajo del alero
  const hall = rooms[0]; hall.room.openings = [{ wall: 's', kind: 'puerta', style: E.door[0], w: Math.min(E.door[1], hallW - .3), pos: 0, color: E.door[2] }, ...hall.room.openings.filter(o => o.wall === 'n')];
  const house = structuredClone(E.house); Object.assign(house.m, pick(E.alt)); house.wear = estado === '' ? E.wear : { edad: +estado, musgo: estilo === 'Moderno' || estilo === 'Futurista' ? Math.max(0, estado - 1) : +estado, dentro: +estado > 0 }; if (house.deco.zona === ZONES[1] && N === 1) delete house.m.bajo;
  house.roof.pitch = (house.roof.pitch || 30) + Math.round((R() - .5) * 8); if (estilo === 'Medieval' && R() > .8) house.roof.tipo = 'Cuatro aguas';
  if (E.ruina) house.ruina = { tipo: E.ruina[0], grado: E.ruina[1], semilla: semilla % 9999 || 1 };
  if (house.deco.balcon && N > 1) { const arriba = rooms.find(r => r.level === 1 && r.name === 'Distribuidor'); arriba.room.openings = [{ wall: 's', kind: 'puerta', style: 'Vidriera', w: .95, pos: 0, color: E.door[2] }, ...arriba.room.openings.filter(o => o.wall !== 's')]; }
  const wide = Math.max(...rooms.map(r => Math.max(Math.abs(r.x - r.room.w / 2), Math.abs(r.x + r.room.w / 2)))); house.plot = { w: Math.round(2 * wide + 10 + big * 2), d: Math.round(D + 12 + big) }; house.fence.gates = [{ side: 's', pos: 0, tipo: 'Puerta', w: 1.5 }]; if (E.relieve) { house.plot.w += 6; house.plot.d += 5; house.relief = shape(E.relieve, semilla % 40 + 1, .8); }
  if (E.frontal) { const L = rooms.filter(r => r.level === N - 1), k = (a, b) => Math.max(...L.map(r => r[a] + r.room[b] / 2)) - Math.min(...L.map(r => r[a] - r.room[b] / 2)); house.roof.giro = k('x', 'w') >= k('y', 'd'); }
  const cochera = rooms.find(r => r.name === 'Garaje'); if (cochera && E.house.fence.tipo !== 'Ninguna') house.fence.gates.push({ side: 's', pos: cochera.x, tipo: 'Portón', w: 3 });
  const p = normalizeProject({ name: `${E.grupo && !/^neo/.test(E.titulo) ? E.titulo[0].toUpperCase() + E.titulo.slice(1) : `Casa ${nombre(estilo)}`} ${semilla}`, rooms, house, active: 1 }); let id = 1;
  for (const r of p.rooms) { connect(p, r); for (const o of r.room.openings) if (o.kind === 'puerta' && o.style === 'Interior') Object.assign(o, { style: E.inner, w: E.inner === 'Compuerta' ? 1.1 : .9, color: E.inner === 'Tablones' ? V : E.inner === 'Compuerta' ? '#aeb9c0' : o.color }); }
  if (N > 1) for (const h of p.rooms.filter(r => r.x === 0)) for (const q of p.rooms.filter(r => r.level === h.level && r !== h)) { // las puertas del vestíbulo, hacia el centro: los extremos quedan para las escaleras
    const a = Math.max(h.y - h.room.d / 2, q.y - q.room.d / 2), b = Math.min(h.y + h.room.d / 2, q.y + q.room.d / 2), lado = Math.sign(q.x - h.x) > 0 ? 'e' : 'o', junto = Math.abs(Math.abs(q.x - h.x) - (q.room.w + h.room.w) / 2) < .3; if (!junto || b - a < 1.3) continue;
    for (const [r, w] of [[h, lado], [q, lado === 'e' ? 'o' : 'e']]) for (const o of r.room.openings) if (o.kind === 'puerta' && o.wall === w && r.y + o.pos > a && r.y + o.pos < b) o.pos = (q.y > h.y ? a + o.w / 2 + .12 : b - o.w / 2 - .12) - r.y;
  }
  // escaleras: una forma distinta según la casa, donde se pueda llegar andando a todas las puertas de las dos plantas
  const obra = OBRA_ESCALERA(estilo, E)[Math.floor(R() * OBRA_ESCALERA(estilo, E).length)], corriente = [['Recta', 'Dos tramos', 'Caracol'], ['Dos tramos', 'Recta', 'Caracol'], ['Caracol', 'Recta', 'Dos tramos']][Math.floor(R() * 3)], formas = senorial ? [['Imperial', 'En L', 'En U con ojo'], ['Curva', 'En U con ojo', 'En L'], ['En L compensada', 'Herradura', 'Imperial'], ['Herradura', 'En L', 'Curva']][Math.floor(R() * 4)].concat(corriente) : corriente;
  for (let l = 0; l < N - 1; l++) {
    const sala = r => /Vest|Distr/.test(r.name) ? 1e3 : /Salón|Taller/.test(r.name) ? 100 + r.room.w * r.room.d : r.room.w * r.room.d, m = { ...vestida(obra), ...(E.wood && obra === 'Rústica' ? { peldanos: E.wood, estructura: E.wood } : {}) };
    for (const h of p.rooms.filter(r => r.level === l && r.name !== 'Baño' && r.name !== 'Garaje').sort((a, b) => sala(b) - sala(a))) if (ponEscalera(p, h, { formas: [...formas, 'Recta', 'Dos tramos', 'En L compensada', 'Caracol'], id, base: { w: .9, d: 2.1, obra }, m, alAzar: R })) { id++; settle(h); break; }
  }
  const CAMAS = E.camas || (E.wood ? ['cama', 'camatroncos', 'camahierro', 'camatrineo'] : ['cama', 'camaplataforma', 'camacapitone', 'camaarco', 'camaestantes']); let cual = semilla;
  const M = random(semilla * 6151 + 29), baraja = L => L.map(q => [M(), q]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  if (!E.ruina && !['Medieval', 'Futurista'].includes(estilo)) for (const n of ['Baño', 'Cocina']) { const t = baraja(ASIENTOS[aire(estilo)].suelo)[0]; for (const r of p.rooms) if (r.name === n) { r.room.floor = t; r.room.floorColor = FLOOR[t].color; } }
  if (muebles) for (const r of p.rooms) { const view = viewRoom(p, r), k = r.name === 'Distribuidor' ? 'Vestíbulo' : r.name; let hecha = null; for (const t of E.rooms[k] || []) { const uno = L => { for (const q of L) { const it = place(r, view, q, id, R, E.wood); if (!it) continue; r.items.push(it); if (transitable(p, r)) { id++; return it; } r.items.pop(); } return null; };
      const V = !E.ruina && (estilo === 'Medieval' ? ASIENTOS.medieval : estilo !== 'Futurista' && ASIENTOS[aire(estilo)]), otros = k => V?.[k] ? baraja(V[k]).slice(0, 3) : [];
      if (t === 'cama') uno([CAMAS[cual++ % CAMAS.length], t]); else if (t === 'sofa') { if (uno([...otros('sofa'), t]) && V && Math.min(r.room.w, r.room.d) > 3.4) uno(otros('sillon').slice(0, 2)); } else if (t === 'mesa+' || t === 'mesalarga+') uno([...otros('comedor').map(q => q + '+'), t]); else if (t === 'bancotosco' && V) uno([...otros('banco').slice(0, 1), t]);
      else if (V && k === 'Cocina' && ['nevera', 'cocina', 'fregadero'].includes(t)) { if (hecha === null) { hecha = uno(otros('cocina').flatMap(q => [q, [q, { w: 2.75 }]])) || uno([['minicocina', {}]]) || false; if (hecha && hecha.p.w < 2.9) uno([M() > .5 && aire(estilo) !== 'moderno' ? 'neveraretro' : 'nevera']); if (hecha) uno(otros('extra').slice(0, 2)); } if (!hecha) uno([t]); }
      else if (V && k === 'Baño' && ['banera', 'inodoro', 'lavabo'].includes(t)) { const it = uno([...otros(t), t]); if (t === 'lavabo' && it) { espeja(r, view, it, V.espejo[Math.floor(M() * V.espejo.length)], () => id++); for (const q of ['alfombrilla', ...otros('bano').slice(0, 2), 'papel', 'escobilla']) uno([q]); } } else uno([t]); } settle(r); }
  // jardín: camino hasta la puerta, chimenea o antena y lo propio del estilo
  const south = Math.min(...p.rooms.filter(r => !r.level).map(r => r.y - r.room.d / 2)) - .22, G0 = p.rooms.filter(r => !r.level), X0 = Math.min(...G0.map(r => r.x - r.room.w / 2)), X1 = Math.max(...G0.map(r => r.x + r.room.w / 2)), hondo = E.frente === 'porche' ? 1.8 : E.frente ? 2.8 : 0, len0 = p.house.plot.d / 2 + south - .35, put = raw => { const it = normalizeItem(raw, id); if (!it) return null; id++; return it; }, clash = q => p.yard.some(o => o !== q && overlaps(q, o));
  if (house.relief || p.house.relief) { // la terraza y el camino quedan en llano: las lomas empiezan más allá
    const q = p.house.plot, G = terrain(q, p.house.relief), f = Math.max(1.4, hondo + .8); G.flat([X0 - .6, south - f, X1 + .6, south + 1], 0, 2.5); G.flat([-1.6, -q.d / 2, 1.6, south], 0, 2.2); p.house.relief = [...G.H].map(v => Math.round(v * 100));
  }
  // el porche va bajo la fachada más alta: el alero de un cuerpo bajo se le metería dentro
  const altos = N > 1 ? p.rooms.filter(r => r.level === 1) : G0, P0 = Math.max(X0, Math.min(...altos.map(r => r.x - r.room.w / 2)) + (N > 1 && altos.length < G0.length ? .32 : 0)), P1 = Math.min(X1, Math.max(...altos.map(r => r.x + r.room.w / 2)) - (N > 1 && altos.length < G0.length ? .32 : 0));
  const len = len0 - hondo; if (hondo) p.yard.push(put(E.frente === 'porche' ? { type: 'porche', x: (P0 + P1) / 2, y: south - hondo / 2, p: { w: P1 - P0, d: hondo, h: N > 1 ? 2.95 : 2.6 }, m: { columnas: /Bosque|Ruina/.test(E.grupo) ? c('nogal', '#5d4630') : c('laca', '#39424d'), cubierta: house.m.tejado, suelo: c('roble', '#a98a68') } } : { type: 'tarima', x: (X0 + X1) / 2, y: south - hondo / 2, p: { w: X1 - X0, d: hondo } }));
  if (cochera) { const y = cochera.y - cochera.room.d / 2 - .22, l = p.house.plot.d / 2 + y - .3; if (l > 1) p.yard.push(put({ type: 'camino', x: cochera.x, y: y - l / 2, p: { w: 2.8, d: l, tipo: 'Continuo' }, m: { losas: E.path } })); }
  if (len > .8) p.yard.push(put({ type: 'camino', x: 0, y: south - hondo - .45 - (len - .45) / 2, p: { w: 1.4, d: len - .45, ...(estilo === 'Futurista' ? { tipo: 'Continuo' } : {}) }, m: { losas: E.path } })); p.yard.push(put({ type: 'escalones', x: 0, y: south - hondo - .24, p: { w: 1.7, d: .45 }, m: { escalones: E.path } }));
  if (E.chimney) { const it = put({ type: E.chimney[0], ...(E.chimney[1] ? { m: E.chimney[1] } : {}), ...(E.chimney[0] === 'chimeneatejado' ? { p: { h: 2.2 } } : {}) }); if (it && yardSpot(p, it, clash)) p.yard.push(it); }
  const { w: pw, d: pd } = p.house.plot; for (const t of E.yard) { if (t === 'tarima' && hondo) continue; const it = put({ type: t, rot: ['barril'].includes(t) ? Math.floor(R() * 360) : pick([0, 90, 180, 270]) }); if (!it) continue; let ok = false; const [ex, ey] = halfExtent(it); for (let k = 0; k < 60 && !ok; k++) { it.x = (R() - .5) * (pw - 2 * ex - 1.2); it.y = (R() - .5) * (pd - 2 * ey - 1.2); ok = pw > 2 * ex + 1.2 && Math.abs(it.x) + 0 > ex + .8 | it.y > 0 && !hitsAny(p, it, ex, ey) && !clash(it); } if (ok) p.yard.push(it); }
  if (E.ruina) { despeja(p); for (const r of p.rooms) for (const i of r.items) if (E.ruina[0] !== 'Sin terminar') i.w = E.wear.edad; }
  if (muebles && !E.ruina && estilo !== 'Medieval') decora(p, estilo, E, semilla, () => id++);
  // una luz en cada habitación que no tenga
  const foco = random(semilla * 104729 + 5);
  if (muebles && !E.ruina) for (const r of p.rooms) if (!r.items.some(i => esLampara(i))) {
    const s = Math.min(r.room.w, r.room.d), baja = s < 2.4 || r.room.h < 2.5 || r.name === 'Baño', T = estilo === 'Medieval' ? ['candelabro', 'farolcolgante'] : baja ? ['plafon', 'focoempotrado', 'plafon'] : TECHO[aire(estilo)], t = T[Math.floor(foco() * T.length)], d = DEF[t].params, n = k => d.find(q => q.k === k)?.def, k = Math.min(1, Math.max(.35, (r.room.h - 2) / n('h')), s * .3 / n('w')), p = t === 'candelabro' ? { w: .75, d: .75, h: .5 } : t === 'colgante' ? { w: .4, d: .4, h: .4 } : t === 'focoempotrado' ? { w: .16 } : DEF[t].mount === 'techo' && t !== 'plafon' ? { w: n('w') * k, ...(n('d') && { d: n('d') * k }), h: n('h') * k } : {}; // que quepa sin dar en la cabeza
    r.items.push(normalizeItem({ type: t, p }, id++)); settle(r); const luz = r.items.at(-1), choca = () => collisions(r.items).has(luz.id); // aparta la lámpara de la escalera
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { if (!choca()) break; const [ex, ey] = halfExtent(luz); luz.x = x * (r.room.w / 2 - ex - .15); luz.y = y * (r.room.d / 2 - ey - .15); } if (choca()) r.items.pop();
  }
  for (const r of p.rooms) for (const i of r.items) if (DEF[i.type].mount === 'techo' && esLampara(i) && r.room.h - i.p.h < 1.9) i.p.h = Math.max(DEF[i.type].params.find(q => q.k === 'h')?.min ?? 0, r.room.h - 1.9); // nada a la altura de la cabeza
  if (muebles && !E.ruina && estilo !== 'Medieval') ponInterruptores(p, () => id++, aire(estilo) === 'moderno' ? {} : aire(estilo) === 'clasico' ? { p: { tipo: 'Clásico' }, m: { placa: { id: 'laton', color: '#c9a24a' }, tecla: { id: 'laton', color: '#c9a24a' } } } : { p: { tipo: 'Clásico' }, m: { placa: { id: 'ceramica', color: '#efe9dc' }, tecla: { id: 'negro', color: '#26282a' } } });
  settleAll(p); return JSON.parse(JSON.stringify(p));
}
const hitsAny = (p, it, ex, ey) => hitsHouse(p, it) || p.rooms.some(r => !r.level && Math.abs(it.x - r.x) < ex + r.room.w / 2 + .5 && Math.abs(it.y - r.y) < ey + r.room.d / 2 + .5);

/** Viste una casa ya hecha con otro estilo: tejado, materiales, adornos, carpintería y paredes. No toca plano ni muebles. */
export function restyle(raw, estilo) {
  const E = EPOCAS[estilo], p = normalizeProject(raw), old = p.house, many = levels(p) > 1, house = structuredClone(E.house); Object.assign(house.m, E.alt[0]); if (!many && house.deco.zona === ZONES[1]) delete house.m.bajo;
  p.house = normalizeHouse({ ...house, hora: old.hora, wear: E.ruina ? E.wear : old.wear, ruina: E.ruina ? { tipo: E.ruina[0], grado: E.ruina[1], semilla: old.ruina?.semilla || 1 } : old.ruina, plot: old.plot, fence: { ...old.fence, ...house.fence } }); let k = 0;
  for (const r of p.rooms) { r.room.wall = E.wall[k++ % E.wall.length]; delete r.room.wallT; r.room.openings = r.room.openings.map(o => o.kind === 'ventana' ? { ...o, style: E.win[0], w: Math.min(o.w, STYLES.ventana[E.win[0]][1]), postigos: !!E.shutters, color: E.shutters?.[0] } : ['Garaje', 'Cristalera', 'Hueco sin puerta'].includes(o.style) ? o : outside(p, r, o) ? { ...o, style: E.door[0], w: Math.max(o.w, 1), color: E.door[2] } : { ...o, style: E.inner, color: E.inner === 'Tablones' ? V : undefined }); r.room = normalizeRoom(r.room); }
  fitPlot(p); return JSON.parse(JSON.stringify(p));
}
const outside = (p, r, o) => !neighbours(p, r, o.wall).some(q => q.a < o.pos && q.b > o.pos);
