// Castillos huecos: salas, muebles que no se pisan, cortes por planta y paso de los castillos antiguos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { normalizeItem, buildItem, itemSize, DEF } from '../web/js/catalog.js';
import { normalizeProject, allItems } from '../web/js/project.js';
import { ESTILOS, TAMANOS, construir, vestirEstilo, mover, normalizeCastle, MAX_CASTILLO } from '../web/js/castillos.js';
import { salas } from '../web/js/castillo.js';
import { cambiarInterior, contenido, entrada, llegada } from '../web/js/salas.js';
import { MATERIALS } from '../web/js/materials.js';

const nuevo = (estilo, tam = 'Mediano', semilla = 1) => { let id = 1; const C = normalizeProject({}).castle; vestirEstilo(C, estilo); C.tam = tam; C.semilla = semilla; C.items = construir(C, () => id++); return C; };
const esquinas = (i, m = 0) => { const [w, d] = itemSize(i), a = i.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [i.x + x * (w / 2 - m) * c - y * (d / 2 - m) * s, i.y + x * (w / 2 - m) * s + y * (d / 2 - m) * c]); };
/** Dos rectángulos girados se pisan si ningún eje los separa. */
const pisan = (A, B) => ![A, B].some(P => [0, 1].some(k => { const e = [P[k + 1][1] - P[k][1], P[k][0] - P[k + 1][0]], q = L => L.map(p => p[0] * e[0] + p[1] * e[1]), a = q(A), b = q(B); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); }));

test('todos los estilos tienen salas y sus muebles no se pisan', () => {
  for (const e of Object.keys(ESTILOS)) for (const t of Object.keys(TAMANOS)) { let total = 0; for (let k = 1; k <= 6; k++) {
    const C = nuevo(e, t, k), H = C.items.filter(i => salas(i).length); total += H.length; assert.ok(C.items.length <= MAX_CASTILLO);
    for (const h of H) { const L = contenido(C.items, h).filter(i => !DEF[i.type].flat && DEF[i.type].mount === 'suelo'); for (const [n, a] of L.entries()) for (const b of L.slice(n + 1)) if (Math.abs(a.z - b.z) < 1) assert.ok(!pisan(esquinas(a, .01), esquinas(b, .01)), `${e} ${t} ${k}: ${a.type} pisa ${b.type}`); }
  } assert.ok(total >= 3, `${e} ${t}: ${total} piezas huecas`); }
});
test('se entra delante de la puerta y en sitios despejados', () => {
  const C = nuevo('Medieval clásico'), q = llegada(C.items); assert.ok(q && Number.isFinite(q.rumbo));
  for (const h of C.items.filter(i => salas(i).length)) for (const [k, s] of salas(h).entries()) { const e = entrada(C.items, h, k); assert.ok(Math.abs(e.z - h.z - s.z) < 1e-6); assert.ok(Math.hypot(e.x - h.x, e.y - h.y) < h.p.w); }
});
test('un corte deja a la vista la planta y nada por encima', () => {
  for (const type of ['ctorre', 'chomenaje', 'cpalacio']) { const it = normalizeItem({ type, p: { w: 9, d: 9, h: 24, interior: true } }, 1), S = salas(it); assert.ok(S.length > 1); for (const [k, s] of S.entries()) { const top = Math.max(...Object.values(buildItem({ ...it, p: { ...it.p, corte: k } })).flat().flatMap(q => q.skin ? q.skin.flat().map(p => p[2] + q.at[2]) : q.t === 'box' ? [q.at[2] + q.s[2] / 2] : [0])); assert.ok(top < s.z + 1.15 && top > s.z, `${type} ${k}: ${top}`); } }
});
test('mover una pieza hueca se lleva sus muebles, y el peñón también', () => {
  const C = nuevo('Gran fortaleza nevada'), h = C.items.find(i => i.type === 'chomenaje'), L = contenido(C.items, h), was = L.map(i => [i.x, i.y]); assert.ok(L.length > 5); mover(C.items, h, i => { i.x += 3; }); L.forEach((i, k) => { assert.ok(Math.abs(i.x - was[k][0] - 3) < 1e-6); });
  const z = L.map(i => i.z), r = C.items.find(i => i.type === 'cpenon'); mover(C.items, r, i => { i.p.h += 2; }); L.forEach((i, k) => assert.ok(Math.abs(i.z - z[k] - 2) < 1e-6));
});
test('vaciar, desamueblar y volver macizo', () => {
  let id = 9000; const C = nuevo('Medieval clásico'), n = i => i.filter(q => !DEF[q.type].castillo).length, base = n(C.items); const solo = cambiarInterior(C.items, 'Sin muebles', () => id++, Math.random, 400); assert.equal(n(solo), 0); assert.ok(solo.some(i => salas(i).length)); const mac = cambiarInterior(solo, 'Macizo', () => id++, Math.random, 400); assert.ok(!mac.some(i => salas(i).length)); assert.ok(n(cambiarInterior(mac, 'Con muebles', () => id++, Math.random, 400)) > base / 2);
});
test('guardar y abrir conserva las salas; los castillos antiguos siguen macizos', () => {
  const p = normalizeProject({}); p.castle = nuevo('Cuento gótico'); const q = normalizeProject(JSON.parse(JSON.stringify(p))); assert.equal(q.castle.items.length, p.castle.items.length); assert.equal(q.castle.dentro, 'Con muebles'); assert.equal(q.castle.items.filter(i => salas(i).length).length, p.castle.items.filter(i => salas(i).length).length);
  assert.equal(new Set(allItems(q).map(i => i.id)).size, allItems(q).length); assert.equal(normalizeCastle({ estilo: 'Cuento gótico', items: [{ type: 'ctorre' }] }).dentro, 'Macizo'); assert.equal(normalizeItem({ type: 'ctorre', p: { w: 8 } }, 1).p.interior, false);
});
test('las fotos realistas están en la app', () => { const L = MATERIALS.filter(m => m.foto); assert.ok(L.length >= 14); for (const m of L) for (const s of ['', '_n']) assert.ok(existsSync(new URL(`../web/img/realista/${m.foto.archivo}${s}.webp`, import.meta.url)), m.id); });
test('las piezas vecinas dejan sitio a las salas sin perderse por el camino', () => {
  for (const e of Object.keys(ESTILOS)) for (const t of Object.keys(TAMANOS)) { let id = 1; const C = nuevo(e, t, 2), D = normalizeProject({}).castle; vestirEstilo(D, e); Object.assign(D, { tam: t, semilla: 2, dentro: 'Macizo' }); D.items = construir(D, () => id++); const n = L => L.filter(i => DEF[i.type].castillo).length; assert.equal(n(C.items), n(D.items), `${e} ${t}`); for (const i of C.items) if (DEF[i.type].castillo) for (const v of [i.x, i.y, i.z, i.p.w]) assert.ok(Number.isFinite(v)); }
});
