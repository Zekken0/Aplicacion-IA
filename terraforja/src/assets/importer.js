import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MODEL_EXT = ['glb', 'gltf', 'fbx', 'obj', 'stl', 'dae'];
export const PREFAB_EXT = ['prefab', 'tscn', 'scn', 'uasset'];

const draco = new DRACOLoader();
const toBuffer = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

export async function parseGlb(bytes, manager) {
  const l = new GLTFLoader(manager).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  const gltf = await l.parseAsync(toBuffer(bytes), '');
  return gltf.scene;
}

export async function toGlb(object) {
  return new Uint8Array(await new GLTFExporter().parseAsync(object, { binary: true, onlyVisible: false }));
}

// Convierte cualquier formato admitido en un GLB autónomo.
// `resolve(rel)` devuelve la URL de un archivo vecino (texturas, .bin, .mtl).
export async function importModel({ ext, data, resolve }) {
  const manager = new THREE.LoadingManager();
  if (resolve) manager.setURLModifier((u) => (/^(blob:|data:|https?:)/.test(u) ? u : resolve(u)));
  const pending = new Promise((ok) => { manager.onLoad = ok; });
  let started = false; manager.onStart = () => { started = true; };
  if (ext === 'glb') { await parseGlb(data); return data; }
  let root;
  if (ext === 'gltf') root = await parseGlb(data, manager);
  else if (ext === 'fbx') root = new FBXLoader(manager).parse(toBuffer(tidyFbx(data)), '');
  else if (ext === 'stl') root = new THREE.Mesh(new STLLoader().parse(toBuffer(data)).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b9bdc1' }));
  else if (ext === 'dae') root = new ColladaLoader(manager).parse(new TextDecoder().decode(data), '').scene;
  else if (ext === 'obj') {
    const text = new TextDecoder().decode(data), loader = new OBJLoader(manager), lib = text.match(/^mtllib\s+(.+)$/m)?.[1].trim();
    if (lib && resolve) {
      const r = await fetch(resolve(lib));
      if (r.ok) { const m = new MTLLoader(manager).parse(await r.text(), ''); m.preload(); loader.setMaterials(m); }
    }
    root = loader.parse(text);
  } else throw new Error(`Formato no admitido: .${ext}`);
  // Las texturas de FBX/OBJ/DAE llegan más tarde que la geometría.
  if (started) await Promise.race([pending, new Promise((r) => setTimeout(r, 8000))]);
  if (ext === 'fbx') {
    // FBX trabaja en centímetros, pero muchos archivos vienen en metros sin decirlo.
    const cm = 0.01 * (root.userData.unitScaleFactor || 1), size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (Math.max(size.x, size.y, size.z) * cm > 0.1) root.scale.multiplyScalar(cm);
  }
  const wrap = new THREE.Group();
  if (ext === 'gltf') wrap.add(root);
  else for (const p of flattenParts(root)) wrap.add(new THREE.Mesh(p.geometry, standard(p.material)));
  return toGlb(wrap);
}

// Los FBX de texto con sangrado irregular confunden al lector de Three.js: se rehace según las llaves.
export function tidyFbx(data) {
  if (new TextDecoder().decode(data.subarray(0, 18)).startsWith('Kaydara')) return data;
  let depth = 0;
  const out = new TextDecoder().decode(data).split(/\r?\n/).map((line) => {
    if (!/^[\s}]/.test(line) && !/\{\s*$/.test(line)) return line;
    const t = line.trim();
    if (t.startsWith('}')) depth = Math.max(0, depth - 1);
    const r = '\t'.repeat(depth) + t;
    if (t.endsWith('{') && !t.startsWith(';')) depth++;
    return r;
  });
  return new TextEncoder().encode(out.join('\n'));
}

const PLAIN = new THREE.MeshStandardMaterial({ color: '#b9bdc1', roughness: 0.9 });
const usable = (t) => (t?.image && (t.image.width || t.image.data) ? t : null);
function standard(m) {
  if (m.isMeshStandardMaterial) return m;
  return new THREE.MeshStandardMaterial({ name: m.name, color: m.color, map: usable(m.map), normalMap: usable(m.normalMap), transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, side: m.side, roughness: 0.9, metalness: 0, vertexColors: m.vertexColors });
}

// Aplana un objeto en piezas estáticas {geometry, material}, una por material.
export function flattenParts(root) {
  root.updateMatrixWorld(true);
  const groups = new Map(), v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const src = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
    const index = src.index, total = index ? index.count : src.attributes.position.count;
    const ranges = Array.isArray(o.material) && src.groups.length ? src.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const r of ranges) {
      const material = mats[r.materialIndex] || mats[0] || PLAIN, count = Math.min(r.count, total - r.start);
      if (count <= 0) continue;
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), C = material?.vertexColors && src.attributes.color, col = material?.vertexColors ? new Float32Array(count * 3).fill(1) : null;
      const N = src.attributes.normal, U = src.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), flip = o.matrixWorld.determinant() < 0;
      for (let k = 0; k < count; k++) {
        const e = flip ? k - (k % 3) + (2 - (k % 3)) : k, i = index ? index.getX(r.start + e) : r.start + e;
        o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).toArray(pos, k * 3);
        if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, k * 3);
        if (C) { col[k * 3] = C.getX(i); col[k * 3 + 1] = C.getY(i); col[k * 3 + 2] = C.getZ(i); }
        if (U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (!N || o.isSkinnedMesh) g.computeVertexNormals();
      if (!groups.has(material)) groups.set(material, []);
      groups.get(material).push(g);
    }
  });
  return [...groups].map(([material, gs]) => ({ material, geometry: gs.length > 1 ? mergeGeometries(gs) : gs[0] }));
}

export function partsBox(parts) {
  const b = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox); }
  if (b.isEmpty()) b.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  return b;
}

// Caja translúcida para prefabs del motor, que solo él sabe dibujar.
export function placeholderParts([w, h, d]) {
  const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  return [{ geometry: g, material: new THREE.MeshLambertMaterial({ color: '#d98c3f', transparent: true, opacity: 0.55 }) }];
}
