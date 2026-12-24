import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.mjs';
import * as V from '../src/moves.mjs';
const make = (type, rig = 'humanoide') => V.makeAnimation(type, { rig, bones: C.RIGS[rig] });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
// Esqueleto mínimo en espacio de cámara para una dirección dada.
function rig(angle, pitch) {
  const M = C.cameraMatrix(angle, pitch), at = { cadera: [0, -200, 0], torso: [0, -205, 0], cabeza: [0, -300, 0] };
  for (const [s, k] of [['D', -1], ['I', 1]]) Object.assign(at, { ['brazo' + s]: [k * 40, -290, 0], ['antebrazo' + s]: [k * 40, -240, 0], ['muslo' + s]: [k * 15, -200, 0], ['pantorrilla' + s]: [k * 15, -100, 0] });
  return Object.fromEntries(Object.entries(at).map(([id, p]) => { const [x, y, z] = C.vec3(M, ...p); return [id, { x, y, z, tip: C.vec3(M, 0, 50, 0) }]; }));
}

test('en reposo ninguna pieza se mueve, en ninguna dirección ni inclinación', () => {
  for (const d of C.DIRS) for (const pitch of [0, 30, 60]) for (const r of Object.values(C.solve(rig(d.angle, pitch), {}, d.angle, pitch))) {
    [1, 0, 0, 1, 0, 0].forEach((v, i) => near(r.m[i], v)); near(r.depth, 0);
  }
});
test('la misma zancada avanza hacia donde mira el personaje', () => {
  const pose = { musloD: { rot: -40 } }, foot = (a, p = 0) => { const j = rig(a, p), r = C.solve(j, pose, a, p); return [r.pantorrillaD.pos[0] - j.pantorrillaD.x, r.pantorrillaD.pos[1] - j.pantorrillaD.y, r.musloD.depth]; };
  assert.ok(foot(90)[0] > 50); assert.ok(foot(270)[0] < -50); near(foot(0)[0], 0);
  assert.ok(foot(0)[2] > 0 && foot(180)[2] < 0, 'de frente se acerca, de espaldas se aleja');
  assert.ok(foot(0, 40)[1] > foot(180, 40)[1], 'en cenital, avanzar al sur baja en pantalla');
});
test('las piezas siguen unidas: la lámina lleva cada articulación a su sitio', () => {
  for (const d of C.DIRS) for (const pitch of [0, 35]) {
    const j = rig(d.angle, pitch), r = C.solve(j, { musloD: { rot: -35 }, torso: { rot: 10 } }, d.angle, pitch);
    const [x, y] = C.apply(r.musloD.m, j.pantorrillaD.x, j.pantorrillaD.y); near(x, r.pantorrillaD.pos[0], 1e-6); near(y, r.pantorrillaD.pos[1], 1e-6);
  }
});
test('abrir los brazos los separa a ambos lados', () => {
  const j = rig(0, 0), r = C.solve(j, { brazoD: { side: 60 }, brazoI: { side: 60 } }, 0, 0);
  assert.ok(r.antebrazoD.pos[0] < j.antebrazoD.x - 20); assert.ok(r.antebrazoI.pos[0] > j.antebrazoI.x + 20);
});
test('la interpolación pasa por las claves, no se excede y cierra el bucle', () => {
  const k = (t, rot) => ({ t, ...C.REST, rot, ease: 'suave' }), tr = [k(0, 0), k(.25, 30), k(.5, 30), k(.75, -10)];
  for (const q of tr) near(C.sampleTrack(tr, q.t, 1, true).rot, q.rot);
  for (let t = 0; t < 1; t += .01) { const r = C.sampleTrack(tr, t, 1, true).rot; assert.ok(r <= 30 + 1e-9 && r >= -10 - 1e-9); }
  near(C.sampleTrack(tr, .9999, 1, true).rot, 0, .1); near(C.sampleTrack(tr, .9, 1, false).rot, -10);
});
test('todos los movimientos de todos los esqueletos dan poses finitas en las 8 direcciones', () => {
  for (const rigName in C.RIGS) {
    const bones = C.RIGS[rigName], flat = (a, p) => Object.fromEntries(bones.map((b, i) => { const [x, y, z] = C.vec3(C.cameraMatrix(a, p), i * 9 - 40, -100 + i * 5, i % 3 * 20); return [b.id, { x, y, z, tip: C.vec3(C.cameraMatrix(a, p), 0, 40, 5) }]; }));
    for (const type in V.TEMPLATES[rigName]) {
      const a = make(type, rigName); assert.ok(Object.keys(a.keys).length, `${rigName} ${type} mueve algo`);
      for (const d of C.DIRS) for (const t of C.frameTimes(a, 12)) for (const r of Object.values(C.solve(flat(d.angle, 30), C.samplePose(a, t), d.angle, 30, bones))) assert.ok(r.m.every(Number.isFinite), `${rigName} ${type}`);
    }
  }
});
test('cada hueso va después de su padre y no se repite', () => { for (const l of Object.values(C.RIGS)) { const seen = new Set(); for (const b of l) { assert.ok(b.parent === null || seen.has(b.parent), b.id); assert.ok(!seen.has(b.id)); seen.add(b.id); } } });
test('las poses usan solo huesos que existen', () => { const all = new Set(Object.values(C.RIGS).flat().map((b) => b.id)); for (const r in V.TEMPLATES) for (const T of Object.values(V.TEMPLATES[r])) for (const id of T.fn ? Object.keys(T.fn(.3, 1, 1)) : T.poses ? T.poses(1, 1, 90).flatMap(([, p]) => Object.keys(p)) : []) assert.ok(all.has(id), `${r} ${id}`); });
test('reconoce nombres en español e inglés', () => {
  const id = (n) => C.guessBone(n)?.id;
  assert.equal(id('Brazo izquierdo'), 'brazoI'); assert.equal(id('forearm_R'), 'antebrazoD'); assert.equal(id('Pierna_der'), 'musloD');
  assert.equal(id('back hair'), 'cabeza'); assert.equal(id('Fondo'), undefined); assert.equal(id('body'), 'torso'); assert.equal(id('footwear-l'), 'pantorrillaI');
});
test('direcciones reflejadas', () => { assert.equal(C.mirrorDir('E'), 'O'); assert.equal(C.mirrorDir('S'), 'S'); assert.equal(C.mirrorDir('NE'), 'NO'); assert.equal(C.mirrorBone('brazoD'), 'brazoI'); assert.equal(C.mirrorBone('torso'), 'torso'); assert.equal(C.angleDiff('S', 'SO'), 45); });
test('duración, claves y hoja de sprites', () => {
  const a = make('caminar'), b = make('saltar');
  C.setDuration(a, 2); near(a.keys.cadera[6].t, 1);
  const n = a.keys.cadera.length; C.setKey(a, 'cadera', 1, { rot: 5 }); assert.equal(a.keys.cadera.length, n);
  const s = C.sheetLayout([a, b], ['S', 'N'], 12, 100, 120);
  assert.deepEqual(s.size, { w: 2400, h: 480 }); assert.equal(s.json.meta.frameTags[1].from, 24); assert.equal(s.json.meta.frameTags[3].name, 'Saltar_N');
  near(C.frameTimes(b, 12).at(-1), 1);
});
test('abre proyectos de la versión anterior y rechaza los dañados', () => {
  const p = () => ({ format: 'estudio-personajes', version: 1, name: 'a', images: {}, base: {}, pitch: 0, hidden: {}, paint: {}, sketch: {}, joints: {}, anims: [] });
  C.validateProject(p()); const old = C.validateProject({ ...p(), anims: [{ name: 'a', duration: 1, keys: { torso: [{ t: 0, rot: 0, side: 0, turn: 0, x: 0, y: 0, z: 0 }] } }] }); assert.equal(old.anims[0].keys.torso[0].est, 0);
  assert.throws(() => C.validateProject(null)); assert.throws(() => C.validateProject({}));
  assert.throws(() => C.validateProject({ ...p(), paint: { S: { torso: { img: 'x', x: 0, y: 0, w: 1, h: 1 } } } })); assert.throws(() => C.validateProject({ ...p(), anims: [{ name: 'a', duration: 0, keys: {} }] }));
});
