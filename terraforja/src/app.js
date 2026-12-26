import * as THREE from 'three';
import { Viewport, thumbnail, partsGroup } from './view/viewport.js';
import { LAYER_RES } from './view/terrainView.js';
import { objMatrix } from './view/objectsView.js';
import { Terrain, unionRect } from './core/terrain.js';
import { applyBrush, carveLake } from './core/brushes.js';
import { History } from './core/history.js';
import { createNoise, mulberry32 } from './core/noise.js';
import { ScatterGrid, scatterPoints } from './core/scatter.js';
import { sampleCurve, carvePath } from './core/path.js';
import { GRASS_DEFAULT } from './core/grass.js';
import { BUILTINS } from './assets/builtin.js';
import { parseGlb, flattenParts, partsBox, placeholderParts, importModel } from './assets/importer.js';
import { packProject, unpackProject, ENV_DEFAULT } from './project.js';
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
    this.brush = { tool: 'raise', radius: 25, strength: 0.5, softness: 0.8, target: 10, step: 4, stamp: 'mountain', stampHeight: 40, angle: 0, noise: createNoise(5) };
    this.paint = { layer: 1, radius: 12, strength: 0.6, softness: 0.7 };
    this.grassBrush = { radius: 15, strength: 0.6, softness: 0.6, density: 1 };
    this.scatter = { assets: new Set(), radius: 25, spacing: 5, maxSlope: 35, minScale: 0.8, maxScale: 1.3, align: false, aboveWater: true };
    this.path = { mode: 'road', width: 6, edge: 6, depth: 3, layer: 5, points: [] };
    this.place = { yaw: 0, randomYaw: false, align: false, snap: 0 };
    this.follow = true; this.placing = null; this.file = null; this.savedAt = null; this.dirtyFlag = false;
    this.view.onFrame = (dt) => this.frame(dt); this.view.rig.onStopWalk = () => this.emit('mode');
    this.bindInput(canvas); this.bindGizmo();
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(types, f) { for (const t of types.split(' ')) this.addEventListener(t, (e) => f(e.detail)); }
  toast(text, kind = 'info') { this.emit('toast', { text, kind }); }

  // ---------- documento ----------
  async setDoc(doc, file = null) {
    this.loading = doc.assets;
    for (const a of doc.assets.values()) await this.hydrate(a);
    this.doc = doc; this.file = file; this.history.clear(); this.selection.clear(); this.placing = null; this.view.setGhost(null); this.path.points = [];
    this.view.gizmo.detach(); this.view.objects.bind(doc.assets, doc.objects); this.scatter.assets = new Set([...this.scatter.assets].filter((id) => doc.assets.has(id)));
    this.view.setTerrain(doc.terrain, doc.grass); await this.view.setSky(doc.sky); this.view.setEnv(doc.env); this.view.showSelection([], doc.objects, doc.assets); this.view.showPath([], [], doc.terrain);
    await Promise.all(doc.layers.map((_, i) => this.loadLayer(i)));
    this.view.updateLamps(doc.objects, doc.assets);
    this.brush.radius = Math.min(this.brush.radius, doc.terrain.size / 8);
    const s = doc.terrain.size; this.view.rig.yaw = 0.7; this.view.rig.pitch = -0.5; this.view.rig.focus(new THREE.Vector3(0, doc.terrain.heightAt(0, 0), 0), s * 0.75);
    this.setDirty(false); this.emit('doc'); this.emit('selection'); this.emit('history');
  }
  blankDoc({ name = 'Mapa nuevo', terrain = new Terrain(512, 513), style = 'realista', env = {} } = {}) {
    return { name, terrain, assets: new Map(), objects: new Map(), env: { ...ENV_DEFAULT, ...env }, grass: { ...GRASS_DEFAULT }, nextId: 1, sky: null, layers: TEXTURE_SETS[style].ids.map((id, i) => ({ name: LAYER_NAMES[i], catalog: id, tile: style === 'realista' ? 7 : 6 })) };
  }
  setDirty(d = true) { this.dirtyFlag = d; window.api?.setDirty(d, this.doc.name); this.emit('dirty'); }
  async save(asNew = false) {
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
    if (h) { v.terrainView.bounds = this.doc.terrain.bounds(); v.invalidateShadows(); }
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
    if (a.builtin) a.parts = BUILTINS[a.builtin].build();
    else if (a.kind === 'group') { const g = new THREE.Group(); for (const c of a.children) { const src = await this.hydrate(this.pool(c.asset)), m = partsGroup(src.parts); m.applyMatrix4(objMatrix(c)); g.add(m); } a.parts = flattenParts(g); }
    else if (a.kind === 'prefab') a.parts = placeholderParts(a.size);
    else { if (!a.glb && a.catalog) a.glb = new Uint8Array(await (await fetch(`modelos/${a.catalog}.glb`)).arrayBuffer()); a.parts = flattenParts(await parseGlb(a.glb)); if (!a.parts.length) throw new Error('El modelo no contiene mallas.'); }
    a.box = partsBox(a.parts); a.thumb ||= a.catalog ? `modelos/mini/${a.catalog}.webp` : thumbnail(partsGroup(a.parts));
    return a;
  }
  pool(id) { return this.loading?.get(id) || this.doc?.assets.get(id); }
  async addAsset(a) { await this.hydrate(a); if (!this.doc.assets.has(a.id)) { this.doc.assets.set(a.id, a); this.setDirty(); this.emit('assets'); } return this.doc.assets.get(a.id); }
  // Recurso de la biblioteca -> recurso del mapa (se incorpora al usarlo).
  ensureAsset(ref) {
    if (this.doc.assets.has(ref)) return this.doc.assets.get(ref);
    const [src, key] = ref.split(':');
    if (src === 'base') { const b = BUILTINS[key]; return this.addAsset({ id: ref, name: b.name, kind: b.kind || 'mesh', cat: b.cat, builtin: key, collision: !b.kind && !b.noCollision, refs: {}, scale: 1 }); }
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
  // Planta hecha con el Generador de árboles: modelo para el editor y escena optimizada para Godot.
  async createPlant(opts, name) {
    const r = await window.api.makePlant(opts);
    return this.addAsset({ id: `mio:p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, kind: 'mesh', cat: 'Mis plantas', glb: new Uint8Array(r.glb), pack: r.pack.map(([f, b]) => [f, new Uint8Array(b)]), scene: r.scene, collision: opts.kind === 'modelo', refs: {}, scale: 1 });
  }
  // Cielo de Entorno Studio: se guarda su panorama para verlo aquí; el resto se genera al exportar.
  async setEntorno(e) {
    if (!e.cielo && !e.clima && !e.agua) { this.doc.sky = null; this.doc.env.entorno = null; }
    else {
      const files = new Map((await window.api.makeEnvironment(e)).map(([f, b]) => [f, new Uint8Array(b)]));
      const text = (f) => new TextDecoder().decode(files.get(f) || new Uint8Array()), sky = text('godot/entorno/cielo.tscn'), nums = (re) => sky.match(re)?.[1].split(',').map(Number);
      const m = nums(/type="DirectionalLight3D"[\s\S]*?Transform3D\(([^)]*)\)/), c = nums(/light_color = Color\(([^)]*)\)/), energy = Number(sky.match(/light_energy = ([\d.]+)/)?.[1] ?? 2);
      this.doc.sky = m && files.has('godot/entorno/cielo_panorama.hdr') ? { hdr: files.get('godot/entorno/cielo_panorama.hdr'), dir: [m[2], m[5], m[8]], color: c.slice(0, 3), energy } : null;
      this.doc.env.entorno = { ...e };
      // Al añadir agua a un mapa seco, empieza en lo más bajo para no inundar el llano.
      if (e.agua && !this.doc.env.water) { this.doc.env.water = true; this.doc.env.waterLevel = Math.round((this.doc.terrain.bounds().min + 0.5) * 10) / 10; }
    }
    await this.view.setSky(this.doc.sky); this.view.setEnv(this.doc.env); this.setDirty();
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
    if (this.view.rig.walking) this.view.rig.stopWalk();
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
    if (e.button !== 0 || e.altKey || this.view.rig.walking) return;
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
    if (this.mode === 'sculpt' && this.brush.tool === 'stamp' && this.brush.stamp === 'lake') return void this.lake(hit.point);
    this.view.canvas.setPointerCapture(e.pointerId);
    this.stroke = { hit: hit.point, invert: e.shiftKey, rect: null, start: hit.point[1], added: new Map(), removed: new Map() };
    if (this.mode === 'scatter') this.beginScatter(); else this.stroke.before = this.doc.terrain.clone();
    if (this.mode === 'sculpt' && this.brush.tool === 'stamp') { this.stamp(hit.point, e.shiftKey); this.endStroke(); }
  }
  moveTo(e) {
    if (!this.doc || this.view.rig.drag || this.view.rig.walking) return;
    if (this.mode === 'select') { if (this.placing) this.moveGhost(e); return; }
    const hit = this.view.hitTerrain(e); this.emit('cursor', hit?.point);
    if (this.stroke) { if (hit) this.stroke.hit = hit.point; this.stroke.invert = e.shiftKey; }
    const b = { sculpt: this.brush, paint: this.paint, grass: this.grassBrush, scatter: { radius: this.scatter.radius, softness: 0.02 } }[this.mode];
    if (b) this.view.setBrush(hit?.point, b.radius, b.softness, e.shiftKey ? '#ff8a6b' : '#ffffff');
  }
  // Un paso de pincel por fotograma, no por evento: el trazo es uniforme.
  frame(dt) {
    const s = this.stroke; if (!s) return false;
    if (this.mode === 'scatter') { this.scatterStep(s); return true; }
    const src = { sculpt: this.brush, paint: this.paint, grass: this.grassBrush }[this.mode]; if (!src || src.tool === 'stamp') return true;
    const b = { ...src, x: s.hit[0], z: s.hit[2], invert: s.invert, tool: this.mode === 'sculpt' ? src.tool : this.mode, target: src.tool === 'level' ? src.target : s.start };
    if (this.mode === 'paint' && s.invert) b.layer = 0;
    this.brushed(applyBrush(this.doc.terrain, b, Math.min(dt || 0.016, 0.05)), s); return true;
  }
  async lake(p) {
    const b = this.brush; await this.ensureAsset('base:lago');
    const before = this.doc.terrain.clone(), r = carveLake(this.doc.terrain, { x: p[0], z: p[2], radius: b.radius, depth: Math.max(1, b.stampHeight * 0.25), noise: createNoise((Math.random() * 1e9) | 0) });
    if (!r) return;
    const id = this.newId(), k = (b.radius * 0.84) / 5;
    this.refreshTerrain(r.rect); this.commitTerrain(before, r.rect, 'crear lago', new Map([[id, { id, asset: 'base:lago', name: this.uniqueName('Lago'), p: [p[0], r.level, p[2]], q: [0, 0, 0, 1], s: [k, 1, k], locked: true }]])); this.emit('objects');
  }
  stamp(p, invert) {
    const b = this.brush; this.brushed(applyBrush(this.doc.terrain, { ...b, x: p[0], z: p[2], invert, angle: (b.angle * Math.PI) / 180, noise: createNoise((Math.random() * 1e9) | 0) }, 1), this.stroke);
  }
  brushed(r, s) {
    if (!r) return; s.rect = unionRect(s.rect, r); const v = this.view;
    v.terrainView.updateRect(r, { heights: this.mode === 'sculpt', splat: this.mode === 'paint' }); if (this.mode !== 'paint') v.grass.invalidateRect(r); v.invalidate();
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
  applyPath() {
    const p = this.path; if (p.points.length < 2) return this.toast('Marca al menos dos puntos sobre el terreno.', 'warn');
    this.terrainOp(p.mode === 'river' ? 'crear río' : 'crear camino', (t) => carvePath(t, p.points, p)); p.points = []; this.drawPath(); this.emit('path');
  }
  setEnv(patch) { Object.assign(this.doc.env, patch); this.view.setEnv(this.doc.env); this.setDirty(); }
  setGrass(patch) { Object.assign(this.doc.grass, patch); this.view.grass.setConfig(this.doc.grass); this.view.invalidate(); this.setDirty(); }
}
