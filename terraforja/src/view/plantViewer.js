import * as THREE from 'three';
import { stroke, addText, moveTo, markAt, box, place } from '../core/paint.js';

// Vista del taller de plantas y rocas: se gira con el ratón y se puede pintar encima.
let shared = null;
export const plantViewer = () => (shared ||= new PlantViewer());

class PlantViewer {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.setAttribute('aria-label', 'Vista previa: arrastra para girar, rueda para acercar'); this.canvas.style.cssText = 'width:100%;aspect-ratio:1;border-radius:6px;background:#3a3f3b;display:block;touch-action:none';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 500);
    const sun = new THREE.DirectionalLight('#fff', 2.4); sun.position.set(2, 3, 1.5); this.scene.add(sun, new THREE.HemisphereLight('#ffffff', '#77715f', 1.9));
    this.model = new THREE.Group(); this.over = new THREE.Group(); this.scene.add(this.model, this.over); this.ray = new THREE.Raycaster(); this.center = new THREE.Vector3(); this.reset();
    const c = this.canvas; c.addEventListener('contextmenu', (e) => e.preventDefault()); c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e)); c.addEventListener('pointerup', () => this.up()); c.addEventListener('pointercancel', () => this.up());
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.05, 4); this.draw(); }, { passive: false });
    new ResizeObserver(() => this.draw()).observe(c);
  }
  reset() { Object.assign(this, { yaw: 0.7, pitch: 0.32, zoom: 1, tool: null, marks: [], chosen: -1, onpaint: null, onpick: null, framed: false }); }
  clear() { this.model.children.forEach((m) => { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }); this.model.clear(); this.over.clear(); }
  // `keep` conserva el encuadre al cambiar solo un ajuste.
  show(parts, keep) {
    this.clear(); parts.forEach((p) => this.model.add(new THREE.Mesh(p.geometry, p.material))); this.surface = this.model.children.filter((m) => m.material.name === 'Corteza'); if (!this.surface.length) this.surface = this.model.children.filter((m) => m.material.name !== 'Pintura');
    const b = new THREE.Box3().setFromObject(this.model); this.size = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 0.02); this.box = b; if (!keep || !this.framed) { b.getCenter(this.center); this.zoom = 1; this.framed = true; } this.sketch(); this.draw();
  }
  // Acerca la cámara al tronco, que es donde se pinta.
  trunk() { const b = new THREE.Box3(); this.surface?.forEach((m) => b.expandByObject(m)); this.center.set(0, b.min.y + (b.max.y - b.min.y) * 0.15, 0); this.zoom = 0.17; // el árbol nace en el origen this.pitch = 0.05; this.draw(); }
  draw() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false);
    const d = (this.size || 1) * 3.7 * this.zoom, c = Math.cos(this.pitch); this.camera.aspect = w / h; this.camera.near = d / 100; this.camera.far = d + (this.size || 1) * 20; this.camera.position.set(this.center.x + Math.sin(this.yaw) * c * d, this.center.y + Math.sin(this.pitch) * d, this.center.z + Math.cos(this.yaw) * c * d); this.camera.lookAt(this.center); this.camera.updateProjectionMatrix(); this.renderer.render(this.scene, this.camera);
  }
  hit(e) {
    const r = this.canvas.getBoundingClientRect(); this.camera.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const h = this.ray.intersectObjects(this.surface || [], false)[0]; if (!h) return null; const N = h.object.geometry.attributes.normal, n = new THREE.Vector3(); for (const [i, k] of [[h.face.a, h.barycoord?.x ?? 1], [h.face.b, h.barycoord?.y ?? 0], [h.face.c, h.barycoord?.z ?? 0]]) n.addScaledVector(new THREE.Vector3().fromBufferAttribute(N, i), k);
    const dir = this.ray.ray.direction; if (n.dot(dir) > 0) n.negate(); n.normalize();
    // Como el generador: orientación media alrededor del punto, para que un surco de la corteza no corte el dibujo.
    const t = this.tool, own = this.marks[this.chosen], around = !t ? 0 : t.kind === 'texto' ? t.letters * 1.4 : t.kind === 'mover' && own ? own.size * 1.4 : t.brush.size * 3;
    if (around > 0) { const sum = n.clone().multiplyScalar(around * around * 0.2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(); for (const m of this.surface) { const P = m.geometry.attributes.position; for (let i = 0; i + 2 < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); d.copy(a).add(b).add(c).divideScalar(3).sub(h.point); if (d.lengthSq() > around * around) continue; b.sub(a); c.sub(a); b.cross(c); if (b.dot(dir) < 0) sum.add(b); } } n.copy(sum).normalize(); }
    return { at: h.point.toArray(), normal: n.toArray() };
  }
  down(e) {
    this.canvas.setPointerCapture(e.pointerId); const t = this.tool; if (t && e.button === 0) {
      const h = this.hit(e); if (!h) return;
      if (t.kind === 'pincel') { this.marks = stroke([...this.marks], t.brush, h.at, h.normal, true); this.drag = 'pincel'; }
      else if (t.kind === 'texto') { const n = addText(this.marks, { ...t.brush, size: t.letters }, t.text, h.at, h.normal, t.turn); if (n !== this.marks) { this.marks = n; this.onpaint?.(n); } }
      else { const i = markAt(this.marks, h.at); if (t.kind === 'borrar') { if (i >= 0) { this.marks = this.marks.filter((_, k) => k !== i); this.onpaint?.(this.marks); } } else { this.chosen = i; this.drag = i >= 0 ? 'mover' : null; this.moved = false; this.onpick?.(i); } }
      this.sketch(); return this.draw();
    }
    this.drag = 'girar'; this.last = [e.clientX, e.clientY];
  }
  move(e) {
    if (this.drag === 'girar') { this.yaw -= (e.clientX - this.last[0]) * 0.01; this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.last[1]) * 0.01, -0.5, 1.45); this.last = [e.clientX, e.clientY]; return this.draw(); }
    if (!this.drag) return; for (const q of e.getCoalescedEvents?.() || [e]) { const h = this.hit(q); if (!h) continue; if (this.drag === 'pincel') this.marks = stroke(this.marks, this.tool.brush, h.at, h.normal, false); else { this.marks = this.marks.map((m, i) => (i === this.chosen ? moveTo(m, h.at, h.normal) : m)); this.moved = true; } }
    this.sketch(); this.draw();
  }
  up() { const d = this.drag; this.drag = null; if (d === 'pincel' || (d === 'mover' && this.moved)) this.onpaint?.(this.marks); }
  // Borrador de lo pintado hasta que el generador devuelve el modelo con la pintura puesta.
  sketch() {
    this.over.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }); this.over.clear(); if (!this.tool && !this.pending) return; const lift = (this.size || 1) * 0.004;
    this.marks.forEach((m, i) => {
      const up = (p) => new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(...m.normal), lift), color = new THREE.Color().setRGB(...m.color, THREE.SRGBColorSpace);
      if ((this.tool?.kind === 'mover' && i === this.chosen) || (m.text && this.pending)) { const [a, b, c, d] = box(m); this.over.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[a, b], [c, b], [c, d], [a, d]].map((q) => up(place(m, q)))), new THREE.LineBasicMaterial({ color: '#ecbe52', depthTest: false }))); }
      if (this.drag === 'pincel' || this.pending) for (const l of m.lines) { const pts = l.map((q) => up(place(m, q))); if (pts.length < 2) pts.push(pts[0].clone().addScalar(m.size * 0.2)); const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.min(300, pts.length * 3), m.size * 0.5, 5); this.over.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color }))); }
    });
  }
}
