import { createNoise, hashSeed, mulberry32, smoothstep, lerp, clamp } from './noise.js';

export const SURROUND_TYPES = { continuar: 'Continuar el mapa', llano: 'Llano', colinas: 'Colinas', montanas: 'Montañas', mar: 'Mar abierto' };
export const SURROUND_DEFAULT = { on: true, tipo: 'continuar', altura: 1, semilla: 1, arboles: 120, limites: true };
export const REACH = 5500; // metros hasta donde llega el terreno lejano
const M = 1024;

// Terreno de baja resolución que sigue al borde del mapa hasta el horizonte.
export function surround(t, cfg, sea = null) {
  const H = t.size / 2, N = createNoise(hashSeed(cfg.semilla) + 31), { min, max } = t.bounds(), range = Math.max(max - min, 6), n = t.res;
  // Borde: altura exacta, altura suavizada y pesos de textura, recorriendo el cuadrado.
  const point = (s) => { const k = Math.floor(s) % 4, f = (s - Math.floor(s)) * 2 - 1; return [[f, -1], [1, f], [-f, 1], [-1, -f]][k]; };
  const edge = new Float32Array(M), soft = new Float32Array(M), paint = Array.from({ length: 8 }, () => new Float32Array(M)), softPaint = paint.map(() => new Float32Array(M));
  for (let i = 0; i < M; i++) {
    const [u, v] = point((i / M) * 4), k = Math.round(((v + 1) / 2) * (n - 1)) * n + Math.round(((u + 1) / 2) * (n - 1));
    edge[i] = t.heightAt(u * H, v * H); for (let l = 0; l < 8; l++) paint[l][i] = t.getWeight(k, l) / 255;
  }
  const blur = (src, out) => { const r = Math.round(M / 14); let s = 0; for (let i = -r; i <= r; i++) s += src[(i + M) % M]; for (let i = 0; i < M; i++) { out[i] = s / (2 * r + 1); s += src[(i + r + 1) % M] - src[(i - r + M) % M]; } };
  blur(edge, soft); blur(soft.slice(), soft); paint.forEach((p, l) => blur(p, softPaint[l]));
  const param = (x, z) => { const u = clamp(x / H, -1, 1), v = clamp(z / H, -1, 1), a = Math.abs(x) >= Math.abs(z); return (((a ? (x > 0 ? 1 + (v + 1) / 2 : 3 + (1 - v) / 2) : z > 0 ? 2 + (1 - u) / 2 : (u + 1) / 2) / 4) * M + M) % M; };
  const pick = (a, s) => { const i = Math.floor(s) % M, f = s - Math.floor(s); return a[i] * (1 - f) + a[(i + 1) % M] * f; };
  const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - H), Math.max(0, Math.abs(z) - H));
  const tipo = cfg.tipo, wide = Math.max(t.size * 0.35, 90), f = 1 / Math.max(t.size * 0.55, 160);
  const land = sea === null ? -Infinity : sea + 4;

  function height(x, z) {
    const d = out(x, z), s = param(x, z), base = pick(soft, s), far = smoothstep(0, wide, d), fine = Math.exp(-d / (t.size * 0.07 + 6));
    let b = base, h;
    if (tipo === 'mar') b = lerp(base, (sea ?? min) - 30, smoothstep(0, wide * 1.4, d)); else if (tipo !== 'continuar') b = lerp(base, Math.max(base, land), smoothstep(0, wide, d));
    const wx = x * f + N.fbm(x * f * 0.7 + 5, z * f * 0.7, 2) * 0.6, wz = z * f + N.fbm(x * f * 0.7, z * f * 0.7 + 5, 2) * 0.6, n01 = clamp(N.fbm(wx, wz, 4) * 0.8 + 0.5, 0, 1);
    if (tipo === 'montanas') h = Math.pow(N.ridged(wx * 0.55, wz * 0.55, 5, 0.42), 1.2) * Math.max(range, 90) * 1.7 * smoothstep(0, wide * 4, d);
    else if (tipo === 'colinas') h = Math.pow(n01, 1.4) * Math.max(range * 0.8, 35) * far;
    else if (tipo === 'llano') h = (n01 - 0.3) * 8 * far;
    else if (tipo === 'mar') h = (n01 - 0.5) * 6 * far;
    else h = (n01 - 0.42) * clamp(range * 0.55, 6, 70) * far * (sea !== null && base < sea - 1 ? 0.15 : 1); // el mar sigue siendo mar
    if (sea !== null && tipo === 'continuar') b -= 28 * smoothstep(0, t.size * 0.8 + 40, d) * smoothstep(0, 3, sea - base); // el fondo del mar sigue bajando
    const y = b + (pick(edge, s) - base) * fine + h * cfg.altura;
    // Junto a tierra firme no aparecen charcos: solo hay mar donde el borde ya era mar.
    return sea === null || tipo === 'mar' ? y : Math.max(y, Math.min(base, sea + 2) - 1.5 * fine);
  }
  // La nieve empieza a la altura en que aparece dentro del mapa.
  let snow = Infinity; for (let k = 0; k < n * n; k += 7) if (t.splat[1][k * 4] > 140 && t.heights[k] < snow) snow = t.heights[k];
  function weights(x, z, h, slope) {
    const d = out(x, z), s = param(x, z), k = smoothstep(0, 25, d), w = paint.map((p, l) => lerp(pick(p, s), pick(softPaint[l], s), k)), a = smoothstep(4, 60, d), put = (l, v) => { v *= a; for (let i = 0; i < 8; i++) w[i] *= 1 - v; w[l] += v; };
    put(2, smoothstep(0.55, 0.85, slope)); if (h > snow) put(4, smoothstep(snow, snow + 25, h) * (1 - smoothstep(0.8, 1.2, slope))); if (sea !== null) put(3, 1 - smoothstep(sea + 1.5, sea + 4, h));
    const sum = w.reduce((p, c) => p + c, 0) || 1; return w.map((v) => v / sum);
  }
  const slopeAt = (x, z, e = 6) => Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);

  function mesh(per = 80, rings = 46) {
    const count = per * 4, pos = new Float32Array(count * rings * 3), all = [], idx = [];
    for (let r = 0; r < rings; r++) {
      const d = r === 0 ? 0 : (t.size * 0.012 + 1) * (REACH / (t.size * 0.012 + 1)) ** ((r - 1) / (rings - 2)), k = 1 + d / H;
      for (let i = 0; i < count; i++) { const [u, v] = point((i / count) * 4), x = u * H * k, z = v * H * k, o = r * count + i, y = r === 0 ? t.heightAt(x, z) : height(x, z); pos.set([x, y, z], o * 3); all.push(weights(x, z, y, r === 0 ? 0 : slopeAt(x, z, Math.max(3, d * 0.04)))); }
      if (r) for (let i = 0; i < count; i++) { const a = (r - 1) * count + i, b = (r - 1) * count + ((i + 1) % count); idx.push(a, b, a + count, b, b + count, a + count); }
    }
    // Se usan las cuatro texturas que más aparecen.
    const total = Array.from({ length: 8 }, (_, l) => all.reduce((s, w) => s + w[l], 0)), layers = [...total.keys()].sort((a, b) => total[b] - total[a]).slice(0, 4), weight = new Float32Array(all.length * 4);
    all.forEach((w, i) => { const v = layers.map((l) => w[l]), s = v.reduce((a, b) => a + b, 0); if (s < 1e-3) v[0] = 1; const q = s < 1e-3 ? 1 : s; v.forEach((c, k) => (weight[i * 4 + k] = c / q)); });
    return { position: pos, index: new Uint32Array(idx), layers, weight };
  }
  // Árboles sueltos cerca del borde, para que el bosque no se corte de golpe.
  function trees(count) {
    const rnd = mulberry32(hashSeed(cfg.semilla) + 77), list = [];
    for (let k = 0; k < count * 12 && list.length < count; k++) {
      const a = rnd() * Math.PI * 2, r = t.size * (0.5 + rnd() * 0.75), x = Math.cos(a) * r, z = Math.sin(a) * r, d = out(x, z), pickOne = rnd(), turn = rnd() * 6.283, size = 0.8 + rnd() * 0.5;
      if (d < 4 || N.fbm(x * 0.01, z * 0.01, 3) < -0.1) continue; const y = height(x, z); if ((sea !== null && y < sea + 1) || slopeAt(x, z) > 0.7) continue;
      list.push({ p: [x, y, z], pick: pickOne, turn, size });
    }
    return list;
  }
  return { height, weights, slopeAt, mesh, trees };
}
