import { app, BrowserWindow, dialog, Menu, session, shell } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const INICIO = (!app.isPackaged && process.env.FORJA_SUNO_URL) || 'https://suno.com/create';
const esAudio = (nombre, mime) => /\.(mp3|wav|m4a|ogg|flac)$/i.test(nombre) || /^audio\//.test(mime);

/**
 * Mini navegador con la web de Suno. La persona inicia sesión y descarga en la propia página;
 * la app solo recoge los audios que se descargan. La sesión vive aparte de la del programa y
 * la página no tiene acceso a nada de él.
 */
export class Suno {
  constructor(alLlegar) { this.alLlegar = alLlegar; }

  #sesion() {
    if (this.ses) return this.ses;
    this.ses = session.fromPartition('persist:suno');
    this.ses.setPermissionRequestHandler((_w, permiso, responde) => responde(permiso === 'clipboard-sanitized-write'));
    this.ses.on('will-download', (_e, item) => {
      const nombre = item.getFilename();
      if (!esAudio(nombre, item.getMimeType())) return; // lo demás: el «Guardar como» normal
      // La ruta hay que fijarla ya, sin esperar; el nombre no llega a usarse en el disco.
      const ruta = path.join(app.getPath('temp'), `forja-suno-${randomUUID()}`);
      item.setSavePath(ruta);
      item.once('done', async (_ev, estado) => {
        try {
          if (estado !== 'completed') throw new Error('La descarga no terminó.');
          this.alLlegar({ nombre: nombre.replace(/\.[^.]+$/, ''), datos: await fs.readFile(ruta) });
        } catch (e) {
          if (estado !== 'cancelled') dialog.showErrorBox('No se pudo importar la canción', e.message);
        } finally { await fs.rm(ruta, { force: true }); }
      });
    });
    return this.ses;
  }

  abre() {
    if (this.ventana && !this.ventana.isDestroyed()) { this.ventana.show(); this.ventana.focus(); return; }
    const v = this.ventana = new BrowserWindow({ width: 1100, height: 760, title: 'Suno', webPreferences: this.#prefs() });
    this.#protege(v.webContents, v);
    const nav = v.webContents.navigationHistory;
    v.setMenu(Menu.buildFromTemplate([
      { label: '← Atrás', click: () => nav.canGoBack() && nav.goBack() },
      { label: 'Recargar', click: () => v.webContents.reload() },
      { label: 'Ir a Suno', click: () => v.loadURL(INICIO) },
      { label: 'Abrir en mi navegador', click: () => shell.openExternal('https://suno.com/create') },
      { label: 'Editar', submenu: [{ role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' }] },
    ]));
    v.loadURL(INICIO).catch((e) => { if (e.code !== 'ERR_ABORTED' && !v.isDestroyed()) dialog.showErrorBox('No se pudo abrir Suno', 'Revisa tu conexión a internet y vuelve a intentarlo.'); });
  }

  #prefs() { return { session: this.#sesion(), sandbox: true, contextIsolation: true, nodeIntegration: false }; }

  /** Solo páginas https, y siempre con el dominio a la vista para saber dónde se escribe la contraseña. */
  #protege(wc, v) {
    const vale = (url) => url.startsWith('https://') || new URL(url).origin === new URL(INICIO).origin;
    const titulo = () => { if (!v.isDestroyed()) v.setTitle(`${new URL(wc.getURL() || INICIO).host} · Suno en Forja de Sonidos`); };
    v.on('page-title-updated', (e) => { e.preventDefault(); titulo(); });
    wc.on('did-navigate', titulo);
    wc.on('will-navigate', (e) => { if (!vale(e.url)) e.preventDefault(); });
    wc.on('will-redirect', (e) => { if (!vale(e.url)) e.preventDefault(); });
    // Los inicios de sesión con otras cuentas abren una ventana emergente.
    wc.setWindowOpenHandler(({ url }) => (url === 'about:blank' || vale(url)
      ? { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, parent: v, webPreferences: this.#prefs() } }
      : { action: 'deny' }));
    wc.on('did-create-window', (hija) => this.#protege(hija.webContents, hija));
  }

  async cierraSesion() {
    if (this.ventana && !this.ventana.isDestroyed()) this.ventana.destroy();
    await this.#sesion().clearStorageData();
  }
}
