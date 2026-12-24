// Pequeño motor 3D por software: esculpe volúmenes y los pinta con luz, materiales y contorno.
// Ejes del modelo: x hacia la izquierda del personaje, y hacia abajo, z hacia delante.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const H = new Float32Array(4096); for (let i = 0; i < 4096; i++) H[i] = hash(i);
const h3 = (x, y, z) => H[(x * 73 + y * 157 + z * 311 + ((x * 7) ^ (y * 13) ^ (z * 29))) & 4095];
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = h3(X, Y, Z), b = h3(X + 1, Y, Z), c = h3(X, Y + 1, Z), d = h3(X + 1, Y + 1, Z), e = h3(X, Y, Z + 1), f = h3(X + 1, Y, Z + 1), g = h3(X, Y + 1, Z + 1), h = h3(X + 1, Y + 1, Z + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v; return m + (r + (s - r) * v - m) * w;
}
// Materiales: spec = brillo, gloss = concentración, metal, pat = textura, k = fuerza de la textura, s = escala, glow = luz propia.
const KIND = {
  piel: { fill: .3, spec: .16, gloss: 14, k: .1, s: .11, pat: 1 }, tela: { spec: .04, gloss: 6, k: .2, s: .09, pat: 2 }, cuero: { spec: .26, gloss: 16, k: .3, s: .14, pat: 1 }, metal: { spec: .62, gloss: 46, metal: 1, k: .24, s: .1, pat: 3 },
  malla: { spec: .6, gloss: 18, metal: .6, k: .75, s: 1, pat: 4 }, pelo: { soft: 1, spec: .32, gloss: 16, k: .55, s: 1, pat: 5 }, pelaje: { soft: 1, spec: .08, gloss: 8, k: .6, s: .8, pat: 9 }, escamas: { spec: .42, gloss: 18, k: .42, s: .9, pat: 6 }, piedra: { spec: .06, gloss: 6, k: .55, s: .07, pat: 7 },
  hueso: { spec: .22, gloss: 14, k: .26, s: .16, pat: 1 }, madera: { spec: .1, gloss: 8, k: .5, s: .35, pat: 5 }, luz: { glow: 1, spec: 0, gloss: 1, k: 0, s: 1, pat: 0 }, liso: { spec: .7, gloss: 40, k: 0, s: 1, pat: 0 }, plumas: { soft: 1, spec: .1, gloss: 8, k: .5, s: .9, pat: 8 },
};
export const toRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mat = (color, kind = 'tela', o = {}) => ({ ...KIND[kind], c: toRgb(color), ...o });

// ---------- Escultor: acumula superficies ----------
export class Sculpt {
  constructor() { this.P = []; this.N = []; this.UV = []; this.T = []; this.M = []; this.mats = []; }
  // Superficie paramétrica: fn(u, v) → [x, y, z]; closed une u = 0 con u = 1.
  grid(m, nu, nv, fn, { closed = false, uv, flat = false } = {}) {
    const mi = this.mats.push(m) - 1, base = this.P.length / 3, W = nu + 1, G = [], N = new Float64Array(W * (nv + 1) * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(closed && i === nu ? 0 : i / nu, j / nv, i, j); G.push(p); this.P.push(p[0], p[1], p[2]); const q = uv ? uv(i / nu, j / nv, i, j) : [i, j]; this.UV.push(q[0], q[1]); }
    const face = (a, b, c) => { const n = cross(sub(G[b], G[a]), sub(G[c], G[a])); if (n[0] || n[1] || n[2]) { this.T.push(base + a, base + b, base + c); this.M.push(flat ? -mi - 1 : mi); } for (const k of [a, b, c]) { N[k * 3] += n[0]; N[k * 3 + 1] += n[1]; N[k * 3 + 2] += n[2]; } };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; face(a, a + 1, a + W); face(a + 1, a + W + 1, a + W); }
    if (closed) for (let j = 0; j <= nv; j++) for (let c = 0; c < 3; c++) { const a = (j * W) * 3 + c, b = (j * W + nu) * 3 + c; N[a] = N[b] = N[a] + N[b]; }
    for (const v of N) this.N.push(v); return this;
  }
  // Volumen a lo largo de un recorrido: [[x, y, z, radio lateral, radio de fondo], …]. Con el recorrido hacia abajo, ángulo 90° = frente.
  sweep(m, pts, { seg = 18, k = 4, ref = [1, 0, 0], cap = [1, 1], sh, flat } = {}) {
    const n = pts.length, at = (i) => { const q = pts[clamp(i, 0, n - 1)]; return [q[0], q[1], q[2], q[3], q[4] ?? q[3]]; }, C = [];
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < k; s++) { const t = s / k, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); C.push(b.map((_, j) => { const v = .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); return j > 2 ? Math.max(.05, v) : v; })); }
    C.push(at(n - 1)); const L = C.length, tan = C.map((_, i) => norm(sub(C[Math.min(L - 1, i + 1)], C[Math.max(0, i - 1)]))), R = [];
    let U = Math.abs(dot(tan[0], ref)) > .92 ? [0, 0, 1] : ref, len = 0;
    const fr = C.map((c, i) => { const T = tan[i]; U = norm(add(U, T, -dot(U, T))); if (i) len += Math.hypot(...sub(c, C[i - 1]).slice(0, 3)); return { c, T, U, V: cross(U, T), t: i / (L - 1), len }; });
    const round = (f, e, q) => [1, 2, 3].map((i) => { const a = i / 3 * Math.PI / 2, r = Math.min(f.c[3], f.c[4]) * q; return { ...f, c: [...add(f.c, f.T, e * Math.sin(a) * r), f.c[3] * Math.max(.001, Math.cos(a)), f.c[4] * Math.max(.001, Math.cos(a))], len: f.len + e * Math.sin(a) * r }; });
    if (cap[0]) R.push(...round(fr[0], -1, cap[0]).reverse()); R.push(...fr); if (cap[1]) R.push(...round(fr.at(-1), 1, cap[1]));
    const rad = pts.reduce((s, p) => s + p[3], 0) / n;
    return this.grid(m, seg, R.length - 1, (u, v, i, j) => { const f = R[j], a = u * TAU - Math.PI / 2, q = sh ? sh(a, f.t, f) : 1, x = Math.cos(a) * f.c[3] * q, y = Math.sin(a) * f.c[4] * q; return [f.c[0] + f.U[0] * x + f.V[0] * y, f.c[1] + f.U[1] * x + f.V[1] * y, f.c[2] + f.U[2] * x + f.V[2] * y]; }, { closed: true, uv: (u, v, i, j) => [u * TAU * rad, R[j].len], flat });
  }
  // Elipsoide; sh(dirección) deforma y rot es una base [X, Y, Z].
  ball(m, c, r, { sh, rot, seg = 22, rows = 14, from = 0, to = 1, flat } = {}) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    return this.grid(m, seg, rows, (u, v) => { const a = u * TAU - Math.PI / 2, b = (from + (to - from) * v) * Math.PI, d = [Math.cos(a) * Math.sin(b), -Math.cos(b), Math.sin(a) * Math.sin(b)], q = sh ? sh(d) : 1, o = Array.isArray(q) ? q : [d[0] * rx * q, d[1] * ry * q, d[2] * rz * q]; return rot ? add(add(add(c, rot[0], o[0]), rot[1], o[1]), rot[2], o[2]) : [c[0] + o[0], c[1] + o[1], c[2] + o[2]]; }, { closed: true, uv: (u, v) => [u * TAU * rx, v * Math.PI * ry], flat });
  }
  // Hoja con lomo: along recorre [t, borde izquierdo, borde derecho, grosor]; U = largo, V = ancho.
  blade(m, o, U, V, rows, { flat = true, bow = 0 } = {}) {
    const W = norm(cross(U, V)), p = (r, e, w) => add(add(add(o, U, r[0]), V, e), W, w + bow * e * e);
    for (const s of [-1, 1]) this.grid(m, 2, rows.length - 1, (u, v, i, j) => { const r = rows[j]; return i === 0 ? p(r, r[1], 0) : i === 2 ? p(r, r[2], 0) : p(r, r[4] ?? (r[1] + r[2]) / 2, s * (r[3] ?? 1.5)); }, { flat, uv: (u, v, i, j) => [i * 6, rows[j][0]] }); return this;
  }
  horn(m, pts, o = {}) { return this.sweep(m, pts, { seg: 10, k: 5, cap: [0, 1], ...o }); }
  spike(m, a, b, r, o = {}) { return this.sweep(m, [[...a, r], [...mix(a, b, .5), r * .55], [...b, .15]], { seg: 7, k: 2, cap: [0, 0], ...o }); }
}

// ---------- Acabados de dibujo ----------
// bands: tonos de luz (0 = continuo); ink: grosor del contorno; tex: fuerza de texturas.
export const LOOKS = {
  epico: { ink: .75, tex: 1, dark: .82 }, contorno: { ink: 1.5, bands: 3, tex: .35, dark: .9 }, comic: { ink: 2.4, bands: 2, tex: .3, dark: .95 }, plano: { ink: 0, bands: 2, tex: 0 }, minimo: { ink: .5, bands: 1, tex: 0, dark: .5 }, volumen: { ink: 0, tex: .3 },
  pastel: { ink: 1.1, bands: 3, tex: .2, dark: .6 }, oscuro: { ink: 1.2, tex: 1, dark: 1, low: 1 }, tinta: { ink: 1.8, bands: 3, tex: .4, dark: 1 }, silueta: { ink: 0, bands: 1, tex: 0 }, maniqui: { ink: .8, tex: 0, dark: .5 },
};
const K = norm([-.5, -.68, .56]), RIM = norm([.86, -.3, -.35]), HV = norm([K[0], K[1], K[2] + 1]);
let bufs = null;
// Pinta una escultura. C = matriz de cámara; q = píxeles por unidad; tone transforma el color final por material.
export function render(S, C, { cx, ground, w: SW, h: SH }, style, tone, q = 4) {
  const L = LOOKS[style] ?? LOOKS.epico, nv = S.P.length / 3, X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), P = S.P;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < nv; i++) { const a = P[i * 3], b = P[i * 3 + 1], c = P[i * 3 + 2]; const x = (X[i] = (C[0] * a + C[1] * b + C[2] * c + cx) * q), y = (Y[i] = (C[3] * a + C[4] * b + C[5] * c + ground) * q); Z[i] = (C[6] * a + C[7] * b + C[8] * c) * q; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(0, Math.floor(x0 / 2) * 2 - 2); y0 = Math.max(0, Math.floor(y0 / 2) * 2 - 2); x1 = Math.min(SW * q, Math.ceil(x1 / 2) * 2 + 2); y1 = Math.min(SH * q, Math.ceil(y1 / 2) * 2 + 2);
  const w = x1 - x0, h = y1 - y0; if (!(w > 2 && h > 2)) return null; const n = w * h;
  if (!bufs || bufs.z.length < n) bufs = { z: new Float32Array(n), t: new Int32Array(n), a: new Float32Array(n), b: new Float32Array(n) };
  const { z: zb, t: tb, a: ab, b: bb } = bufs; zb.fill(-1e9, 0, n); tb.fill(-1, 0, n);
  const T = S.T, nt = T.length / 3;
  for (let t = 0; t < nt; t++) {
    const i = T[t * 3], j = T[t * 3 + 1], k = T[t * 3 + 2], ax = X[i] - x0, ay = Y[i] - y0, bx = X[j] - x0, by = Y[j] - y0, dx = X[k] - x0, dy = Y[k] - y0, area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax); if (Math.abs(area) < 1e-6) continue;
    const px0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx) - .5)), px1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, dx) - .5)), py0 = Math.max(0, Math.ceil(Math.min(ay, by, dy) - .5)), py1 = Math.min(h - 1, Math.floor(Math.max(ay, by, dy) - .5)), inv = 1 / area, zi = Z[i], zj = Z[j], zk = Z[k];
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const qx = x + .5, qy = y + .5, u = ((qx - ax) * (dy - ay) - (qy - ay) * (dx - ax)) * inv; if (u < -1e-5) continue; const v = ((bx - ax) * (qy - ay) - (by - ay) * (qx - ax)) * inv; if (v < -1e-5 || u + v > 1.00001) continue;
      const z = zi + (zj - zi) * u + (zk - zi) * v, o = y * w + x; if (z > zb[o]) { zb[o] = z; tb[o] = t; ab[o] = u; bb[o] = v; }
    }
  }
  const out = new Uint8ClampedArray(n * 4), N = S.N, UV = S.UV, cols = S.mats.map((m) => (tone ? tone(m.c, m) : m.c)), ink = Math.max(L.ink ? 1 : 0, Math.round(L.ink * q)), ar = Math.round(2.6 * q), dk = 1 - (L.dark ?? .8), flat1 = L.bands === 1;
  // El color se calcula una vez por bloque de 2 × 2; la silueta y el contorno, en cada muestra.
  const fade = (S.fade ?? []).map(([a, b, c, r]) => [(C[0] * a + C[1] * b + C[2] * c + cx) * q - x0, (C[3] * a + C[4] * b + C[5] * c + ground) * q - y0, (r * q) ** 2]);
  const memoT = new Int32Array((w + 2) >> 1).fill(-1), memoZ = new Float32Array((w + 2) >> 1), memoM = new Int32Array((w + 2) >> 1), memoC = new Float32Array(((w + 2) >> 1) * 4);
  const off = [[ar, 0], [-ar, 0], [0, ar], [0, -ar], [ar * .7 | 0, ar * .7 | 0], [-ar * .7 | 0, ar * .7 | 0], [ar * .7 | 0, -ar * .7 | 0], [-ar * .7 | 0, -ar * .7 | 0]];
  const offX = Int32Array.from(off, (v) => v[0]), offY = Int32Array.from(off, (v) => v[1]), tolZ = 1.2 * q;
  for (let y = 0; y < h; y++) { if (!(y & 1)) memoT.fill(-1); for (let x = 0; x < w; x++) {
    const o = y * w + x, t = tb[o]; if (t < 0) continue;
    const z = zb[o], bk = x >> 1; let edge = 0, R, G, Bc, al = 255, mi = S.M[t]; const m = S.mats[mi < 0 ? -mi - 1 : mi], c = cols[mi < 0 ? -mi - 1 : mi];
    if (ink) for (let e = 0; e < 4; e++) { const X2 = x + (e === 0 ? ink : e === 1 ? -ink : 0), Y2 = y + (e === 2 ? ink : e === 3 ? -ink : 0), o2 = Y2 * w + X2; if (X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h || tb[o2] < 0) edge = m.soft ? Math.max(edge, .75) : 1; else if (zb[o2] - z > 2.4 * q + ink && edge < .8) edge = Math.max(edge, m.soft ? .3 : .8); }
    if (edge) for (const f of fade) { const dx = x - f[0], dy = y - f[1], d = (dx * dx + dy * dy) / f[2]; if (d < 1.7) edge *= d < 1 ? .12 : .12 + (d - 1) * 1.25; }
    if (memoT[bk] >= 0 && memoM[bk] === mi && Math.abs(memoZ[bk] - z) < tolZ) { R = memoC[bk * 4]; G = memoC[bk * 4 + 1]; Bc = memoC[bk * 4 + 2]; al = memoC[bk * 4 + 3]; } else {
    const i = T[t * 3], j = T[t * 3 + 1], k = T[t * 3 + 2], u = ab[o], v = bb[o], s = 1 - u - v, flat = mi < 0;
    const ox = P[i * 3] * s + P[j * 3] * u + P[k * 3] * v, oy = P[i * 3 + 1] * s + P[j * 3 + 1] * u + P[k * 3 + 1] * v, oz = P[i * 3 + 2] * s + P[j * 3 + 2] * u + P[k * 3 + 2] * v;
    let a, b, d;
    if (flat) { const e0 = P[j * 3] - P[i * 3], e1 = P[j * 3 + 1] - P[i * 3 + 1], e2 = P[j * 3 + 2] - P[i * 3 + 2], f0 = P[k * 3] - P[i * 3], f1 = P[k * 3 + 1] - P[i * 3 + 1], f2 = P[k * 3 + 2] - P[i * 3 + 2]; a = e1 * f2 - e2 * f1; b = e2 * f0 - e0 * f2; d = e0 * f1 - e1 * f0; }
    else { a = N[i * 3] * s + N[j * 3] * u + N[k * 3] * v; b = N[i * 3 + 1] * s + N[j * 3 + 1] * u + N[k * 3 + 1] * v; d = N[i * 3 + 2] * s + N[j * 3 + 2] * u + N[k * 3 + 2] * v; }
    let nx = C[0] * a + C[1] * b + C[2] * d, ny = C[3] * a + C[4] * b + C[5] * d, nz = C[6] * a + C[7] * b + C[8] * d; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    // Textura: aclara u oscurece y altera un poco la normal.
    let tx = 1, gl = 0; const pk = m.k * L.tex;
    if (m.glow) gl = 1; else if (pk || m.crack) {
      const U = UV[i * 2] * s + UV[j * 2] * u + UV[k * 2] * v, V = UV[i * 2 + 1] * s + UV[j * 2 + 1] * u + UV[k * 2 + 1] * v, e = m.s, f = m.pat; let r = 0;
      if (f === 1) r = noise(ox * e, oy * e, oz * e) * .6 + noise(ox * e * 3.1, oy * e * 3.1, oz * e * 3.1) * .4 - .5;
      else if (f === 2) r = noise(ox * e, oy * e * .5, oz * e) * .75 + noise(ox * 1.1, oy * 1.1, oz * 1.1) * .25 - .5;
      else if (f === 3) { const g = noise(ox * e, oy * e, oz * e), sc = noise(ox * 1.6, oy * .22, oz * 1.6); r = g * .7 + sc * .3 - .5; if (g < .34) r -= (.34 - g) * 2.2; }
      else if (f === 4) { const row = Math.floor(V / 2.3), p = (U / 2.6 + (row & 1) * .5) % 1, g = V / 2.3 - row, uu = (p < 0 ? p + 1 : p) - .5; r = .42 - Math.abs(Math.hypot(uu, (g - .5) * .9) - .33) * 3.2; ny += (g - .5) * .5 * L.tex; nx += uu * .4 * L.tex; }
      else if (f === 5) { const g = noise(U * e * 1.5, V * .06, 3), g2 = noise(U * e * .55, V * .035, 9); r = g * .65 + g2 * .55 - .6; nx += (g - .5) * .55 * L.tex; }
      else if (f === 6) { const sz = 5.5 / e, row = Math.floor(V / sz), pu = U / sz / 1.15 + (row & 1) * .5, uu = pu - Math.floor(pu) - .5, g = V / sz - row, dd = uu * uu * 3.2 + (1 - g) * (1 - g) * .55; r = .26 - Math.min(.8, dd) * .85; ny += (.5 - g) * .7 * L.tex; nx += uu * .7 * L.tex; }
      else if (f === 7) { const g = noise(ox * e, oy * e, oz * e), g2 = noise(ox * e * 3, oy * e * 3, oz * e * 3); r = g * .6 + g2 * .4 - .5; nx += (g2 - .5) * .7 * L.tex; ny += (g - .5) * .5 * L.tex; }
      else if (f === 8) { const sz = 9 / e, row = Math.floor(V / sz), pu = U / sz * 1.4 + (row & 1) * .5, uu = pu - Math.floor(pu) - .5, g = V / sz - row; r = .28 - Math.abs(uu) * .5 - g * .35 + (Math.abs(uu) < .06 ? .18 : 0) + (noise(uu * 20 + row, V * .5, 1) - .5) * .3; ny += (.4 - g) * .6 * L.tex; }
      else if (f === 9) { const cl = noise(U * .16, V * .07, 5), g = noise(U * e * 1.7 + cl * 5, V * .17, 3), g2 = noise(ox * .09, oy * .09, oz * .09); r = g * .55 + cl * .45 + g2 * .35 - .68; nx += (g - .5) * .6 * L.tex; ny += (cl - .5) * .5 * L.tex; }
      tx += r * pk * 1.5;
      if (m.crack) { const g = Math.abs(noise(ox * .06 + 7, oy * .06, oz * .06) + noise(ox * .15, oy * .15, oz * .15) * .45 - .72); if (g < .028) { gl = 1 - g / .036; } else if (g < .13) gl = (.13 - g) * 1.6; }
      const l2 = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l2; ny /= l2; nz /= l2;
    }
    // Oclusión y realce de aristas según la profundidad de alrededor.
    let oc = 0, ex = 0;
    for (let e = 0; e < 8; e++) { const X2 = x + offX[e], Y2 = y + offY[e]; if (X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) { ex += .4; continue; } const z2 = zb[Y2 * w + X2], g = (z2 - z) / ar; if (g < -8) ex += .5; else if (g > 0) oc += g > 1.6 ? .7 : g * .5; else ex += Math.min(.5, -g * .28); }
    const ao = clamp(1 - oc * .17, .34, 1); let dif = clamp(nx * K[0] + ny * K[1] + nz * K[2] + .12), hemi = .5 - ny * .5, rim = clamp(nx * RIM[0] + ny * RIM[1] + nz * RIM[2] + .1) * Math.pow(1 - nz, 1.6), sp = Math.pow(clamp(nx * HV[0] + ny * HV[1] + nz * HV[2]), m.gloss) * m.spec;
    if (L.bands) { const B = L.bands; dif = B === 1 ? .75 : B === 2 ? (dif > .42 ? .92 : .3) : dif > .72 ? 1 : dif > .34 ? .66 : .22; hemi = .5; rim = B === 3 && rim > .34 ? .3 : 0; sp = sp > .42 * (m.spec || 1) && m.spec > .2 && B > 1 ? m.spec * .32 : 0; }
    let li = (.26 + hemi * .26) * (flat1 ? 1 : ao) + dif * .86 * (.45 + .55 * ao); if (flat1) li = 1; else if (m.fill && !L.bands) li += m.fill * Math.max(0, ny) * ao;
    let cr = c[0] * tx, cg = c[1] * tx, cb = c[2] * tx;
    if (m.metal && !flat1) { const ry = 2 * nz * ny, env = sstep(-.95, -.1, -ry) * .55 + -.24 * Math.exp(-(((ry + .1) / .2) ** 2)) + sstep(.15, .9, -ry) * .5; li = li * (.62 + env * .62 * m.metal); if (m.lift) li += m.lift * (.75 + .5 * nx * -1); }
    // Sombras frías, luces cálidas.
    const sh = clamp(li); R = cr * li * (.8 + .28 * sh); G = cg * li * (.82 + .22 * sh); Bc = cb * li * (1.04 - .06 * sh);
    const hs = 255 * sp * (.35 + .65 * ao), me = m.metal ? .55 : 0; R += hs * (1 - me + me * c[0] / 200); G += hs * (1 - me + me * c[1] / 200) * .97; Bc += hs * (1 - me + me * c[2] / 200) * .92;
    const rl = rim * (m.metal ? 150 : 92) * ao; R += rl * .62; G += rl * .8; Bc += rl * 1.12;
    if (!L.bands && ex > .9) { const e = Math.min(1, ex - .9) * (m.metal ? 34 : 13) * dif; R += e; G += e * .96; Bc += e * .88; }
    if (!L.bands) { const g = R * .3 + G * .56 + Bc * .14; R += (g - R) * .2; G += (g - G) * .2; Bc += (g - Bc) * .2; } // colores más sobrios
    if (L.low) { R = R * .74; G = G * .7; Bc = Bc * .86; }
    if (gl) { const gc = m.crackC ?? c, cg0 = .55 + .45 * nz; R += (gc[0] * 1.12 * cg0 + 26 - R) * Math.min(1, gl); G += (gc[1] * 1.12 * cg0 + 18 - G) * Math.min(1, gl); Bc += (gc[2] * 1.12 * cg0 + 14 - Bc) * Math.min(1, gl); }
    al = m.a ? 255 * (m.a + (1 - m.a) * Math.pow(1 - nz, 1.5)) : 255; memoT[bk] = t; memoM[bk] = mi; memoZ[bk] = z; memoC[bk * 4] = R; memoC[bk * 4 + 1] = G; memoC[bk * 4 + 2] = Bc; memoC[bk * 4 + 3] = al;
    }
    if (edge && !(m.glow && edge < 1)) { const e = 1 - edge * (1 - dk) * (m.glow ? .5 : 1); R = R * e + c[0] * .04; G = G * e + c[1] * .035; Bc = Bc * e + c[2] * .05 + 3; }
    if (style === 'silueta') { R = 30; G = 30; Bc = 42; }
    const p = o * 4; out[p] = R; out[p + 1] = G; out[p + 2] = Bc; out[p + 3] = al;
  } }
  return { data: out, w, h, x: x0 / q, y: y0 / q };
}
