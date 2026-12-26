const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const { exportar, detectar } = require('./exportar.js');

const EMPAQUETADA = app.isPackaged, NM = path.join(__dirname, 'node_modules');
const WEB = EMPAQUETADA ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..');
// En desarrollo se leen los archivos del repositorio; empaquetada, los de resources/web.
const SITIOS = EMPAQUETADA ? {} : { three: path.join(NM, 'three') };
const LETRAS = { 'figtree.woff2': '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'marcellus.woff2': '@fontsource/marcellus/files/marcellus-latin-400-normal.woff2' };
const CSS = `<style>@font-face{font-family:Figtree;src:url(letra/figtree.woff2);font-weight:300 900}@font-face{font-family:Marcellus;src:url(letra/marcellus.woff2)}</style>`;

protocol.registerSchemesAsPrivileged([{ scheme: 'fauna', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

function archivo(ruta) {
  const [a, ...r] = ruta.split('/');
  if (!EMPAQUETADA && a === 'letra') return LETRAS[r[0]] ? path.join(NM, LETRAS[r[0]]) : null;
  const base = SITIOS[a] || path.join(WEB, a), f = path.resolve(base, ...r);
  return f === path.resolve(base) || f.startsWith(path.resolve(base) + path.sep) ? f : null;
}

function servir(pet) {
  const ruta = decodeURIComponent(new URL(pet.url).pathname).replace(/^\/+/, '') || 'visor.html';
  if (ruta === 'visor.html') {
    const h = fs.readFileSync(path.join(WEB, 'visor.html'), 'utf8')
      .replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, CSS)
      .replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/', 'fauna://app/three/');
    return new Response(h, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'self' fauna: blob: data:; script-src 'self' fauna: 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' fauna: blob: data:" } });
  }
  const f = archivo(ruta);
  if (!f || !fs.existsSync(f)) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(f).toString());
}

const AJUSTES = () => path.join(app.getPath('userData'), 'ajustes.json');
const leer = () => { try { return JSON.parse(fs.readFileSync(AJUSTES(), 'utf8')); } catch { return {}; } };
const guardar = o => fs.writeFileSync(AJUSTES(), JSON.stringify({ ...leer(), ...o }));
let ventana, exportada = null;

ipcMain.handle('ajustes', () => { const a = leer(); return a.carpeta && fs.existsSync(a.carpeta) ? { ...a, proyecto: detectar(a.carpeta) } : { motor: a.motor }; });
ipcMain.handle('carpeta', async () => {
  const r = await dialog.showOpenDialog(ventana, { title: 'Carpeta del proyecto', buttonLabel: 'Usar esta carpeta', defaultPath: leer().carpeta, properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null;
  guardar({ carpeta: r.filePaths[0] }); return { carpeta: r.filePaths[0], proyecto: detectar(r.filePaths[0]) };
});
ipcMain.handle('exportar', async (e, { motor, ids, paquete, ligera, anime, lejos, sonido, conducta, comercial }) => {
  const { carpeta } = leer(); guardar({ motor });
  try {
    const r = await exportar({ modelos: path.join(WEB, 'modelos'), motor, ids, carpeta, paquete, ligera, anime, lejos, sonido, conducta, comercial, avance: n => e.sender.send('avance', n) });
    exportada = r.destino; return r;
  } catch (x) { return { error: { ENOSPC: 'No queda espacio en el disco.', EACCES: 'No hay permiso para escribir en esa carpeta.', EPERM: 'No hay permiso para escribir en esa carpeta. Si el proyecto está abierto, ciérralo y prueba otra vez.', EBUSY: 'Otro programa está usando los archivos. Cierra el proyecto y prueba otra vez.' }[x.code] || x.message }; }
});
ipcMain.handle('abrir', () => exportada && shell.openPath(exportada));

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
app.whenReady().then(() => {
  protocol.handle('fauna', servir);
  ventana = new BrowserWindow({ width: 1360, height: 840, minWidth: 420, minHeight: 560, backgroundColor: '#07202f', autoHideMenuBar: true, icon: path.join(__dirname, 'icono.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs') } });
  if (EMPAQUETADA) ventana.removeMenu();
  ventana.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/sketchfab\.com\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  ventana.webContents.on('will-navigate', e => e.preventDefault());
  ventana.loadURL('fauna://app/visor.html');
});
app.on('window-all-closed', () => app.quit());
