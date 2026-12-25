import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { modernos } from './armas.js';

const leer = (archivo) => window.lumbre.leerModelo(archivo).then((r) => { if (r.error) throw new Error(r.error); return r.ok; });

function silueta(puntos, fondo, bisel = 0.02) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x, y))), { depth: fondo, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2 });
  g.translate(0, 0, -fondo / 2);
  return g;
}
const cil = (r1, r2, h, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n);
const torno = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

// Cada base añade piezas con a(geometría, material, [x, y, z], [rx, ry, rz], [sx, sy, sz]).
const CONSTRUIR = {
  espada(a, m) {
    a(silueta([[-0.09, 0], [0.09, 0], [0.075, 1.35], [0, 1.6], [-0.075, 1.35]], 0.015, 0.018), 'principal', [0, 0, 0], [0, 0, 0], [m.ancho, m.largo, m.grosor]);
    a(new THREE.BoxGeometry(0.56, 0.08, 0.12), 'detalle', [0, -0.03, 0], [0, 0, 0], [m.ancho, 1, m.grosor]);
    a(cil(0.04, 0.045, 0.38), 'secundario', [0, -0.25, 0]);
    a(new THREE.IcosahedronGeometry(0.075, 1), 'detalle', [0, -0.48, 0]);
  },
  hacha(a, m) {
    const alto = 1.5 * m.largo;
    a(cil(0.04, 0.05, alto), 'secundario', [0, alto / 2, 0]);
    a(silueta([[0, -0.12], [0.22, -0.16], [0.46, -0.4], [0.56, 0], [0.46, 0.4], [0.22, 0.16], [0, 0.12]], 0.05), 'principal', [0.02, alto - 0.26, 0], [0, 0, 0], [m.ancho, m.ancho, m.grosor]);
    a(cil(0.08, 0.08, 0.3), 'detalle', [0, alto - 0.26, 0]);
    a(cil(0, 0.05, 0.16), 'detalle', [0, alto + 0.08, 0]);
  },
  martillo(a, m) {
    const alto = 1.4 * m.largo;
    a(cil(0.045, 0.05, alto), 'secundario', [0, alto / 2, 0]);
    a(new THREE.BoxGeometry(0.62, 0.32, 0.32), 'principal', [0, alto, 0], [0, 0, 0], [m.ancho, m.ancho, m.grosor]);
    for (const l of [-1, 1]) a(new THREE.BoxGeometry(0.07, 0.38, 0.38), 'detalle', [l * 0.32 * m.ancho, alto, 0], [0, 0, 0], [1, m.ancho, m.grosor]);
  },
  baston(a, m) {
    const alto = 1.9 * m.largo;
    a(cil(0.045, 0.03, alto), 'secundario', [0, alto / 2, 0]);
    a(new THREE.TorusGeometry(0.19, 0.03, 10, 30, Math.PI * 1.5), 'principal', [0, alto + 0.16, 0], [0, 0, -Math.PI / 4], [m.ancho, m.ancho, m.grosor]);
    a(new THREE.OctahedronGeometry(0.12), 'detalle', [0, alto + 0.17, 0], [0, 0, 0], [m.ancho, m.ancho * 1.3, m.grosor]);
  },
  lanza(a, m) {
    const alto = 2 * m.largo;
    a(cil(0.03, 0.035, alto), 'secundario', [0, alto / 2, 0]);
    a(silueta([[-0.05, 0], [0.05, 0], [0.12, 0.14], [0, 0.55], [-0.12, 0.14]], 0.02), 'principal', [0, alto, 0], [0, 0, 0], [m.ancho, m.ancho, m.grosor]);
    a(cil(0.05, 0.05, 0.12), 'detalle', [0, alto - 0.04, 0]);
  },
  escudo(a, m) {
    const e = [m.ancho, m.largo, m.grosor];
    a(cil(0.7, 0.7, 0.07, 40), 'principal', [0, 0, 0], [Math.PI / 2, 0, 0], [m.ancho, m.grosor, m.largo]);
    a(new THREE.TorusGeometry(0.7, 0.05, 12, 48), 'detalle', [0, 0, 0], [0, 0, 0], e);
    a(new THREE.SphereGeometry(0.17, 24, 16), 'detalle', [0, 0, 0.04], [0, 0, 0], e);
    for (const x of [-0.3, 0.3]) a(new THREE.BoxGeometry(0.05, 1.22, 0.02), 'secundario', [x * m.ancho, 0, 0.045 * m.grosor], [0, 0, 0], [1, m.largo, 1]);
  },
  yelmo(a, m) {
    const e = [m.ancho, m.largo, m.grosor];
    a(new THREE.SphereGeometry(0.45, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), 'principal', [0, 0, 0], [0, 0, 0], e);
    a(new THREE.CylinderGeometry(0.45, 0.4, 0.42, 32, 1, true, 0.75, Math.PI * 2 - 1.5), 'principal', [0, -0.21 * m.largo, 0], [0, 0, 0], e);
    a(new THREE.TorusGeometry(0.45, 0.03, 10, 40), 'detalle', [0, 0, 0], [Math.PI / 2, 0, 0], [m.ancho, m.grosor, 1]);
    a(new THREE.BoxGeometry(0.07, 0.36, 0.05), 'detalle', [0, -0.16 * m.largo, 0.45 * m.grosor], [0, 0, 0], [1, m.largo, 1]);
    a(new THREE.TorusGeometry(0.47, 0.045, 8, 30, Math.PI), 'secundario', [0, 0, 0], [0, Math.PI / 2, 0], [m.grosor, m.largo, 1]);
  },
  coraza(a, m) {
    const e = [m.ancho, m.largo, m.grosor * 0.62];
    a(torno([[0.36, -0.5], [0.33, -0.25], [0.42, 0.05], [0.46, 0.25], [0.4, 0.42], [0.2, 0.5]]), 'principal', [0, 0, 0], [0, 0, 0], e);
    a(new THREE.TorusGeometry(0.36, 0.035, 10, 40), 'secundario', [0, -0.48 * m.largo, 0], [Math.PI / 2, 0, 0], [m.ancho, m.grosor * 0.62, 1]);
    a(new THREE.TorusGeometry(0.2, 0.035, 10, 32), 'detalle', [0, 0.5 * m.largo, 0], [Math.PI / 2, 0, 0], [m.ancho, m.grosor * 0.62, 1]);
    for (const l of [-1, 1]) a(new THREE.SphereGeometry(0.21, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'detalle', [l * 0.46 * m.ancho, 0.24 * m.largo, 0], [0, 0, -l * 0.45], [m.ancho, m.largo, m.grosor]);
  },
  pocion(a, m) {
    const e = [m.ancho, m.largo, m.ancho * m.grosor];
    a(torno([[0, -0.4], [0.24, -0.4], [0.34, -0.26], [0.34, -0.06], [0.12, 0.2], [0.11, 0.4], [0.15, 0.42], [0.15, 0.46], [0, 0.46]]), 'principal', [0, 0, 0], [0, 0, 0], e);
    a(cil(0.1, 0.09, 0.14), 'secundario', [0, 0.5 * m.largo, 0], [0, 0, 0], e);
    a(new THREE.TorusGeometry(0.125, 0.022, 8, 24), 'detalle', [0, 0.2 * m.largo, 0], [Math.PI / 2, 0, 0], [m.ancho, m.ancho * m.grosor, 1]);
  },
  lingote(a, m) {
    const g = new THREE.CylinderGeometry(0.42, 0.56, 0.3, 4).toNonIndexed();
    g.rotateY(Math.PI / 4); g.computeVertexNormals();
    a(g, 'principal', [0, 0, 0], [0, 0, 0], [m.largo * 1.5, m.grosor, m.ancho * 0.75]);
  },
};

Object.assign(CONSTRUIR, modernos(THREE, { silueta, cil, torno }));

export async function crearModelo(m) {
  const grupo = new THREE.Group();
  if (m.archivo) {
    const datos = await leer(m.archivo);
    grupo.add((await new GLTFLoader().parseAsync(new Uint8Array(datos).buffer, '')).scene);
    return grupo;
  }
  if (m.base === 'ninguno') return grupo;
  const mat = (color, metal, brillo = 0, rugosidad = m.rugosidad) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rugosidad, side: THREE.DoubleSide, emissive: brillo ? color : '#000000', emissiveIntensity: brillo || 1 });
  const materiales = {
    principal: mat(m.colorPrincipal, m.metal), secundario: mat(m.colorSecundario, 0.05, 0, 0.8), detalle: mat(m.colorDetalle, m.metal, m.brillo),
  };
  for (const [n, x] of Object.entries(materiales)) x.name = n;
  CONSTRUIR[m.base]((geo, tipo, pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1]) => {
    const malla = new THREE.Mesh(geo, materiales[tipo]);
    malla.name = `${tipo}_${grupo.children.length}`;
    malla.position.set(...pos); malla.rotation.set(...rot); malla.scale.set(...esc);
    grupo.add(malla);
  }, m);
  return grupo;
}

export function liberar(grupo) {
  grupo.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((x) => x?.dispose()); });
}

export async function aGLB(modelo) {
  if (modelo.archivo) return leer(modelo.archivo);
  const grupo = await crearModelo(modelo);
  const datos = await new GLTFExporter().parseAsync(grupo, { binary: true });
  liberar(grupo);
  return new Uint8Array(datos);
}

export class Visor {
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 0.62;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.escena = new THREE.Scene();
    this.escena.environment = new THREE.PMREMGenerator(this.r).fromScene(new RoomEnvironment(), 0.04).texture;
    const luz = new THREE.DirectionalLight('#ffd9b0', 2.2); luz.position.set(3, 4, 5); this.escena.add(luz);
    this.camara = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    this.control = new OrbitControls(this.camara, this.r.domElement);
    this.control.addEventListener('change', () => this.pintar());
    this.turno = 0;
    this.obs = new ResizeObserver(() => this.medir());
  }
  montar(caja) { this.caja = caja; caja.prepend(this.r.domElement); this.obs.disconnect(); this.obs.observe(caja); }
  medir() {
    const { clientWidth: w, clientHeight: h } = this.caja;
    if (!w || !h) return;
    this.r.setSize(w, h); this.camara.aspect = w / h; this.camara.updateProjectionMatrix(); this.pintar();
  }
  async mostrar(modelo, encuadrar) {
    const turno = ++this.turno;
    const nuevo = modelo ? await crearModelo(modelo) : new THREE.Group();
    if (turno !== this.turno) return liberar(nuevo);
    if (this.grupo) { this.escena.remove(this.grupo); liberar(this.grupo); }
    this.grupo = nuevo;
    this.escena.add(nuevo);
    if (encuadrar && nuevo.children.length) {
      const c = new THREE.Box3().setFromObject(nuevo), centro = c.getCenter(new THREE.Vector3()), d = Math.max(c.getSize(new THREE.Vector3()).length(), 0.1);
      this.control.target.copy(centro);
      this.camara.position.copy(centro).add(new THREE.Vector3(0.45, 0.25, 1).normalize().multiplyScalar(d * 1.9));
      this.control.update();
    }
    this.pintar();
  }
  pintar() { this.r.render(this.escena, this.camara); }
}

/** Foto del modelo con fondo transparente, con la proporción de sus casillas. */
let estudio;
const fotos = new Map();
export function foto(o) {
  const clave = JSON.stringify([o.modelo, o.celdasAncho, o.celdasAlto]);
  if (!fotos.has(clave)) fotos.set(clave, retratar(o).catch((e) => { fotos.delete(clave); throw e; }));
  return fotos.get(clave);
}
let turnoFoto = Promise.resolve();
const retratar = (o) => (turnoFoto = turnoFoto.catch(() => {}).then(async () => {
  estudio ??= (() => {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), escena = new THREE.Scene();
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.8;
    escena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    for (const [c, f, p] of [['#ffffff', 2.4, [-2, 4, 4]], ['#cfe0ff', 1.2, [4, 1, 2]]]) { const l = new THREE.DirectionalLight(c, f); l.position.set(...p); escena.add(l); }
    return { r, escena, camara: new THREE.OrthographicCamera() };
  })();
  const { r, escena, camara } = estudio, ancho = o.celdasAncho * 160, alto = o.celdasAlto * 160;
  const grupo = await crearModelo(o.modelo);
  escena.add(grupo);
  camara.position.set(0.45, 0.4, 2).setLength(20); camara.lookAt(0, 0, 0); camara.updateMatrixWorld();
  // Encuadre: caja del modelo vista desde la cámara.
  grupo.updateMatrixWorld(true);
  const caja = new THREE.Box3(), v = new THREE.Vector3();
  grupo.traverse((x) => { const pos = x.geometry?.attributes.position; if (pos) for (let i = 0; i < pos.count; i++) caja.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(x.matrixWorld).applyMatrix4(camara.matrixWorldInverse)); });
  const c = caja.getCenter(new THREE.Vector3()), t = caja.getSize(new THREE.Vector3()), medio = Math.max(t.y / 2, (t.x / 2) * (alto / ancho), 0.01) * 1.16;
  Object.assign(camara, { left: c.x - medio * (ancho / alto), right: c.x + medio * (ancho / alto), top: c.y + medio, bottom: c.y - medio, near: 0.1, far: 60 });
  camara.updateProjectionMatrix();
  r.setSize(ancho, alto, false); r.render(escena, camara);
  const url = r.domElement.toDataURL('image/png');
  escena.remove(grupo); liberar(grupo);
  return url;
}));
