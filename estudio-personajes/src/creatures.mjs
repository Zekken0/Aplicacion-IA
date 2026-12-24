// Monstruos: criaturas con esqueleto propio, perfiles listos y punto de entrada común para dibujar cualquier personaje.
import { EFFECTS as VFX } from './vfx.mjs';
import { RIGS } from './core.mjs';
import { DEFAULT_BASE, OPTIONS, PARTS, buildHumanoid, STAGE, hull, makeKit, metrics as humanMetrics, poly, shade } from './base.mjs';
import { buildEpic, epicMetrics } from './epic.mjs';
import { EFFECTS, EMBLEMS, GUARDS, METALS, ORNAMENTS, PLACES, WEAPONS, WEAPON_CLEAR, buildWeapon, isShield } from './forge.mjs';
import { beastSize, buildBeastEpic, buildBlobEpic, buildFlyerEpic, buildSnakeEpic, buildSpiderEpic } from './beasts.mjs';

const TOOTH = '#f4ecd6', DARK = '#17131c';
const same = (id, name) => [id, name, id], bonesAsParts = (rig, extra = []) => [...RIGS[rig].map((b) => ({ id: b.id, name: b.name, bone: b.id })), ...extra.map(([id, name, bone]) => ({ id, name, bone }))];

// ---------- Cuadrúpedos ----------
const BEASTS = {
  lobo: { len: 122, leg: 92, r: 33, hip: .8, head: 29, snout: 34, neck: 20, limb: 11, tail: 62, tailR: 11, ears: 'punta', fur: true },
  jabali: { len: 118, leg: 56, r: 48, hip: .84, head: 38, snout: 32, neck: 4, limb: 13, tail: 32, tailR: 4, ears: 'punta', tusks: true, blunt: true },
  oso: { len: 128, leg: 74, r: 52, hip: .95, head: 40, snout: 24, neck: 12, limb: 19, tail: 14, tailR: 11, ears: 'redonda', blunt: true },
  dragon: { len: 150, leg: 84, r: 45, hip: .82, head: 31, snout: 40, neck: 74, limb: 15, tail: 112, tailR: 19, ears: 'no', scales: true },
};
function beastSpec(base) {
  const D = BEASTS[base.species], b = base.bulk / 100;
  return { ...D, r: D.r * b, limb: D.limb * (.4 + .6 * b), leg: D.leg * base.legK / 100, head: D.head * base.headK / 100, snout: D.snout * base.headK / 100 };
}
function buildBeast(base, angle, pitch) {
  const D = beastSpec(base), rig = rigOf(base), kit = makeKit(base, angle, pitch, partsOf(base)), { P, part, fill, fillAll, capsule, tube, ell, on, facing, col, man, sil, wing } = kit;
  const { skin, accent } = base, r = D.r, by = -(D.leg + r * .55), zf = D.len / 2 - r * .3, zb = -D.len / 2 + r * .3, nb = [0, by - r * .45, zf + r * .3], hc = [0, nb[1] - D.neck - D.head * .35, nb[2] + D.head * .55 + D.neck * .42], h = D.head, dark = shade(skin, -.2);
  const J = { cuerpo: [0, by, 0], cabeza: nb, cola: [0, by - r * .35, zb - r * .55] }, tips = { cuerpo: [0, 0, D.len * .4], cabeza: [0, hc[1] - nb[1], hc[2] - nb[2] + h] };
  const t1 = [0, D.scales ? D.tail * .28 : D.fur ? D.tail * .16 : D.tail * .2, -D.tail * .5], t2 = [0, D.scales ? D.tail * .02 : D.tail * .22, -D.tail * .52];
  J.punta = J.cola.map((v, i) => v + t1[i]); tips.cola = t1; tips.punta = t2; const end = J.punta.map((v, i) => v + t2[i]);
  const spikes = base.spikes === 'espinas';

  part('cuerpo', P(0, by, 0)[2], 0, (g) => {
    const body = [...tube([[0, by, zf, r], [0, by + r * .06, 0, r * .93], [0, by + r * .02, zb, r * D.hip]])];
    if (D.fur) for (let i = 0; i < 5; i++) { const z = zf + r * .5 - i * 9; body.push(poly(hull([P(-7, by - r * .7, z), P(7, by - r * .7, z), P(0, by - r * 1.28, z - 15), P(0, by - r * .7, z - 14)]))); }
    if (spikes) fillAll(g, Array.from({ length: 6 }, (_, i) => { const z = zf - i * (zf - zb) / 5, k = 1 - Math.abs(i - 2) * .12; return poly(hull([P(-5, by - r * .8, z + 9), P(5, by - r * .8, z + 9), P(0, by - r * (.95 + .55 * k), z - 7), P(0, by - r * .8, z - 12)])); }), D.scales ? accent : TOOTH);
    fillAll(g, body, skin);
    // Vientre: solo se ve por debajo y por delante.
    if (!man && !sil && facing(0) > -.9) { g.save(); const clip = new Path2D(); body.forEach((p) => clip.addPath(p)); g.clip(clip); g.fillStyle = col(accent); g.globalAlpha = .85; for (const p of tube([[0, by + r * .72, zf + r * .35, r * .55], [0, by + r * .86, 0, r * .5], [0, by + r * .72, zb, r * .42]])) g.fill(p); g.restore(); }
  });
  part('cola', P(...J.cola.map((v, i) => v + t1[i] / 2))[2], 0, (g) => fillAll(g, tube([[...J.cola.map((v, i) => v - t1[i] * .12), D.tailR * (D.fur ? .7 : 1)], [...J.punta, D.tailR * (D.fur ? 1.15 : .72)]]), skin));
  part('punta', P(...J.punta.map((v, i) => v + t2[i] / 2))[2], 1, (g) => {
    if (D.scales) fill(g, poly(hull([P(0, end[1] - 16, end[2] + 10), P(0, end[1] + 13, end[2] + 6), P(-9, end[1], end[2] + 6), P(9, end[1], end[2] + 6), P(0, end[1] - 6, end[2] - 26)])), accent);
    fillAll(g, tube([[...J.punta, D.tailR * (D.fur ? 1.15 : .72)], [...end, D.fur ? 3 : D.blunt ? 5 : 4]]), D.fur ? shade(skin, .12) : skin);
  });
  for (const [s, k] of [['D', -1], ['I', 1]]) for (const [up, low, z, R] of [['delantera', 'garra', zf - r * .05, 1], ['trasera', 'pie', zb - r * .05, 1.12]]) {
    const x = k * r * .58, y0 = by + r * .35, len = -y0 - D.limb * .6, kz = up === 'trasera' ? 7 : -2, a = [x, y0, z], b = [x + k * 2, y0 + len * .5, z + kz], c = [x + k * 2, -D.limb * .62, z + (up === 'trasera' ? -3 : 1)];
    J[up + s] = a; J[low + s] = b; tips[up + s] = b.map((v, i) => v - a[i]); tips[low + s] = c.map((v, i) => v - b[i]);
    part(up + s, P(...a.map((v, i) => (v + b[i]) / 2))[2], 2, (g) => fillAll(g, tube([[...a, D.limb * 1.55 * R], [...b, D.limb * .95]]), skin));
    part(low + s, P(...b.map((v, i) => (v + c[i]) / 2))[2], 1, (g) => {
      const toe = [c[0], c[1] + D.limb * .1, c[2] + D.limb * .75]; fillAll(g, [...tube([[...b, D.limb * .95], [...c, D.limb * .74]]), ...tube([[...c, D.limb * .7], [...toe, D.limb * .62]])], D.fur || D.blunt ? dark : skin);
      if (!man && !sil) for (const m of [-1, 0, 1]) { const q = [toe[0] + m * D.limb * .42, toe[1] + D.limb * .3, toe[2] + D.limb * .5]; if (facing(0) > -.2) fill(g, capsule(P(...q), P(q[0], q[1] + 2, q[2] + D.limb * .4), 2.6, 1), TOOTH); }
    });
  }
  part('cabeza', P(...hc)[2], 8, (g) => {
    const nose = [0, hc[1] + h * .34, hc[2] + h * .5 + D.snout], away = facing(0) < 0, tip = D.blunt ? h * .42 : h * .27;
    const neck = () => fillAll(g, tube([[nb[0], nb[1] + r * .15, nb[2] - r * .1, r * (D.scales ? .5 : .72)], [hc[0], hc[1] + h * .1, hc[2] - h * .25, h * (D.scales ? .55 : .8)]]), skin);
    const ears = () => { for (const k of [-1, 1]) {
      if (D.ears === 'punta') fill(g, poly(hull([P(k * h * .2, hc[1] - h * .75, hc[2]), P(k * h * .85, hc[1] - h * .45, hc[2] - h * .1), P(k * h * .5, hc[1] - h * .6, hc[2] - h * .45), P(k * h * .75, hc[1] - h * 1.65, hc[2] - h * .15)])), dark);
      if (D.ears === 'redonda') fill(g, ell([k * h * .72, hc[1] - h * .78, hc[2] - h * .1], h * .34, h * .34, h * .2), dark);
    } };
    const horns = () => { if (base.headgear !== 'cuernos') return; for (const k of [-1, 1]) fillAll(g, tube([[k * h * .45, hc[1] - h * .7, hc[2] - h * .1, h * .19], [k * h * .75, hc[1] - h * 1.35, hc[2] - h * .55, h * .13], [k * h * .7, hc[1] - h * 1.85, hc[2] - h * .75, h * .03]]), '#d8ccb0'); };
    const muzzle = () => {
      fillAll(g, [...tube([[0, hc[1] + h * .2, hc[2] + h * .4, h * .56], [...nose, tip]])], D.fur ? shade(skin, .14) : skin);
      if (man || sil) return;
      if (!away) { const n = P(0, nose[1] - tip * (D.blunt ? .1 : .55), nose[2] + tip * .75); if (D.blunt) fill(g, ell([0, nose[1], nose[2] + tip * .7], tip * .78, tip * .66, 3), shade(skin, .25)); for (const k of D.scales || D.blunt ? [-1, 1] : [0]) { g.fillStyle = DARK; g.beginPath(); const q = k ? P(k * tip * .34, nose[1] - tip * (D.blunt ? 0 : .5), nose[2] + tip * .95) : n; g.ellipse(q[0], q[1], k ? 2.4 : tip * .5, k ? 3 : tip * .38, 0, 0, 7); g.fill(); } }
      // Boca y dientes por los dos lados del hocico.
      for (const k of [-1, 1]) {
        if (facing(k * 90) < .12 && facing(0) < .25) continue; const m0 = [k * h * .42, hc[1] + h * .52, hc[2] + h * .5], m1 = [k * tip * .82, nose[1] + tip * .42, nose[2]], a = P(...m0), b = P(...m1);
        g.strokeStyle = col(shade(skin, -.6)); g.lineWidth = 2.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        for (const u of D.tusks ? [] : [.35, .62, .9]) { const q = m0.map((v, i) => v + (m1[i] - v) * u), t = h * (u > .8 ? .26 : .16); fill(g, poly([P(q[0], q[1], q[2] - 3), P(q[0], q[1], q[2] + 3), P(q[0], q[1] + t, q[2])]), TOOTH, true); }
        if (D.tusks) fillAll(g, tube([[k * tip * .95, nose[1] + tip * .4, nose[2] - 4, 4.5], [k * tip * 1.5, nose[1] - tip * .1, nose[2] + 6, 3.4], [k * tip * 1.55, nose[1] - tip * .85, nose[2] + 5, 1]]), TOOTH);
      }
    };
    if (away) { muzzle(); if (D.scales) horns(); }
    if (!away) neck();
    if (!away && D.scales) horns();
    fill(g, ell(hc, h * .92, h * .86, h), skin); if (away) neck();
    if (!(away && D.scales)) { if (!D.scales) horns(); }
    ears();
    if (spikes && D.scales) fillAll(g, [0, 1, 2].map((i) => { const u = i / 3, y = hc[1] + (nb[1] - hc[1]) * u - h * .35, z = hc[2] - h * .65 + (nb[2] - hc[2]) * u; return poly(hull([P(-4, y - 7, z), P(4, y - 7, z), P(0, y + 11, z), P(0, y - 5, z - 18)])); }), accent);
    if (!away) muzzle();
    eyes(kit, g, base, hc, h * .92, h * .86, h, 40, 20, h * .2);
  });
  if (rig === 'dragon') for (const [s, k] of [['D', -1], ['I', 1]]) {
    const a = [k * r * .45, by - r * .6, zf - r * .7], span = 128 * (base.bulk + 100) / 200; J['ala' + s] = a; tips['ala' + s] = [k * span * .7, -span * .42, -span * .3];
    part('ala' + s, P(a[0] + k * span * .4, a[1] - span * .25, a[2] - span * .25)[2], -4, (g) => wing(g, a, k, span, accent, dark));
  }
  const thickness = { cuerpo: r, cabeza: h * 1.1, cola: D.tailR, punta: D.tailR }; for (const id in J) thickness[id] ??= D.limb;
  return { parts: kit.parts, joints: kit.joint(J, tips), thickness, slots: {}, skirt: 0 };
}
// Ojos con ceño, colocados sobre un elipsoide.
function eyes({ on, col, man, sil }, g, base, c, rx, ry, rz, lon, lat, size) {
  if (sil) return;
  for (const k of [-1, 1]) {
    const e = on(c, rx, ry, rz, k * lon, lat), v = e[3]; if (v < .14) continue; const w = size * Math.min(1, v * 1.25);
    if (man) { g.fillStyle = '#7d8696'; g.beginPath(); g.ellipse(e[0], e[1], w * .7, size * .8, 0, 0, 7); g.fill(); continue; }
    g.fillStyle = DARK; g.beginPath(); g.ellipse(e[0], e[1], w * 1.2, size * 1.2, 0, 0, 7); g.fill(); g.fillStyle = col(base.eyes); g.beginPath(); g.ellipse(e[0], e[1], w, size, 0, 0, 7); g.fill();
    g.fillStyle = DARK; g.beginPath(); g.ellipse(e[0], e[1], w * .35, size * .72, 0, 0, 7); g.fill();
    const d = size / rx * 60, a = on(c, rx, ry, rz, k * (lon - d * 1.25), lat + d * .8, 1.02), b = on(c, rx, ry, rz, k * (lon + d * 1.25), lat + d * 1.9, 1.02); if (a[3] > 0 && b[3] > -.1) { g.strokeStyle = DARK; g.lineWidth = size * .5; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  }
}
// Boca con dientes sobre un elipsoide.
function grin({ on, man, sil }, g, c, rx, ry, rz, lon, lat, open, fangs) {
  if (man || sil) return; const up = [], low = [];
  for (let l = -lon; l <= lon; l += lon / 8) { const u = 1 - (l / lon) ** 2, a = on(c, rx, ry, rz, l, lat - 5 * u, 1.002), b = on(c, rx, ry, rz, l, lat - 5 * u - open * u, 1.002); if (a[3] > .04 && b[3] > .02) { up.push(a); low.push(b); } }
  if (up.length < 3) return; g.fillStyle = DARK; g.fill(poly([...up, ...low.reverse()])); g.fillStyle = TOOTH; low.reverse();
  for (let i = 1; i < up.length - 1; i += fangs ? 3 : 2) { const a = up[i], b = up[i + 1], m = low[i], t = [(a[0] + b[0]) / 2 + (m[0] - a[0]) * .7, (a[1] + b[1]) / 2 + (m[1] - a[1]) * .72]; g.fill(poly([a, b, t])); }
}

// ---------- Voladores ----------
function buildFlyer(base, angle, pitch) {
  const kit = makeKit(base, angle, pitch, partsOf(base)), { P, part, fill, fillAll, tube, ell, on, facing, col, man, sil, wing, capsule } = kit, { skin, accent } = base, eye = base.species === 'ojo', b = base.bulk / 100, R = (eye ? 54 : 38) * base.headK / 100, hover = -190 * base.legK / 100, c = [0, hover, 0], ry = eye ? R : R * 1.08;
  const J = { cuerpo: c, cola: [0, hover + ry * .8, -R * .3] }, tips = { cuerpo: [0, -R, 0], cola: eye ? [0, 74, -14] : [0, 26, -8] }, ce = J.cola.map((v, i) => v + tips.cola[i]);
  part('cola', P(...J.cola)[2], -6, (g) => {
    if (eye) for (const [x, l] of [[-22, .78], [22, .85], [0, 1]]) fillAll(g, tube([[x, J.cola[1] - 6, J.cola[2], 9], [x * 1.25, J.cola[1] + 34 * l, J.cola[2] - 12, 6.5], [x * .8, J.cola[1] + 74 * l, J.cola[2] - 2, 2]]), shade(skin, -.14));
    else fillAll(g, tube([[...J.cola, 9], [...ce, 2]]), shade(skin, -.2));
  });
  part('cuerpo', P(...c)[2], 0, (g) => {
    if (base.headgear === 'cuernos') for (const k of [-1, 1]) fillAll(g, tube([[k * R * .5, hover - ry * .75, 0, R * .17], [k * R * .95, hover - ry * 1.25, 0, R * .12], [k * R * .85, hover - ry * 1.7, R * .1, R * .02]]), '#d8ccb0');
    if (!eye) for (const k of [-1, 1]) { const f = (m) => poly(hull([P(k * R * .12, hover - ry * .75, 0), P(k * R * .92, hover - ry * .4, 0), P(k * R * .5, hover - ry * .6, -R * .35), P(k * R * (.55 + .45 * m), hover - ry * (.75 + 1.15 * m), 0)])); fill(g, f(1), skin); if (facing(0) > .15) fill(g, f(.62), accent, true); }
    if (base.spikes === 'espinas') fillAll(g, Array.from({ length: 16 }, (_, i) => { const lo = i * 137.5, la = 75 - i * 8; return [lo, la]; }).filter(([lo, la]) => Math.abs(((lo + 540) % 360) - 180) > 62 || la > 55).map(([lo, la]) => { const q = (a, d, k) => on(c, R, ry, R, lo + a, la + d, k); return poly(hull([q(-13, 0, .96), q(13, 0, .96), q(0, 13, .96), q(0, -13, .96), q(0, 0, 1.32)])); }), eye ? shade(skin, -.2) : TOOTH);
    fill(g, ell(c, R, ry, R), eye ? '#f2ece0' : skin);
    if (eye) { // párpado, venas e iris enorme
      if (!sil && !man) { g.save(); g.clip(ell(c, R, ry, R)); g.lineCap = 'round'; g.strokeStyle = col('#d0676a'); g.lineWidth = 2; for (const [l, t] of [[-68, 14], [-62, -18], [66, 20], [62, -14], [48, -34], [-46, -38]]) { const a = on(c, R, ry, R, l, t), m = on(c, R, ry, R, l * .72, t * 1.05), e = on(c, R, ry, R, l * .56, t * .7); if (a[3] > 0 && e[3] > 0) { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1] - 4, e[0], e[1]); g.stroke(); } }
        for (const [k, colr] of [[31, shade(base.eyes, -.4)], [27, base.eyes], [14, DARK]]) { const q = []; for (let a = 0; a < 360; a += 15) { const v = on(c, R, ry, R, Math.cos(a / 57.3) * k, Math.sin(a / 57.3) * k); q.push(v); } const vis = q.filter((v) => v[3] > 0); if (vis.length > 4) { g.fillStyle = col(colr); g.fill(poly(hull(vis))); } } const s = on(c, R, ry, R, -9, 13); if (s[3] > .2) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s[0], s[1], R * .09, 0, 7); g.fill(); } g.restore(); }
      const lid = [], N = 48; for (let i = 0; i < N; i++) { const l = i * 360 / N, f = Math.max(0, Math.cos(l / 57.3)); lid.push(on(c, R * 1.04, ry * 1.04, R * 1.04, l, -34 + 72 * Math.pow(f, .7))); } cap(kit, g, c, R * 1.04, lid, skin);
    } else {
      const bl = on(c, R, ry, R, 0, -58); if (bl[3] > 0 && !man && !sil) { g.save(); g.clip(ell(c, R, ry, R)); g.fillStyle = col(accent); g.fill(ell([0, hover + ry * .72, R * .45], R * .6, ry * .42, R * .5)); g.restore(); }
      eyes(kit, g, base, c, R, ry, R, 27, 14, R * .2); grin(kit, g, c, R, ry, R, 26, -16, 15, true);
    }
  });
  for (const [s, k] of [['D', -1], ['I', 1]]) {
    const a = [k * R * .72, hover - ry * .2, -R * .1], span = (eye ? 92 : 122) * b; J['ala' + s] = a; tips['ala' + s] = [k * span * .75, -span * .32, -span * .3]; part('ala' + s, P(a[0] + k * span * .5, a[1] - span * .2, a[2] - span * .3)[2], -5, (g) => wing(g, a, k, span, accent, shade(skin, -.22)));
    const f = [k * R * .38, hover + ry * .85, R * .1]; J['pata' + s] = f; tips['pata' + s] = [0, 24, 5];
    if (!eye) part('pata' + s, P(...f)[2], -2, (g) => { fillAll(g, tube([[f[0], f[1] - 6, f[2], 6], [f[0], f[1] + 17, f[2] + 3, 4.5]]), shade(skin, -.2)); for (const m of [-4, 0, 4]) fill(g, capsule(P(f[0] + m, f[1] + 19, f[2] + 5), P(f[0] + m * 1.4, f[1] + 27, f[2] + 9), 2, .8), TOOTH, true); });
  }
  const thickness = { cuerpo: R * 1.2, cola: 12, alaD: 40, alaI: 40, pataD: 8, pataI: 8 };
  return { parts: kit.parts, joints: kit.joint(J, tips), thickness, slots: {}, skirt: 0 };
}
// Tapa superior de una esfera: contorno visible de la curva cerrado por el borde, pasando por arriba.
function cap({ P, fill }, g, c, r, curve, color) {
  const h = P(...c), n = curve.length, vis = curve.map((v) => v[3] >= 0), full = () => { const p = new Path2D(); p.arc(h[0], h[1], r, 0, 7); return p; };
  if (!vis.includes(true)) return fill(g, full(), color); if (!vis.includes(false)) return fill(g, poly(curve), color);
  let best = []; for (let i = 0; i < n; i++) if (vis[i] && !vis[(i + n - 1) % n]) { const run = []; for (let j = i; vis[j % n]; j++) run.push(curve[j % n]); if (run.length > best.length) best = run; }
  const T = Math.PI * 2, ang = (v) => Math.atan2(v[1] - h[1], v[0] - h[0]), w = (x) => ((x % T) + T) % T, a0 = ang(best.at(-1)), span = w(ang(best[0]) - a0), dir = w(-Math.PI / 2 - a0) < span ? span : span - T;
  for (let i = 0; i <= 40; i++) { const t = a0 + dir * i / 40; best.push([h[0] + Math.cos(t) * r, h[1] + Math.sin(t) * r]); } fill(g, poly(best), color);
}

// ---------- Masas ----------
function buildBlob(base, angle, pitch) {
  const kit = makeKit(base, angle, pitch, partsOf(base)), { P, part, fill, fillAll, tube, ell, on, rings3, col, man, sil } = kit, ghost = base.species === 'fantasma', { skin, accent } = base, W = (ghost ? 56 : 80) * base.bulk / 100, H = (ghost ? 150 : 112) * base.legK / 100, y0 = ghost ? -44 : 0, c = [0, y0 - H * .54, 0], ry = H * .5;
  const J = { cuerpo: [0, y0, 0], cabeza: [...c] }, tips = { cuerpo: [0, -H, 0], cabeza: [0, 0, W] };
  part('cuerpo', P(...c)[2], 0, (g) => {
    if (base.headgear === 'cuernos') for (const k of [-1, 1]) fillAll(g, tube([[k * W * .45, c[1] - ry * .75, 0, W * .14], [k * W * .72, c[1] - ry * 1.25, 0, W * .1], [k * W * .62, c[1] - ry * 1.65, W * .08, W * .02]]), '#d8ccb0');
    if (base.spikes === 'espinas') fillAll(g, Array.from({ length: 14 }, (_, i) => [i * 137.5, 78 - i * 5.4]).filter(([lo, la]) => Math.abs(((lo + 540) % 360) - 180) > 58 || la > 50).map(([lo, la]) => { const q = (a, d, k) => on(c, W, ry, W * .95, lo + a, la + d, k); return poly(hull([q(-12, 0, .95), q(12, 0, .95), q(0, 14, .95), q(0, -14, .95), q(0, 0, 1.34)])); }), accent);
    if (ghost) { // sábana con bajo ondulado
      const skirt = []; for (let i = 0; i < 72; i++) { const a = i / 36 * Math.PI, w = Math.cos(a * 7); skirt.push(P(Math.cos(a) * W * 1.08, y0 - 10 + w * 10, Math.sin(a) * W * .95)); }
      const up = rings3([[y0 - H * .3, W * .99, W * .9, 0], [y0 - H * .62, W * .93, W * .85, 0], [y0 - H * .82, W * .72, W * .66, 0], [y0 - H * .97, W * .34, W * .32, 0], [y0 - H, 4, 4, 0]]);
      const tails = []; for (let i = 0; i < 7; i++) { const a0 = (i - .5) / 7 * Math.PI * 2, a1 = (i + .5) / 7 * Math.PI * 2, m = i / 7 * Math.PI * 2, q = (a, y, f) => P(Math.cos(a) * W * f, y, Math.sin(a) * W * .92 * f); tails.push(poly(hull([q(a0, y0 - H * .32, 1), q(a1, y0 - H * .32, 1), q(a0, y0 - 18, 1.05), q(a1, y0 - 18, 1.05), q(m - .16, y0 - 1, 1.07), q(m + .16, y0 - 1, 1.07)]))); }
      fillAll(g, [...tails, up], skin); return;
    }
    fill(g, rings3([[0, W * 1.06, W * 1.0, 0], [-H * .12, W * 1.12, W * 1.06, 0], [-H * .36, W * 1.04, W * .98, 0], [-H * .62, W * .86, W * .8, 0], [-H * .84, W * .56, W * .52, 0], [-H * .97, W * .22, W * .2, 0], [-H, 3, 3, 0]]), skin);
    if (man || sil) return;
    // Interior más claro, núcleo y brillos.
    g.save(); g.globalAlpha = .4; g.fillStyle = col(accent); g.fill(ell([0, -H * .3, 0], W * .72, H * .24, W * .66)); g.restore();
    const s = P(0, -H * .72, 0); g.fillStyle = 'rgba(255,255,255,.72)'; g.beginPath(); g.ellipse(s[0] - W * .36, s[1], W * .15, W * .085, -.7, 0, 7); g.fill(); g.beginPath(); g.arc(s[0] - W * .56, s[1] + W * .2, W * .05, 0, 7); g.fill();
  });
  part('cabeza', P(...c)[2], 1, (g) => {
    const e = [c, W * (ghost ? .95 : 1.0), ry, W * (ghost ? .88 : .96)];
    if (ghost && !sil) { for (const k of [-1, 1]) { const q = on(...e, k * 24, 26); if (q[3] < .15) continue; const w = W * .16 * Math.min(1, q[3] * 1.2); g.fillStyle = man ? '#7d8696' : DARK; g.beginPath(); g.ellipse(q[0], q[1], w, W * .25, 0, 0, 7); g.fill(); if (!man) { g.fillStyle = col(base.eyes); g.beginPath(); g.arc(q[0], q[1] + W * .04, W * .055, 0, 7); g.fill(); } } const m = on(...e, 0, -4); if (m[3] > .15 && !man) { g.fillStyle = DARK; g.beginPath(); g.ellipse(m[0], m[1], W * .13 * m[3], W * .17, 0, 0, 7); g.fill(); } return; }
    eyes(kit, g, base, ...e, 26, 14, W * .13); grin(kit, g, ...e, 27, -10, 16, false);
  });
  return { parts: kit.parts, joints: kit.joint(J, tips), thickness: { cuerpo: W, cabeza: W * .3 }, slots: { cabeza: P(...c)[2] + 1 }, skirt: 0 };
}

// ---------- Arañas ----------
function buildSpider(base, angle, pitch) {
  const kit = makeKit(base, angle, pitch, partsOf(base)), { P, part, fill, fillAll, tube, ell, on, capsule, facing, col, man, sil } = kit, { skin, accent } = base, b = base.bulk / 100, k0 = base.legK / 100, hk = base.headK / 100, y = -58 * k0, dark = shade(skin, -.18);
  const hd = [0, y + 2, 48], ab = [0, y - 22 * b, -72 * b], R = 25 * hk;
  const J = { cuerpo: [0, y, 0], cabeza: [0, y, 26], abdomen: [0, y - 6, -20] }, tips = { cuerpo: [0, 0, 26], cabeza: [0, 2, 40], abdomen: [0, -20, -88 * b] };
  part('cuerpo', P(0, y, 0)[2], 6, (g) => fill(g, ell([0, y, 2], 30 * b, 22 * b, 34), skin));
  part('abdomen', P(...ab)[2], 4, (g) => {
    if (base.spikes === 'espinas') fillAll(g, [[0, 80], [0, 45], [55, 45], [-55, 45], [120, 45], [-120, 45], [180, 40], [90, 10], [-90, 10], [150, 5], [-150, 5]].map(([lo, la]) => { const q = (a, d, f) => on(ab, 50 * b, 44 * b, 58 * b, lo + a, la + d, f); return poly(hull([q(-12, 0, .95), q(12, 0, .95), q(0, 12, .95), q(0, -12, .95), q(0, 0, 1.36)])); }), TOOTH);
    const e = ell(ab, 50 * b, 44 * b, 58 * b); fill(g, e, skin); if (man || sil) return; g.save(); g.clip(e);
    for (const [la0, w] of [[42, 26], [70, 20], [98, 26], [126, 17]]) { const q = []; for (let a = 0; a < 360; a += 30) q.push(on(ab, 50 * b, 44 * b, 58 * b, Math.cos(a / 57.3) * w * 1.1 + (la0 > 90 ? 180 : 0), (la0 > 90 ? 180 - la0 : la0) + Math.sin(a / 57.3) * w * .42)); const v = q.filter((p) => p[3] > 0); if (v.length > 3) { g.fillStyle = col(accent); g.fill(poly(hull(v))); } } g.restore();
  });
  part('cabeza', P(...hd)[2], 9, (g) => {
    if (base.headgear === 'cuernos') for (const k of [-1, 1]) fillAll(g, tube([[k * R * .5, hd[1] - R * .7, hd[2], R * .17], [k * R * .95, hd[1] - R * 1.4, hd[2] + 4, R * .1], [k * R * .8, hd[1] - R * 1.95, hd[2] + 10, 1]]), '#d8ccb0');
    const fangs = () => { for (const k of [-1, 1]) { fillAll(g, tube([[k * R * .38, hd[1] + R * .4, hd[2] + R * .7, R * .26], [k * R * .42, hd[1] + R * .95, hd[2] + R * 1.05, R * .19]]), dark); fill(g, capsule(P(k * R * .4, hd[1] + R, hd[2] + R * 1.05), P(k * R * .22, hd[1] + R * 1.55, hd[2] + R * .95), R * .13, 1), TOOTH); } };
    if (facing(0) < 0) fangs(); fill(g, ell(hd, R, R * .86, R), skin); if (facing(0) >= 0) fangs();
    if (!sil) for (const [lo, la, s] of [[15, 8, .23], [44, 14, .16], [16, 38, .13], [48, 40, .11]]) for (const k of [-1, 1]) { const q = on(hd, R, R * .86, R, k * lo, la); if (q[3] < .1) continue; g.fillStyle = man ? '#7d8696' : DARK; g.beginPath(); g.arc(q[0], q[1], R * s * 1.25, 0, 7); g.fill(); if (!man) { g.fillStyle = col(base.eyes); g.beginPath(); g.arc(q[0], q[1], R * s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(q[0] - R * s * .3, q[1] - R * s * .3, R * s * .28, 0, 7); g.fill(); } }
  });
  for (let i = 1; i <= 4; i++) for (const [s, k] of [['D', -1], ['I', 1]]) {
    const a = (52 - (i - 1) * 36) / 57.3, d = (r) => [k * Math.cos(a) * r, Math.sin(a) * r], root = [k * 20 * b, y, 18 - (i - 1) * 11], [x1, z1] = d(62 * k0), [x2, z2] = d(98 * k0), [x3, z3] = d(116 * k0), kn = [root[0] + x1, y - 46 * k0, root[2] + z1], an = [root[0] + x2, y + 6, root[2] + z2], ft = [root[0] + x3, -3, root[2] + z3], id = `pata${i}${s}`;
    J[id] = root; tips[id] = ft.map((v, j) => v - root[j]);
    part(id, P(...kn)[2], 0, (g) => { fillAll(g, tube([[...root, 7.5 * b], [...kn, 6 * b], [...an, 4.6 * b], [...ft, 1.6]]), dark); if (!man && !sil) { const q = P(...kn); fill(g, capsule(q, q, 6.4 * b, 6.4 * b), accent); } });
  }
  const thickness = { cuerpo: 24, cabeza: R, abdomen: 44 * b }; for (const id in J) thickness[id] ??= 9;
  return { parts: kit.parts, joints: kit.joint(J, tips), thickness, slots: {}, skirt: 0 };
}

// ---------- Serpientes ----------
function buildSnake(base, angle, pitch) {
  const kit = makeKit(base, angle, pitch, partsOf(base)), { P, part, fill, fillAll, tube, ell, on, facing, col, man, sil } = kit, { skin, accent } = base, b = base.bulk / 100, h = 31 * base.headK / 100, H = 104 * base.legK / 100, t = 17 * b;
  const n0 = [0, -46 * b, -12], n1 = [0, n0[1] - H, 10], hc = [0, n1[1] - h * .45, n1[2] + h * .5];
  const J = { cuerpo: [0, 0, 0], cuello: n0, cabeza: n1, cola: [26 * b, -13 * b, -48 * b] }, tips = { cuerpo: [0, -40, 0], cuello: n1.map((v, i) => v - n0[i]), cabeza: [0, hc[1] - n1[1], h * 1.4], cola: [54, 6, -46] };
  part('cola', P(50, -9, -68)[2], -3, (g) => { const c = J.cola; fillAll(g, tube([[c[0] - 12, c[1], c[2] + 5, t * .8], [c[0] + 20, c[1] + 2, c[2] - 26, t * .6], [c[0] + 44, c[1] + 6, c[2] - 28, t * .36], [c[0] + 60, c[1] + 3, c[2] - 50, 2]]), skin); if (base.spikes === 'espinas') fill(g, ell([c[0] + 60, c[1] + 2, c[2] - 50], 8, 8, 8), accent); });
  part('cuerpo', P(0, -20, 0)[2], 0, (g) => { // anillos enrollados, de abajo arriba
    for (const [y, r, w] of [[-15 * b, 58 * b, t], [-36 * b, 38 * b, t * .92]]) {
      const seg = Array.from({ length: 28 }, (_, i) => { const a = i / 14 * Math.PI, c = i + 1 === 28 ? 0 : (i + 1) / 14 * Math.PI, q = (v) => [Math.cos(v) * r, y, Math.sin(v) * r * .92, w]; return [P(...q((a + c) / 2))[2], a, tube([q(a), q(c)])[0]]; }).sort((x, z) => x[0] - z[0]);
      const back = seg.slice(0, 14).map((s) => s[2]), front = seg.slice(14).map((s) => s[2]); fillAll(g, back, shade(skin, -.12)); fillAll(g, front, skin);
      if (!man && !sil) for (const [, a] of seg.slice(14).filter((_, i) => i % 3 === 0)) { const q = P(Math.cos(a) * r, y - w * .45, Math.sin(a) * r * .92 + 3); g.fillStyle = col(accent); g.beginPath(); g.ellipse(q[0], q[1], w * .42, w * .26, 0, 0, 7); g.fill(); }
    }
  });
  const mid = n0.map((v, i) => (v + n1[i]) / 2);
  part('cuello', P(...mid)[2], 5, (g) => {
    const bodyN = tube([[n0[0], n0[1] + 14, n0[2] + 4, t], [mid[0], mid[1], mid[2] - 10, t * .92], [...n1, t * .82]]), hood = ell([0, n1[1] + H * .22, 2], h * 1.55, H * .34, 8);
    if (facing(0) >= 0) fill(g, hood, shade(skin, -.1)); fillAll(g, bodyN, skin); if (facing(0) < 0) { fill(g, hood, skin); if (!man && !sil && facing(0) < -.3) { const q = P(0, n1[1] + H * .2, -6); g.strokeStyle = col(accent); g.lineWidth = 6; g.beginPath(); g.ellipse(q[0], q[1], h * .5, H * .12, 0, 0, 7); g.stroke(); } }
    else if (!man && !sil) for (let i = 0; i < 6; i++) { const u = i / 6, q = P(0, n1[1] + 12 + u * H * .72, mid[2] - 10 * Math.sin(u * 3) + t * .9), w = t * (.62 + .1 * u) * Math.max(.3, facing(0)); g.fillStyle = col(shade(accent, .35)); g.beginPath(); g.ellipse(q[0], q[1], w, H * .045, 0, 0, 7); g.fill(); }
  });
  part('cabeza', P(...hc)[2], 10, (g) => {
    const jaw = [0, hc[1] + h * .2, hc[2] + h * .85], away = facing(0) < 0, tongue = () => { if (man || sil) return; const a = P(0, jaw[1] + 4, jaw[2] + h * .5), m = P(0, jaw[1] + 9, jaw[2] + h * 1.05); g.strokeStyle = col('#c23b4b'); g.lineWidth = 3; g.lineCap = 'round'; for (const k of [-1, 1]) { const e = P(k * 5, jaw[1] + 14, jaw[2] + h * 1.35); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(m[0], m[1]); g.lineTo(e[0], e[1]); g.stroke(); } };
    if (away) tongue();
    if (base.headgear === 'cuernos') for (const k of [-1, 1]) fillAll(g, tube([[k * h * .45, hc[1] - h * .45, hc[2], h * .17], [k * h * .8, hc[1] - h * 1.15, hc[2] - h * .3, h * .1], [k * h * .75, hc[1] - h * 1.6, hc[2] - h * .5, 1]]), '#d8ccb0');
    fillAll(g, [ell(hc, h * .95, h * .72, h * .95), ...tube([[0, hc[1] + h * .08, hc[2] + h * .2, h * .62], [...jaw, h * .42]])], skin);
    if (!away) { tongue(); if (!man && !sil) for (const k of [-1, 1]) { const a = [k * h * .3, jaw[1] + h * .16, jaw[2] + h * .28]; fill(g, poly([P(a[0] - 3, a[1], a[2]), P(a[0] + 3, a[1], a[2]), P(a[0], a[1] + h * .42, a[2])]), TOOTH, true); } }
    eyes(kit, g, base, hc, h * .95, h * .72, h * .95, 46, 24, h * .19);
  });
  return { parts: kit.parts, joints: kit.joint(J, tips), thickness: { cuerpo: 46, cuello: 16, cabeza: h, cola: 12 }, slots: {}, skirt: 0 };
}

// ---------- Catálogo ----------
export const SPIKES = { nada: 'No', espinas: 'Sí' }, WINGED = { nada: 'No', alas: 'De membrana', plumas: 'De plumas' };
Object.assign(DEFAULT_BASE, { spikes: 'nada', wings: 'nada' }); Object.assign(OPTIONS, { spikes: SPIKES, wings: WINGED });
const preset = (name, patch) => ({ name, base: patch });
const CLEAR = { face: 'auto', stance: 'natural', headK: 100, bulk: 100, legK: 100, item: 'nada', offhand: 'nada', headgear: 'nada', back: 'nada', beard: 'nada', mouth: 'normal', snout: 'nada', ears: 'normal', eyeStyle: 'normal', outfit: 'basica', hair: 'corto', hide: 'normal', spikes: 'nada', wings: 'nada', eyes: '#2b2f3a', skin: '#e9b48c' };
export const HEROES = {
  guerrero: preset('Guerrero', { stance: 'combate', body: 'heroico', outfit: 'cuero', hair: 'largo', beard: 'corta', item: 'espada', offhand: 'escudo', hairColor: '#3b2a20', top: '#5e2622', bottom: '#3a3430', boots: '#3a2a20', accent: '#8a2f28' }),
  caballero: preset('Caballero', { stance: 'heroica', body: 'heroico', outfit: 'armadura', headgear: 'yelmo', item: 'espada', offhand: 'escudoLargo', back: 'capa', top: '#27466f', bottom: '#2c323c', accent: '#27466f' }),
  caballeroOscuro: preset('Caballero oscuro', { stance: 'heroica', body: 'heroico', outfit: 'placas', headgear: 'cornudo', item: 'espadaMaldita', back: 'capaRota', eyeStyle: 'brillantes', eyes: '#ff5a2a', top: '#363a45', bottom: '#24222a', accent: '#8a2430', bulk: 110 }),
  paladin: preset('Paladín', { stance: 'heroica', body: 'robusto', outfit: 'armadura', headgear: 'granYelmo', item: 'martillo', offhand: 'escudoLargo', back: 'capaPiel', top: '#c9b987', bottom: '#3c414b', boots: '#5a4634', accent: '#8f7430', eyes: '#ffe9a8' }),
  templario: preset('Templario', { stance: 'heroica', body: 'heroico', outfit: 'malla', headgear: 'granYelmo', item: 'mandoble', back: 'capa', top: '#8a2028', bottom: '#4a443c', boots: '#3a2c22', accent: '#c9c1ae' }),
  barbaro: preset('Bárbaro', { stance: 'combate', body: 'gigante', outfit: 'pieles', hair: 'melena', beard: 'larga', headgear: 'cuernos', item: 'hachaDoble', hairColor: '#8a4a22', skin: '#c4875f', top: '#5a4634', bottom: '#4a3a2c', boots: '#5e4630', accent: '#5b2a22' }),
  berserker: preset('Berserker', { stance: 'combate', body: 'heroico', outfit: 'pieles', headgear: 'craneo', hair: 'melena', beard: 'larga', item: 'hacha', offhand: 'daga', eyeStyle: 'brillantes', eyes: '#ff3b2f', hairColor: '#2b2420', skin: '#b58667', bottom: '#38302a', boots: '#4a3a2e', accent: '#40332a', bulk: 115 }),
  valquiria: preset('Valquiria', { stance: 'heroica', body: 'atletica', outfit: 'armadura', headgear: 'alado', hair: 'trenzas', item: 'lanza', offhand: 'escudo', back: 'alasPlumas', hairColor: '#c9a86a', top: '#3b4f74', bottom: '#33384a', accent: '#d8d4ca' }),
  samurai: preset('Samurái', { stance: 'combate', body: 'normal', outfit: 'placas', headgear: 'kabuto', item: 'katana', back: 'capaRota', eyes: '#2b2320', top: '#6b2226', bottom: '#26242b', boots: '#2b2320', accent: '#b08a42' }),
  gladiador: preset('Gladiador', { face: 'curtido', stance: 'combate', body: 'heroico', outfit: 'tirantes', headgear: 'casco', item: 'tridente', offhand: 'escudo', skin: '#b87f58', top: '#5e4230', bottom: '#4a3a30', boots: '#6b4a32', accent: '#7a2a24', bulk: 110 }),
  mago: preset('Archimago', { body: 'esbelto', outfit: 'toga', headgear: 'sombrero', hair: 'largo', beard: 'larga', item: 'baston', back: 'capa', hairColor: '#c9cbd0', top: '#2f2f5e', bottom: '#26263f', boots: '#2b2433', accent: '#5fb4e8', eyes: '#8fd0ff' }),
  hechicera: preset('Hechicera', { body: 'atletica', outfit: 'vestido', hair: 'largo', headgear: 'corona', item: 'baston', offhand: 'llama', back: 'capaRota', hairColor: '#2a1c26', skin: '#dcb196', top: '#4e1d38', bottom: '#2c1a2c', boots: '#241a22', accent: '#d0683a', eyes: '#c96a2a' }),
  nigromante: preset('Nigromante', { body: 'esbelto', outfit: 'toga', headgear: 'capucha', item: 'bastonCraneo', offhand: 'libro', back: 'capaRota', eyeStyle: 'brillantes', eyes: '#7dff8a', skin: '#a9a594', hairColor: '#2b2326', top: '#23262b', bottom: '#1d1f24', boots: '#1f1b1f', accent: '#3f8f58' }),
  picaro: preset('Asesino', { stance: 'combate', body: 'normal', outfit: 'cazador', headgear: 'capucha', item: 'daga', offhand: 'daga', back: 'capaRota', hairColor: '#1f1b1c', top: '#2c2f33', bottom: '#24262a', boots: '#261f1c', accent: '#26302e', eyes: '#c9b27a' }),
  cazador: preset('Cazador de monstruos', { face: 'curtido', stance: 'combate', body: 'normal', outfit: 'cazador', headgear: 'ala', hair: 'largo', beard: 'corta', item: 'espada', back: 'espadon', hairColor: '#b9b6ae', top: '#2e2620', bottom: '#2c2a2a', boots: '#33261e', accent: '#6b2a22', eyes: '#d8a93a' }),
  elfa: preset('Arquera élfica', { body: 'atletica', outfit: 'cuero', hair: 'trenzas', ears: 'elfo', item: 'arco', back: 'carcaj', hairColor: '#cdb482', top: '#33472f', bottom: '#3e3a2c', boots: '#46362a', eyes: '#3f8a5a', accent: '#6f8a4a' }),
  druida: preset('Druida', { body: 'robusto', outfit: 'habito', headgear: 'craneo', beard: 'larga', item: 'baston', back: 'capaPiel', hairColor: '#6b5a44', top: '#3f4a30', bottom: '#33301f', boots: '#4a3a28', accent: '#8fbf4a', eyes: '#a8e05a' }),
  monje: preset('Inquisidor', { face: 'curtido', body: 'normal', outfit: 'habito', headgear: 'capucha', item: 'maza', offhand: 'farol', top: '#5a4a3a', bottom: '#3a3028', boots: '#33281f', accent: '#7a2626', hairColor: '#4a3a2c', eyes: '#3a2f2a' }),
  enano: preset('Enano de guerra', { stance: 'combate', body: 'enano', outfit: 'armadura', headgear: 'casco', beard: 'larga', item: 'hachaDoble', hairColor: '#8a4522', top: '#4f2c24', bottom: '#38322c', accent: '#9c7434' }),
  rey: preset('Rey guerrero', { stance: 'heroica', body: 'heroico', outfit: 'placas', headgear: 'corona', hair: 'largo', beard: 'larga', item: 'mandoble', back: 'capaPiel', hairColor: '#77736c', top: '#4b4d55', bottom: '#331d22', boots: '#6b5a48', accent: '#7a1f2a', eyes: '#4a5a6a' }),
  guardia: preset('Guardia', { body: 'normal', outfit: 'malla', headgear: 'casco', item: 'alabarda', top: '#c0a860', bottom: '#3a3a40', boots: '#3a2c22', accent: '#2f4f45' }),
  campesino: preset('Campesino', { body: 'normal', outfit: 'peto', hair: 'corto', headgear: 'paja', beard: 'corta', item: 'horca', hairColor: '#4a3524', skin: '#c08a64', top: '#8a7f66', bottom: '#4a5058', boots: '#3f2f24', accent: '#5a3a2a' }),
  granjera: preset('Granjera', { body: 'curvas', outfit: 'delantal', hair: 'trenzas', headgear: 'panuelo', offhand: 'cubo', item: 'azada', hairColor: '#5e3a24', skin: '#cf9f7a', top: '#5b6248', bottom: '#584038', boots: '#3f2f24', accent: '#7a3a2e' }),
  lenador: preset('Leñador', { body: 'robusto', outfit: 'tirantes', hair: 'corto', beard: 'larga', item: 'hacha', hairColor: '#4e2c1a', skin: '#bd8861', top: '#5a4030', bottom: '#33392f', boots: '#33261d', accent: '#4a5230' }),
  herrero: preset('Herrero', { body: 'robusto', outfit: 'delantal', hair: 'calvo', beard: 'larga', item: 'martillo', skin: '#9a6644', hairColor: '#241f1f', top: '#4a423b', bottom: '#3a332d', boots: '#2b231f', accent: '#7a4a2a' }),
  aldeano: preset('Aldeano', { body: 'normal', outfit: 'tunica', hair: 'corto', back: 'mochila', hairColor: '#4a3424', skin: '#c99872', top: '#6a5f42', bottom: '#463a2e', boots: '#3a2c22', accent: '#5e3d28' }),
};
export const MONSTERS = {
  demonio: preset('Señor demonio', { stance: 'amenazante', body: 'gigante', skin: '#7e2622', outfit: 'pieles', hide: 'escamas', hair: 'calvo', ears: 'elfo', headgear: 'cuernos', back: 'alas', mouth: 'dientes', eyeStyle: 'brillantes', item: 'espadaMaldita', top: '#2a1a20', bottom: '#241a1e', boots: '#33241f', eyes: '#ffb43a', accent: '#4a1a1e' }),
  caballeroMuerte: preset('Caballero de la muerte', { stance: 'heroica', body: 'heroico', skin: '#c9c0a4', hide: 'hueso', outfit: 'placas', headgear: 'corona', hair: 'calvo', eyeStyle: 'cuencas', item: 'mandoble', back: 'capaRota', offhand: 'escudoPuas', eyes: '#62d8ff', top: '#3d434f', bottom: '#20242c', boots: '#22252c', accent: '#2f4a66', bulk: 115 }),
  liche: preset('Liche', { body: 'esbelto', skin: '#bdb595', hide: 'hueso', outfit: 'toga', hair: 'calvo', headgear: 'corona', eyeStyle: 'cuencas', item: 'bastonCraneo', offhand: 'llama', back: 'capaRota', eyes: '#6dffb0', top: '#2d2440', bottom: '#221c30', boots: '#1f1b28', accent: '#3fae7a' }),
  segador: preset('Segador', { body: 'esbelto', skin: '#c9c0a4', hide: 'hueso', outfit: 'toga', hair: 'calvo', headgear: 'capucha', eyeStyle: 'cuencas', item: 'guadana', back: 'capaRota', eyes: '#ff4a3a', top: '#1f2025', bottom: '#18181c', boots: '#18181c', accent: '#26262c', bulk: 110 }),
  esqueleto: preset('Esqueleto guerrero', { stance: 'combate', body: 'normal', skin: '#cfc5a8', hide: 'hueso', outfit: 'huesos', hair: 'calvo', headgear: 'casco', eyeStyle: 'cuencas', item: 'espada', offhand: 'escudo', eyes: '#ff5a3a', boots: '#4a3828', accent: '#4e2a28' }),
  hombreLobo: preset('Hombre lobo', { stance: 'amenazante', body: 'heroico', skin: '#4a4644', hide: 'pelaje', outfit: 'desnudo', hair: 'melena', hairColor: '#2c2a2a', snout: 'lobo', mouth: 'dientes', eyes: '#ffcf3a', bulk: 125, headK: 115 }),
  minotauro: preset('Minotauro', { stance: 'amenazante', body: 'gigante', skin: '#5a3a28', hide: 'pelaje', outfit: 'pieles', hair: 'melena', headgear: 'cuernos', snout: 'toro', item: 'hachaDoble', hairColor: '#2a1c16', bottom: '#3a2a20', boots: '#4a3626', eyes: '#ff4a2a', accent: '#5b2a22', headK: 125 }),
  orco: preset('Orco', { stance: 'amenazante', body: 'gigante', skin: '#5f7346', outfit: 'pieles', hair: 'cresta', ears: 'elfo', mouth: 'colmillos', item: 'hachaDoble', hairColor: '#1f1b1b', top: '#4a3828', bottom: '#38302a', boots: '#3f3024', eyes: '#c23a1f', accent: '#4e2420', headK: 112 }),
  ogro: preset('Ogro', { stance: 'amenazante', body: 'gigante', skin: '#8a7a68', outfit: 'tirantes', hair: 'calvo', mouth: 'colmillos', item: 'maza', top: '#4a3a2c', bottom: '#3a3028', boots: '#33281f', eyes: '#d8b03a', bulk: 145, headK: 118, legK: 80 }),
  vampiro: preset('Vampiro', { stance: 'heroica', body: 'heroico', skin: '#c2b8b2', outfit: 'cazador', hair: 'largo', back: 'capa', mouth: 'dientes', eyeStyle: 'brillantes', item: 'espada', hairColor: '#1a171b', top: '#241c24', bottom: '#1c1a20', boots: '#1c181a', eyes: '#ff2f3a', accent: '#5a1420' }),
  gargola: preset('Gárgola', { stance: 'amenazante', body: 'heroico', skin: '#6f7178', hide: 'piedra', outfit: 'desnudo', hair: 'calvo', ears: 'elfo', headgear: 'cuernos', back: 'alas', mouth: 'dientes', eyeStyle: 'brillantes', eyes: '#ff8a3a', accent: '#5a5c64', bulk: 120 }),
  zombi: preset('No muerto', { stance: 'amenazante', body: 'normal', skin: '#76806a', outfit: 'tirantes', hair: 'largo', mouth: 'dientes', eyeStyle: 'cuencas', hairColor: '#2f2d2a', top: '#4a4438', bottom: '#33323a', boots: '#2b2823', eyes: '#d8e06a' }),
  duende: preset('Trasgo', { stance: 'combate', body: 'duende', skin: '#6d7f45', outfit: 'cuero', hair: 'calvo', ears: 'elfo', mouth: 'dientes', eyeStyle: 'brillantes', item: 'daga', offhand: 'daga', headgear: 'capucha', top: '#4a3828', bottom: '#38302a', boots: '#33271f', eyes: '#ffcf3a', accent: '#4e3a2a' }),
  reptil: preset('Hombre lagarto', { stance: 'combate', body: 'heroico', skin: '#4d6b4a', hide: 'escamas', outfit: 'tirantes', hair: 'calvo', snout: 'reptil', mouth: 'dientes', item: 'tridente', offhand: 'escudo', top: '#5a4630', bottom: '#4a3a2a', eyes: '#ffb52e', accent: '#7a4a2a', headK: 105 }),
  golem: preset('Gólem', { stance: 'amenazante', body: 'gigante', skin: '#74767c', hide: 'piedra', outfit: 'desnudo', hair: 'calvo', ears: 'ninguna', eyeStyle: 'cuencas', eyes: '#6fd8ff', headK: 95, bulk: 140, legK: 85 }),
  golemLava: preset('Gólem de lava', { stance: 'amenazante', body: 'gigante', skin: '#5a4a48', hide: 'lava', outfit: 'desnudo', hair: 'calvo', ears: 'ninguna', headgear: 'cuernos', eyeStyle: 'cuencas', eyes: '#ff7a24', bulk: 140 }),
  dragon: preset('Dragón', { skin: '#6e2320', accent: '#a9713a', eyes: '#ffd34a', headgear: 'cuernos', spikes: 'espinas', wings: 'alas' }),
  hidra: preset('Hidra', { skin: '#33544f', accent: '#8f9a5a', eyes: '#ffe04a', spikes: 'espinas' }),
  cerbero: preset('Cerbero', { skin: '#33292a', accent: '#5a3a30', eyes: '#ff5a24' }),
  manticora: preset('Mantícora', { skin: '#8a5a34', accent: '#4a2a1c', eyes: '#ffb52e', wings: 'alas', headgear: 'cuernos' }),
  grifo: preset('Grifo', { skin: '#7a5a38', accent: '#cbbd9c', eyes: '#ffc83a', wings: 'plumas' }),
  sabueso: preset('Sabueso infernal', { skin: '#6a4a44', hide: 'lava', accent: '#8a2f1f', eyes: '#ff8a24', spikes: 'espinas', headgear: 'cuernos' }),
  lobo: preset('Lobo huargo', { skin: '#5a5f68', accent: '#9a9ca0', eyes: '#ffc83a' }),
  jabali: preset('Jabalí de guerra', { skin: '#4a3a30', accent: '#7a6450', eyes: '#ff5a3a', spikes: 'espinas' }),
  oso: preset('Oso salvaje', { skin: '#4a3426', accent: '#7a5a40', eyes: '#e8a63f' }),
  serpiente: preset('Serpiente', { skin: '#465a34', accent: '#a9904a', eyes: '#ffb52e' }),
  arana: preset('Araña', { skin: '#2f2a35', accent: '#a83a2a', eyes: '#ff3a3f' }),
  escorpion: preset('Escorpión', { skin: '#3a2a26', accent: '#a85a24', eyes: '#ff8a3a' }),
  murcielago: preset('Murciélago vampiro', { skin: '#3a3038', accent: '#5e2a34', eyes: '#ff5a3a' }),
  ojo: preset('Ojo abisal', { skin: '#5a3048', accent: '#6e2f48', eyes: '#e8c23a', spikes: 'espinas' }),
  fantasma: preset('Espectro', { skin: '#3d4650', accent: '#5a7a8a', eyes: '#7df0ff' }),
  slime: preset('Limo devorador', { skin: '#4f8a4a', accent: '#a8d86a', eyes: '#ffe04a' }),
  elemental: preset('Elemental de fuego', { skin: '#5a4440', accent: '#c25a24', eyes: '#ff7a24' }),
};
// Familia de cada criatura y, para el acabado sencillo, la especie más parecida que tiene dibujo.
const CREATURES = { lobo: 'bestia', jabali: 'bestia', oso: 'bestia', dragon: 'bestia', cerbero: 'bestia', sabueso: 'bestia', manticora: 'bestia', grifo: 'bestia', hidra: 'bestia', slime: 'masa', fantasma: 'masa', elemental: 'masa', arana: 'aracnido', escorpion: 'aracnido', murcielago: 'volador', ojo: 'volador', serpiente: 'serpiente' };
const SIMPLE = { bestia: buildBeast, masa: buildBlob, aracnido: buildSpider, volador: buildFlyer, serpiente: buildSnake }, EPIC = { bestia: buildBeastEpic, masa: buildBlobEpic, aracnido: buildSpiderEpic, volador: buildFlyerEpic, serpiente: buildSnakeEpic }, NEAR = { cerbero: 'lobo', sabueso: 'lobo', manticora: 'oso', grifo: 'dragon', hidra: 'dragon', elemental: 'fantasma', escorpion: 'arana' }, plain = (b) => ({ ...b, species: NEAR[b.species] ?? b.species });
Object.assign(OPTIONS, { species: { '': 1, ...MONSTERS, ...WEAPONS, ...VFX }, kind: { personaje: 1, monstruo: 1, arma: 1, efecto: 1 }, metal: METALS, effect: EFFECTS, guard: GUARDS, orn: ORNAMENTS, emblem: EMBLEMS, place: PLACES });
export { EFFECTS, EFFECT_COLOR, EMBLEMS, GROUPS, GUARDS, METALS, METAL_COLOR, ORNAMENTS, PLACES, WEAPONS, isShield } from './forge.mjs';
export const isWeapon = (base) => base.kind === 'arma';
// Un proyecto de efecto no tiene cuerpo: su diseño está en P.fx y usa un esqueleto vacío.
const isEffect = (base) => base.kind === 'efecto';
// Lee una base guardada: solo pasan las opciones que existen, los números razonables y los colores válidos.
export function cleanBase(raw, start = {}) {
  const D = DEFAULT_BASE, base = { ...D, ...start }, hex = /^#[0-9a-f]{6}$/i; if (!raw || typeof raw !== 'object') return base;
  for (const k in D) { const v = raw[k]; if (v == null || D[k] === null) continue; if (k in OPTIONS ? Object.hasOwn(OPTIONS[k], v) : typeof D[k] === 'number' ? Number.isFinite(v) : hex.test(v)) base[k] = typeof D[k] === 'number' ? Math.max(60, Math.min(160, v)) : v; }
  const cat = { monstruo: MONSTERS, arma: WEAPONS, efecto: VFX }[base.kind]; if (!cat) base.species = ''; else if (!Object.hasOwn(cat, base.species)) base.species = Object.keys(cat)[0];
  if (!isWeapon(base) && !isEffect(base)) for (const k of ['forged', 'forgedOff']) { const f = raw[k]; if (f && typeof f === 'object' && Object.hasOwn(WEAPONS, f.species)) base[k] = { ...cleanBase({ ...f, kind: 'arma' }), name: String(f.name ?? WEAPONS[f.species].name).slice(0, 60) }; }
  return base;
}
export const presetBase = (kind, id, style = 'epico') => kind === 'efecto' ? { ...DEFAULT_BASE, ...WEAPON_CLEAR, kind, species: id, style } : kind === 'arma' ? { ...DEFAULT_BASE, ...WEAPON_CLEAR, ...WEAPONS[id].base, kind, species: id, style } : ({ ...DEFAULT_BASE, ...CLEAR, ...(kind === 'monstruo' ? MONSTERS : HEROES)[id].base, kind, species: kind === 'monstruo' ? id : '', style });
export const isCreature = (base) => base.kind === 'monstruo' && base.species in CREATURES;
export function rigOf(base) {
  if (isWeapon(base) || isEffect(base)) return 'arma';
  if (!isCreature(base)) return 'humanoide'; const f = CREATURES[base.species];
  return f === 'bestia' ? (base.wings !== 'nada' ? 'dragon' : 'cuadrupedo') : f;
}
const cacheParts = {};
export const bonesOf = (base) => RIGS[rigOf(base)];
export const partsOf = (base) => { const r = rigOf(base); return r === 'humanoide' ? PARTS : (cacheParts[r] ??= bonesAsParts(r)); };
const epic = (b) => b.detail === 'epico';
export const buildBase = (base, angle, pitch, res) => (isEffect(base) ? { parts: [], slots: {}, skirt: false, joints: Object.fromEntries(bonesOf(base).map((b) => [b.id, { x: STAGE.cx, y: STAGE.ground, z: 0, tip: [0, -1, 0] }])) } : isWeapon(base) ? buildWeapon(base, angle, pitch, res, partsOf(base)) : isCreature(base) ? (epic(base) ? EPIC[CREATURES[base.species]](base, angle, pitch, res, partsOf(base), base.wings !== 'nada') : SIMPLE[CREATURES[base.species]](plain(base), angle, pitch)) : epic(base) ? buildEpic(base, angle, pitch, res) : buildHumanoid(base, angle, pitch));
// Alto del personaje y recorrido vertical de las patas: escalan los movimientos.
export function metrics(base) {
  if (isWeapon(base) || isEffect(base)) return { height: 430, leg: 120 };
  if (!isCreature(base)) return epic(base) ? epicMetrics(base) : humanMetrics(base); const r = rigOf(base);
  if (r === 'cuadrupedo' || r === 'dragon') { const D = epic(base) ? beastSize(base) : beastSpec(plain(base)); return { height: D.leg + D.r * 2 + D.neck + D.head, leg: D.leg }; }
  return { height: { volador: 260, masa: base.species === 'slime' || !epic(base) ? 150 : 250, aracnido: 130, serpiente: 200 }[r], leg: r === 'volador' ? 150 * base.legK / 100 : 58 * base.legK / 100 };
}
