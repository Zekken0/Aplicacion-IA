import { Terrain } from './terrain.js';
import { RELIEFS, reliefAt } from './relief.js';
import { createNoise, hashSeed, mulberry32, clamp, lerp, smoothstep } from './noise.js';

export const TYPES = {
  plano: 'Llanura', colinas: 'Colinas', montanas: 'Montañas', isla: 'Isla', archipielago: 'Archipiélago',
  dunas: 'Desierto de dunas', canon: 'Cañón', valle: 'Valle', volcan: 'Volcán', mesetas: 'Mesetas',
  llano: 'Llano con montañitas', aldeas: 'Zonas elevadas para aldeas', ciudad: 'Explanada para ciudad', arena: 'Arena de monstruos', lagos: 'Llano con lagos', costa: 'Costa y mar',
  fiordo: 'Fiordo noruego', lofoten: 'Islas Lofoten', nzalpes: 'Lago alpino neozelandés', nzcolinas: 'Colinas neozelandesas', moher: 'Acantilados irlandeses', connemara: 'Turbera irlandesa',
};

// Altura normalizada en [0, 1] para cada tipo; (u, v) va de -1 a 1.
function shape(type, u, v, f, N) {
  const x = u * f, y = v * f;
  const n01 = (a, b, o = 5) => clamp(N.fbm(a, b, o) * 0.8 + 0.5, 0, 1);
  const wx = x + N.fbm(x * 0.6 + 9, y * 0.6, 3) * 0.8, wy = y + N.fbm(x * 0.6, y * 0.6 + 9, 3) * 0.8;
  const d = Math.hypot(u, v);
  switch (type) {
    case 'plano': return 0.1 + 0.06 * n01(x, y, 3);
    case 'colinas': return Math.pow(n01(wx, wy, 4), 1.3) * 0.7;
    case 'montanas': return Math.pow(N.ridged(wx * 0.8, wy * 0.8, 6, 0.4), 1.15) * (0.35 + 0.9 * n01(x * 0.5 + 40, y * 0.5, 2));
    case 'isla': {
      const m = 1 - smoothstep(0.35, 0.92, d + N.fbm(x * 0.8, y * 0.8, 4) * 0.3);
      return m * (0.2 + 0.55 * N.ridged(wx * 0.7, wy * 0.7, 5) * (1 - d * 0.8) + 0.25 * n01(x, y, 4));
    }
    case 'archipielago': {
      const m = 1 - smoothstep(0.7, 1, Math.max(Math.abs(u), Math.abs(v)));
      return smoothstep(0.46, 0.95, n01(wx * 1.1, wy * 1.1, 5)) * m + 0.12 * m * smoothstep(0.4, 0.5, n01(wx * 1.1, wy * 1.1, 5));
    }
    case 'dunas': {
      const p = wx * 2.6 + N.noise(x * 0.9, y * 0.9) * 1.6, s = p - Math.floor(p);
      const dune = s < 0.7 ? smoothstep(0, 0.7, s) : 1 - smoothstep(0.7, 1, s);
      return 0.12 + 0.42 * dune * (0.35 + 0.65 * n01(x * 0.8, y * 0.8, 3)) + 0.2 * n01(x * 0.5, y * 0.5, 2);
    }
    case 'canon': {
      const river = Math.abs(v + 0.32 * Math.sin(u * 3 + N.noise(u * 1.5, 3) * 2) + N.fbm(x, y, 4) * 0.12);
      let h = smoothstep(0.05, 0.42, river) * 0.8;
      const q = h * 6, k = Math.floor(q);
      h = lerp(h, (k + smoothstep(0.55, 0.95, q - k)) / 6, 0.75);
      return h + 0.12 * n01(x * 1.5, y * 1.5, 5);
    }
    case 'valle': {
      const c = Math.abs(u + 0.25 * Math.sin(v * 2.5 + N.noise(v, 7)));
      return smoothstep(0.1, 0.85, c) * (0.35 + 0.65 * N.ridged(wx * 0.9, wy * 0.9, 5, 0.4)) + 0.05 * n01(x, y, 4);
    }
    case 'volcan': {
      const e = d + N.fbm(x * 0.9, y * 0.9, 4) * 0.08;
      const cone = e < 0.13 ? lerp(0.68, 0.95, smoothstep(0.02, 0.13, e)) : 0.95 * Math.pow(clamp((1 - e) / 0.87, 0, 1), 2.4);
      return cone * (0.88 + 0.24 * N.ridged(Math.atan2(v, u) * 2.2, e * 1.5, 4)) + 0.06 * n01(x, y, 4) * (1 - smoothstep(0.8, 1, d));
    }
    case 'mesetas': {
      const n = n01(wx, wy, 5), m = smoothstep(0.5, 0.56, n) * 0.5 + smoothstep(0.64, 0.69, n) * 0.35;
      return m + 0.1 * n01(x * 2, y * 2, 5);
    }

    // ---- Pensados para jugar: mucho suelo llano y elevaciones claras ----
    case 'llano': return 0.1 + 0.07 * n01(x * 0.8, y * 0.8, 3) + 0.8 * smoothstep(0.58, 0.86, n01(wx * 1.1, wy * 1.1, 3)) * (0.75 + 0.25 * N.ridged(wx * 2, wy * 2, 4));
    case 'aldeas': {
      // Cada altiplano tiene la cima llana, tres lados escarpados y una rampa de acceso.
      let h = 0.12 + 0.06 * n01(x, y, 3);
      for (const s of N.spots) {
        const a = Math.atan2(v - s.y, u - s.x), ramp = Math.pow(Math.max(0, Math.cos(a - s.a)), 3), r = Math.hypot(u - s.x, v - s.y) + N.fbm(x * 1.6, y * 1.6, 3) * 0.035;
        h = Math.max(h, lerp(h, s.h, 1 - smoothstep(s.r, s.r + 0.07 + ramp * 0.3, r)));
      }
      return h + smoothstep(0.86, 1, Math.max(Math.abs(u), Math.abs(v))) * 0.5 * N.ridged(wx, wy, 4);
    }
    case 'ciudad': case 'arena': {
      const city = type === 'ciudad', q = city ? Math.max(Math.abs(u), Math.abs(v)) * 0.75 + d * 0.25 : d;
      const e = q + N.fbm(x * 0.9, y * 0.9, 4) * 0.1, wall = smoothstep(city ? 0.68 : 0.6, city ? 0.93 : 0.82, e);
      let gap = 0; // pasos llanos para entrar y salir
      for (const s of N.spots.slice(0, city ? 2 : 3)) { const c = Math.cos(s.a), n = Math.sin(s.a); if (u * c + v * n > 0) gap = Math.max(gap, 1 - smoothstep(0.07, 0.17, Math.abs(-u * n + v * c + N.noise(x, y) * 0.04))); }
      const mounds = city ? 0 : 0.14 * smoothstep(0.62, 0.8, n01(x * 1.8, y * 1.8, 2));
      return 0.1 + (city ? 0.015 : 0.04) * n01(x, y, 3) + mounds + wall * (1 - gap) * (0.35 + 0.55 * N.ridged(wx, wy, 5, 0.42));
    }
    case 'lagos': {
      const n = n01(wx * 0.8, wy * 0.8, 3);
      return 0.36 + 0.06 * n01(x, y, 3) - 0.34 * smoothstep(0.6, 0.76, n) + 0.62 * smoothstep(0.62, 0.9, 1 - n) * (0.7 + 0.3 * N.ridged(wx * 1.5, wy * 1.5, 4));
    }
    case 'costa': {
      const s = u + N.fbm(x * 0.7, y * 0.7, 4) * 0.35;
      return 0.3 * smoothstep(-0.5, -0.12, s) + 0.06 * n01(x, y, 4) * smoothstep(-0.3, 0, s) + 0.62 * smoothstep(0.3, 0.95, s) * n01(wx * 1.2, wy * 1.2, 5);
    }

    // ---- Lugares del mundo ----
    case 'fiordo': {
      // Valle en U inundado: fondo ancho, paredes casi verticales y meseta arriba.
      const c = Math.abs(u + 0.24 * Math.sin(v * 2.8 + N.spots[0].a) + N.fbm(x * 0.6, y * 0.6, 3) * 0.12), b = Math.abs(v - N.spots[1].y * 0.5 + N.noise(x * 0.8, 4) * 0.12);
      const main = smoothstep(0.1, 0.55, c), side = lerp(1, 0.42 + 0.58 * smoothstep(0.05, 0.24, b), smoothstep(0.1, 0.25, u + 0.3)); // valle colgado
      const shelf = 0.17 * smoothstep(0.1, 0.15, c); // orilla llana donde caben pueblos
      return Math.max(shelf, main * side * (0.66 + 0.34 * N.ridged(wx * 0.9, wy * 0.9, 5, 0.42)));
    }
    case 'lofoten': {
      const n = n01(wx * 0.75, wy * 0.75, 4), land = smoothstep(0.42, 0.5, n) * (1 - smoothstep(0.75, 0.98, d));
      return land * (0.15 + 0.04 * n01(x, y, 3) + 0.85 * smoothstep(0.52, 0.72, n) * Math.pow(N.ridged(wx * 1.3, wy * 1.3, 5, 0.42), 1.3));
    }
    case 'nzalpes': {
      const s = v + N.fbm(x * 0.6, y * 0.6, 3) * 0.2, lake = 1 - smoothstep(0.8, 1.05, Math.hypot((u + N.fbm(y, x, 3) * 0.2) / 0.72, (s + 0.08) / 0.26));
      const front = 0.15 + 0.05 * n01(x, y, 3) + 0.1 * smoothstep(0.45, 1, s) * n01(wx, wy, 3);
      return lerp(front, 0, lake) + (1 - lake) * smoothstep(0.25, 0.8, -s) * (0.25 + 0.7 * N.ridged(wx * 0.9, wy * 0.9, 6, 0.42));
    }
    case 'nzcolinas': { const n = N.fbm(wx * 1.5, wy * 1.5, 2); return 0.12 + 0.75 * Math.pow(1 - Math.min(1, Math.abs(n) * 1.5) ** 2, 1.4) * (0.35 + 0.65 * n01(x * 0.5, y * 0.5, 2)); }
    case 'moher': {
      // Prado que sube suave hacia el mar y se corta en vertical.
      const s = u + N.fbm(3, y * 0.9, 4) * 0.28 + N.noise(x * 2, y * 2) * 0.02, top = 0.95 - 0.55 * smoothstep(-0.2, 1, s) + 0.07 * N.fbm(wx, wy, 3);
      return s < -0.24 ? 0.02 : lerp(0.02, top, smoothstep(-0.24, -0.2, s));
    }
    case 'connemara': {
      const n = n01(wx * 1.7 + 30, wy * 1.7, 3), m = Math.pow(smoothstep(0.42, 1.02, n01(x * 0.55 + 70, y * 0.55, 2)), 1.4);
      return 0.13 + 0.03 * n01(x * 2, y * 2, 3) - 0.12 * smoothstep(0.55, 0.68, n) * (1 - smoothstep(0, 0.25, m)) + 0.75 * m * (0.8 + 0.2 * n01(wx * 1.4, wy * 1.4, 4));
    }
  }
  return 0;
}

export function generate(t, { type, seed, height = 80, scale = 3, base = 0, erosion = 0 }) {
  const s = hashSeed(seed), N = createNoise(s), n = t.res;
  // Lugares destacados repartidos sin solaparse: altiplanos, entradas, valles laterales.
  const rnd = mulberry32(s + 3);
  N.spots = [];
  for (let k = 0; k < 400 && N.spots.length < 5; k++) {
    const p = { x: rnd() * 1.3 - 0.65, y: rnd() * 1.3 - 0.65, r: 0.13 + rnd() * 0.08, h: 0.38 + rnd() * 0.5, a: rnd() * Math.PI * 2 };
    if (N.spots.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 0.58)) N.spots.push(p);
  }
  while (N.spots.length < 5) N.spots.push({ x: 0, y: 0, r: 0.1, h: 0.3, a: rnd() * 6.28 });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    t.heights[j * n + i] = base + height * shape(type, (i / (n - 1)) * 2 - 1, (j / (n - 1)) * 2 - 1, scale, N);
  }
  if (erosion > 0) erode(t, { amount: erosion, seed: s });
  return t;
}

// Erosión hidráulica por gotas: cada gota baja por la pendiente, arrastra
// sedimento cuando acelera y lo deposita cuando frena.
export function erode(t, { amount = 0.5, seed = 1 }) {
  const n = t.res, h = t.heights, rnd = mulberry32(seed + 7), cell = t.cell;
  const drops = Math.floor(n * n * 0.45 * amount), R = 2;
  const brush = [];
  let bw = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const w = R + 0.5 - Math.hypot(x, y); if (w > 0) { brush.push([x, y, w]); bw += w; } }
  brush.forEach((b) => (b[2] /= bw));
  for (let k = 0; k < drops; k++) {
    let px = R + rnd() * (n - 2 * R - 2), py = R + rnd() * (n - 2 * R - 2), dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let life = 0; life < 36; life++) {
      const xi = px | 0, yi = py | 0, u = px - xi, v = py - yi, p = yi * n + xi;
      const a = h[p], b = h[p + 1], c = h[p + n], d = h[p + n + 1];
      const gx = ((b - a) * (1 - v) + (d - c) * v) / cell, gy = ((c - a) * (1 - u) + (d - b) * u) / cell;
      const h0 = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92;
      const l = Math.hypot(dx, dy);
      if (l < 1e-6) break;
      dx /= l; dy /= l; px += dx; py += dy;
      if (px < R || py < R || px >= n - R - 1 || py >= n - R - 1) break;
      const qx = px | 0, qy = py | 0, s = px - qx, r = py - qy, q = qy * n + qx;
      const h1 = h[q] * (1 - s) * (1 - r) + h[q + 1] * s * (1 - r) + h[q + n] * (1 - s) * r + h[q + n + 1] * s * r;
      const dh = (h1 - h0) / cell; // en celdas, para que no dependa de la resolución
      const cap = Math.max(-dh * speed * water * 3.5, 0.01);
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.3;
        sed -= dep;
        const m = dep * cell;
        h[p] += m * (1 - u) * (1 - v); h[p + 1] += m * u * (1 - v); h[p + n] += m * (1 - u) * v; h[p + n + 1] += m * u * v;
      } else {
        const e = Math.min((cap - sed) * 0.25, -dh);
        for (const [bx, by, w] of brush) h[(yi + by) * n + xi + bx] -= e * w * cell;
        sed += e;
      }
      speed = Math.sqrt(Math.max(0.01, speed * speed - dh * 4));
      water *= 0.985;
    }
  }
  despike(t, 3);
  return t;
}

// Las gotas pueden dejar agujas de una sola celda: se limitan respecto a sus vecinas.
function despike(t, passes) {
  const n = t.res, h = t.heights, lim = t.cell * 0.45;
  for (let q = 0; q < passes; q++) {
    const s = h.slice();
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i, a = (s[k - 1] + s[k + 1] + s[k - n] + s[k + n] + s[k - n - 1] + s[k - n + 1] + s[k + n - 1] + s[k + n + 1]) / 8;
      h[k] = clamp(s[k], a - lim, a + lim);
    }
  }
}

// Capas por defecto: 0 pasto, 1 tierra, 2 roca, 3 arena, 4 nieve, 5 grava, 6 barro, 7 bosque.
export const PALETTES = {
  templado: { low: 3, main: 0, alt: 7, mid: 1, steep: 2, high: 4 },
  desierto: { low: 3, main: 3, alt: 5, mid: 1, steep: 2, high: 2 },
  nevado: { low: 5, main: 4, alt: 4, mid: 5, steep: 2, high: 4 },
  volcanico: { low: 5, main: 6, alt: 5, mid: 5, steep: 2, high: 2 },
};

// Pinta sola la superficie según altura, pendiente y algo de ruido.
export function autoPaint(t, { seed = 1, palette = 'templado', sea = null, beach = 3, slope = 34, snow = 0.72 }) {
  const N = createNoise(hashSeed(seed) + 99), P = PALETTES[palette] || PALETTES.templado, n = t.res, h = t.heights;
  const { min, max } = t.bounds(), range = Math.max(max - min, 1), w = new Float32Array(8);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, y = h[k], x = t.toWorld(i), z = t.toWorld(j);
    const gx = (h[j * n + Math.min(n - 1, i + 1)] - h[j * n + Math.max(0, i - 1)]) / (2 * t.cell);
    const gz = (h[Math.min(n - 1, j + 1) * n + i] - h[Math.max(0, j - 1) * n + i]) / (2 * t.cell);
    const deg = Math.atan(Math.hypot(gx, gz)) * 57.2958, f = N.fbm(x * 0.03, z * 0.03, 4);
    const rock = smoothstep(slope - 5, slope + 5, deg + f * 8);
    const mid = smoothstep(slope * 0.55, slope * 0.8, deg + f * 10) * (1 - rock);
    // En mapas casi llanos no tiene sentido poner nieve en lo alto.
    const top = range > 25 ? smoothstep(snow - 0.05, snow + 0.05, (y - min) / range + f * 0.08) * (1 - rock * 0.8) : 0;
    const sand = sea === null ? 0 : 1 - smoothstep(sea + beach * 0.6, sea + beach * 1.3, y + f * beach);
    const alt = smoothstep(0.02, 0.28, N.fbm(x * 0.012 + 50, z * 0.012, 3));
    w.fill(0);
    let rest = 1;
    const put = (layer, a) => { w[layer] += a * rest; rest *= 1 - a; };
    put(P.low, sand); put(P.high, top); put(P.steep, rock); put(P.mid, mid); put(P.alt, alt * 0.85); w[P.main] += rest;
    t.setWeights(k, w);
  }
}

export function coverGrass(t, density, sea = null) {
  for (let k = 0; k < t.grass.length; k++) { const w = t.getWeight(k, 0) + t.getWeight(k, 7); t.grass[k] = w > 110 && (sea === null || t.heights[k] > sea + 0.3) ? Math.min(255, w * density) : 0; }
}

// Ambientes que acompañan a algunas semillas.
const GLOOM = { sunElevation: 36, sunIntensity: 1.1, ambient: 1, fog: 48, skyColor: '#6f7b82', fogColor: '#8d979a', sunColor: '#cfd8de' };
const NORTH = { sunElevation: 32, fog: 12, skyColor: '#7299bb', fogColor: '#c3d0d6', waterColor: '#234f60', waterOpacity: 0.88 };
const ATLANTIC = { sunElevation: 42, fog: 14, skyColor: '#7ba3c2', fogColor: '#ccd6d8', waterColor: '#2b5d6e', waterOpacity: 0.86 };
const PINES = ['tree_pineTallA', 'tree_pineDefaultA', 'tree_pineRoundA', 'rock_largeA'], LEAFY = ['tree_default', 'tree_oak', 'tree_detailed', 'plant_bush'], PALMS = ['tree_palm', 'tree_palmTall', 'plant_bush'], DARK = ['tree_thin_dark', 'tree_pineTallB', 'stump_old', 'rock_largeB'], ROCKS = ['rock_largeA', 'rock_smallA', 'plant_bushSmall'];
const GAME = 'Para juegos', WORLD = 'Lugares del mundo', RELIEF = 'Relieves';

// Galería de semillas: puntos de partida ya probados.
export const PRESETS = [
  { group: 'Mis montañas', relief: 'fiordo', name: 'Fiordo', type: 'fiordo', seed: 1, size: 2048, res: 1025, palette: 'templado', sea: 0, snow: 0.62, slope: 52, trees: PINES, grass: 0.4, env: { ...NORTH, fog: 3 } },
  { group: 'Mis montañas', relief: 'lago_entre_colinas', name: 'Lago entre colinas', type: 'lagos', seed: 1, size: 1024, res: 1025, palette: 'templado', sea: 0, snow: 2, slope: 48, trees: PINES, grass: 0.6, env: { fog: 4, waterColor: '#1c5470' } },
  { group: 'Mis montañas', relief: 'montana_cascadas', name: 'Llano con muralla verde', type: 'llano', seed: 1, size: 1024, res: 1025, palette: 'templado', sea: null, snow: 2, slope: 50, trees: LEAFY, grass: 0.6, env: { fog: 4 } },
  { group: 'Mis montañas', relief: 'montana_nevada', name: 'Llano con muralla nevada', type: 'llano', seed: 1, size: 1024, res: 1025, palette: 'templado', sea: null, snow: 0.62, slope: 50, trees: PINES, grass: 0.6, env: { fog: 4 } },
  { group: GAME, name: 'Aventura: llano y montañitas', type: 'llano', seed: 21, height: 55, scale: 2.4, erosion: 0.15, palette: 'templado', sea: null, snow: 2, trees: LEAFY, grass: 0.6 },
  { group: GAME, name: 'Aventura: valle de los lagos', type: 'lagos', seed: 58, height: 45, scale: 2.4, erosion: 0.1, palette: 'templado', sea: 9, snow: 2, trees: LEAFY, grass: 0.6 },
  { group: GAME, name: 'Aventura: costa y mar', type: 'costa', seed: 130, height: 60, scale: 2.4, erosion: 0.2, palette: 'templado', sea: 9, snow: 2, trees: PALMS, grass: 0.5 },
  { group: GAME, name: 'Terror: aldeas en alto', type: 'aldeas', seed: 13, height: 42, scale: 2.2, erosion: 0.05, palette: 'templado', sea: null, snow: 2, size: 256, trees: DARK, grass: 0.35, env: GLOOM, blades: { base: '#3b3d26', tip: '#7d7d4e' }, layers: { 0: 'ph_forrest_ground_03', 7: 'ph_brown_mud_leaves_01' }, tint: { 0: '#7d6d55', 7: '#5f4f38' } },
  { group: GAME, name: 'Terror: pantano con aldea', type: 'connemara', seed: 113, height: 40, scale: 2.2, erosion: 0, palette: 'templado', sea: 4.6, snow: 2, size: 256, trees: DARK, grass: 0.5, env: { ...GLOOM, waterColor: '#2f3a30', waterOpacity: 0.92 }, blades: { base: '#33381f', tip: '#76793f' }, layers: { 0: 'ph_brown_mud_leaves_01', 3: 'ph_brown_mud_03' }, tint: { 0: '#66663f', 3: '#4b4036' } },
  { group: GAME, name: 'Nivel: explanada para ciudad', type: 'ciudad', seed: 7, height: 60, scale: 2.2, erosion: 0.05, palette: 'templado', sea: null, snow: 2, size: 256, trees: ROCKS },
  { group: GAME, name: 'Nivel: arena de monstruos', type: 'arena', seed: 34, height: 55, scale: 2.2, erosion: 0.05, palette: 'volcanico', sea: null, snow: 2, size: 256, trees: ROCKS, env: { fog: 30 } },
  { group: WORLD, name: 'Noruega: fiordo', type: 'fiordo', seed: 47, height: 160, scale: 2.4, erosion: 0.35, palette: 'templado', sea: 21, snow: 0.8, slope: 60, trees: PINES, grass: 0.4, env: NORTH, layers: { 0: 'ph_rocky_terrain_02', 2: 'acg_Rock030' }, tint: { 0: '#5f7038', 2: '#6d7073' } },
  { group: WORLD, name: 'Noruega: islas Lofoten', type: 'lofoten', seed: 68, height: 170, scale: 2.6, erosion: 0.35, palette: 'templado', sea: 14, snow: 0.85, slope: 52, trees: ['rock_largeA', 'plant_bushSmall'], grass: 0.5, env: NORTH, layers: { 2: 'acg_Rock030' }, tint: { 2: '#6d7073' } },
  { group: WORLD, name: 'Nueva Zelanda: lago alpino', type: 'nzalpes', seed: 25, height: 170, scale: 2.4, erosion: 0.45, palette: 'templado', sea: 14, snow: 0.45, slope: 50, trees: ['tree_pineTallA', 'rock_smallA', 'rock_smallB'], grass: 0.8, env: { sunElevation: 28, fog: 5, waterColor: '#35a9bb', waterOpacity: 0.85 }, blades: { base: '#7a5c26', tip: '#dcb35c' }, layers: { 0: 'acg_Ground037', 3: 'ph_floor_pebbles_01', 7: 'acg_Ground109' }, tint: { 0: '#b8a24a', 7: '#9a8f4c' } },
  { group: WORLD, name: 'Nueva Zelanda: colinas', type: 'nzcolinas', seed: 90, height: 62, scale: 2.2, erosion: 0, palette: 'templado', sea: null, snow: 2, slope: 48, trees: LEAFY, grass: 0.8, blades: { base: '#46752a', tip: '#a8d05a' }, layers: { 0: 'acg_Grass007' } },
  { group: WORLD, name: 'Irlanda: acantilados', type: 'moher', seed: 53, height: 105, scale: 2.4, erosion: 0.05, palette: 'templado', sea: 9, snow: 2, slope: 40, trees: ['rock_smallA', 'plant_bushSmall'], grass: 0.9, env: ATLANTIC, blades: { base: '#3f7a30', tip: '#98cc62' }, layers: { 0: 'acg_Grass006', 2: 'ph_dry_riverbed_rock' } },
  { group: WORLD, name: 'Irlanda: Connemara', type: 'connemara', seed: 72, height: 120, scale: 2.5, erosion: 0.15, palette: 'templado', sea: 11, snow: 2, trees: ['rock_smallA', 'rock_smallB', 'plant_bushSmall'], grass: 0.7, env: ATLANTIC, blades: { base: '#55602c', tip: '#b3a75a' }, layers: { 0: 'ph_grass_ground' }, tint: { 0: '#8c9450' } },
  { group: RELIEF, name: 'Isla tropical', trees: PALMS, type: 'isla', seed: 2024, height: 90, scale: 2.6, erosion: 0.5, palette: 'templado', sea: 6, snow: 2 },
  { group: RELIEF, name: 'Alpes', trees: PINES, type: 'montanas', seed: 77, height: 170, scale: 2.4, erosion: 0.8, palette: 'templado', sea: null, snow: 0.55 },
  { group: RELIEF, name: 'Colinas verdes', trees: LEAFY, type: 'colinas', seed: 1234, height: 60, scale: 3, erosion: 0.3, palette: 'templado', sea: null, snow: 2 },
  { group: RELIEF, name: 'Dunas del sur', type: 'dunas', seed: 505, height: 55, scale: 2.4, erosion: 0, palette: 'desierto', sea: null, snow: 2 },
  { group: RELIEF, name: 'Gran cañón', type: 'canon', seed: 88, height: 110, scale: 2.5, erosion: 0.25, palette: 'desierto', sea: 10, snow: 2 },
  { group: RELIEF, name: 'Valle glaciar', trees: PINES, type: 'valle', seed: 314, height: 140, scale: 2.5, erosion: 0.7, palette: 'nevado', sea: 5, snow: 0.6 },
  { group: RELIEF, name: 'Volcán', type: 'volcan', seed: 666, height: 160, scale: 3, erosion: 0.6, palette: 'volcanico', sea: 5, snow: 2 },
  { group: RELIEF, name: 'Archipiélago', trees: PALMS, type: 'archipielago', seed: 42, height: 60, scale: 2.8, erosion: 0.3, palette: 'templado', sea: 4, snow: 2 },
  { group: RELIEF, name: 'Mesetas rojas', type: 'mesetas', seed: 909, height: 75, scale: 2.2, erosion: 0.2, palette: 'desierto', sea: null, snow: 2 },
  { group: RELIEF, name: 'Cordillera nevada', trees: PINES, type: 'montanas', seed: 4040, height: 150, scale: 3.4, erosion: 0.9, palette: 'nevado', sea: null, snow: 0.3 },
  { group: RELIEF, name: 'Pradera', trees: LEAFY, type: 'plano', seed: 11, height: 60, scale: 4, erosion: 0, palette: 'templado', sea: null, snow: 2 },
  { group: RELIEF, name: 'Costa escarpada', trees: LEAFY, type: 'isla', seed: 8181, height: 130, scale: 4, erosion: 0.7, palette: 'templado', sea: 14, snow: 0.8 },
];

// Montañas propias como mapa entero. Las murallas llevan un llano jugable delante.
function fromRelief(p, size, res) {
  const r = RELIEFS.get(p.relief), t = new Terrain(size, res), k = size / r.side, n = createNoise(hashSeed(p.seed));
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const u = (i / (res - 1)) * 2 - 1, v = (j / (res - 1)) * 2 - 1;
    let h = reliefAt(r, u, r.wall ? v + 0.55 : v) * k;
    if (r.wall) h = Math.max(h, 0) + 3 + 2.5 * n.fbm(u * 4, v * 4, 4);
    t.heights[j * res + i] = h;
  }
  autoPaint(t, { seed: p.seed, palette: p.palette, sea: p.sea, snow: p.snow, slope: p.slope });
  t.seaLevel = p.sea;
  return t;
}

export function buildPreset(p, size, res) {
  if (p.relief) return fromRelief(p, size, res);
  const t = new Terrain(size, res);
  generate(t, { ...p, height: p.height * (size / 512) ** 0.6 });
  const k = (size / 512) ** 0.6, sea = p.sea === null ? null : p.sea * k;
  autoPaint(t, { seed: p.seed, palette: p.palette, sea, snow: p.snow, slope: p.slope || 34 });
  t.seaLevel = sea;
  return t;
}
