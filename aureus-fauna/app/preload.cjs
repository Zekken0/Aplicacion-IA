const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  ajustes: () => ipcRenderer.invoke('ajustes'),
  carpeta: () => ipcRenderer.invoke('carpeta'),
  exportar: o => ipcRenderer.invoke('exportar', o),
  abrir: () => ipcRenderer.invoke('abrir'),
  avance: f => ipcRenderer.on('avance', (e, n) => f(n)),
});
