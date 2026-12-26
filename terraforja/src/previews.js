import * as THREE from 'three';
import { Terrain } from './core/terrain.js';
import { applyBrush, carveLake } from './core/brushes.js';
import { createNoise } from './core/noise.js';
import { buildPreset, generate, autoPaint } from './core/generate.js';
import { carvePath } from './core/path.js';
import { thumbnail } from './view/viewport.js';

const COLORS = ['#7c9a4b', '#8d6b48', '#85807a', '#d9c08a', '#f2f5f7', '#9a948a', '#5d4a3a', '#5b7a3c'].map((c) => new THREE.Color(c));

export function terrainThumb(t, { sea = null, size = 256, dir = [0.8, 0.85, 1], tint = {} } = {}) {
  const C = COLORS.map((c, i) => (tint[i] ? new THREE.Color(tint[i]) : c));
  const n = t.res, p = new Float32Array(n * n * 3), c = new Float32Array(n * n * 3), ix = [], k = new THREE.Color();
  for (let i = 0; i < n * n; i++) {
    p[i * 3] = t.toWorld(i % n); p[i * 3 + 1] = t.heights[i]; p[i * 3 + 2] = t.toWorld(Math.floor(i / n)); k.set(0, 0, 0);
    for (let l = 0; l < 8; l++) { const w = t.getWeight(i, l) / 255; if (w) k.r += C[l].r * w, k.g += C[l].g * w, k.b += C[l].b * w; }
    c.set([k.r, k.g, k.b], i * 3);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Group(), m = new THREE.MeshLambertMaterial({ vertexColors: true }); o.add(new THREE.Mesh(g, m));
  if (sea !== null) { const w = new THREE.Mesh(new THREE.PlaneGeometry(t.size, t.size).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3d8fb0', transparent: true, opacity: 0.8 })); w.position.y = sea; o.add(w); }
  const url = thumbnail(o, { size, dir }); g.dispose(); m.dispose(); return url;
}
export function presetThumb(p) {
  const t = buildPreset(p, p.relief ? p.size : 512, 129);
  for (let i = 0; i < t.heights.length; i++) t.heights[i] *= 1.15;
  return terrainThumb(t, { sea: p.sea !== null ? p.sea * 1.15 : null, tint: p.tint });
}

// Cada miniatura es la herramienta de verdad aplicada a un terreno pequeño.
const cache = new Map();
export function toolThumb(id, stamp) {
  const key = id + (stamp || ''); if (cache.has(key)) return cache.get(key);
  const t = new Terrain(100, 97), noise = createNoise(12), go = (tool, o = {}, steps = 30) => { for (let i = 0; i < steps; i++) applyBrush(t, { tool, x: 0, z: 0, radius: 34, strength: 0.6, softness: 0.9, noise, target: 0, ...o }, 0.05); };
  const hills = () => { for (let i = 0; i < t.heights.length; i++) t.heights[i] = 13 * noise.fbm((i % 97) * 0.045, Math.floor(i / 97) * 0.045, 4); };
  let path = null, sea = null;
  switch (id) {
    case 'raise': go('raise', {}, 38); break;
    case 'dig': for (let i = 0; i < t.heights.length; i++) t.heights[i] = 1.5 * noise.fbm((i % 97) * 0.05, Math.floor(i / 97) * 0.05, 3); for (let i = 0; i < 40; i++) go('dig', { x: -40 + i * 2, z: 14 * Math.sin(i * 0.16), radius: 13 }, 3); break;
    case 'lake': for (let i = 0; i < t.heights.length; i++) t.heights[i] = 4 * noise.fbm((i % 97) * 0.04, Math.floor(i / 97) * 0.04, 3); path = carveLake(t, { x: 0, z: 0, radius: 46, depth: 9, noise }); break;
    case 'smooth': for (let i = 0; i < t.heights.length; i++) t.heights[i] = 9 * noise.fbm((i % 97) * 0.16, Math.floor(i / 97) * 0.16, 4); go('smooth', { radius: 38, softness: 0.3 }, 90); break;
    case 'flatten': hills(); go('flatten', { target: 5, softness: 0.3 }, 60); break;
    case 'level': go('level', { target: 16, softness: 0.25 }, 90); break;
    case 'noise': go('noise', { radius: 42 }, 60); break;
    case 'terrace': go('raise', { radius: 42 }, 34); go('terrace', { step: 6, radius: 46, softness: 0.2 }, 80); break;
    case 'cliff': for (let i = 0; i < t.heights.length; i++) t.heights[i] = 7 / (1 + Math.exp(-((i % 97) - 48) * 0.16 - noise.fbm(Math.floor(i / 97) * 0.07, 3, 3) * 5)); go('cliff', { radius: 48, softness: 0.4 }, 14); break;
    case 'erode': go('raise', { softness: 0.05, radius: 26 }, 30); go('noise', { radius: 30 }, 30); go('erode', { radius: 48, softness: 0.3 }, 110); break;
    case 'stamp': applyBrush(t, { tool: 'stamp', stamp: stamp || 'mountain', stampHeight: 30, x: 0, z: 0, radius: 46, noise, angle: 0 }, 1); break;
    case 'river': case 'road': hills(); path = { points: [[-50, -14], [-18, 16], [12, -12], [50, 12]], mode: id, width: id === 'road' ? 7 : 8, edge: 8, depth: 7, layer: id === 'road' ? 1 : 3 }; break;
    case 'generate': generate(t, { type: 'montanas', seed: 5, height: 34, scale: 2, erosion: 0 }); break;
    case 'erosion': generate(t, { type: 'montanas', seed: 5, height: 34, scale: 2, erosion: 1 }); break;
  }
  if (path?.level !== undefined) sea = path.level; else if (!path) autoPaint(t, { seed: 3, slope: 38, snow: 2 }); else carvePath(t, path.points, path);
  const url = terrainThumb(t, { size: 192, dir: [0.5, 0.75, 1], sea }); cache.set(key, url); return url;
}
