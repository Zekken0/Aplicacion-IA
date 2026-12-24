// Lógica pura: esqueleto, interpolación, plantillas y medidas. Sin DOM, para poder probarla.
export const FPS = 24;
// Canales de cada hueso: rot = adelante/atrás, side = abrir hacia fuera, turn = girar sobre sí mismo,
// x/y/z = desplazamiento lateral, vertical y de avance, est = estirar (+) o aplastar (-) en %.
export const REST = Object.freeze({ rot: 0, side: 0, turn: 0, x: 0, y: 0, z: 0, est: 0 });
export const CHANNELS = Object.keys(REST);
const CH = CHANNELS, RAD = Math.PI / 180;

// ---- Direcciones: 0 = mira al espectador (sur), 90 = a la derecha (este), 180 = de espaldas ----
export const DIRS = [
  ['S', 'Frente', 0], ['SE', 'Frente derecha', 45], ['E', 'Derecha', 90], ['NE', 'Espalda derecha', 135],
  ['N', 'Espalda', 180], ['NO', 'Espalda izquierda', 225], ['O', 'Izquierda', 270], ['SO', 'Frente izquierda', 315],
].map(([id, name, angle]) => ({ id, name, angle }));
export const dirById = (id) => DIRS.find((d) => d.id === id);
export const mirrorDir = (id) => DIRS.find((d) => d.angle === (360 - dirById(id).angle) % 360).id;
export const mirrorBone = (id) => id.replace(/[DI]$/, (c) => (c === 'D' ? 'I' : 'D'));
export const angleDiff = (a, b) => { const d = Math.abs(dirById(a).angle - dirById(b).angle); return Math.min(d, 360 - d); };

// ---- Matrices 3x3 (filas). Ejes: x derecha, y abajo, z hacia el espectador ----
export const mul3 = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]); return o; };
export const vec3 = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
export const transpose = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const rotX = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [1, 0, 0, 0, c, s, 0, -s, c]; };
export const rotY = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const rotZ = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
// Primero gira el personaje hacia su dirección y luego se inclina la cámara.
export const cameraMatrix = (angle, pitch) => mul3(rotX(pitch), rotY(angle));

export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---- Esqueletos: D = derecho e I = izquierdo del personaje. Los marcados con * son miembros alargados ----
const rig = (list) => list.map(([id, name, parent]) => ({ id: id.replace('*', ''), name, parent, limb: id.endsWith('*') }));
const pair = (id, name, parent) => [['D', 'derech'], ['I', 'izquierd']].map(([s, w]) => [`${id}${s}*`, name.replace('$', w), parent.replace('$', s)]);
export const BONES = rig([['cadera', 'Cadera', null], ['torso', 'Torso', 'cadera'], ['cabeza', 'Cabeza', 'torso'],
  ...['D', 'I'].flatMap((s, i) => [[`brazo${s}*`, `Brazo ${['derecho', 'izquierdo'][i]}`, 'torso'], [`antebrazo${s}*`, `Antebrazo ${['derecho', 'izquierdo'][i]}`, 'brazo' + s], [`mano${s}*`, `Arma o mano ${['derecha', 'izquierda'][i]}`, 'antebrazo' + s]]),
  ...['D', 'I'].flatMap((s, i) => [[`muslo${s}*`, `Muslo ${['derecho', 'izquierdo'][i]}`, 'cadera'], [`pantorrilla${s}*`, `Pantorrilla ${['derecha', 'izquierda'][i]}`, 'muslo' + s]])]);
const QUAD = [['cuerpo', 'Cuerpo', null], ['cabeza', 'Cabeza', 'cuerpo'], ['cola*', 'Cola', 'cuerpo'], ['punta*', 'Punta de la cola', 'cola'],
  ...pair('delantera', 'Pata delantera $a', 'cuerpo'), ...pair('garra', 'Garra delantera $a', 'delantera$'), ...pair('trasera', 'Pata trasera $a', 'cuerpo'), ...pair('pie', 'Garra trasera $a', 'trasera$')];
const WINGS = pair('ala', 'Ala $a', 'cuerpo');
export const RIGS = {
  humanoide: BONES, cuadrupedo: rig(QUAD), dragon: rig([...QUAD, ...WINGS]),
  volador: rig([['cuerpo', 'Cuerpo', null], ...WINGS, ['cola*', 'Cola', 'cuerpo'], ...pair('pata', 'Pata $a', 'cuerpo')]),
  masa: rig([['cuerpo', 'Cuerpo', null], ['cabeza', 'Cara', 'cuerpo']]),
  aracnido: rig([['cuerpo', 'Cuerpo', null], ['cabeza', 'Cabeza', 'cuerpo'], ['abdomen', 'Abdomen', 'cuerpo'], ...[1, 2, 3, 4].flatMap((i) => pair('pata' + i, `Pata ${i} $a`, 'cuerpo'))]),
  arma: rig([['mango', 'Mango', null], ['hoja', 'Hoja o cabeza', 'mango'], ['guarda', 'Guarda', 'mango'], ['adorno', 'Adorno', 'mango'], ['efecto', 'Efecto', 'hoja']]),
  serpiente: rig([['cuerpo', 'Cuerpo', null], ['cuello*', 'Cuello', 'cuerpo'], ['cabeza', 'Cabeza', 'cuello'], ['cola*', 'Cola', 'cuerpo']]),
};
const ALL_BONES = new Set(Object.values(RIGS).flat().map((b) => b.id));

// joints: { hueso: {x, y, z, tip:[x,y,z]} } en espacio de cámara (x,y en píxeles del lienzo).
// Devuelve por hueso la matriz 2D de su pieza y cuánto se acerca al espectador.
export function solve(joints, pose, angle, pitch, bones = BONES) {
  const C = cameraMatrix(angle, pitch), Ct = transpose(C), k = -Math.tan(pitch * RAD), out = {};
  for (const b of bones) {
    const j = joints[b.id], p = { ...REST, ...pose[b.id] }, par = out[b.parent], pj = joints[b.parent];
    let local = mul3(rotY(p.turn), mul3(rotZ(b.id.endsWith('I') ? -p.side : p.side), rotX(p.rot)));
    if (p.est) { const q = Math.max(.1, 1 + p.est / 100), w = 1 / Math.sqrt(q); local = mul3(local, [w, 0, 0, 0, q, 0, 0, 0, w]); }
    const world = par ? mul3(par.world, local) : local;
    const move = vec3(C, p.x, p.y, p.z);
    const off = par ? vec3(par.R, j.x - pj.x + move[0], j.y - pj.y + move[1], j.z - pj.z + move[2]) : [j.x + move[0], j.y + move[1], j.z + move[2]];
    const pos = par ? off.map((v, i) => v + par.pos[i]) : off;
    const R = mul3(C, mul3(world, Ct));
    // Cada pieza es una lámina vertical vista desde la cámara; en reposo la matriz es la identidad.
    let [ux, uy] = vec3(R, 1, 0, 0), [vx, vy] = vec3(R, 0, 1, k);
    const tip = vec3(R, ...j.tip), L0 = Math.hypot(j.tip[0], j.tip[1]);
    if (b.limb && !j.stiff && L0 > .3 * Math.hypot(...j.tip)) {
      // Un miembro cambia de ángulo y de largo, pero conserva su grosor. Si apunta al espectador se acorta sin desaparecer.
      const L = Math.hypot(tip[0], tip[1]), q = Math.max(L / L0, .4), sign = ux * vy - uy * vx < 0 ? -1 : 1;
      const [ax, ay] = [j.tip[0] / L0, j.tip[1] / L0], [bx, by] = L > .02 * L0 ? [tip[0] / L, tip[1] / L] : [ax, ay];
      [ux, uy] = [bx * q * ax + by * sign * ay, by * q * ax - bx * sign * ay];
      [vx, vy] = [bx * q * ay - by * sign * ax, by * q * ay + bx * sign * ax];
    } else {
      const lv = Math.hypot(vx, vy), lu = Math.hypot(ux, uy), min = p.est ? .1 : .4;
      if (lv < min) { const q = lv > .02 ? min / lv : 0; [vx, vy] = q ? [vx * q, vy * q] : [0, min]; }
      if (lu < .5) { const q = lu > .02 ? .5 / lu : 0; [ux, uy] = q ? [ux * q, uy * q] : [.5, 0]; }
      // Una pieza ancha vista de canto conserva algo de grosor en vez de quedar en una línea.
      const l = Math.hypot(vx, vy), w = (ux * vy - uy * vx) / l;
      if (Math.abs(w) < .6) { const along = (ux * vx + uy * vy) / l * Math.abs(w) / .6, side = w < 0 ? -.6 : .6; [ux, uy] = [(vx * along + vy * side) / l, (vy * along - vx * side) / l]; }
    }
    // Si el dibujo no puede acortarse tanto como el miembro, el error se reparte entre los dos extremos y la mano no se separa de lo que sujeta.
    const sx = b.limb && !j.stiff ? (tip[0] - ux * j.tip[0] - vx * j.tip[1]) / 2 : 0, sy = b.limb && !j.stiff ? (tip[1] - uy * j.tip[0] - vy * j.tip[1]) / 2 : 0;
    const depth = pos[2] - j.z + tip[2] - j.tip[2];
    // Un arma girada usa su dibujo de perfil, colocado con su orientación real: no se encoge ni se deforma.
    let alt = null;
    if (j.edge && (Math.abs(p.rot) > 1 || Math.abs(p.side) > 1 || Math.abs(p.turn) > 1)) {
      const len = Math.hypot(...j.tip), d = tip.map((v) => v / len), e = vec3(R, ...j.edge), dl = Math.hypot(d[0], d[1]), q = dl < .3 ? .3 / Math.max(dl, .01) : 1; d[0] *= q; d[1] *= q; if (dl < .01) d[1] = -.3;
      const l = Math.hypot(d[0], d[1]), nx = -d[1] / l, ny = d[0] / l, w = e[0] * nx + e[1] * ny, wide = Math.abs(w) < .45 ? (w < 0 ? -.45 : .45) : w;
      alt = [nx * wide, ny * wide, -d[0], -d[1]]; alt.push(pos[0] - alt[0] * j.x - alt[2] * j.y, pos[1] - alt[1] * j.x - alt[3] * j.y);
    }
    out[b.id] = { alt, world, R, pos, depth, m: [ux, uy, vx, vy, pos[0] + sx - ux * j.x - vx * j.y, pos[1] + sy - uy * j.x - vy * j.y] };
  }
  return out;
}

// De atrás hacia delante. La falda de una túnica o armadura tapa siempre los muslos.
export function drawOrder(parts, M, skirt) {
  const d = new Map(parts.map((p) => [p, p.depth + M[p.bone].depth])), hips = parts.find((p) => p.id === 'cadera');
  if (skirt && hips) d.set(hips, Math.max(d.get(hips), ...parts.filter((p) => p.id.startsWith('muslo') || p.id.startsWith('pantorrilla') && skirt === 2).map((p) => d.get(p) + .5)));
  return [...parts].sort((a, b) => d.get(a) - d.get(b));
}

// ---- Interpolación ----
// Giros en forma de cuaternión: así un brazo describe un arco limpio en vez de girar cada eje por su cuenta.
const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const quat = (k, m) => { const h = RAD / 2, y = k.turn * h, z = k.side * m * h, x = -k.rot * h; return qmul(qmul([Math.cos(y), 0, Math.sin(y), 0], [Math.cos(z), 0, 0, Math.sin(z)]), [Math.cos(x), Math.sin(x), 0, 0]); };
const quatMatrix = ([w, x, y, z]) => [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
// Descompone un giro en turn · side · rot, con los valores más cercanos a cero.
export function angles(m) {
  const s = Math.asin(Math.max(-1, Math.min(1, m[3]))) / RAD; if (Math.abs(m[3]) < .9999) return [Math.atan2(-m[6], m[0]) / RAD, s, Math.atan2(m[5], m[4]) / RAD];
  const q = mul3(transpose(rotZ(s)), m); return [0, s, Math.atan2(q[5], q[4]) / RAD];
}
export function sampleTrack(keys, t, duration, loop, bone = '') {
  if (!keys?.length) return { ...REST };
  const n = keys.length;
  if (n === 1) return pick(keys[0]);
  // En bucle, el último fotograma clave enlaza con el primero.
  const at = (i) => {
    if (loop) { const w = Math.floor(i / n); const k = keys[i - w * n]; return w ? { ...k, t: k.t + w * duration } : k; }
    return keys[Math.max(0, Math.min(n - 1, i))];
  };
  if (!loop && t <= keys[0].t) return pick(keys[0]);
  if (!loop && t >= keys[n - 1].t) return pick(keys[n - 1]);
  let i = -1;
  while (i < n - 1 && at(i + 1).t <= t) i++;
  const k0 = at(i), k1 = at(i + 1), span = k1.t - k0.t;
  if (span <= 1e-9) return pick(k1);
  const u = (t - k0.t) / span;
  if (k0.ease === 'escalon') return pick(k0);
  const kp = at(i - 1), kn = at(i + 2), out = {};
  if (k0.ease === 'arco') {
    const m = bone.endsWith('I') ? -1 : 1, near = (q, to) => (q.reduce((n, v, i) => n + v * to[i], 0) < 0 ? q.map((v) => -v) : q), a = quat(k0, m), b = near(quat(k1, m), a), p = near(quat(kp, m), a), n = near(quat(kn, m), b), q = a.map((v, i) => hermite(p[i], v, b[i], n[i], kp.t, k0.t, k1.t, kn.t, u)), l = Math.hypot(...q);
    const [turn, side, rot] = angles(quatMatrix(q.map((v) => v / l))); Object.assign(out, { turn, side: side * m, rot });
  }
  for (const c of CH) {
    if (c in out) continue;
    const a = k0[c], b = k1[c];
    if (k0.ease === 'lineal') { out[c] = a + (b - a) * u; continue; }
    out[c] = hermite(kp[c], a, b, kn[c], kp.t, k0.t, k1.t, kn.t, u);
  }
  return out;
}
// Hermite monótona: suave y sin pasarse del valor de las claves.
function hermite(p, a, b, n, tp, ta, tb, tn, u) {
  const span = tb - ta, s = (b - a) / span, m0 = tangent(ta - tp > 1e-9 ? (a - p) / (ta - tp) : 0, s), m1 = tangent(s, tn - tb > 1e-9 ? (n - b) / (tn - tb) : 0), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * span * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * span * m1;
}
const tangent = (l, r) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r));
const pick = (k) => Object.fromEntries(CH.map((c) => [c, k[c]]));

export function samplePose(anim, t) {
  const pose = {};
  for (const id in anim.keys) pose[id] = sampleTrack(anim.keys[id], t, anim.duration, anim.loop, id);
  return pose;
}
export function setKey(anim, boneId, t, values) {
  const track = (anim.keys[boneId] ??= []);
  let k = track.find((q) => Math.abs(q.t - t) < 0.5 / FPS);
  if (!k) { k = { t, ...sampleTrack(track, t, anim.duration, anim.loop, boneId), ease: track.findLast((q) => q.t <= t)?.ease === 'arco' ? 'arco' : 'suave' }; track.push(k); }
  Object.assign(k, values);
  track.sort((a, b) => a.t - b.t);
  return k;
}
export function setDuration(anim, duration) {
  const f = duration / anim.duration;
  for (const track of Object.values(anim.keys)) for (const k of track) k.t *= f;
  for (const s of anim.steps ?? []) { s.from *= f; s.hit *= f; s.to *= f; }
  anim.duration = duration;
}
export function frameTimes(anim, fps) {
  const n = Math.max(1, Math.round(anim.duration * fps));
  // Sin bucle se incluye la pose final; en bucle sería un duplicado de la primera.
  const d = anim.loop || n === 1 ? n : n - 1;
  return Array.from({ length: n }, (_, i) => (i / d) * anim.duration);
}

// ---- Reconocer piezas importadas por su nombre ----
const RULES = [
  ['antebrazo', /antebrazo|forearm|lower ?arm|mano|hand|guante|glove/], ['brazo', /brazo|\barm\b|upper ?arm|manga|sleeve/],
  ['pantorrilla', /pantorrilla|espinilla|shin|calf|lower ?leg|\bpies?\b|foot|feet|footwear|bota|boot|zapat|shoe/],
  ['muslo', /muslo|thigh|pierna|\blegs?\b|upper ?leg|legwear/],
  ['cabeza', /cabeza|\bhead|pelo|cabello|hair|\bojos?\b|\beyes?|ceja|brow|lash|iris|boca|mouth|cara|\bface|nariz|nose|oreja|\bears?\b|sombrero|\bhat\b|casco|gafas/],
  ['cadera', /cadera|\bhips?\b|pelvis|falda|skirt|pantalon|bottomwear/],
  ['torso', /torso|cuerpo|\bbody|pecho|chest|camisa|shirt|topwear|cuello|\bneck|chaqueta|jacket/]];

export function guessBone(name) {
  const s = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/([a-z])(\d)/g, '$1 $2').replace(/[_\-.]+/g, ' ');
  const part = RULES.find(([, re]) => re.test(s))?.[0];
  if (!part) return null;
  if (['cabeza', 'cadera', 'torso'].includes(part)) return { part, id: part };
  const side = /izq|left|\bl\b/.test(s) ? 'I' : /der|right|\br\b/.test(s) ? 'D' : null;
  return { part, side, id: part + (side ?? 'D') };
}

// Hueso más cercano a un punto, descontando el grosor de cada parte del cuerpo.
export function nearestBone(joints, x, y, thickness, bones = BONES) {
  let best = bones[0].id, bd = Infinity;
  for (const b of bones) {
    const j = joints[b.id], [dx, dy] = j.tip, L = dx * dx + dy * dy;
    const u = L ? Math.max(0, Math.min(1, ((x - j.x) * dx + (y - j.y) * dy) / L)) : 0;
    const d = Math.hypot(x - j.x - u * dx, y - j.y - u * dy) / thickness[b.id];
    if (d < bd) { bd = d; best = b.id; }
  }
  return best;
}

// Rectángulo que contiene todos los fotogramas, para no recortar saltos ni armas.
// views: [{ joints, parts, angle }]
export function motionBounds(views, pitch, anims, fps, bones = BONES) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of views) for (const a of anims) for (const t of frameTimes(a, fps)) {
    const M = solve(v.joints, samplePose(a, t), v.angle, pitch, bones);
    for (const p of v.parts) for (const l of p.alt && M[p.bone].alt ? [p, p.alt] : [p]) for (const [px, py] of [[l.x, l.y], [l.x + l.w, l.y], [l.x, l.y + l.h], [l.x + l.w, l.y + l.h]]) {
      const [x, y] = apply(l === p ? M[p.bone].m : M[p.bone].alt, px, py);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return x0 === Infinity ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// JSON con el formato de Aseprite: lo leen Phaser y varios importadores de Unity y Godot.
// Un movimiento muy largo sigue en la fila de abajo si no cabe en maxW.
export function sheetLayout(anims, dirs, fps, cw, ch, maxW = 16000) {
  const frames = [], frameTags = [];
  let cols = 0;
  let row = 0;
  for (const a of anims) {
    const times = frameTimes(a, fps);
    const per = Math.max(1, Math.min(times.length, Math.floor(maxW / cw)));
    cols = Math.max(cols, per);
    for (const dir of dirs) {
      const tag = dirs.length > 1 ? `${a.name}_${dir}` : a.name, from = frames.length;
      times.forEach((t, i) => frames.push({ anim: a, dir, t, x: (i % per) * cw, y: (row + Math.floor(i / per)) * ch, filename: `${tag} ${i}` }));
      frameTags.push({ name: tag, from, to: frames.length - 1, direction: 'forward' });
      // Cada golpe de un combo lleva su propia etiqueta, para poder cortarlo en el juego.
      (a.steps ?? []).forEach((s, i, all) => { const inside = times.map((t, j) => j).filter((j) => times[j] >= s.from - 1e-6 && (i === all.length - 1 || times[j] < s.to - 1e-6)); if (inside.length) frameTags.push({ name: `${a.name} ${i + 1}${dirs.length > 1 ? '_' + dir : ''}`, from: from + inside[0], to: from + inside.at(-1), direction: 'forward' }); });
      row += Math.ceil(times.length / per);
    }
  }
  const size = { w: cols * cw, h: row * ch };
  const json = {
    frames: frames.map((f) => ({ filename: f.filename, frame: { x: f.x, y: f.y, w: cw, h: ch }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: cw, h: ch }, sourceSize: { w: cw, h: ch }, duration: Math.round(1000 / fps) })),
    meta: { app: 'Estudio de Personajes', version: '1', image: '__IMAGE__', format: 'RGBA8888', size, scale: '1', frameTags },
  };
  return { frames, size, json };
}

export function validateProject(p) {
  const num = (...v) => v.every(Number.isFinite), obj = (v) => v && typeof v === 'object';
  const placed = (q) => num(q.x, q.y, q.w, q.h) && String(p.images[q.img]).startsWith('data:image/');
  const dirs = (o, fn) => obj(o) && Object.entries(o).every(([d, v]) => dirById(d) && obj(v) && fn(v));
  const boneIds = ALL_BONES;
  // Los proyectos antiguos no tienen el canal de estirar.
  if (obj(p) && Array.isArray(p.anims)) for (const a of p.anims) if (obj(a?.keys)) for (const tr of Object.values(a.keys)) if (Array.isArray(tr)) for (const k of tr) if (obj(k)) k.est ??= 0;
  const ok = obj(p) && p.format === 'estudio-personajes' && p.version === 1 && typeof p.name === 'string' && obj(p.images) && obj(p.base) && num(p.pitch) && obj(p.hidden)
    && dirs(p.paint, (v) => Object.values(v).every((q) => obj(q) && placed(q))) && dirs(p.sketch, placed)
    && dirs(p.joints, (v) => Object.entries(v).every(([b, q]) => boneIds.has(b) && num(q.x, q.y)))
    && Array.isArray(p.anims) && p.anims.every((a) => typeof a.name === 'string' && a.duration > 0 && obj(a.keys)
      && Object.entries(a.keys).every(([b, tr]) => boneIds.has(b) && Array.isArray(tr) && tr.every((k) => num(k.t, ...CH.map((c) => k[c])))));
  if (!ok) throw new Error('El archivo no es un proyecto válido o está dañado.');
  return p;
}
