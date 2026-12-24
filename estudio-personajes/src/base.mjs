// Cuerpos base: volúmenes sencillos en 3D que se dibujan como piezas 2D desde cualquier dirección.
import { cameraMatrix, vec3 } from './core.mjs';
export const STAGE = { w: 512, h: 640, cx: 256, ground: 560 };
export const RES = 2;

export const BODIES = {
  heroico: { name: 'Heroico', head: 40, thigh: 82, shin: 82, torso: 120, shoulder: 52, waist: 30, depth: 30, arm: 62, limb: 15 },
  normal: { name: 'Normal', head: 47, thigh: 68, shin: 68, torso: 104, shoulder: 42, waist: 29, depth: 28, arm: 53, limb: 14 },
  chibi: { name: 'Chibi', head: 78, thigh: 32, shin: 34, torso: 74, shoulder: 36, waist: 33, depth: 32, arm: 35, limb: 15 },
  robusto: { name: 'Robusto', head: 43, thigh: 58, shin: 60, torso: 122, shoulder: 62, waist: 52, depth: 42, arm: 58, limb: 21 },
  esbelto: { name: 'Esbelto', head: 42, thigh: 84, shin: 86, torso: 108, shoulder: 34, waist: 22, depth: 22, arm: 60, limb: 10.5 },
};
export const STYLES = { contorno: 'Con contorno', plano: 'Plano', maniqui: 'Maniquí (boceto)' };
export const HAIRS = { corto: 'Corto', puntas: 'En puntas', largo: 'Largo', coleta: 'Coleta', calvo: 'Sin pelo' };
export const ITEMS = { nada: 'Nada', espada: 'Espada', baston: 'Bastón' };
export const DEFAULT_BASE = { body: 'normal', style: 'contorno', hair: 'corto', item: 'nada', skin: '#e9b48c', hairColor: '#4a2f2a', top: '#c8453b', bottom: '#33425c', boots: '#5b3b2c', eyes: '#2b2f3a' };

export const PARTS = [
  ['peloTrasero', 'Pelo trasero', 'cabeza'], ['cabeza', 'Cabeza', 'cabeza'], ['torso', 'Torso', 'torso'], ['cadera', 'Cadera', 'cadera'],
  ['brazoD', 'Brazo derecho', 'brazoD'], ['antebrazoD', 'Antebrazo derecho', 'antebrazoD'], ['objeto', 'Objeto en la mano', 'antebrazoD'],
  ['brazoI', 'Brazo izquierdo', 'brazoI'], ['antebrazoI', 'Antebrazo izquierdo', 'antebrazoI'],
  ['musloD', 'Muslo derecho', 'musloD'], ['pantorrillaD', 'Pantorrilla derecha', 'pantorrillaD'],
  ['musloI', 'Muslo izquierdo', 'musloI'], ['pantorrillaI', 'Pantorrilla izquierda', 'pantorrillaI'],
].map(([id, name, bone]) => ({ id, name, bone }));

const RAD = Math.PI / 180;
export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), t = f < 0 ? 0 : 255, a = Math.abs(f);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * a)).join(',')})`;
}
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const h = [];
    for (const q of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); }
    h.pop(); return h;
  };
  return [...half(p), ...half(p.reverse())];
}
const poly = (pts) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };

export function trim(canvas, scale = RES) {
  const { width: w, height: h } = canvas, d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const c = newCanvas(x1 - x0 + 1, y1 - y0 + 1);
  c.getContext('2d').drawImage(canvas, -x0, -y0);
  return { canvas: c, x: x0 / scale, y: y0 / scale, w: c.width / scale, h: c.height / scale };
}
export function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }

export const metrics = (base) => {
  const B = BODIES[base.body] ?? BODIES.normal, foot = 13, hip = -(B.thigh + B.shin + foot), neck = hip - B.torso;
  return { B, foot, hip, neck, headY: neck - B.head * .86, height: -(neck - B.head * 1.86), leg: B.thigh + B.shin };
};

export function buildBase(base, angle, pitch) {
  const { B, foot, hip, neck, headY } = metrics(base), C = cameraMatrix(angle, pitch);
  const P = (x, y, z) => { const v = vec3(C, x, y, z); return [v[0] + STAGE.cx, v[1] + STAGE.ground, v[2]]; };
  const man = base.style === 'maniqui', line = base.style === 'plano' ? 0 : man ? 1.6 : 3.2;
  const col = (c) => (man ? '#c9ced8' : c);
  const skin = col(base.skin), hairC = col(base.hairColor), top = col(base.top), bottom = col(base.bottom), boots = col(base.boots);
  const parts = [];

  function part(id, z, bias, draw) {
    const c = newCanvas(STAGE.w * RES, STAGE.h * RES), g = c.getContext('2d');
    g.scale(RES, RES); g.lineJoin = g.lineCap = 'round';
    draw(g);
    const t = trim(c), def = PARTS.find((p) => p.id === id);
    if (t) parts.push({ ...def, ...t, depth: z + bias });
  }
  const outline = (color) => (man ? '#7d8696' : shade(color, -.62));
  const fill = (g, path, color, noLine) => {
    if (line && !noLine) { g.strokeStyle = outline(color); g.lineWidth = line * 2; g.stroke(path); }
    g.fillStyle = color; g.fill(path);
    // Sombra suave en el lado contrario a la luz.
    g.save(); g.clip(path); g.translate(line ? 7 : 6, 5); g.fillStyle = 'rgba(20,16,50,.16)';
    const inv = new Path2D(); inv.rect(-900, -900, 2400, 2400); inv.addPath(path); g.translate(-14, -9); g.fill(inv, 'evenodd'); g.restore();
  };
  const capsule = (a, b, r0, r1) => {
    const pts = [];
    for (let i = 0; i < 28; i++) { const t = (i / 28) * Math.PI * 2; pts.push([a[0] + Math.cos(t) * r0, a[1] + Math.sin(t) * r0], [b[0] + Math.cos(t) * r1, b[1] + Math.sin(t) * r1]); }
    return poly(hull(pts));
  };
  // Tronco: anillos elípticos a varias alturas y su contorno.
  const rings = (list) => poly(hull(list.flatMap(([y, w, d]) => Array.from({ length: 40 }, (_, i) => P(Math.cos(i / 40 * Math.PI * 2) * w, y, Math.sin(i / 40 * Math.PI * 2) * d)))));
  const mid = (a, b) => (a[2] + b[2]) / 2;

  const J = { cadera: [0, hip - 6, 0], torso: [0, hip - 10, 0], cabeza: [0, neck + 2, 0] }, tips = { cadera: [0, 14, 0], torso: [0, -B.torso * .55, 0], cabeza: [0, headY - neck, 0] };
  const hand = {};
  for (const [s, k] of [['D', -1], ['I', 1]]) {
    const lx = k * (B.waist * .52), sx = k * (B.shoulder + B.limb * .25), sy = neck + 15, ex = sx + k * 5;
    J['muslo' + s] = [lx, hip, 0]; J['pantorrilla' + s] = [lx, hip + B.thigh, 0];
    J['brazo' + s] = [sx, sy, 0]; J['antebrazo' + s] = [ex, sy + B.arm, 0];
    tips['muslo' + s] = [0, B.thigh, 0]; tips['pantorrilla' + s] = [0, B.shin, 0];
    tips['brazo' + s] = [k * 5, B.arm, 0]; tips['antebrazo' + s] = [k * 2, B.arm, 0];
    const h0 = P(lx, hip, 0), kn = P(lx, hip + B.thigh, 0), an = P(lx, hip + B.thigh + B.shin, 0), toe = P(lx + k * 2, -foot + 3, B.limb * 1.15);
    part('muslo' + s, mid(h0, kn), -4, (g) => fill(g, capsule(h0, kn, B.limb * 1.12, B.limb * .92), bottom));
    part('pantorrilla' + s, mid(kn, an), -3, (g) => {
      fill(g, capsule(kn, an, B.limb * .92, B.limb * .78), bottom);
      const cuff = P(lx, hip + B.thigh + B.shin * .52, 0), boot = new Path2D(); boot.addPath(capsule(cuff, an, B.limb * .98, B.limb * .86)); boot.addPath(capsule(an, toe, B.limb * .86, B.limb * .7));
      fill(g, boot, boots);
      fill(g, capsule(an, toe, B.limb * .86, B.limb * .7), boots, true); fill(g, capsule(cuff, an, B.limb * .98, B.limb * .84), boots, true);
    });
    const a0 = P(sx, sy, 0), a1 = P(ex, sy + B.arm, 0), a2 = P(ex + k * 2, sy + B.arm * 1.86, 0); hand[s] = [ex + k * 2, sy + B.arm * 1.92, 0];
    part('brazo' + s, mid(a0, a1), 3, (g) => fill(g, capsule(a0, a1, B.limb, B.limb * .82), top));
    part('antebrazo' + s, mid(a1, a2), 4, (g) => {
      fill(g, capsule(a1, a2, B.limb * .8, B.limb * .68), skin);
      const h = P(...hand[s]); fill(g, capsule(h, h, B.limb * .86, B.limb * .86), skin);
      const c = P(ex, sy + B.arm * 1.12, 0); fill(g, capsule(a1, c, B.limb * .86, B.limb * .84), top);
    });
  }

  part('cadera', P(0, hip, 0)[2], -2, (g) => fill(g, rings([[hip - 16, B.waist, B.depth * .9], [hip + 4, B.waist * 1.08, B.depth], [hip + 14, B.waist * .8, B.depth * .75]]), bottom));
  const profile = [[neck + 4, B.shoulder * .55, B.depth * .6], [neck + 14, B.shoulder * .95, B.depth * .92], [neck + B.torso * .42, (B.shoulder + B.waist) * .5, B.depth], [hip - 6, B.waist * 1.04, B.depth * .95]];
  const at = (y) => { for (let i = 1; i < profile.length; i++) if (y <= profile[i][0]) { const [a, b] = [profile[i - 1], profile[i]], u = (y - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; } return profile.at(-1).slice(1); };
  const onTorso = (lon, y) => { const [w, d] = at(y); return P(Math.sin(lon * RAD) * w, y, Math.cos(lon * RAD) * d); };
  const facing = (lon) => vec3(C, Math.sin(lon * RAD), 0, Math.cos(lon * RAD))[2];
  part('torso', P(0, neck + B.torso / 2, 0)[2], 0, (g) => {
    const n0 = P(0, neck - 8, 0), n1 = P(0, neck + 8, 0);
    fill(g, capsule(n0, n1, B.limb * .78, B.limb * .85), skin);
    const body = rings(profile); fill(g, body, top);
    g.save(); g.clip(body);
    // Cinturón y costura: detalles que indican hacia dónde mira.
    const belt = [], yb = hip - 13;
    for (let l = 0; l < 360; l += 6) if (facing(l) > -.05) belt.push(onTorso(l, yb));
    belt.sort((a, b) => a[0] - b[0]); g.strokeStyle = man ? '#97a0b0' : shade(base.boots, -.2); g.lineWidth = 9; g.beginPath(); belt.forEach((q) => g.lineTo(q[0], q[1])); g.stroke();
    if (facing(0) > .1) {
      g.strokeStyle = man ? '#8c95a5' : shade(base.top, -.38); g.lineWidth = 2.5; g.beginPath();
      for (let y = neck + 12; y < hip - 18; y += 6) { const q = onTorso(0, y); g.lineTo(q[0], q[1]); } g.stroke();
      if (!man) { g.fillStyle = '#e8c15a'; const q = onTorso(0, yb); g.fillRect(q[0] - 6 * Math.max(.4, facing(0)), q[1] - 5, 12 * Math.max(.4, facing(0)), 10); }
    }
    g.restore();
  });

  // Cabeza: puntos sobre una esfera, así cara y pelo giran con el personaje.
  const R = B.head, hc = P(0, headY, 0);
  const sph = (lon, lat, r = R) => P(Math.sin(lon * RAD) * Math.cos(lat * RAD) * r * .94, headY - Math.sin(lat * RAD) * r, Math.cos(lon * RAD) * Math.cos(lat * RAD) * r);
  const seen = (q) => q[2] - hc[2];
  // El pelo es la zona de la esfera por encima de una línea que da la vuelta a la cabeza.
  const hairShape = (edge, r) => {
    const f = (lon) => { const l = ((lon + 540) % 360) - 180; let i = 1; while (i < edge.length - 1 && edge[i][0] < l) i++; const [p, q] = [edge[i - 1], edge[i]]; return p[1] + (q[1] - p[1]) * (l - p[0]) / (q[0] - p[0]); };
    const q = Array.from({ length: 180 }, (_, i) => sph(i * 2, f(i * 2), r)), vis = q.map((v) => seen(v) >= 0);
    if (!vis.includes(true)) return ball(r);
    if (!vis.includes(false)) return poly(q);
    let best = [];
    for (let i = 0; i < 180; i++) if (vis[i] && !vis[(i + 179) % 180]) { const run = []; for (let j = i; vis[j % 180]; j++) run.push(q[j % 180]); if (run.length > best.length) best = run; }
    // Se cierra por el borde de la cabeza, pasando por arriba.
    const ang = (v) => Math.atan2(v[1] - hc[1], v[0] - hc[0]), T = Math.PI * 2, a0 = ang(best.at(-1)), a1 = ang(best[0]), cw = (x) => ((x % T) + T) % T;
    const span = cw(a1 - a0), dir = cw(-Math.PI / 2 - a0) < span ? span : span - T;
    for (let i = 0; i <= 40; i++) { const t = a0 + dir * i / 40; best.push([hc[0] + Math.cos(t) * r * .96, hc[1] + Math.sin(t) * r]); }
    return poly(best);
  };
  const ball = (r) => { const p = new Path2D(); p.ellipse(hc[0], hc[1], r * .95, r, 0, 0, Math.PI * 2); return p; };
  const hair = man ? 'calvo' : base.hair;
  if (hair === 'largo' || hair === 'coleta') {
    const c = hair === 'largo' ? P(0, headY + R * .75, -R * .72) : P(0, headY + R * .4, -R * 1.12);
    part('peloTrasero', c[2], hair === 'largo' && facing(0) < 0 ? 28 : 0, (g) => {
      if (hair === 'largo') {
        const pts = []; for (const [y, w, d] of [[-R * .5, .9, .8], [R * .5, .98, .8], [R * 1.35, 1.12, .6], [R * 1.75, .85, .4]]) for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; pts.push(P(Math.cos(t) * R * w, headY + y, -R * .45 + Math.sin(t) * R * d * .6)); }
        fill(g, poly(hull(pts)), hairC);
      } else { const a = P(0, headY - R * .25, -R * .95), b = P(0, headY + R * .55, -R * 1.35), d = P(0, headY + R * 1.35, -R * 1.1); fill(g, capsule(a, b, R * .2, R * .3), hairC); fill(g, capsule(b, d, R * .3, R * .07), hairC); }
    });
  }
  part('cabeza', hc[2], 25, (g) => {
    if (hair === 'puntas') for (const [lo, la] of [[0, 62], [50, 45], [-50, 45], [100, 38], [-100, 38], [150, 30], [-150, 30], [180, 55], [90, 72], [-90, 72], [180, 5], [130, -5], [-130, -5]]) {
      const a = sph(lo - 24, la, R), b = sph(lo + 24, la, R), c = sph(lo, la - 16, R), t = sph(lo + 8, la + 10, R * 1.42);
      fill(g, poly(hull([a, b, c, t])), hairC);
    }
    fill(g, ball(R), skin);
    if (hair !== 'calvo') {
      const fringe = hair === 'puntas' ? [[-66, 0], [-52, 28], [-36, 6], [-20, 32], [-4, 8], [14, 34], [32, 8], [50, 28], [66, 0]] : hair === 'corto' ? [[-62, 12], [-50, 24], [-20, 32], [18, 20], [44, 28], [62, 12]] : [[-58, 4], [-44, 28], [-8, 38], [22, 24], [48, 20], [58, 4]];
      const nape = hair === 'corto' ? -32 : -46, side = hair === 'corto' ? -14 : -34;
      fill(g, hairShape([[-180, nape], [-120, nape + 4], [-84, side], [-70, side], ...fringe, [70, side], [84, side], [120, nape + 4], [180, nape]], R * 1.05), hairC);
    }
    for (const k of [-88, 88]) { const e = sph(k, -10, R * 1.02); if (seen(e) > -R * .3 && hair !== 'largo') fill(g, capsule(e, e, R * .16, R * .16), skin); }
    if (man) { // líneas de construcción
      g.save(); g.clip(ball(R)); g.strokeStyle = '#8c95a5'; g.lineWidth = 1.6;
      for (const pts of [Array.from({ length: 37 }, (_, i) => [0, -90 + i * 5]), Array.from({ length: 73 }, (_, i) => [i * 5, -6])]) { g.beginPath(); let on = false; for (const [lo, la] of pts) { const q = sph(lo, la); if (seen(q) < 0) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } g.stroke(); }
      g.restore();
    }
    for (const k of [-1, 1]) {
      const e = sph(k * 24, -9), v = seen(e) / R; if (v < .25) continue;
      const w = R * .125 * Math.min(1, v * 1.15), h = R * .2;
      g.fillStyle = man ? '#7d8696' : base.eyes; g.beginPath(); g.ellipse(e[0], e[1], w, h, 0, 0, Math.PI * 2); g.fill();
      if (!man && v > .5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(e[0] + w * .25, e[1] - h * .4, R * .045, 0, Math.PI * 2); g.fill();
        const b0 = sph(k * 14, 11), b1 = sph(k * 34, 11); g.strokeStyle = shade(base.hairColor, -.25); g.lineWidth = R * .06; g.beginPath(); g.moveTo(b0[0], b0[1]); g.lineTo(b1[0], b1[1]); g.stroke(); }
    }
    const m0 = sph(-9, -40), m1 = sph(9, -40), mm = sph(0, -45);
    if (seen(mm) > R * .1 && !man) { g.strokeStyle = shade(base.skin, -.5); g.lineWidth = R * .05; g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(mm[0], mm[1], m1[0], m1[1]); g.stroke(); }
  });

  if (base.item !== 'nada' && !man) {
    const [hx, hy] = hand.D, u = [-.45, .72, .53], q = (d) => P(hx + u[0] * d, hy + u[1] * d, u[2] * d), sword = base.item === 'espada';
    part('objeto', q(35)[2], 2, (g) => {
      if (sword) {
        const g0 = q(12), g1 = q(17), tip = q(96), b = q(80), dx = tip[0] - g0[0], dy = tip[1] - g0[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        fill(g, capsule(q(-10), g0, 4, 4), '#6b4630');
        fill(g, poly([[g1[0] + nx * 6, g1[1] + ny * 6], [b[0] + nx * 5, b[1] + ny * 5], tip, [b[0] - nx * 5, b[1] - ny * 5], [g1[0] - nx * 6, g1[1] - ny * 6]]), '#cfd8e3');
        fill(g, capsule([g0[0] + nx * 15, g0[1] + ny * 15], [g0[0] - nx * 15, g0[1] - ny * 15], 3.5, 3.5), '#d9a93f');
      } else { fill(g, capsule(q(-62), q(62), 4.5, 4.5), '#8a5a35'); const e = q(68); fill(g, capsule(e, e, 11, 11), '#58b7c9'); }
    });
  }
  const joints = {};
  for (const id in J) { const p = P(...J[id]); joints[id] = { x: p[0], y: p[1], z: p[2], tip: vec3(C, ...tips[id]) }; }
  const thickness = { cadera: B.waist, torso: B.shoulder * .8, cabeza: B.head, };
  for (const id in J) thickness[id] ??= B.limb * (id.startsWith('ante') || id.startsWith('brazo') ? 1 : 1.1);
  return { parts, joints, thickness };
}
