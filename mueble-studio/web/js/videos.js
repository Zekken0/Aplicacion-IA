// Los archivos de vídeo de los televisores: se guardan aparte del proyecto, con un nombre que sale de su contenido.
import { backend } from './backend.js';

/** Mientras se prepara un vídeo para el juego, los televisores de la app se paran. */
export const TRABAJO = { ocupado: false };
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
/** Nombre que sale del contenido: tamaño, principio, mitad y final. */
async function nombreDe(f) { const n = 1 << 18, T = [0, Math.max(0, (f.size >> 1) - n), Math.max(0, f.size - n)], t = new TextEncoder().encode(String(f.size)), B = await Promise.all(T.map(i => f.slice(i, i + n).arrayBuffer())); return 'v' + hex(await crypto.subtle.digest('SHA-256', await new Blob([t, ...B]).arrayBuffer())).slice(0, 24); }
let base; const almacen = () => base ||= new Promise((ok, mal) => { const q = indexedDB.open('fhs-videos', 1); q.onupgradeneeded = () => q.result.createObjectStore('v'); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); });
const pide = async (modo, f) => { const d = await almacen(); return new Promise((ok, mal) => { const q = f(d.transaction('v', modo).objectStore('v')); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); }); };
/** Guarda un vídeo y devuelve su nombre. */
export async function guardaVideo(f) {
  if (f.size > 2 ** 31) throw new Error('El vídeo pesa más de 2 GB'); const id = await nombreDe(f);
  if (backend.app) { const r = await fetch(`api/video/${id}`, { method: 'PUT', headers: { 'X-Studio': '1', 'Content-Type': 'application/octet-stream' }, body: f }); if (!r.ok) throw new Error((await r.text()).trim()); } else await pide('readwrite', s => s.put(f, id)); return id;
}
const urls = new Map();
/** Dirección para reproducirlo, o null si no está en este equipo. */
export async function urlVideo(id) {
  if (backend.app) return `video/${id}`; if (!urls.has(id)) { const b = await pide('readonly', s => s.get(id)).catch(() => null); if (!b) return null; urls.set(id, URL.createObjectURL(b)); } return urls.get(id);
}
/** Una etiqueta de vídeo ya lista; falla si no se puede leer. */
export async function abreVideo(src, cruzado = false) {
  if (!src) throw new Error('no está'); const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; if (cruzado) v.crossOrigin = 'anonymous'; v.src = src;
  await new Promise((ok, mal) => { v.onloadeddata = ok; v.onerror = () => mal(new Error(v.error?.code === 4 ? 'Ese formato no se puede leer. Prueba con MP4 o WebM' : 'No se ha podido leer el vídeo')); }); v.onloadeddata = v.onerror = null; return v;
}
