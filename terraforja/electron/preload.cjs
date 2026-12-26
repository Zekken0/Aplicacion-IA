const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  openProject: call('project:open'), saveProject: call('project:save'),
  pickFiles: call('files:pick'), readDropped: (files) => ipcRenderer.invoke('files:read', [...files].map((f) => webUtils.getPathForFile(f)).filter(Boolean)),
  exportTarget: call('export:target'), refsExist: call('export:refs'), writeExport: call('export:write'), showFolder: call('export:show'),
  polyList: call('poly:list'), polyDownload: call('poly:download'),
  tools: call('tools:list'), makePlant: call('tools:plant'), makePlantScene: call('tools:plant-scene'), makeSky: call('tools:sky'), pickPlantProject: call('tools:project'), makeEnvironment: call('tools:environment'), openTool: call('tools:open'), pickPhoto: call('tools:photo'),
  confirm: call('ui:confirm'), setDirty: (d, title) => ipcRenderer.send('ui:dirty', d, title), closeNow: () => ipcRenderer.send('ui:close'),
  onSaveAndClose: (f) => ipcRenderer.on('ui:save-and-close', () => f()), onOpenFile: (f) => ipcRenderer.on('project:opened', (_, p) => f(p)), ready: () => ipcRenderer.send('ui:ready'),
});
