import * as THREE from 'three';
import { horizonPlaces } from '../core/horizon.js';

export class HorizonView {
  constructor() { this.group = new THREE.Group(); }
  // `models`: nombre -> piezas ya cargadas.
  build(cfg, terrain, models) {
    this.group.children.forEach((m) => m.dispose()); this.group.clear();
    if (!cfg) return;
    const by = new Map(); for (const p of horizonPlaces(cfg, terrain.size)) by.set(p.model, [...(by.get(p.model) || []), p]);
    for (const [model, list] of by) for (const part of models.get(model) || []) {
      const m = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(p.s, p.s, p.s))));
      m.frustumCulled = false; this.group.add(m);
    }
  }
}
