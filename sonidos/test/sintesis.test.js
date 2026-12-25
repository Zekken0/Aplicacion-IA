import test from 'node:test';
import assert from 'node:assert/strict';
import { RECETAS, CATEGORIAS, genera } from '../sintesis/index.js';
import { codificaWav } from '../sintesis/wav.js';

test('las recetas tienen id único, categoría válida y cubren casi todas las categorías', () => {
  assert.equal(new Set(RECETAS.map((r) => r.id)).size, RECETAS.length);
  // La música sale de los paquetes, de Suno o de la IA; todo lo demás tiene síntesis.
  assert.deepEqual(new Set(RECETAS.map((r) => r.categoria)), new Set(CATEGORIAS.map((c) => c.id).filter((c) => c !== 'musica')));
});

for (const r of RECETAS) {
  test(`${r.id}: suena, sin saturar ni valores rotos`, () => {
    const extremos = [{}, ...[0, 100].map((v) => Object.fromEntries(r.params.map((p) => [p.id, v])))];
    for (const valores of extremos) {
      if (r.bucle) valores.duracion = 4;
      const s = genera(r.id, valores, 7);
      let pico = 0, suma = 0;
      for (const c of s.canales) for (const x of c) {
        if (!Number.isFinite(x)) assert.fail('muestra no finita');
        pico = Math.max(pico, Math.abs(x)); suma += x * x;
      }
      assert.ok(pico > 0.6 && pico < 0.95, `pico ${pico}`);
      assert.ok(Math.sqrt(suma / (s.canales.length * s.canales[0].length)) > 0.004, 'casi en silencio');
      assert.equal(s.canales.length, r.bucle ? 2 : 1);
      if (r.bucle) {
        assert.equal(s.canales[0].length, 4 * 44100);
        // El salto fin→principio no puede ser mayor que los saltos normales del propio sonido.
        for (const c of s.canales) {
          let max = 0;
          for (let i = 1; i < c.length; i++) max = Math.max(max, Math.abs(c[i] - c[i - 1]));
          assert.ok(Math.abs(c[0] - c.at(-1)) <= max, 'el bucle da un salto');
        }
      }
    }
  });
}

test('misma semilla, mismo sonido; otra semilla, otra variante', () => {
  const a = genera('paso-grava', {}, 1), b = genera('paso-grava', {}, 1), c = genera('paso-grava', {}, 2);
  assert.deepEqual(a.canales, b.canales);
  assert.notDeepEqual(a.canales, c.canales);
});

test('todas las recetas dan variantes distintas', () => {
  for (const r of RECETAS) {
    const [a, b] = [1, 2].map((s) => genera(r.id, r.bucle ? { duracion: 4 } : {}, s).canales[0]);
    assert.ok(a.length !== b.length || a.some((x, i) => x !== b[i]), r.id);
  }
});

test('tono, brillo y eco funcionan', () => {
  const base = genera('gota', {}, 3).canales[0].length;
  assert.ok(genera('gota', { eco: 80 }, 3).canales[0].length > base * 2);
  assert.ok(genera('gota', { tono: 12 }, 3).canales[0].length < base);
  assert.equal(genera('lluvia', { tono: -7, duracion: 5, eco: 50, brillo: -60 }, 3).canales[0].length, 5 * 44100);
});

test('el WAV tiene cabecera y tamaños correctos', () => {
  const v = new DataView(codificaWav([new Float32Array(100), new Float32Array(100)], 44100, true));
  assert.equal(v.byteLength, 44 + 400 + 68);
  assert.equal(v.getUint32(4, true), v.byteLength - 8);
  assert.equal(v.getUint16(22, true), 2);
  assert.equal(v.getUint32(40, true), 400);
  assert.equal(v.getUint32(44 + 400 + 56, true), 99);
});
