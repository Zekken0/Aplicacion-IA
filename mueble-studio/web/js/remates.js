// Remates de obra: lo que hace que una casa parezca construida y no una maqueta. Cumbreras, tabicas, canalones y
// bajantes, base de piedra, dinteles y alféizares, esquineras, cortinas y luces de puerta. Metros, Z hacia arriba.
import { box, poly, placed, prism, leg } from './solids.js';

const PIEDRA = /^(ladrillo|piedra|sillar|hormigon|r_)/, TABLA = /^(tablilla|tablavertical)$/, VEGETAL = /^(paja|cesped)$/;
/** Quita de un tramo [a, b] los tramos de `L`. */
const resta = (a, b, L) => { let out = [[a, b]]; for (const [p, q] of L) out = out.flatMap(([x, y]) => q <= x || p >= y ? [[x, y]] : [[x, p], [q, y]]); return out.filter(([x, y]) => y - x > .3); };
/** Media caña abierta por arriba, a lo largo de y. */
const canal = (x, z, y0, y1, r) => { const P = []; for (let i = 0; i <= 6; i++) { const a = Math.PI * (1 + i / 6); P.push([x + r * Math.cos(a), z + r * Math.sin(a)]); } for (let i = 6; i >= 0; i--) { const a = Math.PI * (1 + i / 6); P.push([x + (r - .012) * Math.cos(a), z + (r - .012) * Math.sin(a)]); } return poly(P, y1 - y0, y0); };

/**
 * Remates de un faldón de house.js. `otros`: los demás cuerpos del tejado; `apoyo(x, y)`: altura a la que acaba una
 * bajante en ese punto, o null si ahí no cabe. g: grueso del tejado.
 */
export function rematesTejado(a, otros, apoyo, { g, tejado, canalones, saliente = 0 }) {
  const out = { cumbrera: [], tabica: [], canalon: [] }; if (a.strips) return out;
  const [x0, y0, x1, y1] = a.q, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, k = a.k, deg = a.alongX ? 90 : 0;
  const [oa, ob, e0, e1] = a.alongX ? [a.ov[1], a.ov[3], a.ov[2], a.ov[0]] : [a.ov[0], a.ov[2], a.ov[1], a.ov[3]], [c0, c1] = a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]], [cl, cr] = a.alongX ? [a.cut[1], a.cut[3]] : [a.cut[0], a.cut[2]];
  const mundo = (x, y) => a.alongX ? [cx - y, cy + x] : [cx + x, cy + y], Y0 = -L / 2 - e0, Y1 = L / 2 + e1, veg = VEGETAL.test(tejado), agua = a.tipo === 'Un agua', dos = a.tipo === 'Dos aguas', max = Math.max(oa, ob, e0, e1);
  /** Tramos de un alero que no se meten en otro cuerpo. `fijo`: coordenada que no cambia. */
  const libres = (fijo, y0, y1, girado) => resta(y0, y1, otros.map(b => { const [p, q, r, s] = b.q, m = (u, v) => a.alongX ? [v - cy, cx - u] : [u - cx, v - cy], [A, B] = [m(p, q), m(r, s)], X = [Math.min(A[0], B[0]), Math.max(A[0], B[0])], Y = [Math.min(A[1], B[1]), Math.max(A[1], B[1])], [F, V] = girado ? [Y, X] : [X, Y]; return fijo > F[0] + .02 && fijo < F[1] - .02 ? V : [9e9, 9e9]; }));
  // cumbrera
  if (dos) { const w = veg ? .34 : tejado === 'chapa' ? .2 : .15, t = veg ? .09 : .035, zt = H * k + g; out.cumbrera.push(poly([[-w, zt - w * k + .002], [0, zt + .002], [w, zt - w * k + .002], [w, zt - w * k + t], [0, zt + t * 1.3], [-w, zt - w * k + t]].map(([x, z]) => [x, z - .012]), Y1 - Y0 + .02, Y0 - .01)); }
  if (dos || agua) { // juntas alzadas de la chapa
    if (tejado === 'chapa') { const n = Math.max(2, Math.round((Y1 - Y0) / .55)), cara = (p, q) => { for (let i = 0; i <= n; i++) { const y = Y0 + .015 + (Y1 - Y0 - .06) * i / n, z = x => (agua ? (x + H) * k : (H - Math.abs(x)) * k) + g, [u, v] = p < q ? [p, q] : [q, p]; out.cumbrera.push(poly([[u, z(u) - .02], [v, z(v) - .02], [v, z(v) + .035], [u, z(u) + .035]], .03, y)); } }; agua ? cara(-H - oa + .01, H + ob - .01) : (cara(-H - oa + .01, -.05), cara(.05, H + ob - .01)); }
  }
  if (a.tipo === 'Cuatro aguas') { // limatesas
    const m = Math.min(H, c0 && c1 ? H : c0 || c1 ? L : L / 2), z0 = -max * k + g, zt = m * k + g, b0 = -L / 2 + (c0 ? 0 : m), b1 = L / 2 - (c1 ? 0 : m), xt = Math.max(.005, H - m), r = veg ? .11 : .055;
    for (const [ok, y, ye] of [[!c0, b0, Y0], [!c1, b1, Y1]]) if (ok && !cl && !cr) for (const s of [-1, 1]) out.cumbrera.push(leg([s * xt, y, zt], [s * (H + (s < 0 ? oa : ob)), ye, z0], r, r)); if (b1 - b0 > .1) out.cumbrera.push({ ...leg([0, b0 - .04, zt + .005], [0, b1 + .04, zt + .004], r * 1.1, r * 1.1) });
  }
  // aleros: [lado, posición, altura de abajo, vuelo]
  const E = []; if (dos || agua) { if (!cl) E.push([-1, H + oa, -oa * k, oa]); if (!cr && !agua) E.push([1, H + ob, -ob * k, ob]); } else { const z = a.tipo === 'Mansarda' ? 0 : -max * k; if (!cl) E.push([-1, H + oa, z, oa]); if (!cr) E.push([1, H + ob, z, ob]); }
  if (!veg) for (const [s, X, z, vuelo] of E) {
    if (vuelo < .02) continue; const R = libres(s * (X - .05), Y0 + .02, Y1 - .02);
    for (const [p, q] of R) {
      out.tabica.push(box(.028, q - p, .17, s * (X - .035), (p + q) / 2, z - .1)); if (!canalones) continue;
      const r = .062, cz = z + g * .62, cxn = s * (X + r - .008); out.canalon.push(canal(cxn, cz, p, q, r)); for (const y of [p, q]) out.canalon.push(box(r * 2, .012, r + .002, cxn, y, cz - r));
      // una bajante por tramo, en la esquina en la que llega más abajo
      const dentro = [Math.max(p + .12, -L / 2 + .16), Math.min(q - .12, L / 2 - .16)]; if (q - p < 1.6 || dentro[1] < dentro[0]) continue;
      const px = s * (H + saliente + .05), T = dentro.map(y => [y, apoyo(...mundo(px, y))]).filter(t => t[1] !== null && a.z + z - t[1] > 1.2).sort((m, n) => m[1] - n[1]); if (!T.length) continue;
      const [y, suelo] = T[0], arriba = z - .32 - vuelo * .25, zs = suelo - a.z; if (arriba - zs < .6) continue; apoyo(...mundo(px, y), true); out.canalon.push(leg([px, y, arriba + .01], [px, y, zs + .16], .036, .036), leg([cxn, y, cz - r + .01], [px, y, arriba], .036, .036), leg([px, y, zs + .17], [px + s * .12, y, zs + .07], .036, .036));
      for (const h of [.25, .75]) out.canalon.push(box(.05, .1, .03, s * (H + saliente + .02), y, zs + (arriba - zs) * h));
    }
  }
  if (a.tipo === 'Cuatro aguas' && !veg) for (const [ok, Y, s] of [[!c0, Y0, -1], [!c1, Y1, 1]]) if (ok) for (const [p, q] of libres(Y - s * .05, -H - oa + .02, H + ob - .02, true)) out.tabica.push(box(q - p, .028, .17, (p + q) / 2, Y - s * .035, -max * k - .1));
  if ((dos || agua) && !veg) { // tabla que remata el hastial
    const z = x => agua ? (x + H) * k : (H - Math.abs(x)) * k; for (const [c, y] of [[c0, Y0 + .004], [c1, Y1 - .034]]) if (!c) for (const [p, q] of agua ? [[-H - oa, H + ob]] : [[-H - oa, 0], [0, H + ob]]) out.tabica.push(poly([[p, z(p) - .13], [q, z(q) - .13], [q, z(q) + g * .5], [p, z(p) + g * .5]], .03, y));
  }
  const put = L => placed(L, deg, cx, cy).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] })); return { cumbrera: put(out.cumbrera), tabica: put(out.tabica), canalon: put(out.canalon) };
}

/**
 * Remates de un paño de fachada: u a lo largo, −v hacia fuera. `holes`: huecos [u0, z0, u1, z1, ventana]. Devuelve lo que
 * va de piedra, lo que va del color de la carpintería y el zócalo alto.
 */
export function rematesFachada({ L, convex, prev, H, holes, cut, planta, ultima, adorno, mat, piel, F = 1 }) {
  const piedra = [], moldura = [], base = [], u0 = prev ? -piel : 0, u1 = L + (convex ? piel : -piel), at = (w, h, u, z, d) => box(w, d + .02, h, u, -piel - d / 2 + .01, z), dura = PIEDRA.test(mat), tabla = TABLA.test(mat), limpio = adorno === 'Ninguno', D = .032 * F;
  const libre = (z0, z1) => { let a = u0; const R = []; for (const h of holes.filter(h => h[1] < z1 && h[3] > z0).sort((a, b) => a[0] - b[0])) { if (h[0] > a) R.push([a, h[0]]); a = Math.max(a, h[2]); } if (u1 > a) R.push([a, u1]); return R.filter(([a, b]) => b - a > .06); }, faja = (out, z, h, d) => { for (const [a, b] of libre(z, z + h)) out.push(at(b - a, h, (a + b) / 2, z, d)); };
  if (!planta && !dura && adorno !== 'Troncos') faja(base, 0, .38, .03 * F);
  if (limpio && tabla) { for (const [on, u, s] of [[prev, u0, 1], [convex, u1, -1]]) if (on) moldura.push(at(.12 * F, H, u + s * (.06 * F - (s < 0 ? D / 2 : 0)), 0, D)); if (ultima && !cut) faja(moldura, H - .2, .2, D * .9); }
  if (limpio && planta && !tabla) faja(piedra, -.02, .15, D);
  if (limpio && !cut) for (const h of holes) {
    if (h[4] === 'arco') continue; const w = h[2] - h[0], c = (h[0] + h[2]) / 2, a = Math.max(u0, h[0] - .12), b = Math.min(u1, h[2] + .12), lados = holes.some(q => q !== h && q[0] < b && q[2] > a && q[3] > h[3] - .1); if (lados) continue;
    if (dura) piedra.push(at(b - a, .2, (a + b) / 2, h[3] + .004, D)); else if (tabla) { if (h[3] + .14 < H) moldura.push(at(b - a + .06, .11, (a + b) / 2, h[3] + .004, D * 1.3)); for (const [x, s] of [[h[0], -1], [h[2], 1]]) if (x + s * .1 > u0 + .13 && x + s * .1 < u1 - .13) moldura.push(at(.09, h[3] - Math.max(0, h[1]), x + s * .05, Math.max(0, h[1]), D * .8)); }
    if (h[1] > .3) (dura ? piedra : moldura).push(at(w + .16, .07, c, h[1] - .085, .075 * F));
  }
  return { piedra, moldura, base };
}

/** Tela con pliegues. Hueco mirando a −Y, de za a zb, con la cara interior en y = 0. */
export function cortinas(w, za, zb) {
  const a = Math.min(.42, w * .23), n = Math.max(3, Math.round(a / .075)), hoja = s => { const P = []; for (let i = 0; i <= n * 2; i++) P.push([s * (w / 2 + .04 - a * i / (n * 2)), .045 + (i % 2 ? .022 : -.012)]); const Q = [...P, ...P.map(([x, y]) => [x, y + .012]).reverse()]; return prism(s < 0 ? Q : Q.reverse(), zb - za + .16, [0, 0, Math.max(.02, za - .1)]); };
  return { tela: [hoja(-1), hoja(1)], barra: [box(w + .3, .02, .02, 0, .05, zb + .045)] };
}
/** Aplique de pared, con la cara de la fachada en y = −D. */
export const aplique = (x, z, D) => ({ cuerpo: [box(.09, .03, .2, x, -D - .012, z), box(.13, .13, .025, x, -D - .085, z + .2), box(.13, .13, .02, x, -D - .085, z - .02)], luz: [box(.09, .09, .19, x, -D - .085, z + .005)] });
