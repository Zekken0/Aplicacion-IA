import { mulberry32, clamp } from './noise.js';

export const GRASS_TILE = 16; // metros
// El césped se dibuja con trozos del Generador de árboles; `perMeter` sale de su tamaño.
export const GRASS_DEFAULT = { preset: 7, text: null, name: 'Césped realista', cover: 1, scale: 1, perMeter: 0.35 };

// Trozos de una baldosa: [x, y, z, escala, giro] seguidos. Depende solo de la
// densidad pintada y de la posición, así que el resultado es repetible.
export function grassTile(t, cfg, tx, tz, out = []) {
  const count = Math.max(1, Math.round(GRASS_TILE * GRASS_TILE * cfg.perMeter));
  const rnd = mulberry32(Math.imul(tx + 7919, 73856093) ^ Math.imul(tz + 104729, 19349663));
  const x0 = tx * GRASS_TILE - t.size / 2, z0 = tz * GRASS_TILE - t.size / 2, n = t.res, side = Math.ceil(Math.sqrt(count)), cell = GRASS_TILE / side;
  for (let k = 0; k < count; k++) {
    // En cuadrícula desordenada: cubre mejor que el azar puro con muchas menos piezas.
    const x = x0 + ((k % side) + 0.15 + rnd() * 0.7) * cell, z = z0 + (Math.floor(k / side) + 0.15 + rnd() * 0.7) * cell, r = rnd(), s = (0.8 + rnd() * 0.4) * cfg.scale, a = rnd() * 6.283;
    if (!t.inside(x, z)) continue;
    const i = clamp(Math.round(t.toGrid(x)), 0, n - 1), j = clamp(Math.round(t.toGrid(z)), 0, n - 1);
    if (r * 255 >= t.grass[j * n + i]) continue;
    out.push(x, t.heightAt(x, z), z, s, a);
  }
  return out;
}

export function allGrass(t, cfg, limit = Infinity) {
  const m = Math.ceil(t.size / GRASS_TILE), out = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) grassTile(t, cfg, i, j, out);
  const total = out.length / 5;
  if (total <= limit) return { data: out, total };
  // Demasiadas piezas: se conserva una fracción uniforme.
  const keep = limit / total, res = [];
  for (let k = 0; k < total; k++) if (Math.floor((k + 1) * keep) > Math.floor(k * keep)) for (let c = 0; c < 5; c++) res.push(out[k * 5 + c]);
  return { data: res, total };
}
