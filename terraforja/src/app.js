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
import { HORIZON_DEFAULT } from './core/horizon.js';
import { replacement } from './core/species.js';
import { loadSky } from './view/skyView.js';
import { nearLine } from './core/waves.js';
import { WaterSound } from './waterSound.js';
import { BUILTINS } from './assets/builtin.js';
import { parseGlb, flattenParts, partsBox, placeholderParts, importModel } from './assets/importer.js';
import { packProject, unpackProject } from './project.js';
import { canvasBytes } from './export/index.js';

export const TEXTURE_SETS = {
  realista: { name: 'Realista', ids: [] }, estilizado: { name: 'Estilizado', ids: [] },
};
const LAYER_NAMES = ['Pasto', 'Tierra', 'Roca', 'Arena', 'Nieve', 'Grava', 'Barro', 'Bosque'];

export class App extends EventTarget {
  constructor(canvas, catalog) {
    super();
    this.catalog = catalog;
    for (const k of Object.keys(TEXTURE_SETS)) TEXTURE_SETS[k].ids = catalog.sets[k];
    this.view = new Viewport(canvas); this.history = new History(); this.selection = new Set(); this.mode = 'select';
    this.brush = { tool: 'raise', radius: 25, strength: 0.5, softness: 0.8, target: 10, step: 4, stamp: 'mountain', stampHeight: 40, depth: 6, angle: 0, noise: createNoise(5) };
    this.paint = { layer: 1, radius: 12, strength: 0.6, softness: 0.7 };
    this.grassBrush = { radius: 15, strength: 0.6, softness: 0.6, density: 1 };
    this.scatter = { assets: new Set(), radius: 25, spacing: 5, maxSlope: 35, minScale: 0.8, maxScale: 1.3, align: false, aboveWater: true };
    this.path = { mode: 'road', width: 6, edge: 6, depth: 3, layer: 5, fill: true, points: [] };
    this.place = { yaw: 0, randomYaw: false, align: false, snap: 0 };
    this.skies = new Map(); this.horizonParts = new Map(); this.cycle = null;
    this.follow = true; this.placing = null; this.file = null; this.savedAt = null; this.dirtyFlag = false;
    this.view.onFrame = (dt) => this.frame(dt); this.view.rig.onStopWalk = () => { this.sound.stop(); this.emit('mode'); };
    this.sound = new WaterSound(); this.view.waterLevelAt = (x, z) => this.waterLevelAt(x, z);
    this.view.rig.onSplash = (x, z, f) => this.splash(x, z, f); this.picking = false;
    this.bindInput(canvas); this.bindGizmo();
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(types, f) { for (const t of types.split(' ')) this.addEventListener(t, (e) => f(e.detail)); }
  toast(text, kind = 'info') { this.emit('toast', { text, kind }); }

  // ---------- documento ----------
  async setDoc(doc, file = null) {
    this.stopCycle(); this.loading = doc.assets; this.retire(doc);
    for (const a of doc.assets.values()) await this.hydrate(a).catch((e) => { console.error(e); a.parts = placeholderParts([2, 4, 2]); a.box = partsBox(a.parts); a.thumb ||= thumbnail(partsGroup(a.parts)); this.toast(`No se pudo preparar «${a.name}»: ${e.message}`, 'error'); });
    this.doc = doc; this.file = file; this.history.clear(); this.selection.clear(); this.placing = null; this.view.setGhost(null); this.path.points = [];
    this.view.gizmo.detach(); this.view.objects.bind(doc.assets, doc.objects); this.scatter.assets = new Set([...this.scatter.assets].filter((id) => doc.assets.has(id)));
    this.view.setTerrain(doc.terrain, doc.grass); this.view.showSelection([], doc.objects, doc.assets); this.view.showPath([], [], doc.terrain);
    await Promise.all([...doc.layers.map((_, i) => this.loadLayer(i)), this.loadGrass(), this.applyEnv()]); await this.applyHorizon();
    this.view.updateLamps(doc.objects, doc.assets);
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
  undo() { if (this.stroke) return; const e = this.history.undo(); if (e) { this.setDirty(); this.emit('history'); this.toast(`Deshecho: ${e.label}`); } }
  redo() { if (this.stroke) return; const e = this.history.redo(); if (e) { this.setDirty(); this.emit('history'); this.toast(`Rehecho: ${e.label}`); } }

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
    this.applyObjects(moved);
    const go = (s, objs) => { this.doc.terrain.pasteRect(s); this.refreshTerrain(rect); this.applyObjects(objs); this.emit('objects'); };
    this.record({ label, bytes: a.heights.length * 26, undo: () => go(a, old), redo: () => go(b, moved) });
  }
  terrainOp(label, fn) {
    const before = this.doc.terrain.clone(), rect = fn(this.doc.terrain) || this.doc.terrain.fullRect;
    this.refreshTerrain(rect); this.commitTerrain(before, rect, label);
  }

  // ---------- objetos ----------
  applyObjects(changes) {
    const v = this.view.objects, d = this.doc;
    for (const [id, o] of changes) {
      const old = d.objects.get(id);
      if (old) v.unlink(old);
      if (o) { d.objects.set(id, o); v.link(o); } else { d.objects.delete(id); this.selection.delete(id); }
    }
    if (changes.size) { this.view.updateLamps(d.objects, d.assets); this.refreshSelection(); this.view.invalidateShadows(); }
  }
  commitObjects(changes, label) {
    if (!changes.size) return;
    const before = new Map([...changes.keys()].map((id) => [id, this.doc.objects.get(id) || null]));
    const go = (m) => { this.applyObjects(m); this.emit('objects'); this.emit('selection'); };
    go(changes); this.record({ label, bytes: changes.size * 300, undo: () => go(before), redo: () => go(changes) });
  }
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
    if (!list.length || list.some((o) => o.locked) || this.mode !== 'select') { v.gizmo.detach(); return; }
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
      this.view.moveSelection(this.doc.objects); this.view.invalidateShadows(); this.emit('transform');
    });
  }
  setGizmo(mode) { this.view.gizmo.setMode(mode); this.emit('mode'); this.view.invalidate(); }
  setSnap(v) { this.place.snap = v; const g = this.view.gizmo; g.setTranslationSnap(v || null); g.setRotationSnap(v ? Math.PI / 12 : null); g.setScaleSnap(v ? 0.1 : null); }
  editSelected(patch, label) { this.commitObjects(new Map(this.selected.map((o) => [o.id, { ...o, ...(typeof patch === 'function' ? patch(o) : patch) }])), label); }
  deleteSelected() { this.commitObjects(new Map([...this.selection].map((id) => [id, null])), 'eliminar objetos'); }
  duplicateSelected() {
    const ch = new Map(), off = Math.max(1, this.place.snap); 
    for (const o of this.selected) { const id = this.newId(); ch.set(id, { ...o, id, name: this.uniqueName(o.name.replace(/ \d+$/, '')), p: [o.p[0] + off, o.p[1], o.p[2] + off] }); }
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
    if (a.points) { const r = ribbon(a.points, a.half), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.position, 3)); g.setIndex(new THREE.BufferAttribute(r.index, 1)); a.parts = [{ geometry: g, material: this.view.water.material }]; }
    else if (a.builtin) a.parts = BUILTINS[a.builtin].build(this.view.water.material);
    else if (a.kind === 'group') { const g = new THREE.Group(); for (const c of a.children) { const src = await this.hydrate(this.pool(c.asset)), m = partsGroup(src.parts); m.applyMatrix4(objMatrix(c)); g.add(m); } a.parts = flattenParts(g); }
    else if (a.kind === 'prefab') a.parts = placeholderParts(a.size);
    else {
      if (!a.glb && a.plant) { if (!window.api) throw new Error('Las plantas se generan en la versión de Windows.'); const r = await window.api.makePlant(a.plant); a.glb = new Uint8Array(r.near); a.glbFar = new Uint8Array(r.far); }
      if (!a.glb && a.catalog) a.glb = new Uint8Array(await (await fetch(`modelos/${a.catalog}.glb`)).arrayBuffer()); a.parts = flattenParts(await parseGlb(a.glb)); if (!a.parts.length) throw new Error('El modelo no contiene mallas.');
      if (a.glbFar) a.far = flattenParts(await parseGlb(a.glbFar));
    }
    a.box = partsBox(a.parts); if (a.kind !== 'water') a.thumb ||= a.catalog ? `modelos/mini/${a.catalog}.webp` : thumbnail(partsGroup(a.parts));
    return a;
  }
  pool(id) { return this.loading?.get(id) || this.doc?.assets.get(id); }
  async addAsset(a) { await this.hydrate(a); if (!this.doc.assets.has(a.id)) { this.doc.assets.set(a.id, a); this.setDirty(); this.emit('assets'); } return this.doc.assets.get(a.id); }
  // Recurso de la biblioteca -> recurso del mapa (se incorpora al usarlo).
  ensureAsset(ref) {
    if (this.doc.assets.has(ref)) return this.doc.assets.get(ref);
    const [src, key, num] = ref.split(':');
    if (src === 'gen') { const s = this.settings[key], [name] = this.lists[key === 'modelo' ? 'arboles' : 'cesped'][num]; return this.addAsset({ id: ref, name, kind: 'mesh', cat: key === 'modelo' ? 'Árboles' : 'Plantas', plant: { kind: key, preset: +num, text: this.plantText(key, s.valores[num]) }, collision: key === 'modelo', refs: {}, scale: 1 }); }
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
  plantText(kind, values) { return `${this.settings[kind].cabecera}\n${Object.entries(values).map(([k, v]) => `${k} = ${v}`).join('\n')}\n`; }
  plantValues(text) { return Object.fromEntries([...text.matchAll(/^([\w.]+) = (-?[\d.e+-]+)$/gm)].map(([, k, v]) => [k, Number(v)])); }
  // Planta propia: con ajustes cambiados, de un proyecto guardado o de una foto.
  async createPlant({ kind, text, photo, height }, name) {
    const a = { id: `mio:p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, kind: 'mesh', cat: 'Mis plantas', plant: { kind, text }, collision: kind === 'modelo', refs: {}, scale: 1 };
    if (photo) {
      const r = await window.api.makePlant({ kind, photo, height }), g = await window.api.makePlantScene({ kind, photo, height }, `foto_${a.id.slice(5)}`);
      Object.assign(a, { plant: undefined, glb: new Uint8Array(r.near), glbFar: new Uint8Array(r.far), pack: g.files.map(([f, b]) => [f, new Uint8Array(b)]), scene: g.scene });
    }
    return this.addAsset(a);
  }
  async previewPlant(bytes) { const parts = flattenParts(await parseGlb(bytes)), url = thumbnail(partsGroup(parts), { size: 320 }), triangles = parts.reduce((n, p) => n + (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3, 0); parts.forEach((p) => p.geometry.dispose()); return { url, triangles }; }
  async updatePlant(a, text) {
    const next = { ...a, plant: { ...a.plant, text, preset: undefined }, glb: undefined, glbFar: undefined, parts: undefined, far: undefined, thumb: undefined, pack: undefined }; await this.hydrate(next);
    Object.assign(a, next); this.view.objects.dirty.add(a.id); this.refreshSelection(); this.view.invalidateShadows(); this.setDirty(); this.emit('assets'); this.emit('selection');
  }
  // Los modelos que ya no vienen con la app se cambian por su equivalente del generador.
  retire(doc) {
    const known = new Set(this.catalog.models.map((m) => m.id)); let n = 0;
    for (const [id, a] of [...doc.assets]) {
      if (a.builtin === 'lago') { a.kind = 'water'; a.collision = false; }
      if (!((a.catalog && !known.has(a.catalog)) || (a.builtin && !BUILTINS[a.builtin]))) continue;
      const [src, kind, num] = replacement(a.catalog || a.builtin).split(':'), old = a.scale || 1, m = src === 'cat' && this.catalog.models.find((x) => x.id === kind);
      doc.assets.set(id, { id, kind: 'mesh', collision: a.collision, refs: a.refs || {}, scale: 1, cat: 'Importados', ...(m ? { name: m.name, catalog: m.id, packScene: m.pack } : { name: this.lists[kind === 'modelo' ? 'arboles' : 'cesped'][num][0], plant: { kind, preset: +num, text: this.plantText(kind, this.settings[kind].valores[num]) } }) });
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
      const parts = flattenParts(await parseGlb(bytes)), b = partsBox(parts), area = Math.max(0.02, (b.max.x - b.min.x) * (b.max.z - b.min.z));
      if (g.text || !this.lists.cesped[g.preset][1].startsWith('Césped')) g.glb = bytes;
      g.perMeter = Math.min(4, g.cover / (area * 0.8 * g.scale * g.scale)); this.view.grass.setPlant(parts[0]); this.grassParts = parts;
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
      if (own?.hdr) raw = own;
      else if (base) raw = { hdr: new Uint8Array(await (await fetch(`entorno/cielos/${base.archivo}.hdr`)).arrayBuffer()), scene: base.escena, bundled: true };
      else { const r = await window.api.makeSky({ cielo: v.cielo, clima: v.clima }); raw = { hdr: new Uint8Array(r.hdr), scene: r.scene }; }
      const nums = (re) => raw.scene.match(re)[1].split(',').map(Number), m = nums(/type="DirectionalLight3D"[\s\S]*?Transform3D\(([^)]*)\)/), c = nums(/light_color = Color\(([^)]*)\)/), dir = new THREE.Vector3(m[2], m[5], m[8]).normalize();
      const s = { ...raw, sky: await loadSky(raw.hdr), color: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace), energy: Number(raw.scene.match(/light_energy = ([\d.]+)/)?.[1] ?? 2), elevation: Math.round(Math.asin(dir.y) * 57.2958), azimuth: Math.round((Math.atan2(dir.x, dir.z) * 57.2958 + 360) % 360) };
      this.skies.set(key, s); return s;
    } catch (e) { console.error(e); this.toast(`No se pudo preparar el cielo «${v.cielo}»: ${e.message}`, 'error'); return null; }
  }
  lookOf(v, s) {
    const el = THREE.MathUtils.degToRad(v.sunElevation ?? s?.elevation ?? 45), az = THREE.MathUtils.degToRad(v.sunAzimuth ?? s?.azimuth ?? 135), power = Math.min(1.25, (s?.energy ?? 2.3) / 2.3), light = Math.min(1, 0.55 + (s?.sky.mean ?? 0.35) * 1.5);
    const haze = v.fogColor ? new THREE.Color(v.fogColor) : s?.sky.horizon.clone() || new THREE.Color('#c6d8e2');
    return { dir: new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), sun: v.sunColor ? new THREE.Color(v.sunColor) : s?.color.clone() || new THREE.Color('#fff3dd'), power: 2.6 * power * v.sunIntensity, up: haze.clone().lerp(new THREE.Color('#ffffff'), 0.45), down: new THREE.Color('#8a8272'), ambient: 1.6 * light * v.ambient, haze, fog: v.fog * 1e-4 };
  }
  async exportLook(m) { const l = this.lookOf(m.values, await this.getSky(m.values)), hex = (c) => `#${c.getHexString()}`; return { nombre: m.name, id: m.id, dir: l.dir.toArray(), sun: hex(l.sun), power: l.power, haze: hex(l.haze), fog: l.fog }; }
  mixLook(a, b, k) { const c = (n) => a[n].clone().lerp(b[n], k), f = (n) => a[n] + (b[n] - a[n]) * k; return { dir: c('dir').normalize(), sun: c('sun'), power: f('power'), up: c('up'), down: c('down'), ambient: f('ambient'), haze: c('haze'), fog: f('fog') }; }
  slot(v, s) { return { sky: s?.sky, turn: s && v.sunAzimuth != null ? v.sunAzimuth - s.azimuth : 0 }; }
  async applyEnv() {
    const doc = this.doc, m = this.moment, s = await this.getSky(m.values); if (doc !== this.doc || m !== this.moment) return;
    this.view.setLook(this.lookOf(m.values, s), this.slot(m.values, s)); this.applyWater(); this.view.invalidateShadows();
  }
  // Estilo elegido con los cambios que se le hayan hecho.
  get waterValues() { const e = this.doc.env, n = this.waters[e.waterStyle] ? e.waterStyle : 'Lago'; return { ...this.waters[n], ...e.aguaPropia?.[n] }; }
  applyWater() { const e = this.doc.env; this.view.setWater(e.water, e.waterLevel, this.waterValues); }
  tuneWater(patch) { const e = this.doc.env; e.aguaPropia ||= {}; e.aguaPropia[e.waterStyle] = { ...e.aguaPropia[e.waterStyle], ...patch }; this.applyWater(); this.setDirty(); }
  resetWater() { delete this.doc.env.aguaPropia?.[this.doc.env.waterStyle]; this.applyWater(); this.setDirty(); }
  // Nivel del agua en reposo en un punto (mar, lago o río), o null si ahí está seco.
  waterLevelAt(x, z) {
    const d = this.doc; if (!d) return null; const ground = d.terrain.inside(x, z) ? d.terrain.heightAt(x, z) : -1e4; let best = d.env.water && d.env.waterLevel > ground ? d.env.waterLevel : null;
    const put = (y) => { if (y > ground && (best === null || y > best)) best = y; };
    for (const [id, a] of d.assets) if (a.kind === 'water') for (const oid of this.view.objects.byAsset?.get(id) || []) {
      const o = d.objects.get(oid); if (!o || o.hidden) continue;
      if (a.points) { const n = nearLine(a.points, x - o.p[0], z - o.p[2]); if (n.distance < a.half) put(n.y + o.p[1]); } else if (Math.hypot(x - o.p[0], z - o.p[2]) < 5 * o.s[0]) put(o.p[1]);
    }
    return best;
  }
  splash(x, z, force) { const l = this.waterLevelAt(x, z); if (l === null) return; this.view.water.hit(x, z, force, l); this.sound.hit(this.waterValues, force); this.view.invalidate(); }
  // Metros hasta el agua y hasta la orilla más cercanas a la cámara, para el sonido.
  nearWater() {
    const c = this.view.camera.position, here = this.waterLevelAt(c.x, c.z); let water = here !== null ? Math.max(0, c.y - here) : Infinity, shore = Infinity;
    for (let a = 0; a < 12; a++) for (const r of [3, 8, 16, 28, 45]) { const l = this.waterLevelAt(c.x + Math.cos(a * 0.5236) * r, c.z + Math.sin(a * 0.5236) * r); if ((l !== null) !== (here !== null)) { shore = Math.min(shore, r); if (l !== null) water = Math.min(water, r); break; } }
    return { water, shore, inside: this.view.wet && here !== null && c.y < here };
  }

  // ---------- probar ----------
  // Primero se elige dónde empezar; Intro repite el último sitio.
  pickStart() { if (this.view.rig.walking) return; this.stopPlacing(); this.select([]); this.picking = true; this.emit('mode'); }
  cancelPick() { if (!this.picking) return; this.picking = false; this.view.setBrush(null); this.emit('mode'); }
  defaultStart() { const e = this.doc.env, m = [...this.doc.objects.values()].find((o) => this.doc.assets.get(o.asset)?.kind === 'marker'), t = this.view.rig.target; return e.inicio || (m ? [m.p[0], m.p[2]] : [t.x, t.z]); }
  startTest([x, z]) {
    this.cancelPick(); this.doc.env.inicio = [x, z]; this.setDirty(); this.view.setBrush(null);
    this.sound.start().catch((e) => console.error(e)); this.view.rig.startWalk(x, z); this.emit('mode');
  }
  // Lleva la cámara bajo la superficie, al punto hondo más cercano a donde se mira.
  lookUnderwater() {
    const t = this.view.rig.target, T = this.doc.terrain; let best = null;
    for (let r = 0; r < T.size * 0.75; r += T.size / 128) { for (let a = 0; a < 24; a++) { const x = t.x + Math.cos(a * 0.2618) * r, z = t.z + Math.sin(a * 0.2618) * r; if (!T.inside(x, z)) continue; const l = this.waterLevelAt(x, z), deep = l === null ? 0 : l - T.heightAt(x, z); if (deep > (best?.deep || 1.6)) best = { x, z, l, deep }; } if (best && best.deep > 2.5) break; }
    if (!best) { this.toast('No hay agua con más de metro y medio de fondo. Sube el nivel, o excava con Hundir o Lago.', 'warn'); return false; }
    const g = this.view.rig, y = best.l - Math.min(best.deep * 0.5, 4); g.pitch = 0.04; g.focus(new THREE.Vector3(best.x, y, best.z), 1.5); return true;
  }
  // Cambia la configuración del momento activo y solo esa.
  async setMoment(patch) {
    const v = this.moment.values; Object.assign(v, patch);
    if ('cielo' in patch || 'clima' in patch) Object.assign(v, { sunElevation: null, sunAzimuth: null, sunColor: null, fogColor: null });
    this.setDirty(); await this.applyEnv();
  }
  async selectMoment(id) { this.stopCycle(); this.doc.env.momento = id; this.setDirty(); await this.applyEnv(); this.emit('env'); }
  addMoment(name) { const id = `m${Date.now().toString(36)}`; this.doc.env.momentos.push({ id, name, values: { ...this.moment.values } }); return this.selectMoment(id); }
  removeMoment() { const e = this.doc.env; if (e.momentos.length < 2) return; e.momentos = e.momentos.filter((m) => m.id !== e.momento); return this.selectMoment(e.momentos[0].id); }
  moveMoment(d) { const l = this.doc.env.momentos, i = l.indexOf(this.moment), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; this.setDirty(); this.emit('env'); }
  setWaterOptions(patch) {
    const e = this.doc.env;
    // Al añadir agua a un mapa seco, empieza en lo más bajo para no inundar el llano.
    if (patch.water && !e.water && e.waterLevel === 4) e.waterLevel = Math.round((this.doc.terrain.bounds().min + 0.5) * 10) / 10;
    Object.assign(e, patch); this.applyWater(); this.setDirty(); if (e.horizonte && ('water' in patch || 'waterLevel' in patch)) this.applyHorizon();
  }
  async playCycle() {
    const l = this.doc.env.momentos, skies = []; for (const m of l) skies.push(await this.getSky(m.values));
    const start = l.indexOf(this.moment) * this.doc.env.ciclo.segundos; this.cycle = { time: start, looks: l.map((m, i) => this.lookOf(m.values, skies[i])), slots: l.map((m, i) => this.slot(m.values, skies[i])), last: 0 }; this.emit('env');
  }
  stopCycle() { if (!this.cycle) return; this.cycle = null; if (this.doc) this.applyEnv(); this.emit('env'); }
  stepCycle(dt) {
    const c = this.cycle, e = this.doc.env.ciclo; c.time += dt * (e.rapido || 1); c.last += dt; if (c.last < 0.05) return false; c.last = 0;
    const { from, to, k } = cycleAt(e, c.looks.length, c.time); this.view.setLook(k > 0 ? this.mixLook(c.looks[from], c.looks[to], k) : c.looks[from], c.slots[from], c.slots[to], k);
    if (c.from !== from) { c.from = from; this.emit('cycle', this.doc.env.momentos[from]); this.view.invalidateShadows(); } return true;
  }

  // ---------- horizonte ----------
  async setHorizon(patch) { const e = this.doc.env; e.horizonte = patch ? { ...HORIZON_DEFAULT, ...e.horizonte, ...patch } : null; this.setDirty(); await this.applyHorizon(); }
  async applyHorizon() {
    const h = this.doc.env.horizonte;
    for (const m of h?.modelos || []) if (!this.horizonParts.has(m)) this.horizonParts.set(m, flattenParts(await parseGlb(new Uint8Array(await (await fetch(`modelos/propio_${m}.glb`)).arrayBuffer()))));
    this.view.horizon.build(this.doc.env.horizonte, this.doc.terrain, this.horizonParts, this.groundColor(), this.doc.env.water ? this.doc.env.waterLevel : null); this.view.invalidate();
  }
  // Color medio de la textura principal, para el suelo que llega al horizonte.
  groundColor() { const d = this.view.terrainView.layerPixels(0), s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 404) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } return new THREE.Color().setRGB(s[0] / n / 255, s[1] / n / 255, s[2] / n / 255, THREE.SRGBColorSpace); }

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
    if (this.view.rig.walking) this.view.rig.stopWalk(); this.cancelPick();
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
    c.addEventListener('dblclick', () => { if (this.mode === 'path') this.applyPath(); });
  }
  down(e) {
    if (this.view.rig.walking) { // en la prueba, un clic golpea el agua a la que se mira
      const o = this.view.camera.position, d = this.view.rig.dir(); for (let t = 0.5; t < 60; t += 0.5) { const x = o.x + d.x * t, z = o.z + d.z * t, l = this.waterLevelAt(x, z); if (l !== null && (o.y > l) !== (o.y + d.y * t > l)) return this.splash(x, z, 0.35); }
      return;
    }
    if (e.button !== 0 || e.altKey) return;
    if (this.picking) { const h = this.view.hitTerrain(e); return h ? this.startTest([h.point[0], h.point[2]]) : this.toast('Haz clic dentro del mapa.', 'warn'); }
    document.activeElement?.blur?.();
    if (this.mode === 'select') {
      if (this.placing) return this.dropAsset(e);
      if (this.view.gizmo.axis) return;
      const h = this.view.hitObject(e), t = this.view.hitTerrain(e), id = h && (!t || h.distance < t.t + 0.5) ? h.id : null;
      return this.select(id ? [id] : [], e.shiftKey || e.ctrlKey);
    }
    const hit = this.view.hitTerrain(e); if (!hit) return;
    if (this.mode === 'path') { this.path.points.push([hit.point[0], hit.point[2]]); this.drawPath(); this.emit('path'); return; }
    if (!['sculpt', 'paint', 'grass', 'scatter'].includes(this.mode)) return;
    if (this.mode === 'scatter' && !this.scatter.assets.size && !e.shiftKey) return this.toast('Marca primero en el panel qué modelos quieres sembrar.', 'warn');
    if (this.mode === 'sculpt' && this.brush.tool === 'lake') return void this.lake(hit.point);
    this.view.canvas.setPointerCapture(e.pointerId);
    this.stroke = { hit: hit.point, invert: e.shiftKey, rect: null, start: hit.point[1], added: new Map(), removed: new Map() };
    if (this.mode === 'scatter') this.beginScatter(); else this.stroke.before = this.doc.terrain.clone();
    if (this.mode === 'sculpt' && this.brush.tool === 'stamp') { this.stamp(hit.point, e.shiftKey); this.endStroke(); }
  }
  moveTo(e) {
    if (!this.doc || this.view.rig.drag || this.view.rig.walking) return;
    if (this.picking) { const h = this.view.hitTerrain(e); this.view.setBrush(h?.point, Math.max(1, this.view.rig.dist * 0.012), 0.5, '#c8db6e'); return; }
    if (this.mode === 'select') { if (this.placing) this.moveGhost(e); return; }
    const hit = this.view.hitTerrain(e); this.emit('cursor', hit?.point);
    if (this.stroke) { if (hit) this.stroke.hit = hit.point; this.stroke.invert = e.shiftKey; }
    const b = { sculpt: this.brush, paint: this.paint, grass: this.grassBrush, scatter: { radius: this.scatter.radius, softness: 0.02 } }[this.mode];
    if (b) this.view.setBrush(hit?.point, b.radius, b.softness, e.shiftKey ? '#ff8a6b' : '#ffffff');
  }
  // Un paso de pincel por fotograma, no por evento: el trazo es uniforme.
  frame(dt) {
    if (this.sound.ctx?.state === 'running') { this.near = (this.near || 0) - dt; if (this.near <= 0) { this.near = 0.15; this.nearInfo = this.nearWater(); } this.sound.update(dt, this.waterValues, this.preview ? { water: 0, shore: 0, inside: this.nearInfo.inside } : this.nearInfo); }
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
    const b = this.brush; await this.ensureAsset('base:lago');
    const before = this.doc.terrain.clone(), r = carveLake(this.doc.terrain, { x: p[0], z: p[2], radius: b.radius, depth: b.depth, noise: createNoise((Math.random() * 1e9) | 0) });
    if (!r) return;
    const id = this.newId(), k = (b.radius * 0.84) / 5;
    this.refreshTerrain(r.rect); this.commitTerrain(before, r.rect, 'crear lago', new Map([...this.clearSown((x, z) => Math.hypot(x - p[0], z - p[2]) < b.radius * 0.8), [id, { id, asset: 'base:lago', name: this.uniqueName('Lago'), p: [p[0], r.level, p[2]], q: [0, 0, 0, 1], s: [k, 1, k], locked: true }]])); this.emit('objects');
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
    const ids = [...c.assets], pts = scatterPoints(d.terrain, s.grid, { x, z, radius: c.radius, maxSlope: c.maxSlope, minHeight: c.aboveWater && d.env.water ? d.env.waterLevel + 0.3 : -Infinity, attempts: Math.min(120, Math.ceil((c.radius / c.spacing) ** 2 * 0.4) + 1) }, s.rnd);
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
    const pts = scatterPoints(t, g, { x: 0, z: 0, radius: t.size * 0.71, maxSlope: c.maxSlope, minHeight: c.aboveWater && d.env.water ? d.env.waterLevel + 0.5 : -Infinity, attempts: Math.min(60000, Math.ceil((t.size / c.spacing) ** 2 * 1.2)) }, rnd);
    for (const p of pts) { if (ch.size >= max) break; if (N.fbm(p[0] * 0.012, p[2] * 0.012, 3) < -0.05) continue; const o = this.scatterRecord(ids[(rnd() * ids.length) | 0], p, rnd); ch.set(o.id, o); }
    this.commitObjects(ch, `sembrar ${ch.size} objetos`); this.toast(`${ch.size} objetos sembrados.`, 'ok');
  }

  drawPath() { const p = this.mode === 'path' ? this.path.points : []; this.view.showPath(sampleCurve(p, Math.max(2, this.doc.terrain.cell * 2)), p, this.doc.terrain); }
  async applyPath() {
    const p = this.path; if (p.points.length < 2) return this.toast('Marca al menos dos puntos sobre el terreno.', 'warn');
    const t = this.doc.terrain, before = t.clone(), r = carvePath(t, p.points, p); if (!r) return;
    const line = sampleCurve(p.points, 2), wide = p.width / 2 + p.edge * 0.4, extra = new Map(this.clearSown((x, z) => line.some((q) => Math.hypot(x - q[0], z - q[1]) < wide))), rect = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 };
    if (r.river && p.fill) {
      const a = await this.addAsset({ id: `rio:${Date.now().toString(36)}`, name: 'Río', kind: 'water', cat: 'Agua', refs: {}, scale: 1, points: r.river, half: r.half }), id = this.newId();
      extra.set(id, { id, asset: a.id, name: this.uniqueName('Río'), p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], locked: true });
    }
    this.refreshTerrain(rect); this.commitTerrain(before, rect, p.mode === 'river' ? 'crear río' : 'crear camino', extra); this.emit('objects'); p.points = []; this.drawPath(); this.emit('path');
  }
}
