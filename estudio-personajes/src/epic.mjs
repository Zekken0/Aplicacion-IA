// Humanoides realistas: anatomía, armaduras, ropa y armas esculpidas. Mismo esqueleto y mismas piezas que la base sencilla.
import { holdWeapon, isShield } from './forge.mjs';
import { cameraMatrix, transpose, vec3 } from './core.mjs';
import { PARTS, STAGE, mapColor, newCanvas, shade } from './base.mjs';
import { Sculpt, add, cross, hash, mat, mix, noise, norm, render, sstep, sub, toRgb } from './sculpt.mjs';

const TAU = Math.PI * 2, FRONT = Math.PI / 2, TOOTH = '#d9cdb0', DARK = '#0c0a10', GOLD = '#b08a42', STEEL = '#8f98a4', WOOD = '#5a3f2a';
export const gauss = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const hexOf = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

// Taller: convierte cada escultura en una pieza 2D con su profundidad.
export function studio(base, angle, pitch, defs, q = 4) {
  const C = cameraMatrix(angle, pitch), P = (x, y, z) => { const v = vec3(C, x, y, z); return [v[0] + STAGE.cx, v[1] + STAGE.ground, v[2]]; }, mode = { pastel: 'pastel', oscuro: null, tinta: 'gris', maniqui: 'maniqui' }[base.style], parts = [], tone = mode ? (c) => toRgb(mapColor(mode, hexOf(c))) : null;
  // at: giro rígido de la pieza ya esculpida (postura).
  const part = (id, z, bias, draw, at) => {
    const S = new Sculpt(); draw(S); if (at) at.apply(S); if (!S.T.length) return; const r = render(S, C, STAGE, base.style, tone, q); if (!r) return;
    const big = newCanvas(r.w, r.h); big.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0); const c = newCanvas(r.w / 2, r.h / 2), g = c.getContext('2d'); g.imageSmoothingQuality = 'medium'; g.drawImage(big, 0, 0, c.width, c.height);
    parts.push({ ...defs.find((p) => p.id === id), canvas: c, x: r.x, y: r.y, w: r.w / q, h: r.h / q, depth: z + bias });
  };
  const joints = (J, tips) => Object.fromEntries(Object.entries(J).map(([id, p]) => { const v = P(...p); return [id, { x: v[0], y: v[1], z: v[2], tip: vec3(C, ...tips[id]) }]; }));
  return { C, P, parts, part, joints, facing: (lon) => vec3(C, Math.sin(lon * Math.PI / 180), 0, Math.cos(lon * Math.PI / 180))[2] };
}

// ---------- Elementos compartidos con las criaturas ----------
export const hideMat = (base, color = base.skin, o = {}) => {
  const h = base.hide ?? 'normal'; if (h === 'lava') return mat(shade(color, -.35), 'piedra', { crack: 1, crackC: toRgb(base.eyes), ...o });
  return mat(color, { normal: 'piel', pelaje: 'pelaje', escamas: 'escamas', piedra: 'piedra', hueso: 'hueso', espectral: 'liso' }[h] ?? 'piel', h === 'espectral' ? { a: .55, ...o } : o);
};
export const HORN = '#4a4036';
// Cuernos con anillos; kind: carnero, toro, demonio, astas.
export function horns(S, kind, k, at, r, color = HORN) {
  const m = mat(color, 'hueso', { k: .5, spec: .4 }), rg = (a, t) => 1 + .07 * Math.sin(t * 58) * (1 - t), q = (x, y, z, w) => [at[0] + k * x * r, at[1] + y * r, at[2] + z * r, w * r];
  if (kind === 'carnero') S.horn(m, [q(0, 0, 0, .3), q(.45, -.5, -.35, .29), q(.95, -.35, -.8, .25), q(1.1, .3, -.75, .2), q(.95, .68, -.2, .13), q(1.05, .55, .3, .03)], { sh: rg });
  else if (kind === 'toro') S.horn(m, [q(0, 0, 0, .26), q(.65, -.12, .02, .24), q(1.25, -.4, .18, .18), q(1.45, -1.1, .38, .1), q(1.35, -1.55, .45, .02)], { sh: rg });
  else if (kind === 'astas') { S.horn(m, [q(0, 0, 0, .15), q(.5, -.75, -.25, .13), q(.95, -1.6, -.15, .1), q(.85, -2.6, .15, .02)]); for (const [a, b] of [[q(.45, -.7, -.25, 0), q(.95, -1.05, .5, 0)], [q(.85, -1.35, -.2, 0), q(1.65, -1.85, .05, 0)], [q(.95, -1.7, -.12, 0), q(.45, -2.35, .3, 0)]]) S.spike(m, a.slice(0, 3), b.slice(0, 3), r * .1); }
  else S.horn(m, [q(0, 0, 0, .25), q(.4, -.55, -.15, .22), q(.7, -1.15, -.5, .16), q(.62, -1.8, -.6, .09), q(.35, -2.25, -.35, .015)], { sh: rg });
}
// Mechón: cinta gruesa que cae de a a b y se comba.
export const lock = (S, m, a, b, r, bend = [0, 0, 0], tip = .12) => S.sweep(m, [[...a, r * .55, r * .4], [...add(mix(a, b, .5), bend), r * .95, r * .62], [...b, r * tip, r * tip]], { seg: 7, k: 3, cap: [1, 0] });
// Ala de murciélago (membrana) o de plumas. k = -1 derecha, 1 izquierda.
export function wing(S, root, k, span, { skin, bone, feathers, tatter = 0, up = 1 }) {
  const q = (a, b, c) => [root[0] + k * a * span, root[1] + b * span * up, root[2] + c * span];
  if (feathers) {
    const arm = [q(0, 0, 0), q(.34, -.42, -.12), q(.82, -.5, -.3)], along = (t) => (t < .45 ? mix(arm[0], arm[1], t / .45) : mix(arm[1], arm[2], (t - .45) / .55));
    for (const [rows, len, z, tone] of [[13, .72, -.02, -.12], [12, .46, .012, 0], [11, .26, .03, .12]]) { const m = mat(shade(skin, tone), 'plumas', { s: 1.3 }); for (let i = 0; i < rows; i++) { const t = i / (rows - 1), a = along(t), ang = .15 + t * 1.02, L = span * len * (.72 + .5 * Math.sin(t * 2.2)), U = norm([k * Math.sin(ang), Math.cos(ang) * up, -.18 - t * .2]), W = norm(cross(U, [0, 0, 1])), w = span * .062 * (1 + t * .15); S.blade(m, add(a, [0, 0, z * span + i * .1]), U, W, [[0, -w * .6, w * .6, .5], [L * .3, -w, w, 1], [L * .8, -w * .85, w * .85, .8], [L * .96, -w * .4, w * .4, .4], [L, -.1, .1, .1]], { flat: false }); } }
    S.sweep(mat(shade(skin, .1), 'plumas'), [[...arm[0], span * .055], [...arm[1], span * .062], [...arm[2], span * .03]], { seg: 10 }); return;
  }
  const w = q(.46, -.6, -.08), tips = [q(1.18, -.72, -.4), q(1.12, -.12, -.52), q(.8, .22, -.5), q(.4, .34, -.42), q(.03, .3, -.2)], mm = mat(skin, 'cuero', { k: .45, s: .08, spec: .14 }), bm = mat(bone, 'piel', { k: .3, spec: .3 }), base = q(0, .02, 0);
  for (let i = 0; i < 4; i++) S.grid(mm, 12, 10, (u, v) => { const o = i === 3 ? mix(w, base, u) : w, e = mix(tips[i], tips[i + 1], u), dip = 1 - .3 * Math.sin(u * Math.PI) - (tatter ? tatter * noise(u * 9 + i * 7, 2, k + 3) : 0), p = mix(o, e, v * dip); p[2] -= Math.sin(u * Math.PI) * v * span * .07; return p; }, { uv: (u, v) => [u * 40, v * 60] });
  S.sweep(bm, [[...root, span * .05], [...q(.24, -.24, -.02), span * .042], [...w, span * .034]], { seg: 9 }); S.spike(mat(TOOTH, 'hueso'), w, add(w, [k * span * .03, -span * .15 * up, span * .05]), span * .022);
  tips.slice(0, 4).forEach((t, i) => { const m = mix(w, t, .5); S.sweep(bm, [[...w, span * .026], [...add(m, [0, -span * .035 * (1 - i * .25), 0]), span * .018], [...t, span * .005]], { seg: 7, k: 3, cap: [1, 0] }); });
}
// Mandíbula con dientes afilados siguiendo una curva de puntos.
export const teeth = (S, pts, len, r, dir, color = TOOTH) => pts.forEach((p, i) => S.spike(mat(color, 'hueso', { k: .15 }), p, add(p, dir, len * (.7 + .6 * hash(i * 3.3))), r, { seg: 5 }));

// Giro alrededor de un punto: lean inclina hacia delante y turn adelanta el lado izquierdo (grados).
export function rigid(o, lean = 0, turn = 0, next) {
  const a = lean * Math.PI / 180, b = turn * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const rot = ([x, y, z]) => { const Y = y * ca + z * sa, Z = z * ca - y * sa, v = [x * cb - Z * sb, Y, Z * cb + x * sb]; return next ? next.rot(v) : v; }, f = (p) => { const v = rigid0(p); return next ? next(v) : v; };
  const rigid0 = ([x, y, z]) => { x -= o[0]; y -= o[1]; z -= o[2]; const Y = y * ca + z * sa, Z = z * ca - y * sa; return [x * cb - Z * sb + o[0], Y + o[1], Z * cb + x * sb + o[2]]; };
  f.rot = rot; f.apply = (S) => { for (let i = 0; i < S.P.length; i += 3) { [S.P[i], S.P[i + 1], S.P[i + 2]] = f([S.P[i], S.P[i + 1], S.P[i + 2]]); [S.N[i], S.N[i + 1], S.N[i + 2]] = rot([S.N[i], S.N[i + 1], S.N[i + 2]]); } S.fade = S.fade?.map((q) => [...f(q), q[3]]); }; return f;
}
// Posturas. legs: [separación, avance, giro del pie]; arms: [abrir, adelantar, abrir antebrazo, adelantar antebrazo] en grados; drop: flexión de piernas.
const STANCE = {
  natural: { drop: .012, legs: { D: [2, -4, 16], I: [5, 5, 20] }, arms: { D: [11, -5, 5, 16], I: [10, -3, 3, 20] }, lean: 1, turn: 3, head: [1, -5] },
  heroica: { drop: .03, legs: { D: [15, -3, 24], I: [15, 4, 24] }, arms: { D: [21, -7, 4, 20], I: [23, -5, -4, 30] }, lean: -3, turn: 0, head: [1, 0] },
  combate: { drop: .065, legs: { D: [13, -24, 38], I: [9, 24, 8] }, arms: { D: [24, -12, 6, 42], I: [19, 14, -20, 62] }, lean: 8, turn: 16, head: [-6, -15] },
  amenazante: { drop: .075, legs: { D: [15, -9, 26], I: [15, 13, 24] }, arms: { D: [27, 4, 4, 30], I: [27, 8, 2, 38] }, lean: 14, turn: 5, head: [-11, -5] },
};
const legK = (base) => 1 - (STANCE[base.stance]?.drop ?? 0);

// ---------- Proporciones ----------
const BODY = {
  heroico: [22, 84, 80, 104, 47, 27, 27, 23, 58, 12.5], normal: [22, 78, 76, 97, 40, 26, 26, 20, 55, 11], chibi: [38, 44, 42, 68, 35, 26, 26, 23, 38, 12.5], robusto: [23, 72, 70, 106, 53, 39, 34, 31, 57, 16], atletica: [20.5, 84, 80, 95, 35, 21, 28, 18, 54, 9.4], curvas: [21, 80, 76, 93, 35, 23, 32, 20, 53, 10.4],
  nino: [22, 54, 52, 68, 28, 20, 20, 17, 41, 8.6], mini: [36, 27, 27, 52, 31, 27, 26, 24, 29, 12.5], enano: [25, 42, 42, 90, 51, 40, 35, 32, 49, 17], gigante: [24, 92, 88, 134, 67, 43, 38, 39, 76, 20.5], duende: [25, 44, 44, 62, 29, 20, 20, 18, 49, 8.2], esbelto: [21.5, 88, 86, 100, 37, 22, 23, 17.5, 60, 9.4],
};
export function epicMetrics(base) {
  const [head, thigh, shin, torso, shoulder, waist, hips, depth, arm, limb] = BODY[base.body] ?? BODY.normal, kh = base.headK / 100, kb = base.bulk / 100, kl = base.legK / 100, kk = .35 + .65 * kb;
  const B = { head: head * kh, thigh: thigh * kl, shin: shin * kl, torso, shoulder: shoulder * kk, waist: waist * kb, hips: hips * kb, depth: depth * kb, arm, limb: limb * (.3 + .7 * kb) }, foot = 12, hip = -((B.thigh + B.shin) * legK(base) + foot), neck = hip - torso, headY = neck - B.head * 1.25 - 3;
  return { B, foot, hip, neck, headY, height: -(headY - B.head * 1.1), leg: B.thigh + B.shin };
}

export function buildEpic(base, angle, pitch, res) {
  const { B, foot, hip, neck, headY } = epicMetrics(base), kit = studio(base, angle, pitch, PARTS, res), { P, part, facing } = kit, L = B.limb, T = B.torso, R = B.head;
  const fit = base.outfit, bones = fit === 'huesos', plate = fit === 'armadura' || fit === 'placas', dark = fit === 'placas', robe = fit === 'toga' || fit === 'vestido' || fit === 'habito', furs = fit === 'pieles', bare = fit === 'tirantes' || furs || fit === 'desnudo', mail = fit === 'malla', leather = fit === 'cuero', female = base.body === 'atletica' || base.body === 'curvas', beast = base.hide && !['normal', 'hueso', 'espectral'].includes(base.hide), feral = beast && bare;
  const skin = bones ? mat(base.skin, 'hueso') : hideMat(base), cloth = (c, o) => mat(c, 'tela', o), lea = (c, o) => mat(c, 'cuero', o), steel = dark ? base.top : STEEL, met = mat(steel, 'metal'), metD = mat(shade(steel, -.28), 'metal'), trim = mat(dark ? base.accent : GOLD, 'metal', { k: .15 }), top = cloth(base.top), bottom = cloth(base.bottom), boot = lea(base.boots), strap = lea(shade(base.boots, -.15)), acc = cloth(base.accent), hairM = mat(base.hairColor, 'pelo'), furM = mat(shade(base.boots, .12), 'pelaje');
  const fold = (n, amp, ph = 0) => (a, t) => 1 + amp * (Math.sin(a * n + ph + t * 3) * .6 + Math.sin(a * (n * 2 + 1) + t * 5) * .25), mid = (a, b) => (a[2] + b[2]) / 2;
  const J = { cadera: [0, hip - 6, 0], torso: [0, hip - 10, 0], cabeza: [0, neck + 1, 0] }, tips = { cadera: [0, 14, 0], torso: [0, -T * .55, 0], cabeza: [0, headY - neck, 0] }, hand = {};

  const rocky = fit === 'desnudo' && (base.hide === 'piedra' || base.hide === 'lava') && base.body === 'gigante', hairy = base.hide === 'pelaje' && bare, coat = hairy ? [mat(shade(base.skin, .1), 'pelaje'), mat(shade(base.skin, -.14), 'pelaje')] : null;
  // Pelaje en mechones a lo largo de un miembro y bloques de roca para los gólems.
  const shaggy = (S, a, b, r, n, t0 = 0, t1 = 1) => { if (hairy) for (let i = 0; i < n * 2.4; i++) { const t = t0 + (t1 - t0) * hash(i + n), q = hash(i + 77) * TAU, d = [Math.cos(q), 0, Math.sin(q)], p = add(mix(a, b, t), d, r * .74); lock(S, coat[i % 2], p, add(p, [d[0] * r * .42, r * (.8 + .5 * hash(i)), d[2] * r * .42 - 1]), 2.6); } };
  const chunk = (S, p, r, i) => { if (rocky) S.ball(skin, p, r, { seg: 14, rows: 10, flat: true, sh: (d) => { const n = .74 + .4 * noise(d[0] * 1.7 + i * 5, d[1] * 1.7, d[2] * 1.7 + i), b = (v, j) => Math.sign(v) * Math.abs(v) ** .62 * r[j] * n; return [b(d[0], 0), b(d[1], 1), b(d[2], 2)]; } }); };
  const pose = STANCE[base.stance], up = pose ? rigid([0, hip - 6, 0], pose.lean, pose.turn) : Object.assign((p) => p, { rot: (p) => p, apply() {} }), U3 = (...p) => P(...up(p));
  // ----- Piernas y brazos -----
  for (const [s, k] of [['D', -1], ['I', 1]]) {
    const st = STANCE[base.stance], h0 = [k * B.hips * .5, hip, 0], sx = k * (B.shoulder - L * .12), sy = neck + 10 + L * .45, a1 = [sx, sy, 0]; let kn = [k * (B.hips * .5 + 3), hip + B.thigh, 2], an = [k * (B.hips * .5 + 6), -foot, -2], e1 = [sx + k * 7, sy + B.arm, -2], w1 = [sx + k * 9, sy + B.arm * 1.86, 6], fz = 0, fr = 0;
    if (st) {
      const [dx, dz, toe] = st.legs[s], u = (B.thigh + B.shin) / 160; an = [k * (B.hips * .5 + 4 + dx * u), -foot, -2 + dz * u]; fz = dz * u; fr = -k * toe * Math.PI / 180;
      const v = sub(an, h0), d = Math.hypot(...v), a = (B.thigh ** 2 - B.shin ** 2 + d * d) / (2 * d), e = Math.sqrt(Math.max(0, B.thigh ** 2 - a * a)); kn = add(add(h0, v, a / d), norm([k * .3, 0, 1]), e);
      const [o1, f1, o2, f2] = st.arms[s].map((q) => q * Math.PI / 180), dir = (o, f) => [k * Math.sin(o) * Math.cos(f), Math.cos(o) * Math.cos(f), Math.sin(f)]; e1 = add(a1, dir(o1, f1), B.arm); w1 = add(e1, dir(o2, f2), B.arm * .86);
    }
    const a0 = a1, el = e1, wr = w1, hd = st ? add(wr, norm(sub(wr, el)), 7) : [wr[0], wr[1] + 7, wr[2] + 1], A0 = up(a0), EL = up(el), WR = up(wr);
    J['muslo' + s] = h0; J['pantorrilla' + s] = kn; J['brazo' + s] = A0; J['antebrazo' + s] = EL; tips['muslo' + s] = sub(kn, h0); tips['pantorrilla' + s] = sub(an, kn); tips['brazo' + s] = sub(EL, A0); tips['antebrazo' + s] = sub(WR, EL); hand[s] = up(hd);
    const on = (a, b, t, x = 0, z = 0) => { const p = mix(a, b, t); return [p[0] + k * x, p[1], p[2] + z]; };
    part('muslo' + s, mid(P(...h0), P(...kn)), -4, (S) => { if (!plate) S.fade = [[...kn, L * 1.15]];
      if (bones) { S.sweep(skin, [[...on(h0, kn, 0), L * .62], [...on(h0, kn, .14), L * .36], [...on(h0, kn, .5), L * .3], [...on(h0, kn, .86), L * .4], [...on(h0, kn, 1), L * .6]]); return; }
      const m = feral ? skin : bare && base.body === 'gigante' && furs ? skin : bottom, f = m === bottom ? fold(3, .035, k) : undefined;
      S.sweep(m, [[...on(h0, kn, 0), L * 1.3, L * 1.35], [...on(h0, kn, .3, .5, 1.5), L * 1.36, L * 1.48], [...on(h0, kn, .7), L * 1.08, L * 1.15], [...on(h0, kn, 1), L * .92, L * .95]], { sh: f });
      if (feral) shaggy(S, h0, kn, L * 1.3, 46, .1, .95); chunk(S, on(h0, kn, .45, 3, 5), [L * 1.45, B.thigh * .36, L * 1.5], 1 + k);
      if (plate) { S.sweep(met, [[...on(h0, kn, .12, .5, 1), L * 1.42, L * 1.5], [...on(h0, kn, .4, .5, 1.6), L * 1.46, L * 1.58], [...on(h0, kn, .78), L * 1.18, L * 1.26]], { cap: [0, 0], sh: (a) => 1 + .07 * gauss(a, FRONT, .22) }); S.sweep(trim, [[...on(h0, kn, .76), L * 1.2, L * 1.28], [...on(h0, kn, .82), L * 1.2, L * 1.28]], { cap: [.2, .2], k: 1 }); }
      else if ((leather || mail || fit === 'cazador') && k > 0) { const y = .42, c = on(h0, kn, y, .5, 1); S.sweep(strap, [[...c, L * 1.42, L * 1.52], [c[0], c[1] + 6, c[2], L * 1.4, L * 1.5]], { cap: [.2, .2], k: 1 }); S.ball(strap, add(c, [k * L * 1.45, 5, 0]), [4, 9, 7]); }
    });
    const foot1 = { apply(S) { const c = Math.cos(fr), n = Math.sin(fr); for (let i = 0; i < S.P.length; i += 3) { const w = sstep(-foot - 12, -foot + 1, S.P[i + 1]), x = S.P[i] - an[0], z = S.P[i + 2] + 2, a = c * w + 1 - w, b = n * w; S.P[i] = an[0] + x * a - z * b; S.P[i + 2] = z * a + x * b - 2 + fz; const nx = S.N[i], nz = S.N[i + 2]; S.N[i] = nx * a - nz * b; S.N[i + 2] = nz * a + nx * b; } S.fade = S.fade?.map((q) => [q[0], q[1], q[2] + fz, q[3]]); } };
    part('pantorrilla' + s, mid(P(...kn), P(...an)), -3, (S) => shinPart(S, sub(kn, [0, 0, fz]), sub(an, [0, 0, fz])), foot1); function shinPart(S, kn, an) { if (!plate) S.fade = [[...kn, L * 1.15]];
      const toe = [an[0] + k * 3.5, -4, L * 1.75], heel = [an[0], -5, -L * .75];
      if (bones) { S.sweep(skin, [[...kn, L * .55], [...on(kn, an, .2), L * .34], [...on(kn, an, .7), L * .24], [...an, L * .42]]); S.ball(skin, add(kn, [0, 0, 4]), L * .42); for (const d of [-1, 0, 1]) S.sweep(skin, [[...an, 3], [an[0] + d * 4, -5, L * .8, 2.4], [an[0] + d * 6, -3, L * 1.6, 1.6]]); return; }
      const shank = [[...kn, L * .92, L * .95], [...on(kn, an, .28, .5, -1.5), L * .98, L * 1.12], [...on(kn, an, .65, 0, -.5), L * .7, L * .78], [...an, L * .58, L * .64]], foot0 = (m, w = 1) => S.sweep(m, [[...heel, L * .55 * w, 5 * w], [an[0], -7, 0, L * .64 * w, 7 * w], [an[0] + k * 2, -5.5, L * .95, L * .66 * w, 5 * w], [...toe, L * .5 * w, 3.4 * w]], { ref: [1, 0, 0] });
      if (feral) { S.sweep(skin, shank); foot0(skin); shaggy(S, kn, an, L * .92, 34, 0, .75); chunk(S, on(kn, an, .5, 1, 3), [L * 1.35, B.shin * .36, L * 1.4], 4 + k); chunk(S, [an[0], -7, 8], [L * 1.1, 11, L * 1.5], 6 + k); for (const d of [-1, 0, 1]) S.spike(mat(HORN, 'hueso'), add(toe, [d * L * .34, 0, 0]), add(toe, [d * L * .44, 3, 9]), 2.6); return; }
      S.sweep(plate ? metD : bottom, shank);
      if (plate) {
        S.sweep(met, [[...on(kn, an, .16, .3), L * 1.06, L * 1.18], [...on(kn, an, .36, .5, -1), L * 1.12, L * 1.24], [...on(kn, an, .7), L * .86, L * .96], [...on(kn, an, .95), L * .8, L * .9]], { cap: [0, 0], sh: (a) => 1 + .1 * gauss(a, FRONT, .2) }); foot0(met, 1.1); for (const t of [.25, .55, .85]) { const c = mix([an[0], -8, 2], [toe[0], -5, toe[2]], t); S.sweep(metD, [[...c, L * .72 * (1.05 - t * .25), 7.2 - t * 3], [c[0], c[1] + .3, c[2] + 3, L * .72 * (1.05 - t * .25), 6.6 - t * 3]], { cap: [.1, .1], k: 1 }); }
        S.ball(met, add(kn, [0, 0, 3]), [L * 1.12, L * 1.05, L * 1.1], { sh: (d) => 1 + .16 * gauss(d[0], 0, .16) * Math.max(0, d[2]) }); S.blade(trim, add(kn, [k * L * .9, 0, 1]), [0, 0, -1], [0, 1, 0], [[-6, -4, 4, 1], [2, -9, 9, 2], [10, -5, 5, .6]]); if (dark) S.spike(trim, add(kn, [0, -2, L * 1]), add(kn, [k * 2, -9, L * 2.1]), 4.2);
        return;
      }
      foot0(boot); const cuff = furs ? .34 : .2;
      S.sweep(boot, [[...on(kn, an, cuff, .3, -.8), L * 1.06, L * 1.2], [...on(kn, an, .5, .2, -.6), L * .9, L * 1.02], [...on(kn, an, .85), L * .72, L * .82], [an[0], -8, .5, L * .72, L * .85]], { cap: [.1, 1], sh: fold(2, .03, 1) });
      if (furs) { for (let i = 0; i < 54; i++) { const a = i / 27 * TAU, c = on(kn, an, .34 + (i > 26 ? .04 : 0)), e = [Math.cos(a), 0, Math.sin(a)]; lock(S, furM, [c[0] + e[0] * L * .9, c[1] - 5, c[2] + e[2] * L], [c[0] + e[0] * L * 1.3, c[1] + 17 + hash(i) * 8, c[2] + e[2] * L * 1.4], 2.7); } }
      else { S.sweep(lea(shade(base.boots, .14)), [[...on(kn, an, cuff - .03, .3, -.8), L * 1.2, L * 1.34], [...on(kn, an, cuff + .1, .3, -.8), L * 1.1, L * 1.24]], { cap: [.1, .1], k: 1 }); for (const t of [.52, .74]) { const c = on(kn, an, t, .1, -.5), w = 1.02 - (t - .5) * .7; S.sweep(strap, [[...c, L * w, L * (w + .13)], [c[0], c[1] + 3.6, c[2], L * w, L * (w + .13)]], { cap: [.2, .2], k: 1 }); S.ball(trim, add(c, [k * L * w, 2, 2]), [1.6, 2.6, 2.6]); } }
    }
    part('brazo' + s, mid(P(...A0), P(...EL)), 3, (S) => { if (!plate) S.fade = [[...el, L * 1.05]]; if (bare && !furs || feral) S.fade.push([...add(a0, [-k * L * .4, -L * .2, 0]), L * 1.1]);
      if (bones) { S.sweep(skin, [[...a0, L * .55], [...on(a0, el, .16), L * .3], [...on(a0, el, .84), L * .28], [...el, L * .46]]); if (base.hide === 'hueso' || true) return; }
      const ms = (m, w = 1, f) => S.sweep(m, [[...on(a0, el, .02), L * 1.12 * w, L * 1.16 * w], [...on(a0, el, .2, 1.2), L * 1.18 * w, L * 1.22 * w], [...on(a0, el, .52, .2, 1), L * .98 * w, L * 1.08 * w], [...on(a0, el, .85), L * .78 * w, L * .8 * w], [...el, L * .76 * w, L * .78 * w]], { sh: f });
      ms(plate ? metD : bare || leather ? skin : mail ? mat(STEEL, 'malla') : top, bare || leather ? 1 : 1.04, bare || leather || plate || mail ? undefined : fold(2, .045, k));
      if (feral) shaggy(S, a0, el, L * 1.08, 44, -.05, .95); chunk(S, add(a0, [k * 4, -L * .2, 0]), [L * 1.75, L * 1.45, L * 1.7], 9 + k); chunk(S, on(a0, el, .62, 1), [L * 1.2, B.arm * .3, L * 1.25], 12 + k);
      if (plate) {
        S.sweep(met, [[...on(a0, el, .5), L * 1.06, L * 1.14], [...on(a0, el, .84), L * .92, L * .96]], { cap: [0, 0], k: 2 });
        const c = add(a0, [k * 2, 0, 0]), W = L * (dark ? 1.95 : 1.7), rot = [norm([1, k * .32, 0]), norm([-k * .32, 1, 0]), [0, 0, 1]];
        for (const [i, y] of [[2, 11], [1, 5.5], [0, -1]]) { const f = 1 - i * .1; S.ball(i ? metD : met, add(c, [k * i * 1.8, y, 0]), [W * f, W * .92 * f, W * 1.02 * f], { rot, from: 0, to: .56, sh: (d) => 1 + (dark ? .12 : .07) * gauss(d[0] * k, .1, .13) }); S.sweep(trim, Array.from({ length: 21 }, (_, j) => { const a = j / 20 * TAU, d = [Math.cos(a) * W * f, W * .17 * f, Math.sin(a) * W * 1.02 * f]; return [...add(add(add(add(c, [k * i * 1.8, y, 0]), rot[0], d[0]), rot[1], d[1]), rot[2], d[2]), 1.5]; }), { seg: 6, k: 1, cap: [0, 0] }); }
        if (dark) for (const [dz, l] of [[-.35, .8], [.05, 1.15], [.42, .8]]) S.spike(trim, add(c, [k * W * .45, -W * .72, dz * W]), add(c, [k * W * (.8 + .35 * l), -W * (.9 + .75 * l), dz * W * 1.4]), 4.4);
      } else if (furs || fit === 'cazador' || leather) {
        if (furs) { if (k > 0) S.ball(furM, add(a0, [k * 2, -1, 0]), [L * 1.35, L * 1.2, L * 1.4], { to: .6 }); if (k > 0) for (let i = 0; i < 130; i++) { const a = hash(i) * TAU, b = hash(i + 50) * .5, d = [Math.cos(a) * Math.cos(b * 1.4), -Math.sin(b * 2.4), Math.sin(a) * Math.cos(b * 1.4)], p = add(a0, [d[0] * L * 1.35, d[1] * L * 1.3 - 2, d[2] * L * 1.45]); lock(S, furM, p, add(p, [d[0] * 9 + k * 3, 13 + 7 * hash(i + 9), d[2] * 9]), 2.9); } else S.sweep(strap, [[...on(a0, el, .34), L * 1.16, L * 1.22], [...on(a0, el, .46), L * 1.1, L * 1.18]], { cap: [.1, .1], k: 1 }); }
        else { const rt = [norm([1, k * .42, 0]), norm([-k * .42, 1, 0]), [0, 0, 1]]; for (const i of [2, 1, 0]) { const y = i * 5; S.ball(lea(shade(leather ? base.top : base.boots, -.1 - i * .1)), add(a0, [k * (.5 + i * 1.3), y - 1, 0]), [L * 1.34, L * 1.12, L * 1.38], { rot: rt, to: .52 }); } }
      } else if (robe) S.ball(cloth(shade(base.top, -.12)), add(a0, [k, 1, 0]), [L * 1.24, L * 1.12, L * 1.3], { to: .6 });
    }, up);
    part('antebrazo' + s, mid(P(...EL), P(...WR)), 4, (S) => { if (!plate) S.fade = [[...el, L * 1.05]];
      const grip = hd, glove = plate ? met : leather || mail || fit === 'cazador' ? strap : skin;
      if (bones) { for (const d of [-1, 1]) S.sweep(skin, [[...add(el, [d * 2.4, 0, 0]), L * .3], [...add(mix(el, wr, .5), [d * 3, 0, 0]), L * .2], [...add(wr, [d * 2, 0, 0]), L * .26]]); }
      else {
        const m = plate ? metD : bare || leather || robe ? skin : mail ? mat(STEEL, 'malla') : top; S.sweep(m, [[...el, L * .78, L * .8], [...on(el, wr, .25, .6), L * .92, L * .92], [...on(el, wr, .65), L * .7, L * .68], [...wr, L * .5, L * .52]]);
        if (feral) shaggy(S, el, wr, L * .84, 40, 0, .95); chunk(S, on(el, wr, .55, 2), [L * 1.4, B.arm * .42, L * 1.4], 15 + k);
        if (plate) { S.ball(met, el, [L * 1.02, L * .98, L * 1.05]); S.spike(trim, add(el, [k * 2, 0, -L * .7]), add(el, [k * 5, 1, -L * (dark ? 2 : 1.35)]), 4); S.sweep(met, [[...on(el, wr, .22, .5), L * 1.06, L * 1.08], [...on(el, wr, .6), L * .86, L * .86], [...on(el, wr, .82), L * .74, L * .76], [...wr, L * .98, L * 1]], { cap: [0, 0] }); S.sweep(trim, [[...on(el, wr, .97), L * 1.0, L * 1.02], [...wr, L * 1.02, L * 1.04]], { cap: [.2, .2], k: 1 }); }
        else if (robe) S.sweep(cloth(base.top), [[...el, L * .98, L * 1], [...on(el, wr, .45, .4), L * 1.18, L * 1.32], [...on(el, wr, .92, .6, 1), L * 1.5, L * 1.95]], { cap: [1, 0], sh: fold(3, .06, k) }), S.sweep(acc, [[...on(el, wr, .86, .6, 1), L * 1.5, L * 1.93], [...on(el, wr, .95, .6, 1), L * 1.55, L * 2.02]], { cap: [0, 0], k: 1, sh: fold(3, .06, k) });
        else if (!feral) { S.sweep(strap, [[...on(el, wr, .3, .5), L * 1, L * 1.02], [...on(el, wr, .9), L * .66, L * .68]], { cap: [.1, .1], k: 3 }); for (const t of [.38, .58, .78]) { const c = on(el, wr, t, .3), w = 1.03 - (t - .38) * .7; S.sweep(leather || mail ? mat(STEEL, 'metal') : lea(shade(base.boots, .2)), [[...c, L * w, L * w], [...add(c, [0, 2.4, 0]), L * w, L * w]], { cap: [.2, .2], k: 1 }); } }
      }
      // Puño: palma, cuatro dedos cerrados y pulgar.
      const q = Math.max(L * .62, 5), c = grip; S.ball(glove, add(c, [0, -1, 0]), [q * .72, q * 1.02, q * .95]);
      for (let i = 0; i < 4; i++) { const y = c[1] - q * .55 + i * q * .42, r = q * .27; S.sweep(glove, [[c[0] - k * q * .1, y, c[2] + q * .8, r], [c[0] - k * q * .72, y + .5, c[2] + q * .72, r], [c[0] - k * q * .92, y + 1, c[2] + q * .05, r * .9]], { seg: 7, k: 2 }); if (feral) S.spike(mat(HORN, 'hueso'), [c[0] - k * q * .8, y + 1, c[2] + q * .5], [c[0] - k * q * .5, y + 9, c[2] + q * 1.3], r * .8); }
      S.sweep(glove, [[c[0] + k * q * .3, c[1] - q * .7, c[2] + q * .6, q * .3], [c[0] - k * q * .35, c[1] - q * .75, c[2] + q * 1, q * .26]], { seg: 7, k: 2 });
    }, up);
  }

  // ----- Tronco -----
  const bust = female ? 1 : 0, ringsT = [[neck - 8, L * .66, L * .66, -1], [neck + 2, B.shoulder * .56, B.depth * .64, -1.5], [neck + 11, B.shoulder * .92, B.depth * .84, -1], [neck + T * .26, B.shoulder * .93, B.depth * (1.02 + bust * .08), 1], [neck + T * .5, B.shoulder * .42 + B.waist * .55, B.depth * .94, .5], [neck + T * .74, B.waist * 1.0, B.depth * .82, 0], [hip - 4, B.hips * 1.02, B.depth * .9, 0], [hip + 8, B.hips * 1.02, B.depth * .92, 0]];
  const ringAt = (y, list = ringsT) => { let i = 1; while (i < list.length - 1 && y > list[i][0]) i++; const a = list[i - 1], b = list[i], u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); const p = list[Math.max(0, i - 2)], q = list[Math.min(list.length - 1, i + 1)]; return a.map((v, j) => .5 * (2 * v + (b[j] - p[j]) * u + (2 * p[j] - 5 * v + 4 * b[j] - q[j]) * u * u + (3 * v - p[j] - 3 * b[j] + q[j]) * u * u * u)); };
  const muscle = (a, y) => { const t = (y - neck) / T, f = Math.sin(a), c = Math.cos(a); if (female) return 1 + (f > 0 ? .17 * gauss(t, .33, .1) * gauss(Math.abs(c), .5, .32) : 0); if (f > 0) return 1 + (bare ? 1.5 : .8) * (.1 * gauss(t, .25, .1) * gauss(Math.abs(c), .48, .32) - .06 * gauss(t, .385, .03) * gauss(Math.abs(c), .45, .3) - .075 * gauss(c, 0, .07) * (t < .88 ? 1 : 0) + (t > .42 && t < .92 ? .034 * Math.cos((t - .47) * 50) * gauss(Math.abs(c), .2, .15) - .05 * gauss(Math.abs(c), .47, .08) : 0)); return 1 - .07 * gauss(c, 0, .12) + .05 * gauss(t, .22, .13) * gauss(Math.abs(c), .55, .3); };
  const pt = (a, y, k = 1, list = ringsT, m = muscle) => { const [, w, d, z] = ringAt(y, list), q = m ? m(a, y) : 1; return [Math.cos(a) * w * k * q, y, Math.sin(a) * d * k * q + z]; };
  const wrap = (S, m, y0, y1, k0, k1 = k0, { list = ringsT, from = 0, to = TAU, sh, n = 44, rows = 14, flat } = {}) => S.grid(m, n, rows, (u, v) => { const a = from - Math.PI / 2 + u * (to - from), y = y0 + (y1 - y0) * v; return pt(a, y, (k0 + (k1 - k0) * v) * (sh ? sh(a, v) : 1), list, sh?.raw ? null : muscle); }, { closed: to - from > 6.28, uv: (u, v) => [u * (to - from) * B.shoulder * .8, v * (y1 - y0)], flat });
  const band = (S, m, yf, half, k, o = {}) => S.grid(m, 48, 4, (u, v) => { const a = u * TAU - Math.PI / 2, e = v * 2 - 1; return pt(a, yf(a) + e * half, k + .035 * (1 - e * e), o.list, o.list ? null : muscle); }, { closed: true, uv: (u, v) => [u * 200, v * half * 2] });
  // Tira pegada a la superficie: de (a0, y0) a (a1, y1).
  const strip = (S, m, a0, y0, a1, y1, half, k, o = {}) => S.grid(m, 4, 18, (u, v) => { const e = u * 2 - 1, a = a0 + (a1 - a0) * v, y = y0 + (y1 - y0) * v, dy = y1 - y0, da = (a1 - a0) * B.shoulder * .8, l = Math.hypot(dy, da) || 1, w = half * (o.w ? o.w(v) : 1); return pt(a + e * w * (dy / l) / ringAt(y, o.list)[1], y - e * w * (da / l), k + .03 * (1 - e * e), o.list, o.list ? o.m ?? null : muscle); }, { uv: (u, v) => [u * half * 2, v * Math.abs(y1 - y0)] });
  part('torso', U3(0, neck + T / 2, 0)[2], 0, (S) => {
    const nk = (m) => S.sweep(m, [[0, headY + R * .5, 1, L * .74, L * .76], [0, neck - 6, 0, L * .82, L * .84], [0, neck + 6, -1, L * 1.3, L * 1]], { k: 3 });
    if (bones) {
      for (let i = 0; i < 13; i++) { const y = neck - 8 + i * (T + 8) / 12; S.ball(skin, [0, y, -4], [5.4, 4.2, 6]); S.spike(skin, [0, y, -8], [0, y + 3, -15], 2.4); }
      for (let i = 0; i < 7; i++) { const y = neck + 12 + i * T * .075, w = B.shoulder * (.66 + .2 * Math.sin((i + 1) * .5)), d = B.depth * .95; for (const k of [-1, 1]) S.sweep(skin, Array.from({ length: 8 }, (_, j) => { const a = -FRONT + j / 7 * (Math.PI * (i > 4 ? .8 : .95)); return [k * Math.cos(a) * w, y + j * 2.4 - (j > 5 ? (j - 5) * 2 : 0), Math.sin(a) * d - 1, 2.7, 3.4]; }), { seg: 8, k: 2 }); }
      S.sweep(skin, [[0, neck + 10, B.depth * .92, 5, 2.4], [0, neck + T * .45, B.depth * .95, 4, 2]]); for (const k of [-1, 1]) { S.sweep(skin, [[k * 3, neck + 8, B.depth * .8, 3], [k * B.shoulder * .95, neck + 8, 2, 3.4]]); S.blade(skin, [k * B.shoulder * .5, neck + 10, -B.depth * .8], [0, 1, 0], [1, 0, 0], [[0, -12, 12, 2], [18, -9, 7, 2], [32, -2, 2, 1]]); }
      if (base.back !== 'nada' || base.offhand !== 'nada') { strip(S, strap, 2.5, neck + 8, .5, hip - 12, 5, 1.02); band(S, strap, () => hip - 8, 5, 1); }
      return;
    }
    nk(skin); if (feral || fit === 'desnudo') S.fade = [[0, hip + 2, 0, B.hips * 1.25]];
    if (rocky) { for (const k of [-1, 1]) { chunk(S, [k * B.shoulder * .48, neck + T * .25, B.depth * .55], [B.shoulder * .52, T * .2, B.depth * .6], 20 + k); chunk(S, [k * B.shoulder * .5, neck + T * .22, -B.depth * .5], [B.shoulder * .55, T * .26, B.depth * .6], 23 + k); chunk(S, [k * B.waist * .5, neck + T * .62, B.depth * .5], [B.waist * .5, T * .13, B.depth * .45], 26 + k); } chunk(S, [0, hip - 6, B.depth * .3], [B.hips * .9, T * .12, B.depth * .75], 29); }
    if (hairy) for (let i = 0; i < 230; i++) { const a = hash(i) * TAU, v = hash(i + 400), y = neck + v * (T - 6), f = Math.sin(a) > .35 && v > .22; if (f) continue; const p = pt(a, y, .93), l = v < .25 ? 22 : 13; lock(S, coat[i % 2], p, add(p, [p[0] * .1, l, Math.sign(p[2]) * 3]), v < .25 ? 4.2 : 3.2); }
    const under = bare ? skin : mail ? mat(STEEL, 'malla') : leather ? cloth(shade(base.top, -.35)) : plate ? metD : top;
    wrap(S, under, neck - 8, hip + 6, 1, 1, { rows: 30, sh: bare || plate || mail || leather ? undefined : fold(4, .012, 2) });
    if (plate) { // peto con arista, láminas del vientre y gorguera
      wrap(S, met, neck + 3, neck + T * .58, 1.09, 1.12, { rows: 18, sh: (a, v) => 1 + .09 * gauss(a, FRONT, .16) + .05 * gauss(v, .55, .3) * Math.max(0, Math.sin(a)) });
      for (let i = 0; i < 4; i++) wrap(S, i % 2 ? metD : met, neck + T * (.54 + i * .1), neck + T * (.67 + i * .1), 1.07, 1.16, { rows: 3, sh: (a) => 1 + .05 * gauss(a, FRONT, .16) });
      band(S, trim, (a) => neck + T * .57 + 5 * Math.sin(a), 1.8, 1.16); S.sweep(met, [[0, neck - 9, 0, L * 1.18, L * 1.2], [0, neck + 1, 0, L * 1.35, L * 1.35], [0, neck + 9, 0, B.shoulder * .62, B.depth * .85]], { cap: [0, 0] }); S.sweep(trim, [[0, neck - 10, 0, L * 1.2, L * 1.22], [0, neck - 7.5, 0, L * 1.24, L * 1.26]], { cap: [.2, .2], k: 1 });
      if (!dark) { strip(S, trim, FRONT, neck + 16, FRONT, neck + T * .5, 2.6, 1.26); strip(S, trim, FRONT - .42, neck + T * .24, FRONT + .42, neck + T * .24, 2.6, 1.21); } else { S.ball(mat(base.eyes, 'luz'), pt(FRONT, neck + T * .25, 1.24), [4, 5.5, 3]); for (const d of [-1, 1]) for (const y of [.2, .34, .48]) strip(S, trim, FRONT + d * .16, neck + T * y, FRONT + d * .95, neck + T * (y - .1), 1.5, 1.17); }
    } else if (leather || fit === 'cazador') {
      const m = lea(leather ? base.top : base.boots); wrap(S, m, neck + 3, hip - 2, 1.07, 1.07, { rows: 24 }); for (const y of [.3, .46, .62, .78]) band(S, lea(shade(leather ? base.top : base.boots, -.25)), (a) => neck + T * y + 4 * Math.sin(a), 2.4, 1.09);
      for (let i = 0; i < 9; i++) for (const d of [-1, 1]) S.ball(mat(STEEL, 'metal'), pt(FRONT + d * .13, neck + T * (.2 + i * .075), 1.13), 1.3, { seg: 8, rows: 6 }); S.sweep(m, [[0, neck - 8, -1, L * 1.05, L * 1.1], [0, neck + 6, -1, L * 1.7, L * 1.35]], { cap: [0, 0] });
      strip(S, strap, 2.35, neck + 6, .75, hip - 14, 4, 1.13); S.ball(trim, pt(1.55, neck + T * .47, 1.2), [4.5, 4.5, 2]);
    } else if (mail) { wrap(S, cloth(base.accent), neck + 8, hip, 1.05, 1.07, { from: Math.PI - .72, to: Math.PI + .72, n: 14 }); wrap(S, cloth(base.accent), neck + 8, hip, 1.05, 1.07, { from: -.72, to: .72, n: 14 }); strip(S, cloth(shade(base.top, .1)), FRONT, neck + T * .18, FRONT, neck + T * .74, 4.5, 1.12); strip(S, cloth(shade(base.top, .1)), FRONT - .55, neck + T * .34, FRONT + .55, neck + T * .34, 4.5, 1.12); S.sweep(mat(STEEL, 'malla'), [[0, neck - 11, 0, L * 1.02, L * 1.06], [0, neck + 1, -1, L * 1.6, L * 1.4], [0, neck + 11, -1, B.shoulder * .72, B.depth * .9]], { cap: [0, 0] }); }
    else if (furs) { strip(S, strap, 2.45, neck + 4, .65, hip - 8, 5, 1.05); strip(S, strap, -2.45, neck + 4, -.65, hip - 8, 5, 1.05); S.ball(mat(STEEL, 'metal'), pt(1.55, neck + T * .47, 1.1), [6, 6, 3]); for (let i = 0; i < 130; i++) { const a = -2.7 + hash(i) * 5.2 - FRONT * 0, p = pt(-FRONT + (a - 0) * .62 + (i % 2 ? .3 : -.1), neck + 2 + hash(i + 7) * 12, 1.08); lock(S, furM, p, add(p, [p[0] * .16, 17 + 7 * hash(i + 3), Math.sign(p[2]) * 4]), 3); } }
    else if (robe) { strip(S, acc, FRONT, neck + 8, FRONT, hip + 2, 7, 1.05); for (const d of [-1, 1]) strip(S, trim, FRONT + d * .33, neck + 8, FRONT + d * .36, hip + 2, 1.3, 1.07); S.sweep(cloth(shade(base.top, -.15)), [[0, neck - 9, -1, L * 1.1, L * 1.12], [0, neck + 1, -1, L * 1.5, L * 1.35], [0, neck + 10, -1, B.shoulder * .78, B.depth * .98]], { cap: [0, 0], sh: fold(5, .03) }); if (fit === 'habito') for (const d of [-1, 1]) strip(S, strap, FRONT + d * .9, neck + 6, FRONT + d * .5, hip - 6, 3.4, 1.07); }
    else if (fit === 'peto' || fit === 'delantal') { const m = fit === 'peto' ? cloth(base.bottom) : lea('#8d7a5e'); wrap(S, m, neck + T * .32, hip + 4, 1.05, 1.08, { from: Math.PI - .85, to: Math.PI + .85, n: 16 }); for (const d of [-1, 1]) { strip(S, m, FRONT + d * .55, neck + T * .34, FRONT + d * .8, neck + 4, 3.4, 1.06); strip(S, m, -FRONT - d * .5, neck + 4, -FRONT + d * .4, hip - 10, 3, 1.05); } }
    else if (!bare) { strip(S, cloth(shade(base.top, -.3)), FRONT, neck + 5, FRONT, neck + T * .42, 2.4, 1.02, { w: (v) => 1.6 - v }); S.sweep(cloth(shade(base.top, -.2)), [[0, neck - 6, -1, L * 1.05, L * 1.08], [0, neck + 5, -1, L * 1.7, L * 1.35]], { cap: [0, 0] }); if (fit === 'tunica') { strip(S, strap, 2.45, neck + 4, .7, hip - 10, 3, 1.05); } }
    else if (fit === 'tirantes') wrap(S, lea(base.top, { k: .4 }), neck + T * .2, hip + 2, 1.05, 1.06, { rows: 20 }), [-1, 1].forEach((d) => { strip(S, lea(shade(base.top, -.2)), FRONT + d * .55, neck + T * .24, FRONT + d * .95, neck + 5, 4, 1.06); strip(S, lea(shade(base.top, -.2)), -FRONT + d * .5, neck + T * .24, -FRONT + d * .9, neck + 5, 4, 1.06); });
    if (fit !== 'desnudo') { const kb = plate ? 1.17 : furs || bare ? 1.07 : 1.12, by = hip - 9; band(S, strap, (a) => by + 2 * Math.sin(a), 4.6, kb); S.ball(trim, add(pt(FRONT, by + 2, kb + .06), [0, 0, 1]), [6.5, 5.6, 2.6]); S.ball(strap, add(pt(FRONT, by + 2, kb + .06), [0, 0, 2.6]), [3.6, 3, 1.5]); if (!plate && !robe) for (const a of [.35, 2.75]) { const p = pt(a, by + 8, kb + .08); S.ball(lea(shade(base.boots, .08)), p, [6, 8, 6]); S.ball(strap, add(p, [0, -4, 0]), [6.6, 4, 6.6]); } }
  }, up);
  const skirtLen = robe ? B.thigh + B.shin * .86 : { tunica: .62, delantal: .85, cuero: .42, malla: .78, pieles: .6, cazador: 1.25 }[fit] * B.thigh, f1 = robe ? 1.75 : fit === 'cazador' ? 1.6 : 1.34, skirt = robe || Number.isFinite(skirtLen) || plate;
  const sk = [[hip - 12, B.waist * 1.08, B.depth * .92, 0], [hip + 6, B.hips * 1.22, B.depth * 1.12, 0], [hip + (skirtLen || 30) * .5, B.hips * (1.22 + (f1 - 1) * .55), B.depth * (1.14 + (f1 - 1) * .5), 0], [hip + (skirtLen || 30), B.hips * f1 * 1.12, B.depth * f1 * 1.2, 0]], sf = (n, amp) => { const f = (a, v) => 1 + amp * v * (Math.sin(a * n) * .7 + Math.sin(a * (n * 2 - 1) + 1.3) * .4); f.raw = true; return f; };
  part('cadera', P(0, hip, 0)[2], -2, (S) => {
    if (bones) { for (const k of [-1, 1]) { S.sweep(skin, [[0, hip - 4, -6, 6], [k * B.hips * .8, hip - 12, -3, 6.5, 4], [k * B.hips * .85, hip - 1, 3, 5, 4], [k * B.hips * .4, hip + 8, 5, 4], [0, hip + 10, 6, 3.4]]); } for (let i = 0; i < 9; i++) { const a = -.2 + i / 8 * 3.5; lock(S, cloth(shade(base.accent, -.2 + hash(i) * .2)), [Math.cos(a) * B.hips, hip - 6, Math.sin(a) * B.depth * .9], [Math.cos(a) * B.hips * 1.15, hip + 34 + hash(i + 4) * 24, Math.sin(a) * B.depth * 1.15], 7); } return; }
    if (feral || fit === 'desnudo') S.fade = [[0, hip - 4, 0, B.hips * 1.6]];
    S.sweep(feral || fit === 'desnudo' ? skin : bottom, [[0, hip - 12, 0, B.hips * .98, B.depth * .86], [0, hip + 3, 0, B.hips * 1.04, B.depth * .95], [0, hip + 14, 0, B.hips * .8, B.depth * .75]], { k: 3 });
    const long = (m, y1, sh, o = {}) => wrap(S, m, hip - 12, y1, 1, 1, { list: sk, sh, n: 72, rows: 22, ...o }), end = hip + (skirtLen || 0);
    if (robe) { long(top, end, sf(9, .055)); const sw = (a, v) => sf(9, .055)(a, v); S.grid(acc, 72, 3, (u, v) => { const a = u * TAU - FRONT, y = end - 13 + v * 14; return pt(a, y, 1.012 * sw(a, (y - hip + 12) / (end - hip + 12)), sk, null); }, { closed: true }); const fr = (h0, m, k) => S.grid(m, 6, 24, (u, v) => { const y = hip - 10 + v * (end - hip + 9), e = u * 2 - 1, a = FRONT + e * h0 / ringAt(y, sk)[1] * (1 + v * .7); return pt(a, y, k * sw(a, (y - hip + 12) / (end - hip + 12)), sk, null); }); fr(10.5, trim, 1.03); fr(8.5, acc, 1.045); }
    else if (plate) {
      S.sweep(mat(STEEL, 'malla'), [[0, hip - 8, 0, B.hips * 1.12, B.depth * 1.02], [0, hip + 20, 0, B.hips * 1.22, B.depth * 1.2]], { cap: [0, 0] }); if (!dark || true) for (const [c, w] of [[FRONT, .5], [-FRONT, .5]]) S.grid(cloth(dark ? base.bottom : base.top), 12, 14, (u, v) => { const a = c + (u * 2 - 1) * w * (1 - v * .1), y = hip - 6 + v * B.thigh * (.92 + .05 * Math.sin(u * 9)); return add(pt(a, Math.min(y, hip + 29), 1.1 + v * .16, sk, null), [0, Math.max(0, y - hip - 29), Math.sin(u * 10) * v * 1.6]); });
      for (const [a, w] of [[.62, .44], [Math.PI - .62, .44], [-.62, .44], [Math.PI + .62, .44]]) for (let i = 0; i < 3; i++) S.grid(i % 2 ? metD : met, 10, 4, (u, v) => { const an = a + (u * 2 - 1) * w * (1 - i * .1), y = hip - 6 + i * 9.5 + v * 12 - (u * 2 - 1) ** 2 * 3; return pt(an, y, 1.08 + i * .02 + v * .04, sk, null); }), S.ball(trim, pt(a, hip + 1 + i * 9.5, 1.13 + i * .02, sk, null), 1.5, { seg: 8, rows: 6 });
    } else if (furs) { for (let r = 0; r < 4; r++) for (let i = 0; i < 56; i++) { const a = (i + r * .5) / 56 * TAU, y = hip - 9 + r * 10, p = pt(a, y, 1.02, sk, null), e = pt(a, y + 26 + hash(i + r * 31) * 12, 1.12, sk, null); lock(S, furM, p, e, 3.6); } S.grid(lea(base.accent), 10, 14, (u, v) => { const a = FRONT + (u * 2 - 1) * .5 * (1 - v * .25), y = hip - 8 + v * B.thigh * .8; return pt(a, y, 1.2, sk, null); }); }
    else if (Number.isFinite(skirtLen)) {
      if (fit === 'cuero') for (let i = 0; i < 12; i++) { const a0 = i / 12 * TAU; S.grid(lea(shade(base.top, i % 2 ? -.3 : -.12)), 5, 8, (u, v) => { const a = a0 + (u - .5) * .56, y = hip - 8 + v * (skirtLen + 8) * (1.05 - .12 * Math.abs(u - .5) * 2); return pt(a, y, 1.03 + (i % 2) * .05, sk, null); }); S.ball(mat(STEEL, 'metal'), pt(a0, hip + skirtLen * .82, 1.035 + (i % 2) * .05, sk, null), 1.5, { seg: 8, rows: 6 }); }
      else if (fit === 'cazador') { S.grid(lea(base.top), 60, 22, (u, v) => { const a = FRONT + .32 + u * (TAU - .64), y = hip - 12 + v * (skirtLen + 12) * (1 - .04 * hash(Math.floor(u * 14))); return pt(a, y, (1.03 + .05 * v * Math.sin(u * 34)) * (1 + v * .06), sk, null); }); }
      else { long(mail ? mat(STEEL, 'malla') : fit === 'delantal' ? bottom : top, mail ? hip + skirtLen * .8 : end, sf(7, .05)); if (mail) for (const c of [FRONT, -FRONT]) S.grid(cloth(base.accent), 14, 16, (u, v) => { const a = c + (u * 2 - 1) * .72, y = hip - 12 + v * (B.thigh * 1.05 + 12); return add(pt(a, Math.min(y, end), 1.05 + .03 * Math.sin(u * 12) * v, sk, null), [0, Math.max(0, y - end), 0]); }); if (fit === 'delantal') S.grid(lea('#8d7a5e'), 14, 14, (u, v) => { const a = FRONT + (u * 2 - 1) * .85, y = hip - 12 + v * (B.thigh * .82 + 12); return pt(a, y, 1.05 + .05 * v, sk, null); }); else if (!mail) S.grid(acc, 60, 2, (u, v) => { const a = u * TAU - FRONT, y = end - 6 + v * 7; return pt(a, y, 1.015 * sf(7, .05)(a, (y - hip + 12) / (end - hip + 12)), sk, null); }, { closed: true }); }
    }
  });

  // ----- Espalda -----
  if (base.back !== 'nada') {
    const away = facing(0) < 0, zb = -B.depth - 3, bk = base.back;
    part('espalda', U3(0, neck + T * .5, zb)[2], away ? 10 : -10, (S) => {
      if (bk === 'alas' || bk === 'alasPlumas') { for (const k of [-1, 1]) wing(S, [k * 9, neck + T * .28, zb + 3], k, Math.min(195, B.shoulder * 2.9 + 40), { skin: bk === 'alas' ? shade(base.accent, -.1) : base.accent, bone: shade(base.skin, -.25), feathers: bk === 'alasPlumas', tatter: bk === 'alas' ? .12 : 0 }); return; }
      if (bk.startsWith('capa')) {
        const y0 = neck + 1, y1 = -foot - B.shin * (bk === 'capaRota' ? .22 : .16), w = B.shoulder, m = cloth(base.accent, { k: .28 });
        S.grid(m, 56, 34, (u, v) => { const e = u * 2 - 1, th = e * (1.42 - v * .5), W = w * (.98 + v * .5), torn = bk === 'capaRota' ? noise(u * 13, 5, 1) * 46 + noise(u * 40, 2, 1) * 16 : noise(u * 7, 5, 1) * 6, y = y0 + 6 * Math.cos(th * 1.1) * (1 - v) - 5 * (1 - v) + v * (y1 - y0 - torn), f = v * v * .6 + v * .4; return [Math.sin(th) * W, y, zb * .5 - Math.cos(th) * (B.depth * .55 + 14 * f + 10 * v) + Math.sin(u * 27 + 1) * 5.2 * f + Math.sin(u * 51) * 1.8 * f + (Math.abs(e) > .8 ? 2 : 0)]; }, { uv: (u, v) => [u * 90, v * 200] });
        if (bk === 'capaPiel') { const fm = mat(shade(base.boots, .2), 'pelaje'); for (let i = 0; i < 210; i++) { const a = -Math.PI + (hash(i) * 1.1 - .05) * Math.PI, r = hash(i + 200), p = [Math.cos(a) * w * (.75 + r * .42), neck - 3 + r * 13, Math.sin(a) * (B.depth * .8 + r * 9) - 3]; lock(S, fm, p, add(p, [Math.cos(a) * 9, 15 + 9 * hash(i + 77), Math.sin(a) * 9]), 3.8); } }
        else S.sweep(mat(shade(base.accent, -.15), 'tela'), Array.from({ length: 15 }, (_, i) => { const a = -Math.PI - .15 + i / 14 * (Math.PI + .3); return [Math.cos(a) * w * .84, neck + 3 - Math.sin(-a) * 3, Math.sin(a) * B.depth * .95 - 2, 6.4]; }), { seg: 10, k: 1 });
        return;
      }
      if (bk === 'carcaj') { const a = [-13, neck + T * .82, zb - 6], b = [17, neck + 4, zb - 9], d = norm(sub(b, a)); S.sweep(lea(base.boots), [[...a, 7.5], [...mix(a, b, .5), 8.5], [...b, 9]], { cap: [1, 0] }); S.sweep(trim, [[...add(b, d, -4), 9.4], [...b, 9.6]], { cap: [0, 0], k: 1 }); for (let i = 0; i < 7; i++) { const p = add(b, [(hash(i) - .5) * 11, 0, (hash(i + 5) - .5) * 9]), e = add(p, d, 17 + hash(i + 2) * 7); S.sweep(mat(WOOD, 'madera'), [[...p, .9], [...e, .9]], { seg: 6, k: 1 }); for (const V of [[1, 0, 0], [0, 0, 1]]) S.blade(mat(i % 2 ? base.accent : '#d8d2c4', 'plumas'), e, d, V, [[-9, -.4, .4, .2], [-7, -3.4, 3.4, .4], [0, -3, 3, .4], [2, -.6, .6, .1]]); } return; }
      if (bk === 'espadon') { const a = [B.shoulder * .75, neck - 16, zb - 5], b = [-B.shoulder * .7, hip + 42, zb - 7]; sword(S, a, norm(sub(b, a)), norm(cross(norm(sub(b, a)), [0, 0, 1])), 118, 8, mat(STEEL, 'metal'), trim, strap); return; }
      const y0 = neck + 12, w = B.shoulder * .62; S.ball(lea(base.accent), [0, y0 + T * .3, zb - 11], [w, T * .36, 15], { sh: (d) => [Math.sign(d[0]) * Math.abs(d[0]) ** .6 * w, Math.sign(d[1]) * Math.abs(d[1]) ** .7 * T * .36, d[2] * 15] }); S.sweep(cloth(shade(base.bottom, .1)), [[-w * 1.1, y0 - 7, zb - 9, 8.5], [w * 1.1, y0 - 7, zb - 9, 8.5]], { ref: [0, 0, 1] }); for (const d of [-1, 1]) S.sweep(strap, [[d * w * .5, y0 - 16, zb - 9, 2.6, 1.6], [d * w * .5, y0 + 4, zb - 27, 2.6, 1.6], [d * w * .5, y0 + T * .55, zb - 25, 2.6, 1.6]]);
    }, up);
  }

  // ----- Cabeza -----
  const hs = pose ? rigid([0, neck, 0], pose.head[0], pose.head[1], up) : up;
  head({ torsoZ: U3(0, neck + T / 2, 0)[2], base, part: (a, b, c, d) => part(a, b, c, d, hs), P: (...p) => P(...hs(p)), R, headY, neck, facing, skin, hairM, met, metD, trim, strap, acc, dark, bones, furM, L, feral, B, top });

  // ----- Armas -----
  const size = Math.max(.7, Math.min(1.35, .4 + L / 24));
  // Un arma creada en la Armería sustituye a la que hubiera en esa mano.
  // Lo que se lleva en la mano: se mide su punta y se dibuja también de perfil para poder girarlo en 3D.
  const gripped = (id, s, z, bias, draw, flat) => {
    let far = null; part(id, z, bias, (S) => { draw(S); let best = 0; for (let i = 0; i < S.P.length; i += 3) { const v = [S.P[i] - hand[s][0], S.P[i + 1] - hand[s][1], S.P[i + 2] - hand[s][2]], d = Math.hypot(...v); if (d > best) { best = d; far = v; } } });
    J['mano' + s] = hand[s]; tips['mano' + s] = flat || !far ? [0, 14, 0] : far; if (flat || !far) return;
    const bow = /^arco/.test((s === 'D' ? base.forged?.species : base.forgedOff?.species) ?? (s === 'D' ? base.item : '')); if (bow) far = tips['mano' + s] = [far[0], -Math.abs(far[1]), far[2]];
    const A = norm(far), e0 = bow ? [(s === 'D' ? -.5 : .5), 0, .86] : cross(A, [0, 0, 1]), dot = A[0] * e0[0] + A[1] * e0[1] + A[2] * e0[2], E = norm(add(e0, A, -dot)), N = cross(A, E), Ct = transpose(kit.C), A2 = vec3(Ct, 0, -1, 0), E2 = vec3(Ct, 1, 0, 0), N2 = cross(A2, E2);
    const turn = (x, y, z) => { const a = x * A[0] + y * A[1] + z * A[2], b = x * E[0] + y * E[1] + z * E[2], c = x * N[0] + y * N[1] + z * N[2]; return [a * A2[0] + b * E2[0] + c * N2[0], a * A2[1] + b * E2[1] + c * N2[1], a * A2[2] + b * E2[2] + c * N2[2]]; }, h = hand[s];
    const before = kit.parts.length; part(id, 0, 0, draw, { apply(S) { for (let i = 0; i < S.P.length; i += 3) { const p = turn(S.P[i] - h[0], S.P[i + 1] - h[1], S.P[i + 2] - h[2]), n = turn(S.N[i], S.N[i + 1], S.N[i + 2]); for (let j = 0; j < 3; j++) { S.P[i + j] = h[j] + p[j]; S.N[i + j] = n[j]; } } } });
    if (kit.parts.length > before) { const alt = kit.parts.pop(), own = kit.parts.find((p) => p.id === id); if (own) { own.alt = { canvas: alt.canvas, x: alt.x, y: alt.y, w: alt.w, h: alt.h }; edges['mano' + s] = E; } }
  }, edges = {};
  for (const s of ['D', 'I']) { J['mano' + s] = hand[s]; tips['mano' + s] = [0, 14, 0]; }
  if (base.forged) gripped('objeto', 'D', P(...add(hand.D, [-8, 10, 14]))[2], 2, (S) => carry(S, base, base.forged, hand.D, size, -1));
  else if (base.item !== 'nada') { const c = P(...add(hand.D, [-8, 10, 14])); const reach = { hachaDoble: 108, mandoble: 137, espadaMaldita: 127, martillo: 94, hacha: 90, espada: 95, katana: 105, maza: 88 }[base.item] ?? 0, ws = Math.min(Math.max(.75, Math.min(1.4, .45 + L / 22)), reach ? (14 - hand.D[1]) / (reach * .72) : 9); // que no se hunda en el suelo
    gripped('objeto', 'D', c[2], 2, (S) => { weapon(S, base, hand.D, { trim, strap, floor: -hand.D[1] / ws }); for (let i = 0; i < S.P.length; i++) S.P[i] = hand.D[i % 3] + (S.P[i] - hand.D[i % 3]) * ws; }); }
  if (base.forgedOff) { const sh = isShield(base.forgedOff.species); gripped('escudo', 'I', P(hand.I[0] + 12, hand.I[1] - 10, sh ? 14 : 0)[2], sh ? 8 : 5, (S) => carry(S, base, base.forgedOff, hand.I, size, 1), sh); }
  else if (base.offhand !== 'nada') { const o = base.offhand, sh = o.startsWith('escudo'); gripped('escudo', 'I', P(hand.I[0] + 12, hand.I[1] - 10, sh ? 14 : 0)[2], sh ? 8 : 5, (S) => offhand(S, base, hand.I, { trim, met, strap }), o !== 'daga'); }

  J.torso = up(J.torso); tips.torso = up.rot(tips.torso); J.cabeza = hs(J.cabeza); tips.cabeza = hs.rot(tips.cabeza);
  const thickness = { cadera: B.hips * 1.3, torso: B.shoulder * .8, cabeza: R }; for (const id in J) thickness[id] ??= L * 1.1;
  const slots = { peloTrasero: P(...hs([0, headY, -R]))[2], espalda: U3(0, neck + T * .5, -B.depth - 6)[2], objeto: P(...hand.D)[2] + 6, escudo: P(...hand.I)[2] + 8 };
  const joints = kit.joints(J, tips); for (const id in edges) joints[id].edge = vec3(kit.C, ...edges[id]); if (!edges.manoI) joints.manoI.stiff = true;
  return { parts: kit.parts, joints, thickness, slots, skirt: robe || fit === 'cazador' ? 2 : skirt ? 1 : 0 };
}

function sword(S, o, U, V, len, w, blade, guard, grip, { curved = 0, serrated } = {}) {
  const at = (d) => add(o, U, d); S.sweep(grip, [[...at(-len * .13 - 5), 2.6], [...at(6), 2.8]], { seg: 9, k: 3, sh: (a, t) => 1 + .1 * Math.sin(t * 60) }); S.ball(guard, at(-len * .13 - 8), 4.2);
  const g = w * 2.6; S.sweep(guard, [[...add(at(5), V, -g), 1.6], [...add(at(8), V, -g * .5), 2.6], [...at(8), 3.4], [...add(at(8), V, g * .5), 2.6], [...add(at(5), V, g), 1.6]], { seg: 9, k: 3, ref: [0, 0, 1] });
  const n = serrated ? 13 : 9, rows = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), tw = t < .82 ? w * (1 - t * .22) : w * .82 * (1 - (t - .82) / .18), c = curved * t * t * len * .16, e = serrated && i % 2 && t < .85 ? w * .4 : 0; return [9 + t * len, c - tw - e, c + tw + e, 2.1 * (1 - t * .5), c]; }); S.blade(blade, o, U, V, rows);
  if (!curved) for (const d of [-1, 1]) S.blade(mat('#5d6570', 'metal'), add(o, norm(cross(U, V)), d * 1.4), U, V, [[10, -1.1, 1.1, .9], [len * .62, -.6, .6, .8]]);
}
// Sujeta un arma creada: las largas y los objetos en vertical, las de filo hacia delante y los escudos de frente.
const UPRIGHT = new Set(['orbe', 'grimorio', 'abanico', 'talisman', 'calabaza', 'pocion', 'anillo', 'bastonMago', 'bastonNigro', 'cetro', 'varita', 'antorcha', 'cana', 'lanzaLarga', 'lanzaDragon', 'alabardaReal', 'guandao', 'tridenteMar', 'guadanaSombria', 'pala', 'azadon', 'horcaCampo', 'arcoLargo', 'arcoElfico']);
function carry(S, base, w, h, k, side) {
  const id = w.species, fight = base.stance === 'combate'; 
  if (isShield(id)) { const n = fight ? [.28, 0, .96] : norm([side * .62, 0, .78]); return holdWeapon(S, w, add(h, [side * 9, -10, 9]), [[0, -1, 0], [n[2], 0, -n[0]], n], k); }
  let A, B2, at = h; if (UPRIGHT.has(id)) { A = norm([side * .1, -.985, .12]); B2 = id.startsWith('arco') ? [side * .5, 0, .86] : [1, 0, 0]; if (['orbe', 'grimorio', 'calabaza', 'pocion', 'anillo', 'talisman'].includes(id)) { at = add(h, [0, id === 'orbe' ? -20 : -14, 9]); k *= .72; } else if (!id.startsWith('arco') && !['abanico', 'cetro', 'varita', 'antorcha', 'cana'].includes(id)) k *= 1.3; }
  else if (id === 'farolMano') { A = [0, -1, 0]; B2 = [1, 0, 0]; at = add(h, [0, 44, 2]); k *= .8; }
  else { A = norm(fight ? [side * .46, .48, .74] : base.stance === 'heroica' ? [side * .5, .78, .38] : [side * .45, .72, .53]); B2 = cross(A, [0, 0, 1]); if (id === 'flauta' || id === 'bo') { A = norm([side * .5, -.8, .3]); B2 = [1, 0, 0]; } }
  B2 = norm(add(B2, A, -(A[0] * B2[0] + A[1] * B2[1] + A[2] * B2[2])));
  // Que la punta no se hunda en el suelo.
  const probe = new Sculpt(); holdWeapon(probe, w, [0, 0, 0], [A, B2, cross(A, B2)], 1); let low = 1; for (let i = 1; i < probe.P.length; i += 3) low = Math.max(low, probe.P[i]); k = Math.min(k, (-4 - at[1]) / low);
  holdWeapon(S, w, at, [A, B2, cross(A, B2)], k);
}
function weapon(S, base, h, { trim, strap, floor }) {
  const it = base.item, steel = mat('#aab3bf', 'metal'), iron = mat('#6c737e', 'metal'), wood = mat(WOOD, 'madera'), glow = mat(base.accent, 'luz');
  const U = norm(base.stance === 'combate' ? [-.46, .48, .74] : base.stance === 'heroica' ? [-.5, .78, .38] : [-.45, .72, .53]), V = norm(cross(U, [0, 0, 1])), W = norm(cross(U, V)), Q = (d, v = 0, w = 0) => add(add(add(h, U, d), V, v), W, w);
  if (it === 'espada') return sword(S, h, U, V, 86, 6, steel, trim, strap); if (it === 'daga') return sword(S, h, U, V, 40, 4.4, steel, trim, strap);
  if (it === 'mandoble') return sword(S, h, U, V, 128, 9, steel, trim, strap); if (it === 'espadaMaldita') { sword(S, h, U, V, 118, 9.5, mat('#3a3d48', 'metal'), trim, strap, { serrated: true }); for (const d of [-1, 1]) for (let i = 0; i < 6; i++) S.ball(glow, Q(24 + i * 14, 0, d * 1.7), [1.5, 4, 1.2], { rot: [V, U, W], seg: 8, rows: 6 }); return; }
  if (it === 'katana') return sword(S, h, U, V, 96, 3.6, steel, trim, strap, { curved: 1 });
  const haft = (a, b, r = 2.7) => S.sweep(wood, [[...Q(a), r], [...Q((a + b) / 2), r], [...Q(b), r]], { seg: 9 });
  const axe = (o, s, k, m) => S.blade(m, o, V, U, Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [k * t * 32 * s, (-7 - 17 * t ** 1.8) * s, (7 + 21 * t ** 1.6) * s, 2.8 * (1 - t) + .15, 0]; }).concat([[k * 35 * s, -12 * s, 14 * s, .1, 0]]));
  if (it === 'hacha') { haft(-26, 78); axe(Q(64), 1, 1, steel); S.spike(iron, Q(64), Q(64, -20), 4.4); S.ball(iron, Q(64), [5, 5, 5]); S.spike(iron, Q(76), Q(90), 2.8); return; }
  if (it === 'hachaDoble') { haft(-40, 92, 3.2); for (const k of [-1, 1]) axe(Q(74), 1.15, k, steel); S.ball(trim, Q(74), 6.5); S.spike(iron, Q(88), Q(108), 3.4); for (const d of [-18, -6, 6]) S.sweep(strap, [[...Q(d), 3.7], [...Q(d + 8), 3.7]], { seg: 9, k: 1 }); return; }
  if (it === 'maza') { haft(-18, 54, 2.8); S.ball(iron, Q(66), 9); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = add([V[0] * Math.cos(a), V[1] * Math.cos(a), V[2] * Math.cos(a)], W, Math.sin(a)); S.blade(steel, Q(66), d, U, [[6, -11, 11, 1.6], [13, -9, 9, 1.4], [18, -2.5, 2.5, .3]]); } S.spike(iron, Q(74), Q(88), 4); return; }
  if (it === 'martillo') { haft(-36, 76, 3.2); S.sweep(iron, [[...Q(68, -21), 12.5, 11], [...Q(68, -15), 13, 11.5], [...Q(68, -11), 9.5, 9], [...Q(68, 11), 9.5, 9], [...Q(68, 15), 13, 11.5], [...Q(68, 21), 12.5, 11]], { ref: U, cap: [.15, .15], seg: 8, k: 2 }); for (const v of [-13, 13]) S.sweep(trim, [[...Q(68, v - 1.5), 13.6, 12], [...Q(68, v + 1.5), 13.6, 12]], { ref: U, cap: [.1, .1], seg: 8, k: 1 }); S.spike(iron, Q(78), Q(94), 4); return; }
  if (it === 'arco') { const c = add(h, [0, 0, 3]), F = (a, z) => [c[0] - 3, c[1] + a, c[2] + z], m = mat(shade(WOOD, -.1), 'madera', { spec: .3 }); S.sweep(m, [[...F(-88, -20), 1.2], [...F(-78, -14), 2], [...F(-48, 6), 3], [...F(0, 2), 3.6], [...F(48, 6), 3], [...F(78, -14), 2], [...F(88, -20), 1.2]], { ref: [1, 0, 0] }); S.sweep(strap, [[...F(-9, 3), 4.2], [...F(9, 3), 4.2]]); S.sweep(mat('#d8d2c4', 'liso'), [[...F(-86, -19), .5], [...F(86, -19), .5]], { seg: 5, k: 1 }); return; }
  // Armas de asta: apoyadas en el suelo y con la punta hacia arriba.
  const A = norm([-.1, -.985, .12]), B2 = norm(cross(A, [0, 0, 1])), D2 = norm(cross(A, B2)), q = (d, v = 0, w = 0) => add(add(add(h, A, d), B2, v), D2, w), low = -(floor - 6), pole = (b, r = 2.6, m = wood) => S.sweep(m, [[...q(low), r], [...q(0), r], [...q(b), r]], { seg: 9 });
  if (it === 'lanza') { pole(118); S.sweep(trim, [[...q(104), 3.6], [...q(118), 3]], { k: 1 }); S.blade(steel, q(0), A, B2, [[116, -2, 2, 2], [124, -8, 8, 2.4], [134, -6.6, 6.6, 2], [160, -.2, .2, .2]]); for (const k of [-1, 1]) S.spike(steel, q(120, 0), q(128, k * 15), 2.4); return; }
  if (it === 'alabarda') { pole(112); S.blade(steel, q(100), B2, A, Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [t * 30, -8 - 14 * t ** 2, 8 + 18 * t ** 1.5, 2.5 * (1 - t) + .15, 0]; })); S.spike(iron, q(100), q(104, -26), 4); S.blade(steel, q(0), A, B2, [[110, -3, 3, 2], [122, -4.5, 4.5, 1.8], [150, -.2, .2, .2]]); return; }
  if (it === 'guadana') { pole(112, 2.9, mat('#3b3130', 'madera')); S.blade(steel, q(110), B2, A, Array.from({ length: 11 }, (_, i) => { const t = i / 10, b = -34 * t * t; return [-6 + t * 94, b - 1 - 13 * (1 - t) ** .7, b + 3 + 1.5 * (1 - t), 1.8 * (1 - t * .8), b + 1]; })); S.ball(iron, q(110), [5, 7, 5]); S.sweep(strap, [[...q(-12), 3.5], [...q(12), 3.5]], { seg: 9, k: 2 }); return; }
  if (it === 'horca') { pole(96); S.sweep(iron, [[...q(98, -13), 2], [...q(95), 2.6], [...q(98, 13), 2]], { ref: [0, 0, 1] }); for (const v of [-13, -4.5, 4.5, 13]) S.spike(iron, q(97, v), q(136, v * 1.05), 2); return; }
  if (it === 'azada') { pole(100); S.blade(iron, q(98), D2, B2, [[-2, -5, 5, 2], [12, -9, 9, 1.4], [30, -11, 11, .3]]); return; }
  if (it === 'tridente') { pole(104, 2.8, iron); S.sweep(iron, [[...q(120, -16), 2], [...q(106, -12), 3], [...q(103), 3.8], [...q(106, 12), 3], [...q(120, 16), 2]], { ref: [0, 0, 1] }); for (const v of [-16, 0, 16]) S.blade(iron, q(0, v), A, B2, [[104, -1.6, 1.6, 1.6], [138, -1.8, 1.8, 1.5], [142, -5.5, 5.5, 1.2], [160, -.2, .2, .2]]); return; }
  // Bastones
  const skull = it === 'bastonCraneo', c = q(skull ? 118 : 122); S.sweep(wood, [[...q(low), 2.6], [...q(-30, 1), 3], [...q(30, -1.5), 3], [...q(80, 1.5), 3.4], [...q(106), 4.2]], { seg: 9, sh: (a, t) => 1 + .08 * Math.sin(t * 30 + a * 2) });
  if (skull) { const m = mat('#cfc4a6', 'hueso'); S.ball(m, c, [9.5, 11, 11], { sh: (d) => 1 - (d[1] > .1 ? .22 * d[1] : 0) }); S.ball(m, add(c, [0, 9, 3]), [6, 5, 6]); for (const k of [-1, 1]) { S.ball(mat(DARK, 'liso'), add(c, [k * 3.8, 0, 8]), [2.8, 3.2, 2.6]); S.ball(glow, add(c, [k * 3.8, 0, 9.6]), 1.5); horns(S, 'demonio', k, add(c, [k * 6, -6, 0]), 9); } return; }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4, e = [Math.cos(a), Math.sin(a)]; S.horn(wood, [[...q(102, e[0] * 2, e[1] * 2), 2.8], [...q(114, e[0] * 12, e[1] * 12), 2.4], [...q(130, e[0] * 11, e[1] * 11), 1.7], [...q(142, e[0] * 3, e[1] * 3), .4]]); } S.ball(glow, q(124), [7.5, 9.5, 7.5], { flat: true, seg: 7, rows: 5 });
}
function offhand(S, base, h, { trim, met, strap }) {
  const o = base.offhand, k = 1;
  if (o.startsWith('escudo')) {
    const n = base.stance === 'combate' ? [.28, 0, .96] : norm([.62, 0, .78]), u = [n[2], 0, -n[0]], c = [h[0] + 9, h[1] - 22, h[2] + 7], face = o === 'escudo' ? mat(WOOD, 'madera') : mat(shade(base.accent, -.1), 'metal', { spec: .6, k: .4 }), at = (x, y, d) => add(add(add(c, u, x), [0, 1, 0], y), n, d);
    if (o === 'escudo') { const D = (r) => 8 - r * r * 7, r0 = 31; for (const s of [0, 1]) S.grid(s ? mat(shade(WOOD, -.3), 'madera') : face, 40, 8, (a, r) => { const q = a * TAU; return at(Math.cos(q) * r * r0, Math.sin(q) * r * r0, D(r) - s * 2.5); }, { closed: true, uv: (a, r) => [Math.cos(a * TAU) * r * 26, Math.sin(a * TAU) * r * 40] }); S.sweep(met, Array.from({ length: 33 }, (_, i) => { const q = i / 32 * TAU; return [...at(Math.cos(q) * r0, Math.sin(q) * r0, 0), 2.4]; }), { seg: 8, k: 1, cap: [0, 0] }); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; S.sweep(met, [[...at(Math.cos(q) * 8, Math.sin(q) * 8, 8.2), 2, 1], [...at(Math.cos(q) * r0, Math.sin(q) * r0, 1.4), 2, 1]], { seg: 6, k: 3 }); } S.ball(met, at(0, 0, 8), [9, 9, 7]); S.spike(met, at(0, 0, 12), at(0, 0, 24), 4); return; }
    const hw = (v) => (v < .3 ? 27 + 3 * Math.sin(v * 5) : 30 * Math.sqrt(Math.max(0, 1 - ((v - .3) / .7) ** 2.1))), H = 104, y0 = -44, dep = (e) => 11 * (1 - e * e), pt = (e, v, d = 0) => at(e * hw(v), y0 + v * H - (v < .02 ? 5 * (1 - e * e) : 0), dep(e) - 5 + d); for (const s of [0, 1]) S.grid(s ? strap : face, 20, 22, (a, v) => pt(a * 2 - 1, v, -s * 2.4));
    const rim = []; for (let i = 0; i <= 16; i++) rim.push([...pt(-1, i / 16), 2.4]); for (let i = 15; i >= 0; i--) rim.push([...pt(1, i / 16), 2.4]); for (let i = 1; i <= 6; i++) rim.push([...pt(1 - i / 3, 0), 2.4]); S.sweep(trim, rim, { seg: 8, k: 1, cap: [0, 0] });
    if (o === 'escudoPuas') { for (const [e, v] of [[0, .3], [-.55, .18], [.55, .18], [-.45, .5], [.45, .5], [0, .7]]) S.spike(met, pt(e, v), pt(e, v, 15), 4.4); S.ball(mat(base.eyes, 'luz'), pt(0, .3, 2), 3); } else { const m = mat(shade(base.accent, .55), 'metal', { k: .15 }); S.grid(m, 2, 18, (a, v) => pt((a - .5) * .28, .06 + v * .8, 1.6)); S.grid(m, 18, 2, (a, v) => pt((a - .5) * 1.7, .3 + (v - .5) * .075, 1.6)); S.ball(trim, pt(0, .3, 2), [6, 6, 4]); }
    return;
  }
  const c = [h[0], h[1], h[2]];
  if (o === 'daga') return sword(S, c, norm([.3, .8, .52]), norm(cross(norm([.3, .8, .52]), [0, 0, 1])), 40, 4.4, mat('#aab3bf', 'metal'), trim, strap);
  if (o === 'libro') { const X = norm([.8, 0, -.5]), N = norm([.5, -.25, .8]), Y = norm(cross(N, X)), rot = [X, Y, N], bk = [c[0] + 8, c[1] - 6, c[2] + 12], box = (w, hh, d) => (v) => [Math.sign(v[0]) * Math.abs(v[0]) ** .18 * w, Math.sign(v[1]) * Math.abs(v[1]) ** .18 * hh, Math.sign(v[2]) * Math.abs(v[2]) ** .18 * d]; S.ball(mat('#cdbf9b', 'hueso'), bk, 1, { rot, sh: box(13, 17, 4.6) }); for (const d of [-1, 1]) S.ball(mat(shade(base.accent, -.3), 'cuero'), add(bk, N, d * 5), 1, { rot, sh: box(14.5, 18.5, 1.3) }); S.ball(mat(base.accent, 'luz'), add(bk, N, 6.6), [4.5, 6, 1.2], { rot }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.ball(trim, add(add(add(bk, N, 5.6), X, a * 12), Y, b * 16), 2.6); return; }
  if (o === 'llama') { const m = mat(base.accent, 'luz'), core = mat(shade(base.accent, .6), 'luz'); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = 6 + 3 * hash(i); S.horn(m, [[c[0] + Math.cos(a) * r, c[1] - 6, c[2] + 6 + Math.sin(a) * r, 5], [c[0] + Math.cos(a) * r * 1.4, c[1] - 20 - 6 * hash(i + 4), c[2] + 6 + Math.sin(a) * r * 1.4, 4], [c[0] + Math.cos(a + 1) * r * .6, c[1] - 34 - 18 * hash(i + 9), c[2] + 6 + Math.sin(a + 1) * r * .6, .3]]); } S.ball(core, [c[0], c[1] - 13, c[2] + 13], [6, 9, 5]); return; }
  if (o === 'cubo') { const y = c[1] + 12; S.sweep(mat(WOOD, 'madera'), [[c[0], y + 4, c[2], 14], [c[0], y + 32, c[2], 11]], { cap: [0, .1] }); for (const d of [8, 26]) S.sweep(met, [[c[0], y + d, c[2], 14.6 - d * .1], [c[0], y + d + 3, c[2], 14.4 - d * .1]], { cap: [0, 0], k: 1 }); S.ball(mat('#3f5f70', 'liso'), [c[0], y + 6, c[2]], [13, 1, 13]); S.sweep(met, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [c[0] + Math.cos(a) * 14, y + 6 - Math.sin(a) * 15, c[2], 1.2]; }), { seg: 6, k: 1 }); return; }
  const y = c[1] + 14; S.sweep(met, [[c[0], c[1], c[2], 1.2], [c[0], y, c[2], 1.2]], { seg: 6, k: 1 }); S.sweep(met, [[c[0], y, c[2], 2], [c[0], y + 6, c[2], 10]], { cap: [0, 0], seg: 8 }); S.sweep(mat('#ffb347', 'luz'), [[c[0], y + 8, c[2], 6.5], [c[0], y + 26, c[2], 6.5]], { seg: 8 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .8; S.sweep(met, [[c[0] + Math.cos(a) * 9, y + 5, c[2] + Math.sin(a) * 9, 1.3], [c[0] + Math.cos(a) * 9, y + 30, c[2] + Math.sin(a) * 9, 1.3]], { seg: 6, k: 1 }); } S.sweep(met, [[c[0], y + 29, c[2], 10.5], [c[0], y + 33, c[2], 9]], { seg: 8, k: 1 });
}

// Rasgos del rostro: mandíbula, cejas, ancho y largo de nariz, mejillas hundidas, arrugas, labios.
const FACE = { normal: [.5, 1, 1, 1, .35, .1, 1], joven: [.1, .5, .85, .75, 0, 0, 1], maduro: [.55, 1.1, 1.1, 1.1, .6, 1, .85], curtido: [.85, 1.3, 1.15, 1.05, .6, .5, .9], demacrado: [.3, 1.2, .8, 1, 1.6, .7, .7], bruto: [1.25, 1.75, 1.65, .8, .3, .4, 1.35] };
function faceOf(b) {
  const k = b.face !== 'auto' ? b.face : ['nino', 'chibi', 'mini'].includes(b.body) ? 'joven' : b.mouth === 'colmillos' || b.body === 'gigante' ? 'bruto' : b.mouth === 'dientes' || b.eyeStyle === 'cuencas' ? 'demacrado' : b.beard === 'larga' ? 'maduro' : 'normal';
  const [jaw, brow, nw, nl, gaunt, wr, lip] = FACE[k] ?? FACE.normal, f = female(b); return { k, jaw: jaw * (f ? .3 : 1), brow: brow * (f ? .5 : 1), nw: nw * (f ? .8 : 1), nl: nl * (f ? .85 : 1), gaunt: gaunt * (f ? .6 : 1), wr: wr * (f ? .6 : 1), lip: lip * (f ? 1.3 : 1) };
}
const blend = (a, b) => hexOf(mix(toRgb(a), toRgb(b[0]), b[1]).map(Math.round));

function head({ torsoZ, base, part, P, R, headY, facing, skin, hairM, met, trim, strap, acc, bones, furM, L, neck, B, feral, top }) {
  const g = base.headgear, helm = ['yelmo', 'cornudo', 'granYelmo'].includes(g), hood = g === 'capucha', half = ['casco', 'alado', 'kabuto'].includes(g), covered = helm || hood || half || ['sombrero', 'paja', 'panuelo', 'craneo', 'ala'].includes(g), snout = base.snout === 'nada' ? null : base.snout === 'hocico' ? (g === 'cuernos' ? 'toro' : 'lobo') : base.snout, skull = bones || base.hide === 'hueso', c = [0, headY, 1], back = g === 'cuernos' || g === 'cornudo';
  const hair = bones || skull && base.hair === 'calvo' || hood || helm ? 'calvo' : base.hair, glowEyes = base.eyeStyle === 'brillantes' || base.eyeStyle === 'cuencas' || skull || helm && ['brillantes', 'cuencas'].includes(base.eyeStyle), eyeM = mat(base.eyes, 'luz'), gl = (S, r) => (hood ? hideMat(base, shade(base.skin, -.45)) : skin);
  const Q = faceOf(base), plain = !skull && !snout;
  const face = (d) => { // cráneo con cejas, cuencas, nariz, pómulos, labios y mentón
    const [x, y, z] = d, f = Math.max(0, z), low = Math.max(0, y), ax = Math.abs(x); let X = x * R * .8 * (1 - .3 * low ** 1.5 + (plain ? Q.jaw * .17 * gauss(y, .64, .2) : 0)), Y = y * R * 1.12, Z = (plain && z > 0 ? z ** .8 * .97 : z) * R * (.96 - .1 * f) * (1 - (z < 0 ? .22 * low : 0)), out = 0;
    if (f > 0) {
      if (skull) out = -.27 * gauss(ax, .34, .17) * gauss(y, .06, .17) - .24 * gauss(ax, 0, .09) * gauss(y, .34, .1) + .07 * gauss(y, -.16, .1) + .06 * gauss(ax, .5, .16) * gauss(y, .3, .14) - .08 * gauss(ax, .55, .2) * gauss(y, .6, .14) + (y > .5 && y < .78 ? .02 * Math.cos(x * 60) : 0);
      else if (plain) {
        const np = y < .3 ? sstep(-.12, .3, y) : gauss(y, .3, .055);
        out = .065 * Q.brow * gauss(y, -.14, .075) * gauss(ax, .27, .25) - .1 * gauss(ax, .33, .15) * gauss(y, .045, .1) + .065 * gauss(ax, 0, .075) * gauss(y, .03, .14) + .21 * Q.nl * gauss(ax, 0, (.075 + .035 * sstep(0, .3, y)) * Q.nw) * np + .085 * gauss(ax, .12 * Q.nw, .045 * Q.nw) * gauss(y, .315, .05)
          + .055 * gauss(ax, .5, .15) * gauss(y, .22, .1) - (.02 + .05 * Q.gaunt) * gauss(ax, .47, .13) * gauss(y, .5, .14) - (.01 + .03 * Q.wr) * gauss(ax, .15 + (y - .33) * .5, .028) * sstep(.3, .38, y) * sstep(.68, .58, y)
          + .04 * gauss(ax, 0, .3) * gauss(y, .55, .15) + .014 * Q.lip * gauss(y, .525, .03) * gauss(ax, 0, .15) + .018 * Q.lip * gauss(y, .6, .036) * gauss(ax, 0, .13) - .04 * gauss(y, .56, .014) * gauss(ax, 0, .19) - .035 * gauss(y, .68, .03) * gauss(ax, 0, .15) + (.06 + .05 * Q.jaw) * gauss(y, .83, .1) * gauss(ax, 0, .2)
          - .03 * gauss(ax, .74, .12) * gauss(y, -.15, .2) + Q.wr * .009 * Math.cos(y * 70) * gauss(y, -.38, .1) * gauss(ax, 0, .35) - .02 * Q.brow * gauss(ax, .05, .02) * gauss(y, -.12, .06);
      }
    }
    Z += out * R; return [X, Y, Z]; };
  const F = (x, y, k = 1) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), p = face([x, y, z]); return [c[0] + p[0] * k, c[1] + p[1] * k, c[2] + p[2] * k]; };
  const lon = (a) => { const l = Math.atan2(Math.cos(a), Math.sin(a)); return Math.abs(l); };
  if (['largo', 'coleta', 'melena', 'trenzas'].includes(hair)) {
    part('peloTrasero', facing(0) > .01 ? Math.min(torsoZ - 6, P(0, headY + R * .6, -R * .7)[2]) : P(0, headY + R * .6, -R * .7)[2], hair !== 'coleta' && facing(0) < 0 && !covered ? 28 : 0, (S) => {
      const n = hair === 'melena' ? 46 : 38, len = hair === 'melena' ? 2.3 : 2.75;
      if (hair === 'coleta') { const a = [0, headY - R * .55, -R * .9]; S.ball(trim, a, [4, 4, 4]); for (let i = 0; i < 7; i++) { const e = (hash(i) - .5) * 9; lock(S, hairM, add(a, [e * .4, 0, 0]), [e * 1.6, headY + R * (1.8 + hash(i + 3) * .8), -R * 1.35], 4.6, [e, -4, -R * .55]); } return; }
      if (hair === 'trenzas') { for (const k of [-1, 1]) for (let i = 0; i < 7; i++) S.ball(hairM, [k * R * (.72 + .02 * i), headY + R * (.45 + i * .3), -R * .1 + (i % 2 ? 1.5 : -1.5)], [4.4 - i * .25, 5, 4.2 - i * .25]); }
      for (let i = 0; i < n; i++) { const a = -FRONT + (i / (n - 1) - .5) * 3.7, e = [Math.cos(a), Math.sin(a)], l = R * len * (.82 + .3 * hash(i)), w = hair === 'melena' ? 1.5 : 1.12; lock(S, hairM, [e[0] * R * .8, headY - R * .35, e[1] * R * .85], [e[0] * R * w + (hash(i + 8) - .5) * 9, headY - R * .35 + l, Math.min(-2, e[1] * R * w) - 4], R * .19, [e[0] * R * .28, 0, e[1] * R * .28]); }
    });
  }
  part('cabeza', P(...c)[2], 25, (S) => {
    if (!helm) {
      const m = gl(); S.ball(m, c, 1, { sh: face, seg: plain ? 116 : 64, rows: plain ? 88 : 48 });
      if (snout) beastHead(S, base, snout, c, R, { skin: m, eyeM, open: base.mouth !== 'normal' });
      else {
        for (const k of [-1, 1]) {
          const e = F(k * .33, .05), big = base.eyeStyle === 'grandes' ? 1.25 : 1;
          if (glowEyes || skull) { S.ball(mat(DARK, 'liso', { spec: .1 }), add(e, [0, 0, -R * .035]), skull ? [R * .2, R * .185, R * .11] : [R * .17, R * .12, R * .1]); S.ball(eyeM, add(e, [0, 0, R * .05]), skull ? R * .055 : [R * .105, R * .042, R * .04]); }
          else { S.ball(mat(base.eyeStyle === 'puntos' ? DARK : '#cfc8bb', 'liso', { spec: .3 }), add(e, [0, 0, -R * .005]), [R * .125 * big, R * .062 * big, R * .07]); S.ball(mat(base.eyes, 'liso'), add(e, [0, 0, R * .035]), [R * .055 * big, R * .06 * big, R * .045]); S.ball(mat(DARK, 'liso', { spec: 1 }), add(e, [0, 0, R * .062]), [R * .027, R * .03, R * .025]); S.sweep(mat(DARK, 'liso', { spec: 0 }), [[...F(k * .17, .035, 1.03), R * .012], [...F(k * .33, -.015, 1.055), R * .024], [...F(k * .49, .03, 1.03), R * .012]], { seg: 6 }); }
          if (plain && !glowEyes) { const lid = hideMat(base, shade(hood ? shade(base.skin, -.45) : base.skin, -.1)); S.sweep(lid, [[...F(k * .16, .05, 1.0), R * .012], [...F(k * .25, -.02, 1.03), R * .032], [...F(k * .38, -.03, 1.035), R * .036], [...F(k * .52, .045, 1.0), R * .012]], { seg: 7, k: 3 }); S.sweep(lid, [[...F(k * .19, .085, 1.0), R * .01], [...F(k * .34, .118, 1.015), R * .02], [...F(k * .49, .075, 1.0), R * .01]], { seg: 6, k: 3 }); }
          if (!skull) S.sweep(hair === 'calvo' && !base.beard ? mat(shade(base.skin, -.5), 'pelo') : hairM, [[...F(k * .1, -.06, 1.03), R * .035], [...F(k * .3, -.16, 1.05), R * .045], [...F(k * .53, -.1, 1.03), R * .012]], { seg: 7 });
          if (!covered && !skull || g === 'corona' && !skull) { const er = add(c, [k * R * .8, R * .05, -R * .02]); if (base.ears === 'elfo') { const d = norm([k * .75, -.62, -.62]), q = (t, y = 0) => add(add(er, d, R * t), [0, y * R, 0]); S.sweep(skin, [[...q(-.1, .06), R * .07, R * .17], [...q(.25, .02), R * .07, R * .19], [...q(.65), R * .045, R * .11], [...q(1.1), .3, .3]], { ref: [k * .6, 0, .8], seg: 12 }); S.sweep(hideMat(base, shade(base.skin, -.32)), [[...add(q(.08, .03), [0, 0, R * .055]), R * .02, R * .07], [...add(q(.4, .01), [0, 0, R * .055]), R * .02, R * .085], [...add(q(.75), [0, 0, R * .035]), .2]], { ref: [k * .6, 0, .8], seg: 8 }); } else if (base.ears === 'gato') S.blade(hairM, add(c, [k * R * .5, -R * .8, 0]), norm([k * .4, -1, 0]), [1, 0, 0], [[0, -R * .34, R * .34, 3], [R * .8, -.4, .4, .3]], { flat: false }); else if (base.ears === 'normal' && !['largo', 'melena'].includes(hair)) S.ball(skin, er, [R * .08, R * .24, R * .15], { sh: (d) => 1 - .3 * gauss(d[2], .2, .3) * Math.abs(d[0]) }); }
        }
        if (skull) { for (let i = 0; i < 9; i++) for (const [y, d] of [[.585, 1], [.72, -1]]) S.ball(mat(TOOTH, 'hueso'), F((i / 8 - .5) * .62, y, 1.015), [R * .038, R * .075, R * .035], { seg: 8, rows: 6 }); S.ball(mat(DARK, 'liso', { spec: 0 }), F(0, .33, .97), [R * .08, R * .12, R * .06]); }
        else {
          const lipC = hideMat(base, blend(hood ? shade(base.skin, -.45) : base.skin, ['#7a2f2c', female(base) ? .5 : .24])), dkL = mat(shade(base.skin, -.75), 'liso', { spec: 0 });
          if (base.mouth === 'dientes') {
            S.ball(mat('#1d090c', 'liso', { spec: .2 }), F(0, .575, .95), [R * .3, R * .1, R * .1]); const arc = (y0, y1, z) => [-.31, -.17, 0, .17, .31].map((x, n) => [...F(x, [.55, y0, y1, y0, .55][n], z), R * (n % 4 ? .024 : .012)]);
            for (let i = 0; i < 9; i++) { const x = (i / 8 - .5) * .46, big = i === 1 || i === 7 ? 2 : .95, a = F(x, .49, 1.0), b = F(x * .92, .665, 1.0); a[2] += R * .02; b[2] += R * .02; S.spike(mat(TOOTH, 'hueso', { k: .15 }), a, add(a, [0, R * .1 * big, R * .03]), R * .036, { seg: 6 }); S.spike(mat(TOOTH, 'hueso', { k: .15 }), b, add(b, [0, -R * .085 * (i === 2 || i === 6 ? 1.7 : .85), R * .03]), R * .033, { seg: 6 }); }
            S.sweep(lipC, arc(.475, .48, 1.0), { seg: 7 }); S.sweep(lipC, arc(.67, .69, 1.0), { seg: 7 });
          } else { S.sweep(lipC, [[...F(-.21, .563, .985), R * .008], [...F(-.07, .537, .985), R * .024 * Q.lip], [...F(0, .543, .985), R * .022 * Q.lip], [...F(.07, .537, .985), R * .024 * Q.lip], [...F(.21, .563, .985), R * .008]], { seg: 8, k: 3 }); S.sweep(lipC, [[...F(-.18, .572, .985), R * .008], [...F(0, .594, .98), R * .034 * Q.lip], [...F(.18, .572, .985), R * .008]], { seg: 8 }); S.sweep(dkL, [[...F(-.22, .561, 1.0), R * .007], [...F(0, .564, 1.005), R * .012], [...F(.22, .561, 1.0), R * .007]], { seg: 5 }); }
          if (Q.k === 'curtido') { const m = hideMat(base, blend(shade(base.skin, .12), ['#a8443c', .35])); S.sweep(m, [[...F(.2, -.42, 1.0), R * .008], [...F(.27, -.22, 1.02), R * .017], [...F(.31, -.12, 1.03), R * .012]], { seg: 6 }); S.sweep(m, [[...F(.36, .16, 1.01), R * .012], [...F(.42, .34, 1.012), R * .017], [...F(.43, .52, 1.0), R * .006]], { seg: 6 }); }
          if (base.mouth === 'colmillos') for (const k of [-1, 1]) S.horn(mat(TOOTH, 'hueso'), [[...F(k * .24, .62, .98), R * .07], [...add(F(k * .28, .5, 1.02), [k * R * .05, 0, R * .1]), R * .055], [...add(F(k * .28, .3, 1), [k * R * .05, 0, R * .1]), .2]]); }
      }
      // Barba
      if (base.beard !== 'nada' && !snout) {
        S.ball(hairM, c, 1, { seg: 90, rows: 66, sh: (d) => { const p = face(d), a = Math.abs(Math.atan2(d[0], d[2])), line = a < .32 ? .425 : .425 + .16 * gauss(a, .62, .2) - Math.max(0, a - .75) * .85, lips = Math.hypot(a / .2, (d[1] - .567) / .062), q = sstep(0, 1, Math.min((d[1] - line) / .09, (1.5 - a) / .14, (lips - 1) / .6)), k = .9 + (q * (.145 + .02 * noise(d[0] * 16, d[1] * 7, 2))); return [p[0] * k, p[1] * k, p[2] * k]; } });
        if (base.beard !== 'larga') for (let i = 0; i < 90; i++) { const x = (hash(i) - .5) * 1.25, y = .7 + .26 * hash(i + 7), z2 = 1 - x * x - y * y; if (z2 < .02) continue; const a = F(x * .8, y * .95, 1.015); lock(S, hairM, a, add(a, [x * R * .05, R * (.13 + .1 * hash(i + 3)), R * .02]), R * .05); }
        if (base.beard === 'larga') for (let i = 0; i < 40; i++) { const x = (i / 39 - .5) * 1.25, a = F(x * .82, .64 + .12 * hash(i), 1.0); lock(S, hairM, a, [x * R * .42, headY + R * (2.15 - Math.abs(x) * 1.0 + hash(i + 2) * .25), R * (.95 - Math.abs(x) * .3)], R * .12, [x * R * .15, 0, R * .12]); } }
    } else S.sweep(mat('#15131a', 'malla'), [[0, headY + R * .3, 0, R * .66], [0, neck - 4, 0, L]], {});
    // Pelo: casquete con mechones; por debajo de la línea de nacimiento se hunde en la cabeza.
    if (hair !== 'calvo' && !half && !covered) {
      const long = ['largo', 'melena', 'coleta', 'trenzas', 'mono'].includes(hair), wild = hair === 'puntas' || hair === 'melena';
      if (hair === 'cresta') for (let i = 0; i < 26; i++) { const a = -.35 + i / 25 * 2.7, d = [0, -Math.cos(a - .5), -Math.sin(a - .5)], p = add(c, [(hash(i) - .5) * 5, d[1] * R * 1.05, d[2] * R * .92]); lock(S, hairM, p, add(p, [(hash(i + 4) - .5) * 5, d[1] * R * .75 - 2, d[2] * R * .75]), R * .15); }
      else {
        const parted = ['largo', 'melena', 'trenzas'].includes(hair), pulled = hair === 'coleta' || hair === 'mono', dirOf = (l, y) => { const q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.sin(l) * q, y, Math.cos(l) * q]; }, on = (d, k = 1) => add(c, face(norm(d)), k);
        const line = (a) => { const f = a < .55 ? -.55 + (parted ? .05 * a : .03 * Math.cos(a * 11)) : a < 1.15 ? -.55 + (a - .55) * (parted ? .35 : .75) : a < 1.45 ? (parted ? -.34 + (a - 1.15) * 1.7 : -.1 + (a - 1.15) * (pulled ? .9 : 1.1)) : pulled ? .17 : parted ? .7 : .23 + (a - 1.45) * .2; return f; };
        S.ball(hairM, c, 1, { seg: 84, rows: 60, sh: (d) => { const p = face(d), a = Math.abs(Math.atan2(d[0], d[2])), q = sstep(-.05, .06, line(a) - d[1]), k = .9 + q * (.165 + .02 * noise(d[0] * 9, d[1] * 2, d[2] * 9)); return [p[0] * k, p[1] * k, p[2] * k]; } });
        // Mechón peinado sobre el cráneo entre dos direcciones
        const comb = (a, b, w, k1 = 1.07, k2 = 1.07, bow = .06) => { const mid = norm(mix(a, b, .5)), side = norm(cross(mid, sub(b, a))); S.sweep(hairM, [0, .25, .5, .75, 1].map((t, n) => [...on(mix(a, b, t), k1 + (k2 - k1) * t + bow * Math.sin(t * Math.PI)), R * w * [.45, .95, 1, .8, .12][n], R * w * .42 * [.5, 1, 1, .8, .2][n]]), { seg: 8, k: 3, ref: side, cap: [1, 0] }); };
        if (parted || pulled) for (const k of [-1, 1]) for (let i = 0; i < 30; i++) { const t = i / 29, h = hash(i + (k > 0 ? 40 : 0)), ph = 1.0 - t * 1.95, a = [k * .05, -Math.cos(ph), Math.sin(ph)], b = pulled ? [k * (.3 - .24 * t), -.25 + .45 * (1 - t) * h, -1] : dirOf(k * (1.42 + t * 1.6), .12 + .35 * h + .25 * t); if (pulled && t < .55) { const q = dirOf(k * (.25 + t * 1.9), line(Math.min(1.4, .25 + t * 1.9)) - .02); comb(norm(q), norm(add([k * .75, -.35, -.5], [0, h * .3, 0])), .13, 1.03, 1.08); } comb(norm(a), norm(b), .15, 1.05, hair === 'melena' ? 1.2 + .16 * h : 1.1, .06 + (hair === 'melena' ? .06 * h : 0)); }
        else if (hair === 'rizado') for (let i = 0; i < 150; i++) { const l = i * 2.4, y = -.98 + (i / 150) * 1.3; if (y > line(Math.abs(Math.atan2(Math.sin(l), Math.cos(l))))) continue; S.ball(hairM, on(dirOf(l, y), 1.08), R * (.13 + .06 * hash(i)), { seg: 10, rows: 7 }); }
        else { for (let i = 0; i < 74; i++) { const l = (i / 74) * TAU + (hash(i) - .5) * .12, a = Math.abs(Math.atan2(Math.sin(l), Math.cos(l))), tw = .35 * (hash(i + 9) - .3); comb(dirOf(l + tw, -.96 + .3 * hash(i + 5) * (i % 2)), dirOf(l, line(a) + .02 + .06 * hash(i + 2)), .12, 1.08, 1.045); }
          if (wild) for (let i = 0; i < 70; i++) { const l = i * 2.4, y = -.97 + (i / 70) * .95; const a = Math.abs(Math.atan2(Math.sin(l), Math.cos(l))); if (y > line(a) - .06) continue; const d = dirOf(l, y), s0 = on(d, 1.02); lock(S, hairM, s0, add(s0, [d[0] * R * .42, d[1] * R * .34 - R * .06, d[2] * R * .42 - R * .1]), R * .13); } }
        if (hair === 'mono') { S.ball(hairM, [0, headY - R * .95, -R * .7], [R * .42, R * .38, R * .4], { sh: (d) => 1 + .06 * Math.sin(d[1] * 14 + d[0] * 6) }); S.sweep(trim, [[-R * .7, headY - R * 1.15, -R * .8, .9], [R * .7, headY - R * .75, -R * .6, .9]], { seg: 6, k: 1, ref: [0, 0, 1] }); }
        if (long && hair !== 'mono' && hair !== 'coleta') for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const h = hash(i + (k > 0 ? 20 : 0)), t = i / 6; lock(S, hairM, on(dirOf(k * (1.0 + t * .75), -.18 + .3 * h), 1.1), [k * R * (.86 + t * .22 + (hair === 'melena' ? .22 * h : 0)), headY + R * (1.2 + .55 * h + t * .5), R * (.5 - t * .75)], R * .11, [k * R * (.14 + .1 * h), 0, R * .05]); }
      }
    }
    headgear(S);
  });
  function headgear(S) {
    const M = g === 'granYelmo' || g === 'cornudo' ? mat(shade(base.outfit === 'placas' ? base.top : STEEL, -.1), 'metal') : met, slit = glowEyes ? eyeM : mat(DARK, 'liso', { spec: 0 });
    const dome = (m, r, o = {}) => S.ball(m, c, 1, { seg: 48, rows: 26, sh: (d) => { const p = [d[0] * R * .88 * r, d[1] * R * 1.18 * r, d[2] * R * 1.02 * r]; const k = o.f ? o.f(d) : 1; return [p[0] * k, p[1] * k, p[2] * k]; }, to: o.to ?? 1, from: 0 }), at = (a, y, r = 1) => { const rr = Math.sqrt(Math.max(0, 1 - y * y)); return add(c, [Math.cos(a) * rr * R * .88 * r, y * R * 1.18 * r, Math.sin(a) * rr * R * 1.02 * r]); }, arc = (m, a0, a1, y, r, w, w2 = w) => S.grid(m, 24, 4, (u, v) => at(a0 + (a1 - a0) * u, (typeof y === 'function' ? y(u) : y) + (v - .5) * w, r + .02 * (1 - (v * 2 - 1) ** 2)));
    if (g === 'cuernos') for (const k of [-1, 1]) horns(S, snout === 'toro' ? 'toro' : base.body === 'esbelto' ? 'carnero' : 'demonio', k, add(c, [k * R * .5, -R * .72, R * .1]), R, shade(base.hairColor === '#4a2f2a' ? HORN : HORN, 0));
    if (g === 'yelmo' || g === 'cornudo') { // celada con visera en pico
      dome(M, 1.14, { f: (d) => 1 + .07 * gauss(d[0], 0, .07) * (d[1] < .2 ? 1 : 0) }); S.ball(M, c, 1, { seg: 48, rows: 24, from: .4, to: .86, sh: (d) => { const f = Math.max(0, d[2]), pk = 1 + f * .34 * gauss(d[1], .28, .4) * gauss(d[0], 0, .5); return [d[0] * R * 1.05 * (d[2] < -.1 ? .97 : 1), d[1] * R * 1.3, d[2] * R * 1.2 * pk]; } });
      for (const k of [-1, 1]) { arc(slit, FRONT - k * .1, FRONT - k * .82, (u) => -.13 - u * .02, 1.25, .085); for (let i = 0; i < 6; i++) S.ball(mat(DARK, 'liso', { spec: 0 }), add(c, [k * R * (.2 + (i % 3) * .15), R * (.42 + Math.floor(i / 3) * .2), R * (1.4 - (i % 3) * .16)]), R * .04, { seg: 7, rows: 5 }); S.ball(trim, at(k > 0 ? .05 : Math.PI - .05, -.08, 1.18), [R * .12, R * .2, R * .2]); }
      S.sweep(trim, Array.from({ length: 14 }, (_, i) => { const a = i / 13 * 2.7; return [...add(c, [0, -Math.sin(a + .25) * R * 1.44, Math.cos(a + .25) * R * 1.24]), 1.9]; }), { seg: 7, k: 1 });
      if (g === 'cornudo') for (const k of [-1, 1]) horns(S, 'demonio', k, add(c, [k * R * .78, -R * .62, 0]), R * 1.12, shade(HORN, -.25)); else for (let i = 0; i < 24; i++) { const t = i / 23, a = .55 + t * 1.9, p = add(c, [(hash(i) - .5) * 3, -Math.sin(a) * R * 1.44, Math.cos(a) * R * 1.2]); lock(S, acc.c ? mat(base.accent, 'pelo') : acc, p, add(p, [(hash(i + 3) - .5) * 7, -R * (.75 - t * .5), -R * (.5 + t * .9)]), R * .15, [0, -R * .3, 0]); }
    }
    if (g === 'granYelmo') { const y = headY; S.sweep(M, [[0, y - R * 1.32, 0, R * .8, R * .85], [0, y - R * 1.1, 0, R * 1.0, R * 1.06], [0, y - R * .1, 0, R * 1.03, R * 1.16], [0, y + R * .95, 0, R * .93, R * 1.05]], { cap: [.25, 0], seg: 30, sh: (a) => 1 + .09 * gauss(a, FRONT, .2) }); const fr = (a, yy, r = 1.04) => [Math.cos(a) * R * 1.03 * r, yy, Math.sin(a) * R * 1.16 * r * (1 + .09 * gauss(a, FRONT, .2))]; for (const k of [-1, 1]) { S.grid(slit, 14, 2, (u, v) => fr(FRONT - k * (.12 + u * .72), y - R * .16 + (v - .5) * R * .14)); for (let i = 0; i < 9; i++) S.ball(mat(DARK, 'liso', { spec: 0 }), fr(FRONT - k * (.2 + (i % 3) * .15), y + R * (.25 + Math.floor(i / 3) * .2), 1.03), R * .045, { seg: 7, rows: 5 }); } S.grid(trim, 4, 16, (u, v) => fr(FRONT + (u - .5) * .15, y - R * 1.05 + v * R * 1.95, 1.05)); S.grid(trim, 30, 3, (u, v) => fr(FRONT - 1.1 + u * 2.2, y + R * (.02 + v * .13), 1.05)); S.sweep(trim, [[0, y + R * .86, 0, R * .97, R * 1.09], [0, y + R * .96, 0, R * .98, R * 1.1]], { cap: [.1, .1], k: 1 }); }
    if (half) {
      const kab = g === 'kabuto', y0 = -.18; dome(M, 1.13, { to: .47, f: (d) => 1 + .05 * gauss(d[0], 0, .06) + (kab ? .02 * Math.cos(Math.atan2(d[2], d[0]) * 16) : 0) }); arc(trim, 0, TAU, y0 + .1, 1.13, .15);
      if (kab) { const m = mat(shade(base.top, -.05), 'metal', { spec: .6 }); for (let i = 0; i < 4; i++) S.grid(i % 2 ? M : m, 40, 3, (u, v) => { const a = FRONT + .85 + u * (TAU - 1.7), r = 1.02 + i * .13 + v * .15; return [Math.cos(a) * R * .95 * r, headY + R * (.02 + i * .24 + v * .3), Math.sin(a) * R * 1.05 * r]; }); for (const k of [-1, 1]) S.blade(trim, add(c, [k * R * .1, -R * .55, R * 1.08]), norm([k * .62, -1, .1]), norm([1, k * .6, 0]), [[0, -2.4, 2.4, 1.4], [R * .8, -4, 4, 1.2], [R * 1.75, -.3, .3, .2]]); S.ball(mat(shade(base.top, -.3), 'metal'), F(0, .62, 1), [R * .56, R * .4, R * .3], { sh: (d) => 1 + .12 * gauss(d[0], 0, .16) }); for (const k of [-1, 1]) S.spike(mat(TOOTH, 'hueso'), add(F(k * .2, .62, 1.1), [0, 0, R * .2]), add(F(k * .24, .4, 1.1), [0, 0, R * .28]), 1.6); }
      else { S.blade(M, add(c, [0, -R * .3, R * 1.13]), [0, 1, .05], [1, 0, 0], [[-4, -R * .13, R * .13, 1.6], [R * .35, -R * .1, R * .1, 2], [R * .75, -R * .13, R * .13, 1.6]]); for (const k of [-1, 1]) S.grid(M, 8, 10, (u, v) => { const a = (k > 0 ? 0 : Math.PI) + k * (u * .95 - .35) * (1 - v * .1), q = at(a, Math.min(.86, -.12 + v * (.72 + .18 * Math.sin(u * 3))), 1.12); return q; }); wrapNeck(S); }
      if (g === 'alado') for (const k of [-1, 1]) for (let i = 0; i < 6; i++) S.blade(mat(shade('#d9d3c4', -i * .05), 'plumas'), add(c, [k * R * 1.0, -R * (.15 + i * .07), -R * .1]), norm([k * .35, -.95 + i * .14, -.3 - i * .12]), norm([0, .4, -1]), [[0, -3, 3, 1.2], [R * .8, -4.6, 4.6, 1.2], [R * (1.9 - i * .17), -.3, .3, .2]], { flat: false }); else if (g === 'casco') S.spike(M, add(c, [0, -R * 1.22, 0]), add(c, [0, -R * 1.72, 0]), R * .16);
    }
    if (hood) { // capucha profunda: sombra sobre la cara
      const m = mat(base.back?.startsWith('capa') ? base.accent : shade(base.top, -.12), 'tela', { k: .28 }); for (const s of [1, .93]) S.grid(s === 1 ? m : mat(shade(base.accent, -.65), 'tela'), 40, 26, (u, v) => { const th = v * 2.95, a = u * TAU - FRONT, open = .62, z = -Math.cos(th * (1 - .0)) , rr = Math.sin(Math.min(th, 2.35)), d = [Math.cos(a) * rr, Math.sin(a) * rr], y = d[1] * R * 1.3 - (d[1] < 0 ? R * .1 : 0), zz = (th < 2.35 ? z : z + (th - 2.35) * .5) * R * 1.18; const peak = d[1] < -.4 && zz > 0 ? R * .16 : 0; return [c[0] + d[0] * R * 1.1 * s, c[1] + y * s, c[2] + zz + peak - (d[1] > .45 ? (d[1] - .45) * R * .9 * (zz > 0 ? 1 : 0) : 0)]; }, { closed: true, uv: (u, v) => [u * 90, v * 60] }); S.sweep(m, [[0, headY + R * .75, -1, R * .95, R * .95], [0, neck + 1, -1, B.shoulder * .6, B.depth * .95], [0, neck + 13, -1, B.shoulder * .95, B.depth * 1.2]], { cap: [0, 0], sh: (a, t) => 1 + .04 * t * Math.sin(a * 7) });
    }
    if (g === 'corona') { const k = 1.12, iron = mat(base.outfit === 'toga' || base.outfit === 'vestido' ? '#c39a45' : '#7b7466', 'metal'); arc(iron, 0, TAU, -.46, k, .26); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + FRONT, p = at(a, -.55, k), h = i % 2 ? .55 : 1.05; S.blade(iron, p, norm([Math.cos(a) * .22, -1, Math.sin(a) * .22]), norm([-Math.sin(a), 0, Math.cos(a)]), [[0, -4, 4, 1.4], [R * h * .35, -2, 2, 1.3], [R * h * .5, -3.2, 3.2, 1.2], [R * h, -.2, .2, .2]]); if (!(i % 2)) S.ball(mat(base.accent, 'liso', { spec: 1 }), at(a, -.45, k + .06), 2.6); } }
    if (g === 'sombrero' || g === 'paja' || g === 'ala') {
      const m = g === 'paja' ? mat('#a88d55', 'madera', { k: .4 }) : g === 'ala' ? mat(base.boots, 'cuero') : mat(shade(base.top, -.1), 'tela', { k: .3 }), y = headY - R * .5, W = g === 'paja' ? 2.05 : g === 'ala' ? 1.85 : 1.95; S.grid(m, 56, 12, (u, v) => { const a = u * TAU - FRONT, r = R * (.85 + v * (W - .85)); return [Math.cos(a) * r, y + v * v * R * (g === 'paja' ? .34 : .16) - Math.abs(Math.cos(a)) ** 3 * v * v * R * (g === 'ala' ? .42 : -.12) + Math.sin(a * 3) * v * 2, Math.sin(a) * r]; }, { closed: true, uv: (u, v) => [u * 200, v * 40] });
      if (g === 'sombrero') { S.sweep(m, [[0, y + 2, 0, R * .98, R * 1.02], [0, y - R * .6, -1, R * .8, R * .82], [R * .06, y - R * 1.3, -R * .16, R * .52], [R * .3, y - R * 1.95, -R * .5, R * .27], [R * .85, y - R * 2.15, -R * .95, R * .07]], { cap: [0, 1], sh: (a, t) => 1 + .05 * Math.sin(t * 22 + a) }); S.sweep(strap, [[0, y, 0, R * 1.0, R * 1.04], [0, y - R * .2, 0, R * .97, R * 1.0]], { cap: [0, 0], k: 1 }); S.ball(trim, [0, y - R * .1, R * 1.03], [5, 5, 2]); }
      else { S.sweep(m, [[0, y + 2, 0, R * .95, R * 1.0], [0, y - R * .55, 0, R * .82, R * .88], [0, y - R * (g === 'ala' ? .75 : .85), 0, R * .5, R * .6]], { cap: [0, .3] }); S.sweep(g === 'ala' ? strap : acc, [[0, y, 0, R * .98, R * 1.03], [0, y - R * .2, 0, R * .94, R * 1]], { cap: [0, 0], k: 1 }); }
    }
    if (g === 'panuelo') { const m = mat(base.accent, 'tela'); dome(m, 1.1, { to: .46, f: (d) => 1 + .02 * Math.sin(d[0] * 14 + d[1] * 8) }); arc(mat(shade(base.accent, -.2), 'tela'), 0, TAU, -.12, 1.09, .16); for (const k of [-1, 1]) lock(S, m, [0, headY - R * .1, -R * 1.1], [k * R * .4, headY + R * 1.1, -R * 1.35], R * .16); }
    if (g === 'craneo') { const m = mat('#cbbf9f', 'hueso', { k: .45 }), o = add(c, [0, -R * .42, R * .1]); S.ball(m, o, 1, { seg: 48, rows: 30, sh: (d) => { const f = Math.max(0, d[2]), l = 1 + f * .9 * gauss(d[0], 0, .62), out = -.22 * gauss(Math.abs(d[0]), .42, .14) * gauss(d[1], .05, .2) * f; return [d[0] * R * 1.0 * (1 - f * .3), d[1] * R * .82 * (1 - f * .25) + f * f * R * .3, d[2] * R * 1.02 * (l + out)]; } }); for (const k of [-1, 1]) { S.ball(mat(DARK, 'liso', { spec: 0 }), add(o, [k * R * .44, R * .04, R * .98]), [R * .17, R * .15, R * .2]); teeth(S, Array.from({ length: 5 }, (_, i) => add(o, [k * R * (.5 - i * .07), R * (.42 + i * .05), R * (.9 + i * .22)])), R * .3, R * .06, [0, 1, 0]); horns(S, base.body === 'esbelto' ? 'astas' : 'carnero', k, add(o, [k * R * .6, -R * .45, -R * .1]), R * .95); } for (let i = 0; i < 60; i++) { const a = -FRONT + (hash(i) - .5) * 3.2, p = [Math.cos(a) * R * .85, headY - R * .1, Math.sin(a) * R * .9]; lock(S, furM, p, add(p, [Math.cos(a) * 10, R * 1.3, Math.sin(a) * 9]), R * .12); } }
    if (g === 'mascara') S.ball(mat(shade(base.boots, -.1), 'cuero'), c, 1, { seg: 40, rows: 30, sh: (d) => { const p = face(d), k = d[2] > -.2 && d[1] > .2 && d[1] < .97 ? 1.07 : .85; return [p[0] * k, p[1] * k, p[2] * k]; } });
  }
  function wrapNeck(S) { S.sweep(mat(STEEL, 'malla'), [[0, headY + R * .35, -R * .1, R * .86, R * .84], [0, neck - 2, -1, L * 1.5, L * 1.5]], { cap: [0, 0], sh: (a) => (Math.sin(a) > .35 ? .78 : 1) }); }
}
const female = (b) => b.body === 'atletica' || b.body === 'curvas';

// Cabeza de lobo, toro o reptil sobre un cráneo de radio R.
export function beastHead(S, base, kind, c, R, { skin, eyeM, open = true, jaw = 1 }) {
  const lite = hideMat(base, shade(base.skin, kind === 'toro' ? -.12 : .1)), dk = hideMat(base, shade(base.skin, -.3)), mouth = mat('#3a1216', 'liso', { spec: .5 }), nose = mat('#1a1518', 'liso', { spec: .9 }), at = (x, y, z) => add(c, [x * R, y * R, z * R]);
  const len = { lobo: 1.75, toro: 1.45, reptil: 1.9, oso: 1.45, jabali: 1.75 }[kind], w = { lobo: .34, toro: .5, reptil: .4, oso: .42, jabali: .36 }[kind], drop = { lobo: .3, toro: .75, reptil: .3, oso: .35, jabali: .55 }[kind], gap = open ? .34 : .1;
  S.sweep(lite, [[...at(0, .02, .25), R * .66, R * .52], [...at(0, drop * .45, .9), R * w * 1.25, R * .4], [...at(0, drop * .8, len * .85), R * w * 1.05, R * .3], [...at(0, drop, len), R * w * .85, R * .24]], { seg: 22, sh: (a) => 1 + (kind === 'reptil' ? .1 * gauss(Math.abs(Math.cos(a)), .75, .2) : 0) });
  S.sweep(dk, [[...at(0, .5, .15), R * .5, R * .26], [...at(0, .42 + drop * .55 + gap * .6, .85), R * w * 1.05, R * .17], [...at(0, .24 + drop + gap * jaw, len * .9), R * w * .75, R * .12]], { seg: 16 });
  if (open) { S.sweep(mouth, [[...at(0, .35, .3), R * .42, R * .2], [...at(0, .2 + drop * .85 + gap * .4, len * .82), R * w * .75, R * .1]], { seg: 12 }); }
  const line = (k, y, n, z0, z1) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), z = z0 + (z1 - z0) * t; return at(k * w * (1.12 - t * .32), drop * (.45 + .5 * t) + y, z); });
  for (const k of [-1, 1]) {
    if (kind !== 'toro') { teeth(S, line(k, .24, 6, .8, len * .98), R * .22, R * .055, [0, 1, 0]); if (open) teeth(S, line(k, .28 + gap * .85, 5, .85, len * .9), R * .18, R * .05, [0, -1, 0]); S.spike(mat(TOOTH, 'hueso'), at(k * w * .72, drop + .14, len * .97), at(k * w * .78, drop + .62, len * 1.0), R * .085); }
    if (kind === 'jabali' || kind === 'toro' && base.mouth === 'colmillos') S.horn(mat(TOOTH, 'hueso'), [[...at(k * w * .9, drop + .4, len * .8), R * .13], [...at(k * w * 1.75, drop + .25, len * 1.0), R * .11], [...at(k * w * 1.8, drop - .35, len * 1.02), R * .02]]);
    const e = kind === 'toro' ? [k * .6, -.12, .62] : kind === 'reptil' ? [k * .52, -.22, .66] : [k * .44, -.16, .78]; S.ball(mat(DARK, 'liso', { spec: .2 }), at(...e), [R * .17, R * .13, R * .13]); S.ball(eyeM, at(e[0] * 1.06, e[1], e[2] + .08), [R * .1, R * .06, R * .08]); S.sweep(dk, [[...at(e[0] * .45, e[1] + .02, e[2] + .2), R * .09], [...at(e[0] * 1.0, e[1] - .13, e[2] + .12), R * .11], [...at(e[0] * 1.5, e[1] - .12, e[2] - .2), R * .04]], { seg: 8 });
    S.ball(nose, at(k * w * .42, drop - (kind === 'toro' ? .02 : .1), len + (kind === 'toro' ? .2 : .13)), [R * .09, R * .075, R * .08]);
  }
  if (kind === 'lobo' || kind === 'oso') S.ball(nose, at(0, drop - .12, len + .1), [R * .2, R * .14, R * .14]);
  if (kind === 'toro') S.sweep(mat('#8c7a4a', 'metal'), Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI * 1.5 - .75; return [...at(Math.cos(a + 1.57 * 1) * .2, drop + .32 + Math.sin(a + 1.57) * .2, len + .2), R * .035]; }), { seg: 6, k: 1 });
  for (const k of [-1, 1]) if (kind === 'lobo') S.blade(dk, at(k * .48, -.55, -.05), norm([k * .28, -1, -.12]), norm([1, k * .2, -.25]), [[-R * .15, -R * .3, R * .3, R * .16], [R * .45, -R * .2, R * .2, R * .1], [R * 1.05, -.3, .3, .2]], { flat: false }); else if (kind === 'toro' || kind === 'jabali') S.blade(dk, at(k * .72, -.3, -.1), norm([k, kind === 'toro' ? .1 : -.75, -.2]), norm([0, .5, -.9]), [[0, -R * .14, R * .14, 2], [R * .45, -R * .24, R * .24, 2], [R * .95, -.3, .3, .3]], { flat: false }); else if (kind === 'oso') S.ball(dk, at(k * .68, -.72, -.15), [R * .3, R * .32, R * .18]);
}
