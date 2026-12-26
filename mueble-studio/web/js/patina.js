// Pátina de los castillos: sombra de contacto, humedad al pie, chorretones bajo las almenas y manchas grandes.
// Va en el color de cada vértice, que multiplica a la textura: así viaja dentro del GLB y no depende de ningún sombreador.
import * as THREE from 'three';

const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const azar = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
function ruido(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), q = (a, b, t) => a + (b - a) * t, f = (b, c) => q(azar(i, b, c), azar(i + 1, b, c), u); return q(q(f(j, k), f(j + 1, k), v), q(f(j, k + 1), f(j + 1, k + 1), v), w); }

/** Parte los lados de más de `max` metros. Cada lado se decide solo, así que no quedan rendijas. */
function trocea(g, max) {
  const G = g.index ? g.toNonIndexed() : g, A = G.attributes, P = A.position.array, N = A.normal.array, U = A.uv.array, out = [[], [], []], m2 = max * max;
  const V = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 > m2;
  for (let t = 0; t < P.length / 3; t += 3) {
    const pila = [[V(t), V(t + 1), V(t + 2)]];
    while (pila.length) {
      let [a, b, c] = pila.pop(), x = far(a, b), y = far(b, c), z = far(c, a), n = x + y + z;
      if (!n) { for (const v of [a, b, c]) { out[0].push(v[0], v[1], v[2]); out[1].push(v[3], v[4], v[5]); out[2].push(v[6], v[7]); } continue; }
      if (n === 3) { const p = mid(a, b), q = mid(b, c), r = mid(c, a); pila.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]); continue; }
      while (n === 1 ? !x : z) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x]; } // se gira hasta dejar los lados largos delante
      const p = mid(a, b); if (n === 1) pila.push([a, p, c], [p, b, c]); else { const q = mid(b, c); pila.push([p, b, q], [a, p, q], [a, q, c]); }
    }
  }
  return out;
}
/** Vértices iguales, una sola vez. */
function une([P, N, U]) {
  const seen = new Map(), idx = new Uint32Array(P.length / 3), keep = [], q = v => Math.round(v * 500);
  for (let i = 0; i < idx.length; i++) { const a = i * 3, k = `${q(P[a])},${q(P[a + 1])},${q(P[a + 2])},${Math.round(N[a] * 50)},${Math.round(N[a + 1] * 50)},${Math.round(N[a + 2] * 50)},${q(U[i * 2])},${q(U[i * 2 + 1])}`; let j = seen.get(k); if (j === undefined) { seen.set(k, j = keep.length); keep.push(i); } idx[i] = j; }
  const pick = (A, n) => { const o = new Float32Array(keep.length * n); keep.forEach((i, j) => { for (let c = 0; c < n; c++) o[j * n + c] = A[i * n + c]; }); return new THREE.BufferAttribute(o, n); }, g = new THREE.BufferGeometry();
  g.setAttribute('position', pick(P, 3)); g.setAttribute('normal', pick(N, 3)); g.setAttribute('uv', pick(U, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/** Qué huecos del espacio están ocupados, en cubos. */
class Rejilla {
  constructor(L) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of L) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } }
    const D = hi.map((v, k) => v - lo[k] + 1); this.c = Math.max(.3, Math.cbrt(D[0] * D[1] * D[2] / 1.2e7)); this.lo = lo.map(v => v - .5); this.n = D.map(v => Math.ceil(v / this.c) + 1); this.A = new Uint8Array(this.n[0] * this.n[1] * this.n[2]);
    for (const g of L) {
      const P = g.attributes.position.array, X = g.index.array; for (let t = 0; t < X.length; t += 3) {
        const a = X[t] * 3, b = X[t + 1] * 3, c = X[t + 2] * 3, u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v)) / this.c * 1.5));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const o = this.at(P[a] + (u[0] * i + v[0] * j) / n, P[a + 1] + (u[1] * i + v[1] * j) / n, P[a + 2] + (u[2] * i + v[2] * j) / n); if (o >= 0) this.A[o] = 1; }
      }
    }
  }
  at(x, y, z) { const c = this.c, i = Math.floor((x - this.lo[0]) / c), j = Math.floor((y - this.lo[1]) / c), k = Math.floor((z - this.lo[2]) / c), n = this.n; return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i; }
  /** Distancia al primer cubo ocupado, o `max`. */
  mira(x, y, z, a, b, c, max) { for (let d = this.c * 1.8; d < max; d += this.c) { const o = this.at(x + a * d, y + b * d, z + c * d); if (o >= 0 && this.A[o]) return d; } return max; }
}
const RAYOS = Array.from({ length: 18 }, (_, i) => { const r = Math.sqrt((i + .5) / 18), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; }), LEJOS = 4;

const variantes = new WeakMap(), pintado = m => { let c = variantes.get(m); if (!c || c.color.getHex() !== m.color.getHex()) { c = m.clone(); c.vertexColors = true; variantes.set(m, c); } return c; };
/** Para casas: solo la sombra de los rincones y algo de polvo al pie. */
export const DE_CASA = { humedo: .22, mancha: .1, base: .3, luces: 1.12 };
/** Aplica la pátina a las mallas opacas de un grupo, sin mover ni un vértice de sitio. `max`: tamaño de los trozos; `pie`: altura del suelo. */
export function patina(root, max = 1.8, pie = 0, { humedo = 1, mancha = .26, base = .2, luces = 1.3 } = {}) {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), M = [], q = new THREE.Matrix4();
  root.traverse(o => { if (!o.isMesh || o.material.transparent || !o.geometry.attributes.uv || o.material.isMeshBasicMaterial || o.material.emissive?.getHex() || o.name.startsWith('imagen')) return; const g = une(trocea(o.geometry, max)), W = g.clone().applyMatrix4(q.multiplyMatrices(inv, o.matrixWorld)); M.push([o, g, W]); });
  if (!M.length) return root; const R = new Rejilla(M.map(m => m[2]));
  for (const [o, g, W] of M) {
    const P = W.attributes.position.array, N = W.attributes.normal.array, C = new Uint8Array(P.length / 3 * 4);
    for (let i = 0, k = 0; i < P.length; i += 3, k += 4) {
      const a = N[i], b = N[i + 1], c = N[i + 2], x = P[i] + a * .06, y = P[i + 1] + b * .06, z = P[i + 2] + c * .06, alto = P[i + 1] - pie; let luz = 0;
      const s = c < 0 ? -1 : 1, d = -1 / (s + c), e = a * b * d, t = [1 + s * a * a * d, s * e, -s * a], f = [e, s + b * b * d, -b];
      for (const [u, v, w] of RAYOS) { const dx = t[0] * u + f[0] * v + a * w, dy = t[1] * u + f[1] * v + b * w, dz = t[2] * u + f[2] * v + c * w; let l = R.mira(x, y, z, dx, dy, dz, LEJOS); if (dy < -.05) l = Math.min(l, Math.max(.4, alto / -dy)); luz += Math.min(1, l / LEJOS) ** .7; }
      luz = clamp(luz / RAYOS.length * 1.12); const m = ruido(x / 6, y / 6, z / 6), n = ruido(x * .9, y * .55, z * .9), h = ruido(x * 1.3, y * .12 + 9, z * 1.3), pared = 1 - Math.abs(b);
      const humedad = humedo * pared * (1 - step(.2, 1.3 + 1.9 * n, alto)), techo = R.mira(x + a * .35, y, z + c * .35, 0, 1, 0, 5), chorro = humedo * pared * step(.42, .72, h) * (1 - step(1, 5, techo)) * .8, v = 1 - mancha + mancha * step(.2, .8, m);
      const ao = base + (1 - base) * luz, r = luces * ao * v * (1 - .62 * humedad) * (1 - .5 * chorro); C[k] = 255 * clamp(r); C[k + 1] = 255 * clamp(r * (1 + .07 * humedad)); C[k + 2] = 255 * clamp(r * (1 - .14 * humedad - .06 * (1 - m)) * (1 + .05 * (1 - luz))); C[k + 3] = 255;
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); o.geometry = g; o.material = pintado(o.material);
  }
  return root;
}
