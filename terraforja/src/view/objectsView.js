import * as THREE from 'three';
import { dress } from './surfaceFx.js';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
export const objMatrix = (o, out = new THREE.Matrix4()) => out.compose(P.fromArray(o.p), Q.fromArray(o.q), S.fromArray(o.s));
const NEAR = 55; // metros con el modelo detallado; más allá, el ligero

// Todos los objetos que comparten modelo se dibujan juntos (instancing).
// La vegetación sembrada solo se envía a la GPU si está cerca de la cámara.
export class ObjectsView {
  constructor() { this.group = new THREE.Group(); this.sets = new Map(); this.dirty = new Set(); this.vegFar = 250; this.cam = new THREE.Vector3(1e9, 0, 0); this.eye = new THREE.Vector3(1e9, 0, 0); }

  bind(assets, objects) {
    this.assets = assets; this.objects = objects;
    for (const id of [...this.sets.keys()]) this.drop(id);
    this.byAsset = new Map();
    for (const o of objects.values()) this.link(o);
    for (const id of this.byAsset.keys()) this.dirty.add(id);
  }
  link(o) { let s = this.byAsset.get(o.asset); if (!s) this.byAsset.set(o.asset, (s = new Set())); s.add(o.id); this.dirty.add(o.asset); }
  unlink(o) { this.byAsset.get(o.asset)?.delete(o.id); this.dirty.add(o.asset); }
  drop(id) { this.sets.get(id)?.levels.forEach((l) => l.meshes.forEach((m) => { this.group.remove(m); m.dispose(); })); this.sets.delete(id); }

  // `eye` es la cámara; `cam`, el centro de lo que se mira; `wide` amplía el radio al mirar desde lejos.
  update(eye, cam, wide = 0) {
    const far = Math.max(this.vegFar, wide);
    if (cam.distanceToSquared(this.cam) > (far * 0.12) ** 2 || Math.abs(far / (this.far || 1) - 1) > 0.2) { this.cam.copy(cam); this.far = far; for (const [id, s] of this.sets) if (s.hasScatter) this.dirty.add(id); }
    if (eye.distanceToSquared(this.eye) > 144) { this.eye.copy(eye); for (const [id, s] of this.sets) if (s.levels.length > 1) this.dirty.add(id); }
    if (!this.dirty.size) return false;
    for (const id of this.dirty) this.rebuild(id);
    this.dirty.clear();
    return true;
  }

  rebuild(id) {
    const asset = this.assets.get(id), ids = this.byAsset.get(id);
    if (!asset || !ids?.size) return this.drop(id);
    const far2 = (this.far || this.vegFar) ** 2, lists = asset.far ? [[], []] : [[]]; let hasScatter = false;
    for (const oid of ids) {
      const o = this.objects.get(oid);
      if (o.hidden) continue;
      if (o.scatter) { hasScatter = true; if ((o.p[0] - this.cam.x) ** 2 + (o.p[2] - this.cam.z) ** 2 > far2) continue; }
      const e = this.eye; lists[asset.far && (o.p[0] - e.x) ** 2 + (o.p[1] - e.y) ** 2 + (o.p[2] - e.z) ** 2 > NEAR * NEAR ? 1 : 0].push(oid);
    }
    let set = this.sets.get(id);
    if (!set || set.parts !== asset.parts || set.far !== asset.far) { this.drop(id); for (const p of [...asset.parts, ...(asset.far || [])]) dress(p.material, !!(asset.plant || asset.pack || asset.packScene || /árbol|planta|natural/i.test(asset.cat || ''))); this.sets.set(id, (set = { parts: asset.parts, far: asset.far, levels: lists.map((_, i) => ({ parts: i ? asset.far : asset.parts, cap: 0, meshes: [], ids: [] })) })); }
    set.hasScatter = hasScatter;
    set.levels.forEach((l, i) => {
      const shown = lists[i];
      if (l.cap < shown.length) {
        l.meshes.forEach((m) => { this.group.remove(m); m.dispose(); }); l.cap = Math.max(8, Math.ceil(shown.length * 1.5));
        l.meshes = l.parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry, p.material, l.cap); m.castShadow = m.receiveShadow = !p.material.transparent; m.userData.level = l; if (p.material.isWater) m.renderOrder = 4; this.group.add(m); return m; });
      }
      l.ids = shown;
      for (const m of l.meshes) { shown.forEach((oid, k) => m.setMatrixAt(k, objMatrix(this.objects.get(oid), M))); m.count = shown.length; m.visible = shown.length > 0; m.instanceMatrix.needsUpdate = true; if (shown.length) m.computeBoundingSphere(); }
    });
  }

  // Actualización rápida mientras se arrastra, sin rehacer el grupo entero.
  touch(id) {
    const o = this.objects.get(id);
    for (const l of this.sets.get(o.asset)?.levels || []) { const i = l.ids.indexOf(id); if (i < 0) continue; objMatrix(o, M); for (const m of l.meshes) { m.setMatrixAt(i, o.hidden ? HIDE : M); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); } }
  }

  pick(raycaster) {
    for (const h of raycaster.intersectObjects(this.group.children.filter((m) => m.visible), false)) { const id = h.object.userData.level?.ids[h.instanceId], o = id && this.objects.get(id); if (o) return { id, point: h.point, distance: h.distance, locked: o.locked }; }
    return null;
  }
}
