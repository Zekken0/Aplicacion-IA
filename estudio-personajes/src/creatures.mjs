// Monstruos: criaturas con esqueleto propio, perfiles listos y punto de entrada común para dibujar cualquier personaje.
import { RIGS } from './core.mjs';
import { DEFAULT_BASE, OPTIONS, PARTS, buildHumanoid, hull, makeKit, metrics as humanMetrics, poly, shade } from './base.mjs';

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
export const SPIKES = { nada: 'No', espinas: 'Sí' }, WINGED = { nada: 'No', alas: 'Sí' };
Object.assign(DEFAULT_BASE, { spikes: 'nada', wings: 'nada' }); Object.assign(OPTIONS, { spikes: SPIKES, wings: WINGED });
const preset = (name, patch) => ({ name, base: patch });
const CLEAR = { headK: 100, bulk: 100, legK: 100, item: 'nada', offhand: 'nada', headgear: 'nada', back: 'nada', beard: 'nada', mouth: 'normal', snout: 'nada', ears: 'normal', eyeStyle: 'normal', outfit: 'basica', hair: 'corto', spikes: 'nada', wings: 'nada', eyes: '#2b2f3a', skin: '#e9b48c' };
export const HEROES = {
  aldeano: preset('Aldeano', { body: 'normal', outfit: 'tunica', hair: 'corto', hairColor: '#6b4428', top: '#8a7a4f', bottom: '#5a4634', boots: '#4a3526', accent: '#a9502f' }),
  campesino: preset('Campesino', { body: 'normal', outfit: 'peto', hair: 'corto', headgear: 'paja', item: 'horca', hairColor: '#7a4c2b', top: '#d9c79a', bottom: '#4b6a86', boots: '#5b3b2c', accent: '#a9402f' }),
  granjera: preset('Granjera', { body: 'curvas', outfit: 'delantal', hair: 'coleta', headgear: 'panuelo', offhand: 'cubo', hairColor: '#a3582c', top: '#7f9a5b', bottom: '#8a5648', boots: '#5b3b2c', accent: '#c4583f' }),
  lenador: preset('Leñador', { body: 'robusto', outfit: 'cuero', hair: 'corto', beard: 'larga', item: 'hacha', hairColor: '#8a3f1f', top: '#a03a2f', bottom: '#3c4a3a', boots: '#3d2c22', accent: '#5c6b3a' }),
  herrero: preset('Herrero', { body: 'robusto', outfit: 'delantal', hair: 'calvo', beard: 'corta', item: 'martillo', skin: '#c98a5e', hairColor: '#2b2326', top: '#5d5148', bottom: '#4a4038', boots: '#2f2622' }),
  tabernera: preset('Tabernera', { body: 'atletica', outfit: 'vestido', hair: 'mono', hairColor: '#c98a3a', top: '#5b7f6a', bottom: '#3c4a3a', boots: '#5b3b2c', offhand: 'farol' }),
  guerrero: preset('Guerrero', { body: 'heroico', outfit: 'cuero', hair: 'coleta', beard: 'corta', item: 'espada', offhand: 'escudo', hairColor: '#5a3620', top: '#7a2f2a', bottom: '#4a4038', boots: '#3d2c22', accent: '#a5392f' }),
  barbaro: preset('Bárbaro', { body: 'gigante', outfit: 'tirantes', hair: 'largo', beard: 'larga', headgear: 'cuernos', item: 'hacha', hairColor: '#b5652a', skin: '#d99a70', top: '#6b4a32', bottom: '#5a4634', boots: '#7a5a3a' }),
  caballero: preset('Caballero', { body: 'heroico', outfit: 'armadura', headgear: 'yelmo', item: 'espada', offhand: 'escudoLargo', back: 'capa', top: '#2f5b93', bottom: '#3c4452', accent: '#2f5b93' }),
  paladin: preset('Paladín', { body: 'robusto', outfit: 'armadura', headgear: 'casco', item: 'maza', offhand: 'escudoLargo', back: 'capa', beard: 'corta', hairColor: '#d9a441', top: '#e2c46a', bottom: '#5a606c', accent: '#d9b84a' }),
  mago: preset('Mago', { body: 'esbelto', outfit: 'toga', headgear: 'sombrero', hair: 'largo', beard: 'larga', item: 'baston', hairColor: '#d5d8de', top: '#4a3f8a', bottom: '#33335c', boots: '#3a2f4a', accent: '#6f5fc4' }),
  hechicera: preset('Hechicera', { body: 'atletica', outfit: 'toga', hair: 'largo', item: 'baston', back: 'capa', eyeStyle: 'grandes', hairColor: '#7a2f4f', top: '#8a2f4f', bottom: '#4c2a44', boots: '#3a2433', accent: '#d08a3f' }),
  picaro: preset('Pícaro', { body: 'esbelto', outfit: 'cuero', headgear: 'capucha', item: 'daga', back: 'capa', hairColor: '#2b2326', top: '#3f4a44', bottom: '#2f3338', boots: '#2b2320', accent: '#35564a' }),
  elfa: preset('Elfa', { body: 'atletica', outfit: 'tunica', hair: 'largo', ears: 'elfo', item: 'lanza', eyeStyle: 'grandes', hairColor: '#e0c072', top: '#4f7f4a', bottom: '#6b5a3f', boots: '#5b4630', eyes: '#2f6a4a', accent: '#8fae5a' }),
  enano: preset('Enano', { body: 'enano', outfit: 'armadura', headgear: 'casco', beard: 'larga', item: 'hacha', hairColor: '#c0672a', top: '#8a5a2f', bottom: '#4a4038', accent: '#c9973f' }),
  rey: preset('Rey', { body: 'normal', outfit: 'toga', headgear: 'corona', beard: 'corta', back: 'capa', hairColor: '#8d8f96', top: '#8a2a35', bottom: '#4c2a44', boots: '#3d2c22', accent: '#b8893a' }),
};
export const MONSTERS = {
  lobo: preset('Lobo', { skin: '#7c8494', accent: '#d5d8de', eyes: '#f2c14a' }),
  jabali: preset('Jabalí', { skin: '#7a563f', accent: '#b58c68', eyes: '#e2603f', spikes: 'espinas' }),
  oso: preset('Oso', { skin: '#6b4630', accent: '#a57c57', eyes: '#e8a63f' }),
  dragon: preset('Dragón', { skin: '#a83b35', accent: '#e8b45a', eyes: '#f7e36a', headgear: 'cuernos', spikes: 'espinas', wings: 'alas' }),
  slime: preset('Slime', { skin: '#5fc27a', accent: '#c9f29a', eyes: '#f7f3e3' }),
  fantasma: preset('Fantasma', { skin: '#dfe6f5', accent: '#8fa6d8', eyes: '#8fd8ff' }),
  arana: preset('Araña', { skin: '#453a55', accent: '#d8513f', eyes: '#e5484d' }),
  murcielago: preset('Murciélago', { skin: '#5a4468', accent: '#a8627a', eyes: '#f2c14a' }),
  ojo: preset('Ojo flotante', { skin: '#8a4a7a', accent: '#c9728f', eyes: '#58a86a' }),
  serpiente: preset('Serpiente', { skin: '#6f9a4a', accent: '#e3c65a', eyes: '#f2a33d' }),
  orco: preset('Orco', { body: 'gigante', skin: '#7f9f58', outfit: 'cuero', hair: 'coleta', ears: 'elfo', mouth: 'colmillos', item: 'hacha', hairColor: '#2b2326', top: '#5a4634', bottom: '#4a4038', boots: '#3d2c22', eyes: '#a3261f', headK: 125 }),
  duende: preset('Duende', { body: 'duende', skin: '#93b858', outfit: 'tirantes', hair: 'cresta', ears: 'elfo', mouth: 'dientes', item: 'daga', hairColor: '#7a2f2a', top: '#7a5a3a', bottom: '#5a4634', boots: '#4a3526', eyes: '#8a1f1f' }),
  esqueleto: preset('Esqueleto', { body: 'esbelto', skin: '#e6dfc8', outfit: 'huesos', hair: 'calvo', eyeStyle: 'cuencas', item: 'espada', offhand: 'escudo', eyes: '#e5484d', boots: '#5b4630', accent: '#6b3f3a' }),
  zombi: preset('Zombi', { body: 'normal', skin: '#8fa383', outfit: 'tirantes', hair: 'rizado', mouth: 'dientes', eyeStyle: 'cuencas', hairColor: '#4a4a3f', top: '#6b6a55', bottom: '#4b4a5a', boots: '#3d3a33', eyes: '#e8e06a' }),
  demonio: preset('Demonio', { body: 'heroico', skin: '#b5403a', outfit: 'tirantes', hair: 'calvo', ears: 'elfo', headgear: 'cuernos', back: 'alas', mouth: 'colmillos', item: 'horca', top: '#3a2230', bottom: '#2f2028', boots: '#231a1f', eyes: '#f2c14a', accent: '#7a2433' }),
  minotauro: preset('Minotauro', { body: 'gigante', skin: '#7a5238', outfit: 'cuero', hair: 'puntas', ears: 'elfo', headgear: 'cuernos', snout: 'hocico', item: 'martillo', hairColor: '#3a2620', top: '#5a4634', bottom: '#4a3526', boots: '#2b2320', eyes: '#c2362b', headK: 140 }),
  golem: preset('Gólem', { body: 'gigante', skin: '#8d9099', outfit: 'tirantes', hair: 'calvo', ears: 'ninguna', eyeStyle: 'cuencas', top: '#7b7f8a', bottom: '#6d717c', boots: '#5d616b', eyes: '#6fd8ff', headK: 90, bulk: 120 }),
};
const CREATURES = { lobo: buildBeast, jabali: buildBeast, oso: buildBeast, dragon: buildBeast, slime: buildBlob, fantasma: buildBlob, arana: buildSpider, murcielago: buildFlyer, ojo: buildFlyer, serpiente: buildSnake };
Object.assign(OPTIONS, { species: { '': 1, ...MONSTERS }, kind: { personaje: 1, monstruo: 1 } });
export const presetBase = (kind, id, style = 'contorno') => ({ ...DEFAULT_BASE, ...CLEAR, ...(kind === 'monstruo' ? MONSTERS : HEROES)[id].base, kind, species: kind === 'monstruo' ? id : '', style });
export const isCreature = (base) => base.kind === 'monstruo' && base.species in CREATURES;
export function rigOf(base) {
  if (!isCreature(base)) return 'humanoide'; const f = CREATURES[base.species];
  return f === buildBeast ? (base.wings === 'alas' ? 'dragon' : 'cuadrupedo') : f === buildBlob ? 'masa' : f === buildSpider ? 'aracnido' : f === buildFlyer ? 'volador' : 'serpiente';
}
const cacheParts = {};
export const bonesOf = (base) => RIGS[rigOf(base)];
export const partsOf = (base) => { const r = rigOf(base); return r === 'humanoide' ? PARTS : (cacheParts[r] ??= bonesAsParts(r)); };
export const buildBase = (base, angle, pitch) => (isCreature(base) ? CREATURES[base.species] : buildHumanoid)(base, angle, pitch);
// Alto del personaje y recorrido vertical de las patas: escalan los movimientos.
export function metrics(base) {
  if (!isCreature(base)) return humanMetrics(base); const r = rigOf(base);
  if (r === 'cuadrupedo' || r === 'dragon') { const D = beastSpec(base); return { height: D.leg + D.r * 2 + D.neck + D.head, leg: D.leg }; }
  return { height: { volador: 260, masa: 150, aracnido: 130, serpiente: 200 }[r], leg: r === 'volador' ? 150 * base.legK / 100 : 58 * base.legK / 100 };
}
