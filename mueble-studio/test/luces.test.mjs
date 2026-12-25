import test from 'node:test';
import assert from 'node:assert/strict';
import { DEF, CATALOG, normalizeItem, buildItem } from '../web/js/catalog.js';
import { alumbran, encendido, focos, pon, porLuz, seEnciende } from '../web/js/luces.js';
import { juntar } from '../web/js/conjunto.js';
import { itemPipe, conLuces } from '../web/js/pipe.js';
import { conFundido } from '../web/js/suave.js';
import { generate } from '../web/js/generador.js';
import { normalizeProject } from '../web/js/project.js';

const it = (type, o = {}) => normalizeItem({ type, ...o }, 1), LUCES = Object.keys(DEF).filter(t => { try { return seEnciende(it(t)); } catch { return false; } });
test('no hay dos objetos con el mismo nombre interno', () => { const v = CATALOG.map(d => d.id); assert.deepEqual(v.filter((x, i) => v.indexOf(x) !== i), []); });
test('todo lo que se enciende tiene su parte que brilla', () => {
  assert.ok(LUCES.length > 20, `${LUCES.length}`); for (const t of LUCES) { const L = Object.values(buildItem(it(t))).flat().filter(s => s.lz); assert.ok(L.length, t); for (const s of L) assert.ok(s.lz.p.every(Number.isFinite) && /^#[0-9a-f]{6}$/i.test(s.lz.c), t); }
});
test('todo lo que brillaba en el catálogo se puede apagar', () => { for (const t in DEF) if (DEF[t].light) assert.ok(LUCES.includes(t), t); });
test('las pantallas vienen apagadas y las lámparas encendidas; solo se guarda lo que cambia', () => {
  assert.equal(encendido(it('televisor')), false); assert.equal(encendido(it('lampara')), true); assert.ok(!('on' in it('lampara', { on: true }))); assert.equal(it('lampara', { on: false }).on, false); assert.ok(!('on' in it('silla', { on: true })));
  assert.equal(encendido(pon(it('televisor'), true)), true); assert.ok(!('on' in pon(it('televisor', { on: true }), false)));
});
test('apagado no alumbra, y el fuego apagado no se dibuja', () => {
  assert.equal(alumbran([it('chimenea', { on: false })], DEF).length, 0); assert.equal(alumbran([it('chimenea')], DEF).length, 1); assert.match(itemPipe(it('chimenea')), /_fuego = /); assert.ok(!/_fuego = /.test(itemPipe(it('chimenea', { on: false })))); assert.match(itemPipe(it('televisor', { on: true })), /emission=1\.6/); assert.ok(!/emissive/.test(itemPipe(it('lampara', { on: false }))));
});
test('el punto de luz gira y se mueve con el objeto, también dentro de un conjunto', () => {
  const [q] = focos(it('televisor', { x: 2, y: 1, z: .5, rot: 90 }), DEF); assert.ok(q.x > 2.2 && Math.abs(q.y - 1) < 1e-9 && q.z > .5, JSON.stringify(q));
  const c = juntar([it('lampara', { x: 1 }), it('lampara', { x: -1, on: false })], 'dos'); assert.equal(focos(c, DEF).length, 2); assert.equal(alumbran([c], DEF).length, 1); assert.ok(encendido(c)); assert.ok(!encendido(pon(c, false)));
  const L = Object.values(buildItem(c)).flat().filter(s => s.lz); assert.equal(porLuz(L).length, 2); for (const s of L) assert.match(s.lz.c, /^#/); assert.ok(L.some(s => Math.abs(s.lz.p[0] - 1) < .01) && L.some(s => Math.abs(s.lz.p[0] + 1) < .01));
});
test('la escena de Godot lleva las luces con su color y su sonido', () => {
  const t = conFundido('', 'x', 3, [{ nombre: 'Luz_001', luz: 'fuego', color: '#ff9d50', fuerza: 1, alcance: 4.5, eje: [0, 1, 0], grados: 0, grupo: 0, abierta: true, sonido: 'fuego' }])['x_juego.tscn'];
  assert.match(t, /"color": Color\(1\.000, 0\.616, 0\.314, 1\)/); assert.match(t, /sonidos\/fuego_sigue\.ogg/); assert.match(t, /"abierta": true/);
});
test('las casas generadas tienen luz en cada habitación, y el farol se guarda', () => {
  for (const estilo of ['Medieval', 'Rústico', 'Moderno', 'Futurista', 'Cabaña en A']) for (const r of generate({ estilo, semilla: 4 }).rooms) assert.ok(alumbran(r.items, DEF).length, `${estilo}: ${r.name}`);
  const p = generate({ estilo: 'Moderno', semilla: 2 }); p.house.farol = false; assert.equal(normalizeProject(p).house.farol, false); assert.ok(conLuces({ items: [] })); assert.ok(!conLuces({ items: [it('lampara', { on: false })] })); assert.ok(conLuces({ items: [it('televisor')] }));
});
