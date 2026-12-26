// Ruido determinista: la misma semilla da siempre el mismo resultado.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Convierte cualquier texto o número en una semilla de 32 bits.
export function hashSeed(value) {
  const s = String(value);
  if (/^\d{1,9}$/.test(s)) return Number(s);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function createNoise(seed) {
  const rnd = mulberry32(seed);
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    gx[i] = Math.cos((i / 256) * Math.PI * 2);
    gy[i] = Math.sin((i / 256) * Math.PI * 2);
  }

  // Perlin 2D, aproximadamente en [-1, 1].
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const A = perm[X] + Y, B = perm[X + 1] + Y;
    const a = perm[A], b = perm[B], c = perm[A + 1], d = perm[B + 1];
    const n00 = gx[a] * xf + gy[a] * yf;
    const n10 = gx[b] * (xf - 1) + gy[b] * yf;
    const n01 = gx[c] * xf + gy[c] * (yf - 1);
    const n11 = gx[d] * (xf - 1) + gy[d] * (yf - 1);
    const top = n00 + u * (n10 - n00), bottom = n01 + u * (n11 - n01);
    return (top + v * (bottom - top)) * 1.45;
  }

  function fbm(x, y, octaves = 5, gain = 0.5, lacunarity = 2) {
    let sum = 0, amp = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += noise(x + o * 17.3, y - o * 9.1) * amp;
      norm += amp;
      amp *= gain; x *= lacunarity; y *= lacunarity;
    }
    return sum / norm;
  }

  // Crestas afiladas en [0, 1], para cordilleras.
  function ridged(x, y, octaves = 5, gain = 0.5, lacunarity = 2) {
    let sum = 0, amp = 1, norm = 0, prev = 1;
    for (let o = 0; o < octaves; o++) {
      let n = 1 - Math.min(1, Math.abs(noise(x + o * 31.7, y + o * 11.9)));
      n *= n;
      sum += n * amp * prev;
      norm += amp;
      prev = n; amp *= gain; x *= lacunarity; y *= lacunarity;
    }
    return sum / norm;
  }
  return { noise, fbm, ridged };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
