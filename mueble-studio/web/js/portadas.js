// Tarjetas con imagen para empezar: cada tipo de construcción en su grupo. Imágenes en img/portadas.webp (tools/portadas.cjs).
import { EPOCAS } from './generador.js';
import { CASAS, PRESETS } from './presets.js';
import { ESTILOS as CASTILLOS } from './castillos.js';
import { ESTILOS as PIEZAS } from './kit.js';

const SIGLA = { Montaña: 'montana', Bosque: 'bosque', Ruina: 'ruina' };
export const GRUPOS = { casa: ['Casas', 'Una casa distinta cada vez, con muebles y jardín'], montana: ['Casas de montaña', 'Neozelandesas, del norte de Europa, alpinas y de piedra'], bosque: ['Casas de bosque', 'De troncos, en A, de cuento y cubiertas de musgo'], ruina: ['Abandonadas y en ruinas', 'Con el tejado hundido, derrumbadas, quemadas o a medio construir'], castillo: ['Castillos', 'Con murallas, torres y salas por dentro'], pieza: ['Edificios por piezas', 'Muros, suelos y tejados que encajan'], sala: ['Habitaciones', 'Una sola estancia para amueblar'] };
const ejemplo = k => k[0].toUpperCase() + k.slice(1);
export const PORTADAS = [
  ...Object.keys(EPOCAS).filter(k => !EPOCAS[k].grupo).map(k => ({ grupo: 'casa', id: k, nombre: `Casa ${{ Medieval: 'medieval', Rústico: 'rústica', Moderno: 'moderna', Futurista: 'futurista' }[k]}` })),
  ...Object.keys(CASAS).map(k => ({ grupo: 'casa', id: k, nombre: k, fija: true })),
  ...['Montaña', 'Bosque', 'Ruina'].flatMap(g => Object.keys(EPOCAS).filter(k => EPOCAS[k].grupo === g).map(k => ({ grupo: SIGLA[g], id: k, nombre: k }))),
  ...Object.keys(CASTILLOS).map(k => ({ grupo: 'castillo', id: k, nombre: k })),
  ...Object.keys(PIEZAS).map(k => ({ grupo: 'pieza', id: k, nombre: k })),
  ...Object.keys(PRESETS).map(k => ({ grupo: 'sala', id: k, nombre: ejemplo(k) })),
];
export const COLUMNAS = 6;
/** Imagen de una portada como fondo de un nodo. */
export function imagen(p) { const i = PORTADAS.indexOf(p), s = document.createElement('span'), f = Math.ceil(PORTADAS.length / COLUMNAS) - 1; s.className = 'foto'; s.style.backgroundPosition = `${i % COLUMNAS / (COLUMNAS - 1) * 100}% ${Math.floor(i / COLUMNAS) / f * 100}%`; return s; }
export const portada = (grupo, id) => PORTADAS.find(p => p.id === id && (Array.isArray(grupo) ? grupo : [grupo]).includes(p.grupo));
/** Tarjeta con imagen y nombre. */
export function tarjeta(p, onclick, on) { const b = document.createElement('button'); b.className = 'carta'; b.append(imagen(p), p.nombre); b.onclick = onclick; b.dataset.id = p.id; if (on !== undefined) b.setAttribute('aria-pressed', on); return b; }
