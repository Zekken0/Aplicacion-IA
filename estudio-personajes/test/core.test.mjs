import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/base.mjs';
import * as C from '../src/core.mjs';
import * as F from '../src/filters.mjs';
import * as I from '../src/vision.mjs';
import * as X from '../src/creatures.mjs';
import * as K from '../src/attacks.mjs';
import * as V from '../src/moves.mjs';
const make = (type, rig = 'humanoide') => V.makeAnimation(type, { rig, bones: C.RIGS[rig] });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
// Esqueleto mínimo en espacio de cámara para una dirección dada.
function rig(angle, pitch) {
  const M = C.cameraMatrix(angle, pitch), at = { cadera: [0, -200, 0], torso: [0, -205, 0], cabeza: [0, -300, 0] };
  for (const [s, k] of [['D', -1], ['I', 1]]) Object.assign(at, { ['brazo' + s]: [k * 40, -290, 0], ['antebrazo' + s]: [k * 40, -240, 0], ['mano' + s]: [k * 40, -190, 0], ['muslo' + s]: [k * 15, -200, 0], ['pantorrilla' + s]: [k * 15, -100, 0] });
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

test('filtros: paleta cerrada, contorno por fuera y transparencia intacta', () => {
  const im = () => { const d = new Uint8ClampedArray(8 * 8 * 4); for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) d.set([200, 90 + x * 10, 40, 255], (y * 8 + x) * 4); return { data: d, width: 8, height: 8 }; }, at = (m, x, y) => [...m.data.slice((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];
  const same = im(); F.applyLook(same, F.DEFAULT_LOOK); assert.deepEqual(same.data, im().data);
  for (const p in F.PALETTES) { const cs = F.PALETTES[p].colors; if (!cs) continue; const m = im(); F.applyLook(m, { ...F.DEFAULT_LOOK, finish: 'pixel', dither: true }, cs.map(F.rgb)); assert.ok(cs.map((c) => F.rgb(c).join()).includes(at(m, 3, 3).slice(0, 3).join())); assert.equal(at(m, 0, 0)[3], 0); }
  const o = im(); F.applyLook(o, { ...F.DEFAULT_LOOK, outline: 1, outlineColor: '#010203' }); assert.deepEqual(at(o, 1, 3), [1, 2, 3, 255]); assert.equal(at(o, 0, 3)[3], 0); assert.deepEqual(at(o, 3, 3), at(im(), 3, 3));
  const g = im(); F.applyLook(g, { ...F.DEFAULT_LOOK, sat: -100 }); const q = at(g, 3, 3); assert.ok(Math.abs(q[0] - q[1]) < 3 && Math.abs(q[1] - q[2]) < 3);
  assert.deepEqual(F.cleanLook({ finish: 'x', px: 99, hue: 'a' }), { ...F.DEFAULT_LOOK, px: 8 });
});

test('imagen a personaje: respuesta válida, criatura, valores malos e imagen sin personaje', () => {
  const s = I.schema(); assert.deepEqual(s.required, Object.keys(s.properties)); for (const p of Object.values(s.properties)) if (p.enum) assert.ok(p.enum.length && !p.enum.includes(''));
  const a = { hay_personaje: true, kind: 'personaje', species: 'ninguna', body: 'esbelto', outfit: 'toga', hair: 'largo', skin: '#8D5A3B', top: 'azul', headK: 999, legK: 103, vista: 'derecha', caja: [100, 200, 900, 700], faltan: ['gafas', 3] }, r = I.toProposal(a, 'comic');
  assert.deepEqual([r.base.body, r.base.outfit, r.base.skin, r.base.top, r.base.headK, r.base.legK, r.base.style, r.dir], ['esbelto', 'toga', '#8d5a3b', X.HEROES.aldeano.base.top, 160, 105, 'comic', 'E']); assert.deepEqual(r.missing, ['gafas']); near(r.box.h, .8);
  const d = I.toProposal({ kind: 'monstruo', species: 'arana', skin: '#112233', wings: 'alas', headgear: 'corona', outfit: 'toga', caja: [5] }); assert.equal(X.rigOf(d.base), 'aracnido'); assert.deepEqual([d.base.skin, d.base.wings, d.base.headgear, d.base.outfit, d.box, d.dir], ['#112233', 'nada', 'nada', 'basica', null, 'S']);
  assert.equal(I.toProposal({ hay_personaje: false }), null); assert.equal(I.toProposal('x'), null); assert.equal(I.toProposal({ kind: 'monstruo', species: '__proto__' }).base.kind, 'personaje');
});

test('perfiles: todas las opciones existen y cada especie tiene su familia', () => {
  for (const [kind, cat] of [['personaje', X.HEROES], ['monstruo', X.MONSTERS]]) for (const [id, q] of Object.entries(cat)) { const b = X.presetBase(kind, id); assert.equal(b.detail, 'epico'); for (const k in q.base) if (k in B.OPTIONS) assert.ok(Object.hasOwn(B.OPTIONS[k], b[k]), `${id}: ${k} = ${b[k]}`); assert.ok(X.metrics(b).height > 100, id); assert.ok(X.metrics({ ...b, detail: 'sencillo' }).height > 60, id); }
});

test('armas: opciones válidas, esqueleto propio y lectura segura de las que lleva un personaje', () => {
  for (const [id, q] of Object.entries(X.WEAPONS)) { const b = X.presetBase('arma', id); assert.equal(X.rigOf(b), 'arma'); assert.ok(Object.hasOwn(X.GROUPS, q.group), id); for (const k in q.base) if (k in B.OPTIONS) assert.ok(Object.hasOwn(B.OPTIONS[k], b[k]), `${id}: ${k}`); assert.deepEqual(X.cleanBase(JSON.parse(JSON.stringify(b))), b); }
  const w = { ...X.presetBase('arma', 'jian'), name: 'Alba', effect: 'inventado', top: 'red', legK: 9999 }, hero = X.cleanBase({ ...X.presetBase('personaje', 'monje'), forged: w, forgedOff: { species: '__proto__' } });
  assert.deepEqual([hero.forged.name, hero.forged.species, hero.forged.effect, hero.forged.legK, hero.forged.top], ['Alba', 'jian', 'nada', 160, B.DEFAULT_BASE.top]); assert.equal(hero.forgedOff, null);
  assert.equal(X.cleanBase({ kind: 'arma', species: 'lobo' }).species, 'espadaCorta'); assert.equal(X.cleanBase({ kind: 'monstruo', species: 'jian' }).species in X.MONSTERS, true);
});

test('efectos: catálogo válido, lectura segura y capas dentro de sus límites', async () => {
  const F = await import('../src/vfx.mjs');
  for (const id in F.EFFECTS) { const f = F.effect(id); assert.deepEqual(F.cleanFx(JSON.parse(JSON.stringify(f))), f, id); assert.ok(F.GROUPS[F.EFFECTS[id].group], id); }
  assert.equal(F.cleanFx(null), null); assert.equal(F.cleanFx({ layers: 3 }), null);
  const bad = F.cleanFx({ duration: 1e9, colors: ['x'], layers: [{ type: 'particulas', n: 1e9, tex: '__proto__', dir: 'constructor' }, { type: 'toString' }, null] });
  assert.equal(bad.duration, 6); assert.equal(bad.layers.length, 1); assert.equal(bad.layers[0].n, 90); assert.equal(bad.layers[0].tex, 'circle_05'); assert.equal(bad.layers[0].dir, 'fuera');
});
test('ataques: los giros se descomponen y se recomponen igual, y la interpolación en arco no da tirones', () => {
  for (const t of [-170, -90, 0, 35, 120]) for (const s of [-90, -40, 0, 60, 90]) for (const r of [-150, 0, 80]) { const m = K.matrixOf([t, s, r]); K.matrixOf(C.angles(m)).forEach((v, i) => near(v, m[i], 1e-3)); }
  const key = (t, turn, side, rot) => ({ t, ...C.REST, turn, side, rot, ease: 'arco' });
  for (const bone of ['brazoD', 'brazoI']) { const tr = [key(0, 0, 0, 0), key(.3, 80, 10, -150), key(.4, 174, 12, 126), key(1, 0, 0, 0)], dir = (t) => { const p = C.sampleTrack(tr, t, 1, false, bone); return C.vec3(K.matrixOf([p.turn, p.side * (bone.endsWith('I') ? -1 : 1), p.rot]), 0, 1, 0); }; let prev = dir(0); for (let i = 1; i <= 200; i++) { const d = dir(i / 200); assert.ok(Math.hypot(d[0] - prev[0], d[1] - prev[1], d[2] - prev[2]) < .25); prev = d; } }
});
test('ataques: cada personaje, monstruo y arma tiene los suyos y con nombres distintos', () => {
  const all = [...Object.keys(X.HEROES).map((k) => X.presetBase('personaje', k)), ...Object.keys(X.MONSTERS).map((k) => X.presetBase('monstruo', k)), ...Object.keys(X.WEAPONS).filter((k) => !X.isShield(k)).map((k) => ({ ...X.presetBase('personaje', 'guerrero'), forged: X.presetBase('arma', k) }))];
  for (const b of all) { const n = Object.values(K.attackTypes(b, X.rigOf(b))).map((t) => t.name); assert.ok(n.length >= 3, b.species); assert.equal(new Set(n).size, n.length); }
  const of = (k) => Object.values(K.attackTypes({ ...X.presetBase('personaje', 'guerrero'), forged: X.presetBase('arma', k) }, 'humanoide'))[0].name; assert.equal(new Set(['espadaDoble', 'arcoLargo', 'pistola', 'latigo', 'shuriken', 'guadanaSombria', 'bastonMago'].map(of)).size, 7);
});
test('combos: encadenan los golpes sin volver al reposo y llegan etiquetados a la hoja', () => {
  const rig = 'cuadrupedo' in C.RIGS ? 'cuadrupedo' : X.rigOf(X.presetBase('monstruo', 'lobo')), base = X.presetBase('monstruo', 'lobo'), o = { rig, bones: C.RIGS[rig], height: 200, leg: 80 };
  const hits = K.readyCombos(base, rig)[1].hits, a = K.buildCombo(hits, base, o), one = hits.map((t) => K.buildAttack(t, base, o)); assert.equal(a.steps.length, 3); assert.ok(a.duration < one.reduce((n, q) => n + q.duration, 0), 'encadenado dura menos que por separado');
  const far = (t) => Object.values(C.samplePose(a, t)).reduce((n, p) => n + C.CHANNELS.reduce((m, c) => m + Math.abs(p[c]), 0), 0); near(far(0), 0); near(far(a.duration), 0); for (const s of a.steps.slice(1)) assert.ok(far(s.from) > 30, 'entre golpes no pasa por el reposo');
  assert.ok(K.buildCombo(hits, base, o, { pace: 150 }).duration < a.duration); assert.ok(K.buildCombo(['atacar', 'atacar9'], base, o).hits[1] in K.attackTypes(base, rig), 'un ataque que ya no existe se sustituye');
  const own = { atacar: { fx: [{ ...one[0].fx.at(-1), name: 'Mío' }], span: one[0].duration } }; assert.ok(K.buildCombo(hits, base, o, { own }).fx.some((e) => e.name === 'Mío'));
  a.name = 'Combo'; const L = C.sheetLayout([a], ['S', 'E'], 12, 100, 100); assert.equal(L.json.meta.frameTags.length, 8); const S = L.json.meta.frameTags.slice(1, 4); assert.equal(S[0].from, 0); S.slice(1).forEach((t, i) => assert.equal(t.from, S[i].to + 1)); assert.equal(S[2].to, L.json.meta.frameTags[0].to);
  const W = C.sheetLayout([a], ['S', 'E'], 12, 100, 100, 1000); assert.ok(W.size.w <= 1000); assert.equal(new Set(W.frames.map((f) => f.x + ',' + f.y)).size, W.frames.length);
  const d = a.duration; C.setDuration(a, d * 2); near(a.steps[2].to, 2 * d, .01);
});
test('combos: cada golpe lleva su efecto y el remate añade el suyo', () => {
  for (const id of ['lobo', 'dragon', 'arana', 'oso']) {
    const base = X.presetBase('monstruo', id), rig = X.rigOf(base), o = { rig, bones: X.bonesOf(base), height: 200, leg: 80 };
    for (const c of K.readyCombos(base, rig)) {
      const a = K.buildCombo(c.hits, base, o), plain = K.buildCombo(c.hits, base, o, { finish: false });
      for (const s of a.steps) assert.ok(a.fx.some((e) => e.t >= s.from - .06 && e.t < s.to), `${id}: ${s.name} sin efecto`);
      assert.ok(a.fx.length >= plain.fx.length); assert.ok(!plain.fx.some((e) => /^Remate/.test(e.name)));
    }
  }
});
test('defensa: todos los cuerpos y armas la tienen, vuelve al reposo y la guardia hace bucle', () => {
  const all = [...Object.keys(X.HEROES).map((k) => X.presetBase('personaje', k)), ...Object.keys(X.MONSTERS).map((k) => X.presetBase('monstruo', k)), X.presetBase('arma', 'espadaLarga')];
  for (const b of all) {
    const rig = X.rigOf(b), T = K.defenseTypes(b, rig), names = Object.values(T).map((t) => t.name); assert.ok(names.length >= 4, b.species); assert.equal(new Set(names).size, names.length); assert.ok(T.defensa && T.defensa2.loop && T.defensa3);
    assert.ok(!('defensa2' in K.chainTypes(b, rig)), 'la guardia en bucle no entra en combos'); assert.ok(K.readyCombos(b, rig).some((c) => c.hits[0] === 'defensa3')); if (rig === 'humanoide') continue;
    const o = { rig, bones: X.bonesOf(b), height: 200, leg: 80 }, ids = new Set(o.bones.map((q) => q.id));
    for (const t in T) { const a = K.buildAttack(t, b, o); assert.equal(a.loop, T[t].loop); assert.ok(a.loop || a.fx.length, `${b.species} ${t} sin efecto`); for (const e of a.fx) assert.ok(!e.bone || ids.has(e.bone)); const p0 = C.samplePose(a, 0), p1 = C.samplePose(a, a.duration); for (const id in p0) for (const c of C.CHANNELS) near((p1[id][c] - p0[id][c]) % 360, 0); }
  }
  assert.ok(K.isDefense('defensa4') && !K.isDefense('atacar') && K.isMove('atacar2') && K.isMove('defensa')); assert.ok('defensa9' in K.defenseTypes(X.presetBase('personaje', 'picaro'), 'humanoide')); assert.ok(!('defensa8' in K.defenseTypes(X.presetBase('monstruo', 'golem'), 'humanoide')), 'un gólem no da volteretas');
});

test('reacciones: todos los cuerpos las tienen y caer, en el suelo y levantarse encajan', () => {
  const all = [...Object.keys(X.HEROES).map((k) => X.presetBase('personaje', k)), ...Object.keys(X.MONSTERS).map((k) => X.presetBase('monstruo', k)), ...Object.keys(X.WEAPONS).slice(0, 12).map((k) => X.presetBase('arma', k))];
  for (const b of all) {
    const rig = X.rigOf(b), T = K.reactionTypes(b, rig), m = X.metrics(b), bones = X.bonesOf(b);
    for (const t of ['reaccion', 'reaccion4', 'reaccion5', 'reaccion6']) assert.ok(T[t]?.name, `${b.species} ${t}`);
    assert.ok(T.reaccion5.loop); assert.ok(!Object.keys(K.chainTypes(b, rig)).some(K.isReaction), 'recibir golpes no entra en combos');
    if (rig === 'humanoide') continue; // sus poses dependen del dibujo y se comprueban en la prueba de la app
    const o = { rig, bones, height: m.height, leg: m.leg }, [fall, lie, rise] = ['reaccion4', 'reaccion5', 'reaccion6'].map((t) => K.buildAttack(t, b, o)), end = (a) => C.samplePose(a, a.duration), start = (a) => C.samplePose(a, 0);
    const join = (p, q) => { for (const id of new Set([...Object.keys(p), ...Object.keys(q)])) for (const c of C.CHANNELS) near(((p[id]?.[c] ?? 0) - (q[id]?.[c] ?? 0)) % 360, 0); };
    join(end(fall), start(lie)); join(end(lie), start(rise)); join(end(rise), {});
  }
  assert.ok(K.isMove('reaccion4') && K.isReaction('reaccion') && !K.isReaction('defensa')); assert.ok(!K.isCombo({ type: 'reaccion' }));
});
