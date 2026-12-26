import { clamp } from './noise.js';

// El césped del Generador viene en cuadros de unos metros. Se encajan unos con otros sin
// huecos, girados de 90 en 90 grados, y cada brizna se queda solo si su sitio está pintado.
export const GRASS_DEFAULT = { preset: 7, text: null, name: 'Césped realista', cover: 1, scale: 1, extent: 1, fill: 1 }; // fill: cuántas veces hay que solapar los cuadros para tapar el suelo;
export const DIV = 4; // trozos por lado al recortar el borde en los motores
export const MIN_PITCH = 0.5;
const FULL = 2.6; // m² de hoja por m² de suelo

export const pitchOf = (cfg) => Math.max(MIN_PITCH, (cfg.extent * cfg.scale) / Math.sqrt(cfg.cover * (cfg.fill || 1)));
// En el juego los cuadros se solapan menos: allí el césped lleva más detalle y pesa más.
export const gameGrass = (cfg) => ({ ...cfg, fill: Math.min(2, cfg.fill || 1) });
export const hash2 = (a, b) => { let h = Math.imul(a + 7919, 73856093) ^ Math.imul(b + 104729, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Separa una pieza en briznas (triángulos unidos). Devuelve la raíz de cada vértice, el lado
// del cuadro que ocupan y los triángulos de cada brizna.
export function blades(position, index) {
  const n = position.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, ix = index || Uint32Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i + 2 < ix.length; i += 3) { up[find(ix[i])] = find(ix[i + 1]); up[find(ix[i + 1])] = find(ix[i + 2]); }
  const low = new Map(), root = new Float32Array(n * 2), tris = new Map();
  for (let i = 0; i < n; i++) { const r = find(i), y = position[i * 3 + 1], o = low.get(r); if (!o || y < o.y - 1e-4) low.set(r, { y, x: position[i * 3], z: position[i * 3 + 2], n: 1 }); else if (y < o.y + 1e-4) { o.x += position[i * 3]; o.z += position[i * 3 + 2]; o.n++; } }
  for (const o of low.values()) { o.x /= o.n; o.z /= o.n; }
  for (let i = 0; i < n; i++) { const o = low.get(find(i)); root[i * 2] = o.x; root[i * 2 + 1] = o.z; }
  for (let i = 0; i + 2 < ix.length; i += 3) { const r = find(ix[i]); let l = tris.get(r); if (!l) tris.set(r, (l = [])); l.push(ix[i], ix[i + 1], ix[i + 2]); }
  const list = [...tris].map(([r, tri]) => ({ x: low.get(r).x, z: low.get(r).z, tri })), span = (k) => { const v = list.map((b) => b[k]).sort((a, b) => a - b), q = (f) => v[Math.round(f * (v.length - 1))]; return (q(0.98) - q(0.02)) / 0.96; };
  // Hoja por metro cuadrado: con menos de lo necesario se vería el suelo entre las briznas.
  let leaf = 0; const P = (i, k) => position[i * 3 + k];
  for (let i = 0; i + 2 < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], u = [0, 1, 2].map((k) => P(b, k) - P(a, k)), v = [0, 1, 2].map((k) => P(c, k) - P(a, k)); leaf += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
  const extent = Math.max(0.1, span('x'), span('z')); return { root, list, extent, fill: clamp(FULL / (leaf / (extent * extent)), 1, 5) };
}
export const pieceOf = (b, extent) => clamp(Math.floor((b.z / extent + 0.5) * DIV), 0, DIV - 1) * DIV + clamp(Math.floor((b.x / extent + 0.5) * DIV), 0, DIV - 1);

// Cuadro (i, j) de la cuadrícula: centro, escala y cuartos de giro.
export const grassCell = (t, cfg, pitch, i, j) => { const h = hash2(i, j), loose = pitch > cfg.extent * cfg.scale * 1.3 ? pitch * 0.35 : 0; return { x: (i + 0.5) * pitch - t.size / 2 + (hash2(i + 31, j) * 2 - 1) * loose, z: (j + 0.5) * pitch - t.size / 2 + (hash2(i, j + 31) * 2 - 1) * loose, s: cfg.scale, turn: Math.floor(h * 4) }; };
const painted = (t, x, z) => { if (!t.inside(x, z)) return false; const n = t.res - 1, v = t.grass[clamp(Math.round(t.toGrid(z)), 0, n) * t.res + clamp(Math.round(t.toGrid(x)), 0, n)]; return v > 0 && hash2(Math.round(x * 8), Math.round(z * 8)) * 254 < v; };

// Reparto completo para exportar: cuadros enteros y, en los bordes, solo los trozos pintados.
// Cada pieza son cinco números: x, y, z, escala y giro.
export function allGrass(t, base, limit = Infinity) {
  const cfg = gameGrass(base);
  const pitch = pitchOf(cfg), n = Math.ceil(t.size / pitch), full = [], pieces = Array.from({ length: DIV * DIV }, () => []), e = cfg.extent * cfg.scale; let total = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = grassCell(t, cfg, pitch, i, j), a = (c.turn * Math.PI) / 2, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a)), on = [];
    for (let k = 0; k < DIV * DIV; k++) { const u = ((k % DIV) + 0.5) / DIV - 0.5, v = (Math.floor(k / DIV) + 0.5) / DIV - 0.5; if (painted(t, c.x + (u * cs + v * sn) * e, c.z + (-u * sn + v * cs) * e)) on.push(k); }
    if (!on.length) continue; const row = [c.x, t.heightAt(c.x, c.z), c.z, c.s, a];
    if (on.length === DIV * DIV) { full.push(...row); total++; } else for (const k of on) { pieces[k].push(...row); total++; }
  }
  if (total > limit) { const keep = limit / total, thin = (l) => l.filter((_, q) => { const k = Math.floor(q / 5); return Math.floor((k + 1) * keep) > Math.floor(k * keep); }); return { full: thin(full), pieces: pieces.map(thin), total }; }
  return { full, pieces, total };
}
