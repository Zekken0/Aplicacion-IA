import test from 'node:test';
import assert from 'node:assert/strict';
import { despega, empuja } from '../web/js/despega.js';
import { CATALOG, DEF, normalizeItem, buildItem } from '../web/js/catalog.js';
import { focos, seEnciende, encendido } from '../web/js/luces.js';
import { generate, EPOCAS } from '../web/js/generador.js';
import { collisions } from '../web/js/room.js';

/** Triángulos de una caja [x0, y0, z0, x1, y1, z1], mirando hacia fuera. */
const caja = ([a, b, c, d, e, f]) => { const V = [[a, b, c], [d, b, c], [d, e, c], [a, e, c], [a, b, f], [d, b, f], [d, e, f], [a, e, f]]; return Float32Array.from([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]].flatMap(t => t.flatMap(i => V[i]))); };
const tras = s => { const P = caja(s.b); if (s.em) for (let i = 0; i < P.length; i += 3) { const p = [P[i], P[i + 1], P[i + 2]]; empuja(s.em, p); P.set(p, i); } return P; };
test('dos caras en el mismo plano: se separa la pequeña y el sólido sigue cerrado', () => {
  const muro = { b: [0, 0, 0, 4, .5, 3] }, marco = { b: [1, 0, 0, 2, .3, 2] }, lejos = { b: [6, 0, 0, 7, .5, 3] }; despega([muro, marco, lejos], s => caja(s.b), .002);
  assert.ok(!muro.em && !lejos.em, 'lo que no se pisa no se mueve'); const P = tras(marco), y = Math.min(...P.filter((_, i) => i % 3 === 1)); assert.ok(Math.abs(y + .002) < 1e-6, String(y));
  const n = new Map(); for (let i = 0; i < P.length; i += 3) { const k = [P[i], P[i + 1], P[i + 2]].map(v => v.toFixed(5)).join(); n.set(k, (n.get(k) || 0) + 1); } assert.equal(n.size, 8);
});
test('varias capas en el mismo plano quedan todas a distinta altura', () => { const L = [[0, 0, 0, 4, 1, 1], [0, 0, 0, 3, 1, 1], [0, 0, 0, 2, 1, 1]].map(b => ({ b })); despega(L, s => caja(s.b), .001); const top = L.map(s => Math.max(...tras(s).filter((_, i) => i % 3 === 2))); assert.equal(new Set(top.map(v => v.toFixed(4))).size, 3); });
test('las luces nuevas se encienden, alumbran y dejan cambiar el color', () => {
  const L = CATALOG.filter(d => d.cat === 'Iluminación' || ['tubosneon', 'baliza', 'farolpared', 'farolsuelo', 'antorchajardin', 'postesguirnalda', 'farolcolgante', 'candelabropie', 'brasero', 'farolacalle', 'farolamuro'].includes(d.id)); assert.ok(L.length >= 45, String(L.length));
  for (const d of L.filter(d => !/quinque/.test(d.id))) { const it = normalizeItem({ type: d.id }, 1); assert.ok(seEnciende(it) && encendido(it), d.id); const q = focos(it, DEF)[0]; assert.ok(q && [q.x, q.y, q.z, q.f].every(Number.isFinite), d.id); assert.ok(Object.values(buildItem(it)).flat().some(s => s.lz), `${d.id}: algo brilla`); }
  const a = normalizeItem({ type: 'lineal', m: { luz: { id: 'luz', color: '#88aaff' } } }, 1); assert.equal(focos(a, DEF)[0].c, '#88aaff');
});
test('las casas generadas varían las lámparas y ninguna cuelga a la altura de la cabeza', () => {
  const T = new Set(); for (const estilo in EPOCAS) for (const semilla of [1, 2, 3]) { const p = generate({ estilo, semilla }); for (const r of p.rooms) { assert.equal(collisions(r.items).size, 0, `${estilo} ${semilla}`); for (const i of r.items) if (DEF[i.type].mount === 'techo' && seEnciende(i)) { T.add(i.type); assert.ok(i.z > 1.75, `${estilo} ${semilla} ${i.type} ${i.z}`); } } } assert.ok(T.size >= 12, [...T].join());
});
