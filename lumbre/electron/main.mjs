import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { idLibre } from '../core/schema.js';
import { abrirProyecto, exportarProyecto, guardarProyecto } from './disco.mjs';
import { crearObjeto, imagenAPantalla, listarModelos } from './ia.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
let ventana, carpeta = null, sinGuardar = false;
const rutaAjustes = () => path.join(app.getPath('userData'), 'ajustes.json');

async function leerAjustes() {
  try { return JSON.parse(await fs.readFile(rutaAjustes(), 'utf8')); } catch { return {}; }
}
// La clave nunca vuelve a la ventana: solo se usa aquí.
async function credenciales() {
  const a = await leerAjustes();
  let clave = process.env.ANTHROPIC_API_KEY;
  if (a.clave) {
    try { clave = safeStorage.decryptString(Buffer.from(a.clave, 'base64')); }
    catch { throw new Error('No se pudo leer la clave guardada. Escríbela otra vez en Ajustes.'); }
  }
  if (!clave) throw new Error('Falta la clave de API. Añádela en Ajustes para usar la IA.');
  return { clave, modelo: a.modelo };
}
async function conModelo() {
  const c = await credenciales();
  if (!c.modelo) throw new Error('Elige un modelo de IA en Ajustes.');
  return c;
}
async function elegirCarpeta(title) {
  const r = await dialog.showOpenDialog(ventana, { title, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
}

const acciones = {
  async abrir() {
    const c = await elegirCarpeta('Abrir proyecto de Lumbre');
    if (!c) return null;
    const proyecto = await abrirProyecto(c);
    carpeta = c;
    return { proyecto, carpeta };
  },
  async guardar(proyecto, { nuevo = false } = {}) {
    let destino = nuevo ? null : carpeta;
    if (!destino) {
      destino = await elegirCarpeta('Carpeta donde guardar el proyecto');
      if (!destino) return null;
      const ocupada = await fs.access(path.join(destino, 'lumbre.json')).then(() => true, () => false);
      if (ocupada) {
        const r = await dialog.showMessageBox(ventana, { type: 'warning', message: 'Esa carpeta ya tiene un proyecto de Lumbre.', detail: 'Si continúas, se reemplazará.', buttons: ['Cancelar', 'Reemplazar'], defaultId: 0, cancelId: 0 });
        if (r.response !== 1) return null;
      }
    }
    await guardarProyecto(destino, proyecto);
    carpeta = destino;
    return { carpeta };
  },
  async importarModelo() {
    if (!carpeta) throw new Error('Guarda el proyecto antes de importar modelos.');
    const r = await dialog.showOpenDialog(ventana, { title: 'Importar modelo', filters: [{ name: 'glTF binario', extensions: ['glb'] }], properties: ['openFile'] });
    if (r.canceled) return null;
    const datos = await fs.readFile(r.filePaths[0]);
    if (datos.subarray(0, 4).toString() !== 'glTF') throw new Error('Ese archivo no es un .glb válido.');
    const dir = path.join(carpeta, 'modelos');
    await fs.mkdir(dir, { recursive: true });
    const usados = new Set((await fs.readdir(dir)).map((f) => path.parse(f).name));
    const archivo = `${idLibre(path.parse(r.filePaths[0]).name, usados, 'modelo')}.glb`;
    await fs.writeFile(path.join(dir, archivo), datos);
    return archivo;
  },
  async leerModelo(archivo) {
    if (!carpeta || !/^[a-z0-9_]{1,64}\.glb$/.test(archivo)) throw new Error('Modelo no disponible.');
    return fs.readFile(path.join(carpeta, 'modelos', archivo));
  },
  async exportar(motor, proyecto, binarios) {
    const destino = await elegirCarpeta({
      godot: 'Carpeta de tu proyecto de Godot (donde está project.godot)', unity: 'Carpeta Assets de tu proyecto de Unity', unreal: 'Carpeta donde dejar los archivos para Unreal',
    }[motor]);
    if (!destino) return null;
    const archivos = await exportarProyecto(destino, motor, proyecto, binarios);
    return { destino, total: archivos.length };
  },
  async ajustes() {
    const a = await leerAjustes();
    return { hayClave: Boolean(a.clave || process.env.ANTHROPIC_API_KEY), modelo: a.modelo ?? '' };
  },
  async guardarAjustes({ clave, modelo }) {
    const a = await leerAjustes();
    if (clave) {
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Tu sistema no ofrece un almacén seguro. Define la variable ANTHROPIC_API_KEY en su lugar.');
      a.clave = safeStorage.encryptString(clave).toString('base64');
    }
    if (modelo !== undefined) a.modelo = modelo;
    await fs.mkdir(path.dirname(rutaAjustes()), { recursive: true });
    await fs.writeFile(rutaAjustes(), JSON.stringify(a), { mode: 0o600 });
    return acciones.ajustes();
  },
  async modelosIA() { return listarModelos((await credenciales()).clave); },
  async imagenAPantalla(d) { return imagenAPantalla({ ...d, ...await conModelo() }); },
  async crearObjeto(d) { return crearObjeto({ ...d, ...await conModelo() }); },
  sinGuardar(v) { sinGuardar = Boolean(v); if (v === 'nuevo') carpeta = null; },
};
// Los errores viajan como datos para que la ventana muestre el mensaje limpio.
for (const [canal, fn] of Object.entries(acciones)) {
  ipcMain.handle(canal, async (_e, ...args) => {
    try { return { ok: await fn(...args) }; } catch (e) { return { error: e.message }; }
  });
}

app.whenReady().then(() => {
  ventana = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1080, minHeight: 680, backgroundColor: '#1b1c1f', autoHideMenuBar: true, title: 'Lumbre',
    webPreferences: { preload: path.join(aqui, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  ventana.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
  ventana.on('close', (e) => {
    if (sinGuardar && dialog.showMessageBoxSync(ventana, { type: 'warning', message: 'Hay cambios sin guardar.', buttons: ['Seguir editando', 'Salir sin guardar'], defaultId: 0, cancelId: 0 }) === 0) e.preventDefault();
  });
  ventana.loadFile(path.join(aqui, '../dist/index.html'));
});
app.on('window-all-closed', () => app.quit());
