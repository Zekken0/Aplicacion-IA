// Reparte puntos dentro de un disco respetando separación, pendiente y altura.
export class ScatterGrid {
  constructor(spacing) { this.s = Math.max(spacing, 0.05); this.map = new Map(); }
  key(x, z) { return `${Math.floor(x / this.s)},${Math.floor(z / this.s)}`; }
  add(x, z) { const k = this.key(x, z), a = this.map.get(k); if (a) a.push([x, z]); else this.map.set(k, [[x, z]]); }
  free(x, z) {
    const cx = Math.floor(x / this.s), cz = Math.floor(z / this.s);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      for (const p of this.map.get(`${cx + i},${cz + j}`) || []) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < this.s * this.s) return false;
    }
    return true;
  }
}

export function scatterPoints(t, grid, { x, z, radius, maxSlope = 35, minHeight = -Infinity, layer = -1, attempts, skip = null }, rnd) {
  const out = [];
  for (let k = 0; k < attempts; k++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * radius, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (!t.inside(px, pz)) continue;
    const y = t.heightAt(px, pz);
    if (y < minHeight || t.slopeAt(px, pz) > maxSlope) continue;
    if (layer >= 0 && t.getWeight(Math.round(t.toGrid(pz)) * t.res + Math.round(t.toGrid(px)), layer) < 128) continue;
    if (skip?.(px, pz, y) || !grid.free(px, pz)) continue;
    grid.add(px, pz);
    out.push([px, y, pz]);
  }
  return out;
}
