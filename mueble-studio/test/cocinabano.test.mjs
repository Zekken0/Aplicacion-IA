import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CATALOG, DEF, normalizeItem, buildItem, itemSize } from '../web/js/catalog.js';
import { MATERIALS, FLOOR } from '../web/js/materials.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { collisions, normalizeRoom } from '../web/js/room.js';
import { transitable } from '../web/js/paso.js';

const L = CATALOG.filter(d => /^(Cocina|Baño)$/.test(d.cat) || ['pilapiedra', 'hornopan', 'caldero', 'tinamadera', 'letrina'].includes(d.id));
test('todas las piezas se construyen bien en cualquier medida y modelo', () => {
  assert.ok(L.length >= 85, String(L.length)); for (const d of L) for (const p of [{}, ...['min', 'max'].map(m => Object.fromEntries(d.params.filter(q => q.t === 'num').map(q => [q.k, q[m]]))), ...d.params.flatMap(q => q.t === 'sel' ? q.opts.map(v => ({ [q.k]: v })) : q.t === 'bool' ? [{ [q.k]: !q.def }] : [])]) {
    const g = buildItem(normalizeItem({ type: d.id, p }, 1)); for (const [k, S] of Object.entries(g)) { assert.ok(d.slots.some(s => s.k === k), `${d.id}: ${k} no tiene material`); for (const s of S) assert.ok([s.at, s.s, s.skin, s.rings].flat(4).every(v => v === undefined || v === null || Number.isFinite(v)), `${d.id} ${k} ${JSON.stringify(p)}`); }
  }
});
test('las cocinas completas llenan su ancho y se abren', () => { for (const id of ['cocinalineal', 'cocinashaker', 'cocinaoscura', 'cocinarustica', 'minicocina']) { const q = DEF[id].params[0]; for (const w of [q.min, q.def, q.max]) { const it = normalizeItem({ type: id, p: { w } }, 1); assert.ok(Math.abs(itemSize(it)[0] - it.p.w) < .05, `${id} ${w} ${itemSize(it)[0]}`); assert.ok(new Set(Object.values(buildItem(it)).flat().filter(s => s.mv).map(s => s.mv)).size >= 3, id); } } });
test('los azulejos tienen imagen y valen de suelo', () => { const A = MATERIALS.filter(m => m.group === 'Azulejos'); assert.equal(A.length, 11); for (const m of A) { for (const f of ['', '_n']) assert.ok(existsSync(new URL(`../web/img/${m.foto.archivo}${f}.webp`, import.meta.url)), m.id + f); assert.ok(FLOOR[m.id]); assert.equal(normalizeRoom({ floor: m.id }).floor, m.id); } });
test('las casas generadas llevan cocina, baño y azulejo, sin chocar ni cerrar el paso', () => {
  const V = new Set(); let co = 0, con = 0; for (const estilo in EPOCAS) for (const semilla of [7, 8]) { const p = generate({ estilo, semilla }); for (const r of p.rooms) { assert.equal(collisions(r.items).size, 0, `${estilo} ${semilla} ${r.name}`); assert.ok(transitable(p, r), `${estilo} ${semilla} ${r.name}`); for (const i of r.items) V.add(i.type); if (r.name === 'Cocina' && !EPOCAS[estilo].ruina && !['Medieval', 'Futurista'].includes(estilo)) { co++; if (r.items.some(i => /^(cocina(lineal|shaker|oscura|rustica)|minicocina)$/.test(i.type))) con++; assert.ok(r.room.floor.startsWith('a_')); } } }
  assert.ok(con / co > .8, `${con} de ${co}`); const nuevas = [...V].filter(t => /^(banera.+|ducha.+|inodoro.+|lavabo.+|palanganero|espejoluz|armarioespejo|hornopan|pilapiedra|tinamadera|neveraretro|alacena.*)$/.test(t)); assert.ok(nuevas.length >= 10, nuevas.join());
});
