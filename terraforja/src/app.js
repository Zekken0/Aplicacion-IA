import * as THREE from 'three';
import { Viewport, thumbnail, partsGroup } from './view/viewport.js';
import { LAYER_RES } from './view/terrainView.js';
import { objMatrix } from './view/objectsView.js';
import { Terrain, unionRect } from './core/terrain.js';
import { applyBrush, carveLake } from './core/brushes.js';
import { History } from './core/history.js';
import { createNoise, mulberry32 } from './core/noise.js';
import { ScatterGrid, scatterPoints } from './core/scatter.js';
import { sampleCurve, carvePath, ribbon } from './core/path.js';
import { GRASS_DEFAULT } from './core/grass.js';
import { ENV_DEFAULT, VALUES, skyKey, cycleAt } from './core/moments.js';
import { parseSky, effectiveSky, hasTuning, flip, MOON } from './core/skyTune.js';
import { dirOf } from './view/liveSky.js';
import { ClimateSound } from './climateSound.js';
import { Solids, trunkOf, solidKind } from './core/trunk.js';
import { bakeImpostor } from './view/impostor.js';
import { flattenItems, plainColor } from './export/common.js';
import { effect, readEffects, presetEffects, tuneWaterBy } from './core/effects.js';
import { ZONES, newZone, localEffect } from './core/zones.js';
import { readValues, writeProject } from './core/paint.js';
import { HORIZON_DEFAULT } from './core/horizon.js';
import { replacement } from './core/species.js';
import { loadSky } from './view/skyView.js';
import { nearLine } from './core/waves.js';
import { fillZone, lowestNear, insidePoly, zoneMesh, softMask, softCells, stampShape, seaMesh } from './core/waterZones.js';
import { surround, SURROUND_DEFAULT } from './core/surround.js';
import { applyStyle } from './view/waterView.js';
import { WaterSound } from './waterSound.js';
import { BUILTINS } from './assets/builtin.js';
import { parseGlb, flattenParts, partsBox, placeholderParts, importModel } from './assets/importer.js';
import { packProject, unpackProject } from './project.js';
import { canvasBytes } from './export/index.js';

export const TEXTURE_SETS = {
  realista: { name: 'Realista', ids: [] }, estilizado: { name: 'Estilizado', ids: [] },
};
export const SHEET = { modelo: 'arboles', cesped: 'cesped', roca: 'rocas' }; // lista y miniaturas de cada tipo del generador
const LAYER_NAMES = ['Pasto', 'Tierra', 'Roca', 'Arena', 'Nieve', 'Grava', 'Barro', 'Bosque'];

export class App extends EventTarget {
  constructor(canvas, catalog) {
    super();
    this.catalog = catalog;
    for (const k of Object.keys(TEXTURE_SETS)) TEXTURE_SETS[k].ids = catalog.sets[k];
    this.view = new Viewport(canvas); this.history = new History(); this.selection = new Set(); this.mode = 'select';
    this.brush = { tool: 'raise', radius: 25, strength: 0.5, softness: 0.8, target: 10, step: 4, stamp: 'mountain', stampHeight: 40, depth: 6, angle: 0, noise: createNoise(5) };
    this.paint = { layer: 1, radius: 12, strength: 0.6, softness: 0.7 };
    this.grassBrush = { radius: 15, strength: 0.6, softness: 0.15, density: 1 };
    this.scatter = { assets: new Set(), radius: 25, spacing: 5, maxSlope: 35, minScale: 0.8, maxScale: 1.3, align: false, aboveWater: true, tool: 'sembrar' };
    this.path = { mode: 'road', width: 6, edge: 6, depth: 3, layer: 5, fill: true, points: [] };
    this.place = { yaw: 0, randomYaw: false, align: false, snap: 0 };
    this.skies = new Map(); this.horizonParts = new Map(); this.cycle = null;
    this.follow = true; this.placing = null; this.file = null; this.savedAt = null; this.dirtyFlag = false;
    this.view.onFrame = (dt) => this.frame(dt); this.view.rig.onStopWalk = () => { this.sound.stop(); this.emit('mode'); };
    this.weatherSound = new ClimateSound(); this.view.onThunder = () => this.weatherSound.thunder(); this.sound = new WaterSound(); this.view.waterAt = (x, z) => this.waterAt(x, z);
    this.bodies = []; this.water = 'mar'; this.zoneDraw = null; this.farTrees = []; // agua elegida en el panel; zona que se está creando; árboles de fuera del mapa
    this.view.rig.onSplash = (x, z, f) => this.splash(x, z, f); this.picking = false;
    this.bindInput(canvas); this.bindGizmo();
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(types, f) { for (const t of types.split(' ')) this.addEventListener(t, (e) => f(e.detail)); }
  toast(text, kind = 'info') { this.emit('toast', { text, kind }); }

  // ---------- documento ----------
  async setDoc(doc, file = null) {
    this.stopCycle(); this.view.water.clearBodies(); this.loading = doc.assets; this.retire(doc); this.bodies = []; this.water = 'mar'; this.zoneDraw = null; this.farTrees = []; clearTimeout(this.aroundTimer);
    for (const a of doc.assets.values()) await this.hydrate(a).catch((e) => { console.error(e); a.parts = placeholderParts([2, 4, 2]); a.box = partsBox(a.parts); a.thumb ||= thumbnail(partsGroup(a.parts)); this.toast(`No se pudo preparar «${a.name}»: ${e.message}`, 'error'); });
    for (const a of this.doc?.assets.values() || []) a.card?.dispose();
    this.doc = doc; this.file = file; this.history.clear(); this.selection.clear(); this.placing = null; this.view.setGhost(null); this.path.points = [];
    this.applyEffects(); this.view.gizmo.detach(); this.view.objects.bind(doc.assets, doc.objects); this.scatter.assets = new Set([...this.scatter.assets].filter((id) => doc.assets.has(id)));
    this.view.setTerrain(doc.terrain, doc.grass); this.view.showSelection([], doc.objects, doc.assets); this.view.showPath([], [], doc.terrain);
    await Promise.all([...doc.layers.map((_, i) => this.loadLayer(i)), this.loadGrass(), this.applyEnv()]); this.refreshWaters(); await this.applyHorizon(); this.applySurround();
    this.view.updateExtras(doc.objects, doc.assets);
    this.brush.radius = Math.min(this.brush.radius, doc.terrain.size / 8);
    const s = doc.terrain.size; this.view.rig.yaw = 0.7; this.view.rig.pitch = -0.5; this.view.rig.focus(new THREE.Vector3(0, doc.terrain.heightAt(0, 0), 0), s * 0.75);
    this.setDirty(false); this.emit('doc'); this.emit('selection'); this.emit('history');
  }
  blankDoc({ name = 'Mapa nuevo', terrain = new Terrain(512, 513), style = 'realista', env = {} } = {}) {
    return { name, terrain, assets: new Map(), objects: new Map(), env: { ...ENV_DEFAULT(), ...env }, grass: { ...GRASS_DEFAULT, ...(style === 'estilizado' ? { preset: 0, name: 'Césped estilizado' } : {}) }, nextId: 1, skies: new Map(), layers: TEXTURE_SETS[style].ids.map((id, i) => ({ name: LAYER_NAMES[i], catalog: id, tile: style === 'realista' ? 7 : 6 })) };
  }
  setDirty(d = true) { this.dirtyFlag = d; window.api?.setDirty(d, this.doc.name); this.emit('dirty'); }
  async save(asNew = false) {
    this.doc.skies = new Map([...this.skies].map(([k, v]) => [k, v]).filter(([, v]) => v));
    const data = packProject(this.doc);
    if (!window.api) return false;
    const p = await window.api.saveProject(asNew ? null : this.file, data, this.doc.name);
    if (!p) return false;
    this.file = p; this.setDirty(false); this.toast('Mapa guardado.', 'ok'); return true;
  }
  async open(f) { if (f) await this.setDoc(unpackProject(f.data), f.path); }

  record(entry) { this.history.push(entry); this.setDirty(); this.emit('history'); }
  undo() { if (this.stroke) return; this.endLive(); const e = this.history.undo(); if (e) { this.setDirty(); this.emit('history'); this.toast(`Deshecho: ${e.label}`); } }
  redo() { if (this.stroke) return; this.endLive(); const e = this.history.redo(); if (e) { this.setDirty(); this.emit('history'); this.toast(`Rehecho: ${e.label}`); } }

  // ---------- texturas ----------
  async layerBlob(l) { return l.bytes ? new Blob([l.bytes]) : (await fetch(`texturas/${l.catalog}.webp`)).blob(); }
  async loadLayer(i) {
    const l = this.doc.layers[i], c = document.createElement('canvas'); c.width = c.height = LAYER_RES;
    const x = c.getContext('2d', { willReadFrequently: true });
    try { const b = await createImageBitmap(await this.layerBlob(l), { resizeWidth: LAYER_RES, resizeHeight: LAYER_RES, resizeQuality: 'high' }); x.drawImage(b, 0, 0); b.close(); }
    catch { x.fillStyle = '#888'; x.fillRect(0, 0, LAYER_RES, LAYER_RES); this.toast(`No se pudo cargar la textura de «${l.name}».`, 'error'); }
    this.view.terrainView.setLayerPixels(i, x.getImageData(0, 0, LAYER_RES, LAYER_RES).data);
    this.view.terrainView.uniforms.uTile.value[i] = l.tile;
    l.thumb = c.toDataURL('image/webp', 0.7); this.view.invalidate();
  }
  async setLayer(i, patch) {
    const before = this.doc.layers[i], after = { ...before, ...patch };
    const apply = async (l) => { this.doc.layers[i] = l; await this.loadLayer(i); this.emit('layers'); };
    await apply(after); this.record({ label: 'cambiar textura', undo: () => apply(before), redo: () => apply(after) });
  }
  async setStyle(style) {
    const before = this.doc.layers, after = TEXTURE_SETS[style].ids.map((id, i) => ({ name: LAYER_NAMES[i], catalog: id, tile: before[i].tile }));
    const apply = async (ls) => { this.doc.layers = [...ls]; await Promise.all(ls.map((_, i) => this.loadLayer(i))); this.emit('layers'); };
    await apply(after); this.record({ label: 'cambiar estilo', undo: () => apply(before), redo: () => apply(after) });
  }
  setTile(i, v) { this.doc.layers[i].tile = v; this.view.terrainView.uniforms.uTile.value[i] = v; this.view.invalidate(); this.setDirty(); }
  // Imagen de exportación: cuadrada, como mucho 1024 px, en JPG.
  async layerJpg(i) {
    const b = await createImageBitmap(await this.layerBlob(this.doc.layers[i])), s = Math.min(1024, 2 ** Math.round(Math.log2(Math.max(b.width, b.height)))), c = document.createElement('canvas');
    c.width = c.height = s; c.getContext('2d').drawImage(b, 0, 0, s, s); b.close(); return canvasBytes(c);
  }

  // ---------- terreno ----------
  refreshTerrain(rect, what) {
    const v = this.view, h = what?.heights !== false;
    v.terrainView.updateRect(rect, what);
    if (h) { v.terrainView.bounds = this.doc.terrain.bounds(); v.water.heightsChanged(); v.invalidateShadows(); }
    v.grass.invalidateRect(rect); v.invalidate();
  }
  // Objetos apoyados en la zona modificada: suben o bajan con el suelo.
  followGround(before, rect) {
    const out = new Map(), t = this.doc.terrain;
    if (!this.follow) return out;
    const x0 = t.toWorld(rect.x0) - t.cell, x1 = t.toWorld(rect.x1) + t.cell, z0 = t.toWorld(rect.z0) - t.cell, z1 = t.toWorld(rect.z1) + t.cell;
    for (const o of this.doc.objects.values()) {
      const [x, y, z] = o.p; if (x < x0 || x > x1 || z < z0 || z > z1 || o.locked) continue;
      const dy = t.heightAt(x, z) - before.heightAt(x, z); if (Math.abs(dy) > 1e-4) out.set(o.id, { ...o, p: [x, y + dy, z] });
    }
    return out;
  }
  commitTerrain(before, rect, label, extra = new Map()) {
    const a = before.copyRect(rect), b = this.doc.terrain.copyRect(rect), moved = new Map([...this.followGround(before, rect), ...extra]), old = new Map([...moved.keys()].map((id) => [id, this.doc.objects.get(id) || null]));
    this.applyObjects(moved); this.groundChanged();
    const go = (s, objs) => { this.doc.terrain.pasteRect(s); this.refreshTerrain(rect); this.applyObjects(objs); this.groundChanged(); this.emit('objects'); };
    this.record({ label, bytes: a.heights.length * 26, undo: () => go(a, old), redo: () => go(b, moved) });
  }
  terrainOp(label, fn) {
    const before = this.doc.terrain.clone(), rect = fn(this.doc.terrain) || this.doc.terrain.fullRect;
    this.refreshTerrain(rect); this.commitTerrain(before, rect, label);
  }

  // ---------- objetos ----------
  applyObjects(changes) {
    const v = this.view.objects, d = this.doc; let wet = false;
    for (const [id, o] of changes) {
      const old = d.objects.get(id); wet ||= d.assets.get((o || old)?.asset)?.kind === 'water';
      if (old) v.unlink(old);
      if (o) { d.objects.set(id, o); v.link(o); } else { d.objects.delete(id); this.selection.delete(id); }
    }
    if (wet) { this.refreshWaters(); this.emit('env'); }
    if (changes.size) { this.view.updateExtras(d.objects, d.assets); this.refreshSelection(); this.view.invalidateShadows(); }
  }
  commitObjects(changes, label) {
    if (!changes.size) return;
    const before = new Map([...changes.keys()].map((id) => [id, this.doc.objects.get(id) || null]));
    const go = (m) => { this.applyObjects(m); this.emit('objects'); this.emit('selection'); };
    go(changes); this.record({ label, bytes: changes.size * 300, undo: () => go(before), redo: () => go(changes) });
  }
  // Cambios con deslizadores: se ven al momento y cuentan como un solo paso al deshacer.
  live(id, patch, label) {
    const o = this.doc.objects.get(id); if (!o) return; if (this.liveEdit?.id !== id) this.endLive(); const L = (this.liveEdit ||= { id, before: o, label }), next = { ...o, ...patch };
    this.doc.objects.set(id, next); this.view.objects.dirty.add(o.asset); this.view.updateExtras(this.doc.objects, this.doc.assets); this.setDirty(); clearTimeout(L.timer); L.timer = setTimeout(() => this.endLive(), 700);
  }
  endLive() { const L = this.liveEdit; if (!L) return; clearTimeout(L.timer); this.liveEdit = null; const after = this.doc.objects.get(L.id); if (!after) return; const go = (o) => { this.applyObjects(new Map([[L.id, o]])); this.emit('objects'); this.emit('selection'); }; this.record({ label: L.label, bytes: 400, undo: () => go(L.before), redo: () => go(after) }); }
  // ---------- zonas de ambiente ----------
  get volumes() { return [...this.doc.objects.values()].filter((o) => o.amb); }
  // Donde se mira, o ajustada al interior de lo que esté seleccionado.
  async addVolume(kind) {
    const a = await this.ensureAsset('base:zona'), z = ZONES[kind], sel = this.selected.filter((o) => !o.amb), id = this.newId(), t = this.view.rig.target; let p = [t.x, this.doc.terrain.heightAt(t.x, t.z), t.z], s = [...z.size], q = [0, 0, 0, 1];
    if (sel.length === 1) { const o = sel[0], b = this.doc.assets.get(o.asset).box, k = b.getSize(new THREE.Vector3()).multiply(new THREE.Vector3(...o.s)), c = b.getCenter(new THREE.Vector3()); c.y = b.min.y; s = [Math.max(1, k.x - 0.5), Math.max(1, k.y - 0.25), Math.max(1, k.z - 0.5)]; q = [...o.q]; p = c.applyMatrix4(objMatrix(o)).toArray(); }
    this.commitObjects(new Map([[id, { id, asset: a.id, name: this.uniqueName(z.name), p, q, s, amb: newZone(kind) }]]), 'crear zona de ambiente'); this.select([id]);
  }
  setLocal(id, fx, value) { const o = this.doc.objects.get(id), e = { ...o.amb.efectos }; if (value === null) delete e[fx]; else e[fx] = { ...(e[fx] || localEffect({ efectos: { [fx]: {} } }, fx)), ...value }; this.live(id, { amb: { ...o.amb, efectos: e } }, 'cambiar zona'); }
  // Cámara dentro de la zona, a la altura de los ojos.
  enterZone(o) { const g = this.view.rig, y = Math.min(1.7, o.s[1] * 0.6); g.pitch = -0.02; g.focus(new THREE.Vector3(o.p[0], o.p[1] + y, o.p[2]), Math.min(1.5, Math.min(o.s[0], o.s[2]) * 0.3)); }
  newId() { return `o${this.doc.nextId++}`; }
  uniqueName(base) { let n = 1; const names = new Set([...this.doc.objects.values()].map((o) => o.name)); while (names.has(`${base} ${n}`)) n++; return `${base} ${n}`; }

  select(ids, add = false) {
    if (!add) this.selection.clear();
    for (const id of ids) if (add && this.selection.has(id)) this.selection.delete(id); else this.selection.add(id);
    this.refreshSelection(); this.emit('selection');
  }
  get selected() { return [...this.selection].map((id) => this.doc.objects.get(id)).filter(Boolean); }
  refreshSelection() {
    const list = this.selected, v = this.view;
    v.showSelection(this.selection, this.doc.objects, this.doc.assets);
    if (!list.length || list.some((o) => o.locked) || !['select', 'scatter', 'fx'].includes(this.mode)) { v.gizmo.detach(); return; }
    if (list.length === 1) { const o = list[0]; v.pivot.position.fromArray(o.p); v.pivot.quaternion.fromArray(o.q); v.pivot.scale.fromArray(o.s); }
    else { v.pivot.position.set(0, 0, 0); list.forEach((o) => v.pivot.position.add(new THREE.Vector3(...o.p))); v.pivot.position.divideScalar(list.length); v.pivot.quaternion.identity(); v.pivot.scale.set(1, 1, 1); }
    v.pivot.updateMatrixWorld(); v.gizmo.attach(v.pivot);
  }
  bindGizmo() {
    const g = this.view.gizmo; let start = null, orig = null;
    g.addEventListener('dragging-changed', (e) => {
      if (e.value) { this.view.pivot.updateMatrix(); start = this.view.pivot.matrix.clone().invert(); orig = this.selected; return; }
      const ch = new Map(orig.map((o) => [o.id, this.doc.objects.get(o.id)]));
      orig.forEach((o) => this.doc.objects.set(o.id, o)); this.commitObjects(ch, 'mover objetos');
    });
    g.addEventListener('objectChange', () => {
      this.view.pivot.updateMatrix(); const d = this.view.pivot.matrix.clone().multiply(start), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      for (const o of orig) {
        d.clone().multiply(objMatrix(o)).decompose(p, q, s);
        this.doc.objects.set(o.id, { ...o, p: p.toArray(), q: q.toArray(), s: s.toArray() }); this.view.objects.touch(o.id);
      }
      this.view.moveSelection(this.doc.objects); if (orig.some((o) => o.amb || o.luz || o.efecto)) this.view.updateExtras(this.doc.objects, this.doc.assets); this.view.invalidateShadows(); this.emit('transform');
    });
  }
  setGizmo(mode) { this.view.gizmo.setMode(mode); this.emit('mode'); this.view.invalidate(); }
  setSnap(v) { this.place.snap = v; const g = this.view.gizmo; g.setTranslationSnap(v || null); g.setRotationSnap(v ? Math.PI / 12 : null); g.setScaleSnap(v ? 0.1 : null); }
  editSelected(patch, label) { this.commitObjects(new Map(this.selected.map((o) => [o.id, { ...o, ...(typeof patch === 'function' ? patch(o) : patch) }])), label); }
  deleteSelected() { this.commitObjects(new Map([...this.selection].map((id) => [id, null])), 'eliminar objetos'); }
  duplicateSelected() {
    const ch = new Map(), off = Math.max(1, this.place.snap); 
    for (const o of this.selected) { if (this.doc.assets.get(o.asset).kind === 'water') continue; const id = this.newId(); ch.set(id, { ...o, id, name: this.uniqueName(o.name.replace(/ \d+$/, '')), p: [o.p[0] + off, o.p[1], o.p[2] + off] }); }
    this.commitObjects(ch, 'duplicar objetos'); this.select([...ch.keys()]);
  }
  groundSelected() { this.editSelected((o) => ({ p: [o.p[0], this.doc.terrain.heightAt(o.p[0], o.p[2]), o.p[2]] }), 'apoyar en el suelo'); }
  focusSelected() {
    const list = this.selected; if (!list.length) return this.view.rig.focus(new THREE.Vector3(0, this.doc.terrain.heightAt(0, 0), 0), this.doc.terrain.size * 0.75);
    const b = new THREE.Box3(); list.forEach((o) => b.union(this.doc.assets.get(o.asset).box.clone().applyMatrix4(objMatrix(o))));
    this.view.rig.focus(b.getCenter(new THREE.Vector3()), Math.max(6, b.getSize(new THREE.Vector3()).length() * 1.6));
  }

  // ---------- modelos ----------
  async hydrate(a) {
    if (a.parts) return a;
    if (a.points) { const r = ribbon(a.points, a.half), g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', r.position, 3], ['sitio', r.place, 2], ['rumbo', r.dir, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, n)); g.setIndex(new THREE.BufferAttribute(r.index, 1)); a.parts = [{ geometry: g, material: this.view.water.body(a.id) }]; }
    else if (a.zone) a.parts = [{ geometry: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material: this.view.water.body(a.id) }]; // su forma la pone refreshWaters
    else if (a.builtin) a.parts = BUILTINS[a.builtin].build();
    else if (a.kind === 'group') { const g = new THREE.Group(); for (const c of a.children) { const src = await this.hydrate(this.pool(c.asset)), m = partsGroup(src.parts); m.applyMatrix4(objMatrix(c)); g.add(m); } a.parts = flattenParts(g); }
    else if (a.kind === 'prefab') a.parts = placeholderParts(a.size);
    else {
      if (!a.glb && a.plant) { if (!window.api) throw new Error('Las plantas se generan en la versión de Windows.'); const r = await window.api.makePlant(a.plant); a.glb = new Uint8Array(r.near); a.glbFar = new Uint8Array(r.far); }
      if (!a.glb && a.catalog) a.glb = new Uint8Array(await (await fetch(`modelos/${a.catalog}.glb`)).arrayBuffer()); a.parts = flattenParts(await parseGlb(a.glb)); if (!a.parts.length) throw new Error('El modelo no contiene mallas.');
      if (a.glbFar) a.far = flattenParts(await parseGlb(a.glbFar));
    }
    a.box = partsBox(a.parts); if (!a.card && a.far && solidKind(a) === 'arbol' && a.box.max.y > 2) { try { a.card = bakeImpostor(this.view.renderer, a.far, a.box, plainColor(a.far.find((p) => /hoja/i.test(p.material.name)) || a.far[0])); } catch (e) { console.error(e); } }
    if (a.kind !== 'water') a.thumb ||= a.catalog ? `modelos/mini/${a.catalog}.webp` : thumbnail(partsGroup(a.parts));
    return a;
  }
  pool(id) { return this.loading?.get(id) || this.doc?.assets.get(id); }
  async addAsset(a) { await this.hydrate(a); if (!this.doc.assets.has(a.id)) { this.doc.assets.set(a.id, a); this.setDirty(); this.emit('assets'); } return this.doc.assets.get(a.id); }
  // Recurso de la biblioteca -> recurso del mapa (se incorpora al usarlo).
  ensureAsset(ref) {
    if (this.doc.assets.has(ref)) return this.doc.assets.get(ref);
    const [src, key, num] = ref.split(':');
    if (src === 'gen') { const s = this.settings[key], [name] = this.lists[SHEET[key]][num]; return this.addAsset({ id: ref, name, kind: 'mesh', cat: { modelo: 'Árboles', cesped: 'Plantas', roca: 'Rocas' }[key], plant: { kind: key, preset: +num, text: this.plantText(key, s.valores[num]) }, collision: key !== 'cesped', refs: {}, scale: 1 }); }
    if (src === 'base') { const b = BUILTINS[key]; return this.addAsset({ id: ref, name: b.name, kind: b.kind || 'mesh', cat: b.cat, builtin: key, collision: !b.kind, refs: {}, scale: 1 }); }
    const m = this.catalog.models.find((x) => x.id === key);
    return this.addAsset({ id: ref, name: m.name, kind: 'mesh', cat: m.cat, catalog: key, collision: m.solid, refs: {}, scale: m.scale, packScene: m.pack });
  }
  async importFiles(files) {
    let last = null;
    for (const f of files) {
      try {
        const id = `mio:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        if (f.kind === 'model') last = await this.addAsset({ id, name: f.name, kind: 'mesh', cat: 'Importados', glb: await importModel({ ext: f.ext, data: new Uint8Array(f.data), resolve: (u) => `app://terraforja/__archivos/${f.token}/${encodeURI(u.replace(/^.*__archivos\/[^/]+\//, '').replace(/^app:\/\/terraforja\//, '').replace(/\\/g, '/'))}` }), refs: f.ref || {}, collision: true, scale: 1 });
        else if (f.kind === 'prefab') { last = await this.addAsset({ id, name: f.name, kind: 'prefab', cat: 'Importados', refs: f.ref || {}, collision: false, scale: 1, size: [2, 2, 2] }); if (!Object.keys(f.ref || {}).length) this.toast(`«${f.name}» está fuera de un proyecto del motor: escribe su ruta en la ficha del recurso.`, 'warn'); }
        else if (f.kind === 'project') { this.emit('open-request', f); return; }
        else if (f.kind === 'image') this.emit('image-dropped', f);
        else this.toast(`Formato no admitido: ${f.name}`, 'error');
      } catch (e) { console.error(e); this.toast(`No se pudo importar «${f.name}»: ${e.message}`, 'error'); }
    }
    if (last) { this.emit('library', 'Importados'); this.toast(`Añadido a la biblioteca: ${last.name}`, 'ok'); }
  }
  // ---------- Generador de árboles ----------
  // `extra` y `paint`: ramas movidas a mano y pintura, que no son ajustes numéricos.
  plantText(kind, values, extra, paint) { return writeProject(this.settings[kind].cabecera, values, extra, paint); }
  plantValues(text) { return readValues(text); }
  // Planta propia: con ajustes cambiados, de un proyecto guardado o de una foto.
  async createPlant({ kind, text, photo, height }, name) {
    const a = { id: `mio:p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, kind: 'mesh', cat: 'Mis plantas', plant: { kind, text }, collision: kind !== 'cesped', refs: {}, scale: 1 };
    if (photo) {
      const r = await window.api.makePlant({ kind, photo, height }), g = await window.api.makePlantScene({ kind, photo, height }, `foto_${a.id.slice(5)}`);
      Object.assign(a, { plant: undefined, glb: new Uint8Array(r.near), glbFar: new Uint8Array(r.far), pack: g.files.map(([f, b]) => [f, new Uint8Array(b)]), scene: g.scene });
    }
    return this.addAsset(a);
  }
  async plantParts(bytes) { return flattenParts(await parseGlb(bytes)); }
  async updatePlant(a, text) {
    const next = { ...a, plant: { ...a.plant, text, preset: undefined }, glb: undefined, glbFar: undefined, parts: undefined, far: undefined, card: undefined, thumb: undefined, pack: undefined }; await this.hydrate(next);
    Object.assign(a, next); this.view.objects.dirty.add(a.id); this.refreshSelection(); this.view.invalidateShadows(); this.setDirty(); this.emit('assets'); this.emit('selection');
  }
  // Los modelos que ya no vienen con la app se cambian por su equivalente del generador.
  retire(doc) {
    const known = new Set(this.catalog.models.map((m) => m.id)); let n = 0;
    const look = () => ({ estilo: doc.env.waterStyle, propia: structuredClone(doc.env.aguaPropia || {}) });
    for (const [id, a] of [...doc.assets]) {
      // Los lagos antiguos compartían aspecto: ahora cada uno es una zona con el suyo.
      if (a.builtin === 'lago') {
        for (const [oid, o] of doc.objects) if (o.asset === id) { const k = `agua:${oid}`, R = 5 * o.s[0]; doc.assets.set(k, { id: k, name: o.name, kind: 'water', cat: 'Agua', refs: {}, scale: 1, water: look(), zone: { level: o.p[1], poly: Array.from({ length: 32 }, (_, i) => [o.p[0] + Math.cos(i * 0.19635) * R, o.p[2] + Math.sin(i * 0.19635) * R]) } }); doc.objects.set(oid, { ...o, asset: k, p: [0, o.p[1], 0], q: [0, 0, 0, 1], s: [1, 1, 1], locked: true }); }
        doc.assets.delete(id); continue;
      }
      if (a.kind === 'water') { a.water ||= look(); continue; }
      if (!((a.catalog && !known.has(a.catalog)) || (a.builtin && !BUILTINS[a.builtin]))) continue;
      const [src, kind, num] = replacement(a.catalog || a.builtin).split(':'), old = a.scale || 1, m = src === 'cat' && this.catalog.models.find((x) => x.id === kind);
      doc.assets.set(id, { id, kind: 'mesh', collision: a.collision, refs: a.refs || {}, scale: 1, cat: 'Importados', ...(m ? { name: m.name, catalog: m.id, packScene: m.pack } : { name: this.lists[SHEET[kind]][num][0], plant: { kind, preset: +num, text: this.plantText(kind, this.settings[kind].valores[num]) } }) });
      for (const [oid, o] of doc.objects) if (o.asset === id) { doc.objects.set(oid, { ...o, s: o.s.map((v) => v / old) }); n++; }
    }
    if (n) this.toast(`${n} objetos antiguos usan ahora los modelos de tus programas.`, 'warn');
  }

  // ---------- pasto ----------
  async loadGrass() {
    const g = this.doc.grass; let bytes = g.glb;
    try {
      if (!bytes && !g.text) { const r = await fetch(`cesped/${g.preset}.glb`); if (r.ok) bytes = new Uint8Array(await r.arrayBuffer()); }
      if (!bytes) bytes = new Uint8Array((await window.api.makePlant({ kind: 'cesped', text: this.grassText() })).far);
      const parts = flattenParts(await parseGlb(bytes));
      if (g.text || !this.lists.cesped[g.preset][1].startsWith('Césped')) g.glb = bytes;
      ({ extent: g.extent, fill: g.fill } = this.view.grass.setPlant(parts[0])); this.grassParts = parts;
    } catch (e) { console.error(e); this.toast(`No se pudo preparar el pasto: ${e.message}`, 'error'); }
    this.view.grass.setTerrain(this.doc.terrain, g); this.view.invalidate();
  }
  grassText() { const g = this.doc.grass; return g.text || this.plantText('cesped', { ...this.settings.cesped.valores[g.preset], soil: 0 }); /* sin placa de tierra: ya hay terreno */ }
  async setGrass(patch) { Object.assign(this.doc.grass, patch); if (patch.preset !== undefined || patch.text !== undefined) this.doc.grass.glb = null; await this.loadGrass(); this.setDirty(); }

  // ---------- ambiente ----------
  get moment() { const e = this.doc.env; return e.momentos.find((m) => m.id === e.momento) || e.momentos[0]; }
  // Cielo de un momento: incluido con la app, guardado en el mapa o hecho por Entorno Studio.
  async getSky(v) {
    const key = skyKey(v); if (this.skies.has(key)) return this.skies.get(key);
    const own = this.doc.skies?.get(key), base = this.bundledSkies.find((s) => skyKey(s) === key); let raw = null;
    try {
      if (own?.hdr && (own.entorno || !window.api)) raw = own;
      else if (base) raw = { hdr: new Uint8Array(await (await fetch(`entorno/cielos/${base.archivo}.hdr`)).arrayBuffer()), scene: base.escena, entorno: base.entorno, tiempo: base.tiempo, bundled: true };
      else { try { const r = await window.api.makeSky({ cielo: v.cielo, clima: v.clima, mezcla: v.clima ? v.mezcla ?? 1 : 1 }); raw = { hdr: new Uint8Array(r.hdr), scene: r.scene, entorno: r.entorno, tiempo: r.tiempo }; } catch (e) { if (!own?.hdr) throw e; raw = own; } } // mapa antiguo sin el programa: solo la imagen
      const nums = (re) => raw.scene.match(re)[1].split(',').map(Number), w = raw.tiempo || '', wn = (re) => w.match(re)?.[1].split(',').map(Number), m = wn(/^sol_base = Basis\(([^)]*)\)/m) || nums(/type="DirectionalLight3D"[\s\S]*?Transform3D\(([^)]*)\)/), c = wn(/^sol_color = Color\(([^)]*)\)/m) || nums(/light_color = Color\(([^)]*)\)/), dir = new THREE.Vector3(m[2], m[5], m[8]).normalize();
      const s = { ...raw, sky: await loadSky(raw.hdr), color: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace), energy: Number(w.match(/^sol_energia = ([\d.]+)/m)?.[1] ?? raw.scene.match(/light_energy = ([\d.]+)/)?.[1] ?? 2), parsed: raw.entorno ? parseSky(raw.entorno, w) : null, elevation: Math.round(Math.asin(dir.y) * 57.2958), azimuth: Math.round((Math.atan2(dir.x, dir.z) * 57.2958 + 360) % 360) };
      this.skies.set(key, s); return s;
    } catch (e) { console.error(e); this.toast(`No se pudo preparar el cielo «${v.cielo}»: ${e.message}`, 'error'); return null; }
  }
  lookOf(v, s) {
    const f = this.fx, tint = new THREE.Color(f.ambient.color);
    const el = THREE.MathUtils.degToRad(v.sunElevation ?? s?.elevation ?? 45), az = THREE.MathUtils.degToRad(v.sunAzimuth ?? s?.azimuth ?? 135), power = Math.min(1.25, (s?.energy ?? 2.3) / 2.3), light = Math.min(1, 0.55 + (s?.sky.mean ?? 0.35) * 1.5);
    const haze = v.fogColor ? new THREE.Color(v.fogColor) : s?.sky.horizon.clone() || new THREE.Color('#c6d8e2');
    return { dir: new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), sun: v.sunColor ? new THREE.Color(v.sunColor) : s?.color.clone() || new THREE.Color('#fff3dd'), power: f.directional.on ? 2.6 * power * v.sunIntensity : 0, up: haze.clone().lerp(new THREE.Color('#ffffff'), 0.45).multiply(tint), down: new THREE.Color(f.ambient.suelo), ambient: f.ambient.on ? 1.6 * light * v.ambient : 0, haze, fog: f.fog.on ? v.fog * 1e-4 : 0 };
  }
  // ---------- Environment Settings ----------
  get fx() { return (this.fxCache ||= readEffects(this.doc.env)); }
  applyEffects() { this.fxCache = null; this.view.setEffects(this.fx); }
  // Valor de un campo: los marcados con `m` viven en el momento del día activo.
  fxValue(id, f) { if (!f.m) return this.fx[id][f.k]; const v = this.moment.values, s = this.skies.get(skyKey(v)); return v[f.m] ?? { sunElevation: s?.elevation, sunAzimuth: s?.azimuth, sunColor: s && `#${s.color.getHexString()}`, fogColor: s && `#${s.sky.horizon.getHexString()}` }[f.m] ?? f.v; }
  async setEffect(id, patch) {
    const e = this.doc.env, own = {}, mom = {};
    for (const [k, v] of Object.entries(patch)) { const f = effect(id).fields.find((x) => x.k === k); if (f?.m) mom[f.m] = v; else own[k] = v; }
    if (id === 'cycle') { Object.assign(e.ciclo, own); this.fxCache = null; } else if (Object.keys(own).length) { e.efectos ||= {}; e.efectos[id] = { ...e.efectos[id], ...own }; }
    // Rugosidad, metal y reflejos solo se notan con PBR en el terreno: se enciende con ellos.
    if (own.on && ['roughness', 'metallic', 'reflections'].includes(id) && !this.fx.pbr.on) e.efectos.pbr = { ...e.efectos.pbr, on: true };
    Object.assign(this.moment.values, mom); this.setDirty(); this.applyEffects(); await this.applyEnv(); if (id === 'water') this.restyleWaters();
  }
  async resetEffect(id) { const e = this.doc.env, f = effect(id); delete e.efectos?.[id]; for (const x of f.fields) if (x.m) this.moment.values[x.m] = VALUES[x.m]; if (id === 'cycle') Object.assign(e.ciclo, { segundos: 60, cambio: 0.3 }); this.setDirty(); this.applyEffects(); await this.applyEnv(); this.restyleWaters(); }
  // Ambiente completo de un clic, sobre el momento activo. Se puede deshacer.
  async applyPreset(p) {
    this.stopCycle(); const e = this.doc.env, id = e.momento, m = this.moment, hs = Float32Array.from({ length: 400 }, (_, i) => this.doc.terrain.heights[Math.floor((i / 400) * this.doc.terrain.heights.length)]).sort(), low = hs[80], ground = e.water ? Math.max(low, e.waterLevel) : low;
    const a = { fx: e.efectos || {}, v: m.values, name: e.ambiente }, b = { fx: presetEffects(p, ground, e.efectos), v: { ...m.values, ...p.dia }, name: p.id };
    const go = async (s) => { e.efectos = structuredClone(s.fx); e.ambiente = s.name; const t = e.momentos.find((x) => x.id === id); if (t) t.values = { ...s.v }; this.applyEffects(); await this.applyEnv(); this.restyleWaters(); this.emit('env'); };
    await go(b); this.record({ label: `ambiente ${p.name}`, undo: () => go(a), redo: () => go(b) });
  }
  async exportLook(m) { const st = await this.skyState(m), l = this.lookOf(st.v, st.s), hex = (c) => `#${c.getHexString()}`; return { nombre: m.name, id: m.id, dir: l.dir.toArray(), sun: hex(l.sun), power: l.power, haze: hex(l.haze), fog: l.fog }; }
  mixLook(a, b, k) { const c = (n) => a[n].clone().lerp(b[n], k), f = (n) => a[n] + (b[n] - a[n]) * k; return { dir: c('dir').normalize(), sun: c('sun'), power: f('power'), up: c('up'), down: c('down'), ambient: f('ambient'), haze: c('haze'), fog: f('fog') }; }
  // Estado de un momento con sus ajustes: qué luz, qué imagen de cielo y qué clima tiene.
  // El cielo se dibuja en vivo si se ha cambiado algo o si se mueven las nubes; si no, basta su panorama.
  async skyState(m) {
    const v = m.values, base = await this.getSky(v); if (!base?.parsed) return { v, s: base, eff: null };
    const eff = effectiveSky(base.parsed, v), k = eff.cielo; let vv = v, s = base;
    if (eff.night) { vv = { ...v, sunElevation: k.moon_elevation, sunAzimuth: flip(k.moon_azimuth) }; s = { ...s, energy: MOON, color: new THREE.Color().setRGB(...k.moon_color.slice(1), THREE.SRGBColorSpace) }; }
    if (hasTuning(v) || eff.night || this.view.live.moving || (v.sunElevation != null && k.follow_light && Math.abs(v.sunElevation - base.elevation) > 1)) {
      const live = this.view.live; if (!live.ready) { live.load().then(() => { if (this.doc && live.ready) this.applyEnv(); }).catch((e) => { if (!live.failed) { live.failed = true; console.error(e); this.toast('Tu tarjeta gráfica no pudo dibujar el cielo en vivo. Los cambios se guardan y se ven en el juego.', 'warn'); } }); return { v: vv, s, eff }; }
      const e = live.prepare(m.id, eff, this.skySun(eff, vv, s)), gain = base.sky.gain * (eff.night && m.values.ajustes?.cielo?.exposicion === undefined ? 1 : k.exposicion / effectiveSky(base.parsed).cielo.exposicion) * Math.min(3, (base.sky.mean / Math.max(e.mean, 0.004)) ** 0.35);
      s = { ...s, elevation: vv.sunElevation ?? s.elevation, azimuth: vv.sunAzimuth ?? s.azimuth, sky: { get tex() { return e.tex; }, gain, mean: e.mean, horizon: new THREE.Color(...e.low.map((x) => Math.min(1, x * gain))), entry: e } };
    }
    return { v: vv, s, eff };
  }
  skySun(eff, v, s) { const k = eff.cielo; return k.follow_light ? dirOf(v.sunElevation ?? s.elevation, v.sunAzimuth ?? s.azimuth) : dirOf(k.sun_elevation, flip(k.sun_azimuth)); }
  // Panorama de un momento con cambios, para los motores que no leen el cielo en vivo.
  async bakeSky(m) {
    const st = await this.skyState(m); if (!st.eff || !(hasTuning(m.values) || m.values.sunElevation != null || m.values.sunAzimuth != null)) return null;
    try { await this.view.live.load(); return this.view.live.bake(st.eff, this.skySun(st.eff, st.v, st.s)); } catch (e) { console.error(e); return null; }
  }
  // Valores que se están viendo, sin esperar a nada.
  skyNow() { const v = this.moment.values, s = this.skies.get(skyKey(v)); if (!s?.parsed) return null; const e = effectiveSky(s.parsed, v), k = e.cielo; if (k.follow_light) { k.sun_elevation = v.sunElevation ?? s.elevation; k.sun_azimuth = flip(v.sunAzimuth ?? s.azimuth); } return e; }
  // Dibuja en un lienzo cómo quedaría un cielo listo o al azar.
  async skyThumb(values, canvas) {
    const live = this.view.live, base = await this.getSky(values); await live.load(); const eff = effectiveSky(base.parsed, values), k = eff.cielo, sun = this.skySun(eff, values, base);
    live.thumb(eff, sun, eff.night ? dirOf(k.moon_elevation, flip(k.moon_azimuth)) : sun, (mean) => base.sky.gain * Math.min(3, (base.sky.mean / Math.max(mean, 0.004)) ** 0.35), canvas);
  }
  // Pone un cielo listo o al azar en el momento activo. Se puede deshacer.
  async applySky(values, label = 'cielo') {
    this.stopCycle(); const id = this.moment.id, a = structuredClone(this.moment.values), b = { ...a, ...structuredClone(values) }, go = async (v) => { const m = this.doc.env.momentos.find((x) => x.id === id); if (m) m.values = structuredClone(v); this.setDirty(); await this.applyEnv(); this.emit('env'); };
    await go(b); this.record({ label, undo: () => go(a), redo: () => go(b) });
  }
  setSkyMotion(on) { this.view.live.setMoving(on); return this.applyEnv(); }
  // Cambia valores del cielo (`cielo`), del clima (`clima`) o de una capa de partículas (`capa`, número).
  async tuneSky(kind, patch, layer = 0) {
    const eff = this.skyNow(), v = this.moment.values, a = (v.ajustes = { ...v.ajustes }), sun = {}; if (!eff) return;
    if (kind === 'cielo') {
      patch = { ...patch }; const el = eff.cielo.follow_light || eff.night;
      if (el) { if ('sun_elevation' in patch) { sun.sunElevation = patch.sun_elevation; delete patch.sun_elevation; } if ('sun_azimuth' in patch) { sun.sunAzimuth = Math.round((flip(patch.sun_azimuth) + 360) % 360); delete patch.sun_azimuth; } }
      else { if ('moon_elevation' in patch) sun.sunElevation = patch.moon_elevation; if ('moon_azimuth' in patch) sun.sunAzimuth = Math.round((flip(patch.moon_azimuth) + 360) % 360); } // de noche la luz de la escena es la luna
      a.cielo = { ...a.cielo, ...patch };
    } else if (kind === 'clima') a.clima = { ...a.clima, ...patch }; else { a.capas = [...(a.capas || [])]; a.capas[layer] = { ...a.capas[layer], ...patch }; for (let i = 0; i < layer; i++) a.capas[i] ||= {}; }
    // Al tocar el movimiento, que se vea.
    if (['cloud_speed', 'cloud_direction', 'cloud_evolve'].some((k) => k in patch) && !this.view.live.moving) { this.view.live.setMoving(true); this.emit('sky-motion'); }
    Object.assign(v, sun); this.setDirty(); await this.applyEnv();
  }
  // Vuelve a lo que trae el cielo o el clima elegido.
  async resetSkyTuning(kind) {
    const v = this.moment.values, a = { ...v.ajustes }; if (kind === 'cielo') { delete a.cielo; Object.assign(v, { sunElevation: null, sunAzimuth: null }); } else { delete a.clima; delete a.capas; delete a.capasNuevas; } v.ajustes = a; this.setDirty(); await this.applyEnv();
  }
  async addClimateLayer() { const v = this.moment.values; v.ajustes = { ...v.ajustes, capasNuevas: (v.ajustes?.capasNuevas || 0) + 1 }; this.setDirty(); await this.applyEnv(); }
  async removeClimateLayer() { const v = this.moment.values, a = (v.ajustes = { ...v.ajustes }), had = (await this.getSky(v)).parsed.clima.capas.length; if (!a.capasNuevas) return; a.capasNuevas--; if (a.capas) a.capas = a.capas.slice(0, had + a.capasNuevas); this.setDirty(); await this.applyEnv(); }
  slot(v, s) { return { sky: s?.sky, turn: s && v.sunAzimuth != null ? v.sunAzimuth - s.azimuth : 0 }; }
  async applyEnv() {
    const doc = this.doc, m = this.moment, st = await this.skyState(m), { v, s } = st; if (doc !== this.doc || m !== this.moment) return;
    this.view.live.active = [s?.sky.entry].filter(Boolean); this.view.live.forget(new Set(doc.env.momentos.map((x) => x.id)));
    const look = this.lookOf(v, s); this.view.setLook(look, this.slot(v, s)); this.view.setClimate(st.eff, look, s?.sky.gain ?? 1); this.applyWater(); this.view.invalidateShadows();
  }
  // ---------- aguas ----------
  // El mar general y cada zona, lago o río tienen su propio estilo y sus propios ajustes.
  valuesOf(w) { const n = this.waters[w.estilo] ? w.estilo : 'Lago'; return tuneWaterBy({ ...this.waters[n], ...w.propia?.[n] }, this.fx.water); }
  // Los mismos sin el movimiento general, para los controles de cada agua.
  plainValues(w) { const n = this.waters[w.estilo] ? w.estilo : 'Lago'; return { ...this.waters[n], ...w.propia?.[n] }; }
  get seaLook() { const e = this.doc.env; e.aguaPropia ||= {}; return { estilo: e.waterStyle, propia: e.aguaPropia }; }
  applyWater() { const e = this.doc.env; this.seaValues = this.valuesOf(this.seaLook); this.view.setWater(e.water, e.waterLevel, this.seaValues); }
  // Rehace la forma de las zonas según el terreno y pone a cada agua sus valores.
  refreshWaters() {
    const d = this.doc, t = d.terrain, n = t.res, V = this.view, all = new Uint8Array(n * n), detail = V.q.water; this.bodies = [];
    for (const [id, a] of d.assets) if (a.kind === 'water') for (const oid of V.objects.byAsset.get(id) || []) {
      const o = d.objects.get(oid); if (!o || o.hidden) continue;
      const b = { id, oid, asset: a, name: o.name, river: !!a.points, level: a.zone ? a.zone.level : o.p[1] };
      if (a.zone) {
        const r = fillZone(t, a.zone), m = zoneMesh(t, r.mask), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setIndex(new THREE.BufferAttribute(m.index, 1));
        a.parts[0].geometry.dispose(); a.parts = [{ geometry: g, material: V.water.body(id) }]; a.box = partsBox(a.parts); b.mask = r.mask; b.empty = !r.count; b.edge = r.edge;
        if (o.p[1] !== a.zone.level) d.objects.set(oid, { ...o, p: [0, a.zone.level, 0] });
        for (let k = 0; k < all.length; k++) all[k] |= r.mask[k];
        V.objects.dirty.add(id);
      } else {
        const x = a.points.map((p) => p[0] + o.p[0]), z = a.points.map((p) => p[2] + o.p[2]), lo = (l) => l.reduce((p, q) => Math.min(p, q)) - a.half, hi = (l) => l.reduce((p, q) => Math.max(p, q)) + a.half; b.box = [lo(x), lo(z), hi(x), hi(z)];
        x.forEach((px, i) => stampShape(t, all, (u, v) => Math.hypot(u - px, v - z[i]) < a.half, px - a.half, z[i] - a.half, px + a.half, z[i] + a.half));
      }
      this.bodies.push(b); this.styleBody(b);
      V.water.body(id).uniforms.uModoZona.value = a.zone?.poly ? 2 : 0;
    }
    this.zones = all; V.water.setMask(softMask(n, all, softCells(t)), n); V.water.uniforms.uModoZona.value = this.bodies.length ? 1 : 0;
    if (this.water !== 'mar' && !this.bodies.some((b) => b.id === this.water)) this.water = 'mar';
    V.invalidate();
  }
  styleBody(b) { b.values = this.valuesOf(b.asset.water); applyStyle(this.view.water.body(b.id).uniforms, b.values, this.view.q.water); }
  restyleWaters() { this.applyWater(); this.bodies.forEach((b) => this.styleBody(b)); this.view.invalidate(); }
  // Agua elegida en el panel.
  get body() { return this.bodies.find((b) => b.id === this.water) || null; }
  get waterLook() { return this.body ? this.body.asset.water : this.seaLook; }
  get waterValues() { return this.body ? this.body.values : this.seaValues; }
  waterChanged() { if (this.body) this.styleBody(this.body); else this.applyWater(); this.view.invalidate(); this.setDirty(); }
  setWaterStyle(n) { if (this.body) this.body.asset.water.estilo = n; else this.doc.env.waterStyle = n; this.waterChanged(); }
  tuneWater(patch) { const w = this.waterLook; w.propia ||= {}; w.propia[w.estilo] = { ...w.propia[w.estilo], ...patch }; this.waterChanged(); }
  resetWater() { const w = this.waterLook; delete w.propia?.[w.estilo]; this.waterChanged(); }
  setWaterLevel(v) {
    const b = this.body; if (!b) return this.setWaterOptions({ waterLevel: v });
    if (b.asset.zone) b.asset.zone.level = v; else { const o = this.doc.objects.get(b.oid); this.view.objects.unlink(o); const next = { ...o, p: [o.p[0], v, o.p[2]] }; this.doc.objects.set(o.id, next); this.view.objects.link(next); }
    this.refreshWaters(); this.setDirty();
  }
  removeWater() { const b = this.body; if (b) this.commitObjects(new Map([[b.oid, null]]), `eliminar ${b.name}`); }
  renameWater(n) { const b = this.body; if (b) this.commitObjects(new Map([[b.oid, { ...this.doc.objects.get(b.oid), name: n }]]), 'renombrar'); }
  selectWater(id) { this.water = id; this.emit('env'); }

  // Agua en un punto: { level, values, body } o null si está seco. Una zona manda sobre el mar general.
  waterAt(x, z) {
    const d = this.doc; if (!d) return null; const t = d.terrain, ins = t.inside(x, z), ground = ins ? t.heightAt(x, z) : -1e4; let best = null, zone = false;
    for (const b of this.bodies) {
      let y = null;
      if (b.mask) { if (!ins || !b.mask[Math.round(t.toGrid(z)) * t.res + Math.round(t.toGrid(x))]) continue; y = b.level; zone = true; }
      else { const [x0, z0, x1, z1] = b.box; if (x < x0 || z < z0 || x > x1 || z > z1) continue; const o = d.objects.get(b.oid); if (!o) continue; const n = nearLine(b.asset.points, x - o.p[0], z - o.p[2]); if (n.distance >= b.asset.half) continue; y = n.y + o.p[1]; }
      if (y > ground && (!best || y > best.level)) best = { level: y, values: b.values, body: b };
    }
    if (best || zone) return best;
    return d.env.water && d.env.waterLevel > ground ? { level: d.env.waterLevel, values: this.seaValues, body: null } : null;
  }
  waterLevelAt(x, z) { return this.waterAt(x, z)?.level ?? null; }
  splash(x, z, force) { const w = this.waterAt(x, z); if (!w) return; this.view.water.hit(x, z, force, w.level, w.values); this.sound.hit(w.values, force); this.view.invalidate(); }
  // Metros hasta el agua y hasta la orilla más cercanas a la cámara, para el sonido.
  nearWater() {
    const c = this.view.camera.position, here = this.waterAt(c.x, c.z); let water = here ? Math.max(0, c.y - here.level) : Infinity, shore = Infinity, values = here?.values, far = here ? 0 : Infinity;
    for (let a = 0; a < 12; a++) for (const r of [3, 8, 16, 28, 45]) { const w = this.waterAt(c.x + Math.cos(a * 0.5236) * r, c.z + Math.sin(a * 0.5236) * r); if (!!w !== !!here) { shore = Math.min(shore, r); if (w) { water = Math.min(water, r); if (r < far) { far = r; values = w.values; } } break; } }
    return { water, shore, inside: !!(this.view.wet && here && c.y < here.level), values: values || this.seaValues };
  }

  // ---------- crear zonas ----------
  startZone(kind) { this.zoneDraw = { kind, points: [] }; this.drawPath(); this.emit('mode'); }
  cancelZone() { if (!this.zoneDraw) return; this.zoneDraw = null; this.drawPath(); this.emit('mode'); }
  async addZone(zone, name, estilo) {
    const t = this.doc.terrain, r = fillZone(t, zone), a = await this.addAsset({ id: `agua:${Date.now().toString(36)}`, name, kind: 'water', cat: 'Agua', refs: {}, scale: 1, collision: false, zone, water: { estilo, propia: {} } }), id = this.newId();
    const sunk = (x, z) => t.inside(x, z) && r.mask[Math.round(t.toGrid(z)) * t.res + Math.round(t.toGrid(x))] && t.heightAt(x, z) < zone.level;
    this.water = a.id; this.zoneDraw = null; this.drawPath();
    this.commitObjects(new Map([...this.clearSown(sunk), [id, { id, asset: a.id, name: this.uniqueName(name), p: [0, zone.level, 0], q: [0, 0, 0, 1], s: [1, 1, 1], locked: true }]]), 'crear zona de agua'); this.water = a.id; this.emit('mode');
  }
  // El agua llena el hueco hasta la altura del clic, sin desbordar.
  async fillHere([x, y, z]) {
    const t = this.doc.terrain, seed = lowestNear(t, x, z), low = t.heightAt(...seed); let level = y - low < 1 ? low + 3 : y + 0.1;
    if (fillZone(t, { seed, level }).edge) { let a = low, b = level; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (fillZone(t, { seed, level: m }).edge) b = m; else a = m; } level = a - 0.05; }
    if (level - low < 0.4) return this.toast('Aquí no hay un hueco que retenga el agua. Excava uno con Lago o Hundir, o usa Dibujar zona.', 'warn');
    await this.addZone({ seed, level: Math.round(level * 100) / 100 }, 'Lago', 'Lago');
  }
  async finishZone() {
    const p = this.zoneDraw?.points || []; if (p.length < 3) return this.toast('Marca al menos tres puntos alrededor de la zona.', 'warn');
    const t = this.doc.terrain, e = this.doc.env, n = t.res, hs = [], g = (v) => Math.min(n - 1, Math.max(0, Math.round(t.toGrid(v)))), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    for (let j = g(Math.min(...zs)); j <= g(Math.max(...zs)); j++) for (let i = g(Math.min(...xs)); i <= g(Math.max(...xs)); i++) if (insidePoly(p, t.toWorld(i), t.toWorld(j))) hs.push(t.heights[j * n + i]);
    if (!hs.length) return this.toast('La zona es demasiado pequeña.', 'warn'); hs.sort((a, b) => a - b);
    const sea = e.water && e.waterLevel > hs[Math.floor(hs.length * 0.05)] + 0.3, level = sea ? e.waterLevel : Math.max(hs[0] + 1.5, hs[Math.floor(hs.length * 0.3)]);
    await this.addZone({ poly: p.map((q) => [...q]), level: Math.round(level * 100) / 100 }, sea ? 'Zona del mar' : 'Zona de agua', sea ? 'Playa tropical' : 'Lago');
  }

  // ---------- alrededores ----------
  groundChanged() { this.refreshWaters(); this.surroundSoon(); }
  surroundSoon() { clearTimeout(this.aroundTimer); this.aroundTimer = setTimeout(() => this.applySurround(), 500); }
  setSurround(patch) { Object.assign(this.doc.env.alrededores, patch); this.setDirty(); this.surroundSoon(); }
  // Terreno de baja resolución que continúa el mapa hasta el horizonte.
  applySurround() {
    const d = this.doc, cfg = d.env.alrededores, V = this.view; this.farTrees = []; this.around = null;
    if (!cfg.on) { V.around.build(null); return V.invalidate(); }
    const s = surround(d.terrain, cfg, d.env.water ? d.env.waterLevel : null), count = new Map(); this.around = s.mesh();
    for (const o of d.objects.values()) if (o.scatter) count.set(o.asset, (count.get(o.asset) || 0) + 1);
    const kinds = [...count].map(([id, n]) => [d.assets.get(id), n]).filter(([a]) => a.kind === 'mesh' && a.box.max.y * (a.scale || 1) > 2.5).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a]) => a), sets = kinds.map((a) => ({ parts: a.card?.parts || a.far || a.parts, matrices: [] }));
    if (kinds.length && cfg.tipo !== 'mar') for (const t of s.trees(cfg.arboles)) {
      const k = Math.min(kinds.length - 1, Math.floor(t.pick * kinds.length)), a = kinds[k], z = (a.scale || 1) * t.size, o = { id: `lejos${this.farTrees.length}`, asset: a.id, name: a.name, p: t.p, q: [0, Math.sin(t.turn / 2), 0, Math.cos(t.turn / 2)], s: [z, z, z], scatter: true };
      this.farTrees.push(o); sets[k].matrices.push(objMatrix(o));
    }
    V.around.build(this.around, sets.filter((x) => x.matrices.length)); V.invalidate();
  }
  // El mar general solo se recorta al exportar si alguna zona cae dentro de él.
  seaCut() {
    const { env: e, terrain: t } = this.doc; if (!e.water || !this.bodies.length) return null;
    let hit = false; for (let k = 0; k < this.zones.length && !hit; k++) hit = this.zones[k] && t.heights[k] < e.waterLevel - 0.05;
    return hit ? seaMesh(t, this.zones, t.size * 5) : null;
  }

  // ---------- probar ----------
  // Primero se elige dónde empezar; Intro repite el último sitio.
  pickStart() { if (this.view.rig.walking) return; this.stopPlacing(); this.select([]); this.picking = true; this.emit('mode'); }
  cancelPick() { if (!this.picking) return; this.picking = false; this.view.setBrush(null); this.emit('mode'); }
  defaultStart() { const e = this.doc.env, m = [...this.doc.objects.values()].find((o) => this.doc.assets.get(o.asset)?.kind === 'marker'), t = this.view.rig.target; return e.inicio || (m ? [m.p[0], m.p[2]] : [t.x, t.z]); }
  startTest([x, z]) {
    this.cancelPick(); this.doc.env.inicio = [x, z]; this.setDirty(); this.view.setBrush(null);
    this.buildSolids(); this.sound.start().catch((e) => console.error(e)); this.view.rig.startWalk(x, z); this.emit('mode');
  }
  // En la prueba se choca con los troncos y las rocas marcados como sólidos.
  buildSolids() { const s = new Solids(); for (const { asset, m } of flattenItems(this.doc)) if (asset.collision && trunkOf(asset)) s.add(trunkOf(asset), m.elements); this.view.solids = s; }
  // Punto con más fondo del agua elegida, sin alejarse mucho de donde se mira.
  deepest() {
    const c = this.view.rig.target, T = this.doc.terrain, n = 110, body = this.body; let best = null;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * T.size, z = ((j + 0.5) / n - 0.5) * T.size, w = this.waterAt(x, z); if (!w || (w.body?.id || 'mar') !== (body?.id || 'mar')) continue;
      const deep = w.level - T.heightAt(x, z), score = Math.min(deep, 5) - (Math.hypot(x - c.x, z - c.z) / T.size) * 4; if (!best || score > best.score) best = { x, z, l: w.level, deep, score };
    }
    return best;
  }
  lookUnderwater() {
    const b = this.deepest(); if (!b || b.deep < 0.9) { this.toast('Esta agua tiene menos de un metro de fondo. Sube su nivel o excava con Hundir.', 'warn'); return false; }
    const g = this.view.rig, y = b.l - Math.min(b.deep * 0.5, 4); g.pitch = 0.04; g.focus(new THREE.Vector3(b.x, y, b.z), 1.5); return true;
  }
  lookWater() { const b = this.deepest(); if (!b) return this.toast('Esta agua queda por debajo del suelo: sube su nivel.', 'warn'); this.view.rig.pitch = -0.45; this.view.rig.focus(new THREE.Vector3(b.x, b.l, b.z), Math.max(30, this.doc.terrain.size * 0.16)); }
  // Cambia la configuración del momento activo y solo esa.
  async setMoment(patch) {
    const v = this.moment.values, was = { cielo: v.cielo, clima: v.clima }; Object.assign(v, patch);
    // Otro cielo empieza de cero. Otro clima conserva lo cambiado en el cielo, salvo lo que trae él.
    if ('cielo' in patch || 'clima' in patch) {
      if (was.clima !== v.clima) v.mezcla = 1; if (was.cielo !== v.cielo || !v.titulo) v.titulo = null; const a = v.ajustes, next = {}; if (a?.cielo && was.cielo === v.cielo) { const own = v.clima ? (await this.getSky(v))?.parsed?.clima?.cielo || {} : {}; next.cielo = Object.fromEntries(Object.entries(a.cielo).filter(([k]) => !(k in own))); }
      if (a && was.clima === v.clima) Object.assign(next, { clima: a.clima, capas: a.capas, capasNuevas: a.capasNuevas }); v.ajustes = Object.keys(next).length ? JSON.parse(JSON.stringify(next)) : null;
    }
    if ('cielo' in patch || 'clima' in patch) Object.assign(v, { sunElevation: null, sunAzimuth: null, sunColor: null, fogColor: null });
    this.setDirty(); await this.applyEnv();
  }
  async selectMoment(id) { this.stopCycle(); this.doc.env.momento = id; this.setDirty(); await this.applyEnv(); this.emit('env'); }
  addMoment(name) { const id = `m${Date.now().toString(36)}`; this.doc.env.momentos.push({ id, name, values: structuredClone(this.moment.values) }); return this.selectMoment(id); }
  removeMoment() { const e = this.doc.env; if (e.momentos.length < 2) return; e.momentos = e.momentos.filter((m) => m.id !== e.momento); return this.selectMoment(e.momentos[0].id); }
  moveMoment(d) { const l = this.doc.env.momentos, i = l.indexOf(this.moment), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; this.setDirty(); this.emit('env'); }
  setWaterOptions(patch) {
    const e = this.doc.env;
    // Al añadir agua a un mapa seco, empieza en lo más bajo para no inundar el llano.
    if (patch.water && !e.water && e.waterLevel === 4) e.waterLevel = Math.round((this.doc.terrain.bounds().min + 0.5) * 10) / 10;
    Object.assign(e, patch); this.applyWater(); this.setDirty(); if ('water' in patch || 'waterLevel' in patch) this.surroundSoon();
  }
  async playCycle() {
    const l = this.doc.env.momentos, st = []; for (const m of l) st.push(await this.skyState(m)); this.view.live.active = st.map((x) => x.s?.sky.entry).filter(Boolean);
    const start = l.indexOf(this.moment) * this.doc.env.ciclo.segundos; this.cycle = { time: start, looks: st.map((x) => this.lookOf(x.v, x.s)), slots: st.map((x) => this.slot(x.v, x.s)), eff: st.map((x) => x.eff), gains: st.map((x) => x.s?.sky.gain ?? 1), last: 0 }; this.emit('env');
  }
  stopCycle() { if (!this.cycle) return; this.cycle = null; if (this.doc) this.applyEnv(); this.emit('env'); }
  stepCycle(dt) {
    const c = this.cycle, e = this.doc.env.ciclo; c.time += dt * (e.rapido || 1); c.last += dt; if (c.last < 0.05) return false; c.last = 0;
    const { from, to, k } = cycleAt(e, c.looks.length, c.time); this.view.setLook(k > 0 ? this.mixLook(c.looks[from], c.looks[to], k) : c.looks[from], c.slots[from], c.slots[to], k);
    if (c.from !== from) { c.from = from; this.view.setClimate(c.eff[from], c.looks[from], c.gains[from]); this.emit('cycle', this.doc.env.momentos[from]); this.view.invalidateShadows(); } return true;
  }

  // ---------- horizonte ----------
  async setHorizon(patch) { const e = this.doc.env; e.horizonte = patch ? { ...HORIZON_DEFAULT, ...e.horizonte, ...patch } : null; this.setDirty(); await this.applyHorizon(); }
  async applyHorizon() {
    const h = this.doc.env.horizonte;
    for (const m of h?.modelos || []) if (!this.horizonParts.has(m)) this.horizonParts.set(m, flattenParts(await parseGlb(new Uint8Array(await (await fetch(`modelos/propio_${m}.glb`)).arrayBuffer()))));
    this.view.horizon.build(this.doc.env.horizonte, this.doc.terrain, this.horizonParts); this.view.invalidate();
  }
  async groupSelected(name) {
    const list = this.selected; if (list.length < 2) return;
    const c = new THREE.Vector3(); list.forEach((o) => c.add(new THREE.Vector3(...o.p))); c.divideScalar(list.length); c.y = Math.min(...list.map((o) => o.p[1]));
    const children = list.map((o) => ({ asset: o.asset, name: o.name, p: [o.p[0] - c.x, o.p[1] - c.y, o.p[2] - c.z], q: o.q, s: o.s }));
    const a = await this.addAsset({ id: `mio:g${Date.now().toString(36)}`, name, kind: 'group', cat: 'Mis prefabs', children, refs: {}, scale: 1 });
    const id = this.newId(), ch = new Map(list.map((o) => [o.id, null])); ch.set(id, { id, asset: a.id, name: this.uniqueName(name), p: c.toArray(), q: [0, 0, 0, 1], s: [1, 1, 1] });
    this.commitObjects(ch, 'crear prefab'); this.select([id]); this.emit('library', 'Mis prefabs');
  }

  // ---------- modos e interacción ----------
  setMode(m) {
    if (this.view.rig.walking) this.view.rig.stopWalk(); this.cancelPick(); this.zoneDraw = null;
    this.mode = m; if (m !== 'select') this.stopPlacing(); this.view.setBrush(null); this.refreshSelection(); this.drawPath(); this.emit('mode');
  }
  async startPlacing(ref) {
    try { const a = await this.ensureAsset(ref); if (this.mode !== 'select') this.setMode('select'); this.select([]); this.placing = a; this.view.setGhost(a.parts); this.emit('mode'); }
    catch (e) { console.error(e); this.toast(`No se pudo cargar el modelo: ${e.message}`, 'error'); }
  }
  stopPlacing() { if (!this.placing) return; this.placing = null; this.view.setGhost(null); this.emit('mode'); }

  placement(hit) {
    let [x, y, z] = hit; const s = this.place.snap;
    if (s) { x = Math.round(x / s) * s; z = Math.round(z / s) * s; if (!this.onObject) y = this.doc.terrain.heightAt(x, z); }
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.place.yaw);
    if (this.place.align) q.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...this.doc.terrain.normalAt(x, z))));
    const k = this.placing.scale || 1; if (this.placing.kind === 'light') y += 3;
    return { p: [x, y, z], q: q.toArray(), s: [k, k, k] };
  }
  aimPoint(e) {
    const t = this.view.hitTerrain(e), o = this.view.hitObject(e);
    this.onObject = !!o && (!t || o.distance < t.t); return this.onObject ? o.point.toArray() : t?.point;
  }
  moveGhost(e) {
    const p = this.aimPoint(e), g = this.view.ghost; g.visible = !!p; this.view.invalidate(); if (!p) return null;
    const o = this.placement(p); g.position.fromArray(o.p); g.quaternion.fromArray(o.q); g.scale.fromArray(o.s); return o;
  }
  dropAsset(e) {
    const o = this.placing && this.moveGhost(e); if (!o) return;
    const id = this.newId(); this.commitObjects(new Map([[id, { id, asset: this.placing.id, name: this.uniqueName(this.placing.name), ...o }]]), 'colocar objeto');
    if (this.place.randomYaw) this.place.yaw = Math.random() * Math.PI * 2;
  }

  bindInput(c) {
    c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.moveTo(e));
    c.addEventListener('pointerup', () => this.endStroke()); c.addEventListener('pointercancel', () => this.endStroke());
    c.addEventListener('pointerleave', () => { if (!this.stroke) { this.view.setBrush(null); this.view.ghost.visible = false; } });
    c.addEventListener('dblclick', () => { if (this.mode === 'path') this.applyPath(); if (this.mode === 'water' && this.zoneDraw?.kind === 'poly') this.finishZone(); });
  }
  down(e) {
    if (this.view.rig.walking) { // en la prueba, un clic golpea el agua a la que se mira
      const o = this.view.camera.position, d = this.view.rig.dir(); for (let t = 0.5; t < 60; t += 0.5) { const x = o.x + d.x * t, z = o.z + d.z * t, l = this.waterLevelAt(x, z); if (l !== null && (o.y > l) !== (o.y + d.y * t > l)) return this.splash(x, z, 0.35); }
      return;
    }
    if (e.button !== 0 || e.altKey) return;
    if (this.picking) { const h = this.view.hitTerrain(e); return h ? this.startTest([h.point[0], h.point[2]]) : this.toast('Haz clic dentro del mapa.', 'warn'); }
    document.activeElement?.blur?.();
    if (this.mode === 'select' || this.mode === 'fx') {
      if (this.placing) return this.dropAsset(e);
      if (this.view.gizmo.axis) return;
      const h = this.view.hitObject(e), t = this.view.hitTerrain(e), id = h && (!t || h.distance < t.t + 0.5) ? h.id : null;
      return this.select(id ? [id] : [], e.shiftKey || e.ctrlKey);
    }
    if (this.mode === 'scatter' && this.scatter.tool === 'elegir') { if (this.view.gizmo.axis) return; const h = this.view.hitObject(e), t = this.view.hitTerrain(e), o = h && (!t || h.distance < t.t + 0.5) && this.doc.objects.get(h.id); return this.select(o && !o.locked ? [o.id] : [], e.shiftKey || e.ctrlKey); }
    const hit = this.view.hitTerrain(e); if (!hit) return;
    if (this.mode === 'water') {
      const z = this.zoneDraw; if (z?.kind === 'fill') return void this.fillHere(hit.point).catch((x) => this.toast(x.message, 'error'));
      if (z) { const [x, , y] = hit.point, l = z.points.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - y) > 0.5) z.points.push([x, y]); this.drawPath(); return this.emit('path'); }
      const w = this.waterAt(hit.point[0], hit.point[2]); if (w) this.selectWater(w.body?.id || 'mar'); return;
    }
    if (this.mode === 'path') { this.path.points.push([hit.point[0], hit.point[2]]); this.drawPath(); this.emit('path'); return; }
    if (!['sculpt', 'paint', 'grass', 'scatter'].includes(this.mode)) return;
    if (this.mode === 'scatter' && !this.scatter.assets.size && !e.shiftKey && this.scatter.tool !== 'borrar') return this.toast('Marca primero en el panel qué modelos quieres sembrar.', 'warn');
    if (this.mode === 'sculpt' && this.brush.tool === 'lake') return void this.lake(hit.point);
    this.view.canvas.setPointerCapture(e.pointerId);
    const inv = e.shiftKey || (this.mode === 'scatter' && this.scatter.tool === 'borrar');
    this.stroke = { hit: hit.point, invert: inv, rect: null, start: hit.point[1], added: new Map(), removed: new Map() };
    if (this.mode === 'scatter') this.beginScatter(); else this.stroke.before = this.doc.terrain.clone();
    if (this.mode === 'sculpt' && this.brush.tool === 'stamp') { this.stamp(hit.point, e.shiftKey); this.endStroke(); }
  }
  moveTo(e) {
    if (!this.doc || this.view.rig.drag || this.view.rig.walking) return;
    if (this.picking) { const h = this.view.hitTerrain(e); this.view.setBrush(h?.point, Math.max(1, this.view.rig.dist * 0.012), 0.5, '#c8db6e'); return; }
    if (this.mode === 'select') { if (this.placing) this.moveGhost(e); return; }
    const hit = this.view.hitTerrain(e); this.emit('cursor', hit?.point);
    if (this.stroke) { if (hit) this.stroke.hit = hit.point; this.stroke.invert = e.shiftKey || (this.mode === 'scatter' && this.scatter.tool === 'borrar'); }
    const b = { sculpt: this.brush, paint: this.paint, grass: this.grassBrush, scatter: this.scatter.tool === 'elegir' ? null : { radius: this.scatter.radius, softness: 0.02 } }[this.mode];
    if (b) this.view.setBrush(hit?.point, b.radius, b.softness, e.shiftKey || (this.mode === 'scatter' && this.scatter.tool === 'borrar') ? '#ff8a6b' : '#ffffff');
  }
  // Un paso de pincel por fotograma, no por evento: el trazo es uniforme.
  frame(dt) {
    const V = this.view, walls = V.zones.reduce((k, o) => (o.amb.clima ? k : Math.max(k, V.weights.get(o.id) || 0)), 0); this.weatherSound.update(dt, V.wet ? null : V.climate.clima, V.climate.breeze(V.fxTime || 0), walls, !!this.doc && document.hasFocus());
    if (this.sound.ctx?.state === 'running') { this.near = (this.near || 0) - dt; if (this.near <= 0) { this.near = 0.15; this.nearInfo = this.nearWater(); } this.sound.update(dt, this.preview ? this.waterValues : this.nearInfo.values, this.preview ? { water: 0, shore: 0, inside: this.nearInfo.inside } : this.nearInfo); }
    const cyc = this.cycle ? this.stepCycle(dt) : false, s = this.stroke; if (!s) return cyc;
    if (this.mode === 'scatter') { this.scatterStep(s); return true; }
    const src = { sculpt: this.brush, paint: this.paint, grass: this.grassBrush }[this.mode]; if (!src || src.tool === 'stamp' || src.tool === 'lake') return true;
    const b = { ...src, x: s.hit[0], z: s.hit[2], invert: s.invert, tool: this.mode === 'sculpt' ? src.tool : this.mode, target: src.tool === 'level' ? src.target : s.start };
    if (this.mode === 'paint' && s.invert) b.layer = 0;
    this.brushed(applyBrush(this.doc.terrain, b, Math.min(dt || 0.016, 0.05)), s); return true;
  }
  // Lo sembrado que quedaría dentro del agua o del camino se quita.
  clearSown(inside) { return [...this.doc.objects.values()].filter((o) => o.scatter && inside(o.p[0], o.p[2])).map((o) => [o.id, null]); }
  async lake(p) {
    const b = this.brush, a = await this.addAsset({ id: `agua:${Date.now().toString(36)}`, name: 'Lago', kind: 'water', cat: 'Agua', refs: {}, scale: 1, collision: false, zone: { seed: [p[0], p[2]], level: 0 }, water: { estilo: 'Lago', propia: {} } });
    const before = this.doc.terrain.clone(), r = carveLake(this.doc.terrain, { x: p[0], z: p[2], radius: b.radius, depth: b.depth, noise: createNoise((Math.random() * 1e9) | 0) });
    if (!r) return;
    const id = this.newId(), t = this.doc.terrain; a.zone.level = Math.round(r.level * 100) / 100;
    // Si el agua se escaparía por una ladera, se queda en el hueco excavado.
    if (fillZone(t, a.zone).edge) a.zone = { level: a.zone.level, poly: Array.from({ length: 32 }, (_, i) => [p[0] + Math.cos(i * 0.19635) * b.radius * 0.84, p[2] + Math.sin(i * 0.19635) * b.radius * 0.84]) };
    this.refreshTerrain(r.rect); this.commitTerrain(before, r.rect, 'crear lago', new Map([...this.clearSown((x, z) => Math.hypot(x - p[0], z - p[2]) < b.radius * 0.8), [id, { id, asset: a.id, name: this.uniqueName('Lago'), p: [0, a.zone.level, 0], q: [0, 0, 0, 1], s: [1, 1, 1], locked: true }]])); this.water = a.id; this.emit('objects');
  }
  stamp(p, invert) {
    const b = this.brush; this.brushed(applyBrush(this.doc.terrain, { ...b, x: p[0], z: p[2], invert, angle: (b.angle * Math.PI) / 180, noise: createNoise((Math.random() * 1e9) | 0) }, 1), this.stroke);
  }
  brushed(r, s) {
    if (!r) return; s.rect = unionRect(s.rect, r); const v = this.view;
    v.terrainView.updateRect(r, { heights: this.mode === 'sculpt', splat: this.mode === 'paint' }); if (this.mode === 'sculpt' && v.hasWater) v.water.heightsChanged(); if (this.mode !== 'paint') v.grass.invalidateRect(r); v.invalidate();
  }
  endStroke() {
    const s = this.stroke; if (!s) return; this.stroke = null;
    if (this.mode === 'scatter') {
      const ch = new Map([...s.removed, ...s.added]); if (!ch.size) return;
      for (const id of s.added.keys()) { const o = this.doc.objects.get(id); this.view.objects.unlink(o); this.doc.objects.delete(id); }
      for (const [id, o] of s.gone) { this.doc.objects.set(id, o); this.view.objects.link(o); }
      return this.commitObjects(ch, s.added.size ? `sembrar ${s.added.size} objetos` : `quitar ${s.removed.size} objetos`);
    }
    if (!s.rect) return;
    if (this.mode === 'sculpt') { this.view.terrainView.bounds = this.doc.terrain.bounds(); this.view.invalidateShadows(); }
    this.commitTerrain(s.before, s.rect, { sculpt: 'esculpir', paint: 'pintar textura', grass: 'pintar pasto' }[this.mode] || 'editar terreno'); this.emit('objects');
  }
  nearSea(y, margin) { const e = this.doc.env; return e.water && y < e.waterLevel + margin; }
  // Borra del mapa todo lo sembrado de un modelo.
  clearPlanted(asset) { this.commitObjects(new Map([...this.doc.objects.values()].filter((o) => o.scatter && o.asset === asset).map((o) => [o.id, null])), 'borrar plantas'); }
  beginScatter() {
    const g = (this.stroke.grid = new ScatterGrid(this.scatter.spacing)); this.stroke.gone = new Map(); this.stroke.rnd = mulberry32((Math.random() * 1e9) | 0);
    for (const o of this.doc.objects.values()) if (o.scatter) g.add(o.p[0], o.p[2]);
  }
  scatterStep(s) {
    const c = this.scatter, d = this.doc, v = this.view.objects, [x, , z] = s.hit;
    if (s.invert) {
      for (const o of d.objects.values()) if (o.scatter && (o.p[0] - x) ** 2 + (o.p[2] - z) ** 2 < c.radius ** 2 && (!c.assets.size || c.assets.has(o.asset))) { s.removed.set(o.id, null); s.gone.set(o.id, o); d.objects.delete(o.id); v.unlink(o); }
      return;
    }
    const ids = [...c.assets], pts = scatterPoints(d.terrain, s.grid, { x, z, radius: c.radius, maxSlope: c.maxSlope, skip: c.aboveWater ? (px, pz, y) => (this.waterLevelAt(px, pz) ?? -1e9) > y - 0.3 || this.nearSea(y, 0.3) : null, attempts: Math.min(120, Math.ceil((c.radius / c.spacing) ** 2 * 0.4) + 1) }, s.rnd);
    for (const p of pts) this.addScattered(ids[(s.rnd() * ids.length) | 0], p, s.rnd, s.added);
  }
  scatterRecord(asset, p, rnd) {
    const c = this.scatter, a = this.doc.assets.get(asset), k = (a.scale || 1) * (c.minScale + rnd() * (c.maxScale - c.minScale)), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    if (c.align) q.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...this.doc.terrain.normalAt(p[0], p[2]))));
    const id = this.newId(); return { id, asset, name: a.name, p, q: q.toArray(), s: [k, k, k], scatter: true };
  }
  addScattered(asset, p, rnd, added) { const o = this.scatterRecord(asset, p, rnd); this.doc.objects.set(o.id, o); this.view.objects.link(o); added.set(o.id, o); }
  // Siembra todo el mapa de una vez con una semilla repetible.
  scatterAll(seed) {
    const c = this.scatter, d = this.doc, t = d.terrain, rnd = mulberry32(seed), ids = [...c.assets]; if (!ids.length) return this.toast('Marca primero qué modelos quieres sembrar.', 'warn');
    const g = new ScatterGrid(c.spacing), ch = new Map(), max = 20000, N = createNoise(seed);
    for (const o of d.objects.values()) if (o.scatter) g.add(o.p[0], o.p[2]);
    const pts = scatterPoints(t, g, { x: 0, z: 0, radius: t.size * 0.71, maxSlope: c.maxSlope, skip: c.aboveWater ? (px, pz, y) => (this.waterLevelAt(px, pz) ?? -1e9) > y - 0.5 || this.nearSea(y, 0.5) : null, attempts: Math.min(60000, Math.ceil((t.size / c.spacing) ** 2 * 1.2)) }, rnd);
    for (const p of pts) { if (ch.size >= max) break; if (N.fbm(p[0] * 0.012, p[2] * 0.012, 3) < -0.05) continue; const o = this.scatterRecord(ids[(rnd() * ids.length) | 0], p, rnd); ch.set(o.id, o); }
    this.commitObjects(ch, `sembrar ${ch.size} objetos`); this.toast(`${ch.size} objetos sembrados.`, 'ok');
  }

  drawPath() {
    const z = this.mode === 'water' && this.zoneDraw?.points; if (z?.length) { const l = z.length > 2 ? [...z, z[0]] : z, line = []; for (let i = 0; i < l.length - 1; i++) { const n = Math.ceil(Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) / Math.max(2, this.doc.terrain.cell * 2)); for (let k = 0; k <= n; k++) line.push([0, 1].map((q) => l[i][q] + ((l[i + 1][q] - l[i][q]) * k) / n)); } return this.view.showPath(line, z, this.doc.terrain); }
    const p = this.mode === 'path' ? this.path.points : []; this.view.showPath(sampleCurve(p, Math.max(2, this.doc.terrain.cell * 2)), p, this.doc.terrain);
  }
  async applyPath() {
    const p = this.path; if (p.points.length < 2) return this.toast('Marca al menos dos puntos sobre el terreno.', 'warn');
    const t = this.doc.terrain, before = t.clone(), r = carvePath(t, p.points, p); if (!r) return;
    const line = sampleCurve(p.points, 2), wide = p.width / 2 + p.edge * 0.4, extra = new Map(this.clearSown((x, z) => line.some((q) => Math.hypot(x - q[0], z - q[1]) < wide))), rect = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 };
    if (r.river && p.fill) {
      const a = await this.addAsset({ id: `rio:${Date.now().toString(36)}`, name: 'Río', kind: 'water', cat: 'Agua', refs: {}, scale: 1, points: r.river, half: r.half, water: { estilo: 'Río', propia: {} } }), id = this.newId();
      extra.set(id, { id, asset: a.id, name: this.uniqueName('Río'), p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], locked: true });
    }
    this.refreshTerrain(rect); this.commitTerrain(before, rect, p.mode === 'river' ? 'crear río' : 'crear camino', extra); this.emit('objects'); p.points = []; this.drawPath(); this.emit('path');
  }
}
