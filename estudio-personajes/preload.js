const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  onMenu: (fn) => ipcRenderer.on('menu', (_e, cmd) => fn(cmd)),
  setDirty: (v) => ipcRenderer.send('dirty', v),
  newProject: () => ipcRenderer.send('new-project'),
  opened: (p) => ipcRenderer.send('opened', p),
  closeNow: () => ipcRenderer.send('close-now'),
  openProject: () => ipcRenderer.invoke('open-project'),
  saveProject: (data) => ipcRenderer.invoke('save-project', data),
  exportFiles: (data) => ipcRenderer.invoke('export', data),
  showExport: () => ipcRenderer.send('show-export'),
});
