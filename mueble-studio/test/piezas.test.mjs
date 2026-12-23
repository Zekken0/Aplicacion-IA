import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { normalizeProject, allItems } from '../web/js/project.js';
import { MODULOS, MODULO, tramo, GROSOR } from '../web/js/modular.js';
import { ESTILOS, MAX_PIEZAS, fit, pieza, poner, junto, hilada, sitio, choques, resize, levantar, distintas } from '../web/js/kit.js';
import { juntar, separar, caja, normalizeSet } from '../web/js/conjunto.js';
import { normalizeItem, buildItem, itemSize, DEF } from '../web/js/catalog.js';
import { itemPipe, renderPipe } from '../web/js/pipe.js';
import { normalizeLibrary, libraryText } from '../web/js/libros.js';

const kit = (o = {}) => normalizeProject({ kit: o }).kit, ids = () => { let i = 0; return () => ++i; };
const bob = s => JSON.parse(execFileSync(new URL('../motor/bob-linux-x86_64', import.meta.url).pathname, ['eval', '--json', '-'], { input: s, maxBuffer: 1 << 28, timeout: 60000 }));

test('un proyecto antiguo recibe un kit vacío y uno dañado no rompe nada', () => {
  assert.equal(normalizeProject({}).kit.items.length, 0);
  const p = normalizeProject({ kit: { u: 'x', h: 99, estilo: '__proto__', m: { muro: { id: 'toString' } }, items: [null, { type: 'mesa' }, { type: 'mmuro', x: 1e9, y: NaN, n: 99, rot: 47 }] } });
  assert.deepEqual([p.kit.u, p.kit.h, p.kit.estilo, p.kit.items.length], [2, 4, 'Medieval', 1]);
  const [m] = p.kit.items; assert.ok(Math.abs(m.x) <= 24 && m.rot % 90 === 0 && m.n <= 6);
  const q = normalizeProject({ yard: [{ type: 'mmuro' }], items: [{ type: 'msuelo' }] }); assert.equal(allItems(q).length, 0); // solo viven en el kit
});
test('cada pieza encaja en la cuadrícula en todos los giros y módulos', () => {
  for (const u of [1, 1.5, 2, 4]) for (const d of MODULOS) for (const rot of [0, 90, 180, 270]) {
    const K = kit({ u }), it = fit(K, pieza(K, d.id, 1, { x: .37 * u + 1, y: -1.6 * u, rot })), e = d.modulo.encaje, on = v => Math.abs(v / u - Math.round(v / u)) < 1e-6;
    if (e === 'nudo') assert.ok(on(it.x) && on(it.y)); if (e === 'celda') assert.ok(!on(it.x) && !on(it.y)); if (e === 'borde') assert.ok(rot % 180 ? on(it.x) && !on(it.y) : on(it.y) && !on(it.x));
    assert.deepEqual(fit(K, structuredClone(it)), it); // encajar dos veces no la mueve
  }
});
test('los edificios no repiten sitio, se guardan iguales y caben en el límite', () => {
  for (const estilo in ESTILOS) for (const u of [1, 2, 3]) for (const nx of [1, 3, 4]) for (const ny of [1, 2, 5]) for (const plantas of [1, 2, 3]) for (const tejado of ['Dos aguas', 'Plano', 'Sin tejado']) {
    const p = normalizeProject({ kit: { u, estilo } }), tag = [estilo, u, nx, ny, plantas, tejado].join(); p.kit.items = levantar(p.kit, { nx, ny, plantas, tejado }, ids());
    assert.equal(choques(p.kit).size, 0, tag); if (estilo === 'Medieval') { const t = JSON.stringify(p); assert.equal(JSON.stringify(normalizeProject(JSON.parse(t))), t, tag); }
  }
});
test('el tejado a dos aguas cierra: las hiladas se tocan y el hastial llega a la cumbrera', () => {
  for (const ny of [2, 3, 4, 5]) for (const k of [.4, .95]) {
    const K = kit({ k }), L = levantar(K, { nx: 2, ny, plantas: 1, tejado: 'Dos aguas' }, ids()), row = L.filter(i => i.type === 'mfaldon' && i.x > 0 && !i.rot).sort((a, b) => a.y - b.y), H = K.u * k;
    row.forEach((i, n) => assert.ok(Math.abs(i.z - (K.h + n * H)) < 1e-3)); const top = K.h + ny * K.u / 2 * k, g = Math.max(...L.filter(i => i.type === 'mhastial').map(i => i.z + itemSize(i)[2])); assert.ok(Math.abs(g - top) < 1e-3, `${ny} ${g} ${top}`);
  }
});
test('cambiar módulo, altura o pendiente mantiene el montaje', () => {
  const K = kit(); K.items = levantar(K, { nx: 4, ny: 3, plantas: 2, tejado: 'Dos aguas' }, ids()); const a = K.items.map(sitio), b = K.items.map(i => [i.x, i.y]);
  resize(K, { u: 3 }); resize(K, { h: 3.6 }); resize(K, { k: .4 }); assert.equal(choques(K).size, 0); assert.ok(K.items.every(i => i.p.w === 3 && i.p.h === 3.6 && i.p.k === .4)); resize(K, { u: 2 }); assert.deepEqual(K.items.map(i => [i.x, i.y]), b); assert.equal(a.length, K.items.length);
});
test('poner sustituye lo que hubiera, junto busca hueco y el faldón sube solo', () => {
  const K = kit(), n = ids(), A = pieza(K, 'mmuro', n(), {}); fit(K, A); poner(K, A); const B = fit(K, pieza(K, 'mpuerta', n(), { x: A.x, y: A.y })); poner(K, B); assert.deepEqual(K.items.map(i => i.type), ['mpuerta']);
  for (let i = 0; i < 20; i++) { const it = pieza(K, 'mmuro', n()); assert.ok(junto(K, it, K.items.at(-1))); poner(K, it); } assert.equal(K.items.length, 21); assert.equal(choques(K).size, 0);
  const R = kit(), f = fit(R, pieza(R, 'mfaldon', 1, { x: 1, y: 1, n: 1 })); poner(R, f); const g = fit(R, pieza(R, 'mfaldon', 2, { x: 1, y: 3, n: 1 })); assert.equal(hilada(R, g), 1);
  K.items = Array.from({ length: MAX_PIEZAS }, (_, i) => ({ ...A, id: i + 9, x: i * 7 })); assert.equal(poner(K, fit(K, pieza(K, 'mpilar', 1))), false);
});
test('los muros con hueco dejan pasar: el choque no tapa la puerta', () => {
  const K = kit(), hit = (it, x, z) => DEF[it.type].colliders(it.p).some(s => s.t === 'box' && Math.abs(x - s.at[0]) < s.s[0] / 2 && Math.abs(z - s.at[2]) < s.s[2] / 2);
  for (const t of ['mpuerta', 'marco']) { const it = pieza(K, t, 1); assert.ok(!hit(it, 0, 1), t); assert.ok(hit(it, .95, 1), t); } assert.ok(hit(pieza(K, 'mmuro', 1), 0, 1));
});
test('conjuntos: juntar y separar devuelve cada cosa a su sitio', () => {
  const p = normalizeProject({ room: { w: 5, d: 5, h: 2.6 }, items: [{ type: 'mesa', x: 1, y: .5, rot: 90 }, { type: 'silla', x: 1.8, y: .5 }, { type: 'sofa', x: -1, y: -1 }] }), set = juntar(p.items, 'Rincón'), [cx, cy] = set.centro;
  const back = separar({ ...set, x: cx, y: cy, rot: 0, z: 0, parts: set.parts }); back.forEach((q, i) => { assert.ok(Math.hypot(q.x - p.items[i].x, q.y - p.items[i].y) < 1e-9); assert.equal(q.rot, p.items[i].rot); });
  const again = normalizeItem(JSON.parse(JSON.stringify(set)), 5); assert.deepEqual(again.box, set.box); assert.equal(JSON.stringify(normalizeItem(JSON.parse(JSON.stringify(again)), 5)), JSON.stringify(again));
  const nested = juntar([set, p.items[0]], 'Doble'); assert.equal(nested.parts.length, 4); assert.equal(normalizeSet({ parts: [{ type: 'conjunto', parts: [{ type: 'mesa' }] }] }, 1), null);
  assert.equal(caja(set.parts).length, 5); assert.ok(Object.keys(buildItem(set)).length > 2); assert.equal(normalizeProject({ yard: [{ type: 'conjunto', parts: [{ type: 'mesa' }] }] }).yard.length, 1);
});
test('biblioteca: se guarda y se lee igual, y descarta lo que no es suyo', () => {
  const K = kit(); K.items = levantar(K, { nx: 2, ny: 2, plantas: 1, tejado: 'Plano' }, ids()); const src = { items: [{ name: 'Torreta', item: juntar(K.items, 'x') }, { id: 'a', name: '<b>', item: { type: 'silla' } }, { id: 'a', item: { type: 'silla' }, thumb: 'javascript:1' }, { item: { type: 'nada' } }, null] };
  const L = normalizeLibrary(JSON.parse(JSON.stringify(src))); assert.equal(L.length, 3); assert.equal(new Set(L.map(q => q.id)).size, 3); assert.equal(L[2].thumb, ''); assert.equal(libraryText(normalizeLibrary(JSON.parse(libraryText(L)))), libraryText(L)); assert.deepEqual(normalizeLibrary('x'), []);
});
test('piezas distintas: una casa sencilla se reduce a pocas', () => { const K = kit(); K.items = levantar(K, { nx: 4, ny: 4, plantas: 2, tejado: 'Dos aguas' }, ids()); const D = distintas(K.items); assert.ok(D.length < 20 && D.length > 6, String(D.length)); });
test('las medidas y la escalera siguen al módulo', () => { for (const w of [1, 2, 4]) for (const h of [2.2, 4]) { const n = tramo({ w, h }); assert.ok(n * w >= h * 1.1 - 1e-9); } assert.equal(GROSOR, .2); assert.ok(MODULOS.every(d => DEF[d.id] === d && MODULO[d.id] === d)); });
test('bob cierra el edificio entero y lo renderiza', () => {
  const p = normalizeProject({ kit: { wear: { edad: 2, musgo: 1 } } }); p.kit.items = levantar(p.kit, { nx: 3, ny: 3, plantas: 2, tejado: 'Dos aguas' }, ids());
  const r = bob(itemPipe(juntar(p.kit.items, 'x'))); assert.ok(!r.error, r.error); assert.ok(Object.keys(r.parts).length > 4);
  const s = bob(renderPipe(p, { at: [-8, -12, 9], look: [0, 0, 3], fov: 35, kit: true })); assert.ok(s.ok, s.error);
});
