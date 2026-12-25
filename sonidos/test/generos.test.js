import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { CATEGORIAS, RECETAS } from '../sintesis/index.js';
import { GENEROS, NECESIDADES, cubre } from '../sintesis/generos.js';

const raiz = new URL('../paquetes/', import.meta.url);
const paquetes = JSON.parse(readFileSync(new URL('indice.json', raiz), 'utf8'));
const sonidos = paquetes.flatMap((p) => p.sonidos);

test('géneros y necesidades se refieren a cosas que existen', () => {
  for (const g of GENEROS) for (const k of g.necesidades) assert.ok(NECESIDADES[k], `${g.id}: ${k}`);
  const usadas = new Set(GENEROS.flatMap((g) => g.necesidades));
  for (const [k, n] of Object.entries(NECESIDADES)) {
    assert.ok(usadas.has(k), `${k} no la usa ningún género`);
    assert.ok(CATEGORIAS.some((c) => c.id === n.cat), k);
    for (const r of n.recetas) assert.ok(RECETAS.some((x) => x.id === r), `${k}: receta ${r}`);
    if (n.patron) assert.ok(sonidos.some((s) => cubre(s, k)), `${k}: ningún sonido de paquete coincide`);
  }
});

test('cada paquete es CC0, tiene autor y enlace, y sus archivos están', () => {
  for (const p of paquetes) {
    assert.equal(p.licencia, 'CC0 1.0');
    assert.ok(p.autor && p.url.startsWith('https://opengameart.org/content/'));
    assert.ok(existsSync(new URL(p.id + '/', raiz)));
    assert.deepEqual(readdirSync(new URL(p.id + '/', raiz)).sort(), p.sonidos.map((s) => s.archivo).sort());
    for (const s of p.sonidos) assert.ok(s.nombre && CATEGORIAS.some((c) => c.id === s.categoria) && s.duracion > 0);
  }
});
