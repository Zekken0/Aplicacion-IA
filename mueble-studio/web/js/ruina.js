// Casas abandonadas, derrumbadas o a medio construir. A partir de la casa entera decide hasta dónde llega cada muro,
// qué trozos de suelo y tejado faltan y qué queda de puertas y ventanas. La misma semilla rompe siempre igual.
import { box, poly, prism, placed, loft, cyl } from './solids.js';
import { inside, grow } from './rects.js';

export const RUINAS = ['Entera', 'Abandonada', 'Derrumbada', 'Sin terminar'], GRADOS = ['Un poco', 'Bastante', 'Mucho'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export function normalizeRuin(r) { return r && RUINAS.indexOf(r.tipo) > 0 ? { tipo: r.tipo, grado: clamp(Math.round(+r.grado) || 2, 1, 3), semilla: clamp(Math.round(+r.semilla) || 1, 1, 9999) } : null; }
/** Azar repetible entre 0 y 1 para tres números enteros. */
const azar = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483629); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/** Qué queda en pie. `pisos`: por planta, { R: huellas, z: suelo, h: alto de muro, items: huellas de lo que apoya en ella }. Null si está entera. */
export function planRuina(ruina, pisos) {
  if (!ruina) return null; const { tipo, grado, semilla } = ruina, N = pisos.length, top = pisos[N - 1], cae = tipo === 'Derrumbada', obra = tipo === 'Sin terminar', all = pisos.flatMap(q => q.R), B = [Math.min(...all.map(r => r[0])), Math.min(...all.map(r => r[1])), Math.max(...all.map(r => r[2])), Math.max(...all.map(r => r[3]))];
  const fin = top.z + top.h, diag = Math.hypot(B[2] - B[0], B[3] - B[1]), sx = azar(semilla, 1, 7) > .5, cx = sx ? B[2] : B[0], cy = azar(semilla, 2, 7) > .35 ? B[1] : B[3], radio = diag * [.5, .72, 1.02][grado - 1];
  const lejos = (x, y) => Math.hypot(x - cx, y - cy) / radio;
  /** Altura absoluta a la que llega lo que queda en un punto; `k`: casilla a lo largo del muro. */
  const alto = (x, y, k = 0) => {
    if (cae) { const d = lejos(x, y); return d >= 1 ? 99 : fin * (.14 + .86 * smooth(d)) + (azar(k, semilla, 3) - .5) * .9; }
    if (obra) { if (grado === 3) return top.z + .02; const d = Math.hypot(x - cx, y - cy) / diag; return d > (grado === 1 ? .55 : 1.05) ? 99 : top.z + top.h * (.22 + .78 * d / (grado === 1 ? .55 : 1.05)); }
    return 99;
  };
  const PASO = obra ? .5 : .4, RAYA = obra ? .25 : .2;
  /** Lo que falta de un muro que sale de (x0, y0) con dirección (dx, dy): rectángulos [u0, z0, u1, z1] sobre su cara. */
  function faltan(x0, y0, dx, dy, a, b, z, h) {
    if (!cae && !obra) return []; const s = Math.abs(dx) > .5 ? x0 : y0, q = Math.abs(dx) > .5 ? dx : dy, out = [], U = [a]; const lo = Math.min(s + q * a, s + q * b), hi = Math.max(s + q * a, s + q * b);
    for (let k = Math.ceil(lo / PASO); k * PASO < hi; k++) { const u = (k * PASO - s) / q; if (u > a + .12 && u < b - .12) U.push(u); } U.push(b); U.sort((m, n) => m - n);
    for (let i = 0; i + 1 < U.length; i++) { const m = (U[i] + U[i + 1]) / 2, w = alto(x0 + dx * m, y0 + dy * m, Math.floor((s + q * m) / PASO)); let c = w > z + h - .1 ? 99 : Math.round((w - z) / RAYA) * RAYA + .03; if (c > h - .08) continue; if (c < .1) c = -1; const p = out[out.length - 1]; if (p && Math.abs(p[1] - c) < .01 && Math.abs(p[2] - U[i]) < .001) p[2] = U[i + 1]; else out.push([U[i], c, U[i + 1], h + 1]); }
    if (out.length) { if (out[0][0] <= a + .001) out[0][0] = a - 1; const e = out[out.length - 1]; if (e[2] >= b - .001) e[2] = b + 1; } return out;
  }
  const rotos = Array.from({ length: tipo === 'Abandonada' ? grado * 3 : 0 }, (_, i) => [B[0] + azar(semilla, i, 11) * (B[2] - B[0]), B[1] + azar(semilla, i, 12) * (B[3] - B[1]), .55 + azar(semilla, i, 13) * .3 * (grado + 1)]);
  /** ¿Falta el tejado en este punto? */
  const sinTeja = (x, y, i = 0, j = 0) => cae ? lejos(x, y) < 1.06 + (azar(i, j, semilla) - .5) * .3 || azar(i, j, semilla + 5) < .03 * grado : obra ? grado > 1 || (x - B[0]) / (B[2] - B[0]) > .38 : rotos.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + (azar(i, j, semilla) - .5) * .5);
  /** Casillas que faltan de un suelo o un techo a la altura z. */
  function hoyosDe(R, z, items, techo) {
    const out = []; for (const q of R) for (let i = Math.floor(q[0] / .5); i * .5 < q[2]; i++) for (let j = Math.floor(q[1] / .5); j * .5 < q[3]; j++) { const x = i * .5 + .25, y = j * .5 + .25; if (!inside(q, x, y, .25)) continue; if ((techo && !cae ? tipo === 'Abandonada' && sinTeja(x, y) : cae && (alto(x, y, i * 31 + j) < z || techo && lejos(x, y) < 1.12 + (azar(i, j, semilla) - .5) * .25)) && !items.some(r => inside(grow(r, .3), x, y))) out.push([i * .5, j * .5, i * .5 + .5, j * .5 + .5]); } return out;
  }
  /** Lo que queda de un hueco: 'entero', 'roto' (sin cristal), 'tapiado', 'marco' (sin hoja) o 'nada'. */
  function hueco(o, x, y, zt, fuera) {
    if (obra) return 'nada'; const k = Math.round(x * 20), j = Math.round(y * 20), v = azar(k, j, semilla), len = o.w / 2 + .1, m = o.wall === 'n' || o.wall === 's'; if (cae && [-len, 0, len].some(u => { const a = m ? x + u : x, b = m ? y : y + u; return alto(a, b, Math.floor((m ? a : b) / PASO)) < zt + .15; })) return 'nada';
    if (o.kind === 'puerta') return v < .2 + grado * .15 ? 'marco' : !cae && fuera && v > .8 ? 'tapiado' : 'entero'; return !cae && v < .14 + grado * .12 ? 'tapiado' : v < .45 + grado * .17 ? 'roto' : 'entero';
  }
  return { tipo, grado, semilla, cae, obra, B, cx, cy, radio, fin, lejos, alto, faltan, sinTeja, hoyosDe, hueco, azar: (a, b) => azar(a, b, semilla) };
}

/** Recorta un adorno de fachada (u a lo largo, z hacia arriba) por donde falta el muro. */
export function podar(L, faltan) {
  return !faltan.length ? L : L.flatMap(s => {
    if (!s.s) return []; const a = s.at[0] - s.s[0] / 2, b = s.at[0] + s.s[0] / 2, z0 = s.at[2] - s.s[2] / 2, z1 = s.at[2] + s.s[2] / 2, c = Math.min(99, ...faltan.filter(f => f[0] < b && f[2] > a).map(f => f[1])); if (c >= z1) return [s]; if (s.rot || c - z0 < .1) return []; return [{ ...s, s: [s.s[0], s.s[1], c - z0], at: [s.at[0], s.at[1], (z0 + c) / 2] }];
  });
}
/** Tablas clavadas sobre un hueco. El hueco mira a −Y y va de za a zb. */
export function tablas(w, za, zb, D, v) { const n = Math.max(2, Math.round((zb - za) / .42)); return Array.from({ length: n }, (_, i) => { const t = azar(i, Math.round(v * 1e4), 3); return { ...box(w + .24 + t * .16, .03, .15, (t - .5) * .08, -D - .012 - i * .003, za + (zb - za) * (i + .5) / n - .075), rot: [0, (t - .5) * 16, 0] }; }); }
/** Trozos de cristal que quedan en un marco roto. */
export function cascos(w, za, zb, D) { const a = -w / 2 + .07, b = w / 2 - .07, z = za + .07, h = zb - za - .14, t = w - .14; return h < .3 || t < .3 ? [] : [poly([[a, z], [a + t * .42, z], [a, z + h * .38]], .006, -D / 2), poly([[b, z], [b, z + h * .22], [b - t * .2, z]], .006, -D / 2)]; }

/** Tejado roto: paños que quedan, vigas a la vista y hastiales recortados. `a`: faldón de house.js. */
export function tejadoRoto(P, a, ROOF) {
  const [x0, y0, x1, y1] = a.q, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, L = a.alongX ? x1 - x0 : y1 - y0, H = a.W / 2, k = a.k, deg = a.alongX ? 90 : 0, [oa, ob, e0, e1] = a.alongX ? [a.ov[1], a.ov[3], a.ov[2], a.ov[0]] : [a.ov[0], a.ov[2], a.ov[1], a.ov[3]], [c0, c1] = a.alongX ? [a.cut[2], a.cut[0]] : [a.cut[1], a.cut[3]];
  const mundo = (x, y) => a.alongX ? [mx - y, my + x] : [mx + x, my + y], uno = a.tipo === 'Un agua', z = uno ? x => (x + H) * k : x => (H - Math.abs(x)) * k, teja = [], vigas = [], muro = [], La = -L / 2 - e0, Lt = L + e0 + e1, n = Math.max(2, Math.round(Lt / .55));
  const faldas = uno ? [[-H - oa, H + ob]] : [[-H - oa, 0], [H + ob, 0]];
  faldas.forEach(([p, q], f) => {
    const largo = Math.abs(q - p) * Math.hypot(1, k), m = Math.max(2, Math.round(largo / .55));
    for (let j = 0; j < m; j++) { const xa = p + (q - p) * j / m, xb = p + (q - p) * Math.min(1, (j + 1) / m + (j + 1 < m ? .03 / largo : 0)), g = ROOF * .62, al = (j % 2) * .008; let run = -1; for (let i = 0; i <= n; i++) { const y = La + Lt * (i + .5) / n, falta = i === n || P.sinTeja(...mundo((xa + xb) / 2, y), i + f * 50, j); if (!falta && run < 0) run = i; if (falta && run >= 0) { const e = [[xa, z(xa) + .03], [xb, z(xb) + .03], [xb, z(xb) + g + .03 + al], [xa, z(xa) + g + .03 + al]]; teja.push(poly(xa < xb ? e : e.reverse(), Lt * (i - run) / n - al, La + Lt * run / n + al / 2)); run = -1; } } }
    const nv = Math.max(2, Math.round((L - .2) / .85)); for (let i = 0; i <= nv; i++) { const y = -L / 2 + .1 + (L - .2) * i / nv, t = P.cae ? [0, .25, .5, .75, 1].filter(s => { const [u, w] = mundo(p + (q - p) * s, y); return P.lejos(u, w) > .82 + P.azar(i, f) * .22; }) : [0, 1]; if (t.length < 2) continue; const xa = p + (q - p) * t[0] * 1, xb = p + (q - p) * t[t.length - 1] * .995, e = [[xa, z(xa) - .1], [xb, z(xb) - .1], [xb, z(xb) + .035], [xa, z(xa) + .035]]; vigas.push(poly(xa < xb ? e : e.reverse(), .08, y - .04 + f * .003)); }
  });
  if (!uno) { const T = P.cae ? Array.from({ length: 13 }, (_, i) => i / 12).filter(s => P.lejos(...mundo(0, -L / 2 + L * s)) > .9) : [0, 1]; if (T.length > 1) vigas.push(box(.12, L * (T[T.length - 1] - T[0]) - .02, .16, 0, -L / 2 + L * (T[0] + T[T.length - 1]) / 2, H * k - .15)); }
  [c0, c1].forEach((c, i) => {
    if (c || P.obra && P.grado > 1) return; const y = i ? L / 2 - .101 : -L / 2 + .101, m = Math.max(4, Math.round(2 * H / .3)); let run = []; const fin = () => { if (run.length) { const A = [[run[0][0], -.02], [run[run.length - 1][2], -.02]]; for (const [xa, za, xb, zb] of [...run].reverse()) A.push([xb, zb], [xa, za]); const Q = A.filter((q, i) => { const o = A[(i + 1) % A.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > .002; }); if (Q.length > 2) muro.push(poly(Q, .2, y - .1)); } run = []; };
    for (let j = 0; j < m; j++) { const xa = -H + 2 * H * j / m, xb = -H + 2 * H * (j + 1) / m, [u, w] = mundo((xa + xb) / 2, y), q = P.alto(u, w, Math.floor((a.alongX ? w : u) / .4)) - a.z, top = q > 90 ? 99 : Math.round(q / .2) * .2 + .03, za = Math.min(z(xa) + .02, top), zb = Math.min(z(xb) + .02, top); if (top < .06) fin(); else run.push([xa, za, xb, zb]); } fin();
  });
  const put = L => placed(L, deg, mx, my).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + a.z] })); return { teja: put(teja), vigas: put(vigas), muro: put(muro) };
}

/** Escombros donde se ha caído la casa. `dentro(x, y)`: bajo techo; `libre(x, y, r)`: no hay nada puesto; `suelo(x, y)`: altura del terreno. */
export function escombros(P, dentro, libre, suelo, alturaDentro) {
  const cascote = [], vigas = [], tierra = [], n = 26 * P.grado, r = i => P.azar(i, 91), q = i => P.azar(i, 92), t = i => P.azar(i, 93), [a, b, c, d] = grow(P.B, 1.3), punto = i => { const g = r(i) * 6.283, m = Math.sqrt(q(i)) * P.radio * .62; return [clamp(P.cx + Math.cos(g) * m, a, c), clamp(P.cy + Math.sin(g) * m, b, d)]; }, zs = (x, y) => dentro(x, y) ? alturaDentro : suelo(x, y);
  for (let i = 0; i < 3 + P.grado * 2; i++) { const [x, y] = punto(i + 500), R = .55 + r(i + 40) * .75, h = .22 + q(i + 40) * .4; if (!libre(x, y, R)) continue; const z = zs(x, y); tierra.push(loft([[x, y, z - .05, R, R * .85, 1], [x + .05, y, z + h * .5, R * .68, R * .6, .9], [x, y + .04, z + h, R * .2, R * .22, 1]], 9)); for (let j = 0; j < 7; j++) { const g = j * .9 + r(i * 9 + j), w = R * (.25 + .6 * q(i * 9 + j)), s = .16 + t(i * 9 + j) * .26; cascote.push(box(s * 1.5, s, s * .8, x + Math.cos(g) * w, y + Math.sin(g) * w * .85, z + h * (1 - w / R) * .8 - .02, 0, [t(j + i) * 50 - 25, r(j + i) * 50 - 25, q(j + i) * 180])); } }
  for (let i = 0; i < n; i++) { const [x, y] = punto(i); if (!libre(x, y, .3)) continue; const s = .12 + t(i) * .3; cascote.push(box(s * 1.6, s, s * .75, x, y, zs(x, y) - .03, 0, [r(i) * 24 - 12, t(i) * 24 - 12, q(i) * 180])); }
  for (let i = 0; i < 3 * P.grado; i++) { const [x, y] = punto(i + 200); if (!libre(x, y, .8)) continue; const l = 1.3 + r(i + 7) * 1.7, g = 6 + q(i + 7) * 22; vigas.push(box(l, .13, .13, x, y, zs(x, y) + Math.sin(g * Math.PI / 180) * l / 2 - .02, 0, [0, g, t(i + 7) * 180])); }
  return { cascote, vigas, tierra };
}
/** Pilares con sus hierros en una planta a medio levantar. */
export function pilares(R, z, h) { const V = new Map(); for (const [a, b, c, d] of R) for (const [x, y] of [[a, b], [c, b], [c, d], [a, d]]) if (![...V.values()].some(q => Math.hypot(q[0] - x, q[1] - y) < .35)) V.set(`${x},${y}`, [x, y]); const L = [...V.values()]; return { hormigon: L.map(([x, y]) => box(.27, .27, h, x, y, z)), hierro: L.flatMap(([x, y]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => cyl(.011, .011, .42 + i * .06, x + a * .08, y + b * .08, z + h - .05, 6))) }; }
