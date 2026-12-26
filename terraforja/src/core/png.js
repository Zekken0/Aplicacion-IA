import { zlibSync, unzlibSync } from 'fflate';

const TABLE = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const SIG = [137, 80, 78, 71, 13, 10, 26, 10], CH = { 0: 1, 2: 3, 4: 2, 6: 4 };

// Codificador propio: el canvas del navegador destruye el alfa y no llega a 16 bits.
export function encodePng(w, h, channels, data) {
  const deep = data instanceof Uint16Array, bpp = channels * (deep ? 2 : 1), row = w * bpp;
  const raw = new Uint8Array((row + 1) * h);
  for (let y = 0, o = 0; y < h; y++) {
    raw[o++] = 0;
    for (let i = y * w * channels, e = i + w * channels; i < e; i++) { if (deep) raw[o++] = data[i] >> 8; raw[o++] = data[i] & 255; }
  }
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, w); v.setUint32(4, h); head[8] = deep ? 16 : 8; head[9] = { 1: 0, 2: 4, 3: 2, 4: 6 }[channels];
  const chunk = (type, body) => {
    const b = new Uint8Array(body.length + 12), d = new DataView(b.buffer);
    d.setUint32(0, body.length); for (let i = 0; i < 4; i++) b[4 + i] = type.charCodeAt(i);
    b.set(body, 8); d.setUint32(8 + body.length, crc(b.subarray(4, 8 + body.length)));
    return b;
  };
  const parts = [new Uint8Array(SIG), chunk('IHDR', head), chunk('IDAT', zlibSync(raw, { level: 6 })), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// Lee PNG de 8 y 16 bits sin paleta ni entrelazado. Devuelve null si no lo soporta.
export function decodePng(bytes) {
  if (SIG.some((s, i) => bytes[i] !== s)) return null;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), w = d.getUint32(16), h = d.getUint32(20), bits = bytes[24], ch = CH[bytes[25]];
  if (!ch || (bits !== 8 && bits !== 16) || bytes[28] !== 0) return null;
  const idat = [];
  for (let o = 8; o + 8 <= bytes.length;) {
    const len = d.getUint32(o), type = String.fromCharCode(...bytes.subarray(o + 4, o + 8));
    if (type === 'IDAT') idat.push(bytes.subarray(o + 8, o + 8 + len));
    o += len + 12;
  }
  const z = new Uint8Array(idat.reduce((s, p) => s + p.length, 0));
  let q = 0; for (const p of idat) { z.set(p, q); q += p.length; }
  const raw = unzlibSync(z), bpp = (ch * bits) / 8, row = w * bpp, px = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? px[o + i - bpp] : 0, b = y ? px[o + i - row] : 0, c = i >= bpp && y ? px[o + i - row - bpp] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + i] = raw[s + i] + p;
    }
  }
  if (bits === 8) return { width: w, height: h, channels: ch, max: 255, data: px };
  const data = new Uint16Array(w * h * ch);
  for (let i = 0; i < data.length; i++) data[i] = (px[i * 2] << 8) | px[i * 2 + 1];
  return { width: w, height: h, channels: ch, max: 65535, data };
}

// Carga un mapa de alturas (valores 0..1 en cuadrícula w x h) sobre el terreno.
export function applyHeightmap(t, { width, height, get }, base, range) {
  const n = t.res;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (width - 1), y = (j / (n - 1)) * (height - 1), a = Math.min(width - 2, x | 0), b = Math.min(height - 2, y | 0), u = x - a, v = y - b;
    t.heights[j * n + i] = base + range * ((get(a, b) * (1 - u) + get(a + 1, b) * u) * (1 - v) + (get(a, b + 1) * (1 - u) + get(a + 1, b + 1) * u) * v);
  }
}
