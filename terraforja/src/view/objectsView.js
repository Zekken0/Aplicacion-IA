import * as THREE from 'three';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
export const objMatrix = (o, out = new THREE.Matrix4()) => out.compose(P.fromArray(o.p), Q.fromArray(o.q), S.fromArray(o.s));

// Todos los objetos que comparten modelo se dibujan juntos (instancing).
// La vegetación sembrada solo se envía a la GPU si está cerca de la cámara.
export class ObjectsView {
  constructor() { this.group = new THREE.Group(); this.sets = new Map(); this.dirty = new Set(); this.vegFar = 250; this.cam = new THREE.Vector3(1e9, 0, 0); }

  bind(assets, objects) {
    this.assets = assets; this.objects = objects;
    for (const id of [...this.sets.keys()]) this.drop(id);
    this.byAsset = new Map();
    for (const o of objects.values()) this.link(o);
    for (const id of this.byAsset.keys()) this.dirty.add(id);
  }
  link(o) { let s = this.byAsset.get(o.asset); if (!s) this.byAsset.set(o.asset, (s = new Set())); s.add(o.id); this.dirty.add(o.asset); }
  unlink(o) { this.byAsset.get(o.asset)?.delete(o.id); this.dirty.add(o.asset); }
  drop(id) { this.sets.get(id)?.meshes.forEach((m) => { this.group.remove(m); m.dispose(); }); this.sets.delete(id); }

  // `wide` amplía el radio cuando la cámara mira el mapa desde lejos.
  update(cam, wide = 0) {
    const far = Math.max(this.vegFar, wide);
    if (cam.distanceToSquared(this.cam) > (far * 0.12) ** 2 || Math.abs(far / (this.far || 1) - 1) > 0.2) {
      this.cam.copy(cam); this.far = far;
      for (const [id, s] of this.sets) if (s.hasScatter) this.dirty.add(id);
    }
    if (!this.dirty.size) return false;
    for (const id of this.dirty) this.rebuild(id);
    this.dirty.clear();
    return true;
  }

  rebuild(id) {
    const asset = this.assets.get(id), ids = this.byAsset.get(id);
    if (!asset || !ids?.size) return this.drop(id);
    const far2 = (this.far || this.vegFar) ** 2, shown = []; let hasScatter = false;
    for (const oid of ids) {
      const o = this.objects.get(oid);
      if (o.hidden) continue;
      if (o.scatter) { hasScatter = true; if ((o.p[0] - this.cam.x) ** 2 + (o.p[2] - this.cam.z) ** 2 > far2) continue; }
      shown.push(oid);
    }
    let set = this.sets.get(id);
    if (!set || set.cap < shown.length || set.parts !== asset.parts) {
      this.drop(id);
      const cap = Math.max(8, Math.ceil(shown.length * 1.5));
      set = { cap, parts: asset.parts, meshes: asset.parts.map((p) => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, cap);
        m.castShadow = m.receiveShadow = !p.material.transparent; m.userData.asset = id;
        this.group.add(m); return m;
      }) };
      this.sets.set(id, set);
    }
    set.hasScatter = hasScatter; set.ids = shown;
    for (const m of set.meshes) {
      shown.forEach((oid, i) => m.setMatrixAt(i, objMatrix(this.objects.get(oid), M)));
      m.count = shown.length; m.visible = shown.length > 0; m.instanceMatrix.needsUpdate = true;
      if (shown.length) m.computeBoundingSphere();
    }
  }

  // Actualización rápida mientras se arrastra, sin rehacer el grupo entero.
  touch(id) {
    const o = this.objects.get(id), set = this.sets.get(o.asset), i = set ? set.ids.indexOf(id) : -1;
    if (i < 0) return;
    objMatrix(o, M);
    for (const m of set.meshes) { m.setMatrixAt(i, o.hidden ? HIDE : M); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  }

  pick(raycaster) {
    let best = null;
    for (const h of raycaster.intersectObjects(this.group.children, false)) {
      const id = this.sets.get(h.object.userData.asset)?.ids[h.instanceId], o = id && this.objects.get(id);
      if (o && !best) best = { id, point: h.point, distance: h.distance, locked: o.locked };
    }
    return best;
  }
}
