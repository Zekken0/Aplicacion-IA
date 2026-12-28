// Programas propios que TerraForja usa por dentro: Generador de árboles y Entorno Studio.
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const v8 = require('node:v8');
const { createHash } = require('node:crypto');

const EXE = { arboles: 'GeneradorArboles.exe', entorno: 'EntornoStudio.exe' };
let base = '', cache = '';
const setBase = (d, c) => { base = d; cache = c; };
const exePath = (tool) => path.join(base, EXE[tool]);
const available = () => Object.fromEntries(Object.keys(EXE).map((k) => [k, existsSync(exePath(k)) && (process.platform === 'win32' || !!process.env.TERRAFORJA_WINE)]));

// En las pruebas sobre Linux se ejecutan a través de Wine.
function launch(tool, args, opts) {
  if (!available()[tool]) throw new Error('Esta herramienta solo funciona en Windows.');
  const wine = process.env.TERRAFORJA_WINE;
  return wine ? spawn(wine, [exePath(tool), ...args], opts) : spawn(exePath(tool), args, opts);
}
function start(tool, args, cwd) {
  return new Promise((ok, fail) => {
    const p = launch(tool, args, { cwd, windowsHide: true }); let text = '';
    const timer = setTimeout(() => { p.kill(); fail(new Error('La herramienta tardó demasiado.')); }, 120000);
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { text = (text + d).slice(-4000); });
    p.on('error', (e) => { clearTimeout(timer); fail(e); });
    p.on('close', (code) => { clearTimeout(timer); if (code === 0) ok(text); else fail(Object.assign(new Error(text.trim().split('\n').pop() || `La herramienta terminó con el código ${code}.`), { tool: true })); });
  });
}
// Como mucho tres a la vez, para no saturar el equipo.
let busy = 0; const queue = [];
async function run(...a) {
  if (busy >= 3) await new Promise((r) => queue.push(r));
  busy++;
  try { return await start(...a); } finally { busy--; queue.shift()?.(); }
}

async function readTree(dir, rel = '') {
  const out = [];
  for (const e of await fs.readdir(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await readTree(dir, r))); else out.push([r, await fs.readFile(path.join(dir, r))]);
  }
  return out;
}
async function inTemp(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'terraforja-'));
  try { return await fn(dir); } finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); }
}
// Guarda en disco lo ya generado: la segunda vez es inmediato.
// La versión del programa entra en la clave: al actualizarlo se vuelve a generar todo.
async function cached(kind, key, names, make) {
  const { size } = await fs.stat(exePath(kind === 'cielos' ? 'entorno' : 'arboles')), dir = path.join(cache, kind), id = createHash('sha1').update(`${size}\n${key}`).digest('hex'), files = names.map((n) => path.join(dir, `${id}.${n}`));
  if (files.every(existsSync)) return Promise.all(files.map((f) => fs.readFile(f)));
  const data = await make(); await fs.mkdir(dir, { recursive: true });
  await Promise.all(files.map((f, i) => fs.writeFile(f, data[i])));
  return data;
}

const FILES = { modelo: 'p.arbol', cesped: 'p.cesped', roca: 'p.roca' };
// Escribe el proyecto del generador y devuelve los argumentos para usarlo.
async function plantArgs(dir, { kind, text, photo, height }) {
  if (photo) return ['--foto', photo, '--alto', String(Number(height) || 10)];
  if (!FILES[kind] || typeof text !== 'string' || text.length > 5000000) throw new Error('Planta no válida.');
  const file = FILES[kind]; await fs.writeFile(path.join(dir, file), text);
  return { modelo: ['--proyecto', file], cesped: ['--cesped', '0', '--terreno', file], roca: ['--roca', file] }[kind];
}
// Modelo para el editor: versión media de cerca y ligera de lejos.
async function makePlant(o) {
  const make = () => inTemp(async (dir) => {
    await run('arboles', [...(await plantArgs(dir, o)), '--exportar', 'x.glb', '--lods'], dir);
    const read = (names) => fs.readFile(names.map((f) => path.join(dir, f)).find(existsSync));
    return [await read(['x_LOD1.glb', 'x.glb']), await read(['x_LOD2.glb', 'x_LOD1.glb', 'x.glb'])];
  });
  const [near, far] = o.photo ? await make() : await cached('plantas', `${o.kind}\n${o.text}`, ['cerca.glb', 'lejos.glb'], make);
  return { near, far };
}
// Escena optimizada para Godot, con viento, sonido y niveles de detalle.
async function makePlantScene(o, name) {
  if (!/^[\w-]{1,80}$/.test(name)) throw new Error('Nombre no válido.');
  const make = () => inTemp(async (dir) => {
    const args = await plantArgs(dir, o), out = path.join(dir, 'b'); await fs.mkdir(out);
    for (const f of Object.values(FILES)) if (existsSync(path.join(dir, f))) await fs.rename(path.join(dir, f), path.join(out, f));
    await run('arboles', [...args, '--exportar', `${name}.glb`, '--juego', 'media', ...(o.kind === 'cesped' ? [] : ['--colision'])], out);
    return { scene: `${name}_juego.tscn`, files: (await readTree(out)).filter(([f]) => !/(_LEEME\.txt|^p\.(arbol|cesped|roca))$/.test(f)) };
  });
  if (o.photo) return make();
  const [data] = await cached('escenas', `${name}\n${o.kind}\n${o.text}`, ['bin'], async () => [v8.serialize(await make())]);
  return v8.deserialize(data);
}

// Entorno Studio espera los argumentos en UTF-8, pero Windows se los da en la página de
// códigos del sistema. Si no reconoce un nombre con tilde, se envía ya codificado.
const mojibake = (s) => Buffer.from(s, 'utf8').toString('latin1');
function makeEnvironment({ cielo, clima, agua, mezcla = 1 }) {
  const args = (f) => [...(cielo ? ['--estilo', f(cielo)] : []), ...(agua ? ['--estilo', f(`agua:${agua}`)] : []), ...(clima ? ['--clima', f(clima)] : []), ...(clima && mezcla < 1 ? ['--mezcla', String(Number(mezcla))] : []), '--exportar', 'e'];
  return inTemp(async (dir) => {
    try { await run('entorno', args((s) => s), dir); }
    catch (e) { if (!e.tool || !/No existe el/.test(e.message)) throw e; await run('entorno', args(mojibake), dir); }
    return readTree(path.join(dir, 'e'));
  });
}
// Solo lo que necesita el editor para enseñar un cielo.
async function makeSky({ cielo, clima, mezcla = 1 }) {
  const names = ['cielo_panorama.hdr', 'cielo.tscn', 'cielo_environment.tres', 'clima.tscn'];
  const [hdr, scene, entorno, tiempo] = await cached('cielos', `${cielo}\n${clima || ''}\n${clima ? mezcla : 1}`, ['hdr', 'tscn', 'tres', 'clima'], async () => { const f = new Map(await makeEnvironment({ cielo, clima, mezcla })); return names.map((n) => f.get(`godot/entorno/${n}`) || Buffer.alloc(0)); });
  return { hdr, scene: scene.toString('utf8'), entorno: entorno.toString('utf8'), tiempo: tiempo.toString('utf8') };
}
const open = (tool) => { launch(tool, [], { detached: true, stdio: 'ignore', cwd: os.homedir() }).unref(); };
module.exports = { setBase, available, makePlant, makePlantScene, makeEnvironment, makeSky, open, mojibake };
