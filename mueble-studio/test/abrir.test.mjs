// Puertas, cajones y tapas: qué se mueve, que deja paso al abrirse y que llega bien a la escena de Godot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, normalizeItem, buildItem } from '../web/js/catalog.js';
import { STYLES, carpinteria } from '../web/js/huecos.js';
import { placed, alza, gira, corre, box, dentro, armazon } from '../web/js/solids.js';
import { conFundido } from '../web/js/suave.js';
import { piezasGodot, GUIA_ABRIR } from '../web/js/abribles.js';

const RAD = Math.PI / 180, girar = ([x, y, z], e, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), [u, v, w] = e, d = u * x + v * y + w * z; return [x * c + (v * z - w * y) * s + u * d * (1 - c), y * c + (w * x - u * z) * s + v * d * (1 - c), z * c + (u * y - v * x) * s + w * d * (1 - c)]; };
/** Puntos de un sólido, y los mismos con su hoja abierta. */
const puntos = s => {
  const L = s.t === 'box' ? [-1, 1].flatMap(a => [-1, 0, 1].flatMap(b => [-1, 0, 1].map(c => [a * s.s[0] / 2, b * s.s[1] / 2, c * s.s[2] / 2]))) : s.pts ? s.pts.flatMap(([x, y]) => [[x, y, 0], [x, y, s.depth]]) : [[0, 0, 0]];
  return L.map(p => { const r = s.rot || [0, 0, 0]; return girar(girar(girar(p, [1, 0, 0], r[0]), [0, 1, 0], r[1]), [0, 0, 1], r[2]).map((v, i) => v + s.at[i]); });
};
const mover = (p, m) => { if (m.e) return girar(p.map((v, i) => v - m.p[i]), m.e, m.a).map((v, i) => v + m.p[i]); return p.map((v, i) => v + m.d[i]); };

for (const st of Object.keys(STYLES.puerta)) test(`puerta: ${st}`, () => {
  const [w, , a, b, est] = STYLES.puerta[st], S = carpinteria({ kind: 'puerta', style: st, w }, a, b, .14, true), z0 = a, M = [...S.frame, ...S.glass, ...S.leaf, ...S.metal].filter(s => s.mv);
  if (est === 'Sin hoja') return assert.equal(M.length, 0); assert.ok(M.length, 'no se abre'); assert.ok(M.every(s => s.mv.paso && s.mv.c.every(Number.isFinite) && s.mv.p.every(Number.isFinite)));
  assert.equal(new Set(M.map(s => JSON.stringify(s.mv.c))).size, 1, 'todas las hojas se abren a la vez');
  if (st === 'Cristalera') return; // las correderas dejan libre la mitad
  for (const s of M) for (const p of puntos(s)) { const q = mover(p, s.mv); assert.ok(!(Math.abs(q[0]) < w * .15 && Math.abs(q[1]) < .1 && q[2] < z0 + 1.7), `${st}: algo tapa el paso en ${q.map(v => v.toFixed(2))}`); }
});
test('las ventanas con hojas se abren', () => { for (const st of ['Normal', 'Cuarterones', 'Corredera', 'Guillotina', 'Balconera']) { const [w, , a, b] = STYLES.ventana[st], S = carpinteria({ kind: 'ventana', style: st, w }, a, b, .14, true); assert.ok([...S.frame, ...S.glass].some(s => s.mv), st); assert.ok(S.glass.some(s => s.mv), `${st}: el cristal va con su hoja`); } });

const ABREN = 'mueblebajo fregadero isla mueblealto nevera cocina lavavajillas microondas cubobasura inodoro lavabo lavadora secadora muebletv comoda zapatero buzon escritorio archivador baul barbacoa armario vitrina aparador despensa mesilla ducha puertavalla porton cobertizo buzonpie contenedor cofre capsula contenedorcarga mpuerta mventana cpuerta'.split(' ');
test('se abre todo lo que debe abrirse, y se mueve de verdad', () => {
  for (const d of CATALOG) {
    if (d.id === 'conjunto') continue; const L = Object.values(buildItem(normalizeItem({ type: d.id }, 1))).flat(), M = L.filter(s => s.mv); if (ABREN.includes(d.id)) assert.ok(M.length, `${d.id} no se abre`);
    for (const { mv: m } of M) { assert.ok([...m.p, ...(m.c || []), ...(m.e || m.d)].every(Number.isFinite), d.id); assert.ok(m.e ? Math.abs(m.a) > (m.manda ? 10 : 20) && Math.abs(Math.hypot(...m.e) - 1) < 1e-6 : Math.hypot(...m.d) > .05, `${d.id}: no se mueve`); }
  }
});
test('los cajones salen hacia el frente y no se caen del mueble', () => {
  for (const type of ['comoda', 'escritorio', 'archivador', 'mueblebajo', 'mesilla']) { const it = normalizeItem({ type }, 1); for (const s of Object.values(buildItem(it)).flat()) if (s.mv?.d) { assert.ok(s.mv.d[1] < 0 && !s.mv.d[0] && !s.mv.d[2], type); assert.ok(-s.mv.d[1] < it.p.d, type); } }
});
test('un armario dibujado con las puertas abiertas se cierra', () => { const L = Object.values(buildItem(normalizeItem({ type: 'armario', p: { abrir: 80 } }, 1))).flat().filter(s => s.mv?.e); assert.ok(L.length && L.every(s => s.mv.ab && Math.abs(s.mv.a) === 80)); });
test('las bisagras giran y suben con su mueble', () => {
  const [s] = alza(placed(gira([box(.5, .02, 1, .25, 0, 0)], 0, 0, 0, 90, { c: [.25, 0, .5] }), 90, 2, 3), 1.5); assert.deepEqual(s.mv.p.map(v => +v.toFixed(6)), [2, 3, 1.5]); assert.deepEqual(s.mv.c.map(v => +v.toFixed(6)), [2, 3.25, 2]);
  const [k] = placed(corre([box(1, 1, 1)], [0, 0, 0], [0, -1, 0]), 90); assert.deepEqual(k.mv.d.map(v => Math.round(v) || 0), [1, 0, 0]); assert.ok(dentro([box(1, 1, 1)])[0].dentro && armazon(1, 0, .5, 0, 1).length === 5);
});
test('la escena de Godot lleva sus piezas; sin nada que abrir queda como antes', () => {
  const L = [{ nombre: 'Abre_001', eje: [0, 1, 0], grados: -105, salto: null, grupo: 0, puerta: true, abierta: false }, { nombre: 'Abre_002', eje: null, grados: 0, salto: [0, 0, .4], grupo: 1, puerta: false, abierta: true }], t = piezasGodot(L);
  assert.match(t, /"eje": Vector3\(0, 1, 0\),\n"grados": -105\.00,/); assert.match(t, /"salto": Vector3\(0, 0, 0\.4\)/); assert.match(t, /"abierta": true/);
  const f = conFundido('a/', 'Casa', 3, L); assert.deepEqual(Object.keys(f).sort(), ['a/Casa_juego.tscn', 'a/abribles.gd', 'a/cambio_suave.gd']); assert.match(f['a/Casa_juego.tscn'], /name="Abribles"/); assert.match(f['a/cambio_suave.gd'], /func recolocar/);
  const g = conFundido('', 'Silla', 3); assert.deepEqual(Object.keys(g).sort(), ['Silla_juego.tscn', 'cambio_suave.gd']); assert.ok(!/Abribles/.test(g['Silla_juego.tscn'])); assert.deepEqual(Object.keys(GUIA_ABRIR), ['Godot', 'Unity', 'Unreal Engine', 'Otro']);
});
