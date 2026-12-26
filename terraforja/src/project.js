import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { Terrain, LAYERS } from './core/terrain.js';
import { GRASS_DEFAULT } from './core/grass.js';

export const ENV_DEFAULT = {
  sunAzimuth: 135, sunElevation: 48, sunIntensity: 2.6, sunColor: '#fff3dd', ambient: 1.5, skyColor: '#5c96cf', fogColor: '#c6d8e2', fog: 6,
  entorno: null, // { cielo, clima, agua } de Entorno Studio
  water: false, waterLevel: 4, waterColor: '#2f7f9a', waterOpacity: 0.78,
};
const VERSION = 1;
const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

export function packProject(doc) {
  const files = {}, t = doc.terrain, assets = [], opt = { level: 4 };
  files['alturas.f32'] = [bytesOf(t.heights), opt]; files['pesos0.bin'] = [t.splat[0], opt]; files['pesos1.bin'] = [t.splat[1], opt]; files['pasto.bin'] = [t.grass, opt];
  const layers = doc.layers.map((l, i) => { if (l.bytes) files[`texturas/${i}.img`] = [l.bytes, { level: 0 }]; return { name: l.name, catalog: l.catalog || null, tile: l.tile }; });
  let n = 0;
  if (doc.sky) files['cielo.hdr'] = [doc.sky.hdr, { level: 1 }];
  for (const a of doc.assets.values()) {
    const { id, name, kind, cat, builtin, catalog, refs, collision, scale, size, children, scene, packScene } = a, rec = { id, name, kind, cat, builtin, catalog, refs, collision, scale, size, children, scene, packScene };
    if (a.glb && !catalog) { rec.file = `modelos/${n++}.glb`; files[rec.file] = [a.glb, opt]; }
    if (a.pack) { rec.packDir = `plantas/${n++}`; for (const [f, b] of a.pack) files[`${rec.packDir}/${f}`] = [b, { level: 1 }]; }
    assets.push(rec);
  }
  files['proyecto.json'] = strToU8(JSON.stringify({ app: 'TerraForja', version: VERSION, name: doc.name, size: t.size, res: t.res, layers, assets, objects: [...doc.objects.values()], env: doc.env, grass: doc.grass, nextId: doc.nextId, sky: doc.sky && { ...doc.sky, hdr: undefined } }));
  return zipSync(files);
}

export function unpackProject(bytes) {
  let z;
  try { z = unzipSync(bytes); } catch { throw new Error('El archivo está dañado o no es un mapa de TerraForja.'); }
  const j = z['proyecto.json'] && JSON.parse(strFromU8(z['proyecto.json']));
  if (j?.app !== 'TerraForja') throw new Error('El archivo no es un mapa de TerraForja.');
  if (j.version > VERSION) throw new Error('Este mapa se creó con una versión más nueva de TerraForja.');
  if (![129, 257, 513, 1025].includes(j.res) || !(j.size > 0)) throw new Error('El mapa tiene un tamaño no válido.');
  const t = new Terrain(j.size, j.res), n = j.res * j.res, need = (f, len) => { if (z[f]?.length !== len) throw new Error(`Al mapa le faltan datos (${f}).`); return z[f]; };
  bytesOf(t.heights).set(need('alturas.f32', n * 4)); t.splat[0].set(need('pesos0.bin', n * 4)); t.splat[1].set(need('pesos1.bin', n * 4)); t.grass.set(need('pasto.bin', n));
  const assets = new Map(j.assets.map((a) => [a.id, { ...a, glb: a.file ? z[a.file] : undefined, file: undefined, pack: a.packDir ? Object.entries(z).filter(([f]) => f.startsWith(a.packDir + '/')).map(([f, b]) => [f.slice(a.packDir.length + 1), b]) : undefined }]));
  return {
    name: j.name, terrain: t, assets, layers: j.layers.slice(0, LAYERS).map((l, i) => ({ ...l, bytes: z[`texturas/${i}.img`] })),
    objects: new Map(j.objects.filter((o) => assets.has(o.asset)).map((o) => [o.id, o])), env: { ...ENV_DEFAULT, ...j.env }, grass: { ...GRASS_DEFAULT, ...j.grass }, nextId: j.nextId, sky: j.sky && z['cielo.hdr'] ? { ...j.sky, hdr: z['cielo.hdr'] } : null,
  };
}
