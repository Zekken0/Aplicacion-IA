import { clamp, lerp, smoothstep } from './noise.js';

// Curva Catmull-Rom por los puntos [x, z], muestreada cada `step` metros.
export function sampleCurve(points, step) {
  if (points.length < 2) return points.map((p) => [...p]);
  const out = [], P = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  out.push([...points[points.length - 1]]);
  return out;
}

// Camino: nivela el suelo. Río: excava el cauce y siempre baja.
export function carvePath(t, points, { mode = 'road', width = 6, edge = 6, depth = 3, layer = 5 }) {
  const curve = sampleCurve(points, Math.max(t.cell, 0.5));
  if (curve.length < 2) return null;
  let H = curve.map((p) => t.heightAt(p[0], p[1]));
  for (let pass = 0; pass < 40; pass++) H = H.map((h, i) => (i && i < H.length - 1 ? (H[i - 1] + 2 * h + H[i + 1]) / 4 : h));
  if (mode === 'river') {
    if (H[0] < H[H.length - 1]) { H.reverse(); curve.reverse(); }
    for (let i = 1; i < H.length; i++) H[i] = Math.min(H[i], H[i - 1]);
  }
  const half = width / 2, reach = half + edge, n = t.res;
  const g = (v) => clamp(v, 0, n - 1);
  const xs = curve.map((p) => p[0]), zs = curve.map((p) => p[1]);
  const lo = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), hi = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity);
  const r = { x0: g(Math.floor(t.toGrid(lo(xs) - reach))), x1: g(Math.ceil(t.toGrid(hi(xs) + reach))), z0: g(Math.floor(t.toGrid(lo(zs) - reach))), z1: g(Math.ceil(t.toGrid(hi(zs) + reach))) };
  const w = r.x1 - r.x0 + 1, dist = new Float32Array(w * (r.z1 - r.z0 + 1)).fill(Infinity), target = new Float32Array(dist.length);
  for (let s = 0; s < curve.length - 1; s++) {
    const [ax, az] = curve[s], [bx, bz] = curve[s + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const i0 = g(Math.floor(t.toGrid(Math.min(ax, bx) - reach))), i1 = g(Math.ceil(t.toGrid(Math.max(ax, bx) + reach)));
    const j0 = g(Math.floor(t.toGrid(Math.min(az, bz) - reach))), j1 = g(Math.ceil(t.toGrid(Math.max(az, bz) + reach)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = t.toWorld(i), z = t.toWorld(j), u = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1);
      const d = Math.hypot(x - ax - ex * u, z - az - ez * u), k = (j - r.z0) * w + i - r.x0;
      if (d < dist[k]) { dist[k] = d; target[k] = lerp(H[s], H[s + 1], u); }
    }
  }
  for (let j = r.z0; j <= r.z1; j++) for (let i = r.x0; i <= r.x1; i++) {
    const q = (j - r.z0) * w + i - r.x0, d = dist[q];
    if (d > reach) continue;
    const k = j * n + i, f = 1 - smoothstep(half, reach, d);
    const goal = mode === 'river' ? target[q] - depth * (1 - smoothstep(half * 0.3, half + edge * 0.4, d)) : target[q];
    t.heights[k] = lerp(t.heights[k], goal, f);
    if (d < half + edge * 0.3) t.grass[k] = 0;
    t.paint(k, layer, 1 - smoothstep(half * 0.85, half + Math.min(edge, t.cell * 2 + 0.5), d));
  }
  // Superficie del río: baja con el cauce y sus bordes quedan metidos en las orillas.
  if (mode === 'river') { const each = Math.max(1, Math.round(4 / Math.max(t.cell, 0.5))); r.river = curve.map((p, i) => [p[0], H[i] - depth * 0.35, p[1]]).filter((_, i) => i % each === 0 || i === curve.length - 1); r.half = half + edge * 0.4; }
  return r;
}

// Cinta de agua a partir de su línea central.
export function ribbon(points, half) {
  const pos = [], idx = [], place = [], dir = [], across = 6; let along = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    if (i) along += Math.hypot(p[0] - points[i - 1][0], p[2] - points[i - 1][2]);
    for (let k = 0; k <= across; k++) { const s = ((k / across) * 2 - 1) * half; pos.push(p[0] - (dz / l) * s, p[1], p[2] + (dx / l) * s); place.push(s, along); dir.push(dx / l, dz / l); }
    if (i) for (let k = 0; k < across; k++) { const c = i * (across + 1) + k, d = c - across - 1; idx.push(d, d + 1, c, d + 1, c + 1, c); }
  });
  return { position: new Float32Array(pos), index: new Uint32Array(idx), place: new Float32Array(place), dir: new Float32Array(dir) };
}
