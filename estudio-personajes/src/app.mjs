import * as C from './core.mjs';
import * as B from './base.mjs';
import * as X from './creatures.mjs';
import * as V from './moves.mjs';
import * as I from './vision.mjs';
import * as F from './filters.mjs';
import * as E from './vfx.mjs';
import * as K from './attacks.mjs';
import { GIFEncoder, quantize, applyPalette } from '../node_modules/gifenc/dist/gifenc.esm.js';

const $ = (s) => document.querySelector(s), { STAGE, RES, newCanvas } = B, desk = window.desktop;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), uid = () => crypto.randomUUID().slice(0, 12);
const STEPS = [['base', 'Base'], ['dibujo', 'Dibujar'], ['joints', 'Articulaciones'], ['anim', 'Animar'], ['export', 'Exportar']], FX_STEPS = [['base', 'Elegir'], ['capas', 'Capas'], ['export', 'Exportar']], steps = () => (isFx() ? FX_STEPS : STEPS);

// ---------- Estado ----------
const START = { personaje: 'guerrero', monstruo: 'lobo', arma: 'espadaLarga', efecto: 'impacto' }, SECTIONS = { personaje: 'Personajes', monstruo: 'Monstruos', arma: 'Armas', efecto: 'Efectos' }, NAMES = { personaje: 'Mi personaje', monstruo: 'Mi monstruo', arma: 'Mi arma', efecto: 'Mi efecto' };
const fresh = (kind = 'personaje') => ({ format: 'estudio-personajes', version: 1, name: NAMES[kind], base: X.presetBase(kind, START[kind]), ...(kind === 'efecto' ? { fx: E.effect(START.efecto) } : {}), pitch: 30, guide: false, hidden: {}, palette: [], look: { ...F.DEFAULT_LOOK }, paint: {}, sketch: {}, joints: {}, anims: [] });
let P = fresh();
const images = new Map(); // id -> canvas; las imágenes no se modifican nunca, así deshacer es barato
const S = { step: 'base', dir: 'S', part: 'torso', auto: true, bone: 'torso', anim: 0, t: 0, playing: false, key: null, mode: 'girar', tool: 'pincel', color: '#c8453b', size: 8, opacity: 100, inside: false, brush: 'redondo', smooth: 40, symmetry: false, fillShape: true, solo: false, sketchOpacity: 50, showSketch: true, intensity: 100,
  exp: { fps: 12, height: 128, dirs: 8, all: 'separados', plain: false } };
let undo = [], redo = [], dirty = false, work = null, zoom = 1, pan = [0, 0];

const bones = () => X.bonesOf(P.base), parts = () => X.partsOf(P.base), attacks = () => K.attackTypes(P.base, X.rigOf(P.base)), defenses = () => K.defenseTypes(P.base, X.rigOf(P.base)), templates = () => { const { atacar, estocada, ...rest } = V.TEMPLATES[X.rigOf(P.base)]; return { ...attacks(), ...rest }; };
const solve = (v, pose) => C.solve(v.joints, pose, v.angle, P.pitch, bones());
// Personajes, monstruos y armas son espacios separados, cada uno con su proyecto, su historial y su archivo.
let section = 'personaje'; const parked = {}, isFx = () => section === 'efecto';
const setDirty = (v) => { dirty = v; desk?.setDirty(v || Object.entries(parked).some(([k, q]) => k !== section && q.dirty)); };
const KEEP = ['step', 'dir', 'part', 'bone', 'anim', 't'];
function toSection(kind) {
  if (kind === section) return;
  parked[section] = { P, undo, redo, dirty, view: Object.fromEntries(KEEP.map((k) => [k, S[k]])) };
  section = kind; if (kind === 'efecto') S.ghost ??= true; const q = parked[kind] ?? { P: fresh(kind), undo: [], redo: [], dirty: false, view: { step: 'base', dir: 'S', anim: 0, t: 0 } };
  ({ P, undo, redo } = q); Object.assign(S, q.view, { playing: kind === 'efecto', key: null }); zoom = 1; pan = [0, 0]; setDirty(q.dirty); render();
}
const snap = () => structuredClone(P);
function push(before) { undo.push(before); if (undo.length > 80) undo.shift(); redo = []; setDirty(true); }
function edit(fn) { const before = snap(); fn(); push(before); render(); }
function travel(from, to) { if (!from.length) return; to.push(snap()); P = from.pop(); S.anim = clamp(S.anim, 0, Math.max(0, P.anims.length - 1)); S.key = null; setDirty(true); render(); }
// En la sección de efectos, el propio efecto hace de único movimiento.
const anims = () => (isFx() ? [{ name: P.name, duration: P.fx.duration, loop: P.fx.loop, keys: {} }] : P.anims), anim = () => (isFx() ? anims()[0] : P.anims[S.anim]);

// ---------- Vista de cada dirección ----------
const cache = new Map();
function baseOf(dir, base = P.base, pitch = P.pitch) {
  const k = dir + pitch + JSON.stringify(base);
  if (!cache.has(k)) { if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(k, X.buildBase(base, C.dirById(dir).angle, pitch)); }
  return cache.get(k);
}
function viewOf(dir) {
  const b = baseOf(dir), over = P.joints[dir] ?? {}, angle = C.dirById(dir).angle, joints = {};
  for (const id in b.joints) { const j = b.joints[id], o = over[id]; joints[id] = o ? { ...j, x: j.x + o.x, y: j.y + o.y } : j; }
  const parts = X.partsOf(P.base).map((d) => ({ ...d, base: b.parts.find((p) => p.id === d.id), paint: P.paint[dir]?.[d.id] })).map((p) => ({ ...p, depth: p.base?.depth ?? b.slots[p.id] ?? b.joints[p.bone].z + 2 }));
  return { dir, angle, joints, parts, thickness: b.thickness, skirt: b.skirt };
}
const baseShown = (id) => !P.hidden[id];
// Dibuja el personaje. guide: 1 = base normal, 0.3 = guía, 0 = sin base.
function drawCharacter(g, v, pose, { guide = 1, only, at = moment(), q = .7 } = {}) {
  if (isFx()) { E.drawFx(g, P.fx, at?.t ?? S.t, v.angle, P.pitch, STAGE.cx, fxY(P.fx), { q }); return solve(v, {}); }
  const M = solve(v, pose), list = at ? placed(v, at.a, at.t) : [], put = (front) => { for (const e of list) if (e.front === front) E.drawFx(g, e.fx, e.t, v.angle, P.pitch, e.x, e.y, { q, scale: e.scale, path: e.path }); };
  put(false);
  for (const p of C.drawOrder(v.parts, M, v.skirt)) {
    g.save(); if (only && p.id !== only) g.globalAlpha *= .16; g.transform(...M[p.bone].m);
    const alt = M[p.bone].alt && p.base?.alt && !p.paint && work?.dir !== v.dir ? p.base.alt : null; if (alt && baseShown(p.id) && guide) { g.restore(); g.save(); if (only && p.id !== only) g.globalAlpha *= .16; g.transform(...M[p.bone].alt); g.globalAlpha *= guide; g.drawImage(alt.canvas, alt.x, alt.y, alt.w, alt.h); }
    else if (p.base && baseShown(p.id) && guide) { g.globalAlpha *= guide; g.drawImage(p.base.canvas, p.base.x, p.base.y, p.base.w, p.base.h); g.globalAlpha /= guide; }
    const live = work?.dir === v.dir && work.items[p.id];
    if (live) g.drawImage(live.out, 0, 0, STAGE.w, STAGE.h);
    else if (p.paint) { const im = images.get(p.paint.img); if (im) g.drawImage(im, p.paint.x, p.paint.y, p.paint.w, p.paint.h); }
    g.restore();
  }
  put(true); return M;
}
// ---------- Efectos ----------
const fxY = (fx) => STAGE.ground - (fx.anchor === 'suelo' ? 0 : 170), moment = () => ((S.step === 'anim' && S.fxOn !== false || S.step === 'export' && S.exp.fx !== false) && anim() ? { a: anim(), t: S.t } : null);
// Efectos de un movimiento que se ven en el instante t, ya colocados sobre el cuerpo.
function placed(v, a, t) {
  const out = []; for (const e of a.fx ?? []) {
    let u = t - e.t; if (a.loop && u < 0) u += a.duration; if (e.fx.loop) { if (u < 0) continue; u %= e.fx.duration; } else if (u < 0 || u >= e.fx.duration) continue;
    if (e.fx.layers.some((l) => l.type === 'estela') && v.joints[e.bone]) { // la estela recorre el camino real de la pieza
      const oy = STAGE.ground - 170, path = (s) => { const M = solve(v, C.samplePose(a, Math.min(e.t + s, a.duration))), m = M[e.bone].alt ?? M[e.bone].m, q = v.joints[e.bone], b = C.apply(m, q.x, q.y), p = tipOf(M, v, e.bone); return [[b[0] - STAGE.cx, b[1] - oy], [p[0] - STAGE.cx, p[1] - oy]]; };
      out.push({ fx: e.fx, t: u, x: STAGE.cx, y: oy, front: e.front, scale: 1, path }); continue;
    }
    let x = STAGE.cx, y = STAGE.ground; if (v.joints[e.bone]) [x, y] = tipOf(solve(v, C.samplePose(a, e.follow ? t : Math.min(e.t, a.duration))), v, e.bone);
    out.push({ fx: e.fx, t: u, x, y, front: e.front, scale: e.scale / 100 });
  } return out;
}
// Un movimiento sin bucle mantiene la última pose hasta que terminan sus efectos.
const roomFor = (a) => { if (!a.loop) for (const e of a.fx) if (!e.fx.loop) a.duration = Math.max(a.duration, +(e.t + e.fx.duration).toFixed(3)); };
// Punta de una pieza en pantalla. En las piezas del tronco se usa su centro.
function tipOf(M, v, bone) { if (bone.startsWith('antebrazo') && M['mano' + bone.at(-1)]) return M['mano' + bone.at(-1)].pos; const j = v.joints[bone], a = M[bone].alt; if (a) return C.apply(a, j.x, j.y - Math.hypot(...j.tip)); const k = /^(ante|pant|cabeza|cuello|mano|garra|punta|cola|pata|ala|hoja|abdomen)/.test(bone) ? 1 : .5; return C.apply(M[bone].m, j.x + j.tip[0] * k, j.y + j.tip[1] * k); }
const cleanAttach = (a, bs) => (Array.isArray(a.fx) ? a.fx : []).slice(0, 12).flatMap((e) => { const fx = E.cleanFx(e?.fx); return fx ? [{ name: String(e.name ?? 'Efecto').slice(0, 60), fx, t: clamp(+e.t || 0, 0, a.duration), bone: bs.some((b) => b.id === e.bone) ? e.bone : '', scale: clamp(+e.scale || 100, 20, 300), front: e.front !== false, follow: e.follow === true }] : []; });
const guideEdit = () => (P.guide ? .35 : 1), guideOut = () => (P.guide ? 0 : 1);
const pose = () => (!isFx() && (S.step === 'anim' || S.step === 'export') && anim() ? C.samplePose(anim(), S.t) : {});

// ---------- Lienzo principal ----------
const cv = $('#view'), ctx = cv.getContext('2d');
// Encuadre: caja que contiene al personaje en las 8 direcciones. Las criaturas pequeñas se ven más grandes.
let frameKey, frameBox;
function frame() {
  const k = JSON.stringify([P.base, P.pitch, isFx() && P.fx.layers.map((l) => l.type), isFx() && [P.fx.size, P.fx.anchor]]); if (k === frameKey) return frameBox; frameKey = k; let w = 60, y0 = STAGE.ground - 120, y1 = STAGE.ground + 20;
  if (isFx()) { const D = P.fx.duration, ts = [.1, .25, .4, .6, .8].map((q) => q * D), b = E.boundsFx(P.fx, ts, [0, 90, 225], P.pitch), y = fxY(P.fx); w = Math.max(70, -b.x, b.x + b.w); y0 = Math.min(y - 60, y + b.y); y1 = Math.max(y + 60, y + b.y + b.h); if (S.ghost) { y0 = Math.min(y0, STAGE.ground - 330); y1 = Math.max(y1, STAGE.ground + 10); } return (frameBox = { w: w * 2, y: (y0 + y1) / 2, h: y1 - y0 }); }
  for (const d of C.DIRS) for (const p of baseOf(d.id).parts) { w = Math.max(w, STAGE.cx - p.x, p.x + p.w - STAGE.cx); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + p.h); }
  return (frameBox = { w: w * 2, y: (y0 + y1) / 2, h: y1 - y0 });
}
function viewport() {
  const r = cv.getBoundingClientRect(), f = frame(), s = Math.min(r.width / (f.w + 130), r.height / (f.h + 150)) * zoom, v = { s, x: r.width / 2 - 256 * s + pan[0], y: r.height / 2 - f.y * s + pan[1], r };
  cv.dataset.view = [v.s, v.x, v.y].map((n) => n.toFixed(4)); return v;
}
const toStage = (e) => { const v = viewport(); return [(e.clientX - v.r.left - v.x) / v.s, (e.clientY - v.r.top - v.y) / v.s]; };
function draw() {
  const v = viewport(), dpr = devicePixelRatio, W = Math.round(v.r.width * dpr), H = Math.round(v.r.height * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.x, dpr * v.y);
  // Suelo: su forma muestra la inclinación de la cámara.
  const k = Math.max(.02, Math.sin(P.pitch * Math.PI / 180)), gr = clamp(frame().w * .55, 70, 150);
  ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(STAGE.cx, STAGE.ground, gr, gr * k, 0, 0, 7); ctx.fill(); ctx.stroke();
  const a = C.dirById(S.dir).angle * Math.PI / 180, ax = STAGE.cx + Math.sin(a) * gr, ay = STAGE.ground + Math.cos(a) * gr * k;
  ctx.fillStyle = '#f2b33d'; ctx.beginPath(); ctx.arc(ax, ay, 5, 0, 7); ctx.fill();
  const sk = P.sketch[S.dir];
  const sketch = () => { if (sk && S.showSketch && S.step === 'dibujo' && images.has(sk.img)) { ctx.globalAlpha = S.sketchOpacity / 100; ctx.drawImage(images.get(sk.img), sk.x, sk.y, sk.w, sk.h); ctx.globalAlpha = 1; } };
  if (isFx() && S.ghost && S.step !== 'export') ghost();
  if (S.step === 'export' && anim() && !S.exp.plain && preview()) return;
  const vw = viewOf(S.dir), M = drawCharacter(ctx, vw, pose(), { guide: S.step === 'export' ? guideOut() : guideEdit(), only: S.step === 'dibujo' && S.solo ? S.part : null });
  if (S.step === 'dibujo' && S.symmetry && canMirror()) { ctx.strokeStyle = 'rgba(242,179,61,.7)'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); line([STAGE.cx, frame().y - frame().h / 2 - 30], [STAGE.cx, STAGE.ground + 25]); ctx.setLineDash([]); }
  sketch();
  if (S.step === 'dibujo' && (!S.auto || S.tool === 'mover') && !work) { const p = vw.parts.find((q) => q.id === S.part), b = box(p); if (b) { ctx.strokeStyle = '#f2b33d'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.3; ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); ctx.setLineDash([]); } }
  if (S.step === 'joints' || (S.step === 'anim' && !S.playing)) {
    for (const pass of [0, 1]) for (const b of bones()) {
      const [x, y] = M[b.id].pos, par = M[b.parent];
      if (!pass) { if (par) { ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,22,27,.6)'; line(par.pos, [x, y]); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; line(par.pos, [x, y]); } continue; }
      const on = b.id === S.bone; ctx.beginPath(); ctx.arc(x, y, on ? 7.5 : 5, 0, 7); ctx.fillStyle = on ? '#f2b33d' : '#fff'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#14161a'; ctx.stroke();
    }
  }
  if (S.step === 'dibujo' && cursor && ['pincel', 'borrador'].includes(S.tool)) { ctx.beginPath(); S.brush === 'pixel' ? ctx.rect(...pixelAt(...cursor), S.size, S.size) : ctx.arc(cursor[0], cursor[1], S.size / 2, 0, 7); ctx.lineWidth = 1 / v.s; ctx.strokeStyle = '#fff'; ctx.stroke(); }
}
// Silueta de referencia: el personaje abierto en su sección, para calcular tamaños.
function ghost() {
  const q = parked.personaje?.P ?? (parked.personaje ??= { P: fresh('personaje'), undo: [], redo: [], dirty: false, view: { step: 'base', dir: 'S', anim: 0, t: 0 } }).P, b = baseOf(S.dir, q.base, P.pitch), M = C.solve(b.joints, {}, C.dirById(S.dir).angle, P.pitch, X.bonesOf(q.base));
  const key = S.dir + P.pitch + JSON.stringify(q.base); if (ghost.key !== key) { ghost.key = key; ghost.c = newCanvas(STAGE.w, STAGE.h); const g = ghost.c.getContext('2d'); for (const p of C.drawOrder(b.parts, M, b.skirt)) if (p.canvas) { g.save(); g.transform(...M[p.bone].m); g.drawImage(p.canvas, p.x, p.y, p.w, p.h); g.restore(); } }
  ctx.globalAlpha = .45; ctx.drawImage(ghost.c, 0, 0); ctx.globalAlpha = 1;
}
const line = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
const box = (p) => { const l = [baseShown(p.id) && p.base, p.paint].filter(Boolean); if (!l.length) return null; const x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y)); return { x, y, w: Math.max(...l.map((q) => q.x + q.w)) - x, h: Math.max(...l.map((q) => q.y + q.h)) - y }; };

const thumbs = {};
function buildCompass() {
  const el = $('#compass');
  for (const id of ['NO', 'N', 'NE', 'O', null, 'E', 'SO', 'S', 'SE']) {
    if (!id) { el.append(h('div', { id: 'dirname' })); continue; }
    const c = newCanvas(144, 144), dot = h('i');
    const b = h('button', { title: C.dirById(id).name, 'aria-label': C.dirById(id).name, 'data-dir': id, onclick: () => { S.dir = id; render(); } }, c, dot);
    thumbs[id] = { b, c, dot }; el.append(b);
  }
}
function drawThumbs() {
  const f = frame(), k = 128 / Math.max(f.w, f.h + 24);
  for (const d of C.DIRS) { const g = thumbs[d.id].c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 144, 144); g.setTransform(k, 0, 0, k, 72 - 256 * k, 72 - f.y * k); drawCharacter(g, viewOf(d.id), pose(), { guide: S.step === 'export' ? guideOut() : guideEdit(), q: .22 }); }
}
// ---------- Dibujo ----------
let cursor = null;
function hitPart(v, x, y, M = solve(v, pose())) {
  for (const p of C.drawOrder(v.parts, M, v.skirt).reverse()) {
    const m = M[p.bone].m, d = m[0] * m[3] - m[1] * m[2], ux = x - m[4], uy = y - m[5], lx = (m[3] * ux - m[2] * uy) / d, ly = (-m[1] * ux + m[0] * uy) / d;
    for (const l of [baseShown(p.id) && p.base, p.paint]) {
      if (!l) continue; const im = l.canvas ?? images.get(l.img), ix = (lx - l.x) / l.w * im.width, iy = (ly - l.y) / l.h * im.height;
      if (ix >= 0 && iy >= 0 && ix < im.width && iy < im.height && im.getContext('2d').getImageData(ix, iy, 1, 1).data[3] > 40) return p;
    }
  }
}
const full = () => { const c = newCanvas(STAGE.w * RES, STAGE.h * RES); c.getContext('2d').scale(RES, RES); return c; };
const place = (g, l) => g.drawImage(l.canvas ?? images.get(l.img), l.x, l.y, l.w, l.h);
// Con simetría, lo que se pinta a un lado se repite en el otro. Solo tiene sentido de frente o de espaldas.
const canMirror = () => ['S', 'N'].includes(S.dir), SHAPES = ['linea', 'rectangulo', 'elipse'];
const pixelAt = (x, y) => [Math.floor(x / S.size) * S.size, Math.floor(y / S.size) * S.size];
function startStroke(p) {
  const v = viewOf(S.dir), make = (id) => {
    const part = v.parts.find((q) => q.id === id), pre = full(), mask = full(), out = full();
    if (part.paint) { place(pre.getContext('2d'), part.paint); place(mask.getContext('2d'), part.paint); }
    if (part.base) place(mask.getContext('2d'), part.base);
    out.getContext('2d').drawImage(pre, 0, 0, STAGE.w, STAGE.h);
    return { pre, mask, out, stroke: full(), clip: S.inside && (part.base || part.paint) };
  };
  work = { dir: S.dir, items: { [p]: make(p) }, tool: S.tool, paths: [[p, false]], last: null, left: 0 };
  if (S.symmetry && canMirror()) { const m = v.parts.some((q) => q.id === C.mirrorBone(p)) ? C.mirrorBone(p) : p; work.items[m] ??= make(m); work.paths.push([m, true]); }
}
// Ejecuta un dibujo en cada pieza implicada, reflejado cuando toca.
function onStroke(fn, clear) {
  for (const [id, mirror] of work.paths) { const g = work.items[id].stroke.getContext('2d'); g.save(); if (clear) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); clear = work.paths[0][0] !== work.paths[1]?.[0]; } if (mirror) { g.translate(STAGE.cx * 2, 0); g.scale(-1, 1); } g.strokeStyle = g.fillStyle = S.color; g.lineCap = g.lineJoin = 'round'; fn(g); g.restore(); }
}
function composite() {
  for (const w of Object.values(work.items)) {
    const o = w.out.getContext('2d'); o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, o.canvas.width, o.canvas.height); o.drawImage(w.pre, 0, 0);
    let st = w.stroke;
    if (w.clip && work.tool !== 'borrador') { st = w.tmp ??= newCanvas(o.canvas.width, o.canvas.height); const t = st.getContext('2d'); t.globalCompositeOperation = 'copy'; t.drawImage(w.stroke, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(w.mask, 0, 0); }
    o.globalAlpha = S.opacity / 100; if (work.tool === 'borrador') o.globalCompositeOperation = 'destination-out'; o.drawImage(st, 0, 0); o.restore();
  }
}
function strokeTo(x, y, pressure, end) {
  const k = pressure ? .35 + pressure * .9 : 1, size = S.size * k;
  if (!work.last) { work.last = work.mid = work.pen = [x, y]; stamp([x, y], [x + .01, y], [x + .01, y], size); return; }
  // Suavizado: el trazo sigue al cursor con un poco de retraso y así absorbe el temblor.
  const lag = end ? 0 : S.smooth / 100 * .88; work.pen = [work.pen[0] * lag + x * (1 - lag), work.pen[1] * lag + y * (1 - lag)];
  const p = work.pen, m = [(p[0] + work.last[0]) / 2, (p[1] + work.last[1]) / 2]; stamp(work.mid, work.last, end ? p : m, size); work.last = p; work.mid = m;
}
// Tramo curvo de a hasta b, con c como punto de control.
function stamp(a, c, b, size) {
  if (S.brush === 'redondo') return onStroke((g) => { g.lineWidth = size; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...c, ...b); g.stroke(); });
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]), step = { pixel: Math.max(.25, S.size / 4), lapiz: .55, aerografo: Math.max(.6, size * .12) }[S.brush], pts = [];
  let d = work.first ? work.left : 0; work.first = true;
  for (; d <= len; d += step) { const t = len ? d / len : 0, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } work.left = d - len;
  if (S.brush === 'pixel') return onStroke((g) => { for (const q of pts) g.fillRect(...pixelAt(...q), S.size, S.size); });
  if (S.brush === 'lapiz') { const dots = pts.flatMap((q) => Array.from({ length: Math.ceil(1 + size * .7) }, () => { const an = Math.random() * 6.3, rr = Math.sqrt(Math.random()) * size / 2; return [q[0] + Math.cos(an) * rr, q[1] + Math.sin(an) * rr, .15 + Math.random() * .4]; })); return onStroke((g) => { for (const [x, y, al] of dots) { g.globalAlpha = al; g.fillRect(x, y, .7, .7); } }); }
  onStroke((g) => { const rr = size / 2; for (const q of pts) { const gr = g.createRadialGradient(...q, 0, ...q, rr); gr.addColorStop(0, S.color + '2a'); gr.addColorStop(.5, S.color + '14'); gr.addColorStop(1, S.color + '00'); g.fillStyle = gr; g.fillRect(q[0] - rr, q[1] - rr, size, size); } });
}
function shapeTo([x0, y0], [x, y], straight) {
  let w = x - x0, H = y - y0;
  if (straight) { if (S.tool === 'linea') { const a = Math.round(Math.atan2(H, w) / (Math.PI / 12)) * Math.PI / 12, L = Math.hypot(w, H); w = Math.cos(a) * L; H = Math.sin(a) * L; } else { const m = Math.max(Math.abs(w), Math.abs(H)); w = Math.sign(w || 1) * m; H = Math.sign(H || 1) * m; } }
  onStroke((g) => { g.lineWidth = S.size; g.beginPath(); if (S.tool === 'linea') { g.moveTo(x0, y0); g.lineTo(x0 + w, y0 + H); } else if (S.tool === 'rectangulo') g.rect(x0, y0, w, H); else g.ellipse(x0 + w / 2, y0 + H / 2, Math.abs(w / 2), Math.abs(H / 2), 0, 0, 7); S.fillShape && S.tool !== 'linea' ? g.fill() : g.stroke(); }, true);
}
function store(dir, part, canvas, auto = false) {
  const t = B.trim(canvas); (P.paint[dir] ??= {});
  if (!t) { delete P.paint[dir][part]; if (!Object.keys(P.paint[dir]).length) delete P.paint[dir]; return; }
  const img = uid(); images.set(img, t.canvas); P.paint[dir][part] = { img, x: t.x, y: t.y, w: t.w, h: t.h, auto };
}
function endStroke() { const w = work; work = null; edit(() => { for (const id in w.items) store(w.dir, id, w.items[id].out); if (w.tool !== 'borrador') remember(S.color); }); }
const remember = (c) => { P.palette = [c, ...P.palette.filter((q) => q !== c)].slice(0, 12); };
// Convierte la base de una pieza en dibujo propio en las 8 direcciones, para poder borrarla o retocarla.
function bake(id) {
  edit(() => { for (const d of C.DIRS) { const p = viewOf(d.id).parts.find((q) => q.id === id); if (!p.base) continue; const c = full(), g = c.getContext('2d'); place(g, p.base); if (p.paint) place(g, p.paint); store(d.id, id, c, p.paint ? p.paint.auto : true); } P.hidden[id] = true; });
  toast('Ahora puedes borrar y retocar la base de esta pieza. Ya no cambiará con la ropa ni los colores del primer paso.');
}
const mine = () => P.paint[S.dir]?.[S.part];
function turnPaint(deg) {
  const q = mine(), c = full(), g = c.getContext('2d'); g.translate(q.x + q.w / 2, q.y + q.h / 2); g.rotate(deg * Math.PI / 180); g.imageSmoothingQuality = 'high'; g.drawImage(images.get(q.img), -q.w / 2, -q.h / 2, q.w, q.h); edit(() => store(S.dir, S.part, c));
}
const scalePaint = (k) => edit(() => { const q = mine(); P.paint[S.dir][S.part] = { ...q, x: q.x + q.w * (1 - k) / 2, y: q.y + q.h * (1 - k) / 2, w: q.w * k, h: q.h * k, auto: false }; });
const flipPaint = () => edit(() => { const q = mine(); P.paint[S.dir][S.part] = { ...q, img: flipImage(q.img), auto: false }; });
function copyAcross() { // del brazo derecho al izquierdo, por ejemplo
  const v = viewOf(S.dir), q = mine(), id = C.mirrorBone(S.part), flip = canMirror(), from = parts().find((p) => p.id === S.part).bone;
  edit(() => { const n = remap(q, v, v, from, parts().find((p) => p.id === id).bone, flip); if (flip) n.img = flipImage(q.img); P.paint[S.dir][id] = { ...n, auto: false }; S.part = id; });
}
function bucket(p, x, y) {
  const part = viewOf(S.dir).parts.find((q) => q.id === p), see = full(), g = see.getContext('2d');
  if (part.base && baseShown(p)) place(g, part.base); if (part.paint) place(g, part.paint);
  const w = see.width, H = see.height, d = g.getImageData(0, 0, w, H).data, out = full(), og = out.getContext('2d');
  if (part.paint) place(og, part.paint);
  const px = Math.floor(x * RES), py = Math.floor(y * RES); if (px < 0 || py < 0 || px >= w || py >= H) return;
  const i0 = (py * w + px) * 4, ref = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]]; if (ref[3] < 40) return toast('Pulsa dentro de una zona ya pintada para rellenarla.');
  const id = og.getImageData(0, 0, w, H), o = id.data, seen = new Uint8Array(w * H), st = [py * w + px], n = parseInt(S.color.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  while (st.length) {
    const i = st.pop(); if (seen[i]) continue; seen[i] = 1; const k = i * 4;
    if (d[k + 3] < 40) continue;
    const same = Math.abs(d[k] - ref[0]) + Math.abs(d[k + 1] - ref[1]) + Math.abs(d[k + 2] - ref[2]) < 70;
    // El borde suavizado también se cubre, pero no se cruza.
    o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = same ? 255 : Math.max(o[k + 3], 110); if (!same) continue;
    const X = i % w; if (X) st.push(i - 1); if (X < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (H - 1)) st.push(i + w);
  }
  og.setTransform(1, 0, 0, 1, 0, 0); og.putImageData(id, 0, 0); edit(() => { store(S.dir, p, out); remember(S.color); });
}

// Ajusta un dibujo de una pieza a otra dirección o a otro cuerpo, anclado en la articulación.
function remap(q, from, to, bone, bone2, flip) {
  const a = from.joints[bone], b = to.joints[bone2], w = (v, id) => v.parts.find((p) => p.id === id), limb = /[DI]$/.test(bone);
  const wa = w(from, bone), wb = w(to, bone2), len = Math.hypot(...a.tip.slice(0, 2)), len2 = Math.hypot(...b.tip.slice(0, 2));
  const sy = len > 4 ? clamp(len2 / len, .3, 3) : 1, sx = limb || bone === 'cabeza' ? to.thickness[bone2] / from.thickness[bone] : (wb?.w ?? 1) / (wa?.w ?? 1);
  const W = q.w * sx, H = q.h * (bone === 'cabeza' ? sx : sy), x = (q.x - a.x) * sx;
  return { ...q, w: W, h: H, x: b.x + (flip ? -x - W : x), y: b.y + (q.y - a.y) * (bone === 'cabeza' ? sx : sy) };
}
function flipImage(id) { const s = images.get(id), c = newCanvas(s.width, s.height), g = c.getContext('2d'), n = uid(); g.scale(-1, 1); g.drawImage(s, -s.width, 0); images.set(n, c); return n; }
function spread() {
  const src = P.paint[S.dir]; let done = 0;
  edit(() => {
    const from = viewOf(S.dir), mir = C.mirrorDir(S.dir);
    for (const d of C.DIRS) {
      if (d.id === S.dir) continue; const to = viewOf(d.id);
      // Las direcciones del otro lado parten del dibujo en espejo.
      const same = C.angleDiff(S.dir, d.id), other = C.angleDiff(mir, d.id), flip = other < same;
      for (const [id, q] of Object.entries(src)) {
        const part = parts().find((p) => p.id === id); if (!part) continue; const limb = /[DI]$/.test(id);
        if (!limb && Math.min(same, other) > 45) continue; // una cara no sirve para la espalda
        if (['objeto', 'escudo'].includes(id) && flip) continue;
        const id2 = flip ? C.mirrorBone(id) : id, bone2 = flip ? C.mirrorBone(part.bone) : part.bone, old = P.paint[d.id]?.[id2];
        if (old && !old.auto) continue;
        const r = remap(q, from, to, part.bone, bone2, flip); if (flip) r.img = flipImage(q.img);
        (P.paint[d.id] ??= {})[id2] = { ...r, auto: true }; done++;
      }
    }
  });
  toast(done ? 'Dibujo llevado a las demás direcciones. La cabeza y el torso solo pasan a las cercanas: revisa las que falten.' : 'Las demás direcciones ya tienen dibujo propio y no se han tocado.');
}
function changeBase(patch, pitch = P.pitch) {
  const next = { ...P.base, ...patch }, other = X.rigOf(next) !== X.rigOf(P.base);
  if (other && (Object.keys(P.paint).length || Object.keys(P.joints).length) && !confirm('Esta criatura tiene otro esqueleto y tu dibujo no encaja en ella. ¿Cambiar y quitar el dibujo? Podrás deshacerlo.')) return render();
  edit(() => {
    const old = {}, size = JSON.stringify(X.metrics(P.base)); if (!other) for (const d in P.paint) old[d] = viewOf(d);
    P.base = next; P.pitch = pitch;
    if (other) { P.paint = {}; P.joints = {}; P.hidden = {}; P.anims = P.anims.filter(ready); S.anim = 0; S.key = null; }
    else for (const d in P.paint) { const to = viewOf(d); for (const [id, q] of Object.entries(P.paint[d])) { const b = parts().find((p) => p.id === id)?.bone; if (b) P.paint[d][id] = remap(q, old[d], to, b, b, false); } }
    // Los movimientos listos que no has tocado se recalculan para el cuerpo nuevo.
    const resized = other || size !== JSON.stringify(X.metrics(P.base)); P.anims = P.anims.map((a) => ((resized || K.isMove(a.type) || K.isCombo(a)) && ready(a) ? rebuild(a) : a));
  });
}
// Cambia la duración y arrastra con ella el momento de cada efecto.
function stretchTo(a, v) { const f = v / a.duration; C.setDuration(a, v); for (const e of a.fx ?? []) { e.t *= f; for (const l of e.fx.layers) if (l.type === 'estela') { e.fx.duration = clamp(e.fx.duration * f, ...E.LIMITS.duration); l.life = clamp(e.fx.duration, .05, 4); } } }
// a.natural: duración original. a.auto: los efectos son los del ataque y cambian con el arma; al tocarlos pasan a ser tuyos.
const ready = (a) => a.type in templates() || a.type in defenses() || K.isCombo(a) && Object.keys(attacks()).length > 0;
function rebuild(a) {
  if (K.isCombo(a)) {
    const r = buildCombo(a), user = a.auto === false; r.loop = a.loop; r.name = a.name; stretchTo(r, r.duration * a.duration / (a.natural ?? a.duration));
    if (user) { r.auto = false; delete r.fx; if (a.fx) { r.fx = a.fx.map((e) => ({ ...e, t: Math.min(e.t, r.duration) })); roomFor(r); } } return r;
  }
  const r = build(a.type, a.intensity ?? 1), attack = K.isMove(a.type), known = K.ATTACK_NAMES.has(a.name) || Object.values(V.TEMPLATES).some((t) => t[a.type]?.name === a.name);
  stretchTo(r, attack ? r.duration * a.duration / (a.natural ?? a.duration) : a.duration); r.loop = a.loop; r.name = known ? r.name : a.name;
  if (a.fx && (!attack || a.auto !== true)) { r.fx = a.fx.map((e) => ({ ...e, t: Math.min(e.t, r.duration) })); r.auto = false; roomFor(r); } else if (attack && a.auto === false) { delete r.fx; r.auto = false; }
  return r;
}
const context = (intensity) => { const m = X.metrics(P.base); return { rig: X.rigOf(P.base), bones: bones(), intensity, height: m.height, leg: m.leg, joints: baseOf(S.dir).joints, angle: C.dirById(S.dir).angle, pitch: P.pitch }; };
// Los ataques con efectos retocados los llevan también al combo.
const ownFx = () => Object.fromEntries(P.anims.filter((a) => K.isMove(a.type) && a.auto === false).map((a) => [a.type, { fx: a.fx ?? [], span: Math.max(...Object.values(a.keys).flat().map((k) => k.t), .1) }]));
function buildCombo({ hits, pace = 100, finish = true, intensity = 1, preset }) {
  const a = { ...K.buildCombo(hits, P.base, context(intensity), { pace, finish, own: ownFx() }), intensity, auto: true }; if (preset) a.preset = preset; if (a.fx.length) roomFor(a); else delete a.fx; a.natural = a.duration; return a;
}
const syncCombos = () => { P.anims = P.anims.map((a) => (K.isCombo(a) && a.auto !== false ? rebuild(a) : a)); };
function build(type, intensity) {
  const m = X.metrics(P.base), o = { rig: X.rigOf(P.base), bones: bones(), intensity, height: m.height, leg: m.leg }; if (!K.isMove(type)) return { ...V.makeAnimation(type, o), intensity };
  const a = { ...K.buildAttack(type, P.base, context(intensity)), intensity, auto: true }; if (a.fx.length) roomFor(a); else delete a.fx; a.natural = a.duration; return a;
}

// ---------- Bocetos e importación ----------
const pickFiles = (accept, multiple) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple, id: 'filepick', hidden: true }); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; document.body.append(i); i.click(); });
async function readImage(file) { const bmp = await createImageBitmap(file), k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height)), c = newCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k))); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close(); return c; }
function removeBackground(c) { // solo si las esquinas son opacas y de un color parecido
  const g = c.getContext('2d'), w = c.width, H = c.height, im = g.getImageData(0, 0, w, H), d = im.data, cs = [0, w - 1, (H - 1) * w, H * w - 1].map((i) => i * 4), r = cs[0];
  const near = (k) => Math.abs(d[k] - d[r]) + Math.abs(d[k + 1] - d[r + 1]) + Math.abs(d[k + 2] - d[r + 2]) < 48;
  if (cs.some((k) => d[k + 3] < 250 || !near(k))) return;
  const ref = [d[r], d[r + 1], d[r + 2]], st = cs.map((k) => k / 4), seen = new Uint8Array(w * H);
  while (st.length) { const i = st.pop(); if (seen[i]) continue; seen[i] = 1; const k = i * 4; if (Math.abs(d[k] - ref[0]) + Math.abs(d[k + 1] - ref[1]) + Math.abs(d[k + 2] - ref[2]) >= 48) continue; d[k + 3] = 0; const x = i % w; if (x) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (H - 1)) st.push(i + w); }
  g.putImageData(im, 0, 0);
}
function figure() { const l = baseOf(S.dir).parts.filter((p) => p.id !== 'objeto'), x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y)); return { x, y, w: Math.max(...l.map((q) => q.x + q.w)) - x, h: Math.max(...l.map((q) => q.y + q.h)) - y }; }
async function addSketch(file) {
  file ??= (await pickFiles('image/png,image/jpeg,image/webp'))[0]; if (!file) return;
  const c = await readImage(file); removeBackground(c); const t = B.trim(c, 1); if (!t) return toast('La imagen está vacía.', true);
  edit(() => fitSketch(t));
}
// ---------- Crear desde una imagen (Gemini) ----------
const ask = async (p) => { const r = await p; if (r.error) throw new Error(r.error); return r.value; };
const ai = { file: null, image: null, result: null, busy: false, error: '', status: { hasKey: false }, sketch: true, editKey: false };
async function openAI(file) {
  Object.assign(ai, { image: null, result: null, busy: false, error: '', editKey: false, status: await ask(desk.aiStatus()) });
  if (file) await pickAI(file); drawAI(); if (!$('#ai').open) $('#ai').showModal();
}
async function pickAI(file) { file ??= (await pickFiles('image/png,image/jpeg,image/webp'))[0]; if (!file) return; ai.result = null; ai.error = ''; try { ai.image = await readImage(file); } catch { ai.error = 'No se puede leer esa imagen. Usa PNG, JPG o WebP.'; } }
async function lookAI() {
  const k = Math.min(1, 1280 / Math.max(ai.image.width, ai.image.height)), c = newCanvas(Math.max(1, Math.round(ai.image.width * k)), Math.max(1, Math.round(ai.image.height * k))), g = c.getContext('2d'), turn = (ai.turn = {});
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(ai.image, 0, 0, c.width, c.height); Object.assign(ai, { busy: true, error: '', result: null }); drawAI();
  try {
    const a = await ask(desk.aiLook({ image: c.toDataURL('image/jpeg', .9).split(',')[1], prompt: I.PROMPT, schema: I.schema() })); if (ai.turn !== turn) return;
    if (a) { ai.result = I.toProposal(a, P.base.style); if (!ai.result) ai.error = 'No se ve ningún personaje en la imagen. Prueba con otra.'; }
  } catch (e) { if (ai.turn !== turn) return; ai.error = e.message[0].toUpperCase() + e.message.slice(1); }
  ai.busy = false; drawAI();
}
function closeAI() { ai.turn = null; if (ai.busy) desk.aiCancel(); ai.busy = false; ai.image = ai.result = null; $('#ai').close(); }
function applyAI() {
  const { base, dir, box } = ai.result, img = ai.image, sketch = ai.sketch; closeAI(); toSection(base.kind);
  if ((Object.keys(P.paint).length || Object.keys(P.sketch).length) && !confirm('Se quitará lo que has dibujado en este proyecto. ¿Continuar? Podrás deshacerlo.')) return;
  let cut = null; if (sketch) { const m = .02, b = box ?? { x: 0, y: 0, w: 1, h: 1 }, x0 = Math.max(0, b.x - m) * img.width, y0 = Math.max(0, b.y - m) * img.height, w = Math.min(1, b.x + b.w + m) * img.width - x0, H = Math.min(1, b.y + b.h + m) * img.height - y0, c = newCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(H))); c.getContext('2d').drawImage(img, -x0, -y0); removeBackground(c); cut = B.trim(c, 1); }
  edit(() => {
    Object.assign(P, { base, paint: {}, joints: {}, hidden: {}, sketch: {}, guide: false }); S.dir = dir; S.step = 'base'; S.anim = 0; S.key = null;
    P.anims = P.anims.filter(ready).map(rebuild); if (cut) fitSketch(cut);
  });
  toast(cut ? 'Personaje creado. Cambia lo que quieras; en «Dibujar» tienes la imagen para calcar los detalles.' : 'Personaje creado. Ahora puedes cambiar lo que quieras.');
}
function drawAI() {
  const { image, result, busy, status } = ai, needKey = !status.hasKey || ai.editKey, field = h('input', { type: 'password', id: 'ai-key', autocomplete: 'off', placeholder: 'Pega aquí tu clave' });
  const save = async () => { try { ai.error = ''; ai.status = await ask(desk.aiKey(field.value)); ai.editKey = false; } catch (e) { ai.error = 'No se ha guardado: ' + e.message; } drawAI(); };
  const show = (c, label) => h('figure', {}, c, h('figcaption', {}, label)), thumb = () => { const c = newCanvas(260, 260), k = Math.min(1, 250 / Math.max(image.width, image.height)); c.getContext('2d').drawImage(image, 130 - image.width * k / 2, 130 - image.height * k / 2, image.width * k, image.height * k); return c; };
  const made = () => { const c = newCanvas(260, 260); paintBase(c, result.base, C.dirById(result.dir).angle); return c; };
  $('#ai').replaceChildren(h('h2', { id: 'ai-title' }, 'Crear desde una imagen'), h('p', {}, 'Gemini mira la foto o el dibujo y prepara un primer personaje con las piezas del programa. Después lo cambias todo a tu gusto.'),
    ...(needKey ? [h('label', { for: 'ai-key' }, 'Clave de Gemini'), h('div', { class: 'row' }, field, btn('Guardar clave', save, { class: 'main' })), h('p', {}, 'Es gratuita y se crea con una cuenta de Google. Se guarda cifrada en este ordenador.'), btn('Conseguir una clave', () => desk.aiGetKey())]
      : [h('div', { class: 'pair' }, image ? show(thumb(), 'Tu imagen') : h('button', { class: 'drop', onclick: async () => { await pickAI(); drawAI(); } }, 'Elegir imagen'), result ? show(made(), 'Primera versión') : h('div', { class: 'wait', role: 'status' }, busy ? 'Gemini está mirando la imagen…' : 'Aquí verás el resultado')),
        result?.missing.length > 0 && h('p', { class: 'missing' }, 'Para dibujar tú encima: ' + result.missing.join(', ') + '.'), result && check('Dejar la imagen como boceto para calcar', ai.sketch, (v) => (ai.sketch = v)),
        h('p', {}, 'La imagen se envía a Google. Con una clave gratuita, Google puede usarla para mejorar sus productos: no envíes fotos de otras personas sin su permiso.')].filter(Boolean)),
    ai.error ? h('p', { class: 'bad', role: 'alert' }, ai.error) : '',
    h('div', { class: 'foot' }, !needKey && !busy && btn('Cambiar clave', () => { ai.editKey = true; drawAI(); }), h('span'), btn('Cancelar', closeAI), !needKey && image && !busy && btn('Otra imagen', async () => { await pickAI(); drawAI(); }), !needKey && image && !busy && btn(result ? 'Probar otra vez' : 'Crear personaje', lookAI, { class: result ? '' : 'main' }), result && btn('Usar este personaje', () => run(applyAI), { class: 'main' })));
}
function fitSketch(t) { const f = figure(), k = f.h / t.h, img = uid(); images.set(img, t.canvas); P.sketch[S.dir] = { img, w: t.w * k, h: f.h, x: f.x + f.w / 2 - t.w * k / 2, y: f.y }; S.showSketch = true; }
function splitSketch() {
  const sk = P.sketch[S.dir], v = viewOf(S.dir), src = full(); place(src.getContext('2d'), sk);
  const w = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, w, H).data, out = {};
  for (let i = 0; i < w * H; i++) {
    const k = i * 4; if (d[k + 3] < 8) continue;
    const id = C.nearestBone(v.joints, (i % w) / RES, Math.floor(i / w) / RES, v.thickness, bones()), o = (out[id] ??= new ImageData(w, H)).data;
    o[k] = d[k]; o[k + 1] = d[k + 1]; o[k + 2] = d[k + 2]; o[k + 3] = d[k + 3];
  }
  edit(() => { P.paint[S.dir] = {}; for (const id in out) { const c = newCanvas(w, H); c.getContext('2d').putImageData(out[id], 0, 0); store(S.dir, id, c); } P.guide = true; S.showSketch = false; });
  toast('Boceto repartido en piezas. La base queda como guía y no se exporta; retoca los cortes con el pincel.');
}
async function importParts(files) {
  files ??= await pickFiles('.png,.webp,.psd', true); if (!files.length) return;
  const list = [];
  for (const f of files) {
    if (/\.psd$/i.test(f.name)) { const psd = window.agPsd.readPsd(await f.arrayBuffer(), { skipThumbnail: true, skipCompositeImageData: true }); const walk = (ls, pre) => ls?.forEach((l) => (l.children ? walk(l.children, `${pre} ${l.name}`) : l.canvas && !l.hidden && list.push({ name: `${l.name}`, group: pre, canvas: l.canvas, x: l.left, y: l.top }))); walk(psd.children, ''); }
    else { const c = await readImage(f), t = B.trim(c, 1); if (t) list.push({ name: f.name.replace(/\.\w+$/, ''), canvas: t.canvas, x: t.x, y: t.y }); }
  }
  if (!list.length) return toast('No he encontrado capas con dibujo.', true);
  const x0 = Math.min(...list.map((l) => l.x)), y0 = Math.min(...list.map((l) => l.y)), x1 = Math.max(...list.map((l) => l.x + l.canvas.width)), y1 = Math.max(...list.map((l) => l.y + l.canvas.height));
  const f = figure(), k = f.h / (y1 - y0), ox = f.x + f.w / 2 - (x1 - x0) * k / 2, v = viewOf(S.dir), acc = {}; let known = 0;
  for (const l of list) {
    let g = C.guessBone(l.name) ?? C.guessBone(`${l.group ?? ''}`); if (g && !v.joints[g.id]) g = null; const q = { x: ox + (l.x - x0) * k, y: f.y + (l.y - y0) * k, w: l.canvas.width * k, h: l.canvas.height * k };
    if (g) known++;
    let id = g?.id ?? C.nearestBone(v.joints, q.x + q.w / 2, q.y + q.h / 2, v.thickness, bones());
    // Sin lado en el nombre, lo decide la posición.
    if (g && g.side === null) { const s = Math.abs(v.joints[g.part + 'D'].x - q.x - q.w / 2) <= Math.abs(v.joints[g.part + 'I'].x - q.x - q.w / 2) ? 'D' : 'I'; id = g.part + s; }
    const c = (acc[id] ??= full()); c.getContext('2d').drawImage(l.canvas, q.x, q.y, q.w, q.h);
  }
  edit(() => { for (const id in acc) store(S.dir, id, acc[id]); P.guide = true; });
  toast(`${list.length} capas importadas; ${known} reconocidas por su nombre. La base queda como guía.`);
}

// ---------- Ratón ----------
let drag = null, space = false;
cv.addEventListener('pointerdown', (e) => {
  cv.focus(); const [x, y] = toStage(e);
  if (e.button === 1 || (space && e.button === 0)) { drag = { kind: 'pan', cx: e.clientX, cy: e.clientY, p: [...pan] }; cv.setPointerCapture(e.pointerId); return; }
  if (e.button) return;
  if (S.step === 'dibujo') {
    if (S.tool === 'boceto') { const s = P.sketch[S.dir]; if (s) drag = { kind: 'sketch', x, y, s: { ...s }, before: snap() }; }
    else if (S.tool === 'cuentagotas' || e.altKey) { const r = cv.getBoundingClientRect(); draw(); const d = ctx.getImageData((e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio, 1, 1).data; if (d[3] > 200) { S.color = '#' + [d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, '0')).join(''); if (S.tool === 'cuentagotas') S.tool = 'pincel'; render(); } return; }
    else {
      if (S.auto && !S.solo) { const p = hitPart(viewOf(S.dir), x, y); if (p) S.part = p.id; }
      if (S.tool === 'relleno') return bucket(S.part, x, y);
      if (S.tool === 'mover') { const q = mine(); if (q) drag = { kind: 'move', x, y, q: { ...q }, before: snap() }; else toast('Esta pieza no tiene dibujo tuyo en esta dirección.'); render(); if (drag) cv.setPointerCapture(e.pointerId); return; }
      if (S.tool === 'borrador' && !mine()) { const id = S.part, b = viewOf(S.dir).parts.find((q) => q.id === id); return b.base && baseShown(id) ? toast(`«${b.name}» es parte de la base. ¿Quieres poder borrarla?`, false, ['Editar la base', () => bake(id)]) : undefined; }
      startStroke(S.part); drag = { kind: SHAPES.includes(S.tool) ? 'shape' : 'paint', from: [x, y] };
      if (drag.kind === 'paint') { strokeTo(x, y, e.pointerType === 'pen' ? e.pressure : 0); composite(); draw(); }
    }
  } else if (S.step === 'joints' || (S.step === 'anim' && !S.playing)) {
    const v = viewOf(S.dir), M = solve(v, pose()); let id = null, bd = 13 / viewport().s + 4;
    for (const b of bones()) { const d = Math.hypot(M[b.id].pos[0] - x, M[b.id].pos[1] - y); if (d < bd) { bd = d; id = b.id; } }
    if (!id && S.step === 'anim') id = hitPart(v, x, y, M)?.bone;
    if (!id) return; S.bone = id;
    if (S.step === 'joints') drag = { kind: 'joint', x, y, o: { x: 0, y: 0, ...P.joints[S.dir]?.[id] }, before: snap() };
    else if (anim()) { S.t = snapT(S.t); drag = { kind: 'pose', x, y, a: Math.atan2(y - M[id].pos[1], x - M[id].pos[0]), c: M[id].pos, sum: 0, p: C.sampleTrack(anim().keys[id], S.t, anim().duration, anim().loop, id), before: snap() }; }
    render();
  }
  if (drag) cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  const [x, y] = toStage(e); cursor = [x, y];
  if (!drag) { if (S.step === 'dibujo') draw(); return; }
  const dx = x - drag.x, dy = y - drag.y, a = C.dirById(S.dir).angle * Math.PI / 180;
  if (drag.kind === 'pan') pan = [drag.p[0] + e.clientX - drag.cx, drag.p[1] + e.clientY - drag.cy];
  if (drag.kind === 'paint') { const l = e.getCoalescedEvents?.() ?? []; for (const q of l.length ? l : [e]) strokeTo(...toStage(q), q.pointerType === 'pen' ? q.pressure : 0); drag.pressure = e.pointerType === 'pen' ? e.pressure : 0; drag.to = [x, y]; composite(); }
  if (drag.kind === 'shape') { drag.moved = true; shapeTo(drag.from, [x, y], e.shiftKey); composite(); }
  if (drag.kind === 'move') { drag.moved = true; P.paint[S.dir][S.part] = { ...drag.q, x: drag.q.x + dx, y: drag.q.y + dy, auto: false }; }
  if (drag.kind === 'sketch') { drag.moved = true; P.sketch[S.dir] = { ...drag.s, x: drag.s.x + dx, y: drag.s.y + dy }; }
  if (drag.kind === 'joint') { drag.moved = true; (P.joints[S.dir] ??= {})[S.bone] = { x: drag.o.x + dx, y: drag.o.y + dy }; }
  if (drag.kind === 'pose') {
    drag.moved = true; let val;
    if (S.mode === 'mover') { const sx = Math.abs(Math.sin(a)) > .5; val = { y: drag.p.y + dy, ...(sx ? { z: drag.p.z + dx * Math.sign(Math.sin(a)) } : { x: drag.p.x + dx * Math.sign(Math.cos(a)) }) }; }
    else {
      const n = Math.atan2(y - drag.c[1], x - drag.c[0]); let d = n - drag.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; drag.a = n; drag.sum += d * 180 / Math.PI;
      // De lado se balancea adelante/atrás; de frente o de espaldas se abre y se cierra.
      val = Math.abs(Math.sin(a)) > .5 ? { rot: drag.p.rot + drag.sum * Math.sign(Math.sin(a)) } : { side: drag.p.side + drag.sum * Math.sign(Math.cos(a)) * (S.bone.endsWith('I') ? -1 : 1) };
    }
    C.setKey(anim(), S.bone, S.t, val); delete anim().type;
  }
  draw();
});
function endDrag() { if (!drag) return; const d = drag; drag = null; if (d.kind === 'paint') { if (d.to) { strokeTo(...d.to, d.pressure, true); composite(); } endStroke(); } else if (d.kind === 'shape') { if (d.moved) endStroke(); else { work = null; render(); } } else if (d.moved) { push(d.before); render(); } }
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('pointerleave', () => { cursor = null; if (S.step === 'dibujo') draw(); });
cv.addEventListener('wheel', (e) => { e.preventDefault(); const v = viewport(), z = clamp(zoom * Math.exp(-e.deltaY * .0015), .4, 12), k = z / zoom, mx = e.clientX - v.r.left, my = e.clientY - v.r.top, cx = v.r.width / 2, cy = v.r.height / 2; pan = [(pan[0] + cx - mx) * k + mx - cx, (pan[1] + cy - my) * k + my - cy]; zoom = z; draw(); }, { passive: false });
$('#stage').addEventListener('dragover', (e) => e.preventDefault()); addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (!f.length) return; if ($('#ai').open) { if (!ai.busy && ai.status.hasKey) run(async () => { await pickAI(f[0]); drawAI(); }); return; } S.step = 'dibujo'; run(() => (f.length > 1 || /\.psd$/i.test(f[0].name) ? importParts(f) : addSketch(f[0]))); });

$('#ai').addEventListener('cancel', (e) => { e.preventDefault(); closeAI(); });

// ---------- Interfaz ----------
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v == null || v === false) continue; else if (k.startsWith('on')) e[k] = v; else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter((x) => x != null && x !== false)); return e;
}
let toastT; function toast(msg, err, action) { const t = $('#toast'); t.replaceChildren(h('span', {}, msg), action ? h('button', { onclick: action[1] }, action[0]) : ''); t.className = err ? 'err' : ''; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 7000); }
const run = async (fn) => { try { await fn(); } catch (e) { console.error(e); toast('No se ha podido completar: ' + e.message, true); } };
const btn = (label, onclick, p = {}) => h('button', { onclick, ...p }, label);
const slider = (label, value, min, max, step, onlive, ondone, unit = '') => { const o = h('output', {}, value + unit); return h('label', { class: 'field' }, label, h('input', { type: 'range', min, max, step, value, oninput: (e) => { o.textContent = e.target.value + unit; onlive?.(+e.target.value); }, onchange: (e) => ondone?.(+e.target.value) }), o); };
const choose = (label, value, opts, fn) => h('label', { class: 'field' }, label, h('select', { onchange: (e) => fn(e.target.value), value }, Object.entries(opts).map(([k, v]) => h('option', { value: k, selected: String(k) === String(value) }, v))));
const check = (label, checked, fn) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked, onchange: (e) => fn(e.target.checked) }), label);
const next = (id, label) => btn(label, () => go(id), { class: 'main full' });
function go(id) { S.step = id; S.playing = isFx() || (id === 'export' && !!anim()); S.key = null; if (id === 'anim' || id === 'export') S.t = 0; render(); }

// Miniaturas de perfiles y estilos: se dibujan de una en una para no congelar la ventana.
const cards = new Map(), queue = [];
function card(kind, id, style, use = '') {
  const detail = P.base.detail, k = kind + id + style + use + detail; let c = cards.get(k); if (c) return c;
  c = newCanvas(150, 150); cards.set(k, c); queue.push([c, { ...X.presetBase(kind, id, style), detail }]); if (queue.length === 1) setTimeout(nextCard); return c;
}
function nextCard() {
  const [c0, q] = queue[0]; if (q.fxCard) paintFx(c0, q.fxCard); else paintBase(c0, q, 35);
  queue.shift(); if (queue.length) setTimeout(nextCard);
}
function paintFx(c, fx, t = .3) { const b = E.boundsFx(fx, [.15, .3, .45].map((q) => q * fx.duration), [35], 30), k = Math.min(2.4, 142 / Math.max(b.w, b.h)); E.drawFx(c.getContext('2d'), fx, fx.duration * t, 35, 30, 75 - (b.x + b.w / 2) * k, 75 - (b.y + b.h / 2) * k, { q: Math.min(1, k), scale: k }); }
// Miniatura de una base cualquiera, ajustada al lienzo.
function paintBase(c, base, angle) {
  const b = X.buildBase(base, angle, 18, 2), l = b.parts, M = C.solve(b.joints, {}, angle, 18, X.bonesOf(base));
  const x0 = Math.min(...l.map((p) => p.x)), y0 = Math.min(...l.map((p) => p.y)), w = Math.max(...l.map((p) => p.x + p.w)) - x0, H = Math.max(...l.map((p) => p.y + p.h)) - y0, m = c.width / 2, k = c.width * .947 / Math.max(w, H), g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, m - (x0 + w / 2) * k, m - (y0 + H / 2) * k); g.imageSmoothingQuality = 'high'; for (const p of C.drawOrder(l, M, b.skirt)) g.drawImage(p.canvas, p.x, p.y, p.w, p.h);
}
function random() {
  const any = (l) => l[Math.floor(Math.random() * l.length)], key = (o) => any(Object.keys(o)), col = (s, l) => { const H = Math.random() * 6, c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(H % 2 - 1)), m = l - c / 2; return '#' + [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(H)].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); }, n = (a, b) => a + 5 * Math.floor(Math.random() * ((b - a) / 5 + 1));
  const size = { headK: n(80, 130), bulk: n(80, 130), legK: n(80, 125) }, maybe = (o, p) => (Math.random() < p ? key(o) : 'nada'), rig = X.rigOf(P.base);
  if (section === 'arma') { const metal = key(X.METALS), id = P.base.species; return { ...size, metal, top: X.METAL_COLOR[metal], bottom: col(.3, .22), accent: col(.45, .42), eyes: col(.85, .6), effect: maybe(X.EFFECTS, .5), guard: key(X.GUARDS), orn: maybe(X.ORNAMENTS, .7), ...(X.isShield(id) ? { emblem: key(X.EMBLEMS) } : {}) }; }
  if (X.isCreature(P.base)) return { ...size, skin: col(.4, .42), accent: col(.6, .62), eyes: col(.8, .6), headgear: any(['nada', 'cuernos']), spikes: key(X.SPIKES) };
  const { huesos, ...fits } = B.OUTFITS, skins = section === 'monstruo' ? ['#7f9f58', '#93b858', '#8fa383', '#b5403a', '#7a5238', '#6f7f9f', '#8a6a9a'] : ['#f3cda8', '#e9b48c', '#c98a5e', '#8d5a3b', '#5f3b28'];
  return { ...size, body: key(B.BODIES), outfit: key(fits), hair: key(B.HAIRS), headgear: maybe(B.HEADGEAR, .6), back: maybe(B.BACKS, .5), item: maybe(B.ITEMS, .8), offhand: maybe(B.OFFHAND, .5), beard: maybe(B.BEARDS, .4), skin: any(skins), hairColor: any(['#2b2326', '#4a2f2a', '#8a4b2a', '#d9a441', '#d5d8de', '#a33b2f']), top: col(.4, .4), bottom: col(.25, .28), boots: col(.3, .24), accent: col(.5, .5), ...(section === 'monstruo' ? { mouth: key(B.MOUTHS), snout: any(['nada', 'nada', 'hocico']), ears: key(B.EARS), eyes: col(.7, .5) } : {}) };
}
// ---------- Armería ----------
let group = 'espadas';
function giveWeapon(kind, slot) {
  const { name, base } = P, w = { ...base, name }; for (const k of ['forged', 'forgedOff', 'style']) delete w[k];
  toSection(kind); if (X.isCreature(P.base)) return toast('Este monstruo no tiene manos. Elige uno con forma humana, como el orco o el esqueleto.', true);
  const was = P.base.detail; changeBase({ [slot]: w, detail: 'epico' }); if (S.step !== 'base') go('base');
  toast(`${P.name} lleva «${name}».${was !== 'epico' ? ' Se ha pasado al acabado épico.' : ''}`);
}
function armory() {
  const b = P.base, sh = X.isShield(b.species), opt = (label, k, list = B.OPTIONS[k]) => choose(label, b[k], list, (v) => changeBase({ [k]: v })), K = (label, k) => slider(label, b[k], 60, 160, 5, null, (v) => changeBase({ [k]: v }), '%');
  const color = (k, n) => h('label', {}, n, h('input', { type: 'color', value: b[k], onchange: (e) => changeBase({ [k]: e.target.value }) }));
  return [h('h2', {}, 'Elige un arma'), h('p', {}, 'Armas, escudos y herramientas. Cámbiale las piezas, dibuja encima y dáselas a tus personajes.'),
    choose('Tipo', group, X.GROUPS, (v) => { group = v; render(); }),
    h('div', { class: 'cards' }, Object.entries(X.WEAPONS).filter(([, q]) => q.group === group).map(([id, q]) => h('button', { onclick: () => changeBase({ ...X.presetBase('arma', id, b.style), place: b.place }), 'aria-pressed': String(b.species === id) }, card('arma', id, b.style), q.name))),
    h('h3', {}, 'Material'), choose('Material', b.metal, X.METALS, (v) => changeBase({ metal: v, top: X.METAL_COLOR[v] })), h('div', { class: 'colors' }, color('top', sh ? 'Metal' : 'Hoja o cabeza'), color('bottom', 'Mango'), color('accent', sh ? 'Fondo' : 'Remates'), color('eyes', 'Gema y magia')),
    h('h3', {}, 'Piezas'), sh ? opt('Emblema', 'emblem') : opt('Guarda', 'guard'), opt('Adorno', 'orn'), choose('Efecto', b.effect, X.EFFECTS, (v) => changeBase({ effect: v, ...(v !== 'nada' ? { eyes: X.EFFECT_COLOR[v] } : {}) })),
    h('h3', {}, 'Medidas'), K('Largo', 'legK'), K('Ancho', 'bulk'), K('Mango y remates', 'headK'),
    h('h3', {}, 'Colocación'), opt('Posición', 'place'), h('div', { class: 'grid2' }, [[0, 'De frente'], [30, 'Cenital 3/4'], [45, 'Isométrica'], [60, 'Muy cenital']].map(([v, n]) => btn(n, () => changeBase({}, v), { 'aria-pressed': String(P.pitch === v) }))),
    h('h3', {}, 'Estilo de dibujo'), h('div', { class: 'cards' }, Object.entries(B.STYLES).map(([k, v]) => h('button', { onclick: () => changeBase({ style: k }), 'aria-pressed': String(b.style === k) }, card('arma', START.arma, k, 'estilo'), v.name))),
    h('h3', {}, 'Ponérsela a'), h('div', { class: 'grid2' }, [['personaje', 'Personaje'], ['monstruo', 'Monstruo']].flatMap(([k, n]) => [!sh && btn(`${n}: mano derecha`, () => giveWeapon(k, 'forged')), btn(`${n}: mano izquierda`, () => giveWeapon(k, 'forgedOff'))])), h('p', {}, 'Pasa el diseño del arma. Lo que hayas dibujado encima no se copia.'),
    btn('Combinar al azar', () => changeBase(random()), { class: 'full', style: 'margin-top:12px' }), next('dibujo', 'Dibujar encima')];
}
// ---------- Taller de efectos ----------
let fxGroup = 'golpes', fxLayer = 0;
const editFx = (patch) => edit(() => Object.assign(P.fx, patch));
function fxCard(id) { const k = 'fx' + id; let c = cards.get(k); if (c) return c; c = newCanvas(150, 150); cards.set(k, c); queue.push([c, { fxCard: E.effect(id) }]); if (queue.length === 1) setTimeout(nextCard); return c; }
const colors3 = (l, fn) => h('div', { class: 'colors' }, ['Centro', 'Medio', 'Borde'].map((n, i) => h('label', {}, n, h('input', { type: 'color', value: l[i], onchange: (e) => fn(l.map((c, j) => (j === i ? e.target.value : c))) }))));
const palettes = (cur, fn) => choose('Color', Object.keys(E.PALETTES).find((k) => E.PALETTES[k].slice(1).join() === cur.join()) ?? '', { '': 'Personalizado', ...Object.fromEntries(Object.entries(E.PALETTES).map(([k, q]) => [k, q[0]])) }, (v) => v && fn(E.PALETTES[v].slice(1)));
function effects() {
  const f = P.fx, S1 = (n, k, step, u) => slider(n, +f[k].toFixed(2), ...E.LIMITS[k], step, null, (v) => editFx({ [k]: v }), u);
  // Al cambiar la duración, las capas se estiran con ella.
  const stretch = (v) => edit(() => { const k = v / f.duration; f.duration = v; for (const l of f.layers) { l.delay = clamp(l.delay * k, 0, 3); l.life = clamp(l.life * k, .05, 4); if (l.type === 'particulas') { l.speed = clamp(l.speed / k, -900, 900); l.drag = clamp(l.drag / k, 0, 12); l.grav = clamp(l.grav / k / k, -900, 1400); } } });
  return [h('h2', {}, 'Elige un efecto'), h('p', {}, 'Golpes, tajos, magia y humo. Cámbialos a tu gusto y añádelos a los movimientos de tus personajes.'),
    choose('Tipo', fxGroup, E.GROUPS, (v) => { fxGroup = v; render(); }),
    h('div', { class: 'cards fx' }, Object.entries(E.EFFECTS).filter(([, q]) => q.group === fxGroup).map(([id, q]) => h('button', { onclick: () => { S.t = 0; fxLayer = 0; edit(() => { P.base.species = id; P.fx = E.effect(id); }); }, 'aria-pressed': String(P.base.species === id) }, fxCard(id), q.name))),
    h('h3', {}, 'Color'), palettes(f.colors, (colors) => editFx({ colors })), colors3(f.colors, (colors) => editFx({ colors })), f.layers.some((l) => l.colors) && h('p', {}, 'Alguna capa, como el humo, tiene su propio color. Lo cambias en «Capas».'),
    h('h3', {}, 'Aspecto'), choose('Acabado', f.style, E.STYLE, (v) => editFx({ style: v })), S1('Tamaño', 'size', 5, '%'), S1('Cantidad', 'amount', 5, '%'), S1('Resplandor', 'glow', 5, '%'), f.layers.some((l) => l.type === 'arco') && S1('Inclinar el tajo', 'tilt', 5, '°'),
    h('h3', {}, 'Tiempo'), slider('Duración', +f.duration.toFixed(2), ...E.LIMITS.duration, .05, null, stretch, ' s'), check('En bucle', f.loop, (v) => editFx({ loop: v })), fxTime(),
    h('h3', {}, 'Vista'), check('Ver el personaje de referencia', S.ghost, (v) => { S.ghost = v; frameKey = null; render(); }), slider('Inclinación', P.pitch, 0, 60, 5, null, (v) => edit(() => (P.pitch = v)), '°'),
    h('h3', {}, 'Añadir a un movimiento de'), h('div', { class: 'grid2' }, btn('Mi personaje', () => giveFx('personaje')), btn('Mi monstruo', () => giveFx('monstruo')), btn('Mi arma', () => giveFx('arma'))),
    next('capas', 'Retocar las capas')];
}
const fxTime = () => [btn(S.playing ? 'Pausa' : 'Reproducir', toggle, { class: 'full' }), !S.playing && slider('Momento', +S.t.toFixed(2), 0, +P.fx.duration.toFixed(2), .01, (v) => { S.t = v; draw(); drawThumbs(); }, (v) => { S.t = v; render(); }, ' s')];
function giveFx(kind) {
  const f = structuredClone(P.fx), name = P.name === NAMES.efecto ? E.EFFECTS[P.base.species]?.name ?? P.name : P.name; toSection(kind);
  // Un golpe suelto va al ataque, no a un movimiento en bucle como el reposo.
  if (!f.loop && anim()?.loop !== false) { const i = P.anims.findIndex((a) => K.isAttack(a.type) || a.name === 'Atacar'); if (i >= 0) S.anim = i; }
  attach(name, f); go('anim'); S.t = 0; S.playing = true; render();
  document.querySelector('.fxitem[open]')?.scrollIntoView({ block: 'nearest' }); toast(`«${name}» añadido al movimiento «${anim().name}».`);
}
function attach(name, fx) {
  edit(() => { if (!anim()) { P.anims.push(makeAnim('atacar')); S.anim = P.anims.length - 1; } const a = anim(), hand = bones().find((b) => b.id === 'antebrazoD'), sweep = fx.layers.some((l) => l.type === 'arco');
    a.auto = false; (a.fx ??= []).push({ name, fx, t: fx.loop ? 0 : +(a.duration * .42).toFixed(2), bone: fx.anchor === 'suelo' ? '' : (sweep || !hand ? bones()[Math.min(1, bones().length - 1)].id : hand.id), scale: 100, front: fx.anchor !== 'suelo' || !fx.layers.some((l) => l.plane === 'suelo'), follow: fx.loop }); roomFor(a); syncCombos(); });
}
// Ataques del cuerpo y el arma actuales, en movimiento y con sus efectos.
let demos = [], demoKey = '', chains = [], chainKey = '';
function attackPanel() {
  const list = Object.entries(attacks()); if (!list.length) return null; const k = JSON.stringify([P.base, P.pitch, S.intensity]);
  if (k !== demoKey) { demoKey = k; demos = list.map(([type]) => ({ type, a: build(type, S.intensity / 100), c: newCanvas(220, 200) })); }
  return [h('h2', {}, 'Ataques'), h('p', {}, section === 'arma' ? 'Pulsa uno para añadirlo o editarlo.' : section === 'monstruo' ? 'Los propios de su cuerpo. Pulsa uno para añadirlo o editarlo.' : 'Los propios del arma que lleva. Pulsa uno para añadirlo o editarlo.'),
    h('div', { class: 'cards attacks' }, demos.map((d) => { const i = P.anims.findIndex((a) => a.type === d.type); return h('button', { 'aria-pressed': String(i >= 0 && i === S.anim), onclick: () => { if (i >= 0) { S.anim = i; S.t = S.raw = 0; S.key = null; S.playing = true; render(); } else addAnim(d.type); } }, d.c, d.a.name); })),
    check('Ver los efectos', S.fxOn !== false, (v) => { S.fxOn = v; render(); }), choose('Velocidad', S.speed ?? 1, { 1: 'Normal', .5: 'Lenta', .25: 'Muy lenta' }, (v) => { S.speed = +v; })];
}
const showAnim = (i) => { S.anim = i; S.t = S.raw = 0; S.key = null; S.playing = true; render(); };
// Tarjetas de defensa y de reacciones: mismo panel, distinta lista de movimientos.
const DECKS = {
  defenses: { title: 'Defensa y esquiva', types: defenses, all: 'Añadir toda la defensa', help: () => (section === 'arma' ? 'Pulsa una para añadirla o editarla.' : 'Según su cuerpo y lo que lleva. También se pueden encadenar en un combo.') },
  reactions: { title: 'Reacciones a golpes', types: () => K.reactionTypes(P.base, X.rigOf(P.base)), all: 'Añadir todas las reacciones', help: () => 'Al recibir el golpe. «Caer», «En el suelo» y «Levantarse» encajan uno tras otro.' },
};
function deckPanel(id) {
  const D = DECKS[id], list = Object.keys(D.types()); if (!list.length) return null; const k = JSON.stringify([P.base, P.pitch, S.intensity]);
  if (D.key !== k) { D.key = k; D.cards = list.map((type) => ({ type, a: build(type, S.intensity / 100), c: newCanvas(220, 200) })); }
  const missing = D.cards.filter((d) => !P.anims.some((a) => a.type === d.type));
  return [h('h2', {}, D.title), h('p', {}, D.help()),
    h('div', { class: 'cards attacks ' + id }, D.cards.map((d) => { const i = P.anims.findIndex((a) => a.type === d.type); return h('button', { 'aria-pressed': String(i >= 0 && i === S.anim), onclick: () => (i >= 0 ? showAnim(i) : addAnim(d.type)) }, d.c, d.a.name); })),
    missing.length > 1 && btn(D.all, () => edit(() => { const n = P.anims.length; for (const d of missing) P.anims.push(makeAnim(d.type)); S.anim = n; S.t = S.raw = 0; S.playing = true; }), { class: 'full' })];
}
function comboPanel() {
  const T = K.chainTypes(P.base, X.rigOf(P.base)), list = K.readyCombos(P.base, X.rigOf(P.base)); if (!list.length) return null; const k = JSON.stringify([P.base, P.pitch, S.intensity, ownFx()]), a = anim();
  if (k !== chainKey) { chainKey = k; chains = list.map((q) => ({ name: q.name, a: buildCombo({ ...q, preset: q.name, intensity: S.intensity / 100 }), c: newCanvas(220, 200) })); }
  const put = (q) => edit(() => { const n = buildCombo(q); n.name = freeName(q.name); P.anims.push(n); S.anim = P.anims.length - 1; S.t = S.raw = 0; S.playing = true; });
  // Al cambiar los golpes se rehace el combo; los efectos retocados a mano solo se conservan mientras no cambien los golpes.
  const change = (o) => edit(() => { const c = P.anims[S.anim]; Object.assign(c, o); if (o.hits) { delete c.preset; c.auto = true; } P.anims[S.anim] = rebuild(c); S.t = S.raw = 0; S.key = null; S.playing = true; });
  const pace = (v) => { const c = P.anims[S.anim], stretch = c.duration / (c.natural ?? c.duration); c.pace = v; if (c.auto === false) { stretchTo(c, clamp(buildCombo(c).duration * stretch, .1, 30)); c.natural = c.duration / stretch; } else P.anims[S.anim] = rebuild(c); };
  return [h('h2', {}, 'Combos'), h('p', {}, 'Varios ataques seguidos, sin parar entre golpe y golpe. Pulsa uno para añadirlo o editarlo.'),
    h('div', { class: 'cards attacks combos' }, chains.map((d) => { const i = P.anims.findIndex((q) => q.preset === d.name && K.isCombo(q)); return h('button', { 'aria-pressed': String(i >= 0 && i === S.anim), title: d.a.steps.map((q) => q.name).join(' → '), onclick: () => (i >= 0 ? showAnim(i) : put({ ...d.a, name: d.name })) }, d.c, d.name); })),
    btn('Crear mi combo', () => { const l = Object.keys(T); put({ name: 'Mi combo', hits: [l[0], l[1]], intensity: S.intensity / 100 }); }, { class: 'full' }),
    K.isCombo(a) && h('div', { class: 'combo' }, h('h3', {}, `Golpes de «${a.name}»`),
      h('ol', { class: 'list hits' }, a.hits.map((t, i) => h('li', {}, choose(`${i + 1}`, t, Object.fromEntries(Object.entries(T).map(([q, w]) => [q, w.name])), (v) => change({ hits: a.hits.with(i, v) })),
        btn('↑', () => { const l = [...a.hits]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; change({ hits: l }); }, { disabled: !i, 'aria-label': `Adelantar el golpe ${i + 1}`, title: 'Adelantar' }), btn('✕', () => change({ hits: a.hits.toSpliced(i, 1) }), { disabled: a.hits.length < 3, 'aria-label': `Quitar el golpe ${i + 1}`, title: 'Quitar' })))),
      a.hits.length < K.MAX_HITS && choose('Añadir golpe', '', { '': 'Elige un golpe…', ...Object.fromEntries(Object.entries(T).map(([q, w]) => [q, w.name])) }, (v) => v && change({ hits: [...a.hits, v] })),
      slider('Ritmo', a.pace ?? 100, 60, 160, 5, null, (v) => edit(() => pace(v)), '%'), check('Rematar con más fuerza', a.finish !== false, (v) => change({ finish: v })))];
}
function drawDemos(now) {
  if (!demos.length || !demos[0].c.isConnected) return; const v = viewOf(S.dir), f = frame(), k = Math.min(220 / (f.w * 1.5), 200 / (f.h * 1.35));
  const box = $('#left').getBoundingClientRect(), seen = (c) => { const r = c.getBoundingClientRect(); return r.bottom > box.top && r.top < box.bottom; }; // solo las tarjetas a la vista
  for (const d of [...demos, ...chains, ...Object.values(DECKS).flatMap((D) => D.cards ?? [])]) { if (!seen(d.c)) continue; const span = d.a.duration + (d.a.loop ? 0 : .5), t = Math.min((now / 1000) % span, d.a.duration), g = d.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 220, 200); g.setTransform(k, 0, 0, k, 110 - STAGE.cx * k, 108 - f.y * k); g.imageSmoothingQuality = 'medium'; drawCharacter(g, v, C.samplePose(d.a, t), { guide: guideEdit(), at: S.fxOn === false ? null : { a: d.a, t }, q: .28 }); }
}
function attachPanel() {
  const a = anim(), list = a.fx ?? [], bs = { '': 'Los pies', ...Object.fromEntries(bones().map((b) => [b.id, b.name])) }, all = Object.entries(E.EFFECTS), mine = parked.efecto?.P;
  if (S.fxFor !== a.name) { S.fxFor = a.name; delete S.fxOpen; }
  return [h('h3', {}, 'Efectos del movimiento'), a.auto === false && (K.isMove(a.type) || K.isCombo(a)) && btn(K.isCombo(a) ? 'Restaurar los efectos del combo' : K.isDefense(a.type) ? 'Restaurar los efectos de la defensa' : K.isReaction(a.type) ? 'Restaurar los efectos de la reacción' : 'Restaurar los efectos del ataque', () => edit(() => { a.auto = true; P.anims[S.anim] = rebuild(a); syncCombos(); }), { class: 'full' }), choose('Añadir', '', { '': 'Elige un efecto…', ...(mine ? { propio: `«${mine.name}» (tuyo)` } : {}), ...Object.fromEntries(all.map(([k, q]) => [k, `${E.GROUPS[q.group]}: ${q.name}`])) }, (v) => { if (!v) return; if (v === 'propio') attach(mine.name, structuredClone(mine.fx)); else attach(E.EFFECTS[v].name, E.effect(v)); }),
    list.map((e, i) => { const set = (o) => edit(() => { a.auto = false; Object.assign(a.fx[i], o); syncCombos(); }), mark = (fn) => edit(() => { a.auto = false; fn(a.fx[i]); syncCombos(); }), way = e.fx.layers.find((l) => l.type === 'estela'), wi = e.fx.layers.indexOf(way); return h('details', { class: 'fxitem', open: (S.fxOpen ?? list.length - 1) === i, ontoggle: (ev) => { if (ev.target.open) S.fxOpen = i; } }, h('summary', {}, (K.isCombo(a) && a.steps ? `Golpe ${Math.max(1, a.steps.findLastIndex((q) => e.t >= q.from - .001) + 1)}: ` : '') + e.name), slider('Empieza en', +e.t.toFixed(2), 0, +a.duration.toFixed(2), .02, (v) => { S.t = v; S.playing = false; tick(true); }, (v) => mark((q) => { q.t = v; roomFor(a); }), ' s'), choose('Sale de', e.bone, bs, (v) => set({ bone: v })), way ? [slider('Dura', +e.fx.duration.toFixed(2), .1, 3, .02, null, (v) => mark((q) => { q.fx.duration = v; q.fx.layers[wi].life = v; }), ' s'), slider('Ancho', way.w, 10, 160, 2, null, (v) => mark((q) => (q.fx.layers[wi].w = v)), '%'), slider('Largo', way.len, .02, .6, .01, null, (v) => mark((q) => (q.fx.layers[wi].len = v)), ' s')] : [choose('Efecto', Object.keys(E.EFFECTS).find((k) => E.EFFECTS[k].name === e.name) ?? '', { '': 'Personalizado', ...Object.fromEntries(all.map(([k, q]) => [k, `${E.GROUPS[q.group]}: ${q.name}`])) }, (v) => v && mark((q) => { q.name = E.EFFECTS[v].name; q.fx = E.effect(v); roomFor(a); })), slider('Tamaño', e.scale, 20, 300, 5, null, (v) => set({ scale: v }), '%')], palettes(e.fx.colors, (c) => mark((q) => (q.fx.colors = c))), choose('Acabado', e.fx.style, E.STYLE, (v) => mark((q) => (q.fx.style = v))), !way && check('Sigue al cuerpo', e.follow, (v) => set({ follow: v })), check('Por delante del personaje', e.front, (v) => set({ front: v })),
      h('div', { class: 'grid2' }, !way && btn('Retocar', () => { const f = structuredClone(e.fx), n = e.name; toSection('efecto'); edit(() => { P.fx = f; P.name = n; P.base.species = Object.keys(E.EFFECTS).find((k) => E.EFFECTS[k].name === n) ?? P.base.species; }); go('capas'); }), btn('Quitar', () => edit(() => { a.auto = false; a.fx.splice(i, 1); if (!a.fx.length) delete a.fx; syncCombos(); })))); })];
}
function layersPanel() {
  const f = P.fx, i = (fxLayer = clamp(fxLayer, 0, Math.max(0, f.layers.length - 1))), l = f.layers[i], set = (o) => edit(() => Object.assign(f.layers[i], o)), label = (q) => (q.type === 'particulas' ? E.TEXTURES[q.tex] : q.type === 'hoja' ? (q.sheet ? 'Mi animación' : E.SHEETS[q.tex]) : E.TYPES[q.type]);
  const skip = new Set(l?.mode === 'continuo' ? ['delay', ...(l.type === 'anillo' ? ['r'] : [])] : []), raw = l?.type === 'hoja' && (l.sheet || l.tex.startsWith('pixel')); if (raw) for (const k of ['cut', 'soft', 'noise']) skip.add(k);
  return [h('h2', {}, 'Capas'), h('p', {}, 'El efecto es la suma de estas capas. Las de abajo se ven por encima.'), fxTime(),
    h('ul', { class: 'list' }, f.layers.map((q, j) => h('li', { 'aria-selected': String(j === i) }, btn(`${j + 1}. ${label(q)}`, () => { fxLayer = j; render(); }), btn(q.on ? 'Ocultar' : 'Ver', () => edit(() => (f.layers[j].on = !q.on)))))),
    f.layers.length < 16 && choose('Añadir capa', '', { '': 'Elige un tipo…', ...Object.fromEntries(Object.entries(E.TYPES).filter(([k]) => k !== 'estela')) }, (v) => v && edit(() => { f.layers.push(E.layer(v, { life: Math.min(4, f.duration), mode: f.loop ? 'continuo' : 'golpe' })); fxLayer = f.layers.length - 1; })), btn('Importar mi animación (hoja PNG)', () => run(async () => { const [file] = await pickFiles('image/png,image/webp'); if (file) await importSheet(file); }), { class: 'full' }),
    l && [h('div', { class: 'grid2', style: 'margin-top:8px' }, btn('Duplicar', () => edit(() => { f.layers.splice(i + 1, 0, structuredClone(l)); fxLayer = i + 1; }), { disabled: f.layers.length > 15 }), btn('Quitar', () => edit(() => f.layers.splice(i, 1))), btn('Subir', () => edit(() => { f.layers.splice(i - 1, 0, ...f.layers.splice(i, 1)); fxLayer = i - 1; }), { disabled: !i }), btn('Bajar', () => edit(() => { f.layers.splice(i + 1, 0, ...f.layers.splice(i, 1)); fxLayer = i + 1; }), { disabled: i === f.layers.length - 1 })),
      h('h3', {}, `Capa ${i + 1}: ${E.TYPES[l.type]}`), l.type === 'hoja' ? !l.sheet && choose('Dibujo', l.tex, E.SHEETS, (v) => set({ tex: v })) : ['particulas', 'sprite'].includes(l.type) && choose('Textura', l.tex, l.tex === 'burbuja' ? { burbuja: 'Burbuja', ...E.TEXTURES } : E.TEXTURES, (v) => set({ tex: v })),
      l.sheet && [['cols', 'Columnas'], ['rows', 'Filas'], ['n', 'Fotogramas']].map(([k, n]) => h('label', { class: 'field' }, n, h('input', { type: 'number', min: 1, max: k === 'n' ? l.sheet.cols * l.sheet.rows : 32, value: l.sheet[k], style: 'grid-column:2/4', onchange: (e) => { const q = { ...l.sheet, [k]: Math.max(1, Math.round(+e.target.value) || 1) }; q.cols = Math.min(32, q.cols); q.rows = Math.min(32, q.rows); q.n = k === 'n' ? Math.min(q.n, q.cols * q.rows) : q.cols * q.rows; set({ sheet: q }); } }))),
      choose('Aparece', l.mode, E.MODES, (v) => set({ mode: v })), ['particulas', 'rayo'].includes(l.type) && choose('Sale', l.dir, l.type === 'rayo' ? { fuera: E.DIRECTIONS.fuera, arriba: E.DIRECTIONS.arriba, frente: E.DIRECTIONS.frente } : E.DIRECTIONS, (v) => set({ dir: v })), E.HAS_PLANE[l.type] && choose('Orientación', l.plane, E.PLANES, (v) => set({ plane: v })),
      Object.entries(E.SPECS[l.type]).filter(([k]) => !skip.has(k)).map(([k, s]) => slider(s[0], +(+l[k]).toFixed(2), s[1], s[2], s[3], null, (v) => set({ [k]: v }), s[5])),
      !raw && [check('Color propio', !!l.colors, (v) => set({ colors: v ? [...f.colors] : null })), l.colors && [palettes(l.colors, (c) => set({ colors: c })), colors3(l.colors, (c) => set({ colors: c }))]]],
    next('export', 'Exportar')];
}
async function importSheet(file) {
  const bmp = await createImageBitmap(file); if (bmp.width > 8192 || bmp.height > 8192) throw new Error('la imagen es demasiado grande (máximo 8192 píxeles por lado).');
  const c = newCanvas(bmp.width, bmp.height), id = uid(); c.getContext('2d').drawImage(bmp, 0, 0); images.set(id, c); E.custom.set(id, c);
  // Si las celdas son cuadradas, columnas y filas salen de las proporciones.
  const r = c.width / c.height, cols = r >= 1.5 ? Math.min(32, Math.round(r)) : 4, rows = r >= 1.5 ? 1 : r <= .67 ? Math.min(32, Math.round(4 / r)) : 4;
  edit(() => { P.fx.layers.push(E.layer('hoja', { life: Math.min(4, P.fx.duration), mode: P.fx.loop ? 'continuo' : 'golpe', sheet: { img: id, cols, rows, n: cols * rows } })); fxLayer = P.fx.layers.length - 1; });
  toast('Animación importada. Ajusta las columnas y filas para que coincidan con tu hoja.');
}
const PANELS = {
  capas: () => layersPanel(),
  base() {
    if (section === 'arma') return armory();
    if (isFx()) return effects();
    const b = P.base, mon = section === 'monstruo', creature = X.isCreature(b), cat = mon ? X.MONSTERS : X.HEROES;
    const opt = (label, k, list = B.OPTIONS[k]) => choose(label, b[k], list, (v) => changeBase({ [k]: v })), colors = (l) => h('div', { class: 'colors' }, l.map(([k, n]) => h('label', {}, n, h('input', { type: 'color', value: b[k], onchange: (e) => changeBase({ [k]: e.target.value }) }))));
    const names = Object.fromEntries(Object.entries(B.BODIES).map(([k, v]) => [k, v.name])), K = (label, k, min, max) => slider(label, b[k], min, max, 5, null, (v) => changeBase({ [k]: v }), '%');
    const own = (k) => b.detail === 'epico' && b[k], hand = (label, k, f) => choose(label, own(f) ? 'propia' : b[k], own(f) ? { propia: `«${b[f].name}» (tuya)`, ...B.OPTIONS[k] } : B.OPTIONS[k], (v) => v !== 'propia' && changeBase({ [k]: v, [f]: null }));
    const isPreset = (id) => Object.entries(cat[id].base).every(([k, v]) => b[k] === v) && (!mon || b.species === id);
    return [h('h2', {}, mon ? 'Elige un monstruo' : 'Elige un perfil'), h('p', {}, 'Es solo el punto de partida: puedes cambiarlo todo y dibujar encima.'),
      btn('Crear desde una imagen (IA)', () => run(() => openAI()), { class: 'main full', style: 'margin-bottom:10px' }),
      h('div', { class: 'cards' }, Object.entries(cat).map(([id, q]) => h('button', { onclick: () => changeBase({ ...X.presetBase(section, id, b.style), detail: b.detail }), 'aria-pressed': String(isPreset(id)) }, card(section, id, b.style), q.name))),
      h('h3', {}, 'Acabado'), h('div', { class: 'grid2' }, Object.entries(B.DETAIL).map(([k, n]) => btn(n, () => changeBase({ detail: k }), { 'aria-pressed': String(b.detail === k) }))),
      h('h3', {}, 'Estilo de dibujo'), h('div', { class: 'cards' }, Object.entries(B.STYLES).map(([k, v]) => h('button', { onclick: () => changeBase({ style: k }), 'aria-pressed': String(b.style === k) }, card(section, START[section], k, 'estilo'), v.name))),
      h('h3', {}, 'Vista del juego'), h('div', { class: 'grid2' }, [[0, 'Lateral'], [30, 'Cenital 3/4'], [45, 'Isométrica'], [60, 'Muy cenital']].map(([v, n]) => btn(n, () => changeBase({}, v), { 'aria-pressed': String(P.pitch === v) }))), slider('Inclinación', P.pitch, 0, 60, 5, null, (v) => changeBase({}, v), '°'),
      h('h3', {}, 'Proporciones'), !creature && opt('Cuerpo', 'body', names), !creature && b.detail === 'epico' && opt('Postura', 'stance'), K('Cabeza', 'headK', 60, 160), K('Complexión', 'bulk', 70, 150), K(['volador'].includes(X.rigOf(b)) ? 'Altura de vuelo' : ['masa', 'serpiente'].includes(X.rigOf(b)) ? 'Altura' : 'Piernas', 'legK', 60, 150),
      creature ? [h('h3', {}, 'Rasgos'), opt('Cuernos', 'headgear', { nada: 'No', cuernos: 'Sí' }), b.species !== 'fantasma' && opt('Púas', 'spikes'), b.detail === 'epico' && opt('Superficie', 'hide'), ['cuadrupedo', 'dragon'].includes(X.rigOf(b)) && opt('Alas', 'wings'), h('h3', {}, 'Colores'), colors([['skin', 'Cuerpo'], ['accent', 'Detalles'], ['eyes', 'Ojos']])]
        : [h('h3', {}, 'Ropa y equipo'), opt('Ropa', 'outfit'), opt('En la cabeza', 'headgear'), opt('En la espalda', 'back'), hand('Mano derecha', 'item', 'forged'), hand('Mano izquierda', 'offhand', 'forgedOff'), btn('Crear un arma propia', () => toSection('arma'), { class: 'full' }),
          h('h3', {}, 'Rasgos'), b.detail === 'epico' && opt('Rostro', 'face'), opt('Pelo', 'hair'), opt('Barba', 'beard'), opt('Ojos', 'eyeStyle'), opt('Orejas', 'ears'), opt('Boca', 'mouth'), mon && opt('Hocico', 'snout'), mon && b.detail === 'epico' && opt('Superficie', 'hide'),
          h('h3', {}, 'Colores'), colors([['skin', 'Piel'], ['hairColor', 'Pelo'], ['eyes', 'Ojos'], ['top', 'Torso'], ['bottom', 'Piernas'], ['boots', 'Botas'], ['accent', 'Detalles']])],
      btn('Combinar al azar', () => changeBase(random()), { class: 'full', style: 'margin-top:12px' }), next('dibujo', 'Dibujar encima')];
  },
  dibujo() {
    const sk = P.sketch[S.dir], T = [['pincel', 'Pincel', 'B'], ['borrador', 'Borrador', 'E'], ['relleno', 'Relleno', 'G'], ['cuentagotas', 'Tomar color', 'I'], ['linea', 'Línea', 'L'], ['rectangulo', 'Rectángulo', 'R'], ['elipse', 'Elipse', 'O'], ['mover', 'Mover', 'V']];
    const shape = SHAPES.includes(S.tool), paints = ['pincel', 'borrador'].includes(S.tool), setColor = (c) => { S.color = c; render(); }, b = P.base, own = [...new Set((X.isCreature(b) ? ['skin', 'accent', 'eyes'] : ['skin', 'hairColor', 'eyes', 'top', 'bottom', 'boots', 'accent']).map((k) => b[k]))];
    const swatches = (l) => h('div', { class: 'swatches' }, l.map((c) => h('button', { style: `background:${c}`, title: c, 'aria-label': `Usar el color ${c}`, 'aria-pressed': String(c === S.color), onclick: () => setColor(c) })));
    return [h('h2', {}, 'Dibuja tu personaje'), h('p', {}, 'Pinta directamente sobre el cuerpo. Cada trazo se une a la pieza que tocas y se moverá con ella.'),
      h('div', { class: 'grid2' }, T.map(([k, n, key]) => btn(n, () => { S.tool = k; render(); }, { 'aria-pressed': String(S.tool === k), title: `Tecla ${key}` }))),
      paints && choose('Punta', S.brush, { redondo: 'Redonda', lapiz: 'Lápiz', aerografo: 'Aerógrafo', pixel: 'Píxel' }, (v) => { S.brush = v; render(); }),
      h('label', { class: 'field' }, 'Color', h('input', { type: 'color', value: S.color, style: 'grid-column:2/4', oninput: (e) => (S.color = e.target.value), onchange: render })),
      h('div', { class: 'row' }, btn('Más claro', () => setColor(B.shade(S.color, .15))), btn('Más oscuro', () => setColor(B.shade(S.color, -.18)))),
      swatches(own), P.palette.length > 0 && [h('p', { class: 'tight' }, 'Usados hace poco'), swatches(P.palette)],
      slider('Grosor', S.size, 1, 60, 1, (v) => (S.size = v)), slider('Opacidad', S.opacity, 5, 100, 5, (v) => (S.opacity = v), null, '%'), S.tool === 'pincel' && S.brush !== 'pixel' && slider('Suavizado', S.smooth, 0, 100, 5, (v) => (S.smooth = v), null, '%'),
      shape && S.tool !== 'linea' && check('Figura rellena', S.fillShape, (v) => (S.fillShape = v)),
      canMirror() && check('Simetría izquierda-derecha', S.symmetry, (v) => { S.symmetry = v; draw(); }), check('Pintar solo dentro de la pieza', S.inside, (v) => (S.inside = v)), check('Usar la base solo como guía', P.guide, (v) => edit(() => (P.guide = v))),
      btn('Llevar a las demás direcciones', () => spread(), { class: 'main full', disabled: !P.paint[S.dir] }),
      h('h3', {}, 'Boceto o imagen'),
      sk ? [check('Mostrar boceto', S.showSketch, (v) => { S.showSketch = v; draw(); }), slider('Opacidad', S.sketchOpacity, 10, 100, 5, (v) => { S.sketchOpacity = v; draw(); }, null, '%'),
        h('div', { class: 'row' }, btn('Mover', () => { S.tool = S.tool === 'boceto' ? 'pincel' : 'boceto'; render(); }, { 'aria-pressed': String(S.tool === 'boceto') }), ...[['−', .95], ['+', 1.05]].map(([n, k]) => btn(n, () => edit(() => { const q = P.sketch[S.dir]; P.sketch[S.dir] = { ...q, x: q.x + q.w * (1 - k) / 2, y: q.y + q.h * (1 - k) / 2, w: q.w * k, h: q.h * k }; }), { 'aria-label': k > 1 ? 'Agrandar boceto' : 'Reducir boceto' }))),
        btn('Repartir en piezas', () => run(splitSketch), { class: 'full' }), btn('Quitar boceto', () => edit(() => { delete P.sketch[S.dir]; if (S.tool === 'boceto') S.tool = 'pincel'; }), { class: 'full' })]
        : btn('Añadir boceto para calcar', () => run(() => addSketch()), { class: 'full' }),
      btn('Importar piezas (PNG o PSD)', () => run(() => importParts()), { class: 'full' }), next('joints', 'Revisar articulaciones')];
  },
  joints: () => [h('h2', {}, 'Articulaciones'), h('p', {}, 'Ya están colocadas. Si tu dibujo cambia las proporciones, arrastra cada punto a su sitio: hombro, codo, rodilla…'), h('p', {}, 'El ajuste solo afecta a la dirección que estás viendo.'),
    btn('Restablecer esta dirección', () => edit(() => { delete P.joints[S.dir]; }), { class: 'full', disabled: !P.joints[S.dir] }), next('anim', 'Animar')],
  anim: () => [attackPanel(), comboPanel(), deckPanel('defenses'), deckPanel('reactions'), h('h2', {}, 'Movimientos'), h('p', {}, 'Animas una vez y se aplica a las 8 direcciones.'),
    P.anims.length > 0 && h('ul', { class: 'list' }, P.anims.map((a, i) => h('li', { 'aria-selected': String(i === S.anim) }, btn(a.name, () => { S.anim = i; S.t = 0; S.key = null; render(); }), btn('Copiar', () => edit(() => { P.anims.splice(i + 1, 0, { ...structuredClone(a), name: freeName(a.name) }); S.anim = i + 1; })), btn('Quitar', () => edit(() => { P.anims.splice(i, 1); S.anim = Math.max(0, Math.min(S.anim, P.anims.length - 1)); }))))),
    anim() && h('label', { class: 'field' }, 'Nombre', h('input', { type: 'text', style: 'grid-column:2/4', value: anim().name, maxlength: 40, onchange: (e) => { const v = e.target.value.trim(); if (v && v !== anim().name) edit(() => { const a = anim(); a.name = ''; a.name = freeName(v); }); else render(); } })),
    anim() && attachPanel(),
    h('h3', {}, 'Añadir movimiento listo'), slider('Intensidad', S.intensity, 40, 150, 10, (v) => (S.intensity = v), null, '%'),
    h('div', { class: 'grid2' }, Object.entries(templates()).filter(([k]) => !K.isAttack(k)).map(([k, t]) => btn(t.name, () => addAnim(k)))),
    btn('Añadir todos', () => edit(() => { for (const k in templates()) P.anims.push(makeAnim(k)); S.anim = P.anims.length - Object.keys(templates()).length; S.t = 0; S.playing = true; }), { class: 'full', style: 'margin-top:6px' }),
    btn('Empezar uno vacío', () => edit(() => { P.anims.push({ name: freeName('Movimiento'), duration: 1, loop: true, keys: {} }); S.anim = P.anims.length - 1; S.t = 0; S.playing = false; }), { class: 'full' }), next('export', 'Exportar')],
  export() {
    const L = P.look, look = (v) => edit(() => (P.look = { ...L, ...v })), LS = (n, k, step, u) => slider(n, L[k], ...F.LIMITS[k], step, null, (v) => look({ [k]: v }), u);
    const x = S.exp, a = anim(), set = (k) => (v) => { x[k] = v; render(); };
    const icon = ['arma', 'efecto'].includes(section) && btn('Guardar icono (PNG)', () => run(exportIcon), { class: 'full', id: 'exp-icon' });
    if (!a) return [h('h2', {}, 'Exportar'), icon, h('p', {}, 'Todavía no hay movimientos que exportar.'), next('anim', 'Añadir un movimiento')];
    return [h('h2', {}, 'Exportar'), h('p', {}, 'Hoja de sprites con fondo transparente y un JSON con cada animación y dirección.'),
      choose('Direcciones', x.dirs, { 1: 'Solo la que ves', 4: '4 direcciones', 8: '8 direcciones' }, (v) => set('dirs')(+v)), !isFx() && choose('Movimientos', x.all, { separados: 'Todos, un archivo cada uno', juntos: 'Todos en una hoja', uno: `Solo «${a.name}»` }, set('all')),
      choose('Fotogramas/s', x.fps, { 8: '8', 10: '10', 12: '12', 15: '15', 24: '24' }, (v) => set('fps')(+v)), choose(isFx() ? 'Tamaño (alto del personaje)' : 'Alto en píxeles', x.height, { 32: '32', 48: '48', 64: '64', 96: '96', 128: '128', 256: '256', 400: '400' }, (v) => set('height')(+v)),
      !isFx() && P.anims.some((q) => q.fx) && check('Incluir los efectos', x.fx !== false, set('fx')), h('h3', {}, 'Filtro'), h('div', { class: 'grid2' }, Object.entries(F.FINISHES).map(([k, n]) => btn(n, () => look({ finish: k }), { 'aria-pressed': String(L.finish === k) }))),
      ['nitido', 'suave'].includes(L.finish) && LS('Fuerza', 'amount', 5, '%'),
      L.finish === 'pixel' && [LS('Tamaño de píxel', 'px', 1), choose('Paleta', L.palette, Object.fromEntries(Object.entries(F.PALETTES).map(([k, q]) => [k, q.name])), (v) => look({ palette: v })), L.palette === 'propia' && LS('Colores', 'colors', 4), check('Tramado de puntos', L.dither, (v) => look({ dither: v }))],
      LS('Contorno', 'outline', 1), L.outline > 0 && h('label', { class: 'field' }, 'Color', h('input', { type: 'color', value: L.outlineColor, style: 'grid-column:2/4', onchange: (e) => look({ outlineColor: e.target.value }) })),
      LS('Brillo', 'bright', 5), LS('Contraste', 'contrast', 5), LS('Saturación', 'sat', 5), LS('Tono', 'hue', 5, '°'),
      check('Ver sin filtro', x.plain, set('plain')), btn('Quitar filtros', () => look({ ...F.DEFAULT_LOOK }), { class: 'full', disabled: JSON.stringify(L) === JSON.stringify(F.DEFAULT_LOOK) }),
      btn('Guardar hoja de sprites', () => run(exportSheet), { class: 'main full', id: 'exp-sheet' }), btn(`Guardar GIF de «${a.name}»`, () => run(exportGif), { class: 'full', id: 'exp-gif' }), icon,
      P.guide && h('p', {}, 'La base es solo guía: se exporta únicamente lo que has dibujado.' + (expDirs().some((d) => !P.paint[d]) ? ` Falta dibujar: ${expDirs().filter((d) => !P.paint[d]).map((d) => C.dirById(d).name.toLowerCase()).join(', ')}. Saldrán vacías.` : ''))];
  },
};
const freeName = (n) => { let r = n, i = 2; while (P.anims.some((a) => a.name === r)) r = `${n} ${i++}`; return r; };
function makeAnim(k) { const a = build(k, S.intensity / 100); a.name = freeName(a.name); return a; }
const addAnim = (k) => edit(() => { P.anims.push(makeAnim(k)); S.anim = P.anims.length - 1; S.t = 0; S.playing = true; });

function props() {
  if (S.step === 'dibujo') {
    const drawn = P.paint[S.dir] ?? {}, m = drawn[S.part], twin = C.mirrorBone(S.part);
    const p = parts().find((q) => q.id === S.part);
    return [h('h3', {}, 'Piezas'), check('Elegir pieza al tocar', S.auto && !S.solo, (v) => { S.auto = v; if (v) S.solo = false; render(); }), check('Ver solo la pieza elegida', S.solo, (v) => { S.solo = v; render(); }),
      h('ul', { class: 'list' }, parts().map((q) => h('li', { 'aria-selected': String(S.part === q.id) }, btn(q.name, () => { S.part = q.id; S.auto = false; render(); }), drawn[q.id] && h('small', {}, drawn[q.id].auto ? 'copiado' : 'dibujado')))),
      h('div', { class: 'row' }, btn('Borrar mi dibujo', () => edit(() => { const d = P.paint[S.dir]; delete d[p.id]; if (!Object.keys(d).length) delete P.paint[S.dir]; }), { disabled: !drawn[p.id] }),
        btn(P.hidden[p.id] ? 'Mostrar base' : 'Ocultar base', () => edit(() => { P.hidden[p.id] ? delete P.hidden[p.id] : (P.hidden[p.id] = true); }))),
      baseShown(p.id) && viewOf(S.dir).parts.find((q) => q.id === p.id).base && btn('Editar la base', () => bake(p.id), { class: 'full', title: 'Convierte la base en dibujo tuyo para borrarla o retocarla' }),
      m && [h('h3', {}, 'Ajustar mi dibujo'), h('div', { class: 'grid2' }, btn('Girar a la izquierda', () => turnPaint(-10)), btn('Girar a la derecha', () => turnPaint(10)), btn('Reducir', () => scalePaint(1 / 1.08)), btn('Agrandar', () => scalePaint(1.08)), btn('Voltear', flipPaint), parts().some((q) => q.id === twin) && twin !== p.id && btn('Copiar al otro lado', copyAcross))]];
  }
  if (S.step === 'anim' && anim()) {
    const a = anim(), v = C.sampleTrack(a.keys[S.bone], S.t, a.duration, a.loop, S.bone), set = (c) => (n) => edit(() => { S.t = snapT(S.t); C.setKey(a, S.bone, S.t, { [c]: n }); delete a.type; });
    const row = (c, n, m, u) => { const r = Math.round(v[c]); return slider(n, r, Math.min(-m, r), Math.max(m, r), 1, null, set(c), u); };
    return [h('h3', {}, bones().find((b) => b.id === S.bone).name), h('div', { class: 'row' }, btn('Girar', () => { S.mode = 'girar'; render(); }, { 'aria-pressed': String(S.mode === 'girar') }), btn('Mover', () => { S.mode = 'mover'; render(); }, { 'aria-pressed': String(S.mode === 'mover') })),
      row('rot', 'Atrás/adelante', 180, '°'), row('side', 'Abrir', 180, '°'), row('turn', 'Girar', 180, '°'), row('x', 'Lateral', 150, ''), row('y', 'Altura', 150, ''), row('z', 'Avance', 150, ''), row('est', 'Estirar', 90, '%'),
      S.key && a.keys[S.key.bone]?.[S.key.i] && [choose('Transición', a.keys[S.key.bone][S.key.i].ease, { suave: 'Suave', arco: 'En arco', lineal: 'Lineal', escalon: 'Sin transición' }, (e) => edit(() => { a.keys[S.key.bone][S.key.i].ease = e; delete a.type; })), btn('Borrar clave', delKey, { class: 'full' })]];
  }
  return [];
}
const HINTS = { base: '', dibujo: 'Rueda: zoom · Espacio y arrastrar: mover la vista · Alt y clic: tomar color · [ y ]: grosor', joints: 'Arrastra los puntos blancos', anim: 'Arrastra una parte del cuerpo para crear una pose en este instante', export: '' };

let sig = '';
function render() {
  if (!bones().some((b) => b.id === S.bone)) S.bone = bones()[Math.min(1, bones().length - 1)].id;
  if (!parts().some((p) => p.id === S.part)) S.part = parts()[0].id;
  $('#sections').replaceChildren(...Object.entries(SECTIONS).map(([k, n]) => btn(n, () => toSection(k), { 'aria-pressed': String(k === section) })));
  document.title = `${dirty ? '• ' : ''}${P.name} — Estudio de Personajes`;
  if (document.activeElement !== $('#name')) $('#name').value = P.name;
  $('#undo').disabled = !undo.length; $('#redo').disabled = !redo.length;
  const STEPS = steps(), at = STEPS.findIndex((s) => s[0] === S.step);
  $('#steps').replaceChildren(...STEPS.map(([id, n], i) => btn(n, () => go(id), { 'data-step': id, class: i < at ? 'done' : null, 'aria-current': i === at ? 'step' : null })));
  const now = S.step + section, keep = sig === now ? $('#left').scrollTop : 0; sig = now;
  $('#left').replaceChildren(...PANELS[S.step]().flat(9).filter(Boolean)); $('#left').scrollTop = keep;
  $('#props').replaceChildren(...props().flat(9).filter(Boolean));
  $('#dirname').textContent = C.dirById(S.dir).name; $('#hint').textContent = isFx() ? { base: 'Cambia de dirección para ver el efecto desde cada lado', capas: 'Cada capa es una parte del efecto', export: 'Así se guardará' }[S.step] : HINTS[S.step];
  for (const d of C.DIRS) { const q = P.paint[d.id], t = thumbs[d.id]; t.b.setAttribute('aria-pressed', String(d.id === S.dir)); t.dot.hidden = !q; t.dot.className = q && Object.values(q).every((v) => v.auto) ? 'auto' : ''; t.dot.title = t.dot.className ? 'Copiado de otra dirección' : 'Con dibujo propio'; }
  timeline(); draw(); drawThumbs();
}

// ---------- Línea de tiempo ----------
const snapT = (t) => clamp(Math.round(t * C.FPS) / C.FPS, 0, anim()?.duration ?? 0), head = h('div', { class: 'head' });
function delKey() { const k = S.key; if (!k) return; edit(() => { const a = anim(), tr = a.keys[k.bone]; delete a.type; tr.splice(k.i, 1); if (!tr.length) delete a.keys[k.bone]; S.key = null; }); }
function timeline() {
  const el = $('#timeline'), a = anim(); el.hidden = S.step !== 'anim' || !a; if (el.hidden) return;
  const pct = (t) => (t / a.duration) * 100, sc = el.querySelector('.tl-body')?.scrollTop ?? 0, ruler = h('div', { class: 'track' });
  for (let f = 0; f <= a.duration * C.FPS + .01; f++) ruler.append(h('s', { class: f % 6 ? null : 'b', style: `left:${pct(f / C.FPS)}%` }));
  const scrub = (e) => { const r = ruler.getBoundingClientRect(); S.t = snapT(clamp((e.clientX - r.left) / r.width, 0, 1) * a.duration); S.playing = false; S.key = null; tick(true); };
  ruler.onpointerdown = (e) => { ruler.setPointerCapture(e.pointerId); scrub(e); ruler.onpointermove = scrub; }; ruler.onpointerup = () => { ruler.onpointermove = null; render(); };
  ruler.append(head);
  const rows = bones().map((b) => {
    const tr = h('div', { class: 'track' });
    (a.keys[b.id] ?? []).forEach((k, i) => tr.append(h('button', { class: `key${S.key?.bone === b.id && S.key.i === i ? ' on' : ''}`, style: `left:${pct(k.t)}%`, 'aria-label': `Clave de ${b.name} en ${k.t.toFixed(2)} s`,
      onpointerdown: (e) => {
        const r = tr.getBoundingClientRect(), before = snap(), x0 = e.clientX, el2 = e.currentTarget; let t = k.t, moved = false; el2.setPointerCapture(e.pointerId);
        el2.onpointermove = (m) => { if (!moved && Math.abs(m.clientX - x0) < 4) return; moved = true; t = snapT(clamp((m.clientX - r.left) / r.width, 0, 1) * a.duration); el2.style.left = pct(t) + '%'; };
        el2.onpointerup = () => { S.bone = b.id; S.playing = false; if (moved) { const list = a.keys[b.id].filter((q) => q === k || Math.abs(q.t - t) > .5 / C.FPS); k.t = t; delete a.type; a.keys[b.id] = list.sort((p, q) => p.t - q.t); push(before); } S.t = k.t; S.key = { bone: b.id, i: a.keys[b.id].indexOf(k) }; render(); };
      } })));
    return h('div', { class: `tl-row${S.bone === b.id ? ' sel' : ''}` }, btn(b.name, () => { S.bone = b.id; S.key = null; render(); }), tr);
  });
  el.replaceChildren(h('div', { class: 'tl-bar' }, btn(S.playing ? 'Pausa' : 'Reproducir', toggle, { class: 'main', id: 'play' }),
    btn('Añadir clave', () => edit(() => { S.t = snapT(S.t); C.setKey(a, S.bone, S.t, {}); delete a.type; }), { title: 'Guarda la pose de la parte elegida en este instante' }), h('span'),
    h('label', {}, 'Duración (s)', h('input', { type: 'number', min: .1, max: 20, step: .05, value: +a.duration.toFixed(3), onchange: (e) => { const v = clamp(+e.target.value || a.duration, .1, 20); edit(() => { stretchTo(a, v); S.t = Math.min(S.t, v); }); } })),
    h('label', {}, h('input', { type: 'checkbox', checked: a.loop, onchange: (e) => edit(() => (a.loop = e.target.checked)) }), 'En bucle')),
    h('div', { class: 'tl-body' }, h('div', { class: 'tl-row ruler' }, h('button', { tabindex: -1, id: 'clock' }), ruler), ...rows));
  el.querySelector('.tl-body').scrollTop = sc; tick();
}
function tick(redraw) { const a = anim(); if (!a) return; head.style.left = (S.t / a.duration) * 100 + '%'; const c = $('#clock'); if (c) c.textContent = `${S.t.toFixed(2)} s`; if (redraw) { draw(); drawThumbs(); } }
function toggle() { S.playing = !S.playing; if (!S.playing) S.t = snapT(S.t); else S.key = null; render(); }
let lastDemo = 0, last = 0, lastThumb = 0;
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (S.playing && anim() && (isFx() || S.step === 'anim' || S.step === 'export')) {
    // Los movimientos sin bucle se repiten en la vista previa tras una pausa breve.
    const a = anim(), span = a.duration + (a.loop ? 0 : .45); S.raw = ((S.raw ?? S.t) + dt * (S.step === 'anim' ? S.speed ?? 1 : 1)) % span; S.t = Math.min(S.raw, a.duration); tick(); draw(); if (now - lastThumb > 80) { lastThumb = now; drawThumbs(); }
  } else S.raw = S.t;
  if (S.step === 'anim' && now - lastDemo > 60) { lastDemo = now; drawDemos(now); }
  requestAnimationFrame(loop);
}

// ---------- Exportar ----------
const shift = (b, x, y, k = 1) => ({ x: x + b.x * k, y: y + b.y * k, w: b.w * k, h: b.h * k });
function growBox(b, views, anims, fps) { // hace sitio a los efectos del movimiento
  for (const v of views) for (const a of anims) if (a.fx?.length) for (const t of C.frameTimes(a, fps)) for (const e of placed(v, a, t)) { const pts = e.path && Array.from({ length: 6 }, (_, i) => e.path(Math.max(0, e.t - i * .04))).flat(), xs = pts?.map((p) => p[0]), ys = pts?.map((p) => p[1]), q = pts ? { x: e.x + Math.min(...xs) - 8, y: e.y + Math.min(...ys) - 8, w: Math.max(...xs) - Math.min(...xs) + 16, h: Math.max(...ys) - Math.min(...ys) + 16 } : shift(E.boundsFx(e.fx, [.1, .25, .4, .6, .8].map((k) => k * e.fx.duration), [v.angle], P.pitch), e.x, e.y, e.scale), x1 = Math.max(b.x + b.w, q.x + q.w), y1 = Math.max(b.y + b.h, q.y + q.h); b.x = Math.min(b.x, q.x); b.y = Math.min(b.y, q.y); b.w = x1 - b.x; b.h = y1 - b.y; }
}
function frameSetup(anims, dirs) {
  const x = S.exp, look = P.look, px = look.finish === 'pixel' ? look.px : 1, scale = x.height / (isFx() ? 400 : X.metrics(P.base).height) / px, views = dirs.map(viewOf);
  const vis = views.map((v) => ({ ...v, parts: v.parts.map((p) => ({ bone: p.bone, ...partBox(p), alt: !P.guide && baseShown(p.id) && !p.paint ? p.base?.alt : null })).filter((p) => p.w) }));
  if (!isFx() && !vis.some((v) => v.parts.length)) throw new Error('no hay nada dibujado en estas direcciones.');
  // En modo pixelado se dibuja en pequeño y se amplía sin suavizar: cada píxel del dibujo ocupa px × px.
  const b = isFx() ? shift(E.boundsFx(P.fx, C.frameTimes(anims[0], x.fps), views.map((v) => v.angle), P.pitch), STAGE.cx, fxY(P.fx)) : C.motionBounds(vis, P.pitch, anims, x.fps, bones()); if (!isFx() && x.fx !== false) growBox(b, views, anims, x.fps);
  const pad = 2 + look.outline, lw = Math.ceil(b.w * scale) + pad * 2, lh = Math.ceil(b.h * scale) + pad * 2, cell = newCanvas(lw, lh), cg = cell.getContext('2d', { willReadFrequently: true });
  const raw = (v, p, at) => { cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, lw, lh); cg.setTransform(scale, 0, 0, scale, pad - b.x * scale, pad - b.y * scale); cg.imageSmoothingQuality = 'high'; drawCharacter(cg, v, p, { guide: guideOut(), at, q: clamp(scale * 1.1, .15, 1.5) }); return cg.getImageData(0, 0, lw, lh); };
  const pal = look.finish === 'pixel' ? palette(look) : null;
  const paint = (g, dir, a, t, ox = 0, oy = 0) => { const im = raw(views.find((v) => v.dir === dir), C.samplePose(a, t), isFx() || x.fx !== false ? { a, t } : null); F.applyLook(im, look, pal); cg.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(cell, ox, oy, lw * px, lh * px); };
  return { cw: lw * px, ch: lh * px, cell, px, paint, box: { x: b.x - pad / scale, y: b.y - pad / scale, w: lw / scale, h: lh / scale }, pivot: { x: Math.round(((STAGE.cx - b.x) * scale + pad) * px), y: Math.round(((STAGE.ground - b.y) * scale + pad) * px) } };
}
// La paleta sale del personaje en reposo desde las 8 direcciones, así no cambia entre fotogramas ni archivos.
let palKey, palValue;
function palette(look) {
  if (look.palette !== 'propia') return F.PALETTES[look.palette].colors.map(F.rgb);
  const k = JSON.stringify([P.base, P.fx, P.anims.map((a) => a.fx), P.pitch, P.guide, P.hidden, P.paint, look.colors, look.bright, look.contrast, look.sat, look.hue]); if (k === palKey) return palValue;
  const c = newCanvas(128 * 8, 320), g = c.getContext('2d'), fxs = P.anims.flatMap((a) => (a.fx ?? []).map((e) => e.fx)); fxs.slice(0, 8).forEach((f, i) => E.drawFx(g, f, f.duration * .3, 0, P.pitch, i * 128 + 64, 240, { q: .3, scale: .3 })); C.DIRS.forEach((d, i) => { g.save(); g.beginPath(); g.rect(i * 128, 0, 128, 160); g.clip(); g.translate(i * 128, 0); g.scale(.25, .25); drawCharacter(g, viewOf(d.id), {}, { guide: guideOut(), at: isFx() ? { t: P.fx.duration * (.1 + i * .1) } : null }); g.restore(); });
  const im = g.getImageData(0, 0, c.width, c.height), solid = []; F.adjust(im, look); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] >= 200) solid.push(im.data[i], im.data[i + 1], im.data[i + 2], 255);
  palKey = k; return (palValue = solid.length ? quantize(new Uint8Array(solid), look.colors).map((q) => q.slice(0, 3)) : [[0, 0, 0]]);
}
// Vista previa: enseña el fotograma tal y como se guardará.
let preKey, pre, preT;
function preview() {
  const a = anim(), k = JSON.stringify([P.base, P.fx, P.pitch, P.guide, P.hidden, P.joints[S.dir], P.paint[S.dir], P.look, a, S.dir, S.exp.fps, S.exp.height, S.exp.fx]);
  try { if (k !== preKey) { pre = null; preKey = k; pre = frameSetup([a], [S.dir]); preT = null; } } catch { pre = null; }
  if (!pre) return false; const times = C.frameTimes(a, S.exp.fps), i = Math.min(times.length - 1, Math.floor(S.t * S.exp.fps + 1e-6));
  if (preT !== i) { pre.out ??= newCanvas(pre.cw, pre.ch); const g = pre.out.getContext('2d'); g.clearRect(0, 0, pre.cw, pre.ch); pre.paint(g, S.dir, a, times[i]); preT = i; }
  ctx.imageSmoothingEnabled = pre.px === 1 && P.look.finish !== 'nitido'; ctx.drawImage(pre.out, pre.box.x, pre.box.y, pre.box.w, pre.box.h); ctx.imageSmoothingEnabled = true; return true;
}
const partBox = (p) => { const l = [!P.guide && baseShown(p.id) && p.base, p.paint].filter(Boolean); if (!l.length) return {}; const x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y)); return { x, y, w: Math.max(...l.map((q) => q.x + q.w)) - x, h: Math.max(...l.map((q) => q.y + q.h)) - y }; };
const expDirs = () => (S.exp.dirs === 1 ? [S.dir] : S.exp.dirs === 4 ? ['S', 'E', 'N', 'O'] : C.DIRS.map((d) => d.id));
const saved = (n) => n && toast(`Guardado: ${n}`, false, ['Mostrar en la carpeta', () => desk.showExport()]);
async function sheet(anims, suffix) {
  const dirs = expDirs(), f = frameSetup(anims, dirs), L = C.sheetLayout(anims, dirs, S.exp.fps, f.cw, f.ch);
  if (L.size.w > 16000 || L.size.h > 16000 || L.size.w * L.size.h > 1.5e8) throw new Error(`la hoja mediría ${L.size.w} × ${L.size.h} píxeles. ${anims.length > 1 ? 'Elige un archivo por movimiento o baja el alto.' : 'Baja el alto o los fotogramas.'}`);
  const c = newCanvas(L.size.w, L.size.h), g = c.getContext('2d'); for (const q of L.frames) f.paint(g, q.dir, q.anim, q.t, q.x, q.y);
  L.json.meta.slices = [{ name: 'pies', keys: [{ frame: 0, bounds: { x: 0, y: 0, w: f.cw, h: f.ch }, pivot: f.pivot }] }];
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')); c.width = c.height = 0; if (!blob) throw new Error('no se ha podido crear la imagen.');
  return [{ ext: 'png', suffix, bytes: new Uint8Array(await blob.arrayBuffer()) }, { ext: 'json', suffix, bytes: new TextEncoder().encode(JSON.stringify(L.json, null, 1)) }];
}
async function exportSheet() {
  const m = S.exp.all; if (m !== 'separados' || anims().length === 1) return saved(await desk.exportFiles({ name: P.name, files: await sheet(m === 'uno' ? [anim()] : anims()) }));
  const files = []; for (const [i, a] of anims().entries()) { toast(`Preparando ${a.name} (${i + 1} de ${anims().length})…`); await new Promise((r) => setTimeout(r)); files.push(...await sheet([a], '_' + a.name.replace(/[^\p{L}\p{N}]+/gu, '-'))); }
  const n = await desk.exportFiles({ name: P.name, files }); if (n) toast(`Guardado: ${anims().length} hojas de sprites con su JSON`, false, ['Mostrar en la carpeta', () => desk.showExport()]);
}
// Icono para el inventario: el arma quieta, en la dirección que se ve.
async function exportIcon() {
  const still = { name: 'Icono', duration: 1, loop: false, keys: {} }, f = frameSetup(isFx() ? anims() : [still], [S.dir]), n = Math.max(f.cw, f.ch), c = newCanvas(n, n); f.paint(c.getContext('2d'), S.dir, still, isFx() ? P.fx.duration * .3 : 0, Math.floor((n - f.cw) / 2), Math.floor((n - f.ch) / 2));
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')); saved(await desk.exportFiles({ name: `${P.name} icono`, files: [{ ext: 'png', bytes: new Uint8Array(await blob.arrayBuffer()) }] }));
}
async function exportGif() {
  const a = anim(), f = frameSetup([a], [S.dir]), times = C.frameTimes(a, S.exp.fps), all = newCanvas(f.cw, f.ch * times.length), g = all.getContext('2d'); times.forEach((t, i) => f.paint(g, S.dir, a, t, 0, i * f.ch));
  const gif = GIFEncoder(), d = g.getImageData(0, 0, all.width, all.height).data;
  // Paleta común para que los colores no parpadeen; el índice 0 queda para el fondo.
  const solid = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) solid.push(d[i], d[i + 1], d[i + 2], 255);
  const pal = quantize(new Uint8Array(solid), 255), n = f.cw * f.ch;
  times.forEach((_, i) => { const px = new Uint8Array(d.buffer.slice(i * n * 4, (i + 1) * n * 4)), ix = applyPalette(px, pal); for (let k = 0; k < n; k++) ix[k] = px[k * 4 + 3] >= 128 ? ix[k] + 1 : 0; gif.writeFrame(ix, f.cw, f.ch, { palette: [[0, 0, 0], ...pal], transparent: true, transparentIndex: 0, dispose: 2, delay: Math.round(1000 / S.exp.fps) }); });
  gif.finish(); saved(await desk.exportFiles({ name: `${P.name} ${a.name} ${S.dir}`, files: [{ ext: 'gif', bytes: gif.bytes() }] }));
}

// ---------- Proyecto ----------
async function save(as = false) {
  const used = new Set([...Object.values(P.paint).flatMap((d) => Object.values(d)), ...Object.values(P.sketch)].map((q) => q.img)), out = {}; for (const f of [P.fx, ...P.anims.flatMap((a) => (a.fx ?? []).map((e) => e.fx))]) for (const l of f?.layers ?? []) if (l.sheet && images.has(l.sheet.img)) used.add(l.sheet.img); for (const id of used) out[id] = images.get(id).toDataURL('image/png');
  const mark = JSON.stringify(P), n = await desk.saveProject({ text: JSON.stringify({ ...P, images: out }), name: P.name, as, section }); if (!n) return false; if (mark === JSON.stringify(P)) setDirty(false); toast(`Guardado: ${n}`); render(); return true;
}
const sure = () => !dirty || confirm('Hay cambios sin guardar. ¿Continuar y perderlos?');
function reset(p) { section = p.base.kind; P = p; undo = []; redo = []; Object.assign(S, { step: 'base', dir: 'S', anim: 0, t: 0, key: null, playing: isFx() }); zoom = 1; pan = [0, 0]; setDirty(false); render(); }
async function open() {
  const f = await desk.openProject(); if (!f) return;
  let p; try { p = JSON.parse(f.text); } catch { throw new Error('el archivo no es un proyecto válido.'); } C.validateProject(p);
  // Los proyectos anteriores a la 0.5 no guardan el acabado: conservan su aspecto.
  const hex = /^#[0-9a-f]{6}$/i, base = X.cleanBase(p.base, { detail: 'sencillo', stance: 'firme' }), loaded = new Map();
  for (const [id, url] of Object.entries(p.images)) { const im = new Image(); im.src = url; await im.decode(); const c = newCanvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); loaded.set(id, c); }
  toSection(base.kind); if (!sure()) return;
  loaded.forEach((v, k) => { images.set(k, v); E.custom.set(k, v); }); delete p.images; for (const a of p.anims) { if (a.type === 'combo') { a.hits = (Array.isArray(a.hits) ? a.hits : []).filter(K.isMove).slice(0, K.MAX_HITS); a.pace = clamp(Number(a.pace) || 100, 60, 160); if (!K.isCombo(a)) delete a.type; } a.steps = (Array.isArray(a.steps) ? a.steps : []).filter((q) => [q?.from, q?.hit, q?.to].every(Number.isFinite)).slice(0, K.MAX_HITS).map((q) => ({ name: String(q.name).slice(0, 60), from: q.from, hit: q.hit, to: q.to })); if (!a.steps.length) delete a.steps; const l = cleanAttach(a, X.bonesOf(base)); if (l.length) a.fx = l; else delete a.fx; } if (base.kind === 'efecto') p.fx = E.cleanFx(p.fx) ?? E.effect(START.efecto); else delete p.fx; desk.opened({ path: f.path, section }); reset({ ...fresh(), ...p, look: F.cleanLook(p.look), palette: (Array.isArray(p.palette) ? p.palette : []).filter((c) => hex.test(c)).slice(0, 12), base, pitch: clamp(p.pitch, 0, 60) });
}
const CMD = { new: () => { if (sure()) { desk.newProject(section); reset(fresh(section)); } }, open, save: () => save(), 'save-as': () => save(true), undo: () => travel(undo, redo), redo: () => travel(redo, undo), fit: () => { zoom = 1; pan = [0, 0]; draw(); }, 'save-and-close': async () => { for (const k of [section, ...Object.keys(SECTIONS).filter((q) => q !== section)]) { if (k !== section && !parked[k]?.dirty) continue; toSection(k); if (dirty && !(await save())) return; } desk.closeNow(); } };
desk?.onMenu((c) => { if (['undo', 'redo'].includes(c) && document.activeElement?.matches('#name,input[type=text],input[type=password]')) return document.execCommand(c); if (work || $('#ai').open) return; run(CMD[c]); });
for (const id of ['undo', 'redo', 'open', 'save']) $('#' + id).onclick = () => run(CMD[id]);
$('#name').onchange = (e) => { const v = e.target.value.trim(); if (v && v !== P.name) edit(() => (P.name = v)); else e.target.value = P.name; };
addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=range]):not([type=checkbox]),select')) return;
  if (e.code === 'Space') { if (e.target.tagName === 'BUTTON') return; e.preventDefault(); if ((isFx() || S.step === 'anim') && anim() && !e.repeat) toggle(); else space = true; }
  if (['Delete', 'Backspace'].includes(e.key) && S.step === 'anim') delKey();
  if (S.step === 'dibujo' && !e.ctrlKey && !e.metaKey) { const t = { b: 'pincel', e: 'borrador', g: 'relleno', i: 'cuentagotas', l: 'linea', r: 'rectangulo', o: 'elipse', v: 'mover' }[e.key.toLowerCase()]; if (t) { S.tool = t; render(); } if (e.key === '[' || e.key === ']') { S.size = clamp(S.size + (e.key === ']' ? 2 : -2), 1, 60); render(); } }
});
addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
new ResizeObserver(draw).observe($('#stage'));
await E.load(); buildCompass(); render(); requestAnimationFrame(loop);
