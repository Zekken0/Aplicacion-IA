// Superficies calculadas: color, relieve y rugosidad de cada acabado, con su desgaste. Sin DOM: corre en un worker.
// Todo encaja al repetirse. La fila 0 es la de abajo, y las alturas van en metros.

/** Lado de una repetición, en metros. */
export const TILE = { wood: [1.2, .5], fabric: [.16, .16], leather: [.5, .5], marble: [1.6, 1.6], stone: [2.8, 2.8], planks: [1.92, 1.92], tiles: [2.4, 2.4], brick: [1.92, 1.92], rubble: [3.6, 3.6], ashlar: [4.8, 4.8], siding: [4, 1.92], batten: [1.92, 4], corr: [1.52, 3], rooftile: [2.4, 2.4], slate: [3, 3.2], leaves: [1, 1], grass: [5, 5], thatch: [2, 2], panel: [3.2, 3.2], plaster: [3.6, 3.6], paint: [1.4, 1.4], metal: [1.4, 1.4] };
/** Fotos con las que se calcula el aspecto realista: archivo y lado en metros. */
export const FOTO = { brick: ['foto/brick', 1], plaster: ['foto/plaster', 2.2, 1.6, 2.5], siding: ['foto/siding', 2.4, 4, 4], batten: ['foto/batten', 2.4, 3.4, 3.4], wood: ['foto/wood', 1.4, 1.3, 2], planks: ['foto/planks', 1.7], stone: ['foto/stone', 2.5], rooftile: ['foto/rooftile', 2.5], thatch: ['foto/thatch', 1.1], grass: ['foto/grass', 2.4], corr: ['foto/corr', 2, 1.4, 1.6], fabric: ['foto/fabric', .3], leather: ['foto/leather', .4], rubble: ['realista/old_stone_wall', 2], ashlar: ['realista/medieval_blocks_03', 2], slate: ['realista/grey_roof_tiles_02', 1.5] };
// Variantes por aspecto: f_ foto, e_ pintado a mano, c_ plano. En las dibujadas las piezas son más grandes.
const GRANDE = { e_: 1.5, c_: 1.8 }, FIJO = new Set(['paint', 'metal', 'panel', 'tiles', 'plaster', 'grass']);
for (const k of Object.keys(TILE)) { for (const p in GRANDE) TILE[p + k] = TILE[k].map(v => v * (FIJO.has(k) ? 1 : GRANDE[p])); if (FOTO[k]) TILE['f_' + k] = [FOTO[k][1], FOTO[k][1]]; }
export const basico = k => k.replace(/^[fec]_/, '');
const LARGE = new Set(['planks', 'brick', 'rubble', 'ashlar', 'siding', 'batten', 'corr', 'rooftile', 'slate', 'plaster', 'thatch', 'grass', 'panel', 'stone']);
export const pixels = kind => LARGE.has(basico(kind)) && kind[0] + kind[1] !== 'c_' ? 1024 : 512;
export const ESTADOS = ['Nuevo', 'Usado', 'Viejo', 'Abandonado'], MUSGOS = ['Nada', 'Poco', 'Bastante', 'Mucho'];

const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const SRGB = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const c = i / 4096; return Math.round(255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)); });
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// ------------------------------------------------------------ ruido
const memo = new Map();
const kept = (key, make) => { let v = memo.get(key); if (v) memo.delete(key); else v = make(); memo.set(key, v); if (memo.size > 14) memo.delete(memo.keys().next().value); return v; };
function addNoise(out, S, nx, ny, seed, amp) {
  const r = rng(seed * 7919 + 13), G = Float32Array.from({ length: nx * ny }, r), X0 = new Int32Array(S), X1 = new Int32Array(S), FX = new Float32Array(S), row = new Float32Array(S);
  for (let x = 0; x < S; x++) { const u = x * nx / S, i = Math.floor(u), f = u - i; X0[x] = i % nx; X1[x] = (i + 1) % nx; FX[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < S; y++) {
    const v = y * ny / S, j = Math.floor(v), f = v - j, g = f * f * (3 - 2 * f), a = (j % ny) * nx, b = ((j + 1) % ny) * nx, o = y * S;
    for (let x = 0; x < S; x++) { const p = G[a + X0[x]], q = G[a + X1[x]], s = G[b + X0[x]], t = G[b + X1[x]], h = p + (q - p) * FX[x], k = s + (t - s) * FX[x]; out[o + x] += amp * (h + (k - h) * g); }
  }
}
/** Ruido de varias octavas entre 0 y 1; nx y ny distintos lo estiran. */
const fbm = (S, nx, ny, oct, seed) => kept(`${S},${nx},${ny},${oct},${seed}`, () => {
  const out = new Float32Array(S * S); let a = .5, t = 0; for (let i = 0; i < oct; i++) { addNoise(out, S, Math.min(S, nx << i), Math.min(S, ny << i), seed + i * 17, a); t += a; a *= .5; }
  for (let i = 0; i < out.length; i++) out[i] = clamp((out[i] / t - .5) * 1.7 + .5); return out;
});
/** Celdas irregulares: distancia al borde (0 en la junta) y un número por celda. `off` desplaza las filas impares. */
const cells = (S, nx, ny, jit, off, seed, warp = 0) => kept(`c${S},${nx},${ny},${jit},${off},${seed},${warp}`, () => {
  const r = rng(seed * 31 + 7), n = nx * ny, PX = new Float32Array(n), PY = new Float32Array(n), ID = new Float32Array(n), D = new Float32Array(S * S), I = new Float32Array(S * S), W = warp ? [fbm(S, 5, 5, 3, seed + 3), fbm(S, 5, 5, 3, seed + 9)] : null, asp = ny / nx;
  for (let i = 0; i < n; i++) { PX[i] = .5 + (r() - .5) * jit; PY[i] = .5 + (r() - .5) * jit; ID[i] = r(); }
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) {
    let u = x / S * nx, v = y / S * ny; if (W) { u += (W[0][o] - .5) * warp + nx; v += (W[1][o] - .5) * warp + ny; }
    const j0 = Math.floor(v); let a = 9, b = 9, id = 0, ax = 0, ay = 0, bx = 0, by = 0;
    for (let dj = -1; dj <= 1; dj++) { const j = (j0 + dj + ny) % ny, s = j & 1 ? off : 0, i0 = Math.floor(u - s);
      for (let di = -1; di <= 1; di++) { const i = (i0 + di + nx * 2) % nx, k = j * nx + i, qx = (i0 + di + PX[k] + s - u) * asp, qy = j0 + dj + PY[k] - v, d = qx * qx + qy * qy; if (d < a) { b = a; bx = ax; by = ay; a = d; ax = qx; ay = qy; id = k; } else if (d < b) { b = d; bx = qx; by = qy; } } }
    const ex = bx - ax, ey = by - ay, l = Math.hypot(ex, ey) || 1; D[o] = ((ax + bx) * ex + (ay + by) * ey) / (2 * l); I[o] = ID[id];
  }
  return { D, I };
});
/** Piezas rectangulares por filas. f(fila, pieza) → azar de la pieza; llama a put(o, dist al borde en m, u 0..1, v 0..1, azar). */
function bricks(S, [tw, th], nx, ny, off, seed, put) {
  const r = rng(seed), ID = Float32Array.from({ length: nx * ny * 3 }, r), w = tw / nx, h = th / ny;
  for (let y = 0, o = 0; y < S; y++) { const v = y / S * ny, j = Math.floor(v), fv = v - j, s = typeof off === 'function' ? off(j) : j & 1 ? off : 0; for (let x = 0; x < S; x++, o++) { const u = (x / S * nx + s) % nx, i = Math.floor(u), fu = u - i; put(o, Math.min(fu, 1 - fu) * w, Math.min(fv, 1 - fv) * h, fu, fv, ID, (j * nx + i) * 3, x, y); } }
}

// ------------------------------------------------------------ acabados
// Cada uno rellena L (claridad sobre el color), T (matiz cálido/frío), H (altura) y J (hueco donde se junta suciedad),
// y puede devolver capas de color propio, como el mortero.
const layer = (rgb, a, extra = {}) => ({ rgb: hex(rgb).map(v => LIN[v]), a, ...extra });
function grain(S, seed, rings) {
  return kept(`g${S},${seed},${rings}`, () => {
    const soft = fbm(S, 2, 6, 3, seed), fine = fbm(S, 4, S >> 2, 2, seed + 5), out = new Float32Array(S * S), r = rng(seed + 77), knots = Array.from({ length: 3 }, () => [r(), r(), .5 + r()]);
    for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) {
      let k = 0, eye = 0; const u = x / S, v = y / S; for (const q of knots) { let dx = Math.abs(u - q[0]), dy = Math.abs(v - q[1]); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const d = dx * dx * 900 + dy * dy * 260; if (d < 9) { const g = Math.exp(-d); k += g * q[2]; eye = Math.max(eye, step(.75, 1, g)); } }
      const w = .5 + .5 * Math.sin(6.2832 * (v * rings + soft[o] * 3.2 + k)); out[o] = clamp(.55 * w * w * w + .45 * fine[o] + eye * .5);
    }
    return out;
  });
}
const KIND = {
  wood(S, q) { const g = grain(S, 3, 9), f = fbm(S, 3, 3, 3, 21), p = fbm(S, 10, 200, 2, 4); for (let o = 0; o < S * S; o++) { const pore = step(.72, .9, p[o]); q.L[o] = 1.02 - .3 * g[o] - .13 * pore - .08 * f[o]; q.T[o] = g[o] * .5; q.H[o] = -.0004 * g[o] - .0004 * pore; q.J[o] = pore * .6 + g[o] * .3; } },
  planks(S, q) {
    const g = grain(S, 5, 40), f = fbm(S, 3, 3, 3, 21), r = rng(4), sh = Array.from({ length: 12 }, () => r() * 2), M = S - 1;
    bricks(S, TILE.planks, 2, 12, j => sh[j], 9, (o, ex, ey, fu, fv, ID, i, x, y) => { const a = ID[i], k = g[((y + (a * 900 | 0) & M) * S) + (x + (ID[i + 1] * 900 | 0) & M)], e = Math.min(ex, ey), gap = 1 - step(.0006, .0026, e); q.L[o] = (.8 + .2 * a - .24 * k - .05 * f[o]) * (1 - .62 * gap); q.T[o] = (ID[i + 2] - .5) * 1.2 + k * .4; q.H[o] = -.0022 * (1 - step(0, .004, e)) - .0003 * k + (ID[i + 1] - .5) * .0006; q.J[o] = 1 - step(.001, .007, e); });
  },
  siding(S, q) { const g = grain(S, 3, 22), f = fbm(S, 8, 5, 4, 2); bricks(S, TILE.siding, 1, 12, 0, 3, (o, ex, ey, fu, fv, ID, i) => { q.L[o] = (.97 - .05 * g[o] - .04 * f[o]) * (1 - .5 * step(.94, 1, fv)) * (.96 + .04 * ID[i]); q.H[o] = .014 * (1 - fv) - .0004 * g[o]; q.J[o] = step(.86, 1, fv); }); },
  batten(S, q) { // tablas verticales con tapajuntas
    const g = grain(S, 3, 22), f = fbm(S, 5, 8, 4, 2); bricks(S, TILE.batten, 8, 1, 0, 3, (o, ex, ey, fu, fv, ID, i, x, y) => { const d = Math.abs(fu - .5) * .24, tapa = 1 - step(.019, .022, d), sombra = tapa ? 0 : 1 - step(.022, .034, d), k = g[(x * 1 | 0) * S + y]; q.L[o] = (.96 - .05 * k - .04 * f[o]) * (1 - .4 * sombra) * (.95 + .05 * ID[i]); q.H[o] = .016 * tapa - .0004 * k; q.J[o] = sombra; });
  },
  corr(S, q) { // chapa ondulada: las ondas bajan por el faldón
    const f = fbm(S, 6, 6, 4, 3), n = 20; for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) { const u = x / S * n * 2 * Math.PI, w = .5 + .5 * Math.cos(u), l = Math.abs((y / S * 2) % 1), solape = 1 - step(0, .004, l); q.L[o] = (.8 + .2 * w - .05 * f[o]) * (1 - .35 * solape); q.H[o] = .014 * w - .002 * solape; q.J[o] = 1 - w; }
  },
  brick(S, q) {
    const f = fbm(S, 64, 64, 3, 6), b = fbm(S, 9, 9, 3, 8), A = new Float32Array(S * S);
    bricks(S, TILE.brick, 8, 24, .5, 12, (o, ex, ey, fu, fv, ID, i) => { const e = Math.min(ex, ey) - .005 - (f[o] - .5) * .004, s = step(0, .0035, e), a = ID[i]; A[o] = 1 - s; q.L[o] = .62 + .34 * a - .16 * (f[o] - .3) - .06 * b[o]; q.T[o] = (ID[i + 1] - .4) * 1.4; q.H[o] = s * (.006 + .002 * ID[i + 2] + f[o] * .0016) + (1 - s) * f[o] * .001; q.J[o] = 1 - step(0, .006, e); });
    return [layer('#c9c0b2', A, { v: f, k: .35 })];
  },
  ashlar(S, q) { // sillares grandes, con el canto gastado y la junta fina
    const f = fbm(S, 48, 48, 4, 6), b = fbm(S, 8, 8, 4, 8), r = rng(23), sh = Array.from({ length: 12 }, (_, i) => (i & 1 ? .5 : 0) + r() * .3), A = new Float32Array(S * S);
    bricks(S, TILE.ashlar, 6, 12, j => sh[j], 19, (o, ex, ey, fu, fv, ID, i) => { const e = Math.min(ex, ey) - .008 - (f[o] - .4) * .014, s = step(0, .008, e), c = step(0, .05, e), a = ID[i]; A[o] = (1 - s) * .8; q.L[o] = (.82 + .16 * a - .22 * (f[o] - .35) - .1 * b[o]) * (.82 + .18 * c); q.T[o] = (ID[i + 1] - .45) * .8; q.H[o] = s * .006 + c * .012 + f[o] * .007 + (ID[i + 2] - .5) * .006; q.J[o] = 1 - step(0, .02, e); });
    return [layer('#8d867a', A, { v: f, k: .5 })];
  },
  rubble(S, q) {
    const c = cells(S, 9, 14, .62, .5, 5, .35), f = fbm(S, 36, 36, 4, 6), b = fbm(S, 9, 9, 4, 8), A = new Float32Array(S * S);
    for (let o = 0; o < S * S; o++) { const e = c.D[o] - .055 - (f[o] - .5) * .07, s = step(0, .06, e), a = c.I[o], t = step(0, .3, e); A[o] = 1 - s; q.L[o] = (.62 + .38 * a - .3 * (f[o] - .35) - .1 * b[o]) * (.78 + .22 * t); q.T[o] = ((a * 7.3) % 1 - .45) * 1.3; q.H[o] = s * .006 + t * .016 + s * f[o] * .009 + (1 - s) * f[o] * .003; q.J[o] = 1 - step(0, .1, e); }
    return [layer('#8d867a', A, { v: f, k: .5 })];
  },
  rooftile(S, q) {
    const f = fbm(S, 40, 40, 4, 6), b = fbm(S, 7, 7, 3, 8);
    bricks(S, TILE.rooftile, 12, 8, 0, 14, (o, ex, ey, fu, fv, ID, i) => { const c = Math.sin(Math.PI * fu), a = ID[i], lip = step(0, .05, fv), sh = step(.8, 1, fv); q.L[o] = (.66 + .34 * a - .18 * (f[o] - .4) - .08 * b[o]) * (.5 + .5 * Math.sqrt(c)) * (1 - .5 * sh * (1 - .3 * c)) * (.75 + .25 * lip); q.T[o] = (ID[i + 1] - .4) * 1.2; q.H[o] = .034 * Math.sqrt(c) + .016 * (1 - fv) * lip + f[o] * .0012; q.J[o] = clamp(1 - step(.12, .5, c) + sh * .7); });
  },
  slate(S, q) {
    const f = fbm(S, 24, 80, 3, 6), b = fbm(S, 9, 9, 3, 8);
    bricks(S, TILE.slate, 12, 16, .5, 15, (o, ex, ey, fu, fv, ID, i) => { const a = ID[i], cut = .03 + .03 * f[o] + .05 * ID[i + 2] * fu, low = step(cut - .02, cut, fv), g = step(.001, .004, ex); q.L[o] = (.58 + .42 * a - .22 * (f[o] - .4) - .08 * b[o]) * (.45 + .55 * low * g); q.T[o] = (ID[i + 1] - .5) * 1.1; q.H[o] = (low * .009 * (1 - .8 * fv) + (ID[i + 2] - .5) * .004 * (fu - .5) + f[o] * .0018) * g; q.J[o] = clamp(1 - low * g + step(.85, 1, fv) * .6); });
  },
  thatch(S, q) { const a = fbm(S, 200, 18, 2, 2), b = fbm(S, 340, 32, 1, 5), c = fbm(S, 11, 11, 3, 9); for (let y = 0, o = 0; y < S; y++) { const fv = (y / S * 4) % 1; for (let x = 0; x < S; x++, o++) { const e = step(0, .06, fv + (a[o] - .5) * .08), h = a[o] * .55 + b[o] * .45; q.L[o] = (.52 + .55 * h - .12 * c[o]) * (.6 + .4 * e); q.T[o] = (b[o] - .4) * .9; q.H[o] = h * .014 + .02 * (1 - fv) * e; q.J[o] = 1 - h; } } },
  panel(S, q) {
    const f = fbm(S, 9, 9, 4, 3), P = [[0, 0, .625, .5], [.625, 0, .375, .5], [0, .5, .375, .5], [.375, .5, .625, .5]];
    for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) { const u = (x + .5) / S * 2 % 1, v = (y + .5) / S * 2 % 1, i = P.findIndex(p => u >= p[0] && u < p[0] + p[2] && v >= p[1] && v < p[1] + p[3]), p = P[i], ex = Math.min(u - p[0], p[0] + p[2] - u) * 1.6, ey = Math.min(v - p[1], p[1] + p[3] - v) * 1.6, e = Math.min(ex, ey), gap = 1 - step(.002, .006, e), d = Math.hypot(ex - .045, ey - .045), bolt = 1 - step(.007, .0095, d), ring = bolt - (1 - step(.0045, .0065, d)); q.L[o] = (.97 - .035 * (i % 3) - .03 * f[o]) * (1 - .6 * gap) * (1 - .4 * ring); q.H[o] = -.005 * gap + bolt * .0016 + .0012 * step(.006, .012, e); q.J[o] = clamp(gap + ring + 1 - step(.006, .03, e)); }
  },
  tiles(S, q) { const f = fbm(S, 5, 5, 4, 3), A = new Float32Array(S * S); bricks(S, TILE.tiles, 4, 4, 0, 11, (o, ex, ey, fu, fv, ID, i) => { const e = Math.min(ex, ey), s = step(.0015, .003, e); A[o] = 1 - s; q.L[o] = .95 + .05 * ID[i] - .07 * f[o]; q.T[o] = (ID[i + 1] - .5) * .3; q.H[o] = s * .0015 + step(.003, .007, e) * .0008; q.J[o] = 1 - step(.002, .008, e); q.R[o] += (1 - s) * .5; }); return [layer('#a39e95', A)]; },
  fabric(S, q) { const f = fbm(S, 40, 40, 2, 3), n = 32; for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) { const u = x / S * n, v = y / S * n, a = Math.floor(u) + Math.floor(v) & 1, w = Math.sin(Math.PI * (u % 1)), t = Math.sin(Math.PI * (v % 1)), h = a ? w * (.45 + .55 * t) : t * (.45 + .55 * w); q.L[o] = .7 + .3 * h - .1 * f[o]; q.H[o] = h * .0011 + f[o] * .0003; q.J[o] = 1 - h; } },
  leather(S, q) { const c = cells(S, 44, 44, .95, 0, 5), f = fbm(S, 6, 6, 4, 3); for (let o = 0; o < S * S; o++) { const s = step(0, .22, c.D[o]); q.L[o] = .82 + .15 * s - .12 * (f[o] - .5); q.H[o] = s * .0007 + f[o] * .0006; q.J[o] = 1 - s; } },
  marble(S, q) { const a = fbm(S, 3, 3, 6, 4), b = fbm(S, 5, 5, 5, 31), c = fbm(S, 2, 2, 4, 12); for (let o = 0; o < S * S; o++) { const v = (1 - step(0, .035, Math.abs(a[o] - .5))) * step(.3, .75, c[o]), w = (1 - step(0, .02, Math.abs(b[o] - .46))) * .5; q.L[o] = 1 - .34 * v - .2 * w - .1 * c[o]; q.T[o] = -v * .5; } q.flat = true; },
  stone(S, q) { const f = fbm(S, 7, 7, 6, 4), g = fbm(S, 120, 120, 2, 3), h = fbm(S, 256, 256, 1, 8); for (let o = 0; o < S * S; o++) { const pit = step(1.02, 1.12, h[o] + f[o] * .25); q.L[o] = 1 - .24 * f[o] - .06 * g[o] - .18 * pit; q.H[o] = f[o] * .0015 + g[o] * .0004 - pit * .0016; q.J[o] = pit; } },
  plaster(S, q) { const f = fbm(S, 8, 8, 6, 4), g = fbm(S, 105, 105, 2, 3); for (let o = 0; o < S * S; o++) { q.L[o] = 1 - .07 * f[o] - .04 * g[o]; q.H[o] = f[o] * .004 + g[o] * .0009; q.J[o] = 1 - f[o]; } },
  leaves(S, q) { const c = cells(S, 26, 26, .95, .5, 5, .8), f = fbm(S, 5, 5, 4, 3); for (let o = 0; o < S * S; o++) { const s = step(0, .4, c.D[o]); q.L[o] = (.42 + .4 * c.I[o] + .25 * f[o]) * (.55 + .45 * s); q.T[o] = (c.I[o] - .4) * 1.6; q.H[o] = s * .012 + c.I[o] * .008; q.J[o] = 1 - s; } },
  grass(S, q) { const a = fbm(S, 330, 230, 1, 2), b = fbm(S, 9, 9, 5, 5), c = fbm(S, 100, 100, 2, 9); for (let o = 0; o < S * S; o++) { const h = a[o] * .7 + c[o] * .3; q.L[o] = .5 + .42 * h + .2 * (b[o] - .4); q.T[o] = (b[o] - .4) * 1.1 + (a[o] - .5) * .5; q.H[o] = h * .022; q.J[o] = 1 - h; } },
  paint(S, q) { const f = fbm(S, 6, 6, 4, 3); for (let o = 0; o < S * S; o++) { q.L[o] = 1 - .03 * f[o]; q.J[o] = 1 - f[o]; } },
  metal(S, q) { const f = fbm(S, 5, 5, 5, 3); for (let o = 0; o < S * S; o++) { q.L[o] = 1 - .06 * f[o]; q.J[o] = 1 - f[o]; } },
};
/** Cómo envejece cada acabado. */
const AGES = { wood: 'madera', planks: 'madera', siding: 'pintado', batten: 'pintado', corr: 'metal', paint: 'pintado', brick: 'piedra', rubble: 'piedra', ashlar: 'piedra', rooftile: 'piedra', slate: 'piedra', tiles: 'piedra', stone: 'piedra', marble: 'piedra', plaster: 'yeso', panel: 'panel', metal: 'metal', fabric: 'tela', leather: 'tela', leaves: 'planta', grass: 'planta', thatch: 'paja' };
const cracks = (S, n, seed, w) => { const c = cells(S, n, n, .9, 0, seed, .9), m = fbm(S, 7, 7, 2, seed + 2), f = fbm(S, 40, 40, 2, seed + 4); return (o, k) => (1 - step(w * .3, w * (.7 + 1.2 * f[o]), c.D[o])) * step(.62 - .3 * k, .72 - .3 * k, m[o]); };

function age(S, full, q, e, mo, metal) {
  const kind = basico(full), n = S * S, out = [], k = e / 3, how = AGES[kind], [tw, th] = TILE[full], per = (m, min = 4) => [Math.max(min, Math.round(tw / m)), Math.max(min, Math.round(th / m))], N = fbm(S, ...per(.42), 6, 41), F = fbm(S, ...per(.045, 20), 3, 43), add = (rgb, f, extra) => { const a = new Float32Array(n); for (let o = 0; o < n; o++) a[o] = f(o); out.push(layer(rgb, a, extra)); return a; };
  if (e) {
    if (how === 'metal' || how === 'panel') {
      const cu = metal === 'cobre', cut = [1, .7, .53, .38][e] + (how === 'panel' ? .1 : 0), drip = fbm(S, per(.03)[0], 5, 3, 47);
      add('#2a2622', o => .4 * k * step(.45, .9, N[o] * .6 + q.J[o] * .4)); // mugre
      const f = o => step(cut, cut + .1, N[o] * .72 + F[o] * .2 + (how === 'panel' ? q.J[o] * .22 + (drip[o] - .5) * .25 : drip[o] * .1)), a = add(cu ? '#587f6e' : '#8a4a24', f, { v: F, k: .9, rough: .92, metal: 0 }); add(cu ? '#86a594' : '#4a2413', o => a[o] * step(.5, .85, fbm(S, 14, 14, 3, 51)[o]) * .8);
      for (let o = 0; o < n; o++) q.H[o] += a[o] * (F[o] * .0012 - .0002);
    } else if (how === 'madera' || how === 'pintado') {
      const long = fbm(S, 5, 120, 2, 45), wide = fbm(S, 3, 40, 2, 46);
      if (how === 'madera') { add('#8f8a80', o => k * .62 * step(.25, .8, N[o]), { v: long, k: .4 }); add('#2c2119', o => k * .5 * step(.5, .95, N[o] * .4 + q.J[o] * .6)); }
      else { const cut = [1, .74, .6, .46][e], a = add('#8d7a64', o => step(cut, cut + .035, N[o] * .5 + long[o] * .3 + F[o] * .2 + q.J[o] * .06), { v: long, k: .6, rough: .9, metal: 0 }); for (let o = 0; o < n; o++) q.H[o] -= a[o] * .0009; add('#4a4236', o => k * .4 * step(.35, .95, N[o] * .5 + q.J[o] * .5)); }
      if (e > 1) { const a = add('#1c1510', o => step(.86 - .05 * k, .9 - .05 * k, long[o]) * step(.5, .7, wide[o]) * .8); for (let o = 0; o < n; o++) q.H[o] -= a[o] * .0022; }
    } else if (how === 'piedra' || how === 'yeso') {
      const run = fbm(S, per(.045)[0], 3, 3, 48);
      add('#3a342b', o => k * .55 * step(.3, .95, N[o] * .45 + q.J[o] * .3 + run[o] * .3)); if (how === 'yeso' || kind === 'stone') add('#6b5b45', o => k * .3 * step(.45, .8, run[o]) * step(.3, .7, N[o]));
      if (how === 'yeso' && e > 1) { const cut = e === 2 ? .74 : .61, d = o => step(cut, cut + .018, N[o] * .85 + F[o] * .15), a = add('#93806a', d, { v: F, k: .7, rough: 1 }); for (let o = 0; o < n; o++) q.H[o] = q.H[o] * (1 - a[o]) + a[o] * (F[o] * .003 - .006); }
      if (e > 1 || how === 'yeso') { const w = how === 'yeso' ? .008 + .005 * k : .012 * k, c = cracks(S, Math.max(3, Math.round(tw / .65)), 61, w), a = add('#241f1a', o => c(o, k) * .85); for (let o = 0; o < n; o++) q.H[o] -= a[o] * .004; }
      if (how === 'piedra') for (let o = 0; o < n; o++) { const c = k * step(.68, .8, F[o] * .6 + N[o] * .4); q.H[o] -= c * .003; q.L[o] *= 1 + .12 * c; }
    } else if (how === 'tela') { for (let o = 0; o < n; o++) q.L[o] = q.L[o] * (1 - .12 * k) + .06 * k; add('#5a4a36', o => k * .5 * step(.52, .8, N[o])); add('#b9ab95', o => k * .28 * step(.4, .9, F[o])); }
    else if (how === 'planta') add('#b8a55c', o => k * .6 * step(.56 - .25 * k, .95, N[o] * .75 + F[o] * .25), { v: F, k: .5 });
    else if (how === 'paja') { add('#6d675c', o => k * .8 * step(.2, .8, N[o]), { v: F, k: .5 }); add('#2a241c', o => k * .45 * q.J[o]); }
  }
  if (mo && !['tela', 'planta'].includes(how)) {
    const cut = [1, .66, .53, .4][mo] + (how === 'metal' ? .16 : how === 'panel' || how === 'pintado' ? .08 : 0), M = fbm(S, ...per(.5), 6, 71), G = fbm(S, ...per(.018, 60), 2, 73), T = fbm(S, ...per(.12, 9), 3, 75);
    add('#3b3d2a', o => .5 * step(cut - .12, cut + .06, M[o] * .7 + q.J[o] * .3), { rough: 1 });
    const a = add('#565a36', o => step(cut, cut + .09, M[o] * .66 + q.J[o] * .26 + (F[o] - .5) * .22), { v: G, k: .9, rough: 1, metal: 0 }); add('#7d8052', o => a[o] * .55 * step(.55, .85, T[o]), { v: G, k: .6 }); for (let o = 0; o < n; o++) q.H[o] += a[o] * (.002 + G[o] * .004);
  }
  return out;
}

// ------------------------------------------------------------ aspectos
const fotos = new Map();
/** Datos de una foto: { S, rgb, nor } en RGBA, con la fila 0 arriba. */
export const ponFoto = (kind, d) => { fotos.set(kind, d); shapes.clear(); };
export const tieneFoto = kind => fotos.has(kind);
/** Lee la foto que usa un acabado, si no está ya. Vale en la ventana y en un worker. */
export async function prepara(kind) {
  if (!kind.startsWith('f_') || fotos.has(kind)) return; const lee = async f => { const b = await createImageBitmap(await (await fetch(new URL(`../img/${f}.webp`, import.meta.url))).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height); };
  try { const f = FOTO[kind.slice(2)][0], [a, n] = await Promise.all([lee(f), lee(f + '_n')]); ponFoto(kind, { S: a.width, rgb: a.data, nor: n.data, N: n.width }); } catch { /* sin la foto queda el acabado dibujado */ }
}
/** El color sale de la foto como variación sobre el elegido; la suciedad se junta en lo oscuro. */
function retrato(S, q, { S: W, rgb, nor, N }, [, , fuerza = 1, relieve = 1]) {
  const n = S * S, C = q.C = new Float32Array(n * 3), P = q.N = new Float32Array(n * 2), m = [0, 0, 0], k = W / S, h = N / S;
  for (let y = 0, o = 0; y < S; y++) { const a = (W - 1 - Math.floor(y * k)) * W, b = (N - 1 - Math.floor(y * h)) * N; for (let x = 0; x < S; x++, o++) { const i = (a + Math.floor(x * k)) * 4, j = (b + Math.floor(x * h)) * 4; for (let c = 0; c < 3; c++) m[c] += C[o * 3 + c] = LIN[rgb[i + c]]; const z = Math.max(.25, nor[j + 2] / 127.5 - 1); P[o * 2] = (nor[j] / 127.5 - 1) / z * relieve; P[o * 2 + 1] = (nor[j + 1] / 127.5 - 1) / z * relieve; } }
  for (let c = 0; c < 3; c++) m[c] = n / m[c]; for (let o = 0; o < n; o++) { let l = 0; for (let c = 0; c < 3; c++) l += C[o * 3 + c] = fuerza === 1 ? C[o * 3 + c] * m[c] : (C[o * 3 + c] * m[c]) ** fuerza; q.J[o] = clamp(1.15 - l / 2.4); q.L[o] = 1; } return [];
}
/** Media de los vecinos, repitiendo por los bordes. */
function suave(A, S, r) {
  const M = S - 1, B = new Float32Array(S * S), k = 1 / (2 * r + 1); for (let y = 0; y < S; y++) { const a = y * S; let t = 0; for (let x = -r; x <= r; x++) t += A[a + (x & M)]; for (let x = 0; x < S; x++) { B[a + x] = t * k; t += A[a + (x + r + 1 & M)] - A[a + (x - r & M)]; } }
  for (let x = 0; x < S; x++) { let t = 0; for (let y = -r; y <= r; y++) t += B[(y & M) * S + x]; for (let y = 0; y < S; y++) { A[y * S + x] = t * k; t += B[(y + r + 1 & M) * S + x] - B[(y - r & M) * S + x]; } }
}
const reparto = A => { let m = 0, v = 0, n = 0; for (let i = 0; i < A.length; i += 7) { m += A[i]; n++; } m /= n; for (let i = 0; i < A.length; i += 7) v += (A[i] - m) ** 2; return [m, Math.sqrt(v / n) || 1e-6]; };
/** Pintado a mano: sin grano fino, tonos en capas, canto de arriba iluminado y el de abajo en sombra. */
function pintado(S, q) {
  const r = S >> 8, M = S - 1, f = fbm(S, 6, 6, 3, 91); suave(q.L, S, r * 2); suave(q.L, S, r); suave(q.H, S, r); suave(q.H, S, r); suave(q.T, S, r * 2);
  const [m, d] = reparto(q.L), D = new Float32Array(S * S), g = r * 2; for (let y = 0, o = 0; y < S; y++) { const u = (y + g & M) * S, b = (y - g & M) * S; for (let x = 0; x < S; x++, o++) D[o] = q.H[b + x] - q.H[u + x]; }
  const e = reparto(D)[1], ka = Math.min(1, d / .055), kl = Math.min(1, e / (reparto(q.H)[1] * .12 + 1e-9)); for (let o = 0; o < S * S; o++) { const v = Math.max(-2.2, Math.min(2.2, (q.L[o] - m) / d)), w = Math.round(v * 1.6) / 1.6, l = e > 1e-6 ? Math.max(-1, Math.min(1, D[o] / (e * 2.4))) : 0; q.L[o] = clamp((.8 + .1 * (1 - ka) + .085 * ka * (v * .45 + w * .55)) * (1 + (l > 0 ? .2 : .26) * l * kl) + .07 * (f[o] - .5)); q.T[o] = q.T[o] * 1.5 + (f[o] - .5) * .8; q.H[o] *= 1.3; }
}
/** Plano: dos o tres tonos y la junta marcada. */
function liso(S, q) {
  const r = Math.max(1, S >> 8); suave(q.L, S, r); suave(q.L, S, r); const [m, d] = reparto(q.L), k = d < .02 ? .25 : 1; for (let o = 0; o < S * S; o++) { const v = (q.L[o] - m) / d; q.L[o] = .93 + k * (.07 * step(.75, .95, v) - .13 * (1 - step(-1.15, -.9, v)) - .16 * step(.62, .74, q.J[o])); q.T[o] = q.T[o] > .35 ? .5 : 0; } q.plano = true;
}

/** Cuánto queda hundido cada punto respecto a lo que lo rodea, de 0 a 1: ahí llega menos luz. */
function cavidades(H, S, lado) {
  const a = Float32Array.from(H), b = Float32Array.from(H), n = S * S, W = new Float32Array(n); suave(a, S, Math.max(1, S >> 7)); suave(b, S, Math.max(2, S >> 5)); const k = 1 / (lado * .0042); for (let o = 0; o < n; o++) W[o] = clamp(Math.max(a[o] - H[o], (b[o] - H[o]) * .8) * k); return W;
}
const pulido = new Map();
/** Ruido suave que se repite en los bordes: unas zonas más pulidas y otras más mates. */
function manchas(S) {
  if (pulido.has(S)) return pulido.get(S); const R = new Float32Array(S * S), v = (n, x, y) => { const s = Math.sin((((x % n) + n) % n) * 127.1 + (((y % n) + n) % n) * 311.7 + n * 7.3) * 43758.5453; return s - Math.floor(s); }, e = t => t * t * (3 - 2 * t);
  for (const [n, k] of [[3, .5], [7, .3], [19, .2]]) for (let y = 0; y < S; y++) { const fy = y / S * n, j = Math.floor(fy), b = e(fy - j); for (let x = 0; x < S; x++) { const fx = x / S * n, i = Math.floor(fx), a = e(fx - i); R[y * S + x] += k * ((v(n, i, j) * (1 - a) + v(n, i + 1, j) * a) * (1 - b) + (v(n, i, j + 1) * (1 - a) + v(n, i + 1, j + 1) * a) * b); } }
  pulido.set(S, R); return R;
}
/** Lo que no depende del color; se guarda el último, porque los tintes suelen venir seguidos. */
const shapes = new Map();
function shape(s, S) {
  const key = [s.kind, s.e, s.m, s.cu, S].join(); let v = shapes.get(key); if (v) return v;
  const n = S * S, q = { L: new Float32Array(n), T: new Float32Array(n), H: new Float32Array(n), J: new Float32Array(n), R: new Float32Array(n) };
  const v2 = s.kind.slice(0, 2), foto = v2 === 'f_' && fotos.get(s.kind); let over = foto ? retrato(S, q, foto, FOTO[basico(s.kind)]) : KIND[basico(s.kind)](S, q) || []; if (v2 === 'e_' && !/paint|metal/.test(s.kind)) pintado(S, q); if (v2 === 'c_') { liso(S, q); over = over.map(y => ({ rgb: y.rgb, a: y.a })); } const worn = s.e || s.m, base = over.length; if (worn) over.push(...age(S, s.kind, q, s.e, s.m, s.cu)); if (v2 === 'c_') for (let i = base; i < over.length; i++) { const y = over[i]; suave(y.a, S, Math.max(1, S >> 8)); for (let o = 0; o < S * S; o++) y.a[o] = step(.42, .56, y.a[o]) * .85; y.v = undefined; } 
  shapes.clear(); shapes.set(key, v = { q, over }); return v;
}
/**
 * Mapas de una superficie. s: { kind, e: estado 0–3, m: musgo 0–3, color, rough, metal, cu: 'cobre' }.
 * Devuelve { S, color, normal, orm } en RGBA; `tint` indica que el color base va aparte, como multiplicador.
 * `only`: mapas que hacen falta; sin él, todos.
 */
export function surface(s, S = pixels(s.kind), only = null) {
  const n = S * S, { q, over } = shape(s, S), worn = s.e || s.m, tint = !over.length && !q.C, need = k => !only || only.includes(k);
  const color = need('color') ? new Uint8Array(n * 4) : null, base = tint ? [1, 1, 1] : hex(s.color).map(v => LIN[v]);
  if (color) for (let o = 0, i = 0; o < n; o++, i += 4) {
    const l = clamp(q.L[o]) * 255, t = q.T[o]; let r = 0, g = 0, b = 0; if (q.C) { r = Math.min(1, q.C[o * 3] * base[0]); g = Math.min(1, q.C[o * 3 + 1] * base[1]); b = Math.min(1, q.C[o * 3 + 2] * base[2]); } else { r = LIN[clamp(l * (1 + .05 * t) / 255) * 255 | 0] * base[0]; g = LIN[l | 0] * base[1]; b = LIN[clamp(l * (1 - .07 * t) / 255) * 255 | 0] * base[2]; }
    for (const y of over) { const a = y.a[o]; if (a > .002) { const v = y.v ? 1 + y.k * (y.v[o] - .5) : 1; r += (y.rgb[0] * v - r) * a; g += (y.rgb[1] * v - g) * a; b += (y.rgb[2] * v - b) * a; } }
    color[i] = SRGB[r * 4096 | 0]; color[i + 1] = SRGB[g * 4096 | 0]; color[i + 2] = SRGB[b * 4096 | 0]; color[i + 3] = 255;
  }
  let normal = null, orm = null; const [tw, th] = TILE[s.kind];
  if ((!q.flat || worn) && !q.plano && need('normal')) {
    normal = new Uint8Array(n * 4); const kx = S / tw / 2, ky = S / th / 2, H = q.H, M = S - 1;
    for (let y = 0, i = 0; y < S; y++) { const a = y * S, u = (y + 1 & M) * S, d = (y - 1 & M) * S; for (let x = 0; x < S; x++, i += 4) { let dx = (H[a + (x - 1 & M)] - H[a + (x + 1 & M)]) * kx, dy = (H[d + x] - H[u + x]) * ky; if (q.N) { dx += q.N[(a + x) * 2]; dy += q.N[(a + x) * 2 + 1]; } const l = 1 / Math.sqrt(dx * dx + dy * dy + 1); normal[i] = 127.5 + 127.5 * dx * l; normal[i + 1] = 127.5 + 127.5 * dy * l; normal[i + 2] = 127.5 + 127.5 * l; normal[i + 3] = 255; } }
  }
  if ((worn || s.det) && need('orm')) {
    orm = new Uint8Array(n * 4); const hueco = s.det && !q.plano ? cavidades(q.N ? q.J.map(v => -v * Math.min(tw, th) * .006) : q.H, S, Math.min(tw, th)) : null, liso = s.det && !q.plano ? manchas(S) : null;
    for (let o = 0, i = 0; o < n; o++, i += 4) { let r = s.rough + q.R[o], m = s.metal; for (const y of over) { const a = y.a[o]; if (y.rough !== undefined) r += (y.rough - r) * a; else if (!y.v) r += (Math.max(r, .85) - r) * a * .7; if (y.metal !== undefined) m += (y.metal - m) * a; } const w = hueco ? hueco[o] : 0; if (liso) r += .16 * (liso[o] - .5) + .12 * w; orm[i] = 255 * (1 - .72 * w); orm[i + 1] = clamp(r) * 255; orm[i + 2] = clamp(m) * 255; orm[i + 3] = 255; }
  }
  return { S, tint, color, normal, orm };
}
