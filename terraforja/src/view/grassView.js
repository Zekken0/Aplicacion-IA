import * as THREE from 'three';
import { grassTile, GRASS_TILE } from '../core/grass.js';

const MAX = 24000;

export class GrassView {
  constructor() {
    this.uniforms = { uFar: { value: 60 }, uCam: { value: new THREE.Vector3() } };
    this.material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      // Cada trozo se inclina con el terreno y encoge antes de desaparecer a lo lejos.
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iPos; attribute vec3 iRot; uniform float uFar; uniform vec3 uCam;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(iRot.y, sqrt(max(1.0 - iRot.y * iRot.y - iRot.z * iRot.z, 0.05)), iRot.z);')
        .replace('#include <begin_vertex>', `
          float cs = cos(iRot.x), sn = sin(iRot.x), queda = 1.0 - smoothstep(uFar * 0.8, uFar, distance(uCam.xz, iPos.xz));
          vec3 g = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs) * iPos.w;
          vec3 up = objectNormal;
          vec3 transformed = iPos.xyz + vec3(g.x, -(g.x * up.x + g.z * up.z) / up.y, g.z) + vec3(up.x * 0.4, 1.0, up.z * 0.4) * g.y * queda - vec3(0.0, (1.0 - queda) * 0.4, 0.0);`);
      // Las hojas se iluminan como el suelo por las dos caras; si no, la de atrás sale negra.
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), this.material); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.rot = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.far = 60; this.tiles = new Map(); this.last = '';
  }
  // `part`: geometría y material de una pieza de césped del generador.
  setPlant(part) {
    const g = new THREE.InstancedBufferGeometry(), s = part.geometry; g.index = s.index;
    for (const k of ['position', 'uv']) g.setAttribute(k, s.attributes[k]);
    g.setAttribute('color', s.attributes.color || new THREE.BufferAttribute(new Float32Array(s.attributes.position.count * 3).fill(1), 3));
    g.setAttribute('normal', s.attributes.normal); g.setAttribute('iPos', this.data); g.setAttribute('iRot', this.rot); g.instanceCount = 0;
    this.mesh.geometry.dispose(); this.mesh.geometry = g; const m = part.material;
    this.material.map = m.map; this.material.color.copy(m.color); this.material.alphaTest = m.alphaTest; this.material.needsUpdate = true; this.reset();
  }
  setTerrain(t, cfg) { this.t = t; this.cfg = cfg; this.reset(); }
  reset() { this.tiles.clear(); this.last = ''; }
  invalidateRect(r) {
    const c = this.t.cell / GRASS_TILE;
    for (let z = Math.floor(r.z0 * c); z <= Math.ceil(r.z1 * c); z++) for (let x = Math.floor(r.x0 * c); x <= Math.ceil(r.x1 * c); x++) this.tiles.delete(x + ',' + z);
    this.last = '';
  }
  build(x, z) { const d = grassTile(this.t, this.cfg, x, z), out = new Float32Array((d.length / 5) * 7); for (let i = 0, o = 0; i < d.length; i += 5, o += 7) { const n = this.t.normalAt(d[i], d[i + 2]); out.set([d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], n[0], n[2]], o); } return out; }

  update(cam) {
    this.uniforms.uCam.value.copy(cam); this.uniforms.uFar.value = this.far;
    if (!this.far || !this.mesh.geometry.attributes.iPos) { this.mesh.visible = false; return; }
    const half = this.t.size / 2, tx = Math.floor((cam.x + half) / GRASS_TILE), tz = Math.floor((cam.z + half) / GRASS_TILE), key = tx + ',' + tz + ',' + this.far;
    if (key === this.last) return;
    this.last = key;
    const R = Math.ceil(this.far / GRASS_TILE), max = Math.ceil(this.t.size / GRASS_TILE), list = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = tx + i, z = tz + j; if (x < 0 || z < 0 || x >= max || z >= max || i * i + j * j > (R + 0.7) ** 2) continue; list.push([i * i + j * j, x, z]); }
    list.sort((a, b) => a[0] - b[0]);
    let n = 0;
    for (const [, x, z] of list) {
      const k = x + ',' + z; let d = this.tiles.get(k); if (!d) this.tiles.set(k, (d = this.build(x, z)));
      for (let q = 0; q < d.length && n < MAX; q += 7, n++) { this.data.array.set(d.subarray(q, q + 4), n * 4); this.rot.array.set(d.subarray(q + 4, q + 7), n * 3); }
    }
    if (this.tiles.size > 1500) this.tiles.clear();
    this.data.clearUpdateRanges(); this.data.addUpdateRange(0, n * 4); this.data.needsUpdate = true; this.rot.clearUpdateRanges(); this.rot.addUpdateRange(0, n * 3); this.rot.needsUpdate = true;
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
  }
}
