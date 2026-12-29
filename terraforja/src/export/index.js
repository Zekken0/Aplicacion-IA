import { solidKind, trunkOf, trunkMesh } from '../core/trunk.js';
import { tuneSkyFiles } from '../core/skyTune.js';
import * as THREE from 'three';
import { toGlb } from '../assets/importer.js';
import { localEffect, LOCAL } from '../core/zones.js';
import { readEffects } from '../core/effects.js';
import { horizonPlaces } from '../core/horizon.js';
import { bakeSurround } from '../view/surroundView.js';
import { LAYER_RES } from '../view/terrainView.js';
import { flattenItems, partsToObj, plainColor, slug } from './common.js';
import { blades, pieceOf, DIV } from '../core/grass.js';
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

let waterColor = new THREE.Color('#2f7f9a'); // color plano del agua para formatos sin su shader
// Un solo objeto con un material por sección: Unreal lo importa como una única malla.
function singleMesh(parts) {
  const g = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv', ...(parts.some((p) => p.material.vertexColors) ? ['color'] : [])], arrays = names.map(() => []), mats = [];
  let start = 0;
  for (const p of parts) {
    const s = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry, c = s.attributes.position.count;
    names.forEach((n, i) => arrays[i].push(s.attributes[n]?.array || new Float32Array(c * (n === 'uv' ? 2 : 3)).fill(n === 'color' ? 1 : 0)));
    g.addGroup(start, c, mats.length); start += c;
    const m = p.material.isWater ? new THREE.MeshStandardMaterial({ color: p.material.flat || waterColor, transparent: true, opacity: 0.85, roughness: 0.1 }) : p.material; mats.push(m.isMeshStandardMaterial ? m : new THREE.MeshStandardMaterial({ color: m.color, map: m.map, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, roughness: 0.9 }));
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

// Archivos que necesita una escena de los paquetes propios, siguiendo sus referencias.
async function sharedPack(scene) {
  scene = scene.replace(/\.scn$/, '.tscn'); // mapas guardados antes de la 0.8.2
  const get = async (f) => new Uint8Array(await (await fetch(`paquetes/${f}`)).arrayBuffer()), index = await (await fetch('paquetes/indice.json')).json(), out = new Map();
  const add = async (f) => {
    if (out.has(f) || !index.includes(f)) return;
    const b = await get(f); out.set(f, b);
    for (const x of ['.import', '.uid']) await add(f + x);
    if (/\.(tscn|tres)$/.test(f)) for (const m of new TextDecoder().decode(b).matchAll(/ path="([^"]+)"/g)) await add(m[1].startsWith('res://') ? m[1].slice(6) : f.replace(/[^/]*$/, '') + m[1]);
  };
  await add(scene);
  return { scene: `res://${scene}`, files: [...out].map(([f, b]) => [`raiz:${f}`, b]) };
}

const materialInfo = ({ geometry, material: p }, f, i, tex) => (p.isWater ? { nombre: `${f}_${i}`, textura: '', color: `#${(p.flat || waterColor).getHexString()}`, recorte: 0, dosCaras: true, opacidad: 0.85 } : { nombre: `${f}_${i}`, textura: tex ? `modelos/${tex}` : '', color: `#${plainColor({ geometry, material: p }).getHexString()}`, recorte: p.alphaTest || 0, dosCaras: p.side === THREE.DoubleSide, opacidad: p.transparent ? p.opacity : 1 });

// Parte del césped con las briznas que cumplan `keep`.
function grassPart(parts, keep) {
  const { geometry: s, material } = parts[0], b = blades(s.attributes.position.array, s.index?.array), g = s.clone(); g.setIndex(b.list.filter((x) => keep(x, b.extent)).flatMap((x) => x.tri)); return g.index.count ? [{ geometry: g.toNonIndexed(), material }] : null;
}
const flatColor = (w) => new THREE.Color().setRGB(...['shallow_color', 'deep_color'].map((k) => w[k].slice(1)).reduce((a, b) => a.map((v, i) => (v + b[i]) / 2)), THREE.SRGBColorSpace);
export async function exportMap(engine, map, view, { base, refOk, layerBytes, environments, skyLabels, inProject, water: w, waterOf, bodies, seaCut, around, farTrees, horizonParts, grassParts, plantScene, look, looks }) {
  waterColor = flatColor(w);
  // Copia con lo que rodea al mapa: árboles lejanos y, si alguna zona cae en el mar, el mar recortado.
  const doc = { ...map, assets: new Map(map.assets), objects: new Map(map.objects), env: { ...map.env } }, limits = map.env.alrededores.limites ? map.terrain.size / 2 : 0;
  for (const o of farTrees) doc.objects.set(o.id, o);
  const waters = new Map(bodies.map((b) => [b.id, { values: waterOf(b.asset), mask: b.mask }]));
  if (seaCut) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seaCut.position, 3)); g.setIndex(new THREE.BufferAttribute(seaCut.index, 1)); const m = new THREE.MeshBasicMaterial(); m.isWater = true;
    doc.assets.set('mar', { id: 'mar', name: 'Mar', kind: 'water', refs: {}, sea: true, zone: { level: doc.env.waterLevel }, parts: [{ geometry: g, material: m }] }); doc.objects.set('mar', { id: 'mar', asset: 'mar', name: 'Mar', p: [0, doc.env.waterLevel, 0], q: [0, 0, 0, 1], s: [1, 1, 1] });
    const mask = new Uint8Array(map.terrain.res ** 2).fill(1); for (const b of bodies) if (b.mask) b.mask.forEach((v, i) => { if (v) mask[i] = 0; }); waters.set('mar', { values: w, mask }); doc.env.water = false;
  }
  for (const [id, v] of waters) for (const p of doc.assets.get(id).parts) p.material.flat = flatColor(v.values);
  const hz = doc.env.horizonte, places = hz ? horizonPlaces(hz, doc.terrain.size) : [], farGround = around ? bakeSurround(around, doc.layers.map((l, i) => ({ pixels: view.layerPixels(i), size: LAYER_RES, tile: l.tile }))) : null;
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
    for (const p of places) { const o = singleMesh(horizonParts.get(p.model)); o.name = `Horizonte_${p.model}`; o.position.fromArray(p.p); o.rotation.y = p.yaw; o.scale.setScalar(p.s); root.add(o); }
    if (farGround) { farGround.name = 'Alrededores'; root.add(farGround); }
    if (doc.env.water) { const w = new THREE.Mesh(new THREE.PlaneGeometry(doc.terrain.size, doc.terrain.size).rotateX(-Math.PI / 2), std({ color: waterColor, transparent: true, opacity: 0.85, roughness: 0.1 })); w.position.y = doc.env.waterLevel; w.name = 'Agua'; root.add(w); }
    return { files: new Map([[`${slug(doc.name)}.glb`, await toGlb(root)]]), warnings: doc.terrain.grass.some((g) => g) ? ['El pasto pintado no se incluye en el GLB: expórtalo a un motor para conservarlo.'] : [] };
  }

  const objOf = async (parts, f) => { const textures = new Map(), tex = []; for (const p of parts) { let n = null; if (p.material.map?.image) { n = `${f}_t${textures.size}.png`; textures.set(n, await canvasBytes(textureCanvas(p.material.map), 'image/png')); } tex.push(n); } return { ...partsToObj(parts, f, (i) => tex[i]), textures, materials: parts.map((p, i) => materialInfo(p, f, i, tex[i])) }; };
  const used = new Set(flattenItems(doc).map((i) => i.asset)), models = new Map(), packs = new Map(), names = new Set();
  for (const a of used) {
    let f = slug(a.name), k = 2; while (names.has(f.toLowerCase())) f = `${slug(a.name)}_${k++}`; names.add(f.toLowerCase()); a.file = f;
    if (a.kind !== 'mesh' && a.kind !== 'prefab' && !(a.kind === 'water' && engine !== 'godot')) continue;
    const m = {};
    if (engine === 'godot' && a.packScene) { packs.set(a.id, await sharedPack(a.packScene)); continue; }
    if (engine === 'godot' && a.pack) { packs.set(a.id, { scene: `${base}/plantas/${a.scene}`, files: a.pack.map(([f, b]) => [`plantas/${f}`, b]) }); continue; }
    if (engine === 'godot' && a.plant) { const k = await plantScene(a.plant, a.file.replace(/[^\w-]/g, '_')); packs.set(a.id, { scene: `${base}/plantas/${k.scene}`, files: k.files.map(([f, b]) => [`plantas/${f}`, new Uint8Array(b)]) }); continue; }
    if (engine === 'godot') m.glb = a.glb || (await toGlb(singleMesh(a.parts)));
    if (engine === 'unreal') m.staticGlb = await toGlb(singleMesh(a.parts));
    if (engine === 'unity') {
      const textures = new Map(), cache = new Map(), tex = [];
      for (const p of a.parts) {
        const map = p.material.map; let n = null;
        if (map?.image) { if (!cache.has(map)) { n = `${f}_t${cache.size}.png`; textures.set(n, await canvasBytes(textureCanvas(map), 'image/png')); cache.set(map, n); } n = cache.get(map); }
        tex.push(n);
      }
      m.obj = { ...partsToObj(a.parts, f, (i) => tex[i]), textures, materials: a.parts.map((p, i) => materialInfo(p, f, i, tex[i])) };
    }
    // Versiones para media distancia y para lo lejano: el motor cambia solo de una a otra.
    const lods = a.card && (engine === 'unity' || engine === 'unreal') ? [a.far, a.card.cross()] : [];
    if (engine === 'unity') m.lods = await Promise.all(lods.map((p, i) => objOf(p, `${f}_v${i + 1}`))); if (engine === 'unreal') m.lods = await Promise.all(lods.map((p) => toGlb(singleMesh(p))));
    if (a.collision && (engine === 'unity' || engine === 'unreal') && solidKind(a) === 'arbol' && trunkOf(a)) {
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(trunkMesh(trunkOf(a)), 3)); geometry.computeVertexNormals(); const part = { geometry, material: new THREE.MeshStandardMaterial() };
      if (engine === 'unity') m.trunk = partsToObj([part], `${f}_tronco`).obj.replace(/^(mtllib|usemtl) .*\n/gm, ''); else m.trunkGlb = await toGlb(new THREE.Mesh(geometry, part.material));
    }
    models.set(a.id, m);
  }
  const layers = await Promise.all(doc.layers.map(async (l, i) => ({ name: l.name, slug: slug(l.name), tile: l.tile, bytes: await layerBytes(i) })));
  const moments = environments.map(({ moment, files, hdr }) => ({ moment, files: tuneSkyFiles(new Map(files.map(([f, b]) => [f, b instanceof Uint8Array ? b : new Uint8Array(b)])), moment.values, skyLabels, hdr, doc.env.ciclo.on) })), hasGrass = doc.terrain.grass.some((v) => v > 0);
  const volumes = [...doc.objects.values()].filter((o) => o.amb && !o.hidden).sort((a, b) => b.s[0] * b.s[1] * b.s[2] - a.s[0] * a.s[1] * a.s[2]).map((o) => ({ nombre: o.name, p: o.p, q: o.q, s: o.s.map(Math.abs), transicion: o.amb.transicion, clima: o.amb.clima, efectos: Object.fromEntries(LOCAL.map((id) => [id, localEffect(o.amb, id)]).filter(([, e]) => e)) }));
  const ctx = { volumes, fx: Object.defineProperty(readEffects(doc.env), 'volfogZonas', { value: volumes.some((o) => o.efectos.volfog?.on) }), waters, limits, packs, moments, water: w, waterColor: `#${waterColor.getHexString()}`, inProject, places, look, looks, doc, base, refOk, models, layers, slug: slug(doc.name) };
  const horizonModels = [...new Set(places.map((p) => p.model))];
  if (engine === 'godot') {
    if (hasGrass) { const k = await plantScene({ kind: 'cesped', text: doc.grass.source }, 'pasto_del_mapa'); ctx.grassPack = { scene: k.scene, files: k.files.map(([f, b]) => [f, new Uint8Array(b)]) }; }
    if (places.length || farGround) { const hp = new Map(); for (const m of horizonModels) hp.set(m, await sharedPack(`montanas/${m}.tscn`)); ctx.horizon = { places, packs: hp, ground: farGround && (await toGlb(farGround)) }; }
    return buildGodot(ctx);
  }
  if (engine === 'unity') {
    if (hasGrass) ctx.grassObj = await objOf(grassPart(grassParts, (x, e) => Math.hypot(x.x, x.z) < e * 0.2) || grassParts, 'pasto_del_mapa'); // matas redondas: Unity las reparte al azar
    ctx.horizonObj = new Map(); for (const m of horizonModels) ctx.horizonObj.set(m, await objOf(horizonParts.get(m), `horizonte_${m}`));
    if (farGround) ctx.groundObj = await objOf([{ geometry: farGround.geometry, material: farGround.material }], 'alrededores');
    return buildUnity(ctx);
  }
  ctx.terrainColor = await canvasBytes(bakeColor(doc, view)); ctx.terrainChunks = [];
  for (const m of terrainPieces(doc.terrain, std({}))) ctx.terrainChunks.push(await toGlb(m));
  if (hasGrass) { ctx.grassGlb = await toGlb(singleMesh(grassParts)); ctx.grassPieces = []; for (let k = 0; k < DIV * DIV; k++) { const p = grassPart(grassParts, (x, e) => pieceOf(x, e) === k); ctx.grassPieces.push(p && (await toGlb(singleMesh(p)))); } }
  ctx.horizonGlb = new Map(); for (const m of horizonModels) ctx.horizonGlb.set(m, await toGlb(singleMesh(horizonParts.get(m))));
  if (farGround) ctx.groundGlb = await toGlb(farGround);
  return buildUnreal(ctx);
}
