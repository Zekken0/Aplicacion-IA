import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lakeGeometry } from '../view/waterView.js';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const at = (g, x = 0, y = 0, z = 0, r) => { if (r) g.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]); return g.translate(x, y, z); };
const join = (...gs) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)));
const part = (geometry, material) => { geometry.computeVertexNormals(); return { geometry, material }; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function gable(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

// Piezas básicas que la aplicación construye sola: marcadores, luces y bloques.
export const BUILTINS = {
  marcador: { name: 'Punto de aparición', cat: 'Juego', kind: 'marker', build: () => [part(join(at(new THREE.ConeGeometry(0.35, 0.9, 4), 0, 0.45, 0, [Math.PI, 0, 0]), at(new THREE.OctahedronGeometry(0.32), 0, 1.4, 0)), mat('#35c4a5')), part(at(new THREE.ConeGeometry(0.16, 0.5, 4), 0, 1.4, -0.55, [-Math.PI / 2, 0, 0]), mat('#f0b429'))] },
  luz: { name: 'Luz puntual', cat: 'Juego', kind: 'light', build: () => [part(at(new THREE.IcosahedronGeometry(0.25, 1), 0, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }))] },
  cubo: { name: 'Cubo', cat: 'Bloques', build: () => [part(at(box(1, 1, 1), 0, 0.5, 0), mat('#b9bdc1'))] },
  esfera: { name: 'Esfera', cat: 'Bloques', build: () => [part(at(new THREE.SphereGeometry(0.5, 20, 14), 0, 0.5, 0), mat('#b9bdc1', { flatShading: false }))] },
  cilindro: { name: 'Cilindro', cat: 'Bloques', build: () => [part(at(new THREE.CylinderGeometry(0.5, 0.5, 1, 20), 0, 0.5, 0), mat('#b9bdc1'))] },
  rampa: { name: 'Rampa', cat: 'Bloques', build: () => [part(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.5, 0), new THREE.Vector2(1.5, 0), new THREE.Vector2(1.5, 1.5)]), { depth: 2, bevelEnabled: false }).translate(0, 0, -1), mat('#b9bdc1'))] },
  escalera: { name: 'Escalera', cat: 'Bloques', build: () => [part(join(...[0, 1, 2, 3, 4, 5].map((i) => at(box(2, 0.25 * (i + 1), 0.35), 0, 0.125 * (i + 1), 0.875 - i * 0.35))), mat('#b9bdc1'))] },
  muro: { name: 'Muro de piedra', cat: 'Construcción', build: () => [part(at(box(4, 2.4, 0.5), 0, 1.2, 0), mat('#8c8880')), part(join(...[-1.6, -0.55, 0.55, 1.6].map((x) => at(box(0.6, 0.5, 0.62), x, 2.6, 0))), mat('#a29d93'))] },
  casa: { name: 'Casa', cat: 'Construcción', build: () => [part(join(at(box(5, 3, 6), 0, 1.5, 0), at(gable(4.98, 2, 5.98), 0, 3, 0)), mat('#d9c7a3')), part(join(at(box(3.6, 0.2, 6.8), -1.45, 3.98, 0, [0, 0, 0.675]), at(box(3.6, 0.2, 6.8), 1.45, 3.98, 0, [0, 0, -0.675])), mat('#9c4a35')), part(join(at(box(1.1, 2, 0.12), 0, 1, 3.02), at(box(0.8, 0.8, 0.1), -1.6, 1.7, 3.02), at(box(0.8, 0.8, 0.1), 1.6, 1.7, 3.02)), mat('#5a4632'))] },
  torre: { name: 'Torre', cat: 'Construcción', build: () => [part(join(at(new THREE.CylinderGeometry(2, 2.4, 9, 12), 0, 4.5, 0), at(new THREE.CylinderGeometry(2.6, 2.1, 1, 12), 0, 9.5, 0)), mat('#96918a')), part(at(new THREE.ConeGeometry(2.9, 3.4, 12), 0, 11.7, 0), mat('#4d5f7d')), part(at(box(1.2, 2.1, 0.3), 0, 1.05, 2.3), mat('#5a4632'))] },
  puente: { name: 'Puente de madera', cat: 'Construcción', build: () => [part(join(...Array.from({ length: 16 }, (_, i) => at(box(0.45, 0.12, 2.4), -3.75 + i * 0.5, 0.3 + Math.sin((i / 15) * Math.PI) * 0.5, 0))), mat('#8a6540')), part(join(...[-1.15, 1.15].flatMap((z) => [-3.8, -1.9, 0, 1.9, 3.8].map((x) => at(box(0.14, 1.2, 0.14), x, 0.8 + Math.cos((x / 7.6) * Math.PI) * 0.5, z)))), mat('#6b4c2e'))] },
  // Superficie de agua de los lagos: usa el mismo estilo que el mar. No sale en la biblioteca.
  lago: { name: 'Lago', cat: 'Agua', kind: 'water', hidden: true, build: (water) => [{ geometry: lakeGeometry(), material: water }] },
};
