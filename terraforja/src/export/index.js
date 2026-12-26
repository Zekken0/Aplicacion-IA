import * as THREE from 'three';
import { toGlb } from '../assets/importer.js';
import { tuftGeometry } from '../view/grassView.js';
import { LAYER_RES } from '../view/terrainView.js';
import { flattenItems, partsToObj, plainColor, slug } from './common.js';
import { buildGodot } from './godot.js';
import { buildUnity } from './unity.js';
import { buildUnreal } from './unreal.js';

export const ENGINES = { godot: 'Godot 4', unity: 'Unity', unreal: 'Unreal Engine 5', glb: 'Archivo GLB' };

export const canvasBytes = async (c, type = 'image/jpeg', q = 0.9) => new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, type, q))).arrayBuffer());

function textureCanvas(tex, max = 2048) {
  const im = tex.image, k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c;
}

// Un solo objeto con un material por sección: Unreal lo importa como una única malla.
function singleMesh(parts) {
  const g = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv', ...(parts.some((p) => p.material.vertexColors) ? ['color'] : [])], arrays = names.map(() => []), mats = [];
  let start = 0;
  for (const p of parts) {
    const s = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry, c = s.attributes.position.count;
    names.forEach((n, i) => arrays[i].push(s.attributes[n]?.array || new Float32Array(c * (n === 'uv' ? 2 : 3)).fill(n === 'color' ? 1 : 0)));
    g.addGroup(start, c, mats.length); start += c;
    const m = p.material; mats.push(m.isMeshStandardMaterial ? m : new THREE.MeshStandardMaterial({ color: m.color, map: m.map, transparent: m.transparent, opacity: m.opacity, side: m.side, roughness: 0.9 }));
  }
  names.forEach((n, i) => { const k = n === 'uv' ? 2 : 3, a = new Float32Array(start * k); let o = 0; for (const x of arrays[i]) { a.set(x, o); o += x.length; } g.setAttribute(n, new THREE.BufferAttribute(a, k)); });
  return new THREE.Mesh(g, mats.length > 1 ? mats : mats[0]);
}

// Color del terreno ya mezclado en una sola imagen.
export function bakeColor(doc, view, res = 2048) {
  const t = doc.terrain, c = document.createElement('canvas'); c.width = c.height = res;
  const x = c.getContext('2d'), im = x.createImageData(res, res), d = im.data, L = LAYER_RES, px = doc.layers.map((_, i) => view.layerPixels(i));
  for (let j = 0, o = 0; j < res; j++) for (let i = 0; i < res; i++, o += 4) {
    const wx = ((i + 0.5) / res) * t.size, wz = ((j + 0.5) / res) * t.size, k = Math.round((wz / t.size) * (t.res - 1)) * t.res + Math.round((wx / t.size) * (t.res - 1));
    let r = 0, g = 0, b = 0;
    for (let l = 0; l < 8; l++) {
      const w = t.getWeight(k, l); if (!w) continue;
      const s = L / doc.layers[l].tile, q = (((wz * s) | 0) % L) * L * 4 + (((wx * s) | 0) % L) * 4;
      r += px[l][q] * w; g += px[l][q + 1] * w; b += px[l][q + 2] * w;
    }
    d[o] = r / 255; d[o + 1] = g / 255; d[o + 2] = b / 255; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

function terrainMesh(t, x0, z0, size, material) {
  const n = size + 1, p = new Float32Array(n * n * 3), q = new Float32Array(n * n * 3), u = new Float32Array(n * n * 2), ix = new Uint32Array(size * size * 6);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const x = t.toWorld(x0 + i), z = t.toWorld(z0 + j);
    p.set([x, t.heights[(z0 + j) * t.res + x0 + i], z], k * 3); q.set(t.normalAt(x, z), k * 3); u.set([(x0 + i) / (t.res - 1), (z0 + j) / (t.res - 1)], k * 2);
  }
  for (let j = 0, o = 0; j < size; j++) for (let i = 0; i < size; i++, o += 6) { const a = j * n + i; ix.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  return new THREE.Mesh(g, material);
}
function terrainPieces(t, material, per = 4) {
  const total = t.res - 1, s = Math.max(total / per, 64), out = [];
  for (let z = 0; z < total; z += s) for (let x = 0; x < total; x += s) out.push(terrainMesh(t, x, z, s, material));
  return out;
}

function bladePng() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const b = 8 + (i * 37) % 112, h = 60 + (i * 53) % 62, l = ((i * 29) % 40) - 20; x.fillStyle = `rgb(${200 + (i * 13) % 55},${200 + (i * 13) % 55},${200 + (i * 13) % 55})`; x.beginPath(); x.moveTo(b - 3, 128); x.quadraticCurveTo(b, 128 - h / 2, b + l, 128 - h); x.quadraticCurveTo(b + 3, 128 - h / 2, b + 3, 128); x.fill(); }
  return canvasBytes(c, 'image/png');
}

// Archivos que necesita una escena de los paquetes propios, siguiendo sus referencias.
async function sharedPack(scene) {
  const get = async (f) => new Uint8Array(await (await fetch(`paquetes/${f}`)).arrayBuffer()), index = await (await fetch('paquetes/indice.json')).json(), out = new Map();
  const add = async (f) => {
    if (out.has(f) || !index.includes(f)) return;
    const b = await get(f); out.set(f, b);
    for (const x of ['.import', '.uid']) await add(f + x);
    if (/\.(tscn|tres)$/.test(f)) for (const m of new TextDecoder().decode(b).matchAll(/ path="([^"]+)"/g)) await add(m[1].startsWith('res://') ? m[1].slice(6) : f.replace(/[^/]*$/, '') + m[1]);
  };
  await add(scene);
  // Las .scn son binarias: sus dependencias se sacaron con Godot (ResourceLoader.get_dependencies).
  if (scene.endsWith('.scn')) for (const f of (await (await fetch('paquetes/dependencias.json')).json())[scene]) await add(f);
  return { scene: `res://${scene}`, files: [...out].map(([f, b]) => [`raiz:${f}`, b]) };
}

export async function exportMap(engine, doc, view, { base, refOk, layerBytes, entorno, inProject }) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
  if (engine === 'glb') {
    const map = new THREE.CanvasTexture(bakeColor(doc, view)); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace;
    const root = new THREE.Group(), ground = new THREE.Group(); root.name = doc.name; ground.name = 'Terreno'; root.add(ground);
    terrainPieces(doc.terrain, std({ map })).forEach((m) => ground.add(m));
    const cache = new Map();
    for (const { asset, name, m } of flattenItems(doc)) {
      let o;
      if (asset.kind === 'marker' || asset.kind === 'light') o = new THREE.Object3D();
      else { if (!cache.has(asset.id)) cache.set(asset.id, singleMesh(asset.parts)); o = cache.get(asset.id).clone(); }
      o.name = name; m.decompose(o.position, o.quaternion, o.scale); root.add(o);
    }
    if (doc.env.water) { const w = new THREE.Mesh(new THREE.PlaneGeometry(doc.terrain.size, doc.terrain.size).rotateX(-Math.PI / 2), std({ color: doc.env.waterColor, transparent: true, opacity: doc.env.waterOpacity, roughness: 0.1 })); w.position.y = doc.env.waterLevel; w.name = 'Agua'; root.add(w); }
    return { files: new Map([[`${slug(doc.name)}.glb`, await toGlb(root)]]), warnings: doc.terrain.grass.some((g) => g) ? ['El pasto pintado no se incluye en el GLB: expórtalo a un motor para conservarlo.'] : [] };
  }

  const used = new Set(flattenItems(doc).map((i) => i.asset)), models = new Map(), packs = new Map(), names = new Set();
  for (const a of used) {
    let f = slug(a.name), k = 2; while (names.has(f.toLowerCase())) f = `${slug(a.name)}_${k++}`; names.add(f.toLowerCase()); a.file = f;
    if (a.kind !== 'mesh' && a.kind !== 'prefab') continue;
    const m = {};
    if (engine === 'godot' && a.packScene) { packs.set(a.id, await sharedPack(a.packScene)); continue; }
    if (engine === 'godot' && a.pack) { packs.set(a.id, { scene: `${base}/plantas/${a.scene}`, files: a.pack.map(([f, b]) => [`plantas/${f}`, b]) }); continue; }
    if (engine === 'godot') m.glb = a.glb || (await toGlb(singleMesh(a.parts)));
    if (engine === 'unreal') m.staticGlb = await toGlb(singleMesh(a.parts));
    if (engine === 'unity') {
      const textures = new Map(), cache = new Map(), tex = [];
      for (const p of a.parts) {
        const map = p.material.map; let n = null;
        if (map?.image) { if (!cache.has(map)) { n = `${f}_t${cache.size}.png`; textures.set(n, await canvasBytes(textureCanvas(map), 'image/png')); cache.set(map, n); } n = cache.get(map); }
        tex.push(n);
      }
      m.obj = { ...partsToObj(a.parts, f, (i) => tex[i]), textures, materials: a.parts.map(({ material: p }, i) => ({ nombre: `${f}_${i}`, textura: tex[i] ? `modelos/${tex[i]}` : '', color: `#${plainColor(a.parts[i]).getHexString()}`, recorte: p.alphaTest || 0, dosCaras: p.side === THREE.DoubleSide, opacidad: p.transparent ? p.opacity : 1 })) };
    }
    models.set(a.id, m);
  }
  const layers = await Promise.all(doc.layers.map(async (l, i) => ({ name: l.name, slug: slug(l.name), tile: l.tile, bytes: await layerBytes(i) })));
  const ctx = { packs, entorno: entorno && new Map(entorno.map(([f, b]) => [f, new Uint8Array(b)])), inProject, doc, base, refOk, models, layers, slug: slug(doc.name) };
  if (engine === 'godot') return buildGodot(ctx);
  if (engine === 'unity') { ctx.grassPng = await bladePng(); return buildUnity(ctx); }
  ctx.terrainColor = await canvasBytes(bakeColor(doc, view)); ctx.terrainChunks = [];
  for (const m of terrainPieces(doc.terrain, std({}))) ctx.terrainChunks.push(await toGlb(m));
  ctx.grassGlb = await toGlb(singleMesh([{ geometry: tuftGeometry(), material: std({ color: new THREE.Color(doc.grass.base).lerp(new THREE.Color(doc.grass.tip), 0.5), side: THREE.DoubleSide }) }]));
  return buildUnreal(ctx);
}
