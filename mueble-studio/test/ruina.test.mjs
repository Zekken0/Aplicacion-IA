// Casas abandonadas, derrumbadas y a medio construir, y los estilos de montaña y bosque.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEF } from '../web/js/catalog.js';
import { housePipe } from '../web/js/pipe.js';
import { generate, restyle, EPOCAS } from '../web/js/generador.js';
import { normalizeProject } from '../web/js/project.js';
import { buildHouse, despeja, ruina, levels } from '../web/js/house.js';
import { CASAS } from '../web/js/presets.js';
import { collisions } from '../web/js/room.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url));
const cierra = (p, m) => { let o; try { o = execFileSync(BOB, ['eval', '--json', '-'], { input: housePipe(p), encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { o = e.stdout; } const r = JSON.parse(o.trim().split('\n')[0]); assert.ok(r.ok, `${m}: ${r.error}`); for (const k in r.parts) assert.ok(r.parts[k].watertight && r.parts[k].volume > 0, `${m}: ${k}`); };
const rota = (raw, tipo, grado, semilla = 1) => { const p = normalizeProject(structuredClone(raw)); p.house.ruina = { tipo, grado, semilla }; despeja(p); return p; }, trozos = (p, re) => buildHouse(p).filter(q => re.test(q.k)).reduce((s, q) => s + q.solids.length, 0);

for (const [n, raw] of [['medieval', generate({ estilo: 'Medieval', semilla: 3 })], ['plana', generate({ estilo: 'Moderno', semilla: 4 })], ...Object.entries(CASAS)]) test(`romper: ${n}`, () => { for (const tipo of ['Abandonada', 'Derrumbada', 'Sin terminar']) for (const grado of [1, 2, 3]) cierra(rota(raw, tipo, grado), `${n} ${tipo} ${grado}`); });
test('la misma semilla rompe igual, otra cambia, y entera no deja rastro', () => {
  const raw = CASAS['Casa de dos plantas'], a = JSON.stringify(buildHouse(rota(raw, 'Derrumbada', 2, 5))); assert.equal(JSON.stringify(buildHouse(rota(raw, 'Derrumbada', 2, 5))), a); assert.notEqual(JSON.stringify(buildHouse(rota(raw, 'Derrumbada', 2, 6))), a);
  const p = normalizeProject(structuredClone(raw)), entera = JSON.stringify(buildHouse(p)); p.house.ruina = { tipo: 'Entera' }; const q = normalizeProject(JSON.parse(JSON.stringify(p))); assert.equal(q.house.ruina, undefined); assert.equal(JSON.stringify(buildHouse(q)), entera);
});
test('se guarda y un dato dañado no rompe nada', () => { const p = rota(CASAS['Casa de dos plantas'], 'Abandonada', 3, 9); assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))).house.ruina, { tipo: 'Abandonada', grado: 3, semilla: 9 }); for (const r of ['x', 7, { tipo: 'Otra' }, { tipo: 'Derrumbada', grado: 99, semilla: 'a' }]) { const q = normalizeProject({ ...CASAS['Casa de dos plantas'], house: { ruina: r } }); buildHouse(q); assert.ok(!q.house.ruina || q.house.ruina.grado <= 3); } });
test('cada estado hace lo suyo', () => {
  const raw = CASAS['Casa de dos plantas'], entera = normalizeProject(structuredClone(raw)); assert.equal(trozos(rota(raw, 'Sin terminar', 2), /^(vidrios|carpinteria|tejado)$/), 0); assert.ok(trozos(rota(raw, 'Sin terminar', 2), /^(pilares|hierros)$/) > 8);
  assert.ok(trozos(rota(raw, 'Derrumbada', 2), /^escombros$/) > 15); assert.ok(trozos(rota(raw, 'Abandonada', 3), /^tablas$/) > 1); assert.equal(trozos(entera, /^(escombros|tablas|vigas|pilares)$/), 0);
});
test('nada se queda en el aire al derrumbarse', () => { for (let s = 1; s < 9; s++) { const p = rota(CASAS['Casa de dos plantas'], 'Derrumbada', 3, s), P = ruina(p); for (const i of p.yard) if (DEF[i.type].mount === 'tejado' && !/^chimenea/.test(i.type)) assert.ok(!P.sinTeja(i.x, i.y)); } });
for (const e of Object.keys(EPOCAS).filter(k => EPOCAS[k].grupo)) test(`estilo: ${e}`, () => {
  const E = EPOCAS[e]; for (const semilla of [21, 22]) { const o = { estilo: e, tam: E.tam || 'Mediana', plantas: E.plantas, semilla }, p = normalizeProject(generate(o)); assert.deepEqual(generate(o), generate(o)); assert.equal(collisions(p.yard).size, 0); assert.equal(levels(p), E.plantas); cierra(p, `${e} ${semilla}`); }
  const v = normalizeProject(restyle(CASAS['Casa de dos plantas'], e)); assert.equal(!!v.house.ruina, !!E.ruina); buildHouse(v);
});
