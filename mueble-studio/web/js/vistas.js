// Fotos de las habitaciones vistas desde fuera, una por ventana: es lo que se enseña mientras el interior no está cargado.
import * as THREE from 'three';
import { surfacesReady } from './acabados.js';

const OJO = 8, ALTO = 1.7; // desde dónde se hace la foto: metros hacia fuera y altura de los ojos
const PARTES = /^(suelo|forjado|techo|muro|cortinas|barras|barandillas)/;
export const visible = k => PARTES.test(k);
/** root: lo de dentro, ya en metros y con Y hacia arriba. L: ventanas { c: centro, u: derecha vista desde fuera, n: hacia fuera, w, h }. Devuelve un JPEG con todas en cuadrícula. */
export async function fotos(root, L) {
  await surfacesReady(); const S = L.length > 24 ? 128 : 192, cols = Math.ceil(Math.sqrt(L.length)), filas = Math.ceil(L.length / cols), canvas = document.createElement('canvas'); canvas.width = cols * S; canvas.height = filas * S;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), sol = new THREE.DirectionalLight('#fff4e2', 1.5); let blob;
  try {
    r.setPixelRatio(1); r.setSize(cols * S, filas * S, false); r.autoClear = false; r.setClearColor('#39424a'); r.clear(); r.setScissorTest(true); scene.add(root, new THREE.HemisphereLight('#ffffff', '#b9a48a', 1.7), sol, sol.target); cam.matrixAutoUpdate = false;
    L.forEach((v, i) => {
      const c = new THREE.Vector3(...v.c), u = new THREE.Vector3(...v.u), n = new THREE.Vector3(...v.n), y = new THREE.Vector3(0, 1, 0), dy = c.y - ALTO, ojo = c.clone().addScaledVector(n, OJO); ojo.y = ALTO;
      cam.matrix.makeBasis(u, y, n).setPosition(ojo); cam.matrixWorldNeedsUpdate = true; cam.projectionMatrix.makePerspective(-v.w / 2, v.w / 2, dy + v.h / 2, dy - v.h / 2, OJO, 60); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); // el encuadre es justo el hueco
      sol.position.copy(c).addScaledVector(n, 3).add(new THREE.Vector3(0, 2, 0)); sol.target.position.copy(c); const X = i % cols * S, Y = (filas - 1 - Math.floor(i / cols)) * S; r.setViewport(X, Y, S, S); r.setScissor(X, Y, S, S); r.clear(); r.render(scene, cam);
    });
    blob = await new Promise(k => canvas.toBlob(k, 'image/jpeg', .86));
  } finally { root.traverse(o => o.isMesh && o.geometry.dispose()); scene.clear(); r.dispose(); r.forceContextLoss(); }
  return { blob, cols, filas };
}
