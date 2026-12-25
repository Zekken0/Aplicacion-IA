import juego from '@iconify-json/game-icons/icons.json';
import { buscarIcono } from '../core/schema.js';

export const nombresIconos = new Set(Object.keys(juego.icons));
export const resolverIcono = (t) => buscarIcono(t, nombresIconos);
/** Archivos propios del proyecto abierto: «propio/…» -> url. */
export const propios = new Map();
export function svgIcono(nombre, color = 'currentColor') {
  if (propios.has(nombre)) return `<img src="${propios.get(nombre)}" alt="">`;
  const i = juego.icons[nombre];
  if (!i) return '';
  const caja = `0 0 ${i.width ?? juego.width ?? 512} ${i.height ?? juego.height ?? 512}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}" style="color:${color}" aria-hidden="true">${i.body}</svg>`;
}
const cargar = (url) => new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = () => no(new Error('No se pudo leer la imagen.')); i.src = url; });
const aPNG = (lienzo) => new Promise((si) => lienzo.toBlob(si, 'image/png'));
export async function pngDeSVG(svg, ancho, alto) {
  const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto });
  c.getContext('2d').drawImage(await cargar('data:image/svg+xml,' + encodeURIComponent(svg)), 0, 0, ancho, alto);
  return new Uint8Array(await (await aPNG(c)).arrayBuffer());
}
export async function pngIcono(nombre) {
  if (nombre.startsWith('propio/')) {
    if (!propios.has(nombre)) throw new Error(`Falta la imagen ${nombre.slice(7)}`);
    const im = await cargar(propios.get(nombre)), k = Math.min(256 / (im.naturalWidth || 256), 256 / (im.naturalHeight || 256)), w = (im.naturalWidth || 256) * k, al = (im.naturalHeight || 256) * k;
    const l = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    l.getContext('2d').drawImage(im, (256 - w) / 2, (256 - al) / 2, w, al);
    return new Uint8Array(await (await aPNG(l)).arrayBuffer());
  }
  const svg = svgIcono(nombre, '#ffffff').replace('<svg ', '<svg width="256" height="256" ');
  if (!svg) throw new Error(`Icono desconocido: ${nombre}`);
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  c.getContext('2d').drawImage(await cargar('data:image/svg+xml,' + encodeURIComponent(svg)), 0, 0, 256, 256);
  return new Uint8Array(await (await aPNG(c)).arrayBuffer());
}

// Tamaño que todos los modelos leen sin reescalar, para que las coordenadas coincidan con la imagen.
export function medidaImagen(w, h, maxLado = 1568, maxFichas = 1568) {
  const p = (n) => Math.ceil(n / 28);
  const cabe = (a, b) => p(a) * 28 <= maxLado && p(b) * 28 <= maxLado && p(a) * p(b) <= maxFichas;
  if (cabe(w, h)) return [w, h];
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const s = (lo + hi) / 2; if (cabe(Math.round(w * s), Math.round(h * s))) lo = s; else hi = s; }
  return [Math.max(1, Math.round(w * lo)), Math.max(1, Math.round(h * lo))];
}
export async function prepararImagen(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await cargar(url);
    const [ancho, alto] = medidaImagen(img.naturalWidth, img.naturalHeight);
    const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto });
    c.getContext('2d').drawImage(img, 0, 0, ancho, alto);
    const vista = c.toDataURL('image/png');
    return { ancho, alto, datos: vista.split(',')[1], vista };
  } finally { URL.revokeObjectURL(url); }
}

export function h(tag, attrs = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v; // Solo para los SVG de game-icons.
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
export const legible = (s) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1); };
export function campo(etiqueta, valor, al, o = {}) {
  let c;
  if (o.opciones) {
    c = h('select', { onchange: () => al(c.value) }, o.opciones.map((x) => { const [v, t] = Array.isArray(x) ? x : [x, legible(x)]; return h('option', { value: v }, t); }));
    c.value = valor;
  } else if (o.largo) c = h('textarea', { value: valor, maxLength: o.max ?? 1000, oninput: () => al(c.value) });
  else if (typeof valor === 'number') {
    c = h('input', { type: o.deslizar ? 'range' : 'number', min: o.min ?? '', max: o.max ?? '', step: o.paso ?? 1, oninput: () => { if (c.value !== '' && c.validity.valid) al(c.valueAsNumber); }, onchange: () => { if (c.value === '' || !c.validity.valid) c.value = valor; else valor = c.valueAsNumber; } });
    c.value = valor;
  } else c = h('input', { type: o.tipo ?? 'text', value: valor, maxLength: o.max ?? 500, oninput: () => al(c.value) });
  return h('label', { class: 'campo' }, etiqueta, c);
}
export function campoColor(etiqueta, valor, al) {
  let rgb = valor.slice(0, 7), a = valor.length > 7 ? parseInt(valor.slice(7), 16) : 255;
  const dar = () => al(a === 255 ? rgb : rgb + a.toString(16).padStart(2, '0'));
  return h('div', { class: 'fila' }, campo(etiqueta, rgb, (v) => { rgb = v; dar(); }, { tipo: 'color' }), campo('Opacidad', a, (v) => { a = v; dar(); }, { deslizar: true, min: 0, max: 255 }));
}

const urls = import.meta.glob('../sonidos/*.ogg', { eager: true, query: '?url', import: 'default' });
const biblioteca = new Map(Object.entries(urls).map(([r, u]) => [r.split('/').at(-1), u]));
export const bibliotecaSonidos = [...biblioteca.keys()].sort((a, b) => a.localeCompare(b));
let sonando;
export async function tocarSonido(nombre, leerPropio) {
  sonando?.pause();
  let url = biblioteca.get(nombre);
  if (!url) { url = URL.createObjectURL(new Blob([await leerPropio()])); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  sonando = new Audio(url);
  await sonando.play();
}
