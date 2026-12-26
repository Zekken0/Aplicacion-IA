// Construye con bob cada variante de cada mueble y comprueba que las mallas quedan cerradas
// y que las medidas reales coinciden con las que anuncia la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { chmodSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir, availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG, normalizeItem, itemSize } from '../web/js/catalog.js';
import { itemPipe, roomPipe, renderPipe } from '../web/js/pipe.js';
import { PLANTAS } from '../web/js/plantas.js';
import { PIEZAS } from '../web/js/castillo.js';
import { PRESETS } from '../web/js/presets.js';
import { normalizeProject } from '../web/js/project.js';
import { collisions } from '../web/js/room.js';

const BOB = fileURLToPath(new URL('../motor/bob-linux-x86_64', import.meta.url));
chmodSync(BOB, 0o755);
// Formas radiales o inclinadas: ocupan algo menos que la caja que anuncian, nunca más.
const SUELTOS = new Set([...PIEZAS.map(d => d.id), ...PLANTAS.map(d => d.id), 'ventiladortecho', 'aranalamp', 'perchero', 'sillaoficina', 'espejopie', 'estanque', 'trazo', 'hoguera', 'tocon', 'troncocaido', 'setas', 'cercarota', 'hormigonera', 'arena', ...CATALOG.filter(d => d.cat === 'Figuras').map(d => d.id), 'platos', 'galeria', 'espejosol', 'retratos', 'estantedeco', 'biombo', 'relojpie', ...CATALOG.filter(d => d.escaneo || d.cat === 'Iluminación').map(d => d.id), 'tubosneon', 'baliza', 'farolpared', 'farolsuelo', 'antorchajardin', 'postesguirnalda', 'farolcolgante', 'candelabropie', 'brasero']);
// PARTE=0/4 comprueba solo una cuarta parte del catálogo, para repartir el trabajo entre procesos.
const [PARTE, PARTES] = (process.env.PARTE || '0/1').split('/').map(Number);
const run = promisify(execFile);
const parse = out => out.trim().split('\n').map(l => JSON.parse(l));
function bob(script) {
  let out;
  try { out = execFileSync(BOB, ['eval', '--json', '-'], { input: script, encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { out = e.stdout; }
  return parse(out)[0];
}
/** Muchos scripts en un solo proceso: bob devuelve una línea por script, en orden. */
async function batch(scripts) {
  const dir = mkdtempSync(join(tmpdir(), 'bob-')), files = scripts.map((s, i) => { const f = join(dir, `s${i}.pipe`); writeFileSync(f, s); return f; });
  let out;
  try { out = (await run(BOB, ['eval', '--json', '--out-dir', dir, '--ext', 'stl', ...files], { maxBuffer: 1e9 })).stdout; } catch (e) { out = e.stdout; }
  rmSync(dir, { recursive: true }); return parse(out);
}
function variants(def) {
  const base = {}, list = [{}];
  for (const q of def.params) {
    if (q.t === 'sel') q.opts.forEach(o => list.push({ [q.k]: o }));
    if (q.t === 'bool') list.push({ [q.k]: true }, { [q.k]: false });
    if (q.t === 'num') list.push({ [q.k]: q.min }, { [q.k]: q.max });
  }
  const s = def.params.filter(q => q.t === 'sel');
  if (s.length > 1) for (const a of s[0].opts) for (const b of s[1].opts) list.push({ [s[0].k]: a, [s[1].k]: b });
  for (const e of ['min', 'max']) list.push(Object.fromEntries(def.params.filter(q => q.t === 'num').map(q => [q.k, q[e]])));
  return list.map(p => ({ ...base, ...p }));
}
test('muebles con bob', { concurrency: availableParallelism() }, async t => { await Promise.all(CATALOG.filter((d, i) => d.id !== 'conjunto' && i % PARTES === PARTE && (!process.env.SOLO || process.env.SOLO.includes(d.cat))).map(def => t.test(`bob: ${def.name}`, async () => {
  const bad = [], list = variants(def), its = list.map(p => normalizeItem({ type: def.id, p }, 1)), res = await batch(its.map(it => itemPipe(it)));
  assert.equal(res.length, list.length);
  for (const [i, p] of list.entries()) {
    const it = its[i], r = res[i], tag = JSON.stringify(p);
    if (!r.ok) { bad.push(`${tag} ${r.error}`); continue; }
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const [k, q] of Object.entries(r.parts)) {
      if (!q.watertight) bad.push(`${tag} ${k} abierta`);
      q.bbox_min.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], q.bbox_max[i]); });
    }
    if (p.abrir || p.recogida) continue;
    const size = itemSize(it);
    size.forEach((s, i) => { const e = hi[i] - lo[i] - s; if (e > .05 || (e < -.05 && !SUELTOS.has(def.id) && !def.modulo)) 
      bad.push(`${tag} eje ${'xyz'[i]}: anuncia ${s.toFixed(3)}, mide ${(hi[i] - lo[i]).toFixed(3)}`); });
    if (!def.modulo && (def.cat === 'Iluminación' && def.mount !== 'suelo' && def.mount !== 'encima' || def.id === 'farolpared' ? lo[2] < -.004 : Math.abs(lo[2]) > .004)) bad.push(`${tag} base en z=${lo[2]}`);
  }
  assert.deepEqual(bad, []);
}))); });
for (const [name, raw] of Object.entries(PRESETS)) test(`habitación: ${name}`, () => {
  const p = normalizeProject(raw);
  assert.equal(p.items.length, raw.items.length);
  assert.deepEqual([...collisions(p.items)].map(i => p.items[i - 1].type), [], 'muebles solapados');
  const r = bob(renderPipe(p, { at: [4, -5, 4], look: [0, 0, 1], fov: 40, inside: false, hide: ['s', 'e'] }));
  assert.ok(r.ok, r.error);
});
test('un proyecto dañado no rompe nada', () => {
  const p = normalizeProject({ room: { w: 'x', wall: '"; load("x")', openings: [{ wall: '__proto__' }, null] }, items: [null, { type: 'constructor' }, { type: 'mesa', p: { w: 1e9 }, m: { patas: { id: 'toString', color: 'red' } } }] });
  assert.equal(p.items.length, 1); assert.equal(p.items[0].p.w, 3); assert.equal(p.room.wall, '#e9e2d6'); assert.equal(p.items[0].m.patas.id, 'roble');
});

test('contorno de una imagen: figura con hueco y entrantes', async () => {
  const { trace, simplify } = await import('../web/js/imagetools.js');
  const on = (x, y) => x >= 5 && x < 45 && y >= 5 && y < 55 && !(x >= 20 && x < 30 && y < 25); // una U
  const loop = trace(on, 60, 60), pts = simplify(loop, 1);
  const area = Math.abs(pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0) / 2);
  assert.equal(pts.length, 8); assert.equal(area, 40 * 50 - 10 * 20);
});
test('objetos de pared, techo y sobremesa quedan en su sitio', () => {
  const p = normalizeProject({ room: { w: 4, d: 4, h: 2.5 }, items: [{ type: 'mesa', x: 0, y: 0 }, { type: 'radio', x: .3, y: .1 }, { type: 'cuadro', rot: 90, x: 0, y: 9, z: 9 }, { type: 'plafon', x: 1, y: 1 }] });
  const [mesa, radio, cuadro, plafon] = p.items;
  assert.equal(radio.z, mesa.p.h); assert.ok(Math.abs(cuadro.x + 2) < .03 && cuadro.y < 2 && cuadro.z + cuadro.p.h <= 2.5); assert.ok(Math.abs(plafon.z + plafon.p.h - 2.5) < 1e-9);
  assert.deepEqual([...collisions(p.items)], []);
});
test('una imagen maliciosa en un proyecto se descarta', () => {
  const p = normalizeProject({ images: { a: { src: 'https://x.test/a.png', ar: 1 }, b: { src: 'data:image/svg+xml;base64,AAAA', ar: 1 } }, items: [{ type: 'cuadro', img: 'a' }, { type: 'cuadro', img: 'b' }] });
  assert.ok(p.items.every(i => !i.img));
});

test('la hoja de miniaturas tiene una por objeto', async () => {
  const { CARDS } = await import('../web/js/catalog.js'), b = readFileSync(new URL('../web/img/catalogo.webp', import.meta.url)), i = b.indexOf('VP8 ');
  const [w, h] = i > 0 ? [b.readUInt16LE(i + 14) & 0x3fff, b.readUInt16LE(i + 16) & 0x3fff] : (() => { const x = b.indexOf('VP8X'); return [b.readUIntLE(x + 12, 3) + 1, b.readUIntLE(x + 15, 3) + 1]; })();
  assert.deepEqual([w, h], [176 * 12, 176 * Math.ceil(CARDS.length / 12)]);
});
test('objetos con imagen: bob los cierra con el mosaico de color', () => {
  const src = 'data:image/png;base64,iVBORw0KGgo=', outline = [[-.5, 0], [.5, 0], [.5, .6], [.1, 1], [-.5, .7]], profile = [.3, .5, .4, .2, .3], mosaic = { w: 3, h: 2, palette: ['#aa3322', '#2244aa'], cells: [0, 1, 1, 0, 0, 1] };
  const p = normalizeProject({ room: { w: 6, d: 6, h: 3 }, images: { a: { src, ar: 1.5, outline, profile, mosaic } }, items: CATALOG.filter(d => d.img).map((d, i) => ({ type: d.id, img: 'a', x: i * .5 - 2, y: 0 })) });
  assert.ok(p.items.length > 5 && p.items.every(i => i.img));
  for (const it of p.items) { const r = bob(itemPipe(it)); assert.ok(!r.error, `${it.type}: ${r.error}`); assert.ok(Object.values(r.parts).length, it.type); }
  const r = bob(roomPipe(p)); assert.ok(r.ok, r.error);
});

test('texturas: se validan, se guardan con el proyecto y bob las acepta', async () => {
  const { usedImages, pickColor } = await import('../web/js/textures.js');
  const src = 'data:image/png;base64,iVBORw0KGgo=', t = { img: 'a', size: 99, rot: 90, relief: .5, rough: 'x', otra: 1 }, mosaic = { w: 1, h: 1, palette: ['#804020'], cells: [0] };
  const p = normalizeProject({ room: { w: 5, d: 4, h: 2.6, floorT: t, wallT: { img: 'zz' } }, images: { a: { src, ar: 1, mosaic } }, items: [{ type: 'mesa', m: { tablero: { id: 'roble', color: '#ffffff', t } } }] });
  const q = p.items[0].m.tablero.t; assert.deepEqual([q.size, q.rough, q.otra, q.soft], [5, .6, undefined, true]);
  assert.ok(p.room.floorT && !p.room.wallT); assert.deepEqual(Object.keys(usedImages(p)), [q.img]);
  const again = normalizeProject({ ...JSON.parse(JSON.stringify(p)), images: usedImages(p) }); assert.deepEqual(again, p);
  const out = itemPipe(p.items[0]); assert.match(out, /#804020/); assert.ok(!out.includes('.hdr')); assert.ok(bob(out).ok);
  const textures = new Map(), s = renderPipe(p, { at: [3, -6, 4], look: [0, 0, 0], fov: 35, inside: false, hide: [] }, { textures });
  assert.ok(textures.size >= 1); for (const n of textures.keys()) { assert.match(n, /^t[a-z0-9]{1,40}\.hdr$/); assert.ok(s.includes(n)); }
  assert.equal(pickColor(['Wood051_1K-JPG_AmbientOcclusion.jpg', 'Wood051_1K-JPG_Color.jpg', 'Wood051_1K-JPG_NormalGL.jpg']), 'Wood051_1K-JPG_Color.jpg');
  assert.equal(pickColor(['x/oak_nor_gl_1k.jpg', 'x/oak_diff_1k.jpg', 'x/oak_rough_1k.jpg']), 'x/oak_diff_1k.jpg');
  assert.equal(pickColor(['a.blend', 'b.exr']), null);
});
