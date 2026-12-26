import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CATALOG, DEF, normalizeItem, buildItem, itemSize } from '../web/js/catalog.js';
import { FORMAS, OBRAS, VESTIR, accesos, choques, guardas, plan, peldanos } from '../web/js/escaleras.js';
import { MATERIAL } from '../web/js/materials.js';
import { MODELOS, triangulos } from '../web/js/objetos.js';
import { OBRAS as CUADROS } from '../web/js/arte.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { levels, voids } from '../web/js/house.js';
import { transitable } from '../web/js/paso.js';
import { collisions } from '../web/js/room.js';
import { ambiente } from '../web/js/ambiente.js';
import { conFundido } from '../web/js/suave.js';
import { surface } from '../web/js/superficies.js';

const it = p => normalizeItem({ type: 'escaleracasa', p }, 1);
test('todas las formas llegan justo arriba, con la salida abierta y sin pasar de 42 grados', () => {
  for (const forma of FORMAS) for (const h of [2.45, 2.85, 3.65, 4.25]) for (const sentido of ['Normal', 'Al revés']) {
    const q = it({ forma, h, sentido, w: .8 }), P = plan(q.p), tag = `${forma} ${h} ${sentido}`; assert.ok(Math.abs(Math.max(...P.P.map(t => t.z)) - h) < 1e-6, tag); assert.ok(P.S.length && accesos(q.p).arriba.length === P.S.length, tag);
    const S = P.S.reduce((s, [a, b, c, d]) => s + Math.hypot(c - a, d - b), 0), G = guardas(q.p).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0); assert.ok(S > .6 && G > S, tag);
    for (const [[a], [b]] of P.R) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > .05) assert.ok(Math.atan2(b[2] - a[2], l) * 57.3 < 42.5, `${tag} ${Math.atan2(b[2] - a[2], l) * 57.3}`); }
    for (const s of choques(q.p)) for (const v of (s.skin || s.pts && [s.pts] || []).flat()) assert.ok(v.every(Number.isFinite), tag); assert.equal(P.n, peldanos(h));
  }
});
test('la de caracol acaba en un rellano que da al hueco abierto', () => { const q = it({ forma: 'Caracol', h: 2.85 }), P = plan(q.p), r = P.P.at(-1), x0 = -q.p.w; assert.ok(r.plano && r.pts.some(v => Math.abs(v[0] - x0) < 1e-6 && Math.abs(v[1] - x0) < 1e-6)); assert.ok(q.p.w >= 1.15); });
test('cada estilo tiene sus materiales', () => { for (const o of OBRAS) for (const [id] of Object.values(VESTIR[o])) assert.ok(MATERIAL[id], `${o} ${id}`); });
test('las casas de varias plantas: escalera en cada una, y se llega andando a todas partes', () => {
  const F = new Set(); for (const estilo in EPOCAS) for (const [tam, plantas, semilla] of [['Mediana', 2, 1], ['Grande', 2, 2], ['Pequeña', 3, 3], ['Grande', 3, 5]]) { const p = generate({ estilo, tam, plantas, semilla }), t = `${estilo} ${tam} ${plantas} ${semilla}`; for (let l = 0; l < levels(p) - 1; l++) assert.ok(voids(p, l).length, t); for (const r of p.rooms) { assert.ok(transitable(p, r), `${t} ${r.name}`); assert.equal(collisions(r.items).size, 0, t); for (const i of r.items) if (DEF[i.type].stair) F.add(i.p.forma); } } assert.ok(F.size >= 4, [...F].join());
});
test('los objetos escaneados traen su malla en tres niveles y todas sus texturas', () => {
  for (const d of CATALOG.filter(d => d.escaneo)) { const q = normalizeItem({ type: d.id }, 1), g = buildItem(q), S = itemSize(q); for (const [k, L] of Object.entries(g)) for (const s of L.filter(s => s.t === 'malla3')) { if (!/_(cristal|luz)$/.test(s.foto)) for (const f of ['', '_n', '_m']) assert.ok(existsSync(new URL(`../web/objetos/${s.foto}${f}.webp`, import.meta.url)), s.foto + f); for (const l of [0, 1, 2]) { const t = triangulos(s.id, s.parte, l); assert.ok(t.pos.length && t.pos.every(Number.isFinite)); } } assert.ok(S.every(v => v > 0)); assert.ok(d.slots.every(s => s.label), `${d.id}: todo se puede personalizar`); }
  assert.ok(CATALOG.filter(d => d.escaneo).length >= 35); for (const k in MODELOS) for (let i = 1; i < 3; i++) assert.ok(MODELOS[k].niveles[i].p.reduce((s, p) => s + p[2], 0) <= MODELOS[k].niveles[i - 1].p.reduce((s, p) => s + p[2], 0));
});
test('cuadros: cada obra, o una imagen propia, cae dentro de su casilla', () => {
  for (const [i, o] of CUADROS.entries()) { const q = buildItem(normalizeItem({ type: 'lienzo', p: { obra: o[0] } }, 1)).obra[0]; for (const [u, v] of q.uv.flat()) { assert.ok(u >= (i % 4) / 4 && u <= (i % 4 + 1) / 4, o[0]); assert.ok(v <= 1 - Math.floor(i / 4) / 4 && v >= 1 - (Math.floor(i / 4) + 1) / 4, o[0]); } }
  const g = DEF.pintura.build({ ...normalizeItem({ type: 'pintura' }, 1).p }, { ar: 2 }); assert.ok(g.imagen && !g.obra && g.imagen[0].uv.flat().every(v => v.every(x => x >= 0 && x <= 1)));
});
test('ambiente de Godot y ruido en la escena', () => {
  for (const a of ['Ilustrado', 'Realista', 'Estilizado', 'Toon', 'Cartoon']) for (const h of [0, 7, 15, 20]) { const t = ambiente(a, h); assert.ok(!/NaN|undefined/.test(t)); assert.match(t, /light_angular_distance = [\d.]+/); assert.match(t, /ssao_enabled = (true|false)/); }
  const t = conFundido('', 'x', 3, [], null, [.4, .3]); assert.match(t['x_juego.tscn'], /variacion = Vector2\(0\.4, 0\.3\)/); assert.match(t['cambio_suave.gd'], /AO = texture\(mapa_ao/);
});
test('todas las superficies llevan rugosidad y oclusión si se piden', () => { for (const kind of ['wood', 'brick', 'e_wood', 'plaster', 'fabric']) { const r = surface({ kind, color: '#a08060', e: 0, m: 0, rough: .6, metal: 0, det: true }, 64); assert.ok(r.orm); let lo = 255, hi = 0; for (let i = 1; i < r.orm.length; i += 4) { lo = Math.min(lo, r.orm[i]); hi = Math.max(hi, r.orm[i]); } assert.ok(hi - lo > 8, `${kind}: el brillo varía`); } });
test('el paseo empieza fuera, delante de la puerta y mirándola, o dentro de la habitación pedida', async () => {
  const { llegada } = await import('../web/js/paso.js'), { rect, base } = await import('../web/js/house.js');
  for (const estilo in EPOCAS) for (const semilla of [1, 6]) { const p = generate({ estilo, semilla, plantas: 2 }), q = llegada(p), t = `${estilo} ${semilla}`, en = (r, a) => { const [x0, y0, x1, y1] = rect(r); return a.x > x0 && a.x < x1 && a.y > y0 && a.y < y1; };
    assert.ok([q.x, q.y, q.z, q.rumbo].every(Number.isFinite), t); assert.ok(!p.rooms.some(r => !r.level && en(r, q)), t); const mas = { x: q.x - Math.sin(q.rumbo) * 4.2, y: q.y + Math.cos(q.rumbo) * 4.2 }; assert.ok(p.rooms.some(r => !r.level && en(r, mas)), `${t}: mira a la casa`);
    for (const r of p.rooms) { const a = llegada(p, r); assert.ok(en(r, a) && Math.abs(a.z - base(p, r.level)) < .2, `${t} ${r.name}`); } }
});
