// Superficies: se repiten sin costura, respetan los límites y el desgaste llega a donde toca.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TILE, surface } from '../web/js/superficies.js';
import { MATERIAL, FLOOR, surfaceOf } from '../web/js/materials.js';
import { normalizeProject } from '../web/js/project.js';
import { itemWear, wearOut, wearIn, buildHouse, buildPlot } from '../web/js/house.js';
import { generate, restyle, EPOCAS } from '../web/js/generador.js';
import { housePipe, renderPipe } from '../web/js/pipe.js';

const S = 512, spec = (kind, e, m) => ({ kind, e, m, color: '#a08060', rough: .6, metal: kind === 'metal' ? 1 : 0 });
/** Salto medio entre dos filas o columnas vecinas. */
function jump(d, a, b, col) { let t = 0; for (let i = 0; i < S; i++) for (let q = 0; q < 3; q++) t += Math.abs(d[(col ? i * S + a : a * S + i) * 4 + q] - d[(col ? i * S + b : b * S + i) * 4 + q]); return t / S / 3; }
for (const kind of Object.keys(TILE)) test(`superficie ${kind}`, () => {
  for (const [e, m] of [[0, 0], [2, 1], [3, 3]]) {
    const r = surface(spec(kind, e, m), S), worn = e || m; assert.equal(r.color.length, S * S * 4); assert.equal(!!r.orm, !!worn); if (worn) assert.ok(!r.tint);
    for (const d of [r.color, r.normal].filter(Boolean)) for (const col of [true, false]) { // el borde no salta más que lo peor de dentro
      let worst = 0; for (let i = 0; i < S - 1; i++) worst = Math.max(worst, jump(d, i, i + 1, col)); const seam = jump(d, S - 1, 0, col); assert.ok(seam <= worst * 1.15 + 2, `${kind} ${e}/${m}: costura ${seam.toFixed(1)} frente a ${worst.toFixed(1)}`);
    }
    if (r.normal) for (let i = 0; i < r.normal.length; i += 4 * 97) { const l = Math.hypot(...[0, 1, 2].map(q => r.normal[i + q] / 127.5 - 1)); assert.ok(Math.abs(l - 1) < .03 && r.normal[i + 2] > 127, `${kind}: relieve`); }
    const again = surface(spec(kind, e, m), S); assert.deepEqual(again.color, r.color);
  }
});
test('cada material sabe si tiene superficie', () => {
  for (const id in MATERIAL) for (const w of [null, { e: 2, m: 1 }]) { const s = surfaceOf({ id, color: '#808080', w }); if (s) assert.ok(TILE[s.kind], id); if (MATERIAL[id].glass || MATERIAL[id].glow) assert.equal(s, null, id); }
  for (const id in FLOOR) assert.ok(FLOOR[id].foto || TILE[FLOOR[id].tex], id);
});
test('el desgaste se hereda, se cambia por objeto y se guarda', () => {
  const p = normalizeProject(generate({ estilo: 'Medieval', semilla: 3, estado: '2' })), room = p.rooms.find(r => r.items.length), inside = room.items[0], outside = p.yard[0];
  assert.deepEqual(wearOut(p), { e: 2, m: 2 }); assert.deepEqual(itemWear(p, outside), { e: 2, m: 2 }); assert.deepEqual(itemWear(p, inside), { e: 2, m: 0 }, 'dentro no hay musgo');
  p.house.wear.dentro = false; assert.equal(wearIn(p), null); assert.equal(itemWear(p, inside), null); inside.w = 3; assert.deepEqual(itemWear(p, inside), { e: 3, m: 0 }); outside.w = 0; assert.equal(itemWear(p, outside), null);
  const q = normalizeProject(JSON.parse(JSON.stringify(p))); assert.equal(q.rooms.find(r => r.name === room.name).items[0].w, 3); assert.equal(q.yard[0].w, 0); assert.deepEqual(q.house.wear, p.house.wear);
  assert.ok([...buildHouse(p), ...buildPlot(p)].some(s => s.mat.m?.w?.e === 2));
});
test('un proyecto antiguo o dañado se abre nuevo', () => {
  const p = normalizeProject(generate({ estilo: 'Rústico', semilla: 4 })), raw = JSON.parse(JSON.stringify(p)); delete raw.house.wear; const q = normalizeProject(raw); assert.deepEqual(q.house.wear, { edad: 0, musgo: 0, dentro: false });
  raw.house.wear = { edad: 99, musgo: 'x', dentro: 1 }; assert.deepEqual(normalizeProject(raw).house.wear, { edad: 3, musgo: 0, dentro: true });
  for (const w of [-1, 4, 1.5, '2', null]) { raw.yard[0].w = w; assert.equal(normalizeProject(raw).yard[0].w, undefined); }
});
test('aplicar un estilo conserva el desgaste de la casa', () => {
  const p = normalizeProject(generate({ estilo: 'Moderno', semilla: 4, estado: '3' })), r = restyle(p, 'Medieval') || p; assert.equal(normalizeProject(r).house.wear.edad, 3); for (const k in EPOCAS) assert.ok(!EPOCAS[k].wear || EPOCAS[k].wear.edad <= 3);
});
test('los renders de bob usan la superficie desgastada solo si se piden archivos', () => { const p = normalizeProject(generate({ estilo: 'Medieval', semilla: 3, estado: '3' })); assert.ok(!housePipe(p).includes('.hdr'));
  const files = new Map(), out = renderPipe(p, { at: [14, -16, 9], look: [0, 0, 2], fov: 40, house: true, level: null }, { textures: files }); assert.ok(files.size > 10 && files.size <= 60); for (const [, n] of out.matchAll(/texture="([^"]+)"/g)) assert.ok(files.has(n)); });
