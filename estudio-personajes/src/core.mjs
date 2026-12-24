// Lógica pura: esqueleto, interpolación, plantillas y medidas. Sin DOM, para poder probarla.
export const FPS = 24;
// Canales de cada hueso: rot = adelante/atrás, side = abrir hacia fuera, turn = girar sobre sí mismo,
// x/y/z = desplazamiento lateral, vertical y de avance.
export const REST = Object.freeze({ rot: 0, side: 0, turn: 0, x: 0, y: 0, z: 0 });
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
const mul3 = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]); return o; };
export const vec3 = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const transpose = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const rotX = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [1, 0, 0, 0, c, s, 0, -s, c]; };
const rotY = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotZ = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
// Primero gira el personaje hacia su dirección y luego se inclina la cámara.
export const cameraMatrix = (angle, pitch) => mul3(rotX(pitch), rotY(angle));

export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---- Esqueleto fijo: D = derecho e I = izquierdo del personaje ----
export const BONES = [
  ['cadera', 'Cadera', null], ['torso', 'Torso', 'cadera'], ['cabeza', 'Cabeza', 'torso'],
  ['brazoD', 'Brazo derecho', 'torso'], ['antebrazoD', 'Antebrazo derecho', 'brazoD'],
  ['brazoI', 'Brazo izquierdo', 'torso'], ['antebrazoI', 'Antebrazo izquierdo', 'brazoI'],
  ['musloD', 'Muslo derecho', 'cadera'], ['pantorrillaD', 'Pantorrilla derecha', 'musloD'],
  ['musloI', 'Muslo izquierdo', 'cadera'], ['pantorrillaI', 'Pantorrilla izquierda', 'musloI'],
].map(([id, name, parent]) => ({ id, name, parent }));

// joints: { hueso: {x, y, z, tip:[x,y,z]} } en espacio de cámara (x,y en píxeles del lienzo).
// Devuelve por hueso la matriz 2D de su pieza y cuánto se acerca al espectador.
export function solve(joints, pose, angle, pitch) {
  const C = cameraMatrix(angle, pitch), Ct = transpose(C), k = -Math.tan(pitch * RAD), out = {};
  for (const b of BONES) {
    const j = joints[b.id], p = { ...REST, ...pose[b.id] }, par = out[b.parent], pj = joints[b.parent];
    const local = mul3(rotY(p.turn), mul3(rotZ(b.id.endsWith('I') ? -p.side : p.side), rotX(p.rot)));
    const world = par ? mul3(par.world, local) : local;
    const move = vec3(C, p.x, p.y, p.z);
    const off = par ? vec3(par.R, j.x - pj.x + move[0], j.y - pj.y + move[1], j.z - pj.z + move[2]) : [j.x + move[0], j.y + move[1], j.z + move[2]];
    const pos = par ? off.map((v, i) => v + par.pos[i]) : off;
    const R = mul3(C, mul3(world, Ct));
    // Cada pieza es una lámina vertical vista desde la cámara; en reposo la matriz es la identidad.
    let [ux, uy] = vec3(R, 1, 0, 0), [vx, vy] = vec3(R, 0, 1, k);
    // Un miembro que apunta al espectador se acorta, pero nunca desaparece.
    const lv = Math.hypot(vx, vy), lu = Math.hypot(ux, uy);
    if (lv < .4) { const q = lv > .02 ? .4 / lv : 0; [vx, vy] = q ? [vx * q, vy * q] : [0, .4]; }
    if (/[DI]$/.test(b.id)) {
      // Los miembros conservan su grosor: solo cambian de largo y de ángulo.
      const L = Math.hypot(vx, vy), sign = ux * vy - uy * vx < 0 ? -1 : 1;
      [ux, uy] = [vy / L * sign, -vx / L * sign];
    } else if (lu < .5) { const q = lu > .02 ? .5 / lu : 0; [ux, uy] = q ? [ux * q, uy * q] : [.5, 0]; }
    const depth = pos[2] - j.z + vec3(R, ...j.tip)[2] - j.tip[2];
    out[b.id] = { world, R, pos, depth, m: [ux, uy, vx, vy, pos[0] - ux * j.x - vx * j.y, pos[1] - uy * j.x - vy * j.y] };
  }
  return out;
}

// ---- Interpolación ----
export function sampleTrack(keys, t, duration, loop) {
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
  for (const c of CH) {
    const a = k0[c], b = k1[c];
    if (k0.ease === 'lineal') { out[c] = a + (b - a) * u; continue; }
    // Hermite monótona: suave y sin pasarse del valor de las claves.
    const s = (b - a) / span;
    const m0 = tangent(k0.t - kp.t > 1e-9 ? (a - kp[c]) / (k0.t - kp.t) : 0, s);
    const m1 = tangent(s, kn.t - k1.t > 1e-9 ? (kn[c] - b) / (kn.t - k1.t) : 0);
    const u2 = u * u, u3 = u2 * u;
    out[c] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * span * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * span * m1;
  }
  return out;
}
const tangent = (l, r) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r));
const pick = (k) => Object.fromEntries(CH.map((c) => [c, k[c]]));

export function samplePose(anim, t) {
  const pose = {};
  for (const id in anim.keys) pose[id] = sampleTrack(anim.keys[id], t, anim.duration, anim.loop);
  return pose;
}
export function setKey(anim, boneId, t, values) {
  const track = (anim.keys[boneId] ??= []);
  let k = track.find((q) => Math.abs(q.t - t) < 0.5 / FPS);
  if (!k) { k = { t, ...sampleTrack(track, t, anim.duration, anim.loop), ease: 'suave' }; track.push(k); }
  Object.assign(k, values);
  track.sort((a, b) => a.t - b.t);
  return k;
}
export function setDuration(anim, duration) {
  const f = duration / anim.duration;
  for (const track of Object.values(anim.keys)) for (const k of track) k.t *= f;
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
export function nearestBone(joints, x, y, thickness) {
  let best = 'torso', bd = Infinity;
  for (const b of BONES) {
    const j = joints[b.id], [dx, dy] = j.tip, L = dx * dx + dy * dy;
    const u = L ? Math.max(0, Math.min(1, ((x - j.x) * dx + (y - j.y) * dy) / L)) : 0;
    const d = Math.hypot(x - j.x - u * dx, y - j.y - u * dy) / thickness[b.id];
    if (d < bd) { bd = d; best = b.id; }
  }
  return best;
}

// ---- Plantillas de movimiento ----
const TAU = Math.PI * 2, cos = (p) => Math.cos(p * TAU), hump = (p, c, w) => { const d = Math.abs(((p - c + 1.5) % 1) - .5); return d < w ? .5 + .5 * Math.cos((d / w) * Math.PI) : 0; };

function gait(p, k, h, run) {
  const A = run ? 46 : 27, arm = run ? 48 : 24, pose = {};
  // Ángulo negativo = hacia delante (el personaje mira a la derecha).
  for (const [s, q] of [['D', p], ['I', p + .5]]) {
    const c = cos(q);
    pose['muslo' + s] = { rot: (-A * c - (run ? 12 : 2)) * k };
    pose['pantorrilla' + s] = { rot: ((run ? 18 : 6) + (run ? 85 : 48) * hump(q, .74, .34)) * k };
    pose['brazo' + s] = { rot: arm * c * k };
    pose['antebrazo' + s] = { rot: (run ? -75 : -14) * k - 8 * (1 - c) * k };
  }
  pose.cadera = { y: (run ? 9 : 4) * h * cos(2 * p) * k };
  pose.torso = { rot: ((run ? 12 : 2) + 1.5 * cos(2 * p)) * k };
  pose.cabeza = { rot: (run ? -7 : -1) * k };
  return pose;
}
const breathe = (p, k, h) => ({
  cadera: { y: 2 * h * (1 - cos(p)) * .5 * k }, torso: { y: -1.6 * h * (1 - cos(p)) * .5 * k },
  cabeza: { rot: 1.5 * Math.sin(p * TAU) * k },
  brazoD: { rot: (3 + 2.5 * cos(p)) * k }, antebrazoD: { rot: (-10 - 3 * cos(p)) * k },
  brazoI: { rot: (-3 - 2.5 * cos(p)) * k }, antebrazoI: { rot: (-10 + 3 * cos(p)) * k },
});
const crouch = (d, h, L) => ({
  cadera: { y: d * L }, musloD: { rot: -62 * d }, pantorrillaD: { rot: 108 * d }, musloI: { rot: -52 * d }, pantorrillaI: { rot: 104 * d },
  torso: { rot: 16 * d }, cabeza: { rot: -10 * d } });

// Poses sueltas: [momento 0..1, pose]
const POSES = {
  saltar: (k, h, L) => [
    [0, {}], [.18, { ...crouch(.6 * k, h, L * .62), brazoD: { rot: 45 * k }, brazoI: { rot: 40 * k }, antebrazoD: { rot: -20 }, antebrazoI: { rot: -20 } }],
    [.32, { cadera: { y: -55 * h * k }, musloD: { rot: -8 * k }, pantorrillaD: { rot: 14 * k }, musloI: { rot: 14 * k }, pantorrillaI: { rot: 22 * k }, torso: { rot: 4 * k }, brazoD: { rot: -130 * k }, brazoI: { rot: -115 * k }, antebrazoD: { rot: -15 }, antebrazoI: { rot: -15 } }],
    [.52, { cadera: { y: -115 * h * k }, musloD: { rot: -55 * k }, pantorrillaD: { rot: 75 * k }, musloI: { rot: -18 * k }, pantorrillaI: { rot: 60 * k }, torso: { rot: 7 * k }, brazoD: { rot: -105 * k }, brazoI: { rot: -90 * k }, antebrazoD: { rot: -20 }, antebrazoI: { rot: -20 } }],
    [.74, { cadera: { y: -8 * h * k }, musloD: { rot: -14 * k }, pantorrillaD: { rot: 16 * k }, musloI: { rot: -4 * k }, pantorrillaI: { rot: 12 * k }, brazoD: { rot: -60 * k }, brazoI: { rot: -50 * k } }],
    [.84, { ...crouch(.5 * k, h, L * .55), brazoD: { rot: -15 * k }, brazoI: { rot: -10 * k } }], [1, {}]],
  atacar: (k, h) => [
    [0, {}], [.3, { torso: { rot: -13 * k }, cabeza: { rot: 8 * k }, brazoD: { rot: -165 * k }, antebrazoD: { rot: -55 * k }, brazoI: { rot: -25 * k }, antebrazoI: { rot: -35 * k }, musloD: { rot: -8 * k }, musloI: { rot: 12 * k }, cadera: { z: -7 * h * k, y: 2 * h } }],
    [.42, { torso: { rot: 19 * k }, cabeza: { rot: -12 * k }, brazoD: { rot: -62 * k }, antebrazoD: { rot: -4 * k }, brazoI: { rot: 38 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -34 * k }, pantorrillaD: { rot: 32 * k }, musloI: { rot: 26 * k }, pantorrillaI: { rot: 4 * k }, cadera: { z: 16 * h * k, y: 11 * h * k } }],
    [.6, { torso: { rot: 21 * k }, cabeza: { rot: -13 * k }, brazoD: { rot: -34 * k }, antebrazoD: { rot: 0 }, brazoI: { rot: 40 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -34 * k }, pantorrillaD: { rot: 32 * k }, musloI: { rot: 26 * k }, pantorrillaI: { rot: 4 * k }, cadera: { z: 16 * h * k, y: 11 * h * k } }], [1, {}]],
  saludar: (k) => {
    const up = (r) => ({ brazoD: { side: 125 * k }, antebrazoD: { side: (40 + r) * k }, torso: { side: 3 * k }, cabeza: { side: -5 * k } });
    return [[0, {}], [.2, up(-15)], [.35, up(-50)], [.5, up(-5)], [.65, up(-50)], [.8, up(-15)], [1, {}]];
  },
  herido: (k, h) => [
    [0, {}], [.2, { cadera: { z: -16 * h * k, y: 5 * h * k }, torso: { rot: -20 * k }, cabeza: { rot: -16 * k }, brazoD: { rot: -48 * k }, brazoI: { rot: -58 * k }, antebrazoD: { rot: -30 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -16 * k }, pantorrillaD: { rot: 18 * k }, musloI: { rot: 10 * k }, pantorrillaI: { rot: 8 * k } }],
    [.45, { cadera: { z: -12 * h * k, y: 3 * h * k }, torso: { rot: 9 * k }, cabeza: { rot: 10 * k }, brazoD: { rot: -12 * k }, brazoI: { rot: -15 * k } }], [1, {}]],
};
export const TEMPLATES = {
  reposo: { name: 'Reposo', duration: 2, loop: true, steps: 4, fn: breathe },
  caminar: { name: 'Caminar', duration: 1, loop: true, steps: 12, fn: gait },
  correr: { name: 'Correr', duration: .625, loop: true, steps: 12, fn: (p, k, h) => gait(p, k, h, true) },
  saltar: { name: 'Saltar', duration: 1, loop: false },
  atacar: { name: 'Atacar', duration: .75, loop: false },
  saludar: { name: 'Saludar', duration: 1.75, loop: false },
  herido: { name: 'Recibir golpe', duration: .6, loop: false },
};
export function makeAnimation(type, { intensity = 1, height = 400, leg = 150 } = {}) {
  const T = TEMPLATES[type], anim = { name: T.name, duration: T.duration, loop: T.loop, keys: {} }, h = height / 400;
  const frames = T.fn
    ? Array.from({ length: T.steps }, (_, i) => [i / T.steps, T.fn(i / T.steps, intensity, h)])
    : POSES[type](intensity, h, leg);
  for (const id of new Set(frames.flatMap(([, p]) => Object.keys(p))))
    anim.keys[id] = frames.map(([p, pose]) => ({ t: p * T.duration, ...REST, ...pose[id], ease: 'suave' }));
  return anim;
}

// Rectángulo que contiene todos los fotogramas, para no recortar saltos ni armas.
// views: [{ joints, parts, angle }]
export function motionBounds(views, pitch, anims, fps) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of views) for (const a of anims) for (const t of frameTimes(a, fps)) {
    const M = solve(v.joints, samplePose(a, t), v.angle, pitch);
    for (const l of v.parts) for (const [px, py] of [[l.x, l.y], [l.x + l.w, l.y], [l.x, l.y + l.h], [l.x + l.w, l.y + l.h]]) {
      const [x, y] = apply(M[l.bone].m, px, py);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return x0 === Infinity ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// JSON con el formato de Aseprite: lo leen Phaser y varios importadores de Unity y Godot.
export function sheetLayout(anims, dirs, fps, cw, ch) {
  const frames = [], frameTags = [];
  let cols = 0;
  let row = 0;
  for (const a of anims) {
    const times = frameTimes(a, fps);
    cols = Math.max(cols, times.length);
    for (const dir of dirs) {
      const tag = dirs.length > 1 ? `${a.name}_${dir}` : a.name, from = frames.length;
      times.forEach((t, i) => frames.push({ anim: a, dir, t, x: i * cw, y: row * ch, filename: `${tag} ${i}` }));
      frameTags.push({ name: tag, from, to: frames.length - 1, direction: 'forward' });
      row++;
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
  const boneIds = new Set(BONES.map((b) => b.id));
  const ok = obj(p) && p.format === 'estudio-personajes' && p.version === 1 && typeof p.name === 'string' && obj(p.images) && obj(p.base) && num(p.pitch) && obj(p.hidden)
    && dirs(p.paint, (v) => Object.values(v).every((q) => obj(q) && placed(q))) && dirs(p.sketch, placed)
    && dirs(p.joints, (v) => Object.entries(v).every(([b, q]) => boneIds.has(b) && num(q.x, q.y)))
    && Array.isArray(p.anims) && p.anims.every((a) => typeof a.name === 'string' && a.duration > 0 && obj(a.keys)
      && Object.entries(a.keys).every(([b, tr]) => boneIds.has(b) && Array.isArray(tr) && tr.every((k) => num(k.t, ...CH.map((c) => k[c])))));
  if (!ok) throw new Error('El archivo no es un proyecto válido o está dañado.');
  return p;
}
