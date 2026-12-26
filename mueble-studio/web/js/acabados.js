// Materiales con textura, relieve y desgaste. Se ven enseguida con su color y ganan el detalle cuando el worker termina.
import * as THREE from 'three';
import { TILE, surface, prepara, basico } from './superficies.js';

export { TILE };
const OWN = new Set(['brick', 'rubble', 'ashlar', 'tiles']); // llevan mortero: el color va dentro de la textura
const LIMIT = 60; // texturas guardadas antes de soltar las que no se ven
const maps = new Map(), mats = new Map(), last = new Map(), queue = [], waiting = [], jobs = new Map();
let workers = null, holds = 0, serial = 0, redraw = () => {}, scene = null;
/** f redibuja; used() da los materiales que están en la escena. */
export const onSurface = (f, used) => { redraw = f; scene = used; };
/** Mientras se exporta no se descarta nada, aunque no esté en la escena. */
export async function holding(job) { holds++; try { return await job(); } finally { holds--; } }
/** Espera a que estén todas las superficies pedidas. */
export const surfacesReady = () => Promise.all([...[...laminas.values()].map(l => l.ready), ...cargas, jobs.size || queue.length ? new Promise(ok => waiting.push(ok)) : null]);
const laminas = new Map();
/** Lámina que comparten muchos objetos: las hojas de las plantas o las obras de los cuadros. Se carga con el primero que la usa. */
export function lamina(nombre) {
  if (laminas.has(nombre)) return laminas.get(nombre).tex; const l = {}; laminas.set(nombre, l); l.ready = new Promise(ok => { l.tex = new THREE.TextureLoader().load(new URL(`../img/${nombre}.jpg`, import.meta.url).href, () => { redraw(); ok(); }, undefined, ok); });
  l.tex.colorSpace = THREE.SRGBColorSpace; l.tex.anisotropy = nombre === 'arte' ? 8 : 4; l.tex.name = nombre[0].toUpperCase() + nombre.slice(1); return l.tex;
}

const cargas = new Set(), fotos = new Map();
/** Foto de la app; una sola copia en la gráfica para todos los tintes. */
function real(archivo, srgb) {
  if (fotos.has(archivo)) return fotos.get(archivo); let t; const p = new Promise(ok => { t = new THREE.TextureLoader().load(new URL(`../img/${archivo}.webp`, import.meta.url).href, () => { redraw(); ok(); }, undefined, ok); }); cargas.add(p); p.then(() => cargas.delete(p));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.name = archivo.split('/').pop(); t.userData = { foto: true }; fotos.set(archivo, t); return t;
}
/** Los sombreados cambian con el aspecto: hay que volver a preparar los materiales guardados. */
export const renueva = () => { for (const M of [mats, reales]) for (const m of M.values()) m.needsUpdate = true; };
const reales = new Map();
/** Material con foto y relieve; el color la tiñe. */
export function realMaterial(d, color) {
  const key = d.id + color; if (!reales.has(key)) { if (reales.size > 200) { for (const m of reales.values()) m.dispose(); reales.clear(); } reales.set(key, new THREE.MeshStandardMaterial({ color, map: real(d.foto.archivo, true), normalMap: real(d.foto.archivo + '_n'), roughness: d.rough, metalness: 0, name: d.name })); }
  return reales.get(key);
}

/** Material con las texturas del propio objeto (web/objetos): color, relieve y oclusión, rugosidad y metal. */
export function propioMaterial(foto, color, liso) {
  const key = `propio|${foto}|${color}|${liso}`; if (!reales.has(key)) { const m = new THREE.MeshStandardMaterial({ color, map: real(`../objetos/${foto}`, true), name: foto }); if (liso) m.roughness = 1; else { const o = real(`../objetos/${foto}_m`); Object.assign(m, { normalMap: real(`../objetos/${foto}_n`), roughnessMap: o, metalnessMap: o, aoMap: o, roughness: 1, metalness: 1 }); } reales.set(key, m); }
  return reales.get(key);
}

const mapsOf = m => [m.map, m.normalMap, m.roughnessMap], inScene = () => new Set([...scene()].flatMap(mapsOf));
function release(keep) { // suelta las texturas que no estén en keep y los materiales que las usan
  for (const [k, t] of maps) if (!keep.has(t)) { t.dispose(); maps.delete(k); }
  const live = new Set(maps.values()); for (const [k, m] of mats) if (mapsOf(m).some(t => t && !live.has(t))) { m.dispose(); mats.delete(k); }
}
const busy = () => [...queue, ...jobs.values()].flatMap(j => Object.values(j.want));
function start() {
  workers = []; const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
  try {
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./taller.js', import.meta.url), { type: 'module' }); workers.push(w);
      w.onmessage = e => { w.job = null; done(e.data); };
      w.onerror = e => { e.preventDefault?.(); workers = workers.filter(q => q !== w); const j = w.job; w.job = null; if (j) calcula(j); else next(); };
    }
  } catch { workers = []; }
}
const calcula = async j => { await prepara(j.spec.kind); done({ n: j.n, ...surface(j.spec) }); };
function next() {
  workers || start();
  while (queue.length) {
    const w = workers.find(q => !q.job); if (workers.length && !w) return; let i = w ? queue.findIndex(j => j.shape === w.shape) : 0; if (i < 0) i = Math.max(0, queue.findIndex(j => !workers.some(q => q.job?.shape === j.shape))); const j = queue.splice(i, 1)[0]; // mejor el que comparte forma con lo último que hizo
    if (!holds && scene) { const used = inScene(); if (!Object.values(j.want).some(t => used.has(t))) { const mine = new Set(Object.values(j.want)); release(new Set([...maps.values()].filter(t => !mine.has(t)))); continue; } } // el color ya cambió mientras se arrastraba
    jobs.set(j.n, j); if (!w) { calcula(j); return; }
    w.job = j; w.shape = j.shape; w.postMessage({ n: j.n, spec: j.spec, only: Object.keys(j.want) });
  }
  if (!jobs.size) waiting.splice(0).forEach(ok => ok());
}
function fill(t, { data, width }) { t.dispose(); t.image = { data, width, height: width }; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
function done(r) {
  const j = jobs.get(r.n); jobs.delete(r.n);
  for (const k in j.want) if (r[k]) fill(j.want[k], { data: r[k], width: r.S });
  if (r.color && j.want.color) last.set(j.shape, j.want.color.image); redraw(); next();
}
function flat(rgba, srgb) { const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

/** Material para { kind, color, e, m, rough, metal, cu, name }. */
export function finishMaterial(s) {
  const worn = !!(s.e || s.m), det = !s.kind.startsWith('c_'), own = worn || OWN.has(basico(s.kind)) || s.kind.startsWith('f_'), shape = [s.kind, s.e, s.m, s.cu || ''].join(), key = [shape, s.color, s.rough, s.metal].join('|'); if (mats.has(key)) return mats.get(key);
  if (!holds && scene && maps.size > LIMIT) release(new Set([...inScene(), ...busy()]));
  const want = {}, get = (k, part, make) => { let t = maps.get(k); if (!t) maps.set(k, want[part] = t = make()); return t; };
  const map = get(`c${shape}|${own ? s.color : ''}`, 'color', () => { const t = flat(own ? [1, 3, 5].map(i => parseInt(s.color.slice(i, i + 2), 16)).concat(255) : [255, 255, 255, 255], true), old = last.get(shape); if (old) fill(t, old); return t; });
  const normal = !s.kind.startsWith('c_') && (basico(s.kind) !== 'marble' || worn) ? get(`n${shape}`, 'normal', () => flat([128, 128, 255, 255])) : null, orm = worn || det ? get(`o${shape}|${s.rough}|${s.metal}`, 'orm', () => flat([255, s.rough * 255, s.metal * 255, 255])) : null;
  const m = new THREE.MeshStandardMaterial({ color: own ? '#ffffff' : s.color, map, normalMap: normal, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: orm ? 1 : s.rough, metalness: orm ? 1 : s.metal, name: s.name }); m.userData.surface = true; mats.set(key, m);
  if (Object.keys(want).length) { queue.push({ n: ++serial, spec: det ? { ...s, det } : s, shape, want }); setTimeout(next); }
  return m;
}
