// Construye con bob cada variante de cada mueble y comprueba que las mallas quedan cerradas
// y que las medidas reales coinciden con las que anuncia la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATALOG, normalizeItem, itemSize } from '../web/js/catalog.js';
import { itemPipe, renderPipe } from '../web/js/pipe.js';
import { PRESETS } from '../web/js/presets.js';
import { normalizeProject, collisions } from '../web/js/room.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url));
chmodSync(BOB, 0o755);
function bob(script) {
  let out;
  try { out = execFileSync(BOB, ['eval', '--json', '-'], { input: script, encoding: 'utf8', maxBuffer: 1e8 }); }
  catch (e) { out = e.stdout; }
  return JSON.parse(out);
}
function variants(def) {
  const base = {}, list = [{}];
  for (const q of def.params) {
    if (q.t === 'sel') q.opts.forEach(o => list.push({ [q.k]: o }));
    if (q.t === 'bool') list.push({ [q.k]: true }, { [q.k]: false });
    if (q.t === 'num') list.push({ [q.k]: q.min }, { [q.k]: q.max });
  }
  const s = def.params.filter(q => q.t === 'sel');
  if (s.length > 1) for (const a of s[0].opts) for (const b of s[1].opts) list.push({ [s[0].k]: a, [s[1].k]: b });
  for (const e of ['min', 'max']) list.push(Object.fromEntries(def.params.filter(q => q.t === 'num').map(q => [q.k, q[e]])));
  return list.map(p => ({ ...base, ...p }));
}
for (const def of CATALOG) test(`bob: ${def.name}`, () => {
  const bad = [];
  for (const p of variants(def)) {
    const it = normalizeItem({ type: def.id, p }, 1), r = bob(itemPipe(it)), tag = JSON.stringify(p);
    if (!r.ok) { bad.push(`${tag} ${r.error}`); continue; }
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const [k, q] of Object.entries(r.parts)) {
      if (!q.watertight) bad.push(`${tag} ${k} abierta`);
      q.bbox_min.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], q.bbox_max[i]); });
    }
    if (p.abrir) continue;
    const size = itemSize(it);
    size.forEach((s, i) => { const e = hi[i] - lo[i] - s; if (e > .05 || (e < -.05 && def.id !== 'planta')) // el follaje puede quedarse corto
      bad.push(`${tag} eje ${'xyz'[i]}: anuncia ${s.toFixed(3)}, mide ${(hi[i] - lo[i]).toFixed(3)}`); });
    if (Math.abs(lo[2]) > .004) bad.push(`${tag} base en z=${lo[2]}`);
  }
  assert.deepEqual(bad, []);
});
for (const [name, raw] of Object.entries(PRESETS)) test(`habitación: ${name}`, () => {
  const p = normalizeProject(raw);
  assert.equal(p.items.length, raw.items.length);
  assert.deepEqual([...collisions(p.items)], [], 'muebles solapados');
  const r = bob(renderPipe(p, { at: [4, -5, 4], look: [0, 0, 1], fov: 40, inside: false, hide: ['s', 'e'] }));
  assert.ok(r.ok, r.error);
});
test('un proyecto dañado no rompe nada', () => {
  const p = normalizeProject({ room: { w: 'x', wall: '"; load("x")', openings: [{ wall: '__proto__' }, null] }, items: [null, { type: 'constructor' }, { type: 'mesa', p: { w: 1e9 }, m: { patas: { id: 'toString', color: 'red' } } }] });
  assert.equal(p.items.length, 1); assert.equal(p.items[0].p.w, 3); assert.equal(p.room.wall, '#e9e2d6'); assert.equal(p.items[0].m.patas.id, 'roble');
});
