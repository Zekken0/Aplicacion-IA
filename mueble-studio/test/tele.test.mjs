import test from 'node:test';
import assert from 'node:assert/strict';
import { direccion, normalizaTele, pega, TELES } from '../web/js/tele.js';
import { DEF, normalizeItem, buildItem } from '../web/js/catalog.js';
import { piezasGodot } from '../web/js/abribles.js';
import { conFundido } from '../web/js/suave.js';
import { guionTele } from '../web/js/telegodot.js';

const V = 'v0123456789abcdef01234567';
test('solo valen direcciones web de verdad', () => {
  assert.equal(direccion('youtube.com/watch?v=abc'), 'https://youtube.com/watch?v=abc'); assert.equal(direccion('https://www.youtube.com/embed/aqz-KE-bpKQ?autoplay=1'), 'https://www.youtube.com/watch?v=aqz-KE-bpKQ');
  for (const t of ['', 'hola', 'javascript:alert(1)', 'file:///c:/x', 'https://a b.com', 'https://yo:clave@web.com', 'x'.repeat(2000)]) assert.equal(direccion(t), null, t); assert.ok(!/["\\]/.test(direccion('https://web.com/a"b\\c')));
});
test('avisa de lo que no se verá', () => { assert.match(pega('https://www.netflix.com/title/1'), /protege/); assert.match(pega('https://web.com/a.mp4'), /MP4/); assert.equal(pega('https://web.com/a.webm'), ''); });
test('un proyecto dañado no cuela nada raro', () => { for (const tv of [null, 3, {}, { video: '../../x' }, { web: 'javascript:1' }, { video: V.toUpperCase() }]) assert.equal(normalizaTele(tv), null); assert.deepEqual(normalizaTele({ video: V, nombre: 'a"\\<b>', bucle: false, x: 1 }), { video: V, nombre: 'ab', bucle: false }); assert.equal(normalizeItem({ type: 'silla', tv: { web: 'https://a.com' } }, 1).tv, undefined); });
test('las pantallas saben lo que ponen', () => { for (const type of TELES) { assert.ok(DEF[type], type); const it = normalizeItem({ type, tv: { web: 'https://a.com' } }, 1); assert.equal(buildItem(it).pantalla[0].lz.tv.web, 'https://a.com/', type); assert.deepEqual(normalizeItem(JSON.parse(JSON.stringify(it)), 1).tv, it.tv); } });
test('el paquete de Godot lleva el guion solo si hace falta', () => {
  const q = { nombre: 'Luz_001', luz: 'pantalla', color: '#8fb8ff', fuerza: .3, alcance: 3, eje: [0, 1, 0], grados: 0, salto: null, grupo: 0, sonido: 'luz' }, tv = { video: V, nombre: 'x', bucle: false };
  assert.ok(!conFundido('', 'a', 3, [q])['tele.gd']); assert.ok(conFundido('', 'a', 3, [{ ...q, tv }])['tele.gd']); assert.match(piezasGodot([{ ...q, tv }]), new RegExp(`"cinta": "videos/${V}.tres", "bucle": false`)); assert.match(piezasGodot([{ ...q, tv: { web: 'https://a.com/' } }]), /"web": "https:\/\/a.com\/", "bucle": true/); assert.ok(!/`|\$\{/.test(guionTele));
});
