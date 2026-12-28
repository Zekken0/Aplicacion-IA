import './styles.css';
import { App } from './app.js';
import { buildUI } from './ui.js';
import { BUILTINS } from './assets/builtin.js';
import { thumbnail, partsGroup } from './view/viewport.js';
import { h } from './dom.js';
import { addRelief, RELIEF_INFO } from './core/relief.js';

const catalog = await (await fetch('catalogo.json')).json();
for (const id of Object.keys(RELIEF_INFO)) addRelief(id, new Uint8Array(await (await fetch(`relieves/${id}.f16`)).arrayBuffer()));
const [settings, lists, waters, bundledSkies, waterControls, skyControls, climateControls] = await Promise.all(['herramientas/ajustes.json', 'herramientas/lista.json', 'entorno/agua.json', 'entorno/cielos.json', 'entorno/agua_ajustes.json', 'entorno/cielo_ajustes.json', 'entorno/clima_ajustes.json'].map(async (f) => (await fetch(f)).json()));
const canvas = h('canvas', { tabIndex: 0 }), box = h('main.view', {}, canvas);
document.getElementById('app').append(box);
const app = new App(canvas, catalog);
Object.assign(app, { settings, lists, waters, bundledSkies, waterControls, skyControls, climateControls });
app.builtinThumb = (k) => thumbnail(partsGroup(BUILTINS[k].build()));
const ui = buildUI(app);
await app.setDoc(app.blankDoc());
ui.newMap(true);
window.api?.ready();
window.terraforja = app; // para pruebas automáticas
