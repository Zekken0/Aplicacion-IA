import * as THREE from 'three';
import { buildItem, DEF, itemName } from './catalog.js';
import { itemMeshes, sinParpadeo, houseMesh } from './meshes.js';
import { surfacesReady, holding } from './acabados.js';
import { amplio } from './ligero.js';
import { patina } from './patina.js';
import { plano } from './aspecto.js';
import { buildHouse, buildFence, base, itemWear } from './house.js';
import { itemPipe, roomPipe, housePipe } from './pipe.js';
import { backend, bob } from './backend.js';

const load = { glb: () => import('../vendor/jsm/exporters/GLTFExporter.js'), stl: () => import('../vendor/jsm/exporters/STLExporter.js'), obj: () => import('../vendor/jsm/exporters/OBJExporter.js') };
function group(it, p) { const g = new THREE.Group(); g.name = itemName(it); g.add(...itemMeshes(buildItem(it), it, itemWear(p, it))); return it.castle && !plano() ? patina(g) : g; }
/** Imagen al derecho para glTF, que cuenta las filas desde arriba. */
/** toBlob espera a que el navegador esté ocioso, y con decenas de imágenes puede sumar un minuto. Aquí se comprime en el acto. */
let enCurso = 0; const original = globalThis.HTMLCanvasElement?.prototype.toBlob;
function enElActo(ok, type, quality) { const [head, body] = this.toDataURL(type, quality).split(','), s = atob(body), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); ok(new Blob([u], { type: head.slice(5, head.indexOf(';')) })); }
async function comprimiendo(job) { if (!enCurso++) HTMLCanvasElement.prototype.toBlob = enElActo; try { return await job(); } finally { if (!--enCurso) HTMLCanvasElement.prototype.toBlob = original; } }
const reducidas = new WeakMap();
/** Las fotos de la app se reparten entre muchas piezas: se reducen una sola vez por tamaño. */
function reducida(im, max) {
  const n = Math.min(max, im.width), L = reducidas.get(im) || reducidas.set(im, new Map()).get(im); if (L.has(n)) return L.get(n);
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); L.set(n, c); return c;
}
function upright(t, max) {
  const { data, width: S } = t.image, c = t.clone(); if (!data) { c.flipY = false; if (t.userData.foto) c.image = reducida(t.image, max); return c; }
  const k = Math.max(1, Math.round(S / max)), n = S / k, out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let q = 0; q < 4; q++) { let v = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) v += data[(((n - 1 - y) * k + a) * S + x * k + b) * 4 + q]; out[(y * n + x) * 4 + q] = Math.round(v / k / k); }
  c.image = { data: out, width: n, height: n }; return c;
}
/** Relieve de una textura importada, a partir de su claridad. */
function relief(t, strength, size) {
  const im = t.image, w = Math.min(1024, im.width), h = Math.max(1, Math.round(w * im.height / im.width)), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
  g.filter = 'blur(1px)'; g.drawImage(im, 0, 0, w, h); const px = g.getImageData(0, 0, w, h), D = px.data, H = Float32Array.from({ length: w * h }, (_, i) => (D[i * 4] * .3 + D[i * 4 + 1] * .59 + D[i * 4 + 2] * .11) / 255), k = strength * .02 * w / size;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const a = (H[y * w + (x + w - 1) % w] - H[y * w + (x + 1) % w]) * k, b = (H[(y + 1) % h * w + x] - H[(y + h - 1) % h * w + x]) * k, l = 1 / Math.hypot(a, b, 1); D[i] = 127.5 + 127.5 * a * l; D[i + 1] = 127.5 + 127.5 * b * l; D[i + 2] = 127.5 + 127.5 * l; D[i + 3] = 255; }
  g.putImageData(px, 0, 0); const n = new THREE.CanvasTexture(c); n.flipY = false; n.wrapS = t.wrapS; n.wrapT = t.wrapT; return n;
}
/** `max`: lado de la textura de color; relieve y rugosidad van a la mitad. `seen`: materiales ya enviados en otro nivel, que solo se nombran. */
export async function glb(root, max = 1024, seen = null, jpeg = false, animations = []) {
  await surfacesReady(); const { GLTFExporter } = await load.glb(), done = new Map(), maps = new Map(), turn = (t, size = max / 2) => { if (!t) return null; if (!maps.has(t)) maps.set(t, upright(t, size)); return maps.get(t); };
  root.traverse(o => { // las UV pasan a contar desde arriba, con la transformación de la textura ya aplicada
    if (!o.isMesh || !o.geometry.attributes.uv) return; const m = o.material, t = m.map, uv = o.geometry.attributes.uv.clone(); if (t && !t.matrixAutoUpdate) uv.applyMatrix3(t.matrix); for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const g = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, k === 'uv' ? uv : o.geometry.attributes[k]); g.setIndex(o.geometry.index); o.geometry = g; if (!t) { if (m.emissiveMap) { if (!done.has(m)) { const c = m.clone(); c.userData = {}; c.emissiveMap = turn(m.emissiveMap, max); done.set(m, c); } o.material = done.get(m); } return; }
    if (!done.has(m)) {
      const c = m.clone(); done.set(m, c); c.userData = {}; if (seen) { c.userData.ref = m.uuid; if (seen.has(m.uuid)) { c.map = c.normalMap = c.roughnessMap = c.metalnessMap = c.aoMap = c.bumpMap = c.emissiveMap = null; o.material = c; return; } seen.add(m.uuid); }
      const k = amplio(t) * max; c.map = turn(t, k); c.normalMap = turn(m.normalMap, k / 2); c.roughnessMap = c.metalnessMap = turn(m.roughnessMap, k / 2); c.aoMap = m.aoMap ? c.roughnessMap : null; if (c.emissiveMap) c.emissiveMap = c.map;
      if (jpeg && !c.transparent && m.name.slice(0, 6) !== 'Paleta') for (const q of [c.map, c.normalMap, c.roughnessMap]) if (q) q.userData = { mimeType: 'image/jpeg' };
      if (!t.matrixAutoUpdate) { Object.assign(c.map, { matrixAutoUpdate: true }); c.map.repeat.set(1, 1); c.map.rotation = 0; } if (m.bumpMap) { c.normalMap = relief(t, m.bumpScale, m.userData.size || .6); if (jpeg) c.normalMap.userData = { mimeType: 'image/jpeg' }; c.bumpMap = null; }
    }
    o.material = done.get(m);
  });
  return new Blob([await comprimiendo(() => new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: max * 2, animations }))], { type: 'model/gltf-binary' });
}
/** Exporta un mueble. GLB: metros con texturas. STL/OBJ: milímetros, Z hacia arriba. */
async function exportItem_(it, format, p) {
  if (format === 'pipe') return { blob: new Blob([itemPipe(it)], { type: 'text/plain' }) };
  if (format === 'glb') return { blob: await glb(group(it, p)) };
  if (backend.bob && !it.parts) return bob('export', { script: itemPipe(it, { unit: 1000 }), format });
  return plain(group(it, p), format);
}
async function plain(g, format) {
  g.rotation.x = Math.PI / 2; g.scale.setScalar(1000); g.updateMatrixWorld(true);
  if (format === 'stl') { const { STLExporter } = await load.stl(); return { blob: new Blob([new STLExporter().parse(g, { binary: true })], { type: 'model/stl' }) }; }
  const { OBJExporter } = await load.obj(); return { blob: new Blob([new OBJExporter().parse(g)], { type: 'text/plain' }) };
}
async function exportRoom_(studio, project, format) {
  if (format === 'pipe') return { blob: new Blob([roomPipe(project)], { type: 'text/plain' }) };
  const root = new THREE.Group(); root.name = project.name;
  const r = studio.room.clone(); r.visible = true; r.children.forEach(c => c.visible = true); r.children.find(c => c.geometry?.type === 'PlaneGeometry')?.removeFromParent(); root.add(r);
  for (const it of project.items) { const g = group(it, project); g.position.set(it.x, it.z, -it.y); g.rotation.y = it.rot * Math.PI / 180; root.add(g); }
  return { blob: await glb(root) };
}
/** La casa entera, con muebles y exterior pero sin el suelo del terreno. STL y OBJ en milímetros. */
async function exportHouse_(p, format) {
  if (format === 'pipe') return { blob: new Blob([housePipe(p, false)], { type: 'text/plain' }) };
  const root = new THREE.Group(); root.name = p.name; root.add(...[...sinParpadeo(buildFence(p)), ...sinParpadeo(buildHouse(p))].flatMap(q => houseMesh(q)));
  const put = (it, x, y, z) => { const g = group(it, p); g.position.set(it.x + x, it.z + z, -(it.y + y)); g.rotation.y = it.rot * Math.PI / 180; root.add(g); };
  for (const r of p.rooms) for (const i of r.items) put(i, r.x, r.y, base(p, r.level)); for (const i of p.yard) put(i, 0, 0, 0);
  return format === 'glb' ? { blob: await glb(root) } : plain(root, format);
}

// Mientras se exporta no se suelta ninguna textura, aunque el modelo no esté en la escena.
export const exportItem = (...a) => holding(() => exportItem_(...a));
export const exportRoom = (...a) => holding(() => exportRoom_(...a));
export const exportHouse = (...a) => holding(() => exportHouse_(...a));
