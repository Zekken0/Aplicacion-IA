const { contextBridge, ipcRenderer } = require('electron');
const canales = ['abrir', 'guardar', 'importarModelo', 'leerModelo', 'exportar', 'ajustes', 'guardarAjustes', 'modelosIA', 'imagenAPantalla', 'crearObjeto', 'elegirBob', 'puedoForjar', 'importarSonido', 'leerSonido', 'importarRecurso', 'leerRecurso', 'forjarGuion', 'forjarConIA', 'sinGuardar'];
contextBridge.exposeInMainWorld('lumbre', Object.fromEntries(canales.map((c) => [c, (...a) => ipcRenderer.invoke(c, ...a)])));
