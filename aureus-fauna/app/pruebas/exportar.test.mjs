import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { exportar, detectar } = req('../exportar.js'), validador = req('gltf-validator');
const modelos = path.resolve(import.meta.dirname, '../../modelos'), cat = JSON.parse(fs.readFileSync(path.join(modelos, 'catalogo.json'))), tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fauna-'));
const json = b => JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));

test('los modelos del catálogo son glTF válidos', async () => {
  for (const x of cat) { const r = await validador.validateBytes(new Uint8Array(fs.readFileSync(path.join(modelos, x.id + '.glb')))); assert.equal(r.issues.numErrors, 0, x.id + ' ' + JSON.stringify(r.issues.messages.slice(0, 3))); }
});
test('Godot: escenas, bucles y GLB válido', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const r = await exportar({ modelos, motor: 'godot', ids: ['colibri', 'koi'], carpeta: c }), d = path.join(c, 'aureus_fauna');
  assert.equal(r.proyecto, true); const b = fs.readFileSync(path.join(d, 'modelos/colibri.glb')); assert.deepEqual(json(b).animations.map(a => a.name).sort((a, b) => ['herido', 'morir'].includes(b) - ['herido', 'morir'].includes(a) || 0).map((n, i, l) => i < 2 ? l.slice(0, 2).sort()[i] : n), ['herido', 'morir', 'planear-loop', 'posado-loop', 'acicalarse-loop', 'dormir-loop', 'beber-loop', 'despegar', 'aterrizar', 'aletear-loop']); assert.equal((await validador.validateBytes(new Uint8Array(b))).issues.numErrors, 0);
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
  for (const x of cat) { const j = json(fs.readFileSync(path.join(modelos, x.id + '.glb'))); assert.deepEqual(j.animations.map(a => a.name).sort(), [...x.clips].sort(), x.id); assert.ok(fs.existsSync(path.join(modelos, 'mini', x.id + '.webp')), x.id); assert.ok(!x.una?.includes(x.clips.at(-1)), x.id); for (const u of x.una || []) assert.ok(cs.includes(`"${u}"`), u); if (x.eje && x.id !== 'pollito') assert.match(x.credito.licencia, /^CC-BY/); }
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
for (const parte of [0, 1, 2]) test(`anime: todos son válidos y se mueven igual que el realista (${parte + 1} de 3)`, async () => {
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
for (const sub of ['', 'anime/']) test(`versión lejana${sub && ' anime'}: válida, mínima, sin texturas y al mismo ritmo`, async () => {
  for (const x of cat) {
    const f = path.join(modelos, 'lejos', sub, x.id + '.glb'), b = fs.readFileSync(f), j = json(b), r = await validador.validateBytes(new Uint8Array(b)); assert.equal(r.issues.numErrors, 0, x.id + ' ' + JSON.stringify(r.issues.messages.slice(0, 3)));
    const p = j.meshes.flatMap(m => m.primitives); assert.equal(p.length, 1, x.id); assert.ok(j.accessors[p[0].indices].count / 3 <= (x.en_pies ? 1100 : 800) && !j.images && j.skins[0].joints.length <= 40 && b.length < 5e5, x.id); assert.ok('COLOR_0' in p[0].attributes);
    const C = ritmo(path.join(modelos, sub, x.id + '.glb')), L = ritmo(f); assert.deepEqual(Object.keys(L).sort(), Object.keys(C).sort(), x.id);
    for (const c in C) { assert.ok(Math.abs(C[c].dur - L[c].dur) < .02, `${x.id} ${c}: ${C[c].dur} s y ${L[c].dur} s`); if (['caminar', 'trotar', 'correr', 'volar', 'nadar', 'aletear'].includes(c)) assert.ok(L[c].salto < 2, `${x.id} ${c}: salto de ${L[c].salto.toFixed(1)} grados`); }
  }
});
test('gastar poco de lejos: escena _lod en Godot y componente en Unity; se puede quitar', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const o = { modelos, motor: 'godot', ids: ['vaca'], carpeta: c }, d = path.join(c, 'aureus_fauna'), f = path.join(d, 'vaca_lod.tscn');
  await exportar({ ...o, lejos: false }); assert.ok(!fs.existsSync(f) && !fs.existsSync(path.join(d, 'animal.gd'))); await exportar(o); const t = fs.readFileSync(f, 'utf8'); assert.match(t, /modelo_completo = "res:\/\/aureus_fauna\/modelos\/vaca\.glb"\nmovimiento = "caminar"\ndistancia = 34\.0/); assert.ok(fs.existsSync(path.join(d, 'animal.gd')) && fs.existsSync(path.join(d, 'vaca.tscn')));
  const n = json(fs.readFileSync(path.join(d, 'modelos/lejos/vaca.glb'))).animations.map(a => a.name); assert.ok(n.includes('caminar-loop') && n.includes('morir')); fs.writeFileSync(f, 'mio'); await exportar(o); assert.equal(fs.readFileSync(f, 'utf8'), 'mio');
  const u = tmp(); await exportar({ ...o, motor: 'unity', carpeta: u }); for (const x of ['AureusAnimal.cs', 'AureusRealista.shader', 'Editor/AureusFaunaImportador.cs', 'Modelos/vaca.glb', 'Modelos/Lejos/vaca.glb']) assert.ok(fs.existsSync(path.join(u, 'AureusFauna', x)), x);
});
test('voces: archivos, fichas, licencias y créditos completos', () => {
  const V = JSON.parse(fs.readFileSync(path.join(modelos, 'voces.json'))), usadas = new Set(); assert.deepEqual(cat.filter(x => x.voz).map(x => x.id).sort(), Object.keys(V.animales).sort());
  for (const [id, f] of Object.entries(V.animales)) { const x = cat.find(y => y.id === id); assert.ok(!['Peces', 'Tiburones', 'Rayas'].includes(x.grupo), id); assert.ok(f.cada[0] < f.cada[1] && f.alcance > 0 && f.tono > .5 && f.tono < 2, id); for (const m in f.mov) assert.ok(x.clips.includes(m), id + ' ' + m); for (const v of [f.voz, ...Object.values(f.mov)]) { assert.ok(V.voces[v]?.length, id + ' ' + v); usadas.add(v); } }
  assert.deepEqual([...usadas].sort(), Object.keys(V.voces).sort()); for (const x of cat.filter(x => ['Mamíferos', 'Reptiles y anfibios'].includes(x.grupo) && !x.id.startsWith('conejo'))) assert.ok(x.voz, x.id); // los conejos son mudos
  for (const a of Object.values(V.voces).flat()) { assert.equal(fs.readFileSync(path.join(modelos, 'voces', a.f + '.ogg')).toString('latin1', 0, 4), 'OggS'); assert.ok(a.autor && /^https?:/.test(a.fuente) && /^(CC0|CC-BY-(NC-)?\d\.0|dominio público)$/.test(a.licencia), a.f); assert.equal(a.nc, /NC/.test(a.licencia)); const [q, o, b] = a.paq; assert.ok(fs.statSync(path.join(modelos, `voces/paq${q}.mp3`)).size >= o + b && b > 1000, a.f); }
});
test('voces: Godot y Unity las reciben, se pueden quitar y las no comerciales se excluyen', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const o = { modelos, motor: 'godot', ids: ['lobo_gris', 'koi', 'chital'], carpeta: c }, d = path.join(c, 'aureus_fauna'), lee = f => fs.readFileSync(path.join(d, f), 'utf8');
  await exportar({ ...o, sonido: false }); assert.ok(!fs.existsSync(path.join(d, 'sonidos')) && !/Voz/.test(lee('lobo_gris.tscn'))); fs.appendFileSync(path.join(d, 'lobo_gris_lod.tscn'), '; mio');
  const r = await exportar(o); assert.equal(r.voces, 2); assert.match(lee('lobo_gris.tscn'), /name="Voz"[\s\S]*con_accion = PackedStringArray\("grunir", "morder"\)/); assert.ok(!/Voz/.test(lee('lobo_gris_lod.tscn'))); assert.ok(!/Voz/.test(lee('koi.tscn'))); assert.match(lee('chital.tscn'), /chital-1\.ogg/);
  for (const m of lee('lobo_gris.tscn').matchAll(/path="res:\/\/aureus_fauna\/([^"]+)"/g)) assert.ok(fs.existsSync(path.join(d, m[1])), m[1]); assert.match(lee('CREDITOS.txt'), /VOCES SIN USO COMERCIAL[\s\S]*chital-1\.ogg \(Chital[\s\S]*VOCES DE USO LIBRE[\s\S]*lobo-aullar-1\.ogg \(Lobo gris\)/);
  const n = tmp(), q = await exportar({ ...o, motor: 'unity', carpeta: n, comercial: true }), u = path.join(n, 'AureusFauna'); assert.equal(q.voces, 1); assert.ok(!fs.existsSync(path.join(u, 'Sonidos/chital-1.ogg')) && fs.existsSync(path.join(u, 'AureusVoz.cs')));
  await exportar({ ...o, motor: 'unity', carpeta: n, ids: ['vaca'], anime: true }); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(u, 'Sonidos/voces.json'))).animales.map(a => a.id), ['lobo_gris', 'vaca_anime']);
});
test('conducta: fichas completas y coherentes con los movimientos', () => {
  const Q = JSON.parse(fs.readFileSync(path.join(modelos, 'conducta.json'))), ids = new Set(cat.map(x => x.id)); assert.deepEqual(Object.keys(Q).sort(), [...ids].sort());
  for (const x of cat) { const q = Q[x.id]; assert.ok(['tierra', 'salta', 'suelo', 'vuela', 'nada'].includes(q.tipo) && ['evita', 'vadea', 'flota', 'vive'].includes(q.agua) && ['huir', 'ignorar', 'defenderse'].includes(q.jugador), x.id); assert.ok((q.velocidad[0] > 0 || q.vuela && !x.clips.includes('caminar') && !x.clips.includes('saltar')) && q.velocidad[2] > q.velocidad[0] && q.paso.every(v => v > 0 || q.tipo === 'tierra') && q.radio > 0 && q.alto > 0 && q.largo > 0, x.id);
    for (const c of Object.keys(q.calma)) assert.ok(x.clips.includes(c), `${x.id} ${c}`); for (const o of [...q.caza, ...q.teme, ...q.sigue]) assert.ok(ids.has(o), `${x.id} ${o}`); for (const p of q.caza) assert.ok(Q[p].teme.includes(x.id), `${p} no teme a ${x.id}`);
    if (['tierra', 'suelo'].includes(q.tipo)) assert.ok(Object.keys(q.calma).length, x.id); if (q.nado) assert.ok((x.clips.includes('nadar') || x.en_pies) && x.clips.includes('caminar') && q.calado > 0 && q.agua === 'flota', x.id); if (q.tipo === 'nada') assert.ok(x.clips.includes('nadar') && q.agua === 'vive', x.id); }
});
test('conducta: Godot y Unity la reciben, se actualizan las escenas sin tocar y se puede quitar', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); const o = { modelos, motor: 'godot', ids: ['pato', 'koi'], carpeta: c }, d = path.join(c, 'aureus_fauna'), lee = f => fs.readFileSync(path.join(d, f), 'utf8');
  await exportar({ ...o, conducta: false }); assert.ok(!/Cerebro/.test(lee('pato_lod.tscn')) && !fs.existsSync(path.join(d, 'DEMO.tscn'))); await exportar(o); for (const f of ['pato.tscn', 'pato_lod.tscn', 'koi_lod.tscn']) assert.match(lee(f), /name="Cerebro"[\s\S]*especie = "(pato|koi)"/); for (const f of ['cerebro.gd', 'demo.gd', 'DEMO.tscn']) assert.ok(fs.existsSync(path.join(d, f)), f); assert.ok(!/undefined|NaN/.test(lee('pato_lod.tscn') + lee('koi.tscn')));
  const n = tmp(), u = path.join(n, 'AureusFauna'); await exportar({ ...o, motor: 'unity', carpeta: n }); await exportar({ ...o, motor: 'unity', carpeta: n, ids: ['pata'], anime: true }); const j = JSON.parse(fs.readFileSync(path.join(u, 'Conducta/conducta.json'))).animales; assert.deepEqual(j.map(a => a.id), ['pato', 'koi', 'pata_anime']); assert.equal(j[2].especie, 'pata'); assert.ok(fs.existsSync(path.join(u, 'AureusCerebro.cs')) && fs.existsSync(path.join(u, 'AureusSusto.cs')));
});
test('aves que se posan, sueño, sed y hora de actividad', async () => {
  const Q = JSON.parse(fs.readFileSync(path.join(modelos, 'conducta.json')));
  for (const x of cat) {
    const q = Q[x.id]; assert.ok([0, 1, 2].includes(q.actividad), x.id); for (const c of [q.bebe, q.duerme]) assert.ok(c === '' || x.clips.includes(c), `${x.id} ${c}`);
    if (q.actividad !== 2) assert.ok(q.duerme, `${x.id} no duerme`);
    if (x.en_pies) { for (const c of ['posado', 'dormir', 'beber', 'acicalarse', 'despegar', 'aterrizar']) assert.ok(x.clips.includes(c), `${x.id} ${c}`); assert.ok(q.vuela[1] > q.vuela[0] && q.vuela[0] > 0 && [0, 1, 2].includes(q.percha) && q.radio_suelo > 0, x.id); }
  }
  assert.equal(cat.filter(x => x.en_pies).length, 29); assert.deepEqual(['buho_real', 'lobo_gris', 'raton'].map(i => Q[i].actividad), [1, 1, 1]); assert.equal(Q.oveja.actividad, 0);
  for (const i of ['gorrion', 'petirrojo', 'azulejo', 'mirlo', 'canario']) assert.ok(Q[i].vuela && Q[i].duerme === 'dormir' && Q[i].bebe === 'beber', i);
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); await exportar({ modelos, motor: 'godot', ids: ['aguila', 'gorrion'], carpeta: c }); for (const f of ['aguila', 'gorrion_lod']) { const t = fs.readFileSync(path.join(c, 'aureus_fauna', f + '.tscn'), 'utf8'); for (const k of ['ratos_de_vuelo', 'percha', 'actividad', 'bebe', 'duerme']) assert.match(t, new RegExp(`\\n${k} = `), `${f} ${k}`); }
  const n = tmp(); await exportar({ modelos, motor: 'unity', ids: ['aguila'], carpeta: n }); const j = JSON.parse(fs.readFileSync(path.join(n, 'AureusFauna/Conducta/conducta.json'))).animales[0]; assert.ok(j.ratosDeVuelo.y > j.ratosDeVuelo.x && j.percha === 2 && j.duerme === 'dormir' && j.radioSuelo > 0);
});
test('las escenas de versiones anteriores que no se han tocado se ponen al dia', async () => {
  const { createRequire } = await import('node:module'), { huella } = createRequire(import.meta.url)('../huellas.js'), H = JSON.parse(fs.readFileSync(new URL('../huellas.json', import.meta.url)));
  const vieja = '[gd_scene load_steps=2 format=3]\n\n[ext_resource type="PackedScene" path="res://aureus_fauna/modelos/gorrion.glb" id="1"]\n\n[node name="Gorrion" instance=ExtResource("1")]\n\n[node name="AnimationPlayer" parent="." index="1"]\nautoplay = "aletear"\n';
  assert.ok(H.length > 1500 && H.includes(huella(vieja)), 'la escena de la 1.3'); const c = tmp(), d = path.join(c, 'aureus_fauna'); fs.writeFileSync(path.join(c, 'project.godot'), ''); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'gorrion.tscn'), vieja); fs.writeFileSync(path.join(d, 'paloma.tscn'), vieja + '# mio');
  await exportar({ modelos, motor: 'godot', ids: ['gorrion', 'paloma'], carpeta: c }); assert.match(fs.readFileSync(path.join(d, 'gorrion.tscn'), 'utf8'), /Cerebro/); assert.match(fs.readFileSync(path.join(d, 'paloma.tscn'), 'utf8'), /# mio/);
});
test('vida y golpes: todos los animales se quejan, mueren y tienen vida', () => {
  const Q = JSON.parse(fs.readFileSync(path.join(modelos, 'conducta.json')));
  for (const x of cat) { for (const c of ['herido', 'morir']) assert.ok(x.clips.includes(c) && x.una.includes(c), `${x.id} ${c}`); assert.ok(Q[x.id].vida > 0 && Q[x.id].dano >= 0, x.id); if (Q[x.id].caza.length) assert.ok(Q[x.id].dano > 0, `${x.id} caza sin hacer dano`); }
});
test('zonas: una escena por bioma, en el orden de zona.gd, y solo con especies que existen', async () => {
  const c = tmp(); fs.writeFileSync(path.join(c, 'project.godot'), ''); await exportar({ modelos, motor: 'godot', ids: ['gallina', 'pollito'], carpeta: c }); const d = path.join(c, 'aureus_fauna'), z = fs.readFileSync(path.join(d, 'zona.gd'), 'utf8');
  const B = z.match(/enum Bioma \{ (.*?) \}/)[1].split(', ').map(b => b.toLowerCase()); assert.deepEqual(fs.readdirSync(path.join(d, 'zonas')).sort(), B.map(b => b[0].toUpperCase() + b.slice(1) + '.tscn').sort());
  B.forEach((b, i) => assert.match(fs.readFileSync(path.join(d, 'zonas', b[0].toUpperCase() + b.slice(1) + '.tscn'), 'utf8'), new RegExp(`bioma = ${i}\\n`)));
  const ids = new Set(cat.map(x => x.id)), T = z.slice(z.indexOf('const QUIEN'), z.indexOf('var _carpeta')), U = [...T.matchAll(/"([a-z_]+)"/g)].map(m => m[1]); for (const u of U) assert.ok(ids.has(u), u); for (const i of ids) assert.ok(U.includes(i), `${i} no sale en ninguna zona`);
  assert.match(fs.readFileSync(path.join(d, 'gallina_lod.tscn'), 'utf8'), /vida_maxima = 10\.0\ndano = 2\.0/); assert.ok(fs.existsSync(path.join(d, 'DEMO_ZONAS.tscn')));
});
