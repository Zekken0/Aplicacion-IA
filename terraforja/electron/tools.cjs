// Programas propios que TerraForja usa por dentro: Generador de árboles y Entorno Studio.
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const EXE = { arboles: 'GeneradorArboles.exe', entorno: 'EntornoStudio.exe' };
let base = '';
const setBase = (d) => { base = d; };
const exePath = (tool) => path.join(base, EXE[tool]);
const available = () => Object.fromEntries(Object.keys(EXE).map((k) => [k, existsSync(exePath(k)) && (process.platform === 'win32' || !!process.env.TERRAFORJA_WINE)]));

// En las pruebas sobre Linux se ejecutan a través de Wine.
function launch(tool, args, opts) {
  if (!available()[tool]) throw new Error('Esta herramienta solo funciona en Windows.');
  const wine = process.env.TERRAFORJA_WINE;
  return wine ? spawn(wine, [exePath(tool), ...args], opts) : spawn(exePath(tool), args, opts);
}

function run(tool, args, cwd) {
  return new Promise((ok, fail) => {
    const p = launch(tool, args, { cwd, windowsHide: true }); let text = '';
    const timer = setTimeout(() => { p.kill(); fail(new Error('La herramienta tardó demasiado.')); }, 120000);
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { text = (text + d).slice(-4000); });
    p.on('error', (e) => { clearTimeout(timer); fail(e); });
    p.on('close', (code) => { clearTimeout(timer); if (code === 0) ok(text); else fail(Object.assign(new Error(text.trim().split('\n').pop() || `La herramienta terminó con el código ${code}.`), { tool: true })); });
  });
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

// Devuelve el modelo para el editor y los archivos de su versión optimizada para Godot.
function makePlant({ kind, index, seed, detail, photo, height }) {
  if (!['modelo', 'cesped'].includes(kind) || !Number.isInteger(index) || !Number.isInteger(seed)) throw new Error('Opciones no válidas.');
  return inTemp(async (dir) => {
    const what = photo ? ['--foto', photo, '--alto', String(Number(height) || 10)] : [`--${kind}`, String(index)];
    const name = `planta_${Date.now().toString(36)}`;
    await fs.mkdir(path.join(dir, 'a')); await fs.mkdir(path.join(dir, 'b'));
    const solid = kind === 'modelo' ? ['--colision'] : [];
    await Promise.all([
      run('arboles', [...what, '--semilla', String(seed), '--exportar', 'x.glb', '--lods'], path.join(dir, 'a')),
      run('arboles', [...what, '--semilla', String(seed), '--exportar', `${name}.glb`, '--juego', 'media', ...solid], path.join(dir, 'b')),
    ]);
    const level = ['x.glb', 'x_LOD1.glb', 'x_LOD2.glb'][{ alto: 0, medio: 1, ligero: 2 }[detail] ?? 1], file = [level, 'x.glb'].map((f) => path.join(dir, 'a', f)).find(existsSync);
    const pack = (await readTree(path.join(dir, 'b'))).filter(([f]) => !f.endsWith('_LEEME.txt'));
    return { glb: await fs.readFile(file), pack, scene: `${name}_juego.tscn` };
  });
}

// Entorno Studio espera los argumentos en UTF-8, pero Windows se los da en la página de
// códigos del sistema. Si no reconoce un nombre con tilde, se envía ya codificado.
const mojibake = (s) => Buffer.from(s, 'utf8').toString('latin1');
function makeEnvironment({ cielo, clima, agua }) {
  const args = (f) => [...(cielo ? ['--estilo', f(cielo)] : []), ...(agua ? ['--estilo', f(`agua:${agua}`)] : []), ...(clima ? ['--clima', f(clima)] : []), '--exportar', 'e'];
  return inTemp(async (dir) => {
    try { await run('entorno', args((s) => s), dir); }
    catch (e) { if (!e.tool || !/No existe el/.test(e.message)) throw e; await run('entorno', args(mojibake), dir); }
    return readTree(path.join(dir, 'e'));
  });
}
const open = (tool) => { launch(tool, [], { detached: true, stdio: 'ignore', cwd: os.homedir() }).unref(); };
module.exports = { setBase, available, makePlant, makeEnvironment, open, mojibake };
