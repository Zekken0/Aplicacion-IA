const { app, BrowserWindow, dialog, ipcMain, protocol, net, shell, Menu, session } = require('electron');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const tools = require('./tools.cjs');
const { projectInfo, refFor, refPath, insideDir } = require('./projects.cjs');

const DIST = path.join(__dirname, '..', 'dist');
const MODELS = ['glb', 'gltf', 'fbx', 'obj', 'stl', 'dae'], PREFABS = ['prefab', 'tscn', 'scn', 'uasset'], IMAGES = ['png', 'jpg', 'jpeg', 'webp', 'bmp'], RAW = ['raw', 'r16'];
const UA = { 'User-Agent': 'TerraForja/' + app.getVersion(), Accept: 'application/json, */*' };
let win, dirty = false, forceClose = false, exportDir = null, pendingFile = null;
const folders = new Map(); // carpetas que el usuario abrió: token -> ruta
const photos = new Map(); // fotos elegidas: identificador -> ruta
const SHARED = ['montanas', 'naturaleza', 'construcciones', 'entorno', 'Assets/Entorno']; // carpetas que van en la raíz del proyecto
const savedPaths = new Set(); // proyectos elegidos en un diálogo durante esta sesión

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.exit();

// Busca un archivo por su ruta relativa y, si no está, por su nombre en la carpeta o en subcarpetas próximas.
async function findNear(dir, rel) {
  const direct = path.resolve(dir, rel);
  if (insideDir(dir, direct) && existsSync(direct)) return direct;
  const name = path.basename(rel.replace(/\\/g, '/')).toLowerCase();
  const walk = async (d, depth) => {
    const list = await fs.readdir(d, { withFileTypes: true }).catch(() => []);
    for (const e of list) if (e.isFile() && e.name.toLowerCase() === name) return path.join(d, e.name);
    if (depth < 2) for (const e of list) if (e.isDirectory()) { const r = await walk(path.join(d, e.name), depth + 1); if (r) return r; }
    return null;
  };
  return walk(dir, 0);
}

async function serve(req) {
  const parts = decodeURIComponent(new URL(req.url).pathname).split('/').filter(Boolean);
  if (parts[0] === '__archivos') {
    const dir = folders.get(parts[1]), ext = path.extname(parts.at(-1)).slice(1).toLowerCase();
    if (!dir || ![...IMAGES, 'tga', 'tif', 'tiff', 'bin', 'mtl'].includes(ext)) return new Response(null, { status: 404 });
    const f = await findNear(dir, parts.slice(2).join('/'));
    return f ? net.fetch(pathToFileURL(f).href) : new Response(null, { status: 404 });
  }
  const file = path.resolve(DIST, parts.join('/') || 'index.html');
  if (!insideDir(DIST, file) || !existsSync(file)) return new Response(null, { status: 404 });
  return net.fetch(pathToFileURL(file).href);
}

async function readFiles(paths) {
  const out = [];
  for (const p of paths) {
    const ext = path.extname(p).slice(1).toLowerCase(), name = path.basename(p, path.extname(p));
    if (PREFABS.includes(ext)) out.push({ kind: 'prefab', name, ext, ref: refFor(p) });
    else if (MODELS.includes(ext) || IMAGES.includes(ext) || RAW.includes(ext)) {
      const token = randomUUID(); folders.set(token, path.dirname(p));
      out.push({ kind: MODELS.includes(ext) ? 'model' : 'image', name, ext, token, data: await fs.readFile(p), ref: refFor(p) });
    } else if (ext === 'terraforja') { savedPaths.add(p); out.push({ kind: 'project', path: p, data: await fs.readFile(p) }); }
    else out.push({ kind: 'unknown', name: path.basename(p) });
  }
  return out;
}

function createWindow() {
  win = new BrowserWindow({ width: 1500, height: 920, minWidth: 1080, minHeight: 680, show: false, backgroundColor: '#1d1f1e', title: 'TerraForja', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && i.key === 'F12') win.webContents.toggleDevTools(); if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.on('close', (e) => {
    if (!dirty || forceClose) return;
    e.preventDefault();
    const r = dialog.showMessageBoxSync(win, { type: 'question', message: 'Hay cambios sin guardar', detail: 'Si cierras ahora, se perderán.', buttons: ['Guardar y cerrar', 'Cerrar sin guardar', 'Cancelar'], cancelId: 2, defaultId: 0 });
    if (r === 0) win.webContents.send('ui:save-and-close');
    if (r === 1) { forceClose = true; win.close(); }
  });
  win.loadURL('app://terraforja/index.html');
}

const handle = (ch, f) => ipcMain.handle(ch, (_, ...a) => f(...a));
const pick = async (opts) => { const r = await dialog.showOpenDialog(win, opts); return r.canceled ? [] : r.filePaths; };

handle('project:open', async () => {
  const [p] = await pick({ title: 'Abrir mapa', properties: ['openFile'], filters: [{ name: 'Mapa de TerraForja', extensions: ['terraforja'] }] });
  return p ? (await readFiles([p]))[0] : null;
});
handle('project:save', async (target, data, name) => {
  let p = target && savedPaths.has(target) ? target : null;
  if (!p) {
    const r = await dialog.showSaveDialog(win, { title: 'Guardar mapa', defaultPath: `${name}.terraforja`, filters: [{ name: 'Mapa de TerraForja', extensions: ['terraforja'] }] });
    if (r.canceled) return null;
    p = r.filePath.endsWith('.terraforja') ? r.filePath : r.filePath + '.terraforja'; savedPaths.add(p);
  }
  // Se escribe aparte y se renombra: un corte a mitad no estropea el mapa anterior.
  await fs.writeFile(p + '.tmp', data); await fs.rename(p + '.tmp', p);
  return p;
});
const FILTERS = {
  models: [{ name: 'Modelos y prefabs', extensions: [...MODELS, ...PREFABS] }],
  texture: [{ name: 'Imágenes', extensions: IMAGES }],
  heightmap: [{ name: 'Mapas de altura', extensions: ['png', 'jpg', 'webp', ...RAW] }],
};
handle('files:pick', async (kind, multi) => readFiles(await pick({ properties: multi ? ['openFile', 'multiSelections'] : ['openFile'], filters: FILTERS[kind] })));
handle('files:read', (paths) => readFiles(paths.filter((p) => typeof p === 'string').slice(0, 200)));

handle('export:target', async (engine, slug) => {
  const text = { godot: 'Elige la carpeta de tu proyecto de Godot (o una vacía para crear uno)', unity: 'Elige la carpeta de tu proyecto de Unity', unreal: 'Elige la carpeta de tu proyecto de Unreal', glb: 'Elige dónde guardar el archivo GLB' }[engine];
  const [dir] = await pick({ title: text, properties: ['openDirectory', 'createDirectory'] });
  if (!dir) return null;
  const info = projectInfo(engine, dir, slug);
  exportDir = info.dir;
  return { ...info, exists: engine === 'glb' ? existsSync(path.join(info.dir, slug + '.glb')) : existsSync(info.dir) };
});
handle('export:refs', (engine, root, refs) => Object.fromEntries(refs.map((r) => { const p = root && refPath(engine, root, r); return [r, !!p && existsSync(p)]; })));
handle('export:write', async (files, root, newGodot) => {
  if (!exportDir) throw new Error('Primero elige una carpeta.');
  for (const [rel, data] of files) {
    if (rel.startsWith('raiz:')) {
      const r = rel.slice(5), top = SHARED.find((d) => r.startsWith(d + '/')), p = path.resolve(root || '', r);
      if (!root || !top || !insideDir(path.join(root, top), p)) throw new Error('Ruta de exportación no válida: ' + rel);
      // Las montañas y árboles pueden estar ya en el juego, quizá retocados: no se pisan.
      if (!/entorno$/i.test(top) && existsSync(p)) continue;
      await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, data); continue;
    }
    const p = path.resolve(exportDir, rel), editor = ['../Editor/TerraForjaImporter.cs', '../CicloAmbiente.cs', '../SeguirCamara.cs', '../LuzViva.cs', '../ZonasAmbiente.cs'].includes(rel); // guiones comunes a todos los mapas de Unity
    if (!editor && !insideDir(exportDir, p)) throw new Error('Ruta de exportación no válida: ' + rel);
    await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, data);
  }
  if (newGodot && root && !existsSync(path.join(root, 'project.godot'))) await fs.writeFile(path.join(root, 'project.godot'), newGodot);
  return exportDir;
});
handle('tools:list', () => tools.available());
const withPhoto = (o) => { if (o.photo && !photos.has(o.photo)) throw new Error('Elige la foto de nuevo.'); return { ...o, photo: photos.get(o.photo) }; };
handle('tools:plant', (o) => tools.makePlant(withPhoto(o)));
handle('tools:plant-scene', (o, name) => tools.makePlantScene(withPhoto(o), name));
handle('tools:sky', (o) => tools.makeSky(o));
handle('tools:project', async () => { const [p] = await pick({ title: 'Proyecto del Generador de árboles', properties: ['openFile'], filters: [{ name: 'Árbol, planta o roca', extensions: ['arbol', 'cesped', 'roca'] }] }); return p ? { kind: { '.arbol': 'modelo', '.roca': 'roca' }[path.extname(p).toLowerCase()] || 'cesped', name: path.basename(p, path.extname(p)), text: await fs.readFile(p, 'utf8') } : null; });
handle('tools:environment', (o) => tools.makeEnvironment(o));
handle('tools:open', (t) => tools.open(t));
handle('tools:photo', async () => { const [p] = await pick({ title: 'Foto de un árbol', properties: ['openFile'], filters: [{ name: 'Fotos', extensions: ['jpg', 'jpeg', 'png'] }] }); if (!p) return null; const id = randomUUID(); photos.set(id, p); return { id, name: path.basename(p, path.extname(p)) }; });
handle('export:show', () => { if (exportDir) shell.openPath(exportDir); });
handle('ui:confirm', async (message, detail, ok) => (await dialog.showMessageBox(win, { type: 'question', message, detail, buttons: [ok, 'Cancelar'], cancelId: 1, defaultId: 0 })).response === 0);

// Catálogo en línea de Poly Haven (CC0). Sus condiciones piden identificar la app y nombrar la fuente.
let polyCache = null;
const get = async (u) => { const r = await net.fetch(u, { headers: UA }); if (!r.ok) throw new Error(`Poly Haven respondió ${r.status}`); return r; };
handle('poly:list', async () => (polyCache ||= Object.entries(await (await get('https://api.polyhaven.com/assets?type=textures')).json()).map(([id, a]) => ({ id, name: a.name, cats: a.categories, thumb: a.thumbnail_url, downloads: a.download_count })).sort((a, b) => b.downloads - a.downloads)));
handle('poly:download', async (id) => {
  if (!/^[\w-]+$/.test(id)) throw new Error('Identificador no válido');
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json(), url = (f.Diffuse || f.diffuse || f.Color)?.['1k']?.jpg?.url;
  if (!url || new URL(url).hostname !== 'dl.polyhaven.org') throw new Error('Esta textura no tiene imagen de color.');
  return new Uint8Array(await (await get(url)).arrayBuffer());
});

ipcMain.on('ui:dirty', (_, d, title) => { dirty = !!d; win?.setTitle(`${d ? '● ' : ''}${String(title)} - TerraForja`); });
ipcMain.on('ui:close', () => { forceClose = true; win.close(); });
const sendFile = async (p) => { try { win.webContents.send('project:opened', (await readFiles([p]))[0]); } catch (e) { dialog.showErrorBox('No se pudo abrir el mapa', e.message); } };
ipcMain.on('ui:ready', () => { if (pendingFile) sendFile(pendingFile); pendingFile = null; });
const fromArgs = (argv) => argv.slice(1).find((a) => a.toLowerCase().endsWith('.terraforja') && existsSync(a));
app.on('second-instance', (_, argv) => { if (win.isMinimized()) win.restore(); win.focus(); const f = fromArgs(argv); if (f) sendFile(f); });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  tools.setBase(app.isPackaged ? path.join(process.resourcesPath, 'herramientas') : path.join(__dirname, '..', 'herramientas'), path.join(app.getPath('userData'), 'generado'));
  protocol.handle('app', serve);
  session.defaultSession.setPermissionRequestHandler((_, perm, cb) => cb(perm === 'pointerLock' || perm === 'fullscreen'));
  pendingFile = fromArgs(process.argv);
  createWindow();
});
