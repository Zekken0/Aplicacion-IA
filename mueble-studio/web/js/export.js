import * as THREE from 'three';
import { buildItem, DEF } from './catalog.js';
import { itemMeshes, houseMesh } from './meshes.js';
import { buildHouse, buildPlot, base } from './house.js';
import { itemPipe, roomPipe, housePipe } from './pipe.js';
import { backend, bob } from './backend.js';

const load = { glb: () => import('../vendor/jsm/exporters/GLTFExporter.js'), stl: () => import('../vendor/jsm/exporters/STLExporter.js'), obj: () => import('../vendor/jsm/exporters/OBJExporter.js') };
function group(it) { const g = new THREE.Group(); g.name = DEF[it.type].name; g.add(...itemMeshes(buildItem(it), it)); return g; }
export async function glb(root, max = 1024) {
  const { GLTFExporter } = await load.glb();
  root.traverse(o => { // otros programas no entienden nuestra matriz de textura: va aplicada en las UV
    const t = o.material?.map; if (!t || t.matrixAutoUpdate) return;
    o.geometry = o.geometry.clone(); const uv = o.geometry.attributes.uv; o.geometry.setAttribute('uv', uv.clone().applyMatrix3(t.matrix));
    o.material = o.material.clone(); const m = o.material.map = t.clone(); m.matrixAutoUpdate = true; m.repeat.set(1, 1); m.rotation = 0; o.material.bumpMap = null; if (o.material.emissiveMap) o.material.emissiveMap = m;
  });
  return new Blob([await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: max })], { type: 'model/gltf-binary' });
}
/** Exporta un mueble. GLB: metros con texturas. STL/OBJ: milímetros, Z hacia arriba. */
export async function exportItem(it, format) {
  if (format === 'pipe') return { blob: new Blob([itemPipe(it)], { type: 'text/plain' }) };
  if (format === 'glb') return { blob: await glb(group(it)) };
  if (backend.bob) return bob('export', { script: itemPipe(it, { unit: 1000 }), format });
  return plain(group(it), format);
}
async function plain(g, format) {
  g.rotation.x = Math.PI / 2; g.scale.setScalar(1000); g.updateMatrixWorld(true);
  if (format === 'stl') { const { STLExporter } = await load.stl(); return { blob: new Blob([new STLExporter().parse(g, { binary: true })], { type: 'model/stl' }) }; }
  const { OBJExporter } = await load.obj(); return { blob: new Blob([new OBJExporter().parse(g)], { type: 'text/plain' }) };
}
export async function exportRoom(studio, project, format) {
  if (format === 'pipe') return { blob: new Blob([roomPipe(project)], { type: 'text/plain' }) };
  const root = new THREE.Group(); root.name = project.name;
  const r = studio.room.clone(); r.visible = true; r.children.forEach(c => c.visible = true); r.children.find(c => c.geometry?.type === 'PlaneGeometry')?.removeFromParent(); root.add(r);
  for (const it of project.items) { const g = group(it); g.position.set(it.x, it.z, -it.y); g.rotation.y = it.rot * Math.PI / 180; root.add(g); }
  return { blob: await glb(root) };
}
/** La casa entera, con terreno, muebles y exterior. STL y OBJ en milímetros. */
export async function exportHouse(p, format) {
  if (format === 'pipe') return { blob: new Blob([housePipe(p)], { type: 'text/plain' }) };
  const root = new THREE.Group(); root.name = p.name; root.add(...[...buildPlot(p), ...buildHouse(p)].map(houseMesh));
  const put = (it, x, y, z) => { const g = group(it); g.position.set(it.x + x, it.z + z, -(it.y + y)); g.rotation.y = it.rot * Math.PI / 180; root.add(g); };
  for (const r of p.rooms) for (const i of r.items) put(i, r.x, r.y, base(p, r.level)); for (const i of p.yard) put(i, 0, 0, 0);
  return format === 'glb' ? { blob: await glb(root) } : plain(root, format);
}
