// Modelos ya hechos: objetos escaneados de Poly Haven (CC0) y figuras propias fundidas, preparados con tools/objetos.py.
// Un sólido { t: 'malla3', id, parte, lod, esc: [x, y, z], at, rot } es una de sus partes.
const url = new URL('../objetos/objetos.bin', import.meta.url), datos = typeof window === 'undefined' ? await (async () => { const b = await (await import('node:fs/promises')).readFile(url); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); })() : await (await fetch(url)).arrayBuffer();
const n = new DataView(datos).getUint32(0, true), CAB = JSON.parse(new TextDecoder().decode(new Uint8Array(datos, 4, n))), BASE = 4 + n, memo = new Map();
export const MODELOS = CAB;
/** Lo que mide un modelo tal como se hizo: [ancho, fondo, alto]. */
export const medida = id => { const c = CAB[id].caja; return [0, 1, 2].map(i => c[i + 3] - c[i]); };
/** Triángulos de una parte: { pos, nor, uv } sin índices, con el modelo centrado y apoyado en el suelo. */
export function triangulos(id, parte = 0, lod = 0) {
  const k = `${id}|${parte}|${lod}`; if (memo.has(k)) return memo.get(k); const q = CAB[id].niveles[Math.min(lod, CAB[id].niveles.length - 1)], [at, nv, ni, ku] = q.p[parte], c = q.c, C = CAB[id].caja, o = BASE + at;
  const P = new Uint16Array(datos.slice(o, o + nv * 6)), N = new Uint8Array(datos, o + nv * 6, nv * 4), U = new Uint16Array(datos.slice(o + nv * 10, o + nv * 14)), I = new Uint16Array(datos.slice(o + nv * 14, o + nv * 14 + ni * 2)), pos = new Float32Array(ni * 3), nor = new Float32Array(ni * 3), uv = new Float32Array(ni * 2), m = [(C[0] + C[3]) / 2, (C[1] + C[4]) / 2, C[2]];
  for (let i = 0; i < ni; i++) { const v = I[i]; for (let j = 0; j < 3; j++) { pos[i * 3 + j] = c[j] + P[v * 3 + j] / 65535 * (c[j + 3] - c[j]) - m[j]; nor[i * 3 + j] = (N[v * 4 + j] - 128) / 127; } uv[i * 2] = U[v * 2] / 65535 * ku; uv[i * 2 + 1] = U[v * 2 + 1] / 65535 * ku; }
  const r = { pos, nor, uv }; memo.set(k, r); return r;
}
/** Una parte como sólido, estirada a w × d × h. */
export function malla(id, parte, w, d, h, at = [0, 0, 0]) { const m = medida(id); return { t: 'malla3', id, parte, lod: 0, esc: [w / m[0], d / m[1], h / m[2]], at, rot: null, foto: CAB[id].partes && `${id}_${CAB[id].partes[parte]}` }; }
/** Todas las partes de un modelo, por su clave. */
export const modelo = (id, w, d, h) => { const o = {}; CAB[id].partes.forEach((k, i) => (o[k] ||= []).push(malla(id, i, w, d, h))); return o; };
/** Puntos de un sólido de estos, ya estirado, para medirlo. */
export function puntos(o) { const { pos } = triangulos(o.id, o.parte, o.lod), out = []; for (let i = 0; i < pos.length; i += 3) out.push([0, 1, 2].map(j => pos[i + j] * o.esc[j] + o.at[j])); return out; }
