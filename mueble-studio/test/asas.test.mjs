import test from 'node:test';
import assert from 'node:assert/strict';
import { SUENAN } from '../web/js/sonidos.js';
import { asa, apunta, NOMBRES } from '../web/js/asas.js';
import { guionAbrir, piezasGodot } from '../web/js/abribles.js';

const caja = (x0, y0, z0, x1, y1, z1) => [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].flatMap(z => [x, y, z])));
const cerca = (a, b, e = .02) => a.every((v, i) => Math.abs(v - b[i]) < e);
test('puerta: la perilla está en el lado contrario a la bisagra, aunque el herraje incluya las bisagras', () => {
  const [a, b] = asa([{ n: 'hojas_0', P: caja(0, 0, -.02, .9, 2.05, .02) }, { n: 'herrajes', P: [...caja(-.01, .2, -.03, .02, .3, .03), ...caja(.78, 1, -.07, .86, 1.03, .07)] }], { e: [0, 1, 0], paso: true }); assert.ok(cerca(a, [.825, 1.015, 0], .04), a); assert.deepEqual(a, b);
});
test('sin tirador: el borde libre, y en una puerta alta a la altura de la mano', () => {
  const [a] = asa([{ n: 'hoja', P: caja(0, 0, -.02, .9, 2.05, .02) }], { e: [0, 1, 0], paso: true }); assert.ok(a[0] > .8 && Math.abs(a[1] - 1.02) < .01, a);
  const [t] = asa([{ n: 'tapa', P: caja(-.3, 0, 0, .3, .04, .4) }], { e: [1, 0, 0] }); assert.ok(Math.abs(t[0]) < .01 && t[2] > .33, t);
});
test('cajón: el tirador si lo hay; un tirador largo se agarra por cualquier parte', () => {
  const [a, b] = asa([{ n: 'frentes', P: caja(-.4, 0, .38, .4, .2, .4) }, { n: 'tiradores', P: caja(-.15, .09, .4, .15, .11, .43) }], { d: [0, 0, .4] }); assert.ok(cerca(a, [-.12, .1, .415]) && cerca(b, [.12, .1, .415]));
  const [c] = asa([{ n: 'cuerpo', P: caja(-.4, 0, 0, .4, .2, .4) }], { d: [0, 0, .4] }); assert.ok(c[2] > .38 && Math.abs(c[1] - .1) < .01);
});
test('apuntar: vale el rayo, no la cercanía', () => { const seg = [[0, 1, -1], [0, 1, -1]]; assert.ok(apunta([0, 1, 0], [0, 0, -1], seg)[0] < 1e-9); assert.ok(apunta([0, 1, 0], [Math.sin(.4), 0, -Math.cos(.4)], seg)[0] > .3); assert.equal(apunta([0, 1, 0], [0, 0, 1], seg)[0], Infinity); });
test('Godot: hay que mantener la tecla sobre la perilla y cada pieza lleva la suya', () => {
  assert.match(guionAbrir, /var espera := 0\.6/); assert.match(guionAbrir, /ProgressBar/); assert.ok(!/undefined|\$\{|_unhandled_key_input/.test(guionAbrir)); for (const s of SUENAN) if (!['luz', 'fuego'].includes(s)) assert.ok(NOMBRES[s] && guionAbrir.includes(`"${s}": "${NOMBRES[s]}"`), s);
  assert.match(piezasGodot([{ nombre: 'Abre_001', eje: [0, 1, 0], grados: 90, salto: null, grupo: 0, sonido: 'puerta', asa: [[.8, 1, 0], [.8, 1, 0]] }]), /"asa": PackedVector3Array\(0\.8, 1, 0, 0\.8, 1, 0\)/);
});
