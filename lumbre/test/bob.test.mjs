import test from 'node:test';
import assert from 'node:assert/strict';
import { leeArchivos, forjar, soloMallas, versionBob } from '../electron/bob.mjs';
import { sacarGuion } from '../electron/ia.mjs';
import { GUION_EJEMPLO } from '../core/guion.js';

const programa = process.env.LUMBRE_BOB; // Ruta de Bob, para las pruebas que lo ejecutan.
const json = (glb) => JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));

test('saca el guion del bloque de código', () => {
  assert.equal(sacarGuion([{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'Aquí:\n```pipe\na = box(1)\n```\n' }]), 'a = box(1)');
  assert.equal(sacarGuion([{ type: 'text', text: 'a = box(1)' }]), 'a = box(1)');
});
test('detecta guiones que leen archivos', () => {
  for (const g of ['a = load("C:/x.stl")', 'a = box(1) | mat(texture="x.png")', 'a = box(1) | mat(bump_tex="x")', 'world(hdri="x")']) assert.ok(leeArchivos(g), g);
  assert.equal(leeArchivos(GUION_EJEMPLO), false);
  assert.equal(leeArchivos('# load de una textura\na = box(1) | mat(color="#ffaa00")'), false);
});
test('quita cámaras y luces del .glb sin romperlo', () => {
  let texto = Buffer.from(JSON.stringify({ scenes: [{ nodes: [0, 1, 2] }], nodes: [{ mesh: 0 }, { camera: 0 }, { extensions: { KHR_lights_punctual: { light: 0 } } }], cameras: [{}], extensions: { KHR_lights_punctual: {} }, extensionsUsed: ['KHR_lights_punctual'] }));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 32)]);
  const cab = Buffer.alloc(20); cab.write('glTF'); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(20 + texto.length + 8, 8); cab.writeUInt32LE(texto.length, 12); cab.write('JSON', 16);
  const r = soloMallas(Buffer.concat([cab, texto, Buffer.from('BINARIO!')])), j = json(r);
  assert.equal(r.readUInt32LE(8), r.length);
  assert.equal(r.subarray(-8).toString(), 'BINARIO!');
  assert.deepEqual([j.scenes[0].nodes, j.cameras, j.extensionsUsed], [[0], undefined, undefined]);
});
test('Bob forja el guion de ejemplo y explica los errores', { skip: !programa }, async () => {
  assert.match(await versionBob(programa), /^\d/);
  const r = await forjar(programa, GUION_EJEMPLO);
  assert.equal(r.error, undefined);
  assert.equal(json(r.glb).scenes[0].nodes.length, Object.keys(r.partes).length);
  assert.match((await forjar(programa, 'a = bxo(1)')).error, /bxo/);
});
