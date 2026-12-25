// Muros de trazo libre: una línea de puntos con tramos rectos o curvos que se levanta como muro, con puertas y ventanas
// en cualquier tramo. Si se cierra puede llevar suelo, plantas y tejado.
//   pts: [[x, y, c], …]  c curva el tramo que sale del punto: 0 recto, ±1 media circunferencia
//   ops: [{ tramo, pos: 0–1, w, tipo, n: planta }]
import { CASA, num, sel, bool, seq } from './casa.js';
import { prism, gira } from './solids.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), n = (v, d) => Number.isFinite(v) ? v : d, GIRO = 8 * Math.PI / 180, LOSA = .1;
export const HUECOS = { Puerta: [.95, 0, 2.1], 'Puerta en arco': [1.1, 0, 2.3], 'Paso en arco': [1.4, 0, 2.35], 'Hueco libre': [1.1, 0, 2.15], Ventana: [1.1, .9, 2.1], 'Ventana en arco': [1, .85, 2.2], Ventanal: [1.8, .25, 2.25] };
const arco = t => /arco/.test(t), puerta = t => /^Puerta/.test(t), paso = t => !HUECOS[t][1];
export const FORMAS = { Redonda: [[-2.5, 0, 1], [2.5, 0, 1]], Ovalada: [[-2, -1.8, 0], [2, -1.8, 1], [2, 1.8, 0], [-2, 1.8, 1]], Hexagonal: seq(6).map(i => [2.6 * Math.cos(i * Math.PI / 3), 2.6 * Math.sin(i * Math.PI / 3), 0]), Mirador: [[-2, 1.5, 0], [-2, -1, .55], [2, -1, 0], [2, 1.5, 0]] };

/** Tramos de la línea con su longitud y el punto inicial. */
export const segments = it => { const L = it.pts.length, c = it.p.cerrado && L > (it.pts.some(p => p[2]) ? 1 : 2); return it.pts.slice(0, c ? L : L - 1).map((a, i) => ({ a, b: it.pts[(i + 1) % L], c: a[2] })); };
export const closed = it => segments(it).length === it.pts.length;
/** Punto a una fracción de un tramo. */
export function along({ a, b, c }, t) {
  if (Math.abs(c) < .01) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const th = 4 * Math.atan(c), dx = b[0] - a[0], dy = b[1] - a[1], k = 1 / Math.tan(th / 2) / 2, cx = (a[0] + b[0]) / 2 - dy * k, cy = (a[1] + b[1]) / 2 + dx * k, q = th * t, x = a[0] - cx, y = a[1] - cy; return [cx + x * Math.cos(q) - y * Math.sin(q), cy + x * Math.sin(q) + y * Math.cos(q)];
}
/** Línea en tramos cortos, con la normal en cada punto y la distancia recorrida. */
export function route(it) {
  const S = segments(it), P = [], from = []; let s = 0;
  for (const g of S) { const k = Math.max(1, Math.ceil(Math.abs(4 * Math.atan(g.c)) / GIRO)); from.push(s); for (let i = 0; i < k; i++) { const p = along(g, i / k), q = along(g, (i + 1) / k); P.push({ x: p[0], y: p[1], s }); s += Math.hypot(q[0] - p[0], q[1] - p[1]); } }
  const end = S.at(-1).b, loop = closed(it); P.push({ x: end[0], y: end[1], s });
  const dir = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / l, (b.y - a.y) / l]; }, K = P.length - 1;
  P.forEach((p, i) => { const u = i ? dir(P[i - 1], p) : loop ? dir(P[K - 1], P[K]) : dir(p, P[1]), v = i < K ? dir(p, P[i + 1]) : loop ? dir(P[0], P[1]) : dir(P[K - 1], p), x = -(u[1] + v[1]), y = u[0] + v[0], l = Math.hypot(x, y) || 1, m = Math.min(2.2, 1 / Math.max(.2, (x * -u[1] + y * u[0]) / l)); p.nx = x / l * m; p.ny = y / l * m; });
  from.push(s); return { P, from, len: s, loop };
}
const point = (R, s) => { const P = R.P; let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], t = b.s > a.s ? clamp((s - a.s) / (b.s - a.s), 0, 1) : 0, f = k => a[k] + (b[k] - a[k]) * t; return [f('x'), f('y'), f('nx'), f('ny')]; };
/** Banda que sigue la línea entre s0 y s1; z0 y z1 pueden cambiar a lo largo. e0 y e1: caras, a cada lado de la línea. */
function band(R, s0, s1, z0, z1, e0, e1, extra = []) {
  const S = [s0, ...R.P.map(p => p.s), ...extra, s1].filter(s => s >= s0 - 1e-6 && s <= s1 + 1e-6).sort((a, b) => a - b).filter((s, i, A) => !i || s - A[i - 1] > .012), f = (z, s) => typeof z === 'function' ? z(s) : z; if (S.length < 2 || s1 - s0 < .004) return null; S[S.length - 1] = s1;
  return { t: 'loft', rings: [], s: S, at: [0, 0, 0], rot: null, skin: S.map(s => { const [x, y, nx, ny] = point(R, s), a = f(z0, s), b = Math.max(a + .002, f(z1, s)), q = (e, z) => [x + nx * e, y + ny * e, z]; return [q(e0, a), q(e1, a), q(e1, b), q(e0, b)]; }) };
}
const offset = (R, e) => R.P.slice(0, -1).map(p => [p.x + p.nx * e, p.y + p.ny * e]), area = P => P.reduce((s, [x, y], i) => { const q = P[(i + 1) % P.length]; return s + x * q[1] - q[0] * y; }, 0) / 2;
const ccw = P => area(P) < 0 ? [...P].reverse() : P, convex = P => { const Q = ccw(P); return Q.every((b, i) => { const a = Q[(i + Q.length - 1) % Q.length], c = Q[(i + 1) % Q.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-4; }); };
/** ¿Admite un tejado en punta o una cúpula? */
export const esConvexo = it => closed(it) && convex(offset(route(it), 0));

/** ¿Cae un punto dentro de una forma cerrada? */
export function within(it, X, Y) {
  if (!closed(it)) return false; const a = -it.rot * Math.PI / 180, x = (X - it.x) * Math.cos(a) - (Y - it.y) * Math.sin(a), y = (X - it.x) * Math.sin(a) + (Y - it.y) * Math.cos(a), P = route(it).P.slice(0, -1); let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c;
}
/** Huecos ya colocados en metros, sin los que no caben o se pisan. */
export function openings(it, R = route(it)) {
  const { h } = it.p, out = [];
  for (const o of it.ops) {
    if (o.n >= it.p.plantas || o.tramo >= R.from.length - 1) continue; const a = R.from[o.tramo], L = R.from[o.tramo + 1] - a, w = Math.min(o.w, L - .24); if (w < .35) continue;
    const c = a + clamp(o.pos * L, w / 2 + .12, L - w / 2 - .12), [, z0, z1] = HUECOS[o.tipo], top = Math.min(z1, h - .2), bot = Math.min(z0, top - .4), r = arco(o.tipo) ? Math.min(w / 2, top - bot - .25) : 0;
    if (!out.some(q => q.n === o.n && Math.abs(q.c - c) < (q.w + w) / 2 + .06)) out.push({ ...o, w, c, a: c - w / 2, b: c + w / 2, z0: o.n * h + bot, z1: o.n * h + top, r });
  }
  return out;
}
/** Altura del hueco en cada punto: recta, o en arco sobre la imposta. m encoge el arco. */
const crown = (o, m = 0) => o.r ? s => { const u = (s - o.c) / (o.w / 2 - m); return o.z1 - o.r + (Math.abs(u) < 1 ? (o.r - m) * Math.sqrt(1 - u * u) : 0); } : () => o.z1 - m;
const steps = o => o.r ? seq(15).map(i => o.c - Math.cos(Math.PI * i / 14) * (o.w / 2 - .001)) : [];

/** Marco, recto o en arco, de una sola pieza: sube, da la vuelta y baja. */
function surround(R, o, f, e) {
  const w = o.w / 2, zs = o.z1 - o.r, q = (s, z, d) => { const [x, y, nx, ny] = point(R, s); return [x + nx * d, y + ny * d, z]; }, ring = (u, v, z, y) => [q(o.c + u, z, -e), q(o.c + u, z, e), q(o.c + v, y, e), q(o.c + v, y, -e)];
  return { t: 'loft', rings: [], at: [0, 0, 0], rot: null, skin: [ring(-w, f - w, o.z0, o.z0), ...(!o.r ? [ring(-w, f - w, o.z1, o.z1 - f), ...R.P.map(p => p.s - o.c).filter(u => Math.abs(u) < w - f - .01).map(u => ring(u, u, o.z1, o.z1 - f)), ring(w, w - f, o.z1, o.z1 - f)] : seq(15).map(i => { const t = Math.PI * i / 14, c = -Math.cos(t), n = Math.sin(t); return ring(c * w, c * (w - f), zs + n * o.r, zs + n * (o.r - f)); })), ring(w, w - f, o.z0, o.z0)] };
}
function wallBands(it, R, O) {
  const H = it.p.h * it.p.plantas, t = it.p.t / 2, cut = [0, ...(R.loop && !O.length ? [R.len / 2] : []), ...O.flatMap(o => [o.a, o.b]), R.len].sort((a, b) => a - b).filter((s, i, A) => !i || s - A[i - 1] > 1e-4), out = [];
  for (let i = 0; i + 1 < cut.length; i++) {
    const a = cut[i], b = cut[i + 1], here = O.filter(o => o.a < (a + b) / 2 && o.b > (a + b) / 2).sort((p, q) => p.z0 - q.z0); let z = 0, X = [];
    for (const o of here) { const f = o.z0; if (f > (typeof z === 'function' ? 0 : z) + .01) out.push(band(R, a, b, z, f, -t, t, X)); z = crown(o); X = steps(o).filter(s => s > a && s < b); }
    out.push(band(R, a, b, z, H, -t, t, X));
  }
  return out.filter(Boolean);
}
function build(it) {
  const R = route(it), O = openings(it, R), { p } = it, t = p.t / 2, H = p.h * p.plantas, g = { muro: wallBands(it, R, O), remate: [], marco: [], hoja: [], vidrio: [], suelo: [], techo: [] }, put = (k, ...L) => g[k].push(...L.filter(Boolean));
  for (const o of O) {
    const f = .06, e = t + .025, X = steps(o), zs = o.z1 - o.r, base = paso(o.tipo) && p.suelo && R.loop ? o.z0 + LOSA : o.z0, inn = crown(o, f), z0 = paso(o.tipo) ? base : o.z0 + f;
    put('marco', surround(R, o, f, e));
    if (!paso(o.tipo)) put('marco', band(R, o.a + f / 2, o.b - f / 2, o.z0 + .004, o.z0 + f, -e + .004, e - .004));
    if (puerta(o.tipo)) { const [hx, hy] = point(R, o.a + f), [cx, cy] = point(R, (o.a + o.b) / 2), G = L => gira([L].filter(Boolean), hx, hy, z0, 95, { paso: true, c: [cx, cy, base + 1] }); put('hoja', ...G(band(R, o.a + f - .005, o.b - f + .005, z0, s => inn(s) + .004, -.025, .025, X))); for (const s of [-1, 1]) put('marco', ...G(band(R, o.b - f - .13, o.b - f - .1, base + .95, base + 1.1, s < 0 ? -.05 : .025, s < 0 ? -.025 : .05))); }
    else if (!paso(o.tipo)) { put('vidrio', band(R, o.a + f - .005, o.b - f + .005, z0 - .005, s => inn(s) + .004, -.006, .006, X)); const k = Math.max(1, Math.round(o.w / .7)); for (const i of seq(k - 1)) { const s = o.a + o.w * (i + 1) / k; put('marco', band(R, s - .018, s + .018, z0 - f / 2, inn(s) + f / 2, -.022, .022)); } if (k === 1) put('marco', band(R, o.a + f / 2, o.b - f / 2, zs - .05, zs - .02, -.02, .02)); }
  }
  if (p.remate) for (const [a, b] of R.loop ? [[0, R.len / 2], [R.len / 2, R.len]] : [[0, R.len]]) put('remate', band(R, a, b, H, H + .07, -t - .04, t + .04)); // un anillo de una pieza no cierra
  if (R.loop) {
    const inner = ccw(offset(R, 0)), sg = area(offset(R, 0)) > 0 ? -1 : 1, Z = H + (p.remate ? .07 : 0); // sg: lado de fuera
    if (p.suelo) for (const i of seq(p.plantas)) put('suelo', prism(ccw(offset(R, -sg * (t - .01))), i ? .16 : LOSA, [0, 0, i ? i * p.h - .06 : 0]));
    const out = ccw(offset(R, sg * (t + p.alero))), kind = convex(inner) || p.techo === 'Plano' ? p.techo : p.techo === 'Sin techo' ? p.techo : 'Plano', cx = inner.reduce((s, q) => s + q[0], 0) / inner.length, cy = inner.reduce((s, q) => s + q[1], 0) / inner.length;
    const ring = (k, z) => out.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k, z]);
    if (kind === 'Plano') put('techo', prism(out, .16, [0, 0, Z])); if (kind === 'En punta') put('techo', { t: 'loft', rings: [], at: [0, 0, 0], rot: null, skin: [ring(1, Z), ring(1, Z + .07), ring(.004, Z + .07 + p.alto)] });
    if (kind === 'Cúpula') put('techo', { t: 'loft', rings: [], at: [0, 0, 0], rot: null, skin: [ring(1, Z), ...seq(9).map(i => { const a = i / 8 * Math.PI / 2; return ring(Math.max(.01, Math.cos(a)), Z + .06 + p.alto * Math.sin(a)); })] });
  }
  return g;
}
const seen = new WeakMap();
/** Ancho, fondo y alto, contados a los dos lados del origen. */
function measure(it) {
  const { p } = it, key = [p.t, p.h, p.plantas, p.cerrado, p.techo, p.alero, p.alto, p.remate, it.ops.length > 0].join(), old = seen.get(it.pts); if (old?.key === key) return old.box;
  const R = route(it), roof = R.loop && p.techo !== 'Sin techo', e = p.t / 2 + Math.max(it.ops.length ? .025 : 0, p.remate ? .04 : 0, roof ? p.alero : 0); let x = 0, y = 0; for (const q of R.P) for (const s of [-1, 1]) { x = Math.max(x, Math.abs(q.x + s * q.nx * e)); y = Math.max(y, Math.abs(q.y + s * q.ny * e)); }
  const box = [2 * x, 2 * y, p.h * p.plantas + (p.remate ? .07 : 0) + (!roof ? 0 : p.techo === 'Plano' ? .16 : p.alto + .07)]; seen.set(it.pts, { key, box }); return box;
}
/** Volúmenes convexos: un bloque por tramo corto de muro. */
function colliders(p, it) {
  const g = build(it), out = []; for (const b of g.muro) for (let i = 0; i + 1 < b.skin.length; i++) out.push({ ...b, s: undefined, skin: [b.skin[i], b.skin[i + 1]] }); return [...out, ...g.suelo, ...g.techo];
}
/** Vuelve a centrar los puntos en el origen sin que el muro se mueva. */
export function recenter(it) {
  const R = route(it), X = R.P.map(p => p.x), Y = R.P.map(p => p.y), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, a = it.rot * Math.PI / 180, r = v => Math.round(v * 1e4) / 1e4 || 0;
  it.pts = it.pts.map(([x, y, c]) => [r(x - cx), r(y - cy), c]); it.x = r(it.x + cx * Math.cos(a) - cy * Math.sin(a)); it.y = r(it.y + cx * Math.sin(a) + cy * Math.cos(a)); return it;
}
/** Añade a un objeto ya normalizado sus puntos y huecos. */
function extra(out, raw) {
  const pts = (Array.isArray(raw.pts) ? raw.pts : []).slice(0, 60).map(q => Array.isArray(q) ? [clamp(n(q[0], 0), -30, 30), clamp(n(q[1], 0), -30, 30), Math.abs(n(q[2], 0)) < .03 ? 0 : clamp(q[2], -1, 1)] : null).filter(Boolean).filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > .05);
  if (pts.length > 2 && out.p.cerrado && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < .05) pts.pop();
  out.pts = pts.length > 1 ? pts : [[-1.5, 0, 0], [1.5, 0, 0]];
  out.ops = (Array.isArray(raw.ops) ? raw.ops : []).slice(0, 40).map(o => { const tipo = Object.hasOwn(HUECOS, o?.tipo) ? o.tipo : 'Puerta'; return { tramo: clamp(Math.round(n(o?.tramo, 0)), 0, out.pts.length - 1), pos: clamp(n(o?.pos, .5), 0, 1), w: clamp(n(o?.w, HUECOS[tipo][0]), .5, 6), tipo, n: clamp(Math.round(n(o?.n, 0)), 0, 3) }; });
}
export const TRAZO = {
  id: 'trazo', name: 'Muro libre', cat: 'Construcción', mount: 'suelo', soft: true, hidden: true, make: build, measure, extra, colliders, build: () => ({}), size: () => [3, .2, 2.6],
  params: [num('h', 'Altura de planta', 2.6, .3, 5), num('t', 'Grosor', .2, .08, .8, .01), num('plantas', 'Plantas', 1, 1, 4, 1, ''), bool('cerrado', 'Cerrar la forma', false), bool('suelo', 'Con suelo', true), sel('techo', 'Tejado', 'Sin techo', 'En punta', 'Cúpula', 'Plano'), num('alto', 'Alto del tejado', 1.8, .3, 6), num('alero', 'Alero', .3, 0, 1.2), bool('remate', 'Remate arriba', false)],
  slots: [['muro', 'Muro', 'estuco', '#efe6d5'], ['remate', 'Remate', 'hormigon'], ['marco', 'Marcos', 'nogal'], ['hoja', 'Puertas', 'roble'], ['vidrio', '', 'vidrio'], ['suelo', 'Suelo', 'roble'], ['techo', 'Tejado', 'teja']].map(([k, label, def, color]) => ({ k, label, def, color, fixed: !label })),
};
CASA.push(TRAZO);
