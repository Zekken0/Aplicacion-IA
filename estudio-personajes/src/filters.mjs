// Filtros de acabado. Trabajan sobre { data, width, height } (RGBA), sin DOM.
export const FINISHES = { original: 'Original', nitido: 'Nítido', suave: 'Suave', pixel: 'Pixelado' };
export const PALETTES = {
  propia: { name: 'Colores del personaje' },
  consola: { name: 'Portátil verde', colors: ['#0f2f1c', '#2f6238', '#8bac3f', '#cfe08a'] },
  retro: { name: 'Retro de 16 colores', colors: ['#17141f', '#463a52', '#8b3f4b', '#c8574a', '#e8a45c', '#f3dd8a', '#7fae58', '#3d7a55', '#2b4a5e', '#3f7fae', '#7fc8d8', '#f2efe4', '#a9aab8', '#6a6b7c', '#8a5a3c', '#e8b796'] },
  pastel: { name: 'Pastel', colors: ['#5a4a66', '#8d7596', '#c79ab0', '#f0c2c2', '#f7e3c8', '#fdf6e6', '#b5d3b5', '#7fa99b', '#9fc3dd', '#6f8fbf', '#d9a98a', '#a87a6a'] },
  grises: { name: 'Blanco y negro', colors: ['#111111', '#3a3a3a', '#6b6b6b', '#a0a0a0', '#d2d2d2', '#ffffff'] },
  sepia: { name: 'Sepia', colors: ['#2a1a12', '#54361f', '#875a34', '#b98a56', '#dfbd88', '#f7e8c8'] },
};
export const DEFAULT_LOOK = { finish: 'original', amount: 60, px: 3, palette: 'propia', colors: 24, dither: false, outline: 0, outlineColor: '#17141f', bright: 0, contrast: 0, sat: 0, hue: 0 };
export const LIMITS = { amount: [10, 100], px: [1, 8], colors: [4, 64], outline: [0, 3], bright: [-50, 50], contrast: [-50, 50], sat: [-100, 100], hue: [-180, 180] };
export function cleanLook(v) {
  const o = { ...DEFAULT_LOOK }; if (!v || typeof v !== 'object') return o;
  for (const k in LIMITS) if (Number.isFinite(v[k])) o[k] = Math.round(Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], v[k])));
  if (Object.hasOwn(FINISHES, v.finish)) o.finish = v.finish; if (Object.hasOwn(PALETTES, v.palette)) o.palette = v.palette;
  if (/^#[0-9a-f]{6}$/i.test(v.outlineColor)) o.outlineColor = v.outlineColor; o.dither = v.dither === true; return o;
}
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

export function adjust({ data: d }, { bright, contrast, sat, hue }) {
  if (!bright && !contrast && !sat && !hue) return;
  const b = bright * 1.6, c = 1 + contrast / 60, s = 1 + sat / 100, a = hue * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const r = d[i], g = d[i + 1], l = d[i + 2], y = .299 * r + .587 * g + .114 * l, u = (l - y) * .493 * s, v = (r - y) * .877 * s, U = u * cs + v * sn, V = v * cs - u * sn, Y = (y - 128) * c + 128 + b;
    d[i] = Y + 1.14 * V; d[i + 1] = Y - .395 * U - .581 * V; d[i + 2] = Y + 2.033 * U;
  }
}
// amount > 0 enfoca, < 0 suaviza. Pondera por opacidad para que el fondo no manche los bordes.
export function sharpen({ data: d, width: w, height: h }, amount) {
  const s = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (!s[i + 3]) continue; let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = (Y * w + X) * 4, a = s[k + 3]; r += s[k] * a; g += s[k + 1] * a; b += s[k + 2] * a; n += a; }
    d[i] = s[i] + (s[i] - r / n) * amount; d[i + 1] = s[i + 1] + (s[i + 1] - g / n) * amount; d[i + 2] = s[i + 2] + (s[i + 2] - b / n) * amount;
    // Al enfocar, el borde semitransparente también se define más.
    if (amount > 0) d[i + 3] = (s[i + 3] - 128) * (1 + amount * .8) + 128;
  }
}
export function hardAlpha({ data: d }) { for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 128 ? 255 : 0; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function toPalette({ data: d, width: w }, pal, dither) {
  const memo = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const p = i / 4, t = dither ? (BAYER[(p % w) % 4 + (Math.floor(p / w) % 4) * 4] / 16 - .47) * 38 : 0, r = d[i] + t, g = d[i + 1] + t, b = d[i + 2] + t, key = ((r + 40) << 20) ^ ((g + 40) << 10) ^ (b + 40);
    let c = memo.get(key); if (!c) { let best = Infinity; for (const q of pal) { const m = (r + q[0]) / 2, e = (2 + m / 256) * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + (3 - m / 256) * (b - q[2]) ** 2; if (e < best) { best = e; c = q; } } memo.set(key, c); }
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
}
// Contorno por fuera de la silueta.
export function outline({ data: d, width: w, height: h }, size, color) {
  const [r, g, b] = rgb(color);
  for (let n = 0; n < size; n++) {
    const a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (a[i] === 255) continue; const m = Math.max(x ? a[i - 1] : 0, x < w - 1 ? a[i + 1] : 0, y ? a[i - w] : 0, y < h - 1 ? a[i + w] : 0); if (m <= a[i]) continue;
      const k = i * 4, f = a[i] / m; d[k] = d[k] * f + r * (1 - f); d[k + 1] = d[k + 1] * f + g * (1 - f); d[k + 2] = d[k + 2] * f + b * (1 - f); d[k + 3] = m;
    }
  }
}
// pal: colores [r,g,b] ya calculados, para que todos los fotogramas compartan los mismos.
export function applyLook(im, look, pal) {
  adjust(im, look);
  if (look.finish === 'nitido') sharpen(im, look.amount / 45);
  if (look.finish === 'suave') sharpen(im, -look.amount / 100);
  if (look.finish === 'pixel') { hardAlpha(im); if (pal) toPalette(im, pal, look.dither); }
  if (look.outline) outline(im, look.outline, look.outlineColor);
}
