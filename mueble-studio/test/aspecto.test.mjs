import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, surfaceOf, vestido } from '../web/js/materials.js';
import { normalizeItem } from '../web/js/catalog.js';
import { ASPECTOS, ponAspecto, tono, variante } from '../web/js/aspecto.js';
import { surface, TILE, FOTO, ponFoto } from '../web/js/superficies.js';
import { normalizeProject } from '../web/js/project.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { buildHouse } from '../web/js/house.js';
import { housePipe } from '../web/js/pipe.js';
import { existsSync, readFileSync } from 'node:fs';

test('el aspecto se guarda y uno desconocido vuelve al de siempre', () => {
  assert.ok(normalizeItem); const r = { rooms: [{ room: {}, items: [] }] };
  assert.equal(normalizeProject({ ...r, aspecto: 'Toon' }).aspecto, 'Toon'); for (const a of [undefined, 'x', 3]) assert.equal(normalizeProject({ ...r, aspecto: a }).aspecto, 'Ilustrado');
});
test('cada material tiene acabado en todos los aspectos', () => {
  for (const a of ASPECTOS) { ponAspecto(a); for (const m of MATERIALS) { const s = vestido({ id: m.id, color: m.color }), q = surfaceOf({ ...s, w: { e: 2, m: 1 } }); assert.match(s.color, /^#[0-9a-f]{6}$/); if (q) assert.ok(TILE[q.kind], `${a} ${m.id} ${q.kind}`); } } ponAspecto('Ilustrado'); assert.equal(tono('#7fa552'), '#7fa552'); assert.equal(variante('brick'), 'brick');
});
test('las superficies dibujadas y las de foto salen completas', () => {
  const S = 64, rgb = new Uint8ClampedArray(S * S * 4).map((_, i) => 60 + i * 37 % 140), nor = new Uint8ClampedArray(S * S * 4).map((_, i) => i % 4 === 2 ? 240 : 128);
  for (const k of Object.keys(TILE).filter(k => /^[fec]_/.test(k))) { if (k[0] === 'f') ponFoto(k, { S, rgb, nor, N: S }); for (const e of [0, 2]) { const r = surface({ kind: k, color: '#b5674a', e, m: e, rough: .8, metal: 0 }, S); let min = 255, max = 0; for (let i = 0; i < r.color.length; i += 4) { min = Math.min(min, r.color[i]); max = Math.max(max, r.color[i]); } assert.ok(max > 60, `${k} sale negro`); if (k[0] === 'c') assert.equal(r.normal, null); else if (e) assert.ok(r.normal); } }
  for (const [f] of Object.values(FOTO)) for (const n of ['', '_n']) assert.ok(existsSync(new URL(`../web/img/${f}${n}.webp`, import.meta.url)), f + n);
});
test('los remates van en toda casa entera, se pueden quitar y no salen en ruinas', () => {
  for (const e in EPOCAS) { const p = normalizeProject(generate({ estilo: e, semilla: 3 })), K = q => new Set(buildHouse(q).map(x => x.k)), con = K(p); if (EPOCAS[e].ruina) { assert.ok(!con.has('canalones') && !con.has('cumbrera'), e); continue; } assert.ok(con.has('cortinas') && con.has('bombillas') || e === 'Futurista', e); p.house.remates = false; const sin = K(p); for (const k of ['cortinas', 'canalones', 'cumbrera', 'recercados', 'dinteles', 'zocaloalto', 'bombillas']) assert.ok(!sin.has(k), `${e} ${k}`); }
  const p = normalizeProject(generate({ estilo: 'Casa roja del norte', semilla: 3 })); p.house.canalones = false; assert.ok(!buildHouse(p).some(q => q.k === 'canalones'));
});
test('los remates no asoman por dentro de la casa ni bajo tierra', () => {
  for (const e in EPOCAS) for (const s of [1, 2]) for (const q of buildHouse(normalizeProject(generate({ estilo: e, semilla: s })))) if (/canalones|recerc|dintel|zocaloalto|cumbrera/.test(q.k)) for (const o of q.solids) assert.ok(o.at.every(Number.isFinite) && o.at[2] > -.2, `${e} ${q.k}`);
});
test('el script de bob vale en todos los aspectos', () => {
  const p = normalizeProject(generate({ estilo: 'Medieval', semilla: 2 })); for (const a of ASPECTOS) { ponAspecto(a); assert.ok(!/NaN|undefined/.test(housePipe(p)), a); } ponAspecto('Ilustrado');
});
