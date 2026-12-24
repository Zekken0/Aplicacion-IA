// Puertas y ventanas sueltas, piscinas vacías, estilos de montaña y tarjetas de la pantalla de inicio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEF, CARDS, normalizeItem, buildItem } from '../web/js/catalog.js';
import { STYLES, modelos } from '../web/js/huecos.js';
import { itemPipe, housePipe } from '../web/js/pipe.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { normalizeProject } from '../web/js/project.js';
import { PORTADAS, GRUPOS } from '../web/js/portadas.js';
import { sueltas } from '../web/js/castillo.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url));
const bob = s => { let o; try { o = execFileSync(BOB, ['eval', '--json', '-'], { input: s, encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { o = e.stdout; } return JSON.parse(o.trim().split('\n')[0]); };
const cierra = (s, m) => { const r = bob(s), bad = JSON.stringify(r).match(/"watertight":false/); assert.ok(!r.error && !bad, `${m}: ${r.error || 'malla abierta'}`); };

test('coches, árboles y arbustos ya no están; un proyecto antiguo que los tenga se abre sin ellos', () => {
  for (const t of ['coche', 'deslizador', 'arbol', 'pinoarbol', 'palmera', 'arbusto', 'seto']) assert.ok(!DEF[t] && !CARDS.some(c => c.id === t), t);
  const p = normalizeProject({ rooms: [{ room: {} }], yard: [{ type: 'coche' }, { type: 'arbol' }, { type: 'piscina' }] }); assert.deepEqual(p.yard.map(i => i.type), ['piscina']);
});
test('hay modelos de puerta y ventana de cada estética', () => { for (const k of ['puerta', 'ventana']) { const g = modelos(k); assert.ok(g && JSON.stringify(g).length > 100, k); } assert.ok(Object.keys(STYLES.puerta).length >= 20 && Object.keys(STYLES.ventana).length >= 20); });
test('piscinas y estanques: solo el vaso, sin agua', () => {
  for (const type of ['piscina', 'estanque']) { const it = normalizeItem({ type }, 1); assert.ok(!Object.values(it.m).some(m => m.id === 'agua'), type); assert.ok(!Object.keys(buildItem(it)).includes('agua')); assert.ok(DEF[type].hundido(it.p) > .2); cierra(itemPipe(it), type); }
});
for (const e of Object.keys(EPOCAS).filter(k => EPOCAS[k].grupo)) test(`casa de montaña: ${e}`, () => {
  const E = EPOCAS[e], p = generate({ estilo: e, tam: E.tam || 'Mediana', plantas: E.plantas, semilla: 11 }); assert.ok(p.rooms.length > 2 && p.rooms.some(r => r.items.length)); assert.deepEqual(generate({ estilo: e, tam: E.tam || 'Mediana', plantas: E.plantas, semilla: 11 }), p);
  assert.deepEqual(JSON.parse(JSON.stringify(normalizeProject(p))).rooms.length, p.rooms.length); cierra(housePipe(p), e);
});
test('todos los muebles que piden los estilos existen', () => { for (const e in EPOCAS) for (const k in EPOCAS[e].rooms) for (const t of EPOCAS[e].rooms[k]) assert.ok(DEF[String(Array.isArray(t) ? t[0] : t.type || t).replace(/\W+$/, '')], `${e} · ${k} · ${JSON.stringify(t)}`); });
test('las ventanas de una torre se sueltan y se guardan', () => { const it = normalizeItem({ type: 'ctorre' }, 1); it.p.huecos = sueltas(it.type, it.p); assert.ok(it.p.huecos.length); const b = normalizeItem(JSON.parse(JSON.stringify(it)), 1); assert.equal(b.p.huecos.length, it.p.huecos.length); cierra(itemPipe(b), 'torre'); });
test('cada tipo de construcción tiene sus tarjetas con imagen', () => { for (const g in GRUPOS) assert.ok(PORTADAS.some(p => p.grupo === g), g); for (const f of ['portadas', 'materiales', 'catalogo']) assert.ok(statSync(new URL(`../web/img/${f}.webp`, import.meta.url)).size > 2e4); });
