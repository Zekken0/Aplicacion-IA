import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Biblioteca, nombreArchivo } from '../main/biblioteca.js';
import { generaIA } from '../main/ia.js';
import { codificaWav } from '../sintesis/wav.js';

const wav = codificaWav([new Float32Array(10)], 44100);
const datos = (nombre, categoria = 'pasos') => ({ nombre, categoria, origen: 'sintesis', receta: 'x', valores: {}, semilla: 1, duracion: 1 });
const nueva = async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forja-'));
  t.after(() => fs.rm(dir, { recursive: true }));
  return [await new Biblioteca(dir).abre(), dir];
};

test('nombres de archivo seguros', () => {
  assert.equal(nombreArchivo('Paso en Hierba ñandú 2!'), 'paso_en_hierba_nandu_2');
  assert.equal(nombreArchivo('../..'), 'sonido');
  assert.equal(nombreArchivo('CON'), 'con_');
});

test('agregar, editar, borrar y volver a abrir', async (t) => {
  const [b, dir] = await nueva(t);
  await Promise.all([b.agrega([{ datos: datos('uno'), wav }]), b.agrega([{ datos: datos('dos'), wav }])]);
  const uno = b.lista().find((s) => s.nombre === 'uno');
  await b.edita(uno.id, { nombre: 'nuevo', favorito: true, categoria: 'agua', id: 'pirata' });
  await b.borra([b.lista().find((s) => s.nombre === 'dos').id]);
  const otra = await new Biblioteca(dir).abre();
  assert.equal(otra.lista().length, 1);
  assert.deepEqual([otra.lista()[0].id, otra.lista()[0].nombre, otra.lista()[0].categoria, otra.lista()[0].favorito], [uno.id, 'nuevo', 'agua', true]);
  assert.deepEqual(await fs.readdir(path.join(dir, 'audio')), [uno.id + '.wav']);
});

test('rechaza datos malos sin romper la cola', async (t) => {
  const [b] = await nueva(t);
  await assert.rejects(b.agrega([{ datos: datos('x', '../fuera'), wav }]));
  await assert.rejects(b.agrega([{ datos: datos('x'), wav: new ArrayBuffer(8) }]));
  assert.throws(() => b.ruta('../../etc/passwd'));
  assert.equal((await b.agrega([{ datos: datos('ok'), wav }])).length, 1);
});

test('exporta por categorías y sin pisar nada', async (t) => {
  const [b, dir] = await nueva(t);
  await b.agrega([{ datos: datos('Paso'), wav }, { datos: datos('Paso'), wav }, { datos: datos('Gota', 'agua'), wav }]);
  const ids = b.lista().map((s) => s.id), out = path.join(dir, 'out');
  assert.equal(await b.exporta(ids, out), 3);
  assert.deepEqual((await fs.readdir(path.join(out, 'pasos'))).sort(), ['paso_01.wav', 'paso_02.wav']);
  await b.exporta(ids, out);
  assert.equal((await fs.readdir(path.join(out, 'pasos'))).length, 4);
});

test('un índice dañado se aparta, no se pierde', async (t) => {
  const [, dir] = await nueva(t);
  await fs.writeFile(path.join(dir, 'biblioteca.json'), '{roto');
  assert.equal((await new Biblioteca(dir).abre()).lista().length, 0);
  assert.ok((await fs.readdir(dir)).some((f) => f.includes('danado')));
});

test('la petición a la IA respeta los límites y traduce errores', async () => {
  let enviado;
  const ok = async (url, o) => { enviado = { url, ...o, body: JSON.parse(o.body) }; return new Response(new Uint8Array([1, 2])); };
  await generaIA({ clave: 'k', descripcion: ' pasos ', duracion: 99, bucle: true, fidelidad: 5 }, ok);
  assert.deepEqual(enviado.body, { text: 'pasos', loop: true, prompt_influence: 1, model_id: 'eleven_text_to_sound_v2', duration_seconds: 30 });
  assert.equal(enviado.headers['xi-api-key'], 'k');
  await generaIA({ clave: 'k', descripcion: 'x' }, ok);
  assert.ok(!('duration_seconds' in enviado.body));
  const falla = (st, detail) => async () => new Response(JSON.stringify({ detail }), { status: st });
  const p = { clave: 'k', descripcion: 'x' };
  await assert.rejects(generaIA(p, falla(401, { status: 'invalid_api_key' })), /rechazó la clave/);
  await assert.rejects(generaIA(p, falla(401, { status: 'quota_exceeded' })), /créditos/);
  await assert.rejects(generaIA(p, falla(401, { status: 'missing_permissions' })), /permiso/);
  await assert.rejects(generaIA(p, async () => { throw new TypeError('x'); }), /conexión/);
  await assert.rejects(generaIA({ descripcion: 'x' }, ok), /Falta la clave/);
});
