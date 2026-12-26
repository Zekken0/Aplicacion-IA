// Convierte los sólidos neutros en mallas de three.js: una sola malla por material y mueble.
import { sonido } from './sonidos.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
import { ringPoints } from './solids.js';
import { porLuz, JUEGO } from './luces.js';
import { basico } from './superficies.js';
import { aspecto, variante, tono, plano } from './aspecto.js';
import { MATERIAL, FLOOR, surfaceOf, dibujo, vestido, wallSurface, paredKind, floorSurface } from './materials.js';
import { finishMaterial, realMaterial, lamina, propioMaterial, renueva, TILE } from './acabados.js';
import { IMAGES } from './images.js';
import { DEF } from './catalog.js';
import { triangulos } from './objetos.js';
import { despega, empuja } from './despega.js';

// ------------------------------------------------------------ geometría
const D = Math.PI / 180, euler = new THREE.Euler(), mtx = new THREE.Matrix4(), nmt = new THREE.Matrix3(), v = new THREE.Vector3(), nv = new THREE.Vector3();
const COS = Math.cos(38 * D);

function boxGeo(o) {
  const [x, y, z] = o.s, r = Math.min(o.r, x / 2.1, y / 2.1, z / 2.1);
  const g = r > .0005 ? new RoundedBoxGeometry(x, y, z, o.seg || 2, r) : new THREE.BoxGeometry(x, y, z).toNonIndexed();
  return { pos: g.attributes.position.array, nor: g.attributes.normal.array };
}
/** Piel entre secciones con normales suaves salvo en aristas vivas. */
function loftGeo(o) {
  const P = o.skin || o.rings.map(r => ringPoints(r, o.n)), n = P[0].length, faces = [];
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    faces.push([i * n + j, i * n + k, (i + 1) * n + k], [i * n + j, (i + 1) * n + k, (i + 1) * n + j]);
  }
  const top = (P.length - 1) * n;
  if (o.malla) for (let i = 0; i + 1 < n / 2; i++) { const a = i, b = i + 1, c = n - 2 - i, d = n - 1 - i; faces.push([a, c, b], [a, d, c], [top + a, top + b, top + c], [top + a, top + c, top + d]); } // testas de un terreno: por columnas
  else for (let j = 1; j + 1 < n; j++) faces.push([0, j + 1, j], [top, top + j, top + j + 1]);
  const V = P.flat(), at = V.map(() => []), N = faces.map(([a, b, c]) => {
    const A = V[a], B = V[b], C = V[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
    return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
  });
  const len = N.map(q => Math.hypot(...q));
  const keep = faces.map((_, i) => len[i] > 1e-10);
  faces.forEach((f, i) => keep[i] && f.forEach(q => at[q].push(i)));
  const m = keep.filter(Boolean).length, pos = new Float32Array(m * 9), nor = new Float32Array(m * 9), uvm = (o.s || o.uv || o.cil) && new Float32Array(m * 6), side = n * (P.length - 1) * 2, thick = o.s && Math.hypot(P[0][0][0] - P[0][1][0], P[0][0][1] - P[0][1][1]);
  let w = 0;
  faces.forEach((f, i) => {
    if (!keep[i]) return;
    for (const q of f) {
      let x = 0, y = 0, z = 0;
      for (const j of at[q]) if ((N[i][0] * N[j][0] + N[i][1] * N[j][1] + N[i][2] * N[j][2]) >= COS * len[i] * len[j]) { x += N[j][0]; y += N[j][1]; z += N[j][2]; }
      const l = Math.hypot(x, y, z) || 1;
      if (o.cil) { const j = (i >> 1) % n, c = q % n, r = q / n | 0, k = w / 3 * 2; if (i >= side) { uvm[k] = V[q][0]; uvm[k + 1] = V[q][1]; } else { uvm[k] = (j === n - 1 && !c ? n : c) / n * o.cil.L; uvm[k + 1] = o.cil.z ? V[q][2] : o.cil.v[r]; } } else if (o.uv) uvm.set(o.uv[q / n | 0][q % n], w / 3 * 2); else if (uvm) { const j = (i >> 1) % n, far = q % n === 1 || q % n === 2 ? thick : 0, k = w / 3 * 2; if (i >= side) { uvm[k] = far; uvm[k + 1] = V[q][2]; } else { uvm[k] = o.s[q / n | 0]; uvm[k + 1] = j % 2 ? V[q][2] : far; } } // el dibujo sigue la curva
      pos.set(V[q], w); nor[w++] = x / l; nor[w++] = y / l; nor[w++] = z / l;
    }
  });
  return { pos, nor, uvm };
}
function polyGeo(o) {
  const V = P => P.map(([x, y]) => new THREE.Vector2(x, y)), s = new THREE.Shape(V(o.pts)); for (const h of o.holes || []) s.holes.push(new THREE.Path(V(h)));
  const g = new THREE.ExtrudeGeometry(s, { depth: o.depth, bevelEnabled: false });
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, at = new Map(), out = new Float32Array(nor.length);
  const key = i => `${Math.round(pos[i] * 1e5)},${Math.round(pos[i + 1] * 1e5)},${Math.round(pos[i + 2] * 1e5)}`; // suaviza el canto en las curvas
  for (let i = 0; i < pos.length; i += 3) { const k = key(i), L = at.get(k); L ? L.push(i) : at.set(k, [i]); }
  for (const L of at.values()) for (const i of L) { let x = 0, y = 0, z = 0; for (const j of L) if (nor[i] * nor[j] + nor[i + 1] * nor[j + 1] + nor[i + 2] * nor[j + 2] > COS) { x += nor[j]; y += nor[j + 1]; z += nor[j + 2]; } const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; }
  return { pos, nor: out };
}
/** UV de 0 a 1 sobre la caja del sólido, para que la imagen lo cubra justo una vez. */
function fitUV(pos, [a, b]) {
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let q = 0; q < pos.length; q += 3) { a0 = Math.min(a0, pos[q + a]); a1 = Math.max(a1, pos[q + a]); b0 = Math.min(b0, pos[q + b]); b1 = Math.max(b1, pos[q + b]); }
  return q => [(pos[q + a] - a0) / (a1 - a0), (pos[q + b] - b0) / (b1 - b0)];
}
/** Modelo ya hecho, estirado a su medida. */
function mallaGeo(o) {
  const q = triangulos(o.id, o.parte, o.lod), [a, b, c] = o.esc, pos = new Float32Array(q.pos.length), nor = new Float32Array(q.nor.length); for (let i = 0; i < pos.length; i += 3) { pos[i] = q.pos[i] * a; pos[i + 1] = q.pos[i + 1] * b; pos[i + 2] = q.pos[i + 2] * c; const x = q.nor[i] / a, y = q.nor[i + 1] / b, z = q.nor[i + 2] / c, l = Math.hypot(x, y, z) || 1; nor[i] = x / l; nor[i + 1] = y / l; nor[i + 2] = z / l; }
  return { pos, nor, uvm: q.uv };
}
function dims(o) {
  if (o.t === 'malla3') return [1, 1, 2];
  if (o.t === 'poly') return [1, 1, o.depth];
  if (o.t === 'box') return o.s;
  if (o.skin) return [1, 1, 0];
  let x = 0, y = 0, a = Infinity, b = -Infinity;
  for (const r of o.rings) { x = Math.max(x, r[3] * 2); y = Math.max(y, r[4] * 2); a = Math.min(a, r[2]); b = Math.max(b, r[2]); }
  return [x, y, b - a];
}
/** Obra de hiladas: van siempre horizontales, por alta que sea la pieza. */
export const HILADAS = new Set(['ashlar', 'brick', 'rubble', 'slate', 'rooftile', 'batten', 'corr']);
const geos = new WeakMap();
/** Triángulos de un sólido en sus ejes; se calculan una vez. */
function geo(o) { let g = geos.get(o); if (!g) geos.set(o, g = o.t === 'box' ? boxGeo(o) : o.t === 'malla3' ? mallaGeo(o) : o.t === 'poly' ? polyGeo(o) : loftGeo(o)); return g; }
/** Los mismos triángulos, en su sitio. Ni hojas de plantas ni modelos ya hechos: no comparten caras con nada. */
function colocado(o) {
  if (o.t === 'malla3' || o.uv) return null; const { pos } = geo(o), r = o.rot || [0, 0, 0], P = new Float32Array(pos.length); mtx.makeRotationFromEuler(euler.set(r[0] * D, r[1] * D, r[2] * D, 'ZYX')).setPosition(...o.at); const e = mtx.elements;
  const { nor } = geo(o), canto = o.t === 'box' && o.r > .0005; for (let i = 0; i < pos.length; i += 3) { if (canto) { const j = i - i % 9, a = Math.abs(nor[j]) + Math.abs(nor[j + 3]) + Math.abs(nor[j + 6]), b = Math.abs(nor[j + 1]) + Math.abs(nor[j + 4]) + Math.abs(nor[j + 7]), c = Math.abs(nor[j + 2]) + Math.abs(nor[j + 5]) + Math.abs(nor[j + 8]); if (Math.max(a, b, c) < 2.9999) continue; } // de los cantos redondeados, solo las caras grandes
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return P;
}
/** Lo mismo con las partes de un objeto. */
export const separaCaras = groups => despega(Object.values(groups).flat(), colocado);
/** Piezas de la casa sin caras que se pisen: se llama con todas juntas antes de dibujarlas. */
export function sinParpadeo(L) { despega(L.filter(q => q.k !== 'terreno').flatMap(q => q.solids), colocado, .002); return L; }
/** Une sólidos en una geometría; las UV se proyectan por caras con la veta a lo largo de la pieza. */
export function mergeSolids(solids, tex, tile = null) {
  const parts = solids.map(geo), en = [0, 0, 0];
  const total = parts.reduce((s, p) => s + p.pos.length, 0);
  const P = new Float32Array(total), N = new Float32Array(total), UV = new Float32Array(total / 3 * 2); const real = tex?.startsWith('foto:') && MATERIAL[tex.slice(5)].foto; let [tu, tv] = real ? [real.size, real.size] : TILE[tex] || [1, 1];
  if (tile && tex) { const a = tile[0] / Math.max(1, Math.round(tile[0] / tu)), b = tv * a / tu; tu = a; tv = tile[1] / Math.max(1, Math.round(tile[1] / b)); } // entre piezas modulares el dibujo sigue sin corte
  let w = 0;
  parts.forEach(({ pos, nor, uvm }, i) => {
    const o = solids[i]; if (o.uv && tex !== 'atlas' || o.t === 'malla3' && tex !== 'propio') uvm = null; const s = dims(o), long = s.indexOf(Math.max(...s)), shift = tex === 'wood' ? (i * .37) % 1 : 0;
    const r = o.rot || [0, 0, 0], uv = o.fit && fitUV(pos, o.fit);
    mtx.makeRotationFromEuler(euler.set(r[0] * D, r[1] * D, r[2] * D, 'ZYX')).setPosition(...o.at); nmt.setFromMatrix4(mtx);
    let gu = 0, gv = 1, up = -1; if (HILADAS.has(tex && basico(tex)) || real?.hiladas) { const e = mtx.elements, U = [2, 6, 10].map(j => Math.abs(e[j])); up = U.indexOf(Math.max(...U)); }
    for (let q = 0; q < pos.length; q += 3, w += 3) {
      if (!uv && q % 9 === 0) { // por triángulo: se proyecta sobre el eje al que mira, con la veta a lo largo
        const a = Math.abs(nor[q] + nor[q + 3] + nor[q + 6]), b = Math.abs(nor[q + 1] + nor[q + 4] + nor[q + 7]), c = Math.abs(nor[q + 2] + nor[q + 5] + nor[q + 8]), ax = a >= b && a >= c ? 0 : b >= c ? 1 : 2, r0 = ax === 0 ? 1 : 0, r1 = ax === 2 ? 1 : 2;
        gu = long === r1 ? r1 : r0; gv = gu === r0 ? r1 : r0; if (up >= 0 && up !== ax) { gv = up; gu = 3 - ax - up; }
      }
      if (uv) UV.set(uv(q), w / 3 * 2); else if (uvm) { UV[w / 3 * 2] = uvm[q / 3 * 2] / tu; UV[w / 3 * 2 + 1] = uvm[q / 3 * 2 + 1] / tv; }
      else { UV[w / 3 * 2] = pos[q + gu] / tu + shift; UV[w / 3 * 2 + 1] = pos[q + gv] / tv + shift * 1.7; }
      v.set(pos[q], pos[q + 1], pos[q + 2]).applyMatrix4(mtx); nv.set(nor[q], nor[q + 1], nor[q + 2]).applyMatrix3(nmt);
      if (o.em) { v.toArray(en); empuja(o.em, en); v.fromArray(en); }
      P[w] = v.x; P[w + 1] = v.z; P[w + 2] = -v.y; N[w] = nv.x; N[w + 1] = nv.z; N[w + 2] = -nv.y;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  return g;
}

// ------------------------------------------------------------ materiales
const matCache = new Map();
const luzCache = new Map(), PROGRAMA = {};
/** Lo que se ve en una pantalla encendida: un paisaje en la tele y un escritorio en el ordenador. */
function programa(v) {
  if (PROGRAMA[v]) return PROGRAMA[v]; const c = Object.assign(document.createElement('canvas'), { width: 256, height: 144 }), g = c.getContext('2d'), cielo = (L, y) => { const q = g.createLinearGradient(0, 0, 0, y); L.forEach((k, i) => q.addColorStop(i / (L.length - 1), k)); g.fillStyle = q; g.fillRect(0, 0, 256, 144); };
  const sierra = (color, y, alto, paso) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, 144); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y - alto * (Math.sin(x / paso) + .5 * Math.sin(x / paso * 2.3 + 1))); g.lineTo(256, 144); g.fill(); };
  if (v === 'tele') { cielo(['#3f7fc4', '#a9d3ee', '#ffe3b0'], 100); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(186, 58, 11, 0, 7); g.fill(); sierra('#6f8fb0', 82, 13, 31); sierra('#4c7a68', 100, 9, 23); sierra('#2f5a3c', 122, 6, 40); }
  else { cielo(['#24508f', '#4f8fc7'], 144); g.fillStyle = '#eef3f7'; g.fillRect(34, 22, 122, 82); g.fillStyle = '#c9d6e2'; g.fillRect(34, 22, 122, 9); g.fillStyle = '#7d93a8'; for (let i = 0; i < 6; i++) g.fillRect(42, 40 + i * 9, [92, 74, 100, 60, 88, 46][i], 3); g.fillStyle = '#f2c14e'; g.fillRect(172, 40, 52, 36); g.fillStyle = '#16293f'; g.fillRect(0, 133, 256, 11); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return PROGRAMA[v] = t;
}
/** El mismo material, encendido (o: 1) o apagado (o: 0). `v`: dibujo de la pantalla. */
function conInterruptor({ o, v, ...sel }) {
  const base = sel.foto ? photo(sel.foto) : material(sel), glow = !sel.foto && MATERIAL[sel.id].glow; if (glow ? o : !o || sel.id === 'vidrio') return base; const k = `${base.uuid}${o}${v || ''}`; if (luzCache.has(k)) return luzCache.get(k);
  const m = base.clone(); m.userData = base.userData; if (!o) { m.emissive.set(0); m.emissiveMap = null; m.color.multiplyScalar(sel.id === 'neon' ? .3 : .7); }
  else if (sel.foto) { m.color.set('#222222'); m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .85; } else if (v && !m.map) { m.color.set('#10151b'); m.emissive.set('#ffffff'); m.emissiveMap = programa(v); m.emissiveIntensity = .85; }
  else { if (m.map) { m.emissiveMap = m.map; m.emissive.set('#ffffff'); } else m.emissive.copy(m.color).lerp(new THREE.Color(sel.lz === 'calor' ? '#ff5a1a' : '#a9d0e8'), .6); m.emissiveIntensity = .8; }
  m.name = `${base.name} ${o ? 'encendida' : 'apagada'}`; if (luzCache.size > 200) luzCache.clear(); luzCache.set(k, m); return m;
}
/** Los materiales se comparten entre muebles: menos cambios de estado y menos memoria. */
export function material(raw) {
  if (raw.o !== undefined) return conInterruptor(raw);
  const sel = vestido(raw);
  const { id, color, t } = sel, d = MATERIAL[id]; if (t) return skin(t, color, d); const s = surfaceOf(sel); if (s) return finishMaterial(s); if (d.foto) return realMaterial(d, color);
  const key = id + color + aspecto(); if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: plano() ? 1 : d.rough, metalness: plano() ? 0 : d.metal, name: d.name });
  if (d.atlas) m.map = lamina(d.lamina || 'hojas');
  if (d.glass) Object.assign(m, { transparent: true, opacity: .22, depthWrite: false });
  if (d.glow) { m.emissive.set(color); m.emissiveIntensity = .55; }
  if (matCache.size > 300) matCache.clear();
  matCache.set(key, m); return m;
}
const photoCache = new Map();
let redraw = () => {};
export const onTexture = f => { redraw = f; };
/** Material con una imagen importada; se redibuja la escena cuando termina de cargar. */
function photo(id) {
  if (photoCache.has(id)) return photoCache.get(id);
  const t = new THREE.TextureLoader().load(IMAGES.get(id).src, () => redraw()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .6, name: 'Imagen' }); photoCache.set(id, m); return m;
}
const skins = new Map(), bases = new Map();
/** Imagen compartida por todas las variantes de tamaño y giro: se sube una sola vez a la gráfica. */
function base(id) {
  let b = bases.get(id);
  if (!b) { b = { uses: new Set(), ready: false }; bases.set(id, b); b.tex = new THREE.TextureLoader().load(IMAGES.get(id).src, () => { b.ready = true; for (const t of b.uses) t.needsUpdate = true; redraw(); }); b.tex.colorSpace = THREE.SRGBColorSpace; b.tex.anisotropy = 8; }
  return b;
}
/** Material con una textura importada. Las UV van en metros, así que el tamaño es el real. */
export function skin(t, color, d = {}) {
  const key = JSON.stringify([t, color, d.id]); if (skins.has(key)) return skins.get(key);
  if (skins.size > 240) { for (const m of skins.values()) { bases.get(m.userData.img)?.uses.delete(m.map); m.map.dispose(); m.dispose(); } skins.clear(); }
  const b = base(t.img), map = b.tex.clone(); map.wrapS = map.wrapT = t.soft ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  map.repeat.set(1 / t.size, IMAGES.get(t.img).ar / t.size); map.rotation = t.rot * Math.PI / 180; b.uses.add(map); if (!b.ready) map.version = 0; // se activa al cargar la imagen
  // repeat se aplica después de girar: se compensa para no deformar la imagen
  map.matrixAutoUpdate = false; const c = Math.cos(map.rotation), s = Math.sin(map.rotation), [x, y] = [map.repeat.x, map.repeat.y]; map.matrix.set(x * c, x * s, 0, -y * s, y * c, 0, 0, 0, 1);
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: t.rough, metalness: d.metal ? .6 : 0, name: 'Textura' }); m.userData = { img: t.img, size: t.size };
  if (t.relief) { m.bumpMap = map; m.bumpScale = t.relief * 4; }
  if (d.glass) Object.assign(m, { transparent: true, opacity: .6, depthWrite: false });
  if (d.glow) { m.emissive.set(color); m.emissiveMap = map; m.emissiveIntensity = .55; }
  skins.set(key, m); return m;
}
export const wallMaterial = (room, w) => room.wallT ? skin(room.wallT, room.wall) : finishMaterial(wallSurface(room, w));
export const floorMaterial = (room, w) => room.floorT ? skin(room.floorT, room.floorColor) : FLOOR[room.floor].foto ? material({ id: room.floor, color: room.floorColor }) : finishMaterial(floorSurface(room, w));
export const floorTex = room => room.floorT ? null : FLOOR[room.floor].foto ? dibujo({ id: room.floor, color: room.floorColor }) : variante(FLOOR[room.floor].tex);
/** Vuelve a preparar los materiales guardados tras cambiar de aspecto. */
export const renovar = () => { renueva(); for (const M of [matCache, luzCache, photoCache, skins, plainCache]) for (const m of M.values()) m.needsUpdate = true; };

const plainCache = new Map();
/** Malla de una pieza de la casa (house.js). */
export function houseMesh({ k, mat, solids }, separa = false) {
  let m, tex = null;
  if (mat.floor) { m = floorMaterial(mat.floor, mat.w); tex = floorTex(mat.floor); } else if (mat.wall) { m = wallMaterial(mat.wall, mat.w); tex = mat.wall.wallT ? null : variante(paredKind()); } else if (mat.m) { m = material(mat.m); tex = dibujo(mat.m); }
  else { const key = mat.glass ? 'vidrio' : mat.flat + mat.rough; m = plainCache.get(key); if (!m) plainCache.set(key, m = mat.glass ? new THREE.MeshStandardMaterial({ color: '#9cc6d6', roughness: .05, transparent: true, opacity: .38, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: mat.flat, roughness: mat.rough })); }
  return porLuz(solids).flatMap(([todos, lz]) => lz ? encendidas(todos, lz, separa, k, on => material({ ...mat.m, o: on }), tex) : partes(todos, separa).map(([L, mv]) => { const mesh = suelta(new THREE.Mesh(mergeSolids(L, tex), m), mv); mesh.name = k; mesh.receiveShadow = true; mesh.castShadow = !mat.glass && k !== 'terreno'; return mesh; }));
}
const r4 = L => L ? L.map(v => Math.round(v * 1e4) / 1e4 || 0) : 0;
/** Lo que se mueve igual lleva la misma clave, aunque sea de otro material. */
export const claveMv = m => JSON.stringify([r4(m.p), r4(m.e), m.a || 0, r4(m.d), m.ab ? 1 : 0]);
/** Separa lo quieto de cada pieza que se abre: [[sólidos, mv]]. `separa`: true, false o 'paso' (solo las puertas que se cruzan). */
export function partes(solids, separa) {
  if (separa && !(solids = separa !== true ? solids.filter(s => !s.dentro) : solids).length) return []; if (separa === 'nada' || !separa || !solids.some(s => s.mv)) return [[solids]]; const by = new Map(), fijo = [];
  for (const s of solids) { if (!s.mv || separa === 'paso' && !s.mv.paso) { fijo.push(s); continue; } const k = claveMv(s.mv); by.has(k) ? by.get(k)[0].push(s) : by.set(k, [[s], s.mv]); } return [...(fijo.length ? [[fijo]] : []), ...by.values()];
}
const eje = v => new THREE.Vector3(v[0], v[2], -v[1]);
/** Pone el origen de la malla en su bisagra. */
export function suelta(mesh, mv) {
  if (!mv) return mesh; const p = eje(mv.p); mesh.geometry.translate(-p.x, -p.y, -p.z); mesh.position.copy(p); mesh.userData.mv = { k: claveMv(mv), p, e: mv.e && eje(mv.e), a: mv.a || 0, d: mv.d && eje(mv.d), c: mv.c && eje(mv.c), paso: !!mv.paso, ab: !!mv.ab, s: mv.s || sonido(mv), manda: !!mv.manda }; return mesh;
}
/** Las hojas de un mismo hueco se abren juntas. */
export const grupoMv = m => m.c ? JSON.stringify(m.c.toArray().map(v => +v.toFixed(3))) : m.k;
/** 0: nada se abre; 1: sí; 2: todo lo que se mueve está dibujado abierto. */
export const seAbre = solids => { const L = solids.filter(s => s.mv); return !L.length ? 0 : L.every(s => s.mv.ab) ? 2 : 1; };
/** Coloca una pieza móvil: t = 0 como está dibujada, t = 1 en la otra posición. */
export function abrir(mesh, t) { const m = mesh.userData.mv; if (m.e) mesh.quaternion.setFromAxisAngle(m.e, m.a * t * Math.PI / 180); mesh.position.copy(m.p); if (m.d) mesh.position.addScaledVector(m.d, t); }

/** Mallas de lo que brilla. Al exportar por partes, una por punto de luz y con el origen en él. */
function encendidas(solids, lz, separa, k, mat, tex, tile) {
  const aparte = separa && separa !== 'nada', on = lz.on || aparte && JUEGO.vivo; if (lz.oc && !on) return []; const by = new Map(); for (const s of solids) { const q = aparte ? r4(s.lz.p).join() : ''; by.has(q) ? by.get(q).push(s) : by.set(q, [s]); }
  return [...by.values()].map(L => { const m = new THREE.Mesh(mergeSolids(L, tex, tile), mat(on ? 1 : 0)); m.name = k; m.castShadow = m.receiveShadow = false; if (aparte) { const z = L[0].lz, p = eje(z.p); m.geometry.translate(-p.x, -p.y, -p.z); m.position.copy(p); m.userData.lz = { ...z, k: r4(z.p).join() }; } else m.userData.lista = L; return m; });
}
/** w: desgaste { e, m } que le toca al objeto. */
export function itemMeshes(groups, item, w = null, separa = false) {
  const L = mallasDe(groups, item, w, separa), d = DEF[item.type]; if (!d.castillo || !item.id) return L; const f = 1 + (item.id * 5 % 7 - 3) * .00035, y = (item.id * 3 % 5) * .0012; // dos piezas de castillo pegadas tampoco comparten plano
  for (const m of L) { m.geometry.scale(f, f, f); m.position.multiplyScalar(f); m.position.y += y; const v = m.userData.mv; if (v) { v.p = v.p.clone().multiplyScalar(f); v.p.y += y; } } return L;
}
function mallasDe(groups, item, w, separa) {
  const tile = item.tile || DEF[item.type].fitTile?.(item.p); separaCaras(groups);
  return Object.entries(groups).filter(([, L]) => L.length).flatMap(([k, lista]) => porLuz(lista).flatMap(([todos, lz]) => lz ? encendidas(todos, lz, separa, k, o => material(k.startsWith('imagen') ? { foto: k.slice(7) || item.img, o } : { ...item.m[k], o, lz: lz.t, ...(!item.m[k].t && lz.v && { v: lz.v }) }), null, tile) : partes(todos, separa).flatMap(([solids, mv]) => {
    if (k.startsWith('imagen')) { const mesh = new THREE.Mesh(mergeSolids(solids, solids[0].uv && 'atlas'), photo(k.slice(7) || item.img)); mesh.name = k; mesh.castShadow = mesh.receiveShadow = true; return suelta(mesh, mv); }
    if (MATERIAL[item.m[k].id].propio && !item.m[k].t && solids[0].foto) { const by = new Map(); for (const s of solids) by.set(s.foto, [...(by.get(s.foto) || []), s]); return [...by].map(([f, L]) => { const m = new THREE.Mesh(mergeSolids(L, 'propio'), propioMaterial(f, tono(item.m[k].color), plano())); m.name = k; m.castShadow = m.receiveShadow = true; return suelta(m, mv); }); }
    const sel = w ? { ...item.m[k], w } : item.m[k], d = MATERIAL[sel.id], mesh = new THREE.Mesh(mergeSolids(solids, d.atlas && !sel.t ? 'atlas' : dibujo(sel), tile), material(sel));
    mesh.name = k; mesh.castShadow = !d.glass; mesh.receiveShadow = !d.glow; return suelta(mesh, mv);
  })));
}
