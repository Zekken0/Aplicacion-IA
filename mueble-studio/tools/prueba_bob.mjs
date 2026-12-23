// Comprueba el motor bob a través de la aplicación ya abierta: node tools/prueba_bob.mjs PUERTO CARPETA
import { mkdirSync, writeFileSync } from 'node:fs';
import { normalizeProject } from '../web/js/project.js';
import { CASAS } from '../web/js/presets.js';
import { itemPipe, renderPipe } from '../web/js/pipe.js';

const [puerto, carpeta] = process.argv.slice(2), H = { 'X-Studio': '1', 'Content-Type': 'application/json' }, url = `http://127.0.0.1:${puerto}/api/`;
mkdirSync(carpeta, { recursive: true });
const estado = await (await fetch(url + 'status', { headers: H })).json(); console.log('estado', JSON.stringify(estado)); if (!estado.bob) throw new Error('bob no arranca');
async function pide(que, cuerpo, archivo, cabecera) {
  const t = Date.now(), r = await fetch(url + que, { method: 'POST', headers: H, body: JSON.stringify(cuerpo) }), b = Buffer.from(await r.arrayBuffer()); if (!r.ok) throw new Error(`${archivo}: ${b}`);
  if (!cabecera(b)) throw new Error(`${archivo}: contenido inesperado`); writeFileSync(`${carpeta}/${archivo}`, b); console.log('BIEN', archivo, `${(b.length / 1024).toFixed(0)} KB, ${Date.now() - t} ms`);
}
const p = normalizeProject(CASAS['Casa de una planta']), it = p.rooms.flatMap(r => r.items)[0];
await pide('render', { script: renderPipe(p, { house: true, level: null, at: [15, -20, 12], look: [0, 0, 1], fov: 35, hide: [] }, { size: [640, 440], spp: 16 }) }, 'casa.png', b => b.toString('latin1', 1, 4) === 'PNG' && b.length > 50000);
await pide('export', { script: itemPipe(it, { unit: 1000 }), format: 'stl' }, 'mueble.stl', b => b.length === 84 + 50 * b.readUInt32LE(80));
await pide('export', { script: itemPipe(it, { unit: 1000 }), format: 'obj' }, 'mueble.obj', b => /^v /m.test(b.toString()) && /^f /m.test(b.toString()));
