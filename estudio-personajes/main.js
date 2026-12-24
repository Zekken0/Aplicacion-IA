const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const gemini = require('./gemini');

let win, dirty = false, closing = false, projectPath = {};
const PROJECT_FILTER = [{ name: 'Proyecto de personaje', extensions: ['personaje'] }];
const send = (cmd) => win?.webContents.send('menu', cmd);

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1000, minHeight: 640,
    backgroundColor: '#23262d', title: 'Estudio de Personajes',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', async (e) => {
    if (!dirty || closing) return;
    e.preventDefault();
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', buttons: ['Guardar', 'Salir sin guardar', 'Cancelar'], defaultId: 0, cancelId: 2,
      message: '¿Guardar los cambios antes de salir?', detail: 'Si no guardas, perderás lo que has hecho desde la última vez.',
    });
    if (response === 0) send('save-and-close');
    if (response === 1) { closing = true; win.close(); }
  });
}

const item = (label, cmd, accelerator) => ({ label, accelerator, click: () => send(cmd) });
function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Archivo', submenu: [
      item('Nuevo', 'new', 'CmdOrCtrl+N'), item('Abrir…', 'open', 'CmdOrCtrl+O'), { type: 'separator' },
      item('Guardar', 'save', 'CmdOrCtrl+S'), item('Guardar como…', 'save-as', 'CmdOrCtrl+Shift+S'), { type: 'separator' },
      { label: 'Salir', role: process.platform === 'darwin' ? 'close' : 'quit' } ] },
    { label: 'Editar', submenu: [
      item('Deshacer', 'undo', 'CmdOrCtrl+Z'), item('Rehacer', 'redo', 'CmdOrCtrl+Shift+Z'), { type: 'separator' },
      { label: 'Cortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Pegar', role: 'paste' } ] },
    { label: 'Ver', submenu: [
      item('Encajar en la ventana', 'fit', 'CmdOrCtrl+0'), { label: 'Pantalla completa', role: 'togglefullscreen' },
      { label: 'Herramientas de desarrollo', role: 'toggleDevTools' } ] },
  ]));
}

ipcMain.on('dirty', (_e, value) => { dirty = !!value; });
ipcMain.on('new-project', (_e, section) => { delete projectPath[section]; });
ipcMain.on('close-now', () => { closing = true; win.close(); });
ipcMain.handle('open-project', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: PROJECT_FILTER });
  if (r.canceled) return null;
  return { path: r.filePaths[0], text: await fs.readFile(r.filePaths[0], 'utf8') };
});
// La ruta solo se fija cuando la interfaz confirma que el archivo era válido.
ipcMain.on('opened', (_e, { path: p, section }) => { projectPath[section] = p; });
ipcMain.handle('save-project', async (_e, { text, name, as, section }) => {
  let target = projectPath[section];
  if (!target || as) {
    const r = await dialog.showSaveDialog(win, { defaultPath: `${name}.personaje`, filters: PROJECT_FILTER });
    if (r.canceled) return null;
    target = r.filePath;
  }
  // Escribir aparte y renombrar: un corte a mitad no estropea el proyecto anterior.
  await fs.writeFile(target + '.tmp', text);
  await fs.rename(target + '.tmp', target);
  projectPath[section] = target;
  return path.basename(target);
});
// files: [{ ext, suffix, bytes }]; todos comparten el nombre elegido, más su sufijo.
ipcMain.handle('export', async (_e, { name, files }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: `${name}.${files[0].ext}`, filters: [{ name: files[0].ext.toUpperCase(), extensions: [files[0].ext] }] });
  if (r.canceled) return null;
  const base = r.filePath.replace(new RegExp(`\\.${files[0].ext}$`, 'i'), '');
  for (const f of files) {
    const data = f.ext === 'json' ? Buffer.from(f.bytes).toString('utf8').replaceAll('__IMAGE__', path.basename(base) + (f.suffix ?? '') + '.png') : f.bytes;
    await fs.writeFile(`${base}${f.suffix ?? ''}.${f.ext}`, data);
  }
  const saved = `${base}${files[0].suffix ?? ''}.${files[0].ext}`;
  lastExport = saved;
  return path.basename(saved);
});
let lastExport = null;
ipcMain.on('show-export', () => { if (lastExport) shell.showItemInFolder(lastExport); });

// Los errores viajan como dato para que la interfaz enseñe solo el mensaje.
const safely = (fn) => async (_e, arg) => { try { return { value: await fn(arg) }; } catch (e) { return { error: e.message }; } };
ipcMain.handle('ai-status', safely(gemini.status));
ipcMain.handle('ai-key', safely(gemini.setKey));
ipcMain.handle('ai-look', safely(gemini.look));
ipcMain.on('ai-cancel', () => gemini.cancel());
ipcMain.on('ai-get-key', () => shell.openExternal('https://aistudio.google.com/api-keys'));

app.whenReady().then(() => { buildMenu(); createWindow(); });
app.on('window-all-closed', () => app.quit());
