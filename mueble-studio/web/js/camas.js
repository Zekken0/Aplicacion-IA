// Camas con forma propia; las demás son la cama del catálogo con otros cabeceros y bases.
import { box as B, loft, rodX, cushion, disc, poly, prism, placed, abate, corre, dentro, armazon } from './solids.js';
import { D, bool, seq, four } from './casa.js';

const C = 'Dormitorio', BLANCO = '#f3f0ea';
const TEXTIL = color => [['colchon', 'Sábanas', 'lino', BLANCO], ['colcha', 'Edredón', 'lino', color]];
/** Colchón, almohadas y edredón con la cabecera hacia +Y. z: dónde se apoya el colchón. */
function ropa(w, l, z, y = 0, h = .18, cubre = .66) {
  const n = w > 1.2 ? 2 : 1, pw = Math.min(.66, w / n - .06), k = l * cubre;
  return { colchon: [cushion(w, l, h, 0, y, z, .02), ...seq(n).map(i => cushion(pw, .4, .12, (i - (n - 1) / 2) * w / n, y + l / 2 - .25, z + h - .005, .35, [8, 0, 0]))], colcha: [cushion(w + .04, k, .13, 0, y - l / 2 + k / 2 - .01, z + h - .085, .1)] };
}
/** Perfil [y, z] extruido de lado a lado. */
const perfil = (pts, w) => ({ t: 'poly', pts, depth: w, at: [-w / 2, 0, 0], rot: [90, 0, 90] });
const tumbada = (r, deg) => ({ colchon: placed(r.colchon, deg), colcha: placed(r.colcha, deg) });

D('camatrineo', 'Cama trineo', C, 'suelo', [1.62, 2.3, 1.1], [['madera', 'Madera', 'nogal'], ...TEXTIL('#7d2f35')], p => {
  const { w, d, h } = p, voluta = (y, s, H, v) => { const N = 14, a = seq(N + 1).map(i => { const t = i / N; return [y + s * v * (t < .5 ? .12 * t : .06 + (t - .5) ** 2 * 3.76), .05 + (H - .1) * t]; }), g = .045; const b = [...a.map(([u, z]) => [u, z]), ...a.slice().reverse().map(([u, z]) => [u - s * g, z])]; return [perfil(s > 0 ? b : b.reverse(), w), rodX(w + .02, .05, 0, y + s * v - s * g / 2, H - .055)]; };
  const v = .16, yb = d / 2 - v - .05, yf = -d / 2 + v + .05, L = yb - yf, r = ropa(w - .12, L - .1, .27, (yb + yf) / 2);
  return { madera: [...voluta(yb, 1, h, v), ...voluta(yf, -1, h * .66, v), ...[-1, 1].map(s => B(.04, L - .02, .22, s * (w / 2 - .03), (yb + yf) / 2, .14, .008)), B(w - .08, L - .03, .03, 0, (yb + yf) / 2, .235), ...four(w / 2 - .07, L / 2 - .02).map(([x, y]) => B(.09, .07, .09, x, y + (yb + yf) / 2, 0, .01))], ...r };
}, { lo: .75, hi: 1.25 });

D('camatroncos', 'Cama de troncos', C, 'suelo', [1.6, 2.2, 1.15], [['madera', 'Troncos', 'pino', '#a9753f'], ['manta', 'Manta', 'lana', '#8c2f2a'], ...TEXTIL('#56624a')], p => {
  const { w, d, h } = p, R = .06, x = w / 2 - R, y = d / 2 - R, r = ropa(w - .26, d - .28, .36, 0, .19), tronco = (a, rr, yy, z) => loft([[0, 0, -a / 2, rr * .93, rr * .9, 1], [0, 0, -a * .1, rr, rr * .96, 1], [0, 0, a * .22, rr * .95, rr, 1], [0, 0, a / 2, rr * .88, rr * .92, 1]], 12, [0, yy, z], [0, 90, 0]);
  const poste = (px, py, H) => loft([[px, py, 0, R * .96, R, 1], [px, py, H * .5, R, R * .94, 1], [px, py, H - .03, R * .9, R * .92, 1], [px, py, H, R * .7, R * .7, 1]], 15), largo = s => ({ ...tronco(d - R, .05, 0, 0), at: [s * x, 0, .345], rot: [90, 0, 0] });
  const alto = (yy, H) => { const n = Math.max(1, Math.round((H - .42) / .13)); return seq(n).map(i => tronco(w - R * 1.3, .0465, yy, .423 + (H - .5) * (i + .5) / n)); };
  return { madera: [...[-1, 1].flatMap(s => [poste(s * x, y, h), poste(s * x, -y, Math.max(.5, h * .62)), largo(s)]), tronco(w - R, .05, y, .33), tronco(w - R, .05, -y, .33), ...alto(y, h), ...alto(-y, Math.max(.5, h * .62)).slice(0, 2), B(w - .16, d - .16, .03, 0, 0, .34)], manta: [cushion(w - .2, .46, .15, 0, -d / 2 + .5, .455, .08)], ...r };
}, { lo: .8, hi: 1.25 });

D('camacasita', 'Cama casita', C, 'suelo', [1.02, 2.02, 1.65], [['madera', 'Madera', 'pino'], ['banderines', 'Banderines', 'lino', '#e08a5b'], ...TEXTIL('#8fb7b0')], p => {
  const { w, d, h } = p, t = .05, x = w / 2 - t / 2, y = d / 2 - t / 2, e = h - w * .42, r = ropa(w - .12, d - .14, .13, 0, .13);
  const viga = (s, yy) => poly(s > 0 ? [[0, h - t], [w / 2, e - .002], [w / 2, e + t], [0, h]] : [[0, h], [-w / 2, e + t], [-w / 2, e - .002], [0, h - t]], t, yy - t / 2);
  return { madera: [...four(x, y).map(([u, v]) => B(t, t, e + .02, u, v, 0, .004)), ...[-1, 1].flatMap(s => [viga(1, s * y), viga(-1, s * y), B(w - t, t * .8, t, 0, s * y, e - .03), B(w - t, .03, .1, 0, s * y, .06), B(.03, d - t, .1, s * x, 0, .06), B(t * .8, d - t, t, s * x, 0, e - .03)]), B(t, d - t, t, 0, 0, h - t - .012), ...[.2, .32].map(z => B(w - t, .025, .05, 0, y, z)), ...(p.barandilla ? [B(.025, d * .5, .05, x, d * .24, .36), B(.025, d * .5, .05, -x, d * .24, .36), ...[-1, 1].map(s => B(.035, .035, .32, s * x, -.02, .08))] : []), B(w - .06, d - .06, .02, 0, 0, .115)],
    ...(p.banderines ? { banderines: seq(7).map(i => { const u = (i - 3) * (w - .2) / 7, z = e - .03 - .02 * (1 - ((i - 3) / 3) ** 2); return poly([[u - .045, z], [u, z - .11], [u + .045, z]], .004, -y - t / 2 - .002); }) } : {}), ...r };
}, { params: [bool('barandilla', 'Con barandilla', true), bool('banderines', 'Con banderines', true)], lo: .85, hi: 1.3 });

D('camanido', 'Cama nido', C, 'suelo', [2.06, 1, .92], [['madera', 'Mueble', 'laca'], ['tiradores', 'Tiradores', 'nogal'], ['cojines', 'Cojines', 'lana', '#c98a52'], ...TEXTIL('#7f9bb0')], p => {
  const { w, d, h } = p, t = .03, z = .4, y = -d / 2 + .012, S = d * .82, r = tumbada(ropa(d - .1, w - .12, z, 0, .16, .62), 90), q = L => corre(L, [0, y, .03], [0, -S, 0]), b = tumbada(ropa(d - .18, w - .2, .1, 0, .13, .6), 90), n = Math.max(2, Math.round(w / .65));
  return { madera: [...[-1, 1].map(s => B(t, d, h * .82, s * (w - t) / 2, 0, 0, .008)), B(w - 2 * t + .004, t, h - .02, 0, d / 2 - t / 2, .02, .008), B(w - 2 * t + .004, d - t, .025, 0, -t / 2, z - .03), B(w - 2 * t + .004, .024, .1, 0, y, z - .075, .004), ...q([B(w - 2 * t - .01, .024, .29, 0, y, .03, .004), ...dentro([B(w - .08, d - .1, .02, 0, 0, .05), B(w - .08, .02, .1, 0, d / 2 - .06, .05), ...[-1, 1].map(s => B(.02, d - .1, .1, s * (w / 2 - .05), 0, .05))])])],
    tiradores: q([-1, 1].map(s => B(.16, .02, .025, s * w * .24, -d / 2 - .006, .22, .005))), cojines: seq(n).map(i => cushion(.38, .36, .12, (i - (n - 1) / 2) * (w - .2) / n, d / 2 - .15, z + .25, .3, [72, 0, 0])), colchon: [...r.colchon, ...q(dentro(b.colchon))], colcha: [...r.colcha, ...q(dentro(b.colcha))] };
}, { lo: .85, hi: 1.2, more: { fix: p => { p.h = Math.max(p.h, .9); } } });

D('camaalta', 'Cama alta con escritorio', C, 'suelo', [2.08, 1.04, 1.9], [['madera', 'Estructura', 'pino'], ['tablero', 'Escritorio', 'laca'], ...TEXTIL('#5b8ea6')], p => {
  const { w, d, h } = p, t = .06, x = w / 2 - t / 2, y = d / 2 - t / 2, z = h - .42, r = tumbada(ropa(d - .14, w - .16, z + .05, 0, .13), 90), xe = w / 2 - .3, ye = -d / 2 + t / 2, n = Math.max(3, Math.round(z / .27));
  return { madera: [...four(x, y).map(([u, v]) => B(t, t, h, u, v, 0, .006)), ...[-1, 1].flatMap(s => [B(w - t, .035, .12, 0, s * y, z, .004), B(.035, d - t, .12, s * x, 0, z, .004), B(.03, d - t, .06, s * x, 0, h - .1, .004)]), B(w - .08, d - .08, .02, 0, 0, z + .03), B(w - t, .03, .06, 0, y, h - .1, .004), B(w - t - .5, .03, .06, -.25, -y, h - .1, .004), B(.035, .035, h - z - .06, w / 2 - t / 2 - .5, -y, z + .06), B(.035, .035, z + .06, xe - .2, ye, 0), ...seq(n).map(i => B(.42 + .02, .03, .035, xe + .01, ye, z * (i + .8) / (n + .3))), B(w - t, .03, .1, 0, y, .3, .004)],
    tablero: [B(w - .62, d * .52, .028, -.27, d / 2 - .05 - d * .26, .73, .004), B(.028, d * .48, .72, .02 + w / 2 - .62, d / 2 - .06 - d * .24, .01), B(w - .64, .2, .022, -.27, d / 2 - .16, Math.min(z - .25, 1.12), .004), ...[-1, 1].map(s => B(.02, .18, .38, -.27 + s * (w - .68) / 2, d / 2 - .15, .745))], ...r };
}, { lo: .9, hi: 1.25 });

D('camaabatible', 'Cama abatible de pared', C, 'suelo', [1.6, .44, 2.2], [['cuerpo', 'Mueble', 'roble'], ['frente', 'Frente', 'laca'], ['tiradores', 'Tiradores', 'laton'], ...TEXTIL('#8d9a86')], p => {
  const { w, d, h } = p, t = .025, y0 = -d / 2, ze = .3, W = w - 2 * t - .008, H = h - t - ze - .006, q = L => abate(L, y0 + .012, ze, 90), n = W > 1.2 ? 2 : 1, cw = W - .1, cl = H - .1, yc = y0 + .1;
  return { cuerpo: [...armazon(w, y0, d / 2, 0, h, t), B(w - 2 * t + .004, .024, ze - .008, 0, y0 + .013, 0)],
    frente: q([...seq(2).flatMap(i => [B(W / 2 - .002, .022, H, (i - .5) * W / 2, y0 + .011, ze + .003, .002)]), ...dentro([B(W - .02, .07, .05, 0, y0 + .056, ze + .02), B(W - .02, .07, .05, 0, y0 + .056, ze + H - .06), ...[-1, 1].map(s => B(.04, .07, H - .06, s * (W / 2 - .03), y0 + .056, ze + .03)), B(W - .06, .018, H - .08, 0, y0 + .075, ze + .04)])]),
    tiradores: q([-1, 1].map(s => B(.016, .02, .3, s * .05, y0 - .01, ze + H * .62, .005))),
    colchon: q(dentro([cushion(cw, cl, .16, 0, yc + .08, ze + H / 2 - .08, .02, [90, 0, 180]), ...seq(n).map(i => cushion(Math.min(.62, cw / n - .06), .36, .08, (i - (n - 1) / 2) * cw / n, yc + .19, ze + .29 - .04, .2, [90, 0, 180]))])),
    colcha: q(dentro([cushion(cw + .02, cl * .66, .08, 0, yc + .13, ze + H - .04 - cl * .33 - .04, .08, [90, 0, 180])])) };
}, { lo: .85, hi: 1.25, more: { fix: p => { p.d = Math.min(.5, Math.max(.42, p.d)); }, top: p => p.h } });

D('camaredonda', 'Cama redonda', C, 'suelo', [2.2, 2.2, .95], [['base', 'Base', 'terciopelo', '#8a6f86'], ['cabecero', 'Cabecero', 'terciopelo', '#8a6f86'], ...TEXTIL('#c9b8c6')], p => {
  const { w, h } = p, R = w / 2 - .012, N = 7, D2 = w - .24, seg = i => { const a = (20 + 140 * i / N) * Math.PI / 180, b = (20 + 140 * (i + .96) / N) * Math.PI / 180, P = (r, k) => [Math.cos(k) * r, Math.sin(k) * r], m = (a + b) / 2; return prism([P(R, a), P(R, m), P(R, b), P(R - .1, b), P(R - .1, m), P(R - .1, a)], h - .06 - .04 * Math.abs(i - 3), [0, 0, .06]); };
  return { base: [disc(w - .5, w - .5, .08, 0), disc(w, w, .22, .07, 1, 0, 0, .03)], cabecero: seq(N).map(seg), colchon: [disc(D2, D2, .2, .27, 1, 0, -.03, .06), ...[-1, 1].map(s => cushion(.6, .4, .13, s * .33, R - .52, .465, .35, [8, 0, 0]))], colcha: [disc(D2 * .84, D2 * .72, .1, .405, 1, 0, -D2 * .13, .045)] };
}, { size: p => [p.w, p.w, p.h], lo: .85, hi: 1.25 });

D('futon', 'Futón japonés', C, 'suelo', [1.5, 2.15, .34], [['tarima', 'Tarima', 'roble'], ['colchon', 'Futón', 'lino', BLANCO], ['colcha', 'Edredón', 'lino', '#3f5570']], p => {
  const { w, d, h } = p, z = Math.max(.08, h - .24), n = Math.round(d / .15), r = ropa(w - .22, d - .2, z, 0, .1, .7); return { tarima: [...[-1, 0, 1].map(k => B(.06, d - .1, z - .02, k * (w / 2 - .12), 0, 0, .004)), ...seq(n).map(i => B(w, d / n - .025, .022, 0, -d / 2 + d * (i + .5) / n, z - .022, .003))], ...r };
}, { lo: .75, hi: 1.35, more: { fix: p => { p.h = Math.max(p.h, .34); } } });
