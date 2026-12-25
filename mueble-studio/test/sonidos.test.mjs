import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { SUENAN, audios, sonido } from '../web/js/sonidos.js';
import { DEF, normalizeItem, buildItem } from '../web/js/catalog.js';
import { gate } from '../web/js/exterior.js';
import { conFundido } from '../web/js/suave.js';
import { generate } from '../web/js/generador.js';

const suena = (type, p) => new Set(Object.values(buildItem(normalizeItem({ type, p }, 1))).flat().filter(s => s.mv).map(s => s.mv.s));

test('cada sonido tiene sus dos audios, y pesan poco', () => {
  let total = 0; for (const n of audios(SUENAN.map(s => ({ sonido: s })))) { const f = new URL(`../web/audio/${n}.ogg`, import.meta.url); assert.ok(existsSync(f), n); total += statSync(f).size; } assert.ok(total < 400e3, `${total}`);
});
test('todo lo que se abre en el catálogo sabe cómo suena', () => {
  let n = 0; for (const type in DEF) { let S; try { S = suena(type); } catch { continue; } for (const s of S) { assert.ok(SUENAN.includes(s), `${type}: ${s}`); n++; } } assert.ok(n > 30, `${n}`);
});
test('cada cosa suena a lo que es', () => {
  for (const [t, s] of [['nevera', 'nevera'], ['cocina', 'electro'], ['comoda', 'cajon'], ['cofre', 'tapa'], ['aparador', 'armario'], ['ducha', 'corredera'], ['camanido', 'cajon'], ['camaabatible', 'tapa'], ['mpuerta', 'puerta'], ['cpuerta', 'porton'], ['portonera', null]]) if (s) assert.deepEqual([...suena(t)], [s], t);
  assert.deepEqual([...suena('cpuerta', { hoja: 'Rastrillo' })], ['rastrillo']); for (const { mv } of gate('Portón', 3, 1.5).cuerpo) assert.equal(mv.s, 'verja');
  assert.equal(sonido({ e: [0, 0, 1], paso: true }), 'puerta'); assert.equal(sonido({ e: [1, 0, 0], paso: true }), 'verja'); assert.equal(sonido({ d: [1, 0, 0] }), 'corredera'); assert.equal(sonido({ e: [0, 0, 1] }), 'ventana');
});
test('la escena de Godot enlaza solo los audios que usa', () => {
  const h = [{ nombre: 'Abre_001', eje: [0, 1, 0], grados: 90, grupo: 0, sonido: 'nevera' }], t = conFundido('', 'x', 3, h)['x_juego.tscn'];
  assert.match(t, /path="sonidos\/nevera_abrir\.ogg"/); assert.match(t, /"nevera_cerrar": ExtResource\("nevera_cerrar"\)/); assert.ok(!t.includes('puerta_abrir')); assert.ok(!conFundido('', 'x', 3, [])['x_juego.tscn'].includes('sonidos'));
});
test('las casas generadas varían las camas', () => {
  const v = new Set(); for (const estilo of ['Rústico', 'Moderno']) for (let s = 1; s < 8; s++) for (const r of generate({ estilo, semilla: s }).rooms) for (const i of r.items) if (/^cama/.test(i.type)) v.add(i.type); assert.ok(v.size > 6, [...v].join());
});
test('cama: todas las combinaciones de cabecero, pies, apoyo y ropa', () => {
  const P = k => DEF.cama.params.find(q => q.k === k).opts;
  for (const cabecero of P('cabecero')) for (const piecero of P('piecero')) for (const pie of P('pie')) for (const ropa of P('ropa')) for (const [colchon, h, base] of [[.8, .6, .2], [1.5, 1.1, .32], [2, 1.6, .5]]) assert.ok(!/[[,]null/.test(JSON.stringify(Object.values(buildItem(normalizeItem({ type: 'cama', p: { cabecero, piecero, pie, ropa, colchon, h, base } }, 1))))), [cabecero, piecero, pie, ropa].join());
});
