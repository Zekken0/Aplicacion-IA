const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  onMenu: (fn) => ipcRenderer.on('menu', (_e, cmd) => fn(cmd)),
  setDirty: (v) => ipcRenderer.send('dirty', v),
  newProject: (section) => ipcRenderer.send('new-project', section),
  opened: (p) => ipcRenderer.send('opened', p),
  closeNow: () => ipcRenderer.send('close-now'),
  openProject: () => ipcRenderer.invoke('open-project'),
  saveProject: (data) => ipcRenderer.invoke('save-project', data),
  exportFiles: (data) => ipcRenderer.invoke('export', data),
  aiStatus: () => ipcRenderer.invoke('ai-status'),
  aiKey: (key) => ipcRenderer.invoke('ai-key', key),
  aiLook: (request) => ipcRenderer.invoke('ai-look', request),
  aiCancel: () => ipcRenderer.send('ai-cancel'),
  aiGetKey: () => ipcRenderer.send('ai-get-key'),
  showExport: () => ipcRenderer.send('show-export'),
});
