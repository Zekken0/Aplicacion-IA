// Modelos que consumen poco: quita las caras que nadie puede ver, reúne los colores en una sola textura diminuta y
// mide lo que gasta cada nivel. Lo usa juego.js al preparar los paquetes.
import * as THREE from 'three';

/** k: cantos y curvas por nivel (1 = todos); paleta: niveles que usan un solo material; max: lado de la textura de color, el doble en los paños grandes;
 * lejos: materiales que conservan su textura en el último nivel de una casa o un castillo. */
export const PESOS = {
  Detallado: { k: [1, .5, .28], max: 1024, paleta: [], nota: 'Todo el detalle, para objetos que se ven muy de cerca' },
  Equilibrado: { k: [.75, .5, .28], max: 1024, ocultas: true, jpeg: true, tope: 12, lejos: 4, paleta: [2], nota: 'Texturas en lo grande y color liso en los detalles pequeños' },
  Ligero: { k: [.6, .4, .25], max: 512, ocultas: true, jpeg: true, tope: 7, lejos: 3, paleta: [2], nota: 'Cantos rectos, pocas texturas y a la mitad de tamaño' },
  Mínimo: { k: [.45, .3, .2], max: 256, ocultas: true, jpeg: true, paleta: [0, 1, 2], nota: 'Colores planos y un solo material, para móviles o cientos de copias' },
};
export const pesoDe = k => PESOS[k] || PESOS.Equilibrado;

// ------------------------------------------------------------ caras ocultas
const D = Math.PI / 180, e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), CELL = 1;
/** Cajas macizas de una lista de sólidos; las de una placa, por tiras. */
function solidBoxes(solids) {
  const out = [];
  for (const s of solids) {
    if (s.t !== 'box' && !s.strips) continue; const m = new THREE.Matrix4().compose(new THREE.Vector3(...s.at), new THREE.Quaternion().setFromEuler(e.set(...(s.rot || [0, 0, 0]).map(v => v * D), 'ZYX')), one);
    if (s.t === 'box') out.push({ m, c: [0, 0, 0], h: s.s.map(v => v / 2), r: s.r || 0 }); else for (const [a, b, c, d] of s.strips) out.push({ m, c: [(a + c) / 2, (b + d) / 2, s.depth / 2], h: [(c - a) / 2, (d - b) / 2, s.depth / 2], r: 0 });
  }
  return out;
}
const YUP = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
/** Deja anotados en la malla los sólidos de los que sale, para saber qué tapa a qué. */
export const mark = (mesh, solids) => { if (!mesh.material.transparent) mesh.userData.solidos = solids; return mesh; };
/** Quita los triángulos metidos dentro de otra pieza y los que miran al suelo desde el suelo. */
export function strip(root) {
  root.updateMatrixWorld(true); const grid = new Map(), v = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), big = [], cell = (x, y, z) => `${x},${y},${z}`; let gone = 0;
  root.traverse(o => { for (const q of o.userData.solidos ? solidBoxes(o.userData.solidos) : []) {
    const M = o.matrixWorld.clone().multiply(YUP).multiply(q.m), B = { inv: M.clone().invert().elements, c: q.c, h: q.h, r: q.r }, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) { v.set(...q.c.map((c, k) => c + q.h[k] * (i >> k & 1 ? 1 : -1))).applyMatrix4(M); [v.x, v.y, v.z].forEach((w, k) => { lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); }); }
    const A = lo.map(w => Math.floor(w / CELL - .01)), Z = hi.map(w => Math.floor(w / CELL + .01)); if ((Z[0] - A[0] + 1) * (Z[1] - A[1] + 1) * (Z[2] - A[2] + 1) > 400) { big.push(B); continue; }
    for (let x = A[0]; x <= Z[0]; x++) for (let y = A[1]; y <= Z[1]; y++) for (let z = A[2]; z <= Z[2]; z++) { const k = cell(x, y, z); grid.has(k) ? grid.get(k).push(B) : grid.set(k, [B]); }
  } });
  const inside = ({ inv: m, c, h, r }, x, y, z) => { let edge = 0; for (let k = 0; k < 3; k++) { const d = h[k] + 1e-4 - Math.abs(m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12] - c[k]); if (d < 0) return false; if (d < r) edge++; } return edge < 2; };
  root.traverse(o => {
    if (!o.isMesh) return; const G = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = G.attributes.position.array, W = new Float32Array(P.length), keep = [];
    for (let i = 0; i < P.length; i += 3) { v.fromArray(P, i).applyMatrix4(o.matrixWorld); W[i] = v.x; W[i + 1] = v.y; W[i + 2] = v.z; }
    for (let t = 0; t < P.length; t += 9) {
      a.set(W[t + 3] - W[t], W[t + 4] - W[t + 1], W[t + 5] - W[t + 2]); b.set(W[t + 6] - W[t], W[t + 7] - W[t + 1], W[t + 8] - W[t + 2]); n.crossVectors(a, b); const l = n.length(); if (l < 1e-9) { gone++; continue; } n.multiplyScalar(.0015 / l);
      if (n.y < -.00149 && W[t + 1] < .002) { gone++; continue; }
      const X = [0, 3, 6].map(k => [W[t + k] + n.x, W[t + k + 1] + n.y, W[t + k + 2] + n.z]), near = [...big, ...(grid.get(cell(...X[0].map(w => Math.floor(w / CELL)))) || [])];
      if (near.some(B => X.every(q => inside(B, ...q)))) gone++; else keep.push(t);
    }
    if (keep.length * 9 === P.length) return; const g = new THREE.BufferGeometry();
    for (const k in G.attributes) { const at = G.attributes[k], w = at.itemSize * 3, out = new Float32Array(keep.length * w); keep.forEach((t, i) => out.set(at.array.subarray(t / 9 * w, t / 9 * w + w), i * w)); g.setAttribute(k, new THREE.BufferAttribute(out, at.itemSize)); }
    o.geometry = g;
  });
  return gone;
}

// ------------------------------------------------------------ paleta
const LADO = 16, tone = new WeakMap();
/** Color medio de una textura, de 0 a 1 en sRGB. */
function average(t) {
  if (tone.has(t.source)) return tone.get(t.source); let d = t.image?.data, s = [0, 0, 0], n = 0;
  if (!d && t.image?.width) { const c = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 16, 16); d = g.getImageData(0, 0, 16, 16).data; } if (!d) return [1, 1, 1];
  const step = Math.max(1, Math.floor(d.length / 4 / 4096) | 1) * 4; for (let i = 0; i < d.length; i += step) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } const out = s.map(v => v / n / 255); tone.set(t.source, out); return out;
}
/** Una textura de 16 × 16 con todos los colores del modelo, compartida por sus niveles. */
export class Palette {
  constructor(name) {
    this.canvas = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO }); this.g = this.canvas.getContext('2d'); this.at = new Map(); this.rgb = []; const t = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    this.material = new THREE.MeshStandardMaterial({ map: t, roughness: .75, name: `Paleta_${name}` });
  }
  /** Coordenada de textura del color de un material. */
  uv(m) {
    const f = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, h = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055, A = m.map ? average(m.map) : [1, 1, 1], c = [m.color.r, m.color.g, m.color.b].map((v, i) => Math.round(Math.min(1, h(v * f(A[i]))) * 51) * 5); let i = this.at.get(c.join());
    if (i === undefined) { if (this.rgb.length < LADO * LADO) { i = this.rgb.push(c) - 1; this.g.fillStyle = `rgb(${c})`; this.g.fillRect(i % LADO, i / LADO | 0, 1, 1); } else i = this.rgb.reduce((b, q, j) => { const d = q.reduce((s, v, k) => s + (v - c[k]) ** 2, 0); return d < b[0] ? [d, j] : b; }, [Infinity, 0])[1]; this.at.set(c.join(), i); }
    return [(i % LADO + .5) / LADO, 1 - ((i / LADO | 0) + .5) / LADO];
  }
  /** Pinta un modelo con la paleta. Con `fotos` se conservan las imágenes importadas; si no, su color medio.
   *  Con `tope`, los materiales que más superficie cubren siguen con su textura; tampoco cambian el cristal ni lo que brilla. */
  paint(root, fotos, tope = 0, key = m => m) {
    const stay = new Set(); if (tope) {
      const area = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), P = new THREE.Vector3(); root.updateMatrixWorld(true);
      root.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.transparent || m.emissive.getHex()) { stay.add(key(m)); return; } if (!m.map) return; const G = o.geometry, X = G.index?.array, at = G.attributes.position; let s = 0; for (let i = 0, n = X ? X.length : at.count; i < n; i += 3) { const q = j => X ? X[i + j] : i + j; a.fromBufferAttribute(at, q(0)); b.fromBufferAttribute(at, q(1)).sub(a); c.fromBufferAttribute(at, q(2)).sub(a); s += P.crossVectors(b, c).length() / 2; } area.set(key(m), (area.get(key(m)) || 0) + s); });
      [...area].sort((p, q) => q[1] - p[1]).slice(0, tope).forEach(([k]) => stay.add(k));
    }
    root.traverse(o => { if (!o.isMesh || o.userData.lz || fotos && o.material.name === 'Imagen' || tope && stay.has(key(o.material))) return; const [u, v] = this.uv(o.material), n = o.geometry.attributes.position.count, A = new Float32Array(n * 2); for (let i = 0; i < n; i++) { A[i * 2] = u; A[i * 2 + 1] = v; } const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(o.geometry.index); g.setAttribute('uv', new THREE.BufferAttribute(A, 2)); o.geometry = g; o.material = this.material; });
  }
}

/** Los paños de varios metros necesitan el doble de lado para verse igual de nítidos. */
export const amplio = t => t?.userData.foto && t.image?.width > 1024 ? 2 : 1;
/** Memoria de vídeo de las texturas de un modelo, en MB y sin comprimir. */
export function textureMB(root, max) {
  const seen = new Set(); let b = 0; const add = (t, lim) => { if (!t?.image || seen.has(t.source)) return; seen.add(t.source); const k = Math.min(1, lim / Math.max(t.image.width || 1, t.image.height || 1)); b += (t.image.width || 1) * (t.image.height || 1) * k * k * 4 * 4 / 3; };
  root.traverse(o => { if (o.isMesh) { const k = amplio(o.material.map) * max; add(o.material.map, k); add(o.material.normalMap, k / 2); add(o.material.roughnessMap, k / 2); } }); return b / 1048576;
}
