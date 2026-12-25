import test from 'node:test';
import assert from 'node:assert/strict';
import '../web/js/catalog.js';
import { generate } from '../web/js/generador.js';
import { rect } from '../web/js/house.js';
import { cerrada, conFoto, datosGodot, guionCerca, marco, vanos } from '../web/js/cerca.js';
import { compartir, importa } from '../web/js/compartidas.js';
import { conFundido } from '../web/js/suave.js';

const casa = (estilo, semilla = 4) => { const p = generate({ estilo, semilla }); return [p, vanos(p, p.rooms, [0, 0])]; };
test('todas las habitaciones se alcanzan desde la calle por algún hueco', () => {
  for (const estilo of ['Medieval', 'Rústico', 'Moderno', 'Futurista', 'Cabaña en A', 'Casa roja del norte']) for (const s of [2, 5]) {
    const [p, V] = casa(estilo, s); if (!cerrada(p)) continue; const ve = new Set([-1]); for (let i = 0; i < 9; i++) for (const v of V) if (ve.has(v.a) || ve.has(v.b)) ve.add(v.a).add(v.b);
    assert.equal(ve.size, p.rooms.length + 1, `${estilo} ${s}`); assert.ok(V.every(v => v.puntos.length === 4 && v.puntos.flat().every(Number.isFinite) && v.a >= 0));
  }
});
test('el sentido de cada hueco va de una habitación a la otra', () => {
  const [p, V] = casa('Moderno'); for (const v of V.filter(v => v.o)) { const [x0, y0, x1, y1] = rect(p.rooms[v.a]), c = v.puntos.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[2] / 4], [0, 0]); assert.ok((c[0] - (x0 + x1) / 2) * v.n[0] + (c[1] + (y0 + y1) / 2) * v.n[2] > 0); }
  assert.ok(V.some(v => v.tapa) && V.some(v => !v.tapa)); assert.ok(V.filter(v => v.o?.kind === 'ventana').every(v => !v.tapa));
});
test('las fotos van en los huecos que dan a la calle, miran hacia fuera y miden lo que el hueco', () => {
  const [, V] = casa('Rústico'), F = conFoto(V); assert.ok(F.length > 3); for (const v of F) { assert.equal(v.b, -1); const m = marco(v, [0, 0]), [a, b, , d] = m.esquinas, u = b.map((q, i) => q - a[i]), w = a.map((q, i) => q - d[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; assert.ok(n[0] * m.n[0] + n[2] * m.n[2] > 0); assert.ok(Math.abs(Math.hypot(...u) - v.o.w + .04) < .01); }
});
test('una casa en ruinas no recorta por huecos', () => { const p = generate({ estilo: 'Moderno', semilla: 2 }); p.house.roof.tipo = 'Sin tejado'; assert.deepEqual(vanos(p, p.rooms, [0, 0]), []); });
test('la escena solo trae puesta la versión lejana; lo demás, por su nombre', () => {
  const c = { caja: [0, 0, 0, 1, 1, 1], niveles: ['X_LOD0.glb', 'X_LOD1.glb'], salas: [{ escena: 'interior/Sala_juego.tscn', sitio: [1, 0, 2], caja: [0, 0, 0, 1, 1, 1], luz: true }], vanos: [], fotos: { archivo: 'X_ventanas.jpg', marcos: [{ sala: 0, esquinas: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]] }], cols: 1, filas: 1 } }, F = conFundido('', 'X', 3, [], c), t = F['X_juego.tscn'];
  assert.deepEqual([...t.matchAll(/type="PackedScene" path="([^"]+)"/g)].map(m => m[1]), ['X_LOD2.glb']); assert.ok(t.includes('[node name="Carga"') && t.includes('"interior/Sala_juego.tscn"') && t.includes('path="X_ventanas.jpg"')); assert.ok(F['carga_cerca.gd'] === guionCerca && !/undefined|NaN/.test(t)); assert.ok(!/undefined|\$\{/.test(guionCerca)); assert.ok(datosGodot({ ...c, fotos: null, abierta: true }).includes('distancia_interior'));
});
test('las texturas salen del GLB sin tocar la geometría y sin repetirse', async () => {
  const img = new Uint8Array(40), geo = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]); img.set([0x89, 0x50]); new DataView(img.buffer).setUint32(16, 512);
  const J = { asset: { version: '2.0' }, images: [{ bufferView: 0, mimeType: 'image/png' }, { bufferView: 1, mimeType: 'image/png' }], textures: [{ source: 0 }, { source: 1 }], materials: [{ normalTexture: { index: 1 } }], accessors: [{ bufferView: 2 }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 40 }, { buffer: 0, byteOffset: 40, byteLength: 40 }, { buffer: 0, byteOffset: 80, byteLength: 8 }], buffers: [{ byteLength: 88 }] };
  let j = JSON.stringify(J); j += ' '.repeat(-j.length & 3); const g = new Blob([new Uint32Array([0x46546c67, 2, 28 + j.length + 88, j.length, 0x4e4f534a]), j, new Uint32Array([88, 0x004e4942]), img, img, geo]), F = new Map(), b = new Uint8Array(await (await compartir(g, '../texturas/', (n, c) => F.set(n, c))).arrayBuffer()), D = new DataView(b.buffer), n = D.getUint32(12, true), K = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)));
  assert.equal(D.getUint32(8, true), b.length); assert.deepEqual([...b.subarray(28 + n)], [...geo]); assert.equal(K.accessors[0].bufferView, 0); assert.ok(K.images.every(i => i.uri.startsWith('../texturas/') && !('bufferView' in i))); assert.equal(F.size, 4); assert.match(K.images[1].uri, /relieve_/); assert.match(await F.get(K.images[1].uri.slice(12) + '.import').text(), /normal_map=1/); assert.match(importa(true, false), /compress\/mode=2/); assert.match(importa(false, false), /compress\/mode=0/);
});
