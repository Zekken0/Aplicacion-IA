const { contextBridge, ipcRenderer } = require('electron');
const canales = ['abrir', 'guardar', 'importarModelo', 'leerModelo', 'exportar', 'ajustes', 'guardarAjustes', 'modelosIA', 'imagenAPantalla', 'crearObjeto', 'sinGuardar'];
contextBridge.exposeInMainWorld('lumbre', Object.fromEntries(canales.map((c) => [c, (...a) => ipcRenderer.invoke(c, ...a)])));
