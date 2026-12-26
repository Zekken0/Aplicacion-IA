import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeItem, buildItem } from '../web/js/catalog.js';
import { generate } from '../web/js/generador.js';
import { esInterruptor, lamparasDe, algunaEncendida, ponInterruptores } from '../web/js/interruptores.js';
import { vaConInterruptor } from '../web/js/luces.js';
import { collisions } from '../web/js/room.js';

test('los tres modelos tienen una tecla que se mueve y manda', () => {
  for (const [tipo, n] of [['Moderno', 1], ['Doble', 2], ['Clásico', 1]]) { const g = buildItem(normalizeItem({ type: 'interruptor', p: { tipo } }, 1)); assert.equal(g.tecla.length, n, tipo); assert.ok(g.tecla.every(s => s.mv.manda), tipo); }
});
test('maneja las lámparas de su habitación, no las de otra ni el fuego o la tele', () => {
  const p = generate({ estilo: 'Moderno', semilla: 3 }), r = p.rooms.find(r => r.items.some(esInterruptor)), it = r.items.find(esInterruptor), L = lamparasDe(p, it);
  assert.ok(L.length && algunaEncendida(L)); assert.ok(L.every(i => r.items.includes(i)));
  for (const t of ['chimenea', 'televisor', 'brasero']) assert.ok(!vaConInterruptor(normalizeItem({ type: t }, 1)), t);
});
test('las casas generadas llevan uno por habitación con lámparas, a mano y sin chocar', () => {
  let con = 0, sin = 0; for (const estilo of ['Moderno', 'Rústico', 'Casa de campo blanca', 'Futurista']) for (const semilla of [1, 2, 3]) for (const r of generate({ estilo, semilla }).rooms) {
    if (!r.items.some(vaConInterruptor)) continue; const L = r.items.filter(esInterruptor); if (!L.length) { sin++; continue; } con++; assert.equal(L.length, 1); assert.ok(Math.abs(L[0].z - 1.1) < .01); assert.ok(!collisions(r.items).has(L[0].id), `${estilo} ${semilla} ${r.name}`);
  }
  assert.ok(sin / (con + sin) < .1, `${sin} de ${con + sin}`);
});
test('ponerlos otra vez no repite ninguno', () => { const p = generate({ estilo: 'Moderno', semilla: 1 }), n = p.rooms.flatMap(r => r.items).filter(esInterruptor).length; let id = 9000; ponInterruptores(p, () => id++); assert.equal(p.rooms.flatMap(r => r.items).filter(esInterruptor).length, n); });
