import * as THREE from 'three';
import { grassTile, GRASS_TILE } from '../core/grass.js';

// Mata de tres briznas cruzadas: 9 triángulos.
export function tuftGeometry() {
  const p = [], c = [], idx = [];
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.4, dx = Math.cos(a), dz = Math.sin(a), ox = dz * 0.12, oz = -dx * 0.12, w = 0.07, k = p.length / 3;
    const put = (s, y, bend) => { p.push(ox + dx * s * w + dz * bend, y, oz + dz * s * w - dx * bend); c.push(y); };
    put(-1, 0, 0); put(1, 0, 0); put(-0.65, 0.55, 0.06); put(0.65, 0.55, 0.06); put(0, 1, 0.22);
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(c.flatMap((y) => [0.5, 1 - y]), 2));
  g.setIndex(idx);
  return g;
}

const MAX = 90000;

export class GrassView {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), src = tuftGeometry();
    g.index = src.index; Object.assign(g.attributes, src.attributes);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.rot = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.data); g.setAttribute('iRot', this.rot);
    g.instanceCount = 0;
    this.uniforms = { uH: { value: 0.7 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFar: { value: 80 }, uCam: { value: new THREE.Vector3() } };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iPos; attribute float iRot; uniform float uH, uFar; uniform vec3 uCam; varying float vK;')
        .replace('#include <begin_vertex>', `
          float cs = cos(iRot), sn = sin(iRot), fade = 1.0 - smoothstep(uFar * 0.75, uFar, distance(uCam.xz, iPos.xz));
          vec3 transformed = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs) * uH * iPos.w * fade + iPos.xyz;
          vK = position.y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uA, uB; varying float vK;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = mix(uA, uB, vK);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.far = 80; this.tiles = new Map(); this.last = '';
  }

  setTerrain(t, cfg) { this.t = t; this.cfg = cfg; this.reset(); }
  setConfig(cfg) {
    this.cfg = cfg; this.uniforms.uH.value = cfg.height; this.uniforms.uA.value.set(cfg.base); this.uniforms.uB.value.set(cfg.tip); this.reset();
  }
  reset() { this.tiles.clear(); this.last = ''; }
  invalidateRect(r) {
    const c = this.t.cell / GRASS_TILE;
    for (let z = Math.floor(r.z0 * c); z <= Math.ceil(r.z1 * c); z++) for (let x = Math.floor(r.x0 * c); x <= Math.ceil(r.x1 * c); x++) this.tiles.delete(x + ',' + z);
    this.last = '';
  }

  update(cam) {
    this.uniforms.uCam.value.copy(cam); this.uniforms.uFar.value = this.far;
    if (!this.far) { this.mesh.visible = false; return; }
    const half = this.t.size / 2, tx = Math.floor((cam.x + half) / GRASS_TILE), tz = Math.floor((cam.z + half) / GRASS_TILE), key = tx + ',' + tz + ',' + this.far;
    if (key === this.last) return;
    this.last = key;
    const R = Math.ceil(this.far / GRASS_TILE), max = Math.ceil(this.t.size / GRASS_TILE), list = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = tx + i, z = tz + j;
      if (x < 0 || z < 0 || x >= max || z >= max || i * i + j * j > (R + 0.7) ** 2) continue;
      list.push([i * i + j * j, x, z]);
    }
    list.sort((a, b) => a[0] - b[0]);
    let n = 0;
    for (const [, x, z] of list) {
      const k = x + ',' + z;
      let d = this.tiles.get(k);
      if (!d) this.tiles.set(k, (d = grassTile(this.t, this.cfg, x, z)));
      for (let q = 0; q < d.length && n < MAX; q += 5, n++) {
        const o = n * 4;
        this.data.array[o] = d[q]; this.data.array[o + 1] = d[q + 1]; this.data.array[o + 2] = d[q + 2]; this.data.array[o + 3] = d[q + 3]; this.rot.array[n] = d[q + 4];
      }
    }
    if (this.tiles.size > 1500) this.tiles.clear();
    this.data.clearUpdateRanges(); this.data.addUpdateRange(0, n * 4); this.data.needsUpdate = true;
    this.rot.clearUpdateRanges(); this.rot.addUpdateRange(0, n); this.rot.needsUpdate = true;
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
  }
}
