const { contextBridge, ipcRenderer } = require('electron');
const llama = (nombre) => async (...args) => {
  const r = await ipcRenderer.invoke(nombre, ...args);
  if (r.error) throw new Error(r.error);
  return r.valor;
};
const api = { arrastra: (id) => ipcRenderer.send('arrastra', id), alLlegarSuno: (fn) => ipcRenderer.on('suno', (_e, c) => fn(c)) };
for (const n of ['lista', 'agrega', 'edita', 'borra', 'audio', 'exporta', 'hayClave', 'guardaClave', 'ia', 'webElevenLabs', 'paquetes', 'audioPaquete', 'webPaquete', 'abreSuno', 'cierraSesionSuno']) api[n] = llama(n);
contextBridge.exposeInMainWorld('forja', api);
