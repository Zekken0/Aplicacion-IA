import { app, BrowserWindow, dialog, ipcMain, nativeImage, net, protocol, safeStorage, session, shell } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Biblioteca, nombreArchivo } from './biblioteca.js';
import { generaIA } from './ia.js';
import { Suno } from './suno.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = 'app://forja';
if (process.env.FORJA_DATOS) app.setPath('userData', process.env.FORJA_DATOS); // para las pruebas

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let ventana, biblio, suno;
const archivoClave = () => path.join(app.getPath('userData'), 'clave.bin');
async function leeClave() {
  try { return safeStorage.decryptString(await fs.readFile(archivoClave())); } catch { return ''; }
}

function sirve(req) {
  const ruta = path.resolve(RAIZ, '.' + decodeURIComponent(new URL(req.url).pathname));
  const permitida = ['ui', 'sintesis'].some((d) => ruta.startsWith(path.join(RAIZ, d) + path.sep));
  return permitida ? net.fetch(pathToFileURL(ruta).href) : new Response('No encontrado', { status: 404 });
}

/** Registra una acción: solo responde a nuestra ventana y devuelve los errores como texto. */
function accion(nombre, fn) {
  ipcMain.handle(nombre, async (ev, ...args) => {
    if (!ev.senderFrame?.url.startsWith(ORIGEN + '/')) return { error: 'Origen no permitido.' };
    try { return { valor: await fn(...args) }; } catch (e) { console.error(nombre, e); return { error: e.message }; }
  });
}

accion('lista', () => biblio.lista());
accion('agrega', (entradas) => biblio.agrega(entradas));
accion('edita', (id, cambios) => biblio.edita(id, cambios));
accion('borra', (ids) => biblio.borra(ids));
accion('audio', (id) => fs.readFile(biblio.ruta(id)));
accion('exporta', async (ids) => {
  const r = await dialog.showOpenDialog(ventana, { title: 'Elige la carpeta de destino', buttonLabel: 'Exportar aquí', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null;
  return { n: await biblio.exporta(ids, r.filePaths[0]), carpeta: r.filePaths[0] };
});
accion('hayClave', async () => !!(await leeClave()));
accion('guardaClave', async (clave) => {
  clave = String(clave ?? '').trim();
  if (!clave) { await fs.rm(archivoClave(), { force: true }); return false; }
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Este equipo no permite guardar la clave cifrada.');
  await fs.writeFile(archivoClave(), safeStorage.encryptString(clave));
  return true;
});
accion('ia', async (peticion) => generaIA({ ...peticion, clave: await leeClave() }));
const PAQUETES = path.join(RAIZ, 'paquetes');
let indice;
accion('paquetes', async () => (indice ??= JSON.parse(await fs.readFile(path.join(PAQUETES, 'indice.json'), 'utf8'))));
accion('audioPaquete', (paquete, archivo) => {
  const p = indice?.find((x) => x.id === paquete), s = p?.sonidos.find((x) => x.archivo === archivo);
  if (!s) throw new Error('Ese sonido no está en los paquetes.');
  return fs.readFile(path.join(PAQUETES, p.id, s.archivo));
});
accion('webPaquete', (id) => { const p = indice?.find((x) => x.id === id); if (p) return shell.openExternal(p.url); });
accion('abreSuno', () => suno.abre());
accion('cierraSesionSuno', () => suno.cierraSesion());
accion('webElevenLabs', () => shell.openExternal('https://elevenlabs.io/app/settings/api-keys'));

// Arrastrar un sonido fuera de la ventana (al motor del juego, a una carpeta...).
ipcMain.on('arrastra', async (ev, id) => {
  if (!ev.senderFrame?.url.startsWith(ORIGEN + '/')) return;
  try {
    const dir = path.join(app.getPath('temp'), 'forja-de-sonidos', String(biblio.busca(id).id));
    const copia = path.join(dir, nombreArchivo(biblio.busca(id).nombre) + '.wav');
    await fs.mkdir(dir, { recursive: true });
    await fs.copyFile(biblio.ruta(id), copia);
    ev.sender.startDrag({ file: copia, icon: nativeImage.createFromPath(path.join(RAIZ, 'ui', 'arrastre.png')) });
  } catch (e) { console.error('arrastra', e); }
});

app.on('second-instance', () => { if (ventana?.isMinimized()) ventana.restore(); ventana?.focus(); });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(async () => {
  protocol.handle('app', sirve);
  session.defaultSession.setPermissionRequestHandler((_w, _p, responde) => responde(false));
  try { biblio = await new Biblioteca(path.join(app.getPath('userData'), 'biblioteca')).abre(); } catch (e) {
    dialog.showErrorBox('No se pudo abrir la biblioteca', e.message);
    return app.quit();
  }
  ventana = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600, backgroundColor: '#1b1d1a', autoHideMenuBar: true, title: 'Forja de Sonidos',
    webPreferences: { preload: path.join(RAIZ, 'main', 'preload.cjs'), sandbox: true, contextIsolation: true },
  });
  ventana.removeMenu();
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
  suno = new Suno((cancion) => {
    ventana.webContents.send('suno', cancion);
    if (ventana.isMinimized()) ventana.restore();
  });
  ventana.on('closed', () => app.quit());
  ventana.loadURL(ORIGEN + '/ui/index.html');
});
