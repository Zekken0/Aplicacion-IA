// Plantas de interior. Cada hoja es una lámina cerrada recortada por el contorno de una hoja real (hojas.js) y todas
// comparten la textura img/hojas.jpg: sin transparencias, que es lo que más gasta en un juego.
import { loft, lathe, skin, leg, cyl } from './solids.js';
import { num, sel, seq } from './casa.js';
import { HOJAS, ALTURAS } from './hojas.js';

const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, ORO = 137.508;
/** Variación fija: la misma planta sale siempre igual. */
const azar = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Punto y dirección tras avanzar `s` por un arco que sale con `t0` grados desde la vertical y gira `curl` en `L`. */
function arco([x, y, z], az, t0, curl, L, s) {
  const a = t0 * RAD, k = curl * RAD / L, t = a + k * s, c = Math.cos(az * RAD), n = Math.sin(az * RAD), r = Math.abs(k) < 1e-5 ? Math.sin(a) * s : (Math.cos(a) - Math.cos(t)) / k, u = Math.abs(k) < 1e-5 ? Math.cos(a) * s : (Math.sin(t) - Math.sin(a)) / k;
  return { p: [x + c * r, y + n * r, z + u], t: t / RAD, N: [-c * Math.cos(t), -n * Math.cos(t), Math.sin(t)], S: [-n, c, 0] };
}
/** Hoja que nace en `at`. ancho: proporción; hueco: cuánto se pliega; paso: 1, 2 o 4 (menos caras); dientes: borde recortado. */
function hoja(tipo, at, az, t0, L, { curl = 40, ancho = 1, hueco = .15, paso = 1, dientes = 0, gordo = .004 } = {}) {
  const h = HOJAS[tipo], n = dientes ? dientes * 2 : 12, uv = [], col = h.c % 4, fila = Math.floor(h.c / 4);
  const T = dientes ? seq(n + 1).map(i => i / n) : ALTURAS.filter((_, i) => i % paso === 0);
  const semi = (t, j) => { let i = 0; while (i < 11 && ALTURAS[i + 1] < t) i++; const q = (t - ALTURAS[i]) / (ALTURAS[i + 1] - ALTURAS[i]); return lerp(h.p[i][j], h.p[i + 1][j], q); };
  const rings = T.map((t, i) => {
    const m = arco(at, az, t0, curl, L, t * L), lado = (j, d) => { const w = semi(t, j) * (i % 2 && dientes ? .4 : 1), q = arco(at, az, t0, curl, L, Math.max(-.6, t - h.k * w) * L), e = w * ancho * L; return { w, p: q.p.map((v, k) => v + d * q.S[k] * e + q.N[k] * e * hueco) }; };
    const R = lado(1, 1), I = lado(0, -1), g = Math.max(.0006, gordo * L * (1 - t * .9)), v = 1 - (fila + (1.02 - t) / 1.04) / 2, u = s => (col + .5 + s / h.w * .5) / 4;
    uv.push([[u(R.w), v], [u(0), v], [u(-I.w), v], [u(0), v]]);
    return [R.p, m.p.map((v, k) => v + m.N[k] * g * .5), I.p, m.p.map((v, k) => v - m.N[k] * g)];
  });
  return { ...skin(rings), uv, tono: h.color };
}
/** Tallo curvo, y dónde acaba. */
function tallo(at, az, t0, curl, L, r0, r1, n = 4, lados = 5) {
  const rings = seq(n + 1).map(i => { const q = arco(at, az, t0, curl, L, L * i / n), r = lerp(r0, r1, i / n); return seq(lados).map(j => { const a = j / lados * 2 * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r; return q.p.map((v, k) => v + q.S[k] * c + q.N[k] * s); }); });
  const fin = arco(at, az, t0, curl, L, L); return { s: skin(rings), p: fin.p, t: fin.t };
}
/** Tubo por una lista de puntos casi verticales. */
const tronco = (P, r0, r1, lados = 8) => skin(P.map(([x, y, z], i) => { const r = lerp(r0, r1, i / (P.length - 1)); return seq(lados).map(j => { const a = j / lados * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }); }));

const MACETAS = ['Cónica', 'Cilíndrica', 'Redonda', 'Con pie'];
/** Maceta hueca con tierra. Devuelve también la altura de la tierra. */
function maceta(tipo, R, h, z = 0) {
  const g = Math.min(.012, R * .12), pie = tipo === 'Con pie' ? h * .32 : 0, b = z + pie, H = h - pie, suelo = b + H * .86;
  const F = { 'Cónica': [.7, .85, 1], 'Cilíndrica': [.96, 1, 1], 'Redonda': [.55, 1, .8], 'Con pie': [.8, 1, 1] }[tipo], dentro = R * lerp(F[1], F[2], .72) - g;
  const P = tipo === 'Redonda' ? [[.5, 0], [.8, .14], [.97, .36], [1, .55], [.92, .8], [.8, 1]] : [[F[0], 0], [F[1], .5], [F[2], 1]];
  const m = [lathe([...P.map(([r, t]) => [R * r, b + H * t]), [R * F[2] - g, b + H], [dentro, suelo - H * .02], [dentro * .6, suelo - H * .03]], 0, 0, 1, 32)];
  if (pie) for (const i of seq(4)) { const a = (45 + i * 90) * RAD, c = Math.cos(a), s = Math.sin(a); m.push(leg([c * R * .6, s * R * .6, b + .004], [c * R * .78, s * R * .78, z], R * .09, R * .06)); }
  return { m, suelo, tierra: [cyl(dentro * .99, dentro * .99, H * .05, 0, 0, suelo - H * .05, 20)] };
}
/** Estira hojas y tallos para que la planta ocupe justo el diámetro y el alto pedidos. `fijo` es la altura que no se mueve. */
function ajusta(grupos, d, fijo, arriba, abajo = null) {
  let r = 0, z1 = fijo, z0 = fijo; const L = Object.values(grupos).flat(); for (const o of L) for (const q of o.skin) for (const p of q) { r = Math.max(r, Math.hypot(p[0], p[1])); z1 = Math.max(z1, p[2]); z0 = Math.min(z0, p[2]); }
  const k = d / 2 / r, u = (arriba - fijo) / (z1 - fijo || 1), piso = abajo ?? 0, w = z0 < piso || abajo !== null ? (fijo - piso) / (fijo - z0 || 1) : 1;
  for (const o of L) o.skin = o.skin.map(q => q.map(([x, y, z]) => [x * k, y * k, fijo + (z - fijo) * (z > fijo ? u : w)])); return grupos;
}
/** Mata de hojas que salen de la tierra. */
function mata(tipo, z, H, { n, L, tallo: [t0, t1] = [0, 0], tilt: [a, b], cae = 30, cara = 0, grueso = .004, ...o }) {
  const hojas = [], tallos = [];
  for (const i of seq(n)) {
    const f = (i + .5) / n, az = i * ORO + azar(i) * 20, t = lerp(a, b, f), r = H * .05 * Math.sqrt(f), at = [Math.cos(az * RAD) * r, Math.sin(az * RAD) * r, z - .006], l = H * lerp(t1, t0, f) * (.9 + azar(i + 50) * .2); let p = at, u = t;
    if (l > 0) { const s = tallo(at, az, t, cae, l, H * grueso * 1.6, H * grueso, 3); tallos.push(s.s); p = s.p; u = s.t + cara; }
    hojas.push(hoja(tipo, p, az, u, H * L * (.8 + azar(i + 90) * .3), o));
  }
  return { hojas, tallos };
}

const FORMAS = {
  calathea: (z, H) => mata('calathea', z, H, { n: 17, L: .4, tallo: [.22, .62], tilt: [4, 42], cae: 28, cara: 12, curl: 55, hueco: .12 }),
  begonia: (z, H) => mata('begonia', z, H, { n: 20, L: .24, tallo: [.35, .78], tilt: [3, 48], cae: 22, cara: 42, curl: 35, hueco: .18 }),
  singonio: (z, H) => mata('singonio', z, H, { n: 18, L: .32, tallo: [.35, .78], tilt: [3, 46], cae: 24, cara: 45, curl: 45, hueco: .12 }),
  helecho: (z, H) => mata('helecho', z, H, { n: 28, L: 1.05, tilt: [4, 64], curl: 88, dientes: 20, ancho: 1.05, hueco: .1 }),
  sansevieria: (z, H) => mata('sansevieria', z, H, { n: 12, L: .95, tilt: [1, 13], curl: 6, ancho: 1.1, hueco: .35, gordo: .006, paso: 2 }),
  haworthia: (z, H) => mata('haworthia', z, H, { n: 24, L: 1, tilt: [4, 72], curl: -22, ancho: 1, hueco: .3, gordo: .09, paso: 2 }),
  anturio(z, H) {
    const g = mata('anturio', z, H, { n: 15, L: .42, tallo: [.25, .55], tilt: [6, 48], cae: 25, cara: 22, curl: 50, ancho: 1.25 }), flores = [], espiga = [];
    for (const i of seq(5)) { const az = i * 72 + 30, s = tallo([0, 0, z], az, 5 + i * 4, 14, H * (.92 - i * .05), H * .006, H * .005, 4); g.tallos.push(s.s); flores.push(hoja('calathea', s.p, az, 78, H * .19, { curl: -25, hueco: .2, paso: 2 })); espiga.push(tallo([s.p[0], s.p[1], s.p[2] + .001], az, 28, 8, H * .12, H * .011, H * .006, 3, 6).s); }
    return { ...g, flores, espiga };
  },
  gomero(z, H) { // tronco con hojas grandes alternas
    const hojas = [], tallos = [], P = seq(7).map(i => [Math.sin(i * .9) * H * .018, Math.cos(i * 1.3) * H * .014, z - .006 + H * .84 * i / 6]); tallos.push(tronco(P, H * .02, H * .008));
    for (const i of seq(19)) { const f = i / 18, az = i * ORO, q = Math.min(5.99, (.12 + .88 * f) * 6), k = Math.floor(q), at = P[k].map((v, j) => lerp(v, P[k + 1][j], q - k)), s = tallo(at, az, lerp(62, 12, f * f), 14, H * .09, H * .006, H * .004, 2); tallos.push(s.s); hojas.push(hoja('anturio', s.p, az, s.t + 4, H * lerp(.36, .24, f), { curl: lerp(48, 18, f), ancho: 1.35, hueco: .16 })); }
    return { hojas, tallos };
  },
  pachira(z, H) { // tronco trenzado y hojas en abanico
    const hojas = [], tallos = [], corteza = seq(3).map(k => tronco(seq(15).map(i => { const a = i / 14 * 3 * Math.PI + k * 2 * Math.PI / 3, r = H * .02; return [Math.cos(a) * r, Math.sin(a) * r, z - .006 + H * .5 * i / 14]; }), H * .024, H * .017, 7));
    for (const i of seq(13)) {
      const f = i / 12, az = i * ORO, s = tallo([0, 0, z + H * lerp(.44, .5, f) - .01], az, lerp(68, 6, f), 14, H * lerp(.3, .36, f), H * .006, H * .004, 3); tallos.push(s.s);
      for (const j of seq(6)) hojas.push(hoja('pachira', s.p, az + j * 60, 74 + azar(i * 9 + j) * 14, H * .2 * (.85 + azar(i * 7 + j) * .3), { curl: 42, ancho: 1.05, paso: 2 }));
    }
    return { hojas, tallos, corteza };
  },
  ficus(z, H) {
    const hojas = [], P = seq(6).map(i => [Math.sin(i * 1.1) * H * .02, Math.sin(i * .7) * H * .015, z - .006 + H * .62 * i / 5]), corteza = [tronco(P, H * .018, H * .01)];
    for (const i of seq(12)) {
      const f = i / 11, az = i * ORO, k = 2 + f * 2.99, b = Math.floor(k), at = P[b].map((v, j) => lerp(v, P[b + 1][j], k - b)), t0 = lerp(66, 10, f), l = H * lerp(.3, .34, f), s = tallo(at, az, t0, -18, l, H * .007, H * .003, 4); corteza.push(s.s);
      for (const j of seq(9)) { const q = arco(at, az, t0, -18, l, l * (.3 + .7 * j / 8)); hojas.push(hoja('anturio', q.p, az + (j === 8 ? 0 : (j % 2 ? 62 : -62) + azar(i + j) * 30), 62 + azar(i * 3 + j) * 35, H * .115, { curl: 45, ancho: 1.2, paso: 4 })); }
    }
    return { hojas, tallos: [], corteza };
  },
  palmera(z, H) {
    const hojas = [], tallos = [];
    for (const i of seq(12)) {
      const f = (i + .5) / 12, az = i * ORO, t0 = lerp(3, 26, f), l = H * lerp(1, .82, f), c = lerp(38, 74, f), r = H * .025 * f, at = [Math.cos(az * RAD) * r, Math.sin(az * RAD) * r, z - .006]; tallos.push(tallo(at, az, t0, c, l, H * .009, H * .003, 7).s);
      for (const j of seq(11)) { const u = .4 + .6 * j / 10, q = arco(at, az, t0, c, l, l * u), g = H * .25 * Math.sin(Math.PI * (.25 + .62 * j / 10)); for (const s of j === 10 ? [0] : [-1, 1]) hojas.push(hoja('pachira', q.p, az + s * lerp(62, 30, j / 10), Math.min(105, q.t + 14), g, { curl: 40, ancho: .62, paso: 4 })); }
    }
    return { hojas, tallos };
  },
};
const planta = forma => p => {
  const mh = Math.min(p.h * p.mh / 100, .7), R = Math.min(p.d * .46, Math.max(p.d * .2, mh * .56)), M = maceta(p.maceta, R, mh);
  return { maceta: M.m, tierra: M.tierra, ...ajusta(FORMAS[forma](M.suelo, p.h - M.suelo), p.d, M.suelo, p.h) };
};
/** Maceta colgada del techo con hojas que caen. */
const colgante = forma => p => {
  const R = Math.min(p.d * .32, .16), mh = R * 1.25, z = p.h * .62 - mh / 2, M = maceta('Redonda', R, mh, z), top = Math.min(p.h - .05, M.suelo + p.d * .3), H = Math.max(.1, top - M.suelo); let g;
  if (forma === 'helecho') g = mata('helecho', M.suelo, H * 1.6, { n: 28, L: 1.1, tilt: [6, 80], curl: 120, dientes: 20, ancho: 1.15, hueco: .1 });
  else {
    g = mata('singonio', M.suelo, H, { n: 9, L: .5, tallo: [.3, .6], tilt: [5, 50], cara: 45, curl: 45 });
    for (const i of seq(9)) { // guías que rebosan y cuelgan
      const az = i * 40 + azar(i) * 18, c = Math.cos(az * RAD), s = Math.sin(az * RAD), cae = M.suelo * lerp(.45, 1, azar(i + 30)), P = [[.55, 0], [.85, .035], [1.12, .02], [1.24, -.04]].map(([r, q]) => [c * R * r, s * R * r, M.suelo + q]), n = Math.max(3, Math.round(cae / .07));
      for (const j of seq(n)) P.push([c * (R * 1.26 + Math.sin(j * 1.3 + i) * .008), s * (R * 1.26 + Math.cos(j + i) * .008), M.suelo - .04 - (cae - .1) * (j + 1) / n]);
      const T = [0, 1, 2].map(k => k * 2 * Math.PI / 3); g.tallos.push(skin(P.map((q, k) => T.map(a => { const r = .0028; return k < 3 ? [q[0] + -s * Math.cos(a) * r, q[1] + c * Math.cos(a) * r, q[2] + Math.sin(a) * r] : [q[0] + -s * Math.cos(a) * r, q[1] + c * Math.cos(a) * r, q[2] + Math.sin(a) * r * .2].map((v, e) => e < 2 ? v + (e ? s : c) * Math.sin(a) * r : v); }))));
      P.slice(3).forEach((q, k) => g.hojas.push(hoja('singonio', q, az + (k % 2 ? 48 : -48), 105, p.d * .15 * (1 - .35 * k / n), { curl: 45, paso: 2 })));
    }
  }
  const cuerda = seq(3).map(i => { const a = i * 120 * RAD; return leg([Math.cos(a) * .006, Math.sin(a) * .006, p.h - .012], [Math.cos(a) * R * .8, Math.sin(a) * R * .8, z + mh * .97], .0025, .0025); });
  return { maceta: M.m, tierra: M.tierra, cuerda: [...cuerda, cyl(.02, .02, .014, 0, 0, p.h - .014, 16)], ...ajusta(g, p.d, M.suelo, top, 0) };
};
/** Cactus de columna, con costillas y brazos. */
function cactus(p) {
  const mh = Math.min(p.h * p.mh / 100, .5), R = p.d * .42, M = maceta(p.maceta, R, mh), z = M.suelo - .006, H = p.h - z, r = Math.min(p.d * .2, H * .2), N = 10, espinas = [];
  const col = (x, y, z0, h, r) => {
    const F = [[0, .8], [.1, .96], [.5, 1], [.82, .94], [.93, .72], [.985, .38], [1, .06]]; for (const i of seq(N)) for (const k of seq(Math.max(2, Math.round(h / .05)))) { const a = i / N * 2 * Math.PI, t = (k + .7) / Math.max(2, Math.round(h / .05)) * .8, w = r * .985; espinas.push(leg([x + Math.cos(a) * (w + .007), y + Math.sin(a) * (w + .007), z0 + h * t + .006], [x + Math.cos(a) * w * .93, y + Math.sin(a) * w * .93, z0 + h * t], .0004, .0012)); }
    return skin(F.map(([t, q]) => seq(N * 2).map(j => { const a = j / N * Math.PI, w = r * q * (j % 2 ? .8 : 1); return [x + Math.cos(a) * w, y + Math.sin(a) * w, z0 + h * t]; })));
  };
  const c = [col(0, 0, z, H, r)], b = r * .55; for (const [s, t, l] of [[1, .32, .36], [-1, .48, .3]]) { c.push({ ...leg([s * (r + b * 1.1), 0, z + H * t + b * .8], [s * r * .5, 0, z + H * t], b * .8, b * .7) }, col(s * (r + b * 1.1), 0, z + H * t, H * l, b)); }
  return { maceta: M.m, tierra: M.tierra, cuerpo: c, espinas: espinas.map(e => ({ ...e, n: 4 })) };
}

const S = { maceta: (id = 'ceramica', color = null) => ({ k: 'maceta', label: 'Maceta', def: id, color }), hojas: { k: 'hojas', label: 'Hojas', def: 'hojareal', natural: true }, tierra: { k: 'tierra', def: 'hoja', color: '#3b2b20', fixed: true }, tallos: { k: 'tallos', def: 'hoja', color: '#6d8a4a', fixed: true }, corteza: { k: 'corteza', label: 'Tronco', def: 'nogal', color: '#7b6246' } };
const P = (id, name, mount, h, d, mh, build, slots, tipo = 'Cónica') => ({ id, name, cat: 'Plantas', mount, build, size: p => [p.d, p.d, p.h], slots,
  params: [num('h', 'Alto', h, +(h * .5).toFixed(2), +(h * 1.7).toFixed(2)), num('d', 'Diámetro', d, +(d * .55).toFixed(2), +(d * 1.6).toFixed(2)), ...(mh ? [num('mh', 'Alto de la maceta', Math.round(mh * 100), 12, 50, 1, '%'), { ...sel('maceta', 'Maceta', ...MACETAS), def: tipo }] : [])] });
const base = (m, ...x) => [m, S.hojas, S.tallos, S.tierra, ...x];
export const PLANTAS = [
  P('planta', 'Gomero', 'suelo', 1.1, .7, .28, planta('gomero'), base(S.maceta())),
  P('pachira', 'Pachira trenzada', 'suelo', 1.35, .85, .22, planta('pachira'), base(S.maceta('ceramica', '#e9e4da'), S.corteza), 'Cilíndrica'),
  P('ficus', 'Ficus', 'suelo', 1.6, .85, .2, planta('ficus'), base(S.maceta('ceramica', '#4a4f52'), S.corteza), 'Cilíndrica'),
  P('areca', 'Palmera de interior', 'suelo', 1.7, 1.25, .2, planta('palmera'), base(S.maceta('hormigon'))),
  P('sansevieria', 'Sansevieria', 'suelo', .85, .36, .28, planta('sansevieria'), base(S.maceta('ceramica', '#efeae0')), 'Con pie'),
  P('calathea', 'Calathea', 'suelo', .75, .7, .28, planta('calathea'), base(S.maceta('ceramica', '#c9b8a2')), 'Con pie'),
  P('helecho', 'Helecho', 'encima', .48, .7, .32, planta('helecho'), base(S.maceta()), 'Redonda'),
  P('anturio', 'Anturio', 'encima', .52, .46, .28, planta('anturio'), base(S.maceta('ceramica', '#f0ece2'), { k: 'flores', label: 'Flores', def: 'lacacolor', color: '#c3283a' }, { k: 'espiga', def: 'hoja', color: '#e6cf7a', fixed: true }), 'Cilíndrica'),
  P('singonio', 'Singonio', 'encima', .4, .42, .3, planta('singonio'), base(S.maceta('ceramica', '#7f9a95'))),
  P('plantamesa', 'Begonia', 'encima', .36, .36, .32, planta('begonia'), base(S.maceta('ceramica', '#f0ece2')), 'Redonda'),
  P('haworthia', 'Suculenta', 'encima', .17, .16, .45, planta('haworthia'), base(S.maceta()), 'Cilíndrica'),
  P('cactus', 'Cactus', 'encima', .42, .2, .3, cactus, [S.maceta(), { k: 'cuerpo', label: 'Cactus', def: 'follaje', color: '#4f7d52' }, { k: 'espinas', def: 'hoja', color: '#efe6c8', fixed: true }, S.tierra]),
  P('potoscolgante', 'Planta colgante', 'techo', 1.3, .55, 0, colgante('singonio'), base(S.maceta('ceramica', '#f0ece2'), { k: 'cuerda', label: 'Cuerda', def: 'lino' })),
  P('helechocolgante', 'Helecho colgante', 'techo', 1, .8, 0, colgante('helecho'), base(S.maceta('ceramica', '#4a4f52'), { k: 'cuerda', label: 'Cuerda', def: 'lino' })),
];
