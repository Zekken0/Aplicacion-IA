import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CATALOG, DEF, normalizeItem, buildItem, itemSize } from '../web/js/catalog.js';
import { MATERIALS, MATERIAL } from '../web/js/materials.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { collisions } from '../web/js/room.js';
import { transitable } from '../web/js/paso.js';

const MIOS = CATALOG.filter(d => /^(Sofás y sillones|Comedor)$/.test(d.cat));
test('todas las piezas se construyen sin huecos en ninguna medida ni modelo', () => {
  assert.ok(MIOS.length >= 70, String(MIOS.length)); for (const d of MIOS) for (const p of [{}, Object.fromEntries(d.params.filter(q => q.t === 'num').map(q => [q.k, q.min])), Object.fromEntries(d.params.filter(q => q.t === 'num').map(q => [q.k, q.max])), ...d.params.filter(q => q.t === 'sel').flatMap(q => q.opts.map(v => ({ [q.k]: v })))]) {
    const it = normalizeItem({ type: d.id, p }, 1), g = buildItem(it); assert.ok(itemSize(it).every(v => v > .1 && v < 7), `${d.id} ${JSON.stringify(p)} ${itemSize(it)}`);
    for (const [k, L] of Object.entries(g)) for (const s of L) assert.ok([s.at, s.s, s.skin, s.rings].flat(4).every(v => v === undefined || v === null || Number.isFinite(v)), `${d.id} ${k} ${JSON.stringify(p)}`);
  }
});
test('los comedores ponen las sillas pedidas y admiten cualquier modelo', () => {
  const n = p => buildItem(normalizeItem({ type: 'comedornordico', p }, 1)).asiento.length; assert.equal(n({ sillas: 4 }), 4); assert.equal(n({ sillas: 6 }), 6);
  for (const v of DEF.comedorgranja.params.find(q => q.k === 'silla').opts) assert.ok(buildItem(normalizeItem({ type: 'comedorgranja', p: { silla: v } }, 1)).asiento.length >= 3, v);
});
test('cada tela tiene su foto y su relieve', () => { const T = MATERIALS.filter(m => m.group === 'Telas reales'); assert.equal(T.length, 13); for (const m of T) for (const f of ['', '_n']) assert.ok(existsSync(new URL(`../web/img/${m.foto.archivo}${f}.webp`, import.meta.url)), m.id + f); for (const d of MIOS) for (const s of d.slots) assert.ok(MATERIAL[s.def], `${d.id} ${s.def}`); });
test('las casas generadas cambian de sofá y de comedor, sin chocar ni cerrar el paso', () => {
  const V = new Set(), C = new Set(); for (const estilo in EPOCAS) for (const semilla of [5, 6]) { const p = generate({ estilo, semilla }); for (const r of p.rooms) { assert.equal(collisions(r.items).size, 0, `${estilo} ${semilla}`); assert.ok(transitable(p, r), `${estilo} ${semilla} ${r.name}`); for (const i of r.items) (DEF[i.type].cat === 'Sofás y sillones' ? V : C).add(i.type); } } assert.ok(V.size >= 12, [...V].join()); assert.ok([...C].filter(t => t.startsWith('comedor')).length >= 5);
});
