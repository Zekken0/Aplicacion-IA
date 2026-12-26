import * as THREE from 'three';
import { objMatrix } from '../view/objectsView.js';

export const round = (v, d = 5) => { const k = 10 ** d, r = Math.round(v * k) / k; return Object.is(r, -0) ? 0 : r; };
export const slug = (s) => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'mapa').slice(0, 60);

// Lista plana de objetos: los grupos se deshacen en sus piezas.
export function flattenItems(doc) {
  const out = [];
  const add = (asset, name, m, scatter, src) => {
    if (!asset || asset.kind === 'volume') return; // las zonas van aparte
    if (asset.kind === 'group') { for (const c of asset.children) add(doc.assets.get(c.asset), `${name}_${c.name}`, m.clone().multiply(objMatrix(c)), scatter); return; }
    out.push({ asset, name, m, scatter, src });
  };
  for (const o of doc.objects.values()) if (!o.hidden) add(doc.assets.get(o.asset), o.name, objMatrix(o), !!o.scatter, o);
  return out;
}

export function trs(m) {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  m.decompose(p, q, s);
  return { p: p.toArray(), q: q.toArray(), s: s.toArray() };
}

export function uniqueNamer() {
  const used = new Map();
  return (n) => { const c = used.get(n) || 0; used.set(n, c + 1); return c ? `${n}_${c + 1}` : n; };
}

// Color del material con el promedio de los colores por vértice, que el OBJ no guarda.
export function plainColor({ geometry, material }) {
  if (!material.color) return new THREE.Color('#2f7f9a');
  const c = material.color.clone(), a = material.vertexColors && geometry.attributes.color;
  if (a) { const s = [0, 0, 0]; for (let i = 0; i < a.count; i++) { s[0] += a.getX(i); s[1] += a.getY(i); s[2] += a.getZ(i); } c.r *= s[0] / a.count; c.g *= s[1] / a.count; c.b *= s[2] / a.count; }
  return c;
}

// OBJ + MTL a partir de las piezas aplanadas (Unity no lee glTF de serie).
export function partsToObj(parts, id, textureName) {
  const L = [`mtllib ${id}.mtl`, `o ${id}`], M = [];
  let base = 1;
  parts.forEach(({ geometry: g, material: m }, k) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, ix = g.index, mat = `${id}_${k}`, f = (v) => round(v, 5);
    for (let i = 0; i < P.count; i++) L.push(`v ${f(P.getX(i))} ${f(P.getY(i))} ${f(P.getZ(i))}`);
    for (let i = 0; i < P.count; i++) L.push(U ? `vt ${f(U.getX(i))} ${f(1 - U.getY(i))}` : 'vt 0 0');
    for (let i = 0; i < P.count; i++) L.push(`vn ${f(N.getX(i))} ${f(N.getY(i))} ${f(N.getZ(i))}`);
    L.push(`g ${mat}`, `usemtl ${mat}`);
    const n = ix ? ix.count : P.count, v = (i) => { const a = (ix ? ix.getX(i) : i) + base; return `${a}/${a}/${a}`; };
    for (let i = 0; i + 2 < n; i += 3) L.push(`f ${v(i)} ${v(i + 1)} ${v(i + 2)}`);
    base += P.count;
    const c = m.color ? plainColor({ geometry: g, material: m }).convertLinearToSRGB() : { r: 1, g: 1, b: 1 }, tex = textureName?.(k);
    M.push(`newmtl ${mat}`, `Kd ${round(c.r, 4)} ${round(c.g, 4)} ${round(c.b, 4)}`, 'Ks 0 0 0', `d ${m.transparent ? round(m.opacity, 3) : 1}`, ...(tex ? [`map_Kd ${tex}`] : []), '');
  });
  return { obj: L.join('\n') + '\n', mtl: M.join('\n') };
}
