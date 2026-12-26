import { clamp } from './noise.js';

// Alturas en metros de las montañas propias, cargadas al arrancar.
export const RELIEFS = new Map();
export const RELIEF_INFO = { montana_cascadas: { side: 1600, wall: true }, montana_nevada: { side: 1600, wall: true }, fiordo: { side: 2400 }, lago_entre_colinas: { side: 1600 } };

export function halfToFloat(v) {
  const s = v & 0x8000 ? -1 : 1, e = (v >> 10) & 31, f = v & 1023;
  return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15);
}
export function addRelief(id, bytes) {
  const u = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2), data = Float32Array.from(u, halfToFloat), n = Math.round(Math.sqrt(data.length));
  RELIEFS.set(id, { ...RELIEF_INFO[id], n, data, max: data.reduce((a, b) => Math.max(a, b), 0) });
}
// Altura en (u, v), de -1 a 1 en cada eje.
export function reliefAt(r, u, v) {
  const x = clamp((u / 2 + 0.5) * r.n - 0.5, 0, r.n - 1.001), y = clamp((v / 2 + 0.5) * r.n - 0.5, 0, r.n - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * r.n + i, d = r.data;
  return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + r.n] * (1 - a) + d[k + r.n + 1] * a) * b;
}
