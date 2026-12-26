import { clamp } from './noise.js';

export const LAYERS = 8;

// Terreno: rejilla de alturas (metros) y pesos de 8 texturas por vértice.
// Está centrado en el origen, con Y hacia arriba.
export class Terrain {
  constructor(size = 512, res = 513) {
    this.size = size;
    this.res = res;
    this.cell = size / (res - 1);
    this.heights = new Float32Array(res * res);
    this.splat = [new Uint8Array(res * res * 4), new Uint8Array(res * res * 4)];
    this.grass = new Uint8Array(res * res); // densidad de pasto, 0..255
    for (let i = 0; i < res * res; i++) this.splat[0][i * 4] = 255;
  }

  bounds() {
    let min = Infinity, max = -Infinity;
    const h = this.heights;
    for (let i = 0; i < h.length; i++) {
      if (h[i] < min) min = h[i];
      if (h[i] > max) max = h[i];
    }
    return { min, max };
  }

  toGrid(v) { return (v + this.size / 2) / this.cell; }
  toWorld(i) { return i * this.cell - this.size / 2; }
  inside(x, z) { const s = this.size / 2; return x >= -s && x <= s && z >= -s && z <= s; }

  heightAt(x, z) {
    const n = this.res;
    const gx = clamp(this.toGrid(x), 0, n - 1), gz = clamp(this.toGrid(z), 0, n - 1);
    const i = Math.min(n - 2, gx | 0), j = Math.min(n - 2, gz | 0);
    const u = gx - i, v = gz - j, h = this.heights, k = j * n + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
  }

  normalAt(x, z) {
    const e = this.cell;
    const nx = this.heightAt(x - e, z) - this.heightAt(x + e, z);
    const nz = this.heightAt(x, z - e) - this.heightAt(x, z + e);
    const l = Math.hypot(nx, 2 * e, nz);
    return [nx / l, (2 * e) / l, nz / l];
  }

  // Pendiente en grados.
  slopeAt(x, z) { return (Math.acos(clamp(this.normalAt(x, z)[1], -1, 1)) * 180) / Math.PI; }

  // Rayo contra el terreno. `bounds` acota el tramo que hay que recorrer.
  raycast(o, d, bounds = this.bounds()) {
    const s = this.size / 2;
    let t0 = 0, t1 = 1e5;
    const slab = (p, v, a, b) => {
      if (Math.abs(v) < 1e-9) return p >= a && p <= b;
      let ta = (a - p) / v, tb = (b - p) / v;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      return t0 <= t1;
    };
    if (!slab(o[0], d[0], -s, s) || !slab(o[1], d[1], bounds.min - 0.5, bounds.max + 0.5) || !slab(o[2], d[2], -s, s)) return null;
    const diff = (t) => o[1] + d[1] * t - this.heightAt(o[0] + d[0] * t, o[2] + d[2] * t);
    let prev = t0;
    if (diff(t0) < 0) return null;
    const step = this.cell;
    for (let t = t0; ; t = Math.min(t + step, t1)) {
      if (diff(t) <= 0) {
        let a = prev, b = t;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (diff(m) > 0) a = m; else b = m; }
        const x = o[0] + d[0] * b, z = o[2] + d[2] * b;
        return { t: b, point: [x, this.heightAt(x, z), z] };
      }
      if (t >= t1) return null;
      prev = t;
    }
  }

  getWeight(index, layer) { return this.splat[layer >> 2][index * 4 + (layer & 3)]; }

  // Lleva el peso de una capa hacia 255 y reparte el resto. La suma siempre es 255.
  paint(index, layer, amount) {
    const cur = this.getWeight(index, layer);
    if (cur === 255 || amount <= 0) return;
    const next = Math.min(255, Math.max(cur + 1, Math.round(cur + (255 - cur) * amount)));
    const k = (255 - next) / (255 - cur);
    let sum = 0;
    for (let l = 0; l < LAYERS; l++) {
      if (l === layer) continue;
      const a = this.splat[l >> 2], p = index * 4 + (l & 3);
      a[p] = Math.floor(a[p] * k);
      sum += a[p];
    }
    this.splat[layer >> 2][index * 4 + (layer & 3)] = 255 - sum;
  }

  setWeights(index, w) {
    let total = 0;
    for (let l = 0; l < LAYERS; l++) total += w[l];
    let sum = 0, best = 0;
    for (let l = 0; l < LAYERS; l++) {
      const v = Math.floor((w[l] / total) * 255);
      this.splat[l >> 2][index * 4 + (l & 3)] = v;
      sum += v;
      if (w[l] > w[best]) best = l;
    }
    this.splat[best >> 2][index * 4 + (best & 3)] += 255 - sum;
  }

  get fullRect() { return { x0: 0, z0: 0, x1: this.res - 1, z1: this.res - 1 }; }

  copyRect(r) {
    const w = r.x1 - r.x0 + 1, h = r.z1 - r.z0 + 1;
    const heights = new Float32Array(w * h), splat = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], grass = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) {
      const k = (r.z0 + j) * this.res + r.x0;
      heights.set(this.heights.subarray(k, k + w), j * w);
      grass.set(this.grass.subarray(k, k + w), j * w);
      for (const s of [0, 1]) splat[s].set(this.splat[s].subarray(k * 4, (k + w) * 4), j * w * 4);
    }
    return { rect: { ...r }, heights, splat, grass };
  }

  pasteRect({ rect: r, heights, splat, grass }) {
    const w = r.x1 - r.x0 + 1, h = r.z1 - r.z0 + 1;
    for (let j = 0; j < h; j++) {
      const k = (r.z0 + j) * this.res + r.x0;
      this.heights.set(heights.subarray(j * w, (j + 1) * w), k);
      this.grass.set(grass.subarray(j * w, (j + 1) * w), k);
      for (const s of [0, 1]) this.splat[s].set(splat[s].subarray(j * w * 4, (j + 1) * w * 4), k * 4);
    }
  }

  clone() {
    const t = new Terrain(this.size, this.res);
    t.heights.set(this.heights);
    t.grass.set(this.grass);
    t.splat.forEach((s, i) => s.set(this.splat[i]));
    return t;
  }

  // Cambia el tamaño en metros o la resolución conservando la forma.
  resampled(size, res) {
    const t = new Terrain(size, res), k = (this.res - 1) / (res - 1);
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const p = j * res + i;
      t.heights[p] = this.heightAt(i * k * this.cell - this.size / 2, j * k * this.cell - this.size / 2);
      const q = Math.round(j * k) * this.res + Math.round(i * k);
      t.grass[p] = this.grass[q];
      for (const s of [0, 1]) for (let c = 0; c < 4; c++) t.splat[s][p * 4 + c] = this.splat[s][q * 4 + c];
    }
    return t;
  }
}

export function unionRect(a, b) {
  if (!a) return b && { ...b };
  if (!b) return a;
  return { x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) };
}
