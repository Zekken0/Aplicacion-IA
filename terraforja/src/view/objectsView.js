import * as THREE from 'three';
import { dress } from './surfaceFx.js';
import { raycastCard } from './impostor.js';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
// Copia de un material con el aspecto propio de un objeto.
function personal(src, m) {
  const o = src.isMeshStandardMaterial ? src.clone() : new THREE.MeshStandardMaterial({ color: src.color, map: src.map, alphaTest: src.alphaTest, side: src.side, transparent: src.transparent, opacity: src.opacity, vertexColors: src.vertexColors, flatShading: src.flatShading, roughness: 0.9 });
  if (o.color) o.color.multiply(new THREE.Color(m.tinte)); if (m.rugosidad >= 0) o.roughness = m.rugosidad; if (m.metal >= 0) o.metalness = m.metal;
  if (m.emision > 0) { o.emissive.set(m.colorEmision); o.emissiveIntensity = m.emision * 1.6; o.emissiveMap = src.map || null; }
  o.defines = { ...o.defines, ...(m.rugosidad >= 0 || m.metal >= 0 ? { FX_PROPIO: '' } : {}), ...(m.reflejos > 0 ? { FX_REFLEJO: m.reflejos.toFixed(1) } : {}) }; return o;
}
export const objMatrix = (o, out = new THREE.Matrix4()) => out.compose(P.fromArray(o.p), Q.fromArray(o.q), S.fromArray(o.s));
const NEAR = 55; // metros con el modelo detallado; más allá, el ligero
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Hasta dónde llega cada versión. Los árboles tienen además su foto para lo lejano: cuanto más altos, más lejos cambian.
export const reach = (asset, scale = 1, k = 1) => { if (!asset.card) return [NEAR, Infinity]; const h = (asset.box.max.y - asset.box.min.y) * scale; return [clamp(h * 3.4, 24, 65) * k, clamp(h * 8, 65, 170) * k]; };

// Todos los objetos que comparten modelo se dibujan juntos (instancing).
// La vegetación sembrada solo se envía a la GPU si está cerca de la cámara.
export class ObjectsView {
  constructor() { this.group = new THREE.Group(); this.sets = new Map(); this.dirty = new Set(); this.vegFar = 250; this.cam = new THREE.Vector3(1e9, 0, 0); this.eye = new THREE.Vector3(1e9, 0, 0); this.detail = 1; }

  bind(assets, objects) {
    this.assets = assets; this.objects = objects;
    for (const id of [...this.sets.keys()]) this.drop(id);
    this.byAsset = new Map();
    for (const o of objects.values()) this.link(o);
    for (const id of this.byAsset.keys()) this.dirty.add(id);
  }
  link(o) { let s = this.byAsset.get(o.asset); if (!s) this.byAsset.set(o.asset, (s = new Set())); s.add(o.id); this.dirty.add(o.asset); }
  unlink(o) { this.byAsset.get(o.asset)?.delete(o.id); this.dirty.add(o.asset); }
  drop(id) {
    for (const k of this.solo?.get(id) || []) { const s = this.sets.get(k); s?.levels.forEach((l) => l.parts.forEach((p) => p.material.dispose())); this.dropSet(k); }
    this.solo?.delete(id); this.dropSet(id);
  }
  dropSet(id) { this.sets.get(id)?.levels.forEach((l) => l.meshes.forEach((m) => { this.group.remove(m); m.dispose(); })); this.sets.delete(id); }

  // `eye` es la cámara; `cam`, el centro de lo que se mira; `wide` amplía el radio al mirar desde lejos.
  update(eye, cam, wide = 0) {
    const far = Math.max(this.vegFar, wide);
    if (cam.distanceToSquared(this.cam) > (far * 0.12) ** 2 || Math.abs(far / (this.far || 1) - 1) > 0.2) { this.cam.copy(cam); this.far = far; for (const [id, s] of this.sets) if (s.hasScatter) this.dirty.add(id); }
    if (eye.distanceToSquared(this.eye) > 64) { this.eye.copy(eye); for (const [id, s] of this.sets) if (s.levels.length > 1) this.dirty.add(id); }
    if (!this.dirty.size) return false;
    for (const id of this.dirty) this.rebuild(id);
    this.dirty.clear();
    return true;
  }

  rebuild(id) {
    const asset = this.assets.get(id), ids = this.byAsset.get(id);
    if (!asset || !ids?.size) return this.drop(id);
    this.solo ||= new Map(); const own = [...ids].filter((q) => this.objects.get(q).mat && !this.objects.get(q).hidden), keep = new Set(own.map((q) => `${id}#${q}`));
    for (const k of this.solo.get(id) || []) if (!keep.has(k)) { this.sets.get(k)?.levels.forEach((l) => l.parts.forEach((p) => p.material.dispose())); this.dropSet(k); }
    this.solo.set(id, keep); own.forEach((q) => this.buildSolo(id, asset, q));
    const far2 = (this.far || this.vegFar) ** 2, lists = asset.card ? [[], [], []] : asset.far ? [[], []] : [[]]; let hasScatter = false;
    for (const oid of ids) {
      const o = this.objects.get(oid);
      if (o.hidden || o.mat) continue;
      if (o.scatter) { hasScatter = true; if ((o.p[0] - this.cam.x) ** 2 + (o.p[2] - this.cam.z) ** 2 > far2) continue; }
      const e = this.eye; if (lists.length === 1) { lists[0].push(oid); continue; }
      const d = Math.hypot(o.p[0] - e.x, o.p[1] - e.y, o.p[2] - e.z), [a, b] = reach(asset, o.s[1], this.detail); lists[d < a ? 0 : d < b || !asset.card ? 1 : 2].push(oid);
    }
    let set = this.sets.get(id);
    if (!set || set.parts !== asset.parts || set.far !== asset.far || set.card !== asset.card) { this.dropSet(id); for (const p of [...asset.parts, ...(asset.far || [])]) dress(p.material, !!((asset.plant && asset.plant.kind !== 'roca') || asset.pack || asset.packScene || /árbol|planta|natural/i.test(asset.cat || ''))); this.sets.set(id, (set = { parts: asset.parts, far: asset.far, card: asset.card, levels: lists.map((_, i) => ({ parts: i === 2 ? asset.card.parts : i ? asset.far || asset.parts : asset.parts, cap: 0, meshes: [], ids: [] })) })); }
    set.hasScatter = hasScatter;
    set.levels.forEach((l, i) => {
      const shown = lists[i];
      if (l.cap < shown.length) {
        l.meshes.forEach((m) => { this.group.remove(m); m.dispose(); }); l.cap = Math.max(8, Math.ceil(shown.length * 1.5));
        l.meshes = l.parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry, p.material, l.cap); m.castShadow = m.receiveShadow = !p.material.transparent; m.userData.level = l; m.userData.volume = asset.kind === 'volume'; if (p.card) { m.customDepthMaterial = p.depth; m.raycast = raycastCard; } if (p.material.isWater) m.renderOrder = 4; this.group.add(m); return m; });
      }
      l.ids = shown;
      for (const m of l.meshes) { shown.forEach((oid, k) => m.setMatrixAt(k, objMatrix(this.objects.get(oid), M))); m.count = shown.length; m.visible = shown.length > 0; m.instanceMatrix.needsUpdate = true; if (shown.length) m.computeBoundingSphere(); }
    });
  }

  // Un objeto con aspecto propio se dibuja aparte, con sus materiales.
  buildSolo(id, asset, oid) {
    const key = `${id}#${oid}`, o = this.objects.get(oid); let set = this.sets.get(key);
    if (!set || set.mat !== o.mat || set.src !== asset.parts) {
      if (set) { set.levels[0].parts.forEach((p) => p.material.dispose()); this.dropSet(key); }
      const parts = asset.parts.map((p) => ({ geometry: p.geometry, material: p.material.isWater ? p.material : personal(p.material, o.mat) })), level = { parts, cap: 1, ids: [oid], meshes: [] }; for (const p of parts) dress(p.material, !!((asset.plant && asset.plant.kind !== 'roca') || asset.pack));
      level.meshes = parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry, p.material, 1); m.castShadow = m.receiveShadow = !p.material.transparent; m.userData.level = level; this.group.add(m); return m; }); this.sets.set(key, (set = { mat: o.mat, src: asset.parts, levels: [level] }));
    }
    objMatrix(o, M); for (const m of set.levels[0].meshes) { m.setMatrixAt(0, M); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  }

  // Actualización rápida mientras se arrastra, sin rehacer el grupo entero.
  touch(id) {
    const o = this.objects.get(id);
    for (const l of (this.sets.get(o.mat ? `${o.asset}#${id}` : o.asset))?.levels || []) { const i = l.ids.indexOf(id); if (i < 0) continue; objMatrix(o, M); for (const m of l.meshes) { m.setMatrixAt(i, o.hidden ? HIDE : M); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); } }
  }

  pick(raycaster) {
    let volume = null; // una zona solo se elige si no hay nada más debajo
    for (const h of raycaster.intersectObjects(this.group.children.filter((m) => m.visible), false)) { const id = h.object.userData.level?.ids[h.instanceId], o = id && this.objects.get(id); if (!o) continue; const hit = { id, point: h.point, distance: h.distance, locked: o.locked, volume: !!h.object.userData.volume }; if (!hit.volume) return hit; volume ||= hit; }
    return volume;
  }
}
