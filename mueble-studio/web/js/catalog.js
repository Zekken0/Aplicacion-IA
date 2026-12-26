import { ajustarVanos } from './vanos.js';
import { box, loft, cyl, leg, rodX, rodZ, cushion, disc, placed, fit, gira, corre, cajon, armazon, dentro } from './solids.js';
import { CONJUNTO, normalizeSet, buildSet } from './conjunto.js';
import { MATERIAL } from './materials.js';
import { CASA } from './casa.js';
import { conSonido } from './sonidos.js';
import { conLuz, normalizaLuz } from './luces.js';
import './camas.js';
import './asientos.js';
import './cocinabano.js';
import './exterior.js';
import './arte.js';
import './lamparas.js';
import './epocas.js';
import './modular.js';
import './trazo.js';
import { IMAGES } from './images.js';
import { PLANTAS } from './plantas.js';
import { PIEZAS } from './castillo.js';
import { normalizeTex } from './textures.js';
import { esTele, normalizaTele } from './tele.js';

const num = (k, label, def, min, max, step = .01, unit = 'cm') => ({ k, label, t: 'num', def, min, max, step, unit });
const int = (k, label, def, min, max) => ({ k, label, t: 'num', def, min, max, step: 1, unit: '' });
const sel = (k, label, opts) => ({ k, label, t: 'sel', opts, def: opts[0] });
const bool = (k, label, def) => ({ k, label, t: 'bool', def });
const slot = (k, label, def, color) => ({ k, label, def, color });
const seq = n => Array.from({ length: n }, (_, i) => i);
const corners = (x, y) => [[-x, -y], [x, -y], [-x, y], [x, y]];

// ---------------------------------------------------------------- silla
function silla(p) {
  const { w, d, h, asiento: sh } = p, E = [], A = [], t = .034;
  const rake = p.respaldo === 'Sin respaldo' ? 0 : Math.min(.07, d * .14);
  const x = w / 2 - t / 2, yf = -d / 2 + t / 2, yb = d / 2 - t / 2 - rake;
  const pad = p.tipo === 'Tapizado' ? .055 : 0, base = sh - (pad || .026);
  const backY = z => yb + rake * (z - sh) / (h - sh);
  const ang = -Math.atan2(rake, h - sh) * 180 / Math.PI;

  // Asiento
  const seatD = d - rake - .004, seatY = -rake / 2;
  if (pad) {
    E.push(box(w - .012, seatD - .012, .034, 0, seatY, base - .03, .006));
    A.push(cushion(w - .004, seatD, pad, 0, seatY, base, .18));
  } else A.push(loft([[0, seatY, base, w / 2 - .014, seatD / 2 - .014, .22], [0, seatY, base + .01, w / 2, seatD / 2, .22],
    [0, seatY, sh - .006, w / 2, seatD / 2, .22], [0, seatY, sh, w / 2 - .01, seatD / 2 - .01, .22]], 48));

  // Patas
  if (p.patas === 'Rectas') {
    for (const [sx, y] of [[-x, yf], [x, yf], [-x, yb], [x, yb]]) E.push(box(t, t, base + .004, sx, y, 0, .004));
    E.push(box(w - t, .02, .05, 0, yf, base - .055), box(w - t, .02, .05, 0, yb, base - .055));
    for (const s of [-1, 1]) E.push(box(.02, yb - yf, .05, s * x, (yf + yb) / 2, base - .055));
  } else if (p.patas === 'Cónicas') {
    for (const [sx, y] of [[-1, yf], [1, yf], [-1, yb], [1, yb]])
      E.push(leg([sx * (x - .05), y + (y < 0 ? .05 : -.04), base + .004], [sx * (x + .002), y, 0], .019, .011));
    if (!pad) E.push(box(w - .12, seatD - .12, .022, 0, seatY, base - .02, .005));
  } else {
    const r = .011, L = yb - yf;
    for (const s of [-1, 1]) {
      E.push(box(r * 2, L + r * 2, r * 2, s * x, (yf + yb) / 2, 0, .004), box(r * 2, L + r * 2, r * 2, s * x, (yf + yb) / 2, base - r * 2 + .002, .004));
      for (const y of [yf, yb]) E.push(box(r * 2, r * 2, base, s * x, y, 0, .004));
    }
    for (const y of [yf, yb]) E.push(box(w - t, r * 2, r * 2, 0, y, base - r * 2 + .002, .004));
  }

  // Respaldo
  if (p.respaldo !== 'Sin respaldo') {
    const H = h - sh, mid = f => sh + H * f;
    for (const s of [-1, 1]) E.push(loft([[s * x, backY(base - .03), base - .03, t / 2, t / 2, .2], [s * x, backY(h), h, t / 2 * .8, t / 2 * .8, .2]], 16));
    const rail = (f, hh, th = .02) => { const o = box(w - t, th, hh, 0, backY(mid(f)), mid(f) - hh / 2, .005); o.rot = [ang, 0, 0]; return o; };
    if (p.respaldo === 'Panel') E.push(rail(.68, H * .5, .018));
    if (p.respaldo === 'Travesaños') for (const f of [.34, .6, .88]) E.push(rail(f, .055));
    if (p.respaldo === 'Barrotes') {
      E.push(rail(.93, .05, .024));
      const n = Math.max(3, Math.round((w - .08) / .07));
      for (const i of seq(n)) {
        const xx = -(w - t) / 2 + (w - t) * (i + 1) / (n + 1);
        E.push(leg([xx, backY(mid(.92)), mid(.92)], [xx, backY(base), base + .004], .008, .008));
      }
    }
    if (p.respaldo === 'Tapizado') A.push(cushion(w - .02, H * .62, .055, 0, backY(mid(.66)) - .012, mid(.66) - .0275, .12, [90 + ang, 0, 0]));
  }
  if (p.brazos) for (const s of [-1, 1]) {
    const z = sh + .21;
    E.push(box(.045, yb - yf + t, .024, s * x, (yf + yb) / 2, z, .008), box(t * .8, t * .8, z - base + .02, s * x, yf + .01, base - .01, .004));
  }
  return { estructura: E, asiento: A };
}

// ---------------------------------------------------------------- mesa
function mesa(p) {
  const { w, d, h, grosor: g } = p, T = [], P = [], under = h - g;
  const recta = p.forma === 'Rectangular';
  T.push(recta ? box(w, d, g, 0, 0, under, Math.min(.008, g / 3)) : disc(w, d, g, under, p.forma === 'Redonda' ? 1 : .6));
  const k = recta ? 1 : p.forma === 'Redonda' ? .66 : .8;
  const X = w / 2 * k - .05, Y = d / 2 * k - .05, top = under + .004;
  const faldon = () => {
    for (const s of [-1, 1]) P.push(box(2 * X, .022, .07, 0, s * Y, under - .068), box(.022, 2 * Y, .07, s * X, 0, under - .068));
  };
  if (p.cajon && recta) { // cajón entre las patas
    const H = Math.min(.15, under * .4), W = 2 * X + .02, y0 = -Y - .02, m = L => corre(L, [0, y0, under - H], [0, -Math.min(.35, d * .6), 0]);
    P.push(...armazon(W, y0 + .012, Y + .02, under - H, under + .002, .016), ...m([box(W - .006, .02, H - .006, 0, y0, under - H + .003, .003), box(.1, .016, .012, 0, y0 - .016, under - H / 2, .003), ...dentro(cajon(W - .06, 2 * Y - .02, H * .7, 0, y0 + .01, under - H + .022))]));
  }
  if (p.patas === 'Rectas') { if (!p.cajon) faldon(); for (const [x, y] of corners(X, Y)) P.push(box(.06, .06, top, x, y, 0, .006)); }
  if (p.patas === 'Cónicas') {
    const a = Math.min(.07, X * .3), b = Math.min(.07, Y * .3);
    for (const s of [-1, 1]) P.push(box(2 * (X - a), .022, .055, 0, s * (Y - b), under - .053), box(.022, 2 * (Y - b), .055, s * (X - a), 0, under - .053));
    for (const [x, y] of corners(1, 1)) P.push(leg([x * (X - a), y * (Y - b), top], [x * X, y * Y, 0], .028, .014));
  }
  if (p.patas === 'Caballete') {
    const y1 = Math.min(.1, Y * .4);
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) P.push(leg([s * (X - .05), q * y1, top], [s * (X - .05), q * Y, 0], .026, .022, .2));
      P.push(box(.05, 2 * y1 + .1, .045, s * (X - .05), 0, under - .043, .005), box(.03, Y * 1.36, .05, s * (X - .05), 0, h * .3, .005));
    }
    P.push(box(2 * (X - .05), .03, .07, 0, 0, h * .3 - .01, .005));
  }
  if (p.patas === 'Pedestal') {
    const n = w / d > 1.7 ? 2 : 1, R = Math.min(w / n, d) * .27;
    for (const i of seq(n)) {
      const x = n === 1 ? 0 : (i ? 1 : -1) * w * .24;
      P.push(loft([[x, 0, 0, R, R, 1], [x, 0, .018, R, R, 1], [x, 0, .035, R * .5, R * .5, 1], [x, 0, .1, .05, .05, 1],
        [x, 0, under - .09, .045, .045, 1], [x, 0, under - .02, R * .55, R * .55, 1], [x, 0, top, R * .6, R * .6, 1]], 48));
    }
  }
  if (p.patas === 'Marco metálico') for (const s of [-1, 1]) {
    const x = s * (X - .03);
    for (const q of [-1, 1]) P.push(box(.05, .025, top, x, q * Y, 0, .003));
    P.push(box(.05, 2 * Y + .025, .025, x, 0, 0, .003), box(.05, 2 * Y + .025, .025, x, 0, under - .021, .003));
  }
  return { tablero: T, patas: P };
}

// ---------------------------------------------------------------- cama
const fondoCabecero = p => ({ 'Sin cabecero': 0, 'Con estantes': .26 }[p.cabecero] ?? .07), fondoPiecero = p => p.piecero === 'Sin piecero' ? 0 : .05;
const altoCama = p => Math.max(p.cabecero === 'Sin cabecero' ? p.base + .3 : p.h, /cojines|todo/.test(p.ropa) ? p.base + .558 : 0, p.piecero === 'Barrotes' ? Math.min(p.h, p.base + .42) : 0);
/** Barrotes con sus dos postes y bolas arriba. */
const barrotes = (w, h, z, y) => { const n = Math.max(3, Math.round(w / .13)), x = w / 2 - .022, t = h - .05; return [...[-1, 1].flatMap(s => [cyl(.02, .02, t, s * x, y, 0, 18), loft([[s * x, y, t - .004, .012, .012, 1], [s * x, y, t + .024, .029, .029, 1], [s * x, y, h, .008, .008, 1]], 18)]), ...[z, t - .06].map(q => rodX(2 * x, .013, 0, y, q)), ...seq(n - 1).map(i => rodZ(t - .06 - z, .008, -x + 2 * x * (i + 1) / n, y, (z + t - .06) / 2))]; };
function cama(p) {
  const { colchon: cw, largo: cl, h, base: bz } = p, E = [], C = [], M = [], V = [], X = [];
  const w = cw + .08, hb = fondoCabecero(p), pb = fondoPiecero(p), L = cl + .06 + hb + pb;
  const head = L / 2 - hb, y0 = -L / 2 + pb, mid = (y0 + head) / 2, side = Math.min(.2, bz - .06), z0 = bz - side;
  // Bastidor
  for (const s of [-1, 1]) E.push(box(.035, head - y0, side, s * (w / 2 - .0175), mid, z0, .006));
  E.push(box(w, .035, side, 0, y0 + .0175, z0, .006), box(w, .035, side, 0, head - .0175, z0, .006));
  E.push(box(w - .04, head - y0 - .04, .025, 0, mid, bz - .06));
  if (p.cajones) {
    const LL = head - y0 - .08, zc = z0 + .004; E.push(box(w - .06, LL, .02, 0, mid, 0), box(.02, LL - .01, zc - .01, 0, mid, .005), ...[-1, 1].map(s => box(w - .06, .02, zc, 0, mid + s * (LL - .02) / 2, 0)), box(w - .08, .02, zc - .01, 0, y0 + .06 + (head - y0 - .12) / 2, .005));
    for (const s of [-1, 1]) for (const i of [0, 1]) {
      const q = (head - y0 - .12) / 2;
      const y = y0 + .06 + q * (i + .5), D = Math.min(.55, w / 2 - .1);
      E.push(...corre([box(.02, q - .02, z0 - .035, s * (w / 2 - .03), y, .03, .004), ...dentro(placed(cajon(q - .08, D, (z0 - .035) * .7, 0, 0, .036), s > 0 ? 90 : -90, s * (w / 2 - .035), y))], [s * w / 2, y, .03], [s * D * .8, 0, 0]));
    }
  } else if (p.pie === 'Plataforma') E.push(box(w - .24, head - y0 - .24, z0 + .01, 0, mid, 0)); else for (const [x, y] of corners(w / 2 - .06, (head - y0) / 2 - .06)) E.push(leg([x, mid + y, bz - .05], [x, mid + y, 0], .03, .022));
  // Cabecero
  if (p.cabecero === 'Panel') C.push(box(w, .045, h - .06, 0, head + .025, .06, .008));
  if (p.cabecero === 'Listones') {
    C.push(box(w, .03, .06, 0, head + .02, h - .06, .006), box(w, .03, .08, 0, head + .02, bz - .02, .006));
    const n = Math.round(w / .09);
    for (const i of seq(n)) C.push(box(.045, .022, h - .1, -w / 2 + w * (i + .5) / n, head + .02, .06, .004));
  }
  if (p.cabecero === 'Tapizado') {
    C.push(box(w, .03, h - .073, 0, head + .05, .06, .006));
    const n = Math.max(3, Math.round(w / .24)), q = w / n, H = h - bz + .02;
    for (const i of seq(n)) C.push(cushion(q - .003, H, .06, -w / 2 + q * (i + .5), head + .025, bz - .02 + H / 2 - .03, .1, [90, 0, 0]));
  }
  if (p.cabecero === 'Capitoné') {
    C.push(box(w - .024, .03, h - .08, 0, head + .05, .07, .004), ...[-1, 1].map(s => box(.04, .05, h - .06, s * (w / 2 - .02), head + .0312, .06, .002)), box(w - .06, .047, .04, 0, head + .0305, h - .0415, .002));
    const n = Math.max(3, Math.round(w / .3)), q = (w - .083) / n, z = bz - .02, H = (h - .043 - z) / 3;
    for (const j of seq(3)) for (const i of seq(n)) C.push(cushion(q - .003, H - .003, .052, -w / 2 + .0415 + q * (i + .5), head + .025, z + H * (j + .5) - .025, .12, [90, 0, 0]));
    for (const j of [1, 2]) for (const i of seq(n - 1)) X.push(loft([[0, 0, -.012, .004, .004, 1], [0, 0, 0, .014, .014, 1], [0, 0, .012, .014, .014, 1]], 12, [-w / 2 + .0415 + q * (i + 1), head + .02, z + H * j], [90, 0, 0]));
  }
  if (p.cabecero === 'Barrotes') C.push(...barrotes(w, h, bz + .02, head + .035));
  if (p.cabecero === 'Arco') { const a = w / 2, k = Math.min(.34, (h - bz) * .55), z = h - k; C.push({ t: 'poly', pts: [[-a, .06], [a, .06], ...seq(21).map(i => { const u = Math.PI * i / 20; return [a * Math.cos(u), z + k * Math.sin(u)]; })], depth: .05, at: [0, head + .06, 0], rot: [90, 0, 0] }); }
  if (p.cabecero === 'Con estantes') {
    const f = hb - .01, y = head + .01 + f / 2, zb = Math.min(h - .24, bz + .24); C.push(...[-1, 1].map(s => box(.025, f, h, s * (w / 2 - .0125), y, 0, .003)), box(w - .04, .015, h - .03, 0, head + hb - .012, .015), box(w - .04, .025, zb, 0, head + .024, .01, .003), box(w - .04, f - .004, .025, 0, y, zb, .003), box(w - .04, f - .004, .025, 0, y, h - .027, .003));
    const n = Math.max(1, Math.round(w / .75)); for (const i of seq(n - 1)) C.push(box(.022, f - .02, h - zb - .04, -w / 2 + w * (i + 1) / n, y + .005, zb + .02));
  }
  if (p.piecero === 'Bajo') C.push(box(w, .04, bz + .16, 0, y0 - .021, .05, .008));
  if (p.piecero === 'Barrotes') C.push(...barrotes(w, Math.min(h, bz + .42), bz + .02, y0 - .025));
  // Colchón y ropa de cama
  const mh = .2, mz = bz - .04, my = head - .02 - cl / 2;
  M.push(cushion(cw, cl, mh, 0, my, mz, .02));
  const dl = cl * .68, dy = my - cl / 2 + dl / 2 - .015;
  V.push(cushion(cw + .05, dl, .15, 0, dy, mz + mh - .1, .1), cushion(cw + .058, .22, .17, 0, dy + dl / 2 - .1, mz + mh - .1, .08));
  const n = cw > 1.2 ? 2 : 1, pw = Math.min(.68, cw / n - .06);
  for (const i of seq(n)) M.push(cushion(pw, .42, .13, (i - (n - 1) / 2) * (cw / n), my + cl / 2 - .25, mz + mh - .005, .35, [8, 0, 0]));
  if (p.ropa === 'Con manta' || p.ropa === 'Con todo') X.push(cushion(cw + .07, .5, .17, 0, my - cl / 2 + .42, mz + mh - .1, .1));
  if (p.ropa === 'Con cojines' || p.ropa === 'Con todo') for (const i of seq(n)) X.push(cushion(.42, .42, .13, (i - (n - 1) / 2) * Math.min(.5, cw / n), my + cl / 2 - .53, mz + mh + .14, .3, [62, 0, 0]));
  return { estructura: E, cabecero: C, colchon: M, edredon: V, manta: X };
}

// ---------------------------------------------------------------- armario
function armario(p) {
  const { w, d, h, puertas: n } = p, C = [], F = [], K = [], G = [], t = .02, zoc = .07;
  const yB = d / 2, front = -d / 2 + .024, depth = yB - front, cy = (yB + front) / 2;
  C.push(box(w - .04, depth - .04, zoc + .01, 0, cy + .015, 0));
  for (const s of [-1, 1]) C.push(box(t, depth, h - zoc, s * (w / 2 - t / 2), cy, zoc));
  C.push(box(w - t, depth, t, 0, cy, zoc), box(w - t, depth, t, 0, cy, h - t), box(w - t, .012, h - zoc - .01, 0, yB - .006, zoc + .005));
  const iz = zoc, dh = p.cajones ? Math.min(.22, (h - .4) / 2 / p.cajones) : 0, zD = iz + dh * p.cajones;
  if (p.cajones) C.push(box(w - t, depth - .01, t, 0, cy + .005, zD - t / 2));
  const mods = Math.max(1, Math.ceil(n / 2)), mw = w / mods;
  for (const i of seq(mods - 1)) C.push(box(t, depth - .012, h - zoc - .01, -w / 2 + mw * (i + 1), cy + .006, zoc + .005));
  const zc = h - t - zD;
  for (const i of seq(mods)) {
    const x = -w / 2 + mw * (i + .5);
    if (i % 2 === 0 && zc > .9) {
      C.push(box(mw - t, depth - .03, t, x, cy + .012, h - .32));
      K.push(rodX(mw - t + .004, .012, x, cy, h - .38));
    } else for (const j of seq(Math.max(1, Math.floor(zc / .36)))) {
      const q = Math.max(1, Math.floor(zc / .36));
      C.push(box(mw - t, depth - .03, t, x, cy + .012, zD + zc * (j + 1) / (q + 1)));
    }
  }
  // Cajones
  const gap = .003, th = .02, yF = front - th / 2 - .002;
  const cols = Math.max(1, Math.round(w / .9));
  for (const r of seq(p.cajones)) for (const c of seq(cols)) {
    const q = w / cols, x = -w / 2 + q * (c + .5), z = iz + dh * r;
    const k = [], m = L => corre(L, [x, yF, z], [0, -Math.min(.42, d * .7), 0]);
    F.push(...m([box(q - gap, th, dh - gap, x, yF, z + gap / 2, .002)])); C.push(...m(dentro(cajon(q - .07, depth - .06, dh * .6, x, front - .002, z + .022))));
    tirador(p.tirador, k, x, yF - th / 2, z + dh / 2, true); K.push(...m(k));
  }
  // Puertas: se modelan con la bisagra en el origen y luego se abren
  if (p.puerta !== 'Sin puertas') for (const i of seq(n)) {
    const q = w / n, W = q - gap, z = zD + gap / 2, H = h - zD - gap, izq = n === 1 || i % 2 === 0;
    const s = izq ? 1 : -1, f = [], g = [], k = [], cx = s * W / 2;
    if (p.puerta === 'Lisa') f.push(box(W, th, H, cx, 0, z, .002));
    else if (p.puerta === 'Acanalada') {
      f.push(box(W, th * .6, H, cx, th * .2, z));
      const m = Math.round(W / .035);
      for (const j of seq(m)) f.push(box(W / m * .68, th * .7, H - .004, cx - W / 2 + W * (j + .5) / m, -th * .15, z + .002, .004));
    } else {
      const b = Math.min(.07, W * .2);
      for (const e of [-1, 1]) f.push(box(b, th, H, cx + e * (W - b) / 2, 0, z, .002), box(W - b, th, b, cx, 0, e < 0 ? z : z + H - b, .002));
      (p.puerta === 'Vidrio' ? g : f).push(box(W - b * 1.6, .006, H - b * 1.6, cx, .003, z + b * .8));
    }
    tirador(p.tirador, k, s * (W - .035), -th / 2, Math.min(Math.max(1.02, zD + .2), z + H * .6), false);
    const a = -s * p.abrir, hx = -w / 2 + q * (izq ? i : i + 1) + s * gap / 2;
    const ab = p.abrir > 45, m = L => gira(placed(L, a, hx, yF), hx, yF, z, ab ? -a : -s * (105 - p.abrir), ab ? { ab } : {});
    F.push(...m(f)); G.push(...m(g)); K.push(...m(k));
  }
  return { cuerpo: C, frentes: F, tiradores: K, vidrio: G };
}
function tirador(kind, K, x, y, z, horiz) {
  if (kind === 'Barra') {
    const L = .16;
    K.push(horiz ? rodX(L, .006, x, y - .026, z) : rodZ(L, .006, x, y - .026, z));
    for (const e of [-1, 1]) K.push(box(.008, .03, .008, x + (horiz ? e * L * .38 : 0), y - .013, z - .004 + (horiz ? 0 : e * L * .38)));
  }
  if (kind === 'Pomo') K.push(loft([[0, 0, -.002, .007, .007, 1], [0, 0, .012, .007, .007, 1], [0, 0, .016, .016, .016, 1], [0, 0, .026, .016, .016, 1], [0, 0, .03, .01, .01, 1]], 20, [x, y, z], [90, 0, 0]));
}

// ---------------------------------------------------------------- complementos
function sofa(p) {
  const { w, d, h } = p, T = [], P = [], C = [], arm = p.brazos === 'Finos' ? .1 : p.brazos === 'Anchos' ? .2 : 0, lz = .13, sz = .42, bk = .2;
  const iw = w - 2 * arm, n = p.plazas, q = iw / n;
  T.push(box(w - .02, d - .02, sz - .16 - lz, 0, 0, lz, .02));
  T.push(cushion(iw + .02, h - lz - .1, bk, 0, d / 2 - bk / 2, lz + (h - lz - .1) / 2 - bk / 2, 0, [90, 0, 0]));
  if (arm) for (const s of [-1, 1]) T.push(cushion(d, .62 - lz, arm, s * (w / 2 - arm / 2), 0, lz + (.62 - lz) / 2 - arm / 2, 0, [90, 0, 90]));
  for (const i of seq(n)) {
    const x = -iw / 2 + q * (i + .5);
    C.push(cushion(q - .006, d - bk + .02, .17, x, -bk / 2 - .01, sz - .17, .1));
    C.push(cushion(q - .012, h - sz + .02, .15, x, d / 2 - bk - .04, (h + sz) / 2 - .075, .18, [80, 0, 0]));
  }
  for (const [x, y] of corners(w / 2 - .09, d / 2 - .09)) P.push(leg([x, y, lz + .03], [x * 1.01, y * 1.01, 0], .022, .014));
  return { tapizado: T, cojines: C, patas: P };
}
function estanteria(p) {
  const { w, d, h, baldas, columnas } = p, C = [], L1 = [], L2 = [], t = .022;
  for (const i of seq(columnas + 1)) C.push(box(t, d, h, -w / 2 + t / 2 + (w - t) * i / columnas, 0, 0, .002));
  const lev = i => .04 + (h - .04 - t) * i / baldas;
  for (const i of seq(baldas + 1)) C.push(box(w - t, d - .004, t, 0, 0, lev(i)));
  if (p.trasera) C.push(box(w - t, .008, h - .05, 0, d / 2 - .006, .045));
  if (p.libros) {
    const q = (w - t) / columnas; let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const i of seq(baldas)) for (const c of seq(columnas)) {
      const free = lev(i + 1) - lev(i) - t - .03, x0 = -w / 2 + t + q * c + .012, x1 = x0 + (q - t - .024) * (.35 + .5 * rnd());
      rnd(); for (let x = x0; x < x1;) {
        const b = .018 + .028 * rnd(), bh = Math.min(free, .17 + .11 * rnd()), bd = Math.min(d - .06, .14 + .06 * rnd());
        if (bh < .08) break;
        (rnd() > .45 ? L1 : L2).push(box(b - .001, bd, bh + .001, x + b / 2, d / 2 - .03 - bd / 2, lev(i) + t - .001)); x += b;
      }
    }
  }
  return { cuerpo: C, libros: L1, libros2: L2 };
}
function lampara(p) {
  const { h, d } = p, E = [], S = [], sh = Math.min(.32, h * .3), z = h - sh;
  if (p.pie === 'Trípode') for (const a of [90, 210, 330]) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), R = d * .5 - .009;
    E.push(leg([c * .015, s * .015, z + .02], [c * R, s * R, 0], .013, .009));
  } else E.push(disc(d * .62, d * .62, .02, 0), cyl(.011, .011, z + .03, 0, 0, .01));
  E.push(cyl(.028, .028, .05, 0, 0, z - .01));
  const r0 = d / 2, r1 = p.forma === 'Cónica' ? d * .3 : d / 2;
  S.push(loft(p.forma === 'Globo'
    ? seq(9).map(i => { const a = (-80 + 20 * i) * Math.PI / 180; return [0, 0, z + sh / 2 + sh / 2 * Math.sin(a) / Math.sin(80 * Math.PI / 180), d / 2 * Math.cos(a), d / 2 * Math.cos(a), 1]; })
    : [[0, 0, z, r0, r0, 1], [0, 0, h, r1, r1, 1]], 40));
  return { estructura: E, pantalla: S };
}
function alfombra(p, img) {
  const { w, d } = p; if (img) return { textil: [box(w, d, .01, 0, 0, 0, .003)], imagen: [fit(box(w - .01, d - .01, .004, 0, 0, .0095), [0, 1])] };
  const T = [p.forma === 'Redonda' ? disc(w, d, .012, 0, 1) : box(w, d, .012, 0, 0, 0, .003)], B = [];
  if (p.cenefa) B.push(p.forma === 'Redonda' ? disc(w * .82, d * .82, .012, .002) : box(w - .24, d - .24, .012, 0, 0, .002, .003));
  return { textil: T, centro: B };
}
// ---------------------------------------------------------------- definiciones
const BASE = [
  { id: 'silla', name: 'Silla', build: silla, size: p => [p.w, p.d, p.respaldo !== 'Sin respaldo' ? Math.max(p.h, p.brazos ? p.asiento + .234 : 0) : p.brazos ? p.asiento + .234 : p.asiento],
    params: [num('w', 'Ancho', .46, .36, .9), num('d', 'Fondo', .52, .4, .9), num('h', 'Alto', .84, .6, 1.4), num('asiento', 'Alto del asiento', .46, .3, .8),
      sel('patas', 'Patas', ['Cónicas', 'Rectas', 'Patín']), sel('respaldo', 'Respaldo', ['Barrotes', 'Panel', 'Travesaños', 'Tapizado', 'Sin respaldo']),
      sel('tipo', 'Asiento', ['Tapizado', 'Tabla']), bool('brazos', 'Reposabrazos', false)],
    fix: p => { p.asiento = Math.min(p.asiento, p.h - .15); },
    slots: [slot('estructura', 'Estructura', 'roble'), slot('asiento', 'Asiento', 'lana')] },
  { id: 'mesa', name: 'Mesa', build: mesa, size: p => [p.w, p.d, p.h],
    params: [num('w', 'Largo', 1.6, .4, 3), num('d', 'Fondo', .9, .4, 1.6), num('h', 'Alto', .75, .3, 1.1), num('grosor', 'Grosor del tablero', .035, .015, .08, .005),
      sel('forma', 'Tablero', ['Rectangular', 'Ovalada', 'Redonda']), sel('patas', 'Patas', ['Cónicas', 'Rectas', 'Caballete', 'Pedestal', 'Marco metálico']), bool('cajon', 'Con cajón', false)],
    slots: [slot('tablero', 'Tablero', 'roble'), slot('patas', 'Patas', 'roble')] },
  { id: 'cama', name: 'Cama', build: cama, size: p => [p.colchon + .08, p.largo + .06 + fondoCabecero(p) + fondoPiecero(p), altoCama(p)],
    params: [num('colchon', 'Ancho del colchón', 1.5, .8, 2), num('largo', 'Largo del colchón', 2, 1.8, 2.2), num('h', 'Alto del cabecero', 1.1, .6, 1.6), num('base', 'Alto de la base', .32, .2, .5),
      sel('cabecero', 'Cabecero', ['Tapizado', 'Capitoné', 'Panel', 'Listones', 'Arco', 'Barrotes', 'Con estantes', 'Sin cabecero']), sel('piecero', 'Pies de la cama', ['Sin piecero', 'Bajo', 'Barrotes']), sel('pie', 'Apoyo', ['Patas', 'Plataforma']), sel('ropa', 'Ropa de cama', ['Sencilla', 'Con manta', 'Con cojines', 'Con todo']), bool('cajones', 'Cajones bajo la cama', false)],
    fix: p => { p.h = Math.max(p.h, p.base + .3); },
    slots: [slot('estructura', 'Estructura', 'roble'), slot('cabecero', 'Cabecero', 'lino'), slot('colchon', 'Sábanas', 'lino', '#f3f0ea'), slot('edredon', 'Edredón', 'lino', '#8fa9a6'), slot('manta', 'Manta, cojines y botones', 'lana', '#b9735a')] },
  { id: 'armario', name: 'Armario', build: armario, size: p => [p.w, p.d, p.h],
    params: [num('w', 'Ancho', 1.5, .4, 3.2), num('d', 'Fondo', .58, .3, .75), num('h', 'Alto', 2.1, .7, 2.7), int('puertas', 'Puertas', 3, 1, 6), int('cajones', 'Filas de cajones', 1, 0, 3),
      sel('puerta', 'Frente', ['Lisa', 'Enmarcada', 'Acanalada', 'Vidrio', 'Sin puertas']), sel('tirador', 'Tirador', ['Barra', 'Pomo', 'Sin tirador']), num('abrir', 'Apertura de puertas', 0, 0, 90, 1, '°')],
    slots: [slot('cuerpo', 'Cuerpo', 'roble'), slot('frentes', 'Frentes', 'laca'), slot('tiradores', 'Tiradores', 'laton'), slot('vidrio', 'Vidrio', 'vidrio')] },
  { id: 'sofa', name: 'Sofá', build: sofa, size: p => [p.w, p.d, p.h],
    params: [num('w', 'Ancho', 2.1, .8, 3.4), num('d', 'Fondo', .92, .75, 1.2), num('h', 'Alto', .82, .65, 1.1), int('plazas', 'Plazas', 3, 1, 4), sel('brazos', 'Brazos', ['Finos', 'Anchos', 'Sin brazos'])],
    slots: [slot('tapizado', 'Tapizado', 'terciopelo'), slot('cojines', 'Cojines', 'terciopelo'), slot('patas', 'Patas', 'nogal')] },
  { id: 'estanteria', name: 'Estantería', build: estanteria, size: p => [p.w, p.d, p.h],
    params: [num('w', 'Ancho', 1.2, .3, 3), num('d', 'Fondo', .32, .2, .6), num('h', 'Alto', 1.9, .4, 2.7), int('baldas', 'Huecos en vertical', 5, 1, 8), int('columnas', 'Columnas', 2, 1, 5), bool('trasera', 'Panel trasero', true), bool('libros', 'Con libros', true)],
    slots: [slot('cuerpo', 'Cuerpo', 'nogal'), slot('libros', 'Libros 1', 'plastico', '#d8d0c0'), slot('libros2', 'Libros 2', 'plastico', '#a8452f')] },
  { id: 'lampara', name: 'Lámpara', build: lampara, size: p => [p.d, p.d, p.h],
    params: [num('h', 'Alto', 1.55, .4, 2.1), num('d', 'Diámetro', .42, .2, .8), sel('pie', 'Pie', ['Trípode', 'Base']), sel('forma', 'Pantalla', ['Cilindro', 'Cónica', 'Globo'])],
    slots: [slot('estructura', 'Pie', 'negro'), { ...slot('pantalla', 'Pantalla', 'luz'), fixed: true }] },
  { id: 'alfombra', name: 'Alfombra', build: alfombra, size: p => [p.w, p.d, .014], flat: true,
    params: [num('w', 'Largo', 2.4, .5, 5), num('d', 'Ancho', 1.7, .5, 4), sel('forma', 'Forma', ['Rectangular', 'Redonda']), bool('cenefa', 'Con cenefa', true)],
    slots: [slot('textil', 'Borde', 'lana', '#b5533a'), slot('centro', 'Centro', 'lino', '#e3d6c1')] },
];
const META = {
  silla: { cat: 'Comedor' }, mesa: { cat: 'Comedor', top: p => p.h }, cama: { cat: 'Dormitorio' }, armario: { cat: 'Dormitorio', top: p => p.h }, sofa: { cat: 'Sofás y sillones' },
  estanteria: { cat: 'Salón', top: p => p.h }, lampara: { cat: 'Iluminación', light: p => p.h * .82 }, alfombra: { cat: 'Decoración', img: true },
};
for (const d of BASE) Object.assign(d, { mount: 'suelo' }, META[d.id]);
const by = id => BASE.find(d => d.id === id);
/** Mueble que reutiliza la construcción de otro con medidas y acabados propios. */
function variant(base, id, name, cat, p = {}, m = {}, extra = {}) {
  const b = by(base);
  return { ...b, id, name, cat, params: b.params.map(q => q.k in p ? { ...q, def: p[q.k] } : q), slots: b.slots.map(s => s.k in m ? { ...s, def: m[s.k][0], color: m[s.k][1] } : s), ...extra };
}
function comedor(p) {
  const t = mesa({ ...p, grosor: .035 }), n = p.sillas / 2, q = { w: .46, d: .52, h: .84, asiento: .46, patas: p.patas === 'Marco metálico' ? 'Patín' : 'Cónicas', respaldo: p.respaldo, tipo: 'Tapizado', brazos: false };
  const s = silla(q), S = [], A = [], span = p.w * (p.forma === 'Rectangular' ? 1 : .8);
  for (const i of seq(n)) for (const k of [-1, 1]) { const a = k < 0 ? 180 : 0, x = -span / 2 + span * (i + .5) / n, y = k * (p.d / 2 + .12); S.push(...placed(s.estructura, a, x, y)); A.push(...placed(s.asiento, a, x, y)); }
  return { tablero: t.tablero, patas: t.patas, sillas: S, asientos: A };
}
const mq = by('mesa').params;
const MORE = [
  { id: 'comedor', name: 'Comedor completo', cat: 'Comedor', mount: 'suelo', build: comedor, top: p => p.h, size: p => [p.w, p.d + .76, .84],
    params: [mq[0], mq[1], num('h', 'Alto', .75, .7, .8), { k: 'sillas', label: 'Sillas', t: 'num', def: 6, min: 2, max: 12, step: 2, unit: '' }, mq[4], mq[5], sel('respaldo', 'Respaldo', ['Barrotes', 'Panel', 'Travesaños', 'Tapizado'])],
    fix: p => { p.sillas = 2 * Math.round(p.sillas / 2); p.w = Math.max(p.w, p.sillas / 2 * (p.forma === 'Rectangular' ? .52 : .65)); if (p.w > 3) { p.sillas = 2 * Math.floor(3 / (p.forma === 'Rectangular' ? .52 : .65)); p.w = Math.min(3, p.w); } },
    slots: [slot('tablero', 'Tablero', 'nogal'), slot('patas', 'Patas', 'nogal'), slot('sillas', 'Sillas', 'nogal'), slot('asientos', 'Asientos', 'lino')] },
  variant('mesa', 'mesacentro', 'Mesa de centro', 'Salón', { w: 1.05, d: .6, h: .38, forma: 'Ovalada' }, { tablero: ['nogal'], patas: ['nogal'] }),
  variant('mesa', 'mesaauxiliar', 'Mesa auxiliar', 'Salón', { w: .45, d: .45, h: .5, grosor: .025, forma: 'Redonda', patas: 'Pedestal' }, { tablero: ['marmol'], patas: ['negro'] }),
  variant('mesa', 'mesilla', 'Mesilla de noche', 'Dormitorio', { w: .45, d: .4, h: .5, grosor: .025, patas: 'Rectas', cajon: true }, { tablero: ['nogal'], patas: ['nogal'] }),
  variant('silla', 'butaca', 'Butaca', 'Sofás y sillones', { w: .72, d: .74, h: .8, asiento: .4, respaldo: 'Tapizado', brazos: true }, { estructura: ['nogal'], asiento: ['terciopelo', '#c0563b'] }),
  variant('sofa', 'sillon', 'Sillón', 'Sofás y sillones', { w: .98, plazas: 1 }, { tapizado: ['lana', '#b8a68c'], cojines: ['lana', '#b8a68c'] }),
  variant('cama', 'camahierro', 'Cama de hierro', 'Dormitorio', { colchon: 1.35, h: 1.15, base: .36, cabecero: 'Barrotes', piecero: 'Barrotes', ropa: 'Con manta' }, { estructura: ['negro'], cabecero: ['negro'], edredon: ['lino', '#e4ddcf'], manta: ['lana', '#6f8a8c'] }),
  variant('cama', 'camaplataforma', 'Cama de plataforma', 'Dormitorio', { colchon: 1.6, h: .8, base: .27, cabecero: 'Panel', pie: 'Plataforma', ropa: 'Con manta' }, { estructura: ['nogal'], cabecero: ['nogal'], edredon: ['lino', '#d9d3c7'], manta: ['lana', '#4d5a52'] }),
  variant('cama', 'camacapitone', 'Cama capitoné', 'Dormitorio', { colchon: 1.8, h: 1.35, cabecero: 'Capitoné', pie: 'Plataforma', ropa: 'Con todo' }, { estructura: ['terciopelo', '#35565a'], cabecero: ['terciopelo', '#35565a'], edredon: ['lino', '#e9e4da'], manta: ['terciopelo', '#b98d4f'] }),
  variant('cama', 'camaestantes', 'Cama con estantes y cajones', 'Dormitorio', { colchon: 1.4, h: 1.15, base: .4, cabecero: 'Con estantes', cajones: true }, { estructura: ['laca'], cabecero: ['laca'], edredon: ['lino', '#7f93a8'] }),
  variant('cama', 'camaarco', 'Cama con cabecero de arco', 'Dormitorio', { colchon: 1.5, h: 1.25, cabecero: 'Arco', piecero: 'Bajo', ropa: 'Con cojines' }, { cabecero: ['roble'], edredon: ['lino', '#c9a58f'], manta: ['lana', '#e5d9c5'] }),
  variant('armario', 'vitrina', 'Vitrina', 'Comedor', { w: .95, d: .42, h: 1.95, puertas: 2, puerta: 'Vidrio', tirador: 'Pomo' }, { cuerpo: ['nogal'], frentes: ['nogal'] }),
  variant('armario', 'aparador', 'Aparador', 'Comedor', { w: 1.7, d: .44, h: .85, puertas: 4, cajones: 0, puerta: 'Enmarcada', tirador: 'Pomo' }, { cuerpo: ['nogal'], frentes: ['lacacolor'] }),
  variant('armario', 'despensa', 'Despensa', 'Cocina', { w: .8, d: .58, h: 2.2, puertas: 2, cajones: 0 }, { cuerpo: ['laca'], frentes: ['lacacolor', '#5d7f78'] }),
];
/** Todo el catálogo. `hidden`: solo se crea desde una imagen. */
export const CATALOG = [...BASE, ...MORE, ...PLANTAS, ...CASA, ...PIEZAS, CONJUNTO];
export const CATEGORIES = ['Salón', 'Sofás y sillones', 'Comedor', 'Dormitorio', 'Cocina', 'Baño', 'Electrónica', 'Clima', 'Iluminación', 'Decoración', 'Figuras', 'Plantas', 'Recibidor', 'Lavadero', 'Trabajo', 'Ocio', 'Construcción', 'Exterior', 'Medieval', 'Futurista', 'Castillo', 'Modular'];
export const CARDS = CATALOG.filter(d => !d.hidden).sort((a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat));
export const DEF = Object.fromEntries(CATALOG.map(d => [d.id, d]));

const HEX = /^#[0-9a-f]{6}$/i;
const finite = (v, def) => Number.isFinite(v) ? v : def;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Devuelve un mueble válido a partir de datos cualesquiera (archivos abiertos, versiones viejas). */
export function normalizeItem(raw, id, ids) {
  const def = Object.hasOwn(DEF, raw?.type) ? DEF[raw.type] : null;
  if (!def) return null; if (def === CONJUNTO) return normalizeSet(raw, id, ids);
  const p = {}, m = {};
  for (const q of def.params) {
    const v = raw.p?.[q.k];
    if (q.t === 'num') { p[q.k] = clamp(finite(v, q.def), q.min, q.max); if (q.step === 1) p[q.k] = Math.round(p[q.k]); }
    else if (q.t === 'sel') p[q.k] = q.opts.includes(v) ? v : q.def;
    else p[q.k] = typeof v === 'boolean' ? v : q.def;
  }
  def.fix?.(p); if (def.vanos && raw.p?.huecos) { const L = ajustarVanos(def.id, p, raw.p.huecos); if (L.length) p.huecos = L; }
  for (const s of def.slots) {
    const v = raw.m?.[s.k], ok = v && Object.hasOwn(MATERIAL, v.id) && !s.fixed;
    const mid = ok ? v.id : s.def;
    const color = ok ? (HEX.test(v.color) ? v.color : MATERIAL[mid].color) : s.color || MATERIAL[mid].color;
    m[s.k] = { id: mid, color: color.toLowerCase() };
    const t = ok && normalizeTex(v.t, ids); if (t) m[s.k].t = t;
  }
  const out = { id, type: def.id, x: finite(raw.x, 0), y: finite(raw.y, 0), rot: ((Math.round(finite(raw.rot, 0)) % 360) + 360) % 360, z: def.mount === 'pared' ? finite(raw.z, def.z || 0) : finite(raw.z, 0), p, m };
  if (Number.isInteger(raw.w) && raw.w >= 0 && raw.w <= 3) out.w = raw.w; // desgaste propio; si falta, el de la casa
  if (def.modulo) { out.n = clamp(Math.round(finite(raw.n, 0)), 0, 20); out.s = clamp(Math.round(finite(raw.s, 0)), 0, 40); } // planta e hilada de una pieza modular
  def.extra?.(out, raw); normalizaLuz(out, raw); if (esTele(out)) { const tv = normalizaTele(raw.tv); if (tv) out.tv = tv; }
  const img = ids && Object.hasOwn(ids, raw.img) ? ids[raw.img] : raw.img; if (def.img && IMAGES.has(img)) out.img = img;
  return out;
}

/** Sólidos por material, sin los grupos vacíos. */
export function buildItem(item) {
  if (item.parts) return buildSet(item);
  const g = DEF[item.type].make ? DEF[item.type].make(item) : DEF[item.type].build(item.p, item.img ? IMAGES.get(item.img) : null), out = {};
  for (const k in g) if (g[k].length) out[k] = conSonido(g[k], item.type);
  return conLuz(out, item, DEF[item.type]);
}
export const itemSize = item => item.parts ? item.box : DEF[item.type].measure ? DEF[item.type].measure(item) : DEF[item.type].size(item.p);
/** Nombre que se enseña: el que le puso la persona o el del catálogo. */
export const itemName = item => item.name || DEF[item.type].name;
