import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { exportar, detectar } = req('../exportar.js'), validador = req('gltf-validator');
const modelos = path.resolve(import.meta.dirname, '../../modelos'), cat = JSON.parse(fs.readFileSync(path.join(modelos, 'catalogo.json'))), tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fauna-'));
const json = b => JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));

test('los modelos del catálogo son glTF válidos', async () => {
  for (const x of cat) { const r = await validador.validateBytes(new Uint8Array(fs.readFileSync(path.join(modelos, x.id + '.glb')))); assert.equal(r.issues.numErrors, 0, x.id + ' ' + JSON.stringify(r.issues.messages.slice(0, 3))); }
});
test('Godot: escenas, bucles y GLB válido', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const r = await exportar({ modelos, motor: 'godot', ids: ['colibri', 'koi'], carpeta: c }), d = path.join(c, 'aureus_fauna');
  assert.equal(r.proyecto, true); const b = fs.readFileSync(path.join(d, 'modelos/colibri.glb')); assert.deepEqual(json(b).animations.map(a => a.name), ['planear-loop', 'aletear-loop']); assert.equal((await validador.validateBytes(new Uint8Array(b))).issues.numErrors, 0);
  const f = path.join(d, 'koi.tscn'); assert.match(fs.readFileSync(f, 'utf8'), /res:\/\/aureus_fauna\/modelos\/koi\.glb/); fs.writeFileSync(f, 'mio'); await exportar({ modelos, motor: 'godot', ids: ['koi'], carpeta: c }); assert.equal(fs.readFileSync(f, 'utf8'), 'mio');
});
test('Unity: añade glTFast una vez, con copia, y respeta lo que había', async () => {
  const c = tmp(); for (const x of ['Assets', 'ProjectSettings', 'Packages']) fs.mkdirSync(path.join(c, x)); const m = path.join(c, 'Packages/manifest.json'), antes = '\uFEFF{"dependencies":{"com.unity.ugui":"1.0.0"},"testables":["x"]}'; fs.writeFileSync(m, antes); assert.equal(detectar(c), 'unity');
  const r = await exportar({ modelos, motor: 'unity', ids: ['atun'], carpeta: c }); assert.deepEqual(r.notas, ['gltfast']); const j = JSON.parse(fs.readFileSync(m)); assert.equal(j.dependencies['com.unity.cloud.gltfast'], '6.2.0'); assert.equal(j.dependencies['com.unity.ugui'], '1.0.0'); assert.deepEqual(j.testables, ['x']); assert.equal(fs.readFileSync(m + '.copia', 'utf8'), antes);
  assert.deepEqual((await exportar({ modelos, motor: 'unity', ids: ['atun'], carpeta: c })).notas, []); assert.ok(fs.existsSync(path.join(c, 'Assets/AureusFauna/Modelos/atun.glb')));
  await assert.rejects(exportar({ modelos, motor: 'godot', ids: ['atun'], carpeta: c }), /proyecto de Unity/);
});
test('terrestres: bucles, una sola vez y créditos', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const r = await exportar({ modelos, motor: 'godot', ids: ['panda', 'chital'], carpeta: c }), d = path.join(c, 'aureus_fauna'), n = json(fs.readFileSync(path.join(d, 'modelos/chital.glb'))).animations.map(a => a.name);
  assert.ok(n.includes('caminar-loop') && n.includes('morir') && !n.includes('morir-loop')); assert.ok(r.creditos); const t = fs.readFileSync(path.join(d, 'CREDITOS.txt'), 'utf8'); assert.match(t, /SIN USO COMERCIAL[\s\S]*Panda[\s\S]*USO LIBRE[\s\S]*Chital[\s\S]*esqueleto y animaciones/);
  assert.match(fs.readFileSync(path.join(d, 'panda.tscn'), 'utf8'), /autoplay = "caminar"/);
});
test('el catálogo es coherente: archivos, clips, créditos y movimientos de una vez', () => {
  const cs = fs.readFileSync(path.resolve(import.meta.dirname, '../plantillas/AureusFaunaImportador.cs'), 'utf8'); assert.equal(new Set(cat.map(x => x.id)).size, cat.length);
  for (const x of cat) { const j = json(fs.readFileSync(path.join(modelos, x.id + '.glb'))); assert.deepEqual(j.animations.map(a => a.name).sort(), [...x.clips].sort(), x.id); assert.ok(fs.existsSync(path.join(modelos, 'mini', x.id + '.webp')), x.id); assert.ok(!x.una?.includes(x.clips.at(-1)), x.id); for (const u of x.una || []) assert.ok(cs.includes(`"${u}"`), u); if (x.eje) assert.match(x.credito.licencia, /^CC-BY/); }
});
test('versión ligera: menos triángulos, mismas animaciones y mismo nombre', async () => {
  const l = cat.filter(x => x.ligera).map(x => x.id), tri = j => j.meshes.flatMap(m => m.primitives).reduce((n, p) => n + j.accessors[p.indices].count / 3, 0), t = {}; assert.ok(l.length >= 7);
  for (const ligera of [false, true]) { const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); await exportar({ modelos, motor: 'godot', ids: [...l, 'koi'], carpeta: c, ligera }); t[ligera] = [...l, 'koi'].map(i => fs.readFileSync(path.join(c, 'aureus_fauna/modelos', i + '.glb'))); }
  for (const [k, i] of l.entries()) { const a = json(t.false[k]), b = json(t.true[k]), huesos = j => { const h = new Set(j.skins[0].joints); return j.skins[0].joints.map(i => `${j.nodes[i].name}<${j.nodes[j.nodes.findIndex((x, k) => h.has(k) && x.children?.includes(i))]?.name}`).sort(); }; assert.ok(tri(b) < tri(a) * .5, i); assert.deepEqual(b.animations.map(x => x.name), a.animations.map(x => x.name)); assert.deepEqual(huesos(b), huesos(a), i); assert.equal((await validador.validateBytes(new Uint8Array(t.true[k]))).issues.numErrors, 0, i); }
  assert.ok(t.true.at(-1).equals(t.false.at(-1)));
});
test('errores claros', async () => {
  await assert.rejects(exportar({ modelos, motor: 'godot', ids: ['atun'], carpeta: null }), /carpeta/); await assert.rejects(exportar({ modelos, motor: 'godot', ids: ['nada'], carpeta: tmp() }), /animales/);
});
for (const parte of [0, 1, 2]) test(`anime: los 120 son válidos y se mueven igual que el realista (${parte + 1} de 3)`, async () => {
  for (const [k, x] of cat.entries()) if (k % 3 === parte) {
    const b = fs.readFileSync(path.join(modelos, 'anime', x.id + '.glb')), j = json(b), r = await validador.validateBytes(new Uint8Array(b)); assert.equal(r.issues.numErrors, 0, x.id + ' ' + JSON.stringify(r.issues.messages.slice(0, 3)));
    assert.ok(x.anime, x.id); assert.deepEqual(j.animations.map(a => a.name).sort(), [...x.clips].sort(), x.id); const n = j.materials.map(m => m.name); assert.ok(n.some(m => m.startsWith('linea')) && n.includes('ojo'), x.id);
  }
});
// Duracion y fotogramas de cada clip, y cuanto se abre el bucle (0 = el ultimo fotograma es igual al primero).
const ritmo = f => { const b = fs.readFileSync(f), j = json(b), d0 = 28 + b.readUInt32LE(12); return Object.fromEntries(j.animations.map(a => { let dur = 0, n = 0, salto = 0; for (const c of a.channels) { const s = a.samplers[c.sampler], t = j.accessors[s.input], o = j.accessors[s.output], v = j.bufferViews[o.bufferView]; dur = Math.max(dur, t.max[0]); n = Math.max(n, t.count);
  if (c.target.path === 'rotation') { const i = d0 + (v.byteOffset || 0) + (o.byteOffset || 0), real = o.componentType === 5126, w = real ? 4 : 2, p = v.byteStride || 4 * w, q = k => [0, 1, 2, 3].map(h => real ? b.readFloatLE(i + k * p + h * w) : b.readInt16LE(i + k * p + h * w) / 32767), x = q(0), y = q(o.count - 1); salto = Math.max(salto, 2 * Math.acos(Math.min(1, Math.abs(x.reduce((z, e, h) => z + e * y[h], 0)))) * 57.3); } } return [a.name, { dur, n, salto }]; })); };
test('movimiento: el anime va al mismo ritmo que el realista y los ciclos cierran sin salto', () => {
  for (const x of cat) { const R = ritmo(path.join(modelos, x.id + '.glb')), A = ritmo(path.join(modelos, 'anime', x.id + '.glb')); for (const c in R) { assert.ok(Math.abs(R[c].dur - A[c].dur) < .02, `${x.id} ${c}: ${R[c].dur} s y ${A[c].dur} s`);
    if (['caminar', 'trotar', 'correr', 'volar', 'nadar', 'aletear'].includes(c)) for (const [m, e] of [[R, 'realista'], [A, 'anime']]) { assert.ok(m[c].salto < 2, `${x.id} ${c} ${e}: salto de ${m[c].salto.toFixed(1)} grados`); assert.ok(m[c].n >= R[c].n * .95, `${x.id} ${c} ${e}: ${m[c].n} fotogramas de ${R[c].n}`); } } }
});
test('anime: se exporta junto al realista, con créditos y sombra propia', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const o = { modelos, motor: 'godot', ids: ['panda'], carpeta: c }; const r = await exportar({ ...o, anime: true }), d = path.join(c, 'aureus_fauna');
  assert.ok(r.creditos); assert.ok(!fs.existsSync(path.join(d, 'panda.tscn')));
  const lod = f => /generate_lods=false/.test(fs.readFileSync(path.join(d, 'modelos', f + '.glb.import'), 'utf8')); assert.ok(lod('panda_anime')); await exportar({ ...o, ids: ['koi', 'colibri'] }); assert.ok(lod('koi') && !lod('colibri')); assert.match(fs.readFileSync(path.join(d, 'panda_anime.tscn'), 'utf8'), /modelos\/panda_anime\.glb/); await exportar(o); assert.ok(fs.existsSync(path.join(d, 'panda.tscn')) && fs.existsSync(path.join(d, 'modelos/panda_anime.glb')));
  const u = tmp(); await exportar({ modelos, motor: 'unity', ids: ['koi'], carpeta: u, anime: true }); assert.ok(fs.existsSync(path.join(u, 'AureusFauna/AureusAnime.shader')) && fs.existsSync(path.join(u, 'AureusFauna/Modelos/koi_anime.glb')));
});
