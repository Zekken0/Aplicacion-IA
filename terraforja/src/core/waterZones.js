// Zonas de agua: qué celdas del terreno cubre cada una y las mallas que salen de ahí.

// Baja por la pendiente hasta el fondo del hueco más cercano.
export function lowestNear(t, x, z) {
  const n = t.res, h = t.heights, c = (v) => Math.min(n - 1, Math.max(0, Math.round(t.toGrid(v)))); let i = c(x), j = c(z);
  for (let k = 0; k < n * 2; k++) {
    let best = h[j * n + i], bi = i, bj = j;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= n || q >= n) continue; if (h[q * n + p] < best - 1e-5) { best = h[q * n + p]; bi = p; bj = q; } }
    if (bi === i && bj === j) break; i = bi; j = bj;
  }
  return [t.toWorld(i), t.toWorld(j)];
}
export function insidePoly(poly, x, z) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; }
  return r;
}

// Celdas bajo el nivel: conectadas con `seed` (rellenar un hueco) o dentro de `poly` (zona dibujada).
// `edge` avisa de que el agua ha llegado al borde del mapa.
export const softCells = (t) => Math.min(12, Math.max(2, Math.round(5 / t.cell))); // unos 5 m de transición entre aguas
export function fillZone(t, { seed, poly, level }) {
  const n = t.res, h = t.heights, mask = new Uint8Array(n * n), g = (v) => Math.min(n - 1, Math.max(0, Math.round(t.toGrid(v)))); let count = 0, edge = false;
  if (poly) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), i0 = g(Math.min(...xs)), i1 = g(Math.max(...xs)), j0 = g(Math.min(...zs)), j1 = g(Math.max(...zs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (h[j * n + i] < level && insidePoly(poly, t.toWorld(i), t.toWorld(j))) { mask[j * n + i] = 1; count++; }
  } else {
    const start = g(seed[1]) * n + g(seed[0]); if (h[start] >= level) return { mask, count, edge };
    const stack = new Int32Array(n * n); let top = 0; stack[top++] = start; mask[start] = 1;
    while (top) {
      const k = stack[--top], i = k % n, j = (k - i) / n; count++;
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) edge = true;
      if (i > 0 && !mask[k - 1] && h[k - 1] < level) { mask[k - 1] = 1; stack[top++] = k - 1; }
      if (i < n - 1 && !mask[k + 1] && h[k + 1] < level) { mask[k + 1] = 1; stack[top++] = k + 1; }
      if (j > 0 && !mask[k - n] && h[k - n] < level) { mask[k - n] = 1; stack[top++] = k - n; }
      if (j < n - 1 && !mask[k + n] && h[k + n] < level) { mask[k + n] = 1; stack[top++] = k + n; }
    }
  }
  // Unas celdas más hacia la tierra: la orilla queda metida bajo el terreno, sin dientes.
  for (let s = 0; s < (poly ? softCells(t) : 2); s++) {
    const src = mask.slice();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (src[k] || h[k] < level) continue; if ((i && src[k - 1]) || (i < n - 1 && src[k + 1]) || (j && src[k - n]) || (j < n - 1 && src[k + n])) mask[k] = 1; }
  }
  return { mask, count, edge };
}
function box(n, mask) {
  let i0 = n, i1 = -1, j0 = n, j1 = -1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (mask[j * n + i]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  return i1 < 0 ? null : { i0, i1, j0, j1 };
}
const any = (n, mask, i, j, s) => { for (let b = j; b < Math.min(n, j + s + 1); b++) for (let a = i; a < Math.min(n, i + s + 1); a++) if (mask[b * n + a]) return true; return false; };

// Malla plana (y = 0) que cubre las celdas marcadas.
export function zoneMesh(t, mask, max = 170) {
  const n = t.res, b = box(n, mask); if (!b) return { position: new Float32Array(9), index: new Uint32Array(3) };
  const s = Math.max(1, Math.ceil(Math.max(b.i1 - b.i0, b.j1 - b.j0) / max)), ids = new Map(), pos = [], idx = [];
  const at = (i, j) => { const k = j * 65536 + i; let v = ids.get(k); if (v === undefined) { v = pos.length / 3; ids.set(k, v); pos.push(t.toWorld(Math.min(i, n - 1)), 0, t.toWorld(Math.min(j, n - 1))); } return v; };
  for (let j = Math.floor(b.j0 / s) * s; j <= b.j1; j += s) for (let i = Math.floor(b.i0 / s) * s; i <= b.i1; i += s) if (any(n, mask, i, j, s)) { const a = at(i, j), c = at(i + s, j), d = at(i, j + s), e = at(i + s, j + s); idx.push(a, d, c, c, d, e); }
  return { position: new Float32Array(pos), index: new Uint32Array(idx) };
}
// Rectángulos [x, z, ancho, fondo] que cubren la zona, para la física del juego.
export function zoneRects(t, mask, max = 40) {
  const n = t.res, b = box(n, mask); if (!b) return [];
  const s = Math.max(1, Math.ceil(Math.max(b.i1 - b.i0, b.j1 - b.j0) / max)), open = new Map(), out = [];
  for (let j = b.j0; j <= b.j1 + s; j += s) {
    const runs = new Map();
    if (j <= b.j1) for (let i = b.i0; i <= b.i1; ) { const mid = Math.min(n - 1, j + (s >> 1)); let k = i; while (k <= b.i1 && mask[mid * n + Math.min(n - 1, k + (s >> 1))]) k += s; if (k > i) { runs.set(`${i},${k}`, [i, k]); i = k; } else i += s; }
    for (const [key, r] of open) if (!runs.has(key)) { out.push([t.toWorld(r.i), t.toWorld(r.j), (r.k - r.i) * t.cell, (j - r.j) * t.cell]); open.delete(key); }
    for (const [key, [i, k]] of runs) if (!open.has(key)) open.set(key, { i, k, j });
  }
  return out;
}

// Marca en una máscara un lago redondo o la cinta de un río.
export function stampShape(t, mask, inside, x0, z0, x1, z1) {
  const n = t.res, g = (v) => Math.min(n - 1, Math.max(0, Math.round(t.toGrid(v))));
  for (let j = g(z0); j <= g(z1); j++) for (let i = g(x0); i <= g(x1); i++) if (inside(t.toWorld(i), t.toWorld(j))) mask[j * n + i] = 1;
  return mask;
}
// Suaviza la máscara para que dos aguas se fundan en vez de cortarse. Devuelve 0..255.
export function softMask(n, mask, r = 2) {
  let src = Float32Array.from(mask); const tmp = new Float32Array(n * n), w = 2 * r + 1;
  for (const [a, b] of [[1, n], [n, 1]]) { for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += src[j * b + (i + r) * a]; if (i - r - 1 >= 0) s -= src[j * b + (i - r - 1) * a]; if (i >= 0) tmp[j * b + i * a] = s / w; } } src = tmp.slice(); }
  return Uint8Array.from(src, (v) => Math.min(255, Math.max(0, Math.round(v * 255))));
}
// Mar con huecos donde hay otra agua, para los motores que no pueden recortarlo.
export function seaMesh(t, mask, reach, max = 160) {
  const n = t.res, s = Math.max(1, Math.ceil((n - 1) / max)), H = t.size / 2, pos = [], idx = [], ids = new Map();
  const put = (x, z) => { pos.push(x, 0, z); return pos.length / 3 - 1; }, at = (i, j) => { const k = j * 65536 + i; if (!ids.has(k)) ids.set(k, put(t.toWorld(Math.min(i, n - 1)), t.toWorld(Math.min(j, n - 1)))); return ids.get(k); };
  const full = (i, j) => { for (let b = j; b <= Math.min(n - 1, j + s); b++) for (let a = i; a <= Math.min(n - 1, i + s); a++) if (!mask[b * n + a]) return false; return true; };
  for (let j = 0; j < n - 1; j += s) for (let i = 0; i < n - 1; i += s) if (!full(i, j)) { const a = at(i, j), c = at(i + s, j), d = at(i, j + s), e = at(i + s, j + s); idx.push(a, d, c, c, d, e); }
  for (const [x0, z0, x1, z1] of [[-reach, -reach, reach, -H], [-reach, H, reach, reach], [-reach, -H, -H, H], [H, -H, reach, H]]) { const a = put(x0, z0), c = put(x1, z0), d = put(x0, z1), e = put(x1, z1); idx.push(a, d, c, c, d, e); }
  return { position: new Float32Array(pos), index: new Uint32Array(idx) };
}
