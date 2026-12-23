// Formas libres: muros curvos y en ángulo, arcos, relieve y hora. Todo cerrado según bob y a salvo de datos dañados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeProject } from '../web/js/project.js';
import { CASAS } from '../web/js/presets.js';
import { itemPipe, housePipe, roomPipe } from '../web/js/pipe.js';
import { itemSize, normalizeItem } from '../web/js/catalog.js';
import { FORMAS, HUECOS, route, recenter, openings, esConvexo, within, closed } from '../web/js/trazo.js';
import { shape, sculpt, terrain, normalizeRelief, FORMAS as RELIEVES, N } from '../web/js/relieve.js';
import { light, bobWorld, normalizeHour, HORA } from '../web/js/luz.js';
import { ground, buildPlot } from '../web/js/house.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url)), copy = v => JSON.parse(JSON.stringify(v));
function closedParts(script, what) { const r = JSON.parse(execFileSync(BOB, ['eval', '--json', '-'], { input: script, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] })); assert.ok(r.ok, `${what}: ${r.error}`); assert.deepEqual(Object.entries(r.parts).filter(([, p]) => !p.watertight).map(([k]) => k), [], what); return r; }
const wall = more => normalizeItem({ type: 'trazo', ...more }, 1);

for (const k in FORMAS) test(`muro libre: ${k}`, () => {
  const cerrado = k !== 'Mirador'; for (const techo of ['En punta', 'Cúpula', 'Plano', 'Sin techo']) {
    const it = wall({ pts: FORMAS[k], p: { cerrado, techo, plantas: 2, remate: true }, ops: Object.keys(HUECOS).map((tipo, i) => ({ tipo, tramo: i % 2, n: i >> 2, pos: i % 2 ? .25 : .75 })) }), r = closedParts(itemPipe(it), `${k} ${techo}`);
    const S = itemSize(it); for (const p of Object.values(r.parts)) for (const i of [0, 1, 2]) { const lo = i < 2 ? -S[i] / 2 : 0, hi = i < 2 ? S[i] / 2 : S[2]; assert.ok(p.bbox_min[i] > lo - .02 && p.bbox_max[i] < hi + .02, `${k} ${techo} cabe en su medida`); }
  }
  for (const tipo in HUECOS) for (const pos of [.25, .75]) closedParts(itemPipe(wall({ pts: FORMAS[k], p: { cerrado }, ops: [{ tipo, pos }] })), `${k} ${tipo}`);
});
test('muro libre: centrar no lo mueve y los huecos no se pisan', () => {
  const a = wall({ x: 2, y: 1, rot: 30, pts: [[1, 1, 0], [4, 2, .5], [6, 7, 0]] }), abs = it => route(it).P.map(p => { const t = it.rot * Math.PI / 180; return [it.x + p.x * Math.cos(t) - p.y * Math.sin(t), it.y + p.x * Math.sin(t) + p.y * Math.cos(t)]; }), before = abs(a), after = abs(recenter(copy(a)));
  before.forEach((p, i) => assert.ok(Math.hypot(p[0] - after[i][0], p[1] - after[i][1]) < .002)); const o = openings(wall({ pts: [[0, 0], [4, 0]], ops: [{ pos: .5, tipo: 'Puerta' }, { pos: .52, tipo: 'Ventana' }, { pos: 0, tipo: 'Ventana' }] })); assert.equal(o.length, 2);
  assert.ok(esConvexo(wall({ pts: FORMAS.Redonda, p: { cerrado: true } }))); assert.ok(!esConvexo(wall({ pts: [[0, 0], [4, 0], [4, 4], [2, 1], [0, 4]], p: { cerrado: true } }))); assert.ok(within(wall({ pts: FORMAS.Redonda, p: { cerrado: true } }), 1, 0));
});
test('muro libre: datos dañados', () => { for (const pts of [null, 'x', [], [[0, 0]], [[0, 0], [0, 0]], [[NaN, 1], [1e9, 2, 7], null]]) { const it = wall({ pts, ops: [{ tipo: 'nada', tramo: 99, pos: 9, w: -4 }, null] }); assert.ok(it.pts.length > 1); assert.ok(itemSize(it).every(Number.isFinite)); assert.deepEqual(copy(normalizeItem(copy(it), 1)), copy(it)); } assert.ok(!closed(wall({ pts: [[0, 0], [2, 0]], p: { cerrado: true } }))); });

for (const f of RELIEVES.slice(1)) test(`relieve: ${f}`, () => {
  const q = copy(CASAS['Casa de una planta']); q.house = { ...q.house, relief: shape(f, 3) }; const p = normalizeProject(q), G = ground(p); closedParts(housePipe(p), f); assert.deepEqual(copy(normalizeProject(copy(p))), copy(p), 'guardar y abrir no cambia nada');
  for (const r of p.rooms) for (const [a, b] of [[-1, -1], [1, 1], [0, 0]]) assert.ok(Math.abs(G.at(r.x + a * r.room.w / 2, r.y + b * r.room.d / 2)) < .001, 'llano bajo la casa');
  for (const i of p.yard) assert.ok(Number.isFinite(i.z)); for (const s of buildPlot(p).flatMap(q => q.solids)) assert.ok(s.at.every(Number.isFinite));
});
test('relieve: pincel y datos dañados', () => {
  const plot = { w: 20, d: 20 }; let R = sculpt(plot, null, 3, 3, { op: 'subir', radio: 3, fuerza: .5 }); assert.ok(terrain(plot, R).at(3, 3) > .4); assert.equal(terrain(plot, R).at(-6, -6), 0); for (let i = 0; i < 60; i++) R = sculpt(plot, R, 3, 3, { op: 'llano', radio: 4, fuerza: .5 }); assert.ok(Math.abs(terrain(plot, R).at(3, 3)) < .02);
  assert.equal(normalizeRelief([1, 2]), null); assert.equal(normalizeRelief(new Array((N + 1) ** 2).fill(0)), null); assert.equal(normalizeRelief(new Array((N + 1) ** 2).fill(1e9))[0], 800); assert.equal(normalizeProject(CASAS['Casa de una planta']).house.relief, undefined);
});
test('hora: el sol recorre el cielo y bob acepta todas', () => {
  for (let h = 0; h < 24; h += .25) { const L = light(h); assert.ok(L.dir.every(Number.isFinite) && L.dir[2] > 0 && L.fuerza >= 0 && L.cielo.every(c => /^#[0-9a-f]{6}$/.test(c)), h); } assert.ok(light(9).dir[0] > 0 && light(18).dir[0] < 0); assert.equal(normalizeHour('x'), HORA);
  assert.equal(light(HORA).noche, 0); assert.equal(light(23).noche, 1); assert.ok(bobWorld(22).startsWith('world('));
});
test('habitación con arcos', () => { const p = normalizeProject({ rooms: [{ name: 'a', room: { w: 6, d: 5, openings: [{ wall: 'n', kind: 'puerta', style: 'En arco', pos: 0 }, { wall: 's', kind: 'puerta', style: 'Paso en arco', pos: 0 }, { wall: 'e', kind: 'ventana', style: 'En arco', pos: 0 }] }, items: [] }] }); closedParts(roomPipe(p), 'habitación'); closedParts(housePipe(p), 'casa'); });
