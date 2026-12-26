// La casa: muros, tejados, escaleras y cercas cerrados según bob, y proyectos dañados o antiguos que se abren bien.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeProject, allItems } from '../web/js/project.js';
import { CASAS, PRESETS, ROOMS } from '../web/js/presets.js';
import { buildHouse, buildPlot, clashes, hitsHouse, viewRoom, neighbours, placeRoom, connect, snapRoom, resizeRoom, rect, roofParts, roofHeight, levels, ROOFS, LOWS, DECOS } from '../web/js/house.js';
import { FENCES } from '../web/js/exterior.js';
import { STYLES, collisions } from '../web/js/room.js';
import { housePipe, roomPipe } from '../web/js/pipe.js';
import { generate, restyle, EPOCAS, TAMANOS } from '../web/js/generador.js';
import { zip } from '../web/js/zip.js';
import { region, area } from '../web/js/rects.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url)), copy = v => JSON.parse(JSON.stringify(v));
function closed(script, what) {
  const r = JSON.parse(execFileSync(BOB, ['eval', '--json', '-'], { input: script, maxBuffer: 1 << 28 })); assert.ok(r.ok, `${what}: ${r.error}`);
  assert.deepEqual(Object.entries(r.parts).filter(([, p]) => !p.watertight).map(([k]) => k), [], what); return r;
}
const box = (name, x0, y0, x1, y1, level = 0, openings = []) => ({ name, level, x: (x0 + x1) / 2, y: (y0 + y1) / 2, room: { w: x1 - x0, d: y1 - y0, openings }, items: [] });
const L = more => ({ rooms: [box('a', -4, 0, 4, 4), box('b', .12, -4.12, 4, -.12)], ...more });

for (const k in CASAS) test(`ejemplo: ${k}`, () => {
  const p = normalizeProject(CASAS[k]); assert.equal(clashes(p).size, 0); assert.equal(collisions(p.yard).size, 0); assert.deepEqual(p.yard.filter(i => hitsHouse(p, i)).map(i => i.type), []);
  for (const r of p.rooms) assert.equal(collisions(r.items).size, 0, r.name); closed(housePipe(p), k); assert.deepEqual(copy(normalizeProject(copy(p))), copy(p), 'guardar y abrir no cambia nada');
});
test('tejados sobre plantas en L y con dos alturas', () => {
  for (const tipo of ROOFS) for (const bajo of tipo === 'Dos aguas' ? LOWS : ['Tejado']) for (const pitch of [12, 50]) { const q = L({ house: { roof: { tipo, bajo, pitch } } }); q.rooms.push(box("c", -4, 0, 0, 4, 1)); closed(housePipe(normalizeProject(q)), `${tipo}/${bajo}/${pitch}`); }
});
test('el tejado cubre toda la casa', () => {
  for (const tipo of ROOFS.filter(t => t !== 'Sin tejado')) { const p = normalizeProject(L({ house: { roof: { tipo } } })), parts = roofParts(p); for (const r of p.rooms) { const [a, b, c, d] = rect(r); for (const x of [a, (a + c) / 2, c]) for (const y of [b, (b + d) / 2, d]) assert.ok(roofHeight(p, x, y, parts) > 2.8, `${tipo} ${x},${y}`); } }
});
test('todas las cercas, con puertas', () => { for (const tipo of ['Ninguna', ...Object.keys(FENCES)]) for (const h of [.4, 2.6]) closed(housePipe(normalizeProject(L({ house: { fence: { tipo, h, gates: [{ side: 's' }, { side: 'e', tipo: 'Portón', pos: 3 }, { side: 's', pos: .5 }] } } }))), `${tipo} ${h}`); });
test('todos los tipos de puerta y ventana, también compartidos', () => {
  for (const kind in STYLES) for (const style in STYLES[kind]) for (const w of [.5, 6]) { const q = L(); q.rooms[0].room.openings = [{ wall: 's', kind, style, w, pos: 2, postigos: true }, { wall: 'n', kind, style, w, pos: 0, postigos: true }]; const p = normalizeProject(q); closed(housePipe(p), `${style} ${w}`); assert.equal(viewRoom(p, p.rooms[1]).openings.length, 1, 'la vecina ve el hueco'); p.active = 2; closed(roomPipe(p), `${style} ${w} habitación`); }
});
test('adornos de fachada sobre plantas en L, con y sin huecos', () => { for (const tipo of DECOS) for (const zona of ['Toda la casa', 'Plantas altas']) { const q = L({ house: { deco: { tipo, zona }, m: { bajo: { id: 'piedra' } } } }); q.rooms.push(box('c', -4, 0, 0, 4, 1, [{ wall: 'n', kind: 'ventana', style: 'Emplomada' }])); q.rooms[0].room.openings = [{ wall: 'o', kind: 'puerta', style: 'Tablones' }, { wall: 'n', kind: 'ventana', pos: 2 }]; const p = normalizeProject(q); closed(housePipe(p), tipo); buildHouse(p, 0); buildHouse(p, 1); } });
test('escaleras: abren hueco arriba y llegan a su altura', () => {
  for (const forma of ['Recta', 'En L compensada', 'Dos tramos', 'Caracol', 'Curva', 'Imperial']) for (const h of [2.2, 4]) for (const rot of [0, 90, 180, 270]) { const p = normalizeProject({ rooms: [{ ...box('a', 0, 0, 6, 6), room: { w: 6, d: 6, h }, items: [{ type: 'escaleracasa', rot, x: 1, y: 1, p: { forma } }] }, box('b', 0, 0, 6, 6, 1)] }); assert.ok(Math.abs(p.rooms[0].items[0].p.h - h - .25) < 1e-6); assert.ok(viewRoom(p, p.rooms[1]).voids.length >= 1); if (rot < 180) closed(housePipe(p), `${forma} ${h} ${rot}`); }
});
test('habitaciones nuevas: junto a la casa, sin pisarse y con puerta', () => {
  const p = normalizeProject(CASAS['Casa de una planta']); for (const k in ROOMS) { const r = { id: p.rooms.length + 1, name: k, level: 0, x: 0, y: 0, room: normalizeProject(ROOMS[k]).room, items: [] }; p.rooms.push(r); placeRoom(p, r); connect(p, r); assert.equal(clashes(p).size, 0, k); assert.ok(['n', 's', 'o', 'e'].some(w => neighbours(p, r, w).length), `${k} pegada`); }
  closed(housePipe(normalizeProject(copy(p))), 'casa grande');
});
test('mover pega a la vecina y estirar no mueve los muebles', () => {
  const p = normalizeProject({ rooms: [box('a', 0, 0, 4, 4), box('b', 4.3, .1, 7, 4)] }), b = p.rooms[1]; snapRoom(p, b); assert.ok(Math.abs(rect(b)[0] - 4.12) < 1e-9);
  const r = p.rooms[0]; r.items = normalizeProject({ room: r.room, items: [{ type: 'silla', x: 1, y: 1 }] }).items; const x = r.x + r.items[0].x; resizeRoom(r, 'o', 1); assert.ok(Math.abs(rect(r)[2] - 4) < 1e-9); assert.ok(Math.abs(r.x + r.items[0].x - x) < 1e-9);
});
test('proyectos antiguos y dañados', () => {
  const old = normalizeProject({ v: 2, ...copy(PRESETS.Salón) }); assert.equal(old.rooms.length, 1); assert.equal(old.items.length, PRESETS.Salón.items.length); assert.equal(old.room.w, PRESETS.Salón.room.w);
  for (const raw of [null, {}, [], { rooms: [] }, { rooms: [null, 3, { room: 'x', items: 'y', level: 99, x: 1e9 }], yard: [null, { type: 'silla' }, { type: 'nada' }], house: { roof: 5, fence: { gates: [null, 7] }, m: { tejado: { id: 'constructor' } }, plot: { w: NaN } }, active: -4 }]) { const p = normalizeProject(raw); assert.ok(p.room && p.items); assert.ok(levels(p) <= 4); buildHouse(p); buildPlot(p); const ids = allItems(p).map(i => i.id); assert.equal(new Set(ids).size, ids.length); }
  const dup = normalizeProject({ rooms: [{ items: [{ id: 1, type: 'silla' }] }, { items: [{ id: 1, type: 'mesa' }] }] }); assert.notEqual(dup.rooms[0].items[0].id, dup.rooms[1].items[0].id);
});
test('regiones: huecos y descomposición', () => {
  const R = region([[0, 0, 4, 4]], [[1, 1, 2, 2]]), A = R.loops().map(area); assert.equal(A.reduce((a, b) => a + b), 15); assert.equal(R.strips().reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0), 15);
  const X = region([[0, 0, 1, 1], [1, 1, 2, 2]]).loops(); assert.equal(X.length, 2);
});
test('generador: casas de todos los estilos sin choques, repetibles y cerradas', () => {
  for (const estilo in EPOCAS) for (const tam of TAMANOS) for (const plantas of [1, 2, 3]) for (let semilla = 1; semilla <= 4; semilla++) {
    const o = { estilo, tam, plantas, semilla }, raw = generate(o), p = normalizeProject(raw), what = JSON.stringify(o); assert.equal(clashes(p).size, 0, what); assert.equal(collisions(p.yard).size, 0, what); assert.ok(!p.yard.some(i => hitsHouse(p, i)), what); for (const r of p.rooms) { assert.equal(collisions(r.items).size, 0, what); assert.ok(r.items.length || EPOCAS[estilo].ruina, what); }
    assert.equal(levels(p), plantas); if (semilla === 1) { assert.deepEqual(generate(o), raw, 'misma semilla, misma casa'); if (tam !== 'Mediana') closed(housePipe(p), what); }
  }
});
test('cambiar de estilo conserva plano y muebles', () => { for (const k in CASAS) for (const e in EPOCAS) { const a = normalizeProject(CASAS[k]), b = normalizeProject(restyle(CASAS[k], e)); assert.deepEqual(b.rooms.map(r => [r.x, r.y, r.room.w, r.items.map(i => i.type)]), a.rooms.map(r => [r.x, r.y, r.room.w, r.items.map(i => i.type)])); closed(housePipe(b), `${k} ${e}`); } });
test('zip', async () => { const b = Buffer.from(await (await zip([['a/ñ.txt', new Blob(['hola'])], ['b', new Blob(['x'.repeat(5000)])]])).arrayBuffer()), out = execFileSync('python3', ['-I', '-c', 'import sys,io,zipfile;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));assert z.testzip() is None;print(z.namelist(),z.read("a/ñ.txt"),len(z.read("b")))'], { input: b, env: { ...process.env, PYTHONIOENCODING: 'utf8', PYTHONUTF8: '1' } }).toString(); assert.match(out, /ñ.*hola.*5000/); });

test('al exportar no sale el suelo del terreno, pero sí la cerca a su altura', async () => {
  const { buildFence } = await import('../web/js/house.js');
  for (const k in CASAS) { const p = normalizeProject(copy(CASAS[k])); const con = buildPlot(p), sin = buildFence(p); assert.ok(con.some(q => q.k === 'terreno')); assert.deepEqual(copy(sin), copy(con.filter(q => q.k !== 'terreno'))); const s = housePipe(p, false); assert.ok(!/^terreno = /m.test(s) && /^terreno = /m.test(housePipe(p))); for (const i of p.yard) assert.ok(s.includes(`j${i.id}_${i.type}`), i.type); closed(s, k); }
});
