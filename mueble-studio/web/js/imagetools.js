// Prepara una foto para usarla en la escena. Todo ocurre en el equipo: la imagen no se envía a ningún sitio.
const MAX = 768;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

export async function openImage(file, max = MAX) {
  if (!file?.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen.');
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('No se pudo leer la imagen. Prueba con JPG, PNG o WebP.'); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = canvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
  c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height); bmp.close(); return c;
}

/** Separa el objeto del fondo. Con transparencia la usa; si no, avanza desde los bordes por colores parecidos. */
export function cutout(src, tol = 32) {
  const W = src.width, H = src.height, px = src.getContext('2d').getImageData(0, 0, W, H).data, N = W * H, bg = new Uint8Array(N);
  let clear = 0; for (let i = 0; i < N; i++) if (px[i * 4 + 3] < 128) clear++;
  if (clear > N * .02) for (let i = 0; i < N; i++) bg[i] = px[i * 4 + 3] < 128 ? 1 : 0;
  else {
    const q = new Int32Array(N), ref = new Int32Array(N); let a = 0, b = 0;
    const seed = i => { if (!bg[i]) { bg[i] = 1; ref[i] = i; q[b++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); } for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    const d = (i, j) => Math.hypot(px[i * 4] - px[j * 4], px[i * 4 + 1] - px[j * 4 + 1], px[i * 4 + 2] - px[j * 4 + 2]);
    while (a < b) { // parecido al vecino y también al punto del borde del que salió
      const i = q[a++], x = i % W, go = j => { if (!bg[j] && d(i, j) < tol * .6 && d(ref[i], j) < tol * 2) { bg[j] = 1; ref[j] = ref[i]; q[b++] = j; } };
      if (x) go(i - 1); if (x < W - 1) go(i + 1); if (i >= W) go(i - W); if (i < N - W) go(i + W);
    }
  }
  // Se queda con la pieza más grande
  const lab = new Int32Array(N), st = new Int32Array(N); let best = 0, size = 0, n = 0;
  for (let s = 0; s < N; s++) if (!bg[s] && !lab[s]) {
    let t = 0, c = 0; lab[s] = ++n; st[t++] = s;
    while (t) { const i = st[--t], x = i % W; c++; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !bg[j] && !lab[j]) { lab[j] = n; st[t++] = j; } }
    if (c > size) { size = c; best = n; }
  }
  if (size < N * .004) return null;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && lab[y * W + x] === best;
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 8 || h < 8) return null;
  // Recorte con los colores del borde extendidos hacia fuera, para que no asome el fondo en el canto
  const out = canvas(w, h), g = out.getContext('2d', { willReadFrequently: true }), im = g.createImageData(w, h), o = im.data; let front = []; const seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x + x0, y + y0)) { const i = (y * w + x) * 4, j = ((y + y0) * W + x + x0) * 4; for (let k = 0; k < 3; k++) o[i + k] = px[j + k]; o[i + 3] = 255; seen[y * w + x] = 1; front.push(y * w + x); }
  while (front.length) { const nx = []; for (const i of front) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j]) { seen[j] = 1; o.set(o.subarray(i * 4, i * 4 + 4), j * 4); nx.push(j); } } front = nx; }
  g.putImageData(im, 0, 0);
  const mask = (x, y) => on(x + x0, y + y0), loop = trace(mask, w, h); if (!loop) return null;
  let e = 1.1, pts = simplify(loop, e); while (pts.length > 220) pts = simplify(loop, e *= 1.4);
  if (pts.length < 3) return null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), X = Math.min(...xs), Y = Math.max(...ys), sw = Math.max(...xs) - X, sh = Y - Math.min(...ys);
  const outline = pts.map(([x, y]) => [+((x - X) / sw - .5).toFixed(4), +((Y - y) / sh).toFixed(4)]).reverse(); // antihorario con la Y hacia arriba
  const rows = 48, raw = Array.from({ length: rows }, (_, i) => { const y = Math.min(h - 1, Math.round((1 - i / (rows - 1)) * (h - 1))); let a = w, b = -1; for (let x = 0; x < w; x++) if (mask(x, y)) { a = Math.min(a, x); b = x; } return b < 0 ? 0 : (b - a + 1) / 2 / w; });
  const profile = raw.map((v, i) => +((raw[Math.max(0, i - 1)] + 2 * v + raw[Math.min(rows - 1, i + 1)]) / 4).toFixed(4));
  return { canvas: out, mask, outline, profile, ar: w / h };
}
/** Contorno exterior siguiendo los bordes entre píxeles; el interior queda siempre a la derecha. */
export function trace(on, w, h) {
  let sx = -1, sy = 0; for (let y = 0; y < h && sx < 0; y++) for (let x = 0; x < w; x++) if (on(x, y)) { sx = x; sy = y; break; }
  if (sx < 0) return null;
  const pts = []; let x = sx, y = sy, d = 0; // d: 0 derecha, 1 abajo, 2 izquierda, 3 arriba
  const V = [[1, 0], [0, 1], [-1, 0], [0, -1]], left = [[0, -1], [0, 0], [-1, 0], [-1, -1]], right = [[0, 0], [-1, 0], [-1, -1], [0, -1]];
  for (let n = 0; n < 4 * w * h; n++) {
    pts.push([x, y]); x += V[d][0]; y += V[d][1]; if (x === sx && y === sy) return pts;
    const L = on(x + left[d][0], y + left[d][1]), R = on(x + right[d][0], y + right[d][1]);
    if (!R) d = (d + 1) % 4; else if (L) d = (d + 3) % 4;
  }
  return null;
}
export function simplify(p, eps) {
  const far = p.reduce((b, q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); return d > b[0] ? [d, i] : b; }, [0, 0])[1];
  const rdp = (a, b) => { const st = [[a, b]], keep = new Set([a, b]); while (st.length) { const [i, j] = st.pop(), A = p[i], B = p[j % p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let m = 0, k = -1; for (let q = i + 1; q < j; q++) { const d = Math.abs((B[0] - A[0]) * (A[1] - p[q][1]) - (A[0] - p[q][0]) * (B[1] - A[1])) / L; if (d > m) { m = d; k = q; } } if (m > eps) { keep.add(k); st.push([i, k], [k, j]); } } return [...keep].sort((x, y) => x - y); };
  return [...rdp(0, far), ...rdp(far, p.length).slice(1, -1)].map(i => p[i % p.length]);
}
/** Versión reducida a pocos colores para los renders de bob, que no admite texturas ajustadas. */
function mosaic(src, mask) {
  const k = Math.min(1, 72 / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, P = Array.from({ length: w * h }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  const inside = P.map((_, i) => !mask || mask(Math.min(src.width - 1, Math.floor((i % w + .5) / k)), Math.min(src.height - 1, Math.floor((Math.floor(i / w) + .5) / k)))), S = P.filter((_, i) => inside[i]); if (!S.length) return null;
  const lum = p => p[0] * .3 + p[1] * .6 + p[2] * .1, sorted = [...S].sort((a, b) => lum(a) - lum(b)), n = Math.min(24, S.length); let C = Array.from({ length: n }, (_, i) => sorted[Math.floor((i + .5) * sorted.length / n)].slice());
  const near = p => { let b = 0, m = Infinity; for (let i = 0; i < C.length; i++) { const q = C[i], e = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < m) { m = e; b = i; } } return b; };
  for (let r = 0; r < 7; r++) { const sum = C.map(() => [0, 0, 0, 0]); for (const p of S) { const t = sum[near(p)]; t[0] += p[0]; t[1] += p[1]; t[2] += p[2]; t[3]++; } C = C.map((q, i) => sum[i][3] ? sum[i].slice(0, 3).map(v => v / sum[i][3]) : q); }
  return { w, h, palette: C.map(hex), cells: P.map((p, i) => inside[i] ? near(p) : -1) };
}
/** Registro listo para images.js. */
export function record(src, cut = null) {
  const c = canvas(src.width, src.height), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0);
  return { src: c.toDataURL('image/jpeg', .86), ar: src.width / src.height, outline: cut?.outline || null, profile: cut?.profile || null, mosaic: mosaic(src, cut?.mask) };
}
