import * as THREE from 'three';
import { horizonPlaces, horizonGround } from '../core/horizon.js';

export class HorizonView {
  constructor() { this.group = new THREE.Group(); this.ground = new THREE.MeshLambertMaterial({ color: '#777' }); }
  // `models`: nombre -> piezas ya cargadas.
  build(cfg, terrain, models, color, sea) {
    this.group.children.forEach((m) => { if (m.userData.own) m.geometry.dispose(); m.dispose?.(); }); this.group.clear();
    if (!cfg) return;
    const by = new Map(); for (const p of horizonPlaces(cfg, terrain.size)) by.set(p.model, [...(by.get(p.model) || []), p]);
    for (const [model, list] of by) for (const part of models.get(model) || []) {
      const m = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(p.s, p.s, p.s))));
      m.frustumCulled = false; this.group.add(m);
    }
    if (cfg.suelo) this.group.add(this.groundMesh(cfg, terrain, color, sea));
  }
  groundMesh(cfg, terrain, color, sea = null) {
    const { position, index } = horizonGround(terrain, terrain.size * 0.71 + cfg.distancia + 5000, sea), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeVertexNormals(); this.ground.color.copy(color);
    const m = new THREE.Mesh(g, this.ground); m.userData.own = true; m.receiveShadow = false; return m;
  }
}
