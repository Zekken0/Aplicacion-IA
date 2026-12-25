import { register } from 'node:module';
// Castillos: piezas bien orientadas, generador repetible y objetos que siguen al peñón.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, DEF, buildItem, itemSize, normalizeItem } from '../web/js/catalog.js';
import { normalizeProject, allItems } from '../web/js/project.js';
import { ESTILOS, TAMANOS, MAX_CASTILLO, apoyo, colocar, construir, encima, mover, sinBase, vestirEstilo } from '../web/js/castillos.js';
import { cambiarInterior } from '../web/js/salas.js';
import { caja } from '../web/js/conjunto.js';
import { itemWear } from '../web/js/house.js';

const ids = () => { let n = 0; return () => ++n; }, hacer = (estilo, tam = 'Mediano', semilla = 1, det = 'Completo') => { const p = normalizeProject({}); vestirEstilo(p.castle, estilo); Object.assign(p.castle, { tam, semilla, det }); p.castle.items = construir(p.castle, ids()); return p; };
/** Volumen con signo de una piel: negativo si las caras miran hacia dentro. */
function volumen({ skin: P }) {
  const pts = P.flat(), c = [0, 1, 2].map(i => pts.reduce((s, q) => s + q[i], 0) / pts.length); let V = 0;
  const t = (...q) => { const [a, b, d] = q.map(v => v.map((x, i) => x - c[i])); V += a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]); }, N = P[0].length, T = P.at(-1);
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N; t(P[i][j], P[i][k], P[i + 1][k]); t(P[i][j], P[i + 1][k], P[i + 1][j]); }
  for (let j = 1; j + 1 < N; j++) { t(P[0][0], P[0][j + 1], P[0][j]); t(T[0], T[j], T[j + 1]); } return V / 6;
}
test('las caras de todas las piezas miran hacia fuera', () => {
  const bad = new Set(), mira = (type, p) => { const g = buildItem(normalizeItem({ type, p }, 1)); for (const k in g) for (const s of g[k]) if (s.skin && volumen(s) <= 0) bad.add(`${type} ${k} ${JSON.stringify(p)}`); };
  for (const d of CATALOG.filter(d => d.castillo)) { mira(d.id, {}); for (const q of d.params) for (const v of q.t === 'sel' ? q.opts : q.t === 'bool' ? [true, false] : [q.min, q.max]) mira(d.id, { [q.k]: v }); }
  for (const remate of ['Almenas', 'Tejadillo', 'Ruina', 'Almenas voladas']) mira('cmuralla', { curva: 90, remate }); mira('cpalacio', { tejado: 'Dos aguas', escalonado: true, buhardillas: true }); assert.deepEqual([...bad], []);
});
test('cada estilo, tamaño y semilla da un castillo válido', () => {
  for (const e in ESTILOS) for (const t in TAMANOS) for (let s = 1; s <= 12; s++) {
    const p = hacer(e, t, s), L = p.castle.items, tag = `${e} ${t} ${s}`; assert.ok(L.length > 8 && L.length <= MAX_CASTILLO, tag); assert.equal(new Set(L.map(i => i.id)).size, L.length);
    for (const i of L) { for (const v of [i.x, i.y, i.z, ...Object.values(i.p).filter(v => typeof v === 'number')]) assert.ok(Number.isFinite(v), `${tag} ${i.type}`); assert.ok(i.z === 0 || i.z >= apoyo(L, i.x, i.y, i) - .01 || i.z > 1, `${tag}: ${i.type} hundido`); }
    const B = caja(L); assert.ok(Math.max(...B.slice(0, 4).map(Math.abs)) < 95 && B[4] > 10 && B[4] < 90, `${tag} ${B}`);
    if (e !== 'Cuento gótico') { const r = L.find(i => i.type === 'cpenon'); for (const i of L) if (['ctorre', 'cmuralla', 'cpuerta', 'chomenaje', 'cpalacio'].includes(i.type)) assert.ok(apoyo([r], i.x, i.y) > 0, `${tag}: ${i.type} fuera del peñón`); }
  }
});
test('la misma semilla repite el castillo y otra lo cambia', () => {
  for (const e in ESTILOS) { const a = JSON.stringify(hacer(e, 'Mediano', 7).castle.items); assert.equal(a, JSON.stringify(hacer(e, 'Mediano', 7).castle.items)); assert.notEqual(a, JSON.stringify(hacer(e, 'Mediano', 8).castle.items)); }
});
test('se guarda y se abre igual, y un proyecto antiguo no lo echa en falta', () => {
  const p = hacer('Alcázar sobre la roca'), q = normalizeProject(JSON.parse(JSON.stringify(p))); assert.deepEqual(q.castle, p.castle); assert.equal(allItems(q).length, p.castle.items.length);
  assert.deepEqual(normalizeProject({ rooms: [{ room: {}, items: [] }] }).castle.items, []); assert.equal(normalizeProject({ castle: { estilo: '__proto__', items: [{ type: 'nada' }, { type: 'mmuro' }, { type: 'ctorre', z: 1e9 }] } }).castle.items[0].z, 60);
});
test('el peñón se lleva lo que tiene encima y las piezas siguen el relieve', () => {
  const p = hacer('Medieval clásico'), L = p.castle.items, r = L.find(i => i.type === 'cpenon'), t = L.find(i => i.type === 'chomenaje'), n = encima(L, r).length, x = t.x, z = t.z; assert.ok(n > 8);
  mover(L, r, i => { i.x += 5; i.p.h += 3; }); assert.ok(Math.abs(t.x - x - 5) < 1e-9 && Math.abs(t.z - z - 3) < 1e-9); assert.equal(encima(L, r).length, n);
  mover(L, t, i => { i.x = 90; }); assert.equal(t.z, 0); mover(L, t, i => { i.x = r.x; i.y = r.y; }); assert.equal(t.z, r.p.h);
  mover(L, r, i => { i.rot = 90; }); assert.equal(encima(L, r).length, n);
});
test('una pieza nueva cae al lado de la marcada y el desgaste es el del castillo', () => {
  const p = hacer('Ruina en el bosque'), C = p.castle, ref = C.items.find(i => i.type === 'ctorre'), it = normalizeItem({ type: 'cmuralla' }, 999); colocar(C, it, ref); assert.ok(it.x > ref.x); assert.equal(it.z, apoyo(C.items, it.x, it.y));
  assert.deepEqual(itemWear(p, ref), { e: 2, m: 2 }); ref.w = 0; assert.equal(itemWear(p, ref), null);
});
test('el detalle ligero quita adornos sin cambiar la silueta', () => {
  for (const e in ESTILOS) { const n = p => p.castle.items.reduce((s, i) => s + Object.values(buildItem(i)).reduce((a, L) => a + L.length, 0), 0), macizo = p => { p.castle.items = cambiarInterior(p.castle.items, 'Macizo'); return p; }, a = macizo(hacer(e)), b = macizo(hacer(e, 'Mediano', 1, 'Ligero')); assert.ok(n(b) < n(a) * .8, e); assert.ok(Math.abs(caja(a.castle.items)[4] - caja(b.castle.items)[4]) < .5, e); }
  assert.ok(DEF.ctorre.castillo && itemSize(normalizeItem({ type: 'ctorre' }, 1))[2] > 10);
});

test('sin la base, el castillo queda apoyado en el suelo y sin subida suelta', () => {
  for (const e in ESTILOS) for (const t in TAMANOS) for (const s of [1, 2, 3]) {
    const L = hacer(e, t, s).castle.items, R = L.filter(i => i.type === 'cpenon'), Q = sinBase(L), tag = `${e} ${t} ${s}`; if (!R.length) { assert.equal(Q, L); continue; }
    const H = R[0].p.h; assert.ok(!Q.some(i => i.type === 'cpenon')); assert.equal(L.length - Q.length, 1 + L.filter(i => i.z < .3 && ['cescalinata', 'cpuente'].includes(i.type)).length, tag);
    for (const q of Q) { const i = L.find(i => i.id === q.id); assert.ok(Math.abs(i.z - q.z - H) < .01, `${tag} ${i.type} ${i.z} ${q.z}`); } assert.ok(Q.filter(i => i.type === 'ctorre').some(i => i.z < .01), tag);
  }
});
test('la pátina parte las paredes sin moverlas, oscurece el pie y deja los materiales originales', async () => {
  const three = new URL('../web/vendor/three.module.min.js', import.meta.url).href; register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : n(s, c)`));
  const THREE = await import(three), { patina } = await import('../web/js/patina.js');
  const m = new THREE.MeshStandardMaterial(), g = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(8, 10, 1).translate(0, 5, 0), m)); patina(g, 2);
  const q = g.children[0], P = q.geometry.attributes.position, C = q.geometry.attributes.color, N = q.geometry.attributes.normal; q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox; assert.deepEqual([b.min.y, b.max.y, b.max.x], [0, 10, 4]); assert.equal(m.vertexColors, false); assert.notEqual(q.material, m);
  const media = f => { let s = 0, n = 0; for (let i = 0; i < P.count; i++) if (N.getZ(i) > .9 && f(P.getY(i))) { s += C.getX(i); n++; } return s / n; }; assert.ok(media(y => y < .5) < media(y => y > 5) * .75);
});
