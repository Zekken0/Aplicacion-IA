// Convierte los sólidos neutros en mallas de three.js: una sola malla por material y mueble.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
import { ringPoints } from './solids.js';
import { MATERIAL, FLOOR } from './materials.js';
import { IMAGES } from './images.js';

// ------------------------------------------------------------ geometría
const TILE = { wood: [1.2, .5], fabric: [.16, .16], leather: [.5, .5], marble: [1.6, 1.6], stone: [1.4, 1.4], planks: [1.92, 1.92], tiles: [1.2, 1.2], brick: [.96, .96], rubble: [1.8, 1.8], siding: [2, .96], rooftile: [1.2, 1.2], slate: [1.2, 1.2], leaves: [1, 1], thatch: [1, 1], panel: [1.6, 1.6] };
const D = Math.PI / 180, euler = new THREE.Euler(), mtx = new THREE.Matrix4(), nmt = new THREE.Matrix3(), v = new THREE.Vector3(), nv = new THREE.Vector3();
const COS = Math.cos(38 * D);

function boxGeo(o) {
  const [x, y, z] = o.s, r = Math.min(o.r, x / 2.1, y / 2.1, z / 2.1);
  const g = r > .0005 ? new RoundedBoxGeometry(x, y, z, 2, r) : new THREE.BoxGeometry(x, y, z).toNonIndexed();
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
  for (let j = 1; j + 1 < n; j++) faces.push([0, j + 1, j], [top, top + j, top + j + 1]);
  const V = P.flat(), at = V.map(() => []), N = faces.map(([a, b, c]) => {
    const A = V[a], B = V[b], C = V[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
    return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
  });
  const len = N.map(q => Math.hypot(...q));
  const keep = faces.map((_, i) => len[i] > 1e-10);
  faces.forEach((f, i) => keep[i] && f.forEach(q => at[q].push(i)));
  const m = keep.filter(Boolean).length, pos = new Float32Array(m * 9), nor = new Float32Array(m * 9);
  let w = 0;
  faces.forEach((f, i) => {
    if (!keep[i]) return;
    for (const q of f) {
      let x = 0, y = 0, z = 0;
      for (const j of at[q]) if ((N[i][0] * N[j][0] + N[i][1] * N[j][1] + N[i][2] * N[j][2]) >= COS * len[i] * len[j]) { x += N[j][0]; y += N[j][1]; z += N[j][2]; }
      const l = Math.hypot(x, y, z) || 1;
      pos.set(V[q], w); nor[w++] = x / l; nor[w++] = y / l; nor[w++] = z / l;
    }
  });
  return { pos, nor };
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
function dims(o) {
  if (o.t === 'poly') return [1, 1, o.depth];
  if (o.t === 'box') return o.s;
  if (o.skin) return [1, 1, 0];
  let x = 0, y = 0, a = Infinity, b = -Infinity;
  for (const r of o.rings) { x = Math.max(x, r[3] * 2); y = Math.max(y, r[4] * 2); a = Math.min(a, r[2]); b = Math.max(b, r[2]); }
  return [x, y, b - a];
}
/** Une sólidos en una geometría; las UV se proyectan por caras con la veta a lo largo de la pieza. */
export function mergeSolids(solids, tex) {
  const parts = solids.map(o => o.t === 'box' ? boxGeo(o) : o.t === 'poly' ? polyGeo(o) : loftGeo(o));
  const total = parts.reduce((s, p) => s + p.pos.length, 0);
  const P = new Float32Array(total), N = new Float32Array(total), UV = new Float32Array(total / 3 * 2), [tu, tv] = TILE[tex] || [1, 1];
  let w = 0;
  parts.forEach(({ pos, nor }, i) => {
    const o = solids[i], s = dims(o), long = s.indexOf(Math.max(...s)), shift = tex === 'wood' ? (i * .37) % 1 : 0;
    const r = o.rot || [0, 0, 0], uv = o.fit && fitUV(pos, o.fit);
    mtx.makeRotationFromEuler(euler.set(r[0] * D, r[1] * D, r[2] * D, 'ZYX')).setPosition(...o.at); nmt.setFromMatrix4(mtx);
    let gu = 0, gv = 1;
    for (let q = 0; q < pos.length; q += 3, w += 3) {
      if (!uv && q % 9 === 0) { // por triángulo: se proyecta sobre el eje al que mira, con la veta a lo largo
        const a = Math.abs(nor[q] + nor[q + 3] + nor[q + 6]), b = Math.abs(nor[q + 1] + nor[q + 4] + nor[q + 7]), c = Math.abs(nor[q + 2] + nor[q + 5] + nor[q + 8]), ax = a >= b && a >= c ? 0 : b >= c ? 1 : 2, r0 = ax === 0 ? 1 : 0, r1 = ax === 2 ? 1 : 2;
        gu = long === r1 ? r1 : r0; gv = gu === r0 ? r1 : r0;
      }
      if (uv) UV.set(uv(q), w / 3 * 2);
      else { UV[w / 3 * 2] = pos[q + gu] / tu + shift; UV[w / 3 * 2 + 1] = pos[q + gv] / tv + shift * 1.7; }
      v.set(pos[q], pos[q + 1], pos[q + 2]).applyMatrix4(mtx); nv.set(nor[q], nor[q + 1], nor[q + 2]).applyMatrix3(nmt);
      P[w] = v.x; P[w + 1] = v.z; P[w + 2] = -v.y; N[w] = nv.x; N[w + 1] = nv.z; N[w + 2] = -nv.y;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  return g;
}

// ------------------------------------------------------------ texturas procedurales
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const PAINT = {
  wood(c, S, r) {
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 150; i++) {
      const y = r() * S, a = 3 + r() * 9, k = r() * 6.28;
      c.strokeStyle = `rgba(70,40,20,${.03 + r() * .13})`; c.lineWidth = .6 + r() * 3; c.beginPath();
      for (let x = 0; x <= S; x += 8) { const q = x / S * 6.2832; c.lineTo(x, y + Math.sin(q + k) * a + Math.sin(q * 2 + k * 2) * a * .4); }
      c.stroke();
    }
  },
  fabric(c, S, r) {
    c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, S, S); const n = 32, q = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = r() * .1; c.fillStyle = (i + j) % 2 ? `rgba(255,255,255,${.25 + a})` : `rgba(0,0,0,${.1 + a})`; c.fillRect(i * q, j * q, q - 1, q - 1); }
  },
  leather(c, S, r) { c.fillStyle = '#eee'; c.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${r() * .09})`; c.beginPath(); c.arc(r() * S, r() * S, 1 + r() * 5, 0, 7); c.fill(); } },
  stone(c, S, r) { c.fillStyle = '#eee'; c.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > .5 ? '0,0,0' : '255,255,255'},${r() * .05})`; c.beginPath(); c.arc(r() * S, r() * S, 2 + r() * 40, 0, 7); c.fill(); } },
  marble(c, S, r) {
    c.fillStyle = '#fafafa'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S, a = .6 + r() * .5; c.strokeStyle = `rgba(80,85,95,${.05 + r() * .28})`; c.lineWidth = .5 + r() * 2.4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (r() - .5) * .7; x += Math.cos(a) * 16; y += Math.sin(a) * 16; c.lineTo(x, y); } c.stroke(); }
  },
  planks(c, S, r) {
    const n = 12, q = S / n;
    for (let i = 0; i < n; i++) for (let k = 0, o = r() * S; k < 2; k++) {
      const l = 205 + r() * 48 | 0;
      for (const dx of [0, -S]) { c.fillStyle = `rgb(${l},${l},${l})`; c.fillRect(o + k * S / 2 + dx, i * q, S / 2, q); c.fillStyle = 'rgba(40,20,10,.4)'; c.fillRect(o + k * S / 2 + dx, i * q, 1.5, q); }
    }
    for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(60,30,10,${r() * .08})`; c.fillRect(0, r() * S, S, 1); }
    c.fillStyle = 'rgba(40,20,10,.45)'; for (let i = 0; i < n; i++) c.fillRect(0, i * q, S, 1.5);
  },
  tiles(c, S, r) { c.fillStyle = '#b9b9b9'; c.fillRect(0, 0, S, S); const q = S / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const l = 236 + r() * 16 | 0; c.fillStyle = `rgb(${l},${l},${l})`; c.fillRect(i * q + 2, j * q + 2, q - 4, q - 4); } },
};
Object.assign(PAINT, {
  brick(c, S, r) { c.fillStyle = '#e3ddd6'; c.fillRect(0, 0, S, S); const w = S / 4, h = S / 12; for (let j = 0; j < 12; j++) for (let i = -1; i < 4; i++) { const l = 205 + r() * 50 | 0; c.fillStyle = `rgb(${l},${l - 8},${l - 12})`; for (const k of i < 0 && j % 2 ? [i, i + 4] : i < 0 ? [] : [i]) c.fillRect(k * w + (j % 2) * w / 2 + 2, j * h + 2, w - 4, h - 4); } },
  rubble(c, S, r) { c.fillStyle = '#8f8b84'; c.fillRect(0, 0, S, S); const n = 8, q = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const l = 190 + r() * 60 | 0, a = r() * 10, b = r() * 9; c.fillStyle = `rgb(${l},${l - 4},${l - 10})`; c.beginPath(); c.roundRect((i * q + (j % 2) * q / 2) % S + 3 + a / 2, j * q + 3 + b / 2, q - 6 - a, q - 6 - b, 14); c.fill(); if (i === n - 1 && j % 2) { c.beginPath(); c.roundRect(-q / 2 + 3, j * q + 3 + b / 2, q - 6 - a, q - 6 - b, 14); c.fill(); } } },
  siding(c, S) { const h = S / 6; for (let j = 0; j < 6; j++) { const g = c.createLinearGradient(0, j * h, 0, (j + 1) * h); g.addColorStop(0, '#9a9a9a'); g.addColorStop(.1, '#fff'); g.addColorStop(.9, '#efefef'); g.addColorStop(1, '#c4c4c4'); c.fillStyle = g; c.fillRect(0, j * h, S, h + 1); } },
  rooftile(c, S, r) { c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, S, S); const w = S / 6, h = S / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const l = 205 + r() * 50 | 0, g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, `rgb(${l * .55 | 0},${l * .55 | 0},${l * .55 | 0})`); g.addColorStop(.45, `rgb(${l},${l},${l})`); g.addColorStop(1, `rgb(${l * .6 | 0},${l * .6 | 0},${l * .6 | 0})`); c.fillStyle = g; c.beginPath(); c.roundRect(i * w + 1, j * h - 14, w - 2, h + 11, [0, 0, w / 2, w / 2]); c.fill(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(i * w, j * h, w, 5); } },
  slate(c, S, r) { c.fillStyle = '#777'; c.fillRect(0, 0, S, S); const w = S / 5, h = S / 8; for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const l = 200 + (i < 0 ? 20 : r() * 55) | 0; c.fillStyle = `rgb(${l},${l},${l})`; c.fillRect(i * w + (j % 2) * w / 2 + 1, j * h + 1, w - 2, h - 4); } },
  thatch(c, S, r) { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const l = r() > .45 ? 255 : 50, x = r() * S, y = r() * S; c.strokeStyle = `rgba(${l},${l},${l},${.1 + r() * .25})`; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 10 - 5, y + 14 + r() * 40); c.stroke(); } c.fillStyle = 'rgba(0,0,0,.16)'; for (const y of [0, S / 2]) c.fillRect(0, y, S, 7); },
  panel(c, S) { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, S, S); const h = S / 2; c.strokeStyle = '#8b8f92'; c.lineWidth = 4; for (const [x, y, w, k] of [[0, 0, S * .625, h], [S * .625, 0, S * .375, h], [0, h, S * .375, h], [S * .375, h, S * .625, h]]) { c.strokeRect(x + 2, y + 2, w - 4, k - 4); c.fillStyle = '#9da2a5'; for (const [a, b] of [[14, 14], [w - 20, 14], [14, k - 20], [w - 20, k - 20]]) c.fillRect(x + a, y + b, 6, 6); } },
  leaves(c, S, r) { c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const l = r() > .5 ? 255 : 60; c.fillStyle = `rgba(${l},${l},${l},${.05 + r() * .2})`; c.beginPath(); c.ellipse(r() * S, r() * S, 2 + r() * 7, 1 + r() * 3, r() * 6.3, 0, 7); c.fill(); } },
});
const texCache = {};
function texture(kind) {
  if (!kind) return null;
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 512; PAINT[kind](c.getContext('2d'), 512, rng(11));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return texCache[kind] = t;
}
const matCache = new Map();
/** Los materiales se comparten entre muebles: menos cambios de estado y menos memoria. */
export function material({ id, color, t }) {
  if (t) return skin(t, color, MATERIAL[id]);
  const key = id + color;
  if (matCache.has(key)) return matCache.get(key);
  const d = MATERIAL[id];
  const m = new THREE.MeshStandardMaterial({ color, roughness: d.rough, metalness: d.metal, map: texture(d.tex), name: d.name });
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
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: t.rough, metalness: d.metal ? .6 : 0, name: 'Textura' }); m.userData.img = t.img;
  if (t.relief) { m.bumpMap = map; m.bumpScale = t.relief * 4; }
  if (d.glass) Object.assign(m, { transparent: true, opacity: .6, depthWrite: false });
  if (d.glow) { m.emissive.set(color); m.emissiveMap = map; m.emissiveIntensity = .55; }
  skins.set(key, m); return m;
}
export const wallMaterial = room => room.wallT ? skin(room.wallT, room.wall) : new THREE.MeshStandardMaterial({ color: room.wall, roughness: .95 });
export const floorMaterial = room => room.floorT ? skin(room.floorT, room.floorColor) : new THREE.MeshStandardMaterial({ color: room.floorColor, roughness: FLOOR[room.floor].rough, map: texture(FLOOR[room.floor].tex) });
export const floorTex = room => room.floorT ? null : FLOOR[room.floor].tex;

const plainCache = new Map();
/** Malla de una pieza de la casa (house.js). */
export function houseMesh({ k, mat, solids }) {
  let m, tex = null;
  if (mat.floor) { m = floorMaterial(mat.floor); tex = floorTex(mat.floor); } else if (mat.wall) m = wallMaterial(mat.wall); else if (mat.m) { m = material(mat.m); tex = mat.m.t ? null : MATERIAL[mat.m.id].tex; }
  else { const key = mat.glass ? 'vidrio' : mat.flat + mat.rough; m = plainCache.get(key); if (!m) plainCache.set(key, m = mat.glass ? new THREE.MeshStandardMaterial({ color: '#9cc6d6', roughness: .05, transparent: true, opacity: .38, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: mat.flat, roughness: mat.rough })); }
  const mesh = new THREE.Mesh(mergeSolids(solids, tex), m); mesh.name = k; mesh.receiveShadow = true; mesh.castShadow = !mat.glass && k !== 'terreno'; return mesh;
}

export function itemMeshes(groups, item) {
  return Object.entries(groups).map(([k, solids]) => {
    if (k === 'imagen') { const mesh = new THREE.Mesh(mergeSolids(solids), photo(item.img)); mesh.name = k; mesh.castShadow = mesh.receiveShadow = true; return mesh; }
    const sel = item.m[k], d = MATERIAL[sel.id], mesh = new THREE.Mesh(mergeSolids(solids, sel.t ? null : d.tex), material(sel));
    mesh.name = k; mesh.castShadow = !d.glass; mesh.receiveShadow = !d.glow; return mesh;
  });
}
