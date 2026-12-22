// Vista 3D: dibuja solo cuando algo cambia, así en reposo no gasta CPU ni GPU.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { buildItem, itemSize, DEF } from './catalog.js';
import { itemMeshes, mergeSolids, floorMaterial, floorTex, onTexture } from './meshes.js';
import { wallSolids, wallLength, floorSolid, collisions, clampToRoom, settle, riders, carry, hang, wallOf, alongWall, THICK } from './room.js';

const V3 = THREE.Vector3;
const OUT = { n: [0, 0, -1], s: [0, 0, 1], o: [-1, 0, 0], e: [1, 0, 0] };

export class Studio {
  constructor(canvas, labels, on) {
    Object.assign(this, { canvas, labels, on, mode: 'room', view: '3d', items: new Map(), sel: null, project: null, snap: true });
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .92;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .55; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(38, 1, .05, 80);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.enableDamping = true; c.dampingFactor = .12; c.maxDistance = 26; c.minDistance = .5; c.maxPolarAngle = 1.52; c.zoomToCursor = true;
    c.addEventListener('change', () => this.invalidate());
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9a98f', .7));
    const s = this.sun = new THREE.DirectionalLight('#fff1dd', 2.6);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.radius = 5;
    this.scene.add(s, s.target);
    this.room = new THREE.Group(); this.stuff = new THREE.Group(); this.helpers = new THREE.Group(); this.scene.add(this.room, this.stuff, this.helpers);
    this.pad = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dfe5e2', roughness: .95 }));
    this.pad.receiveShadow = true; this.scene.add(this.pad);
    this.handle = new THREE.Mesh(new THREE.TorusGeometry(.075, .022, 10, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f0562f' }));
    this.handleHit = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); this.handle.add(this.handleHit);
    this.ray = new THREE.Raycaster(); onTexture(() => this.invalidate());
    // Número fijo de luces: encender una lámpara nunca obliga a recompilar materiales.
    this.lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffd6a0', 0, 5, 2); this.scene.add(l); return l; });
    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    r.setAnimationLoop(null); this.resize();
  }

  invalidate(shadows = false) {
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
    if (!this.raf) this.raf = requestAnimationFrame(() => this.frame());
  }
  frame() {
    this.raf = 0;
    if (this.tween) this.stepTween();
    this.controls.update(); // con inercia: vuelve a pedir fotograma mientras se mueva
    this.cullWalls(); this.renderer.render(this.scene, this.camera); this.placeLabels();
  }
  resize() {
    const e = this.canvas.parentElement, w = e.clientWidth, h = e.clientHeight; if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false);
    const first = !this.sized; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.sized = true;
    if (first && this.project) this.frameView(false); this.invalidate();
  }

  // -------------------------------------------------------------- contenido
  setProject(p, reframe) {
    this.project = p; this.syncRoom();
    const ids = new Set(p.items.map(i => i.id));
    for (const [id, g] of this.items) if (!ids.has(id)) { this.drop(g); this.items.delete(id); }
    for (const it of p.items) this.syncItem(it);
    this.refresh(); if (reframe) this.frameView(false);
  }
  drop(g) { g.traverse(o => o.geometry?.dispose()); g.removeFromParent(); }
  syncItem(it) {
    const key = JSON.stringify([it.type, it.p, it.m, it.img]); let g = this.items.get(it.id);
    if (!g || g.userData.key !== key) {
      if (g) this.drop(g);
      g = new THREE.Group(); g.userData = { key, id: it.id }; g.add(...itemMeshes(buildItem(it), it));
      this.items.set(it.id, g); this.stuff.add(g);
    }
    this.pose(it);
  }
  pose(it) { const g = this.items.get(it.id); if (g) { g.position.set(it.x, it.z, -it.y); g.rotation.y = it.rot * Math.PI / 180; } }
  syncRoom() {
    const r = this.project.room, key = JSON.stringify(r); if (key === this.roomKey) return; this.roomKey = key;
    for (const c of [...this.room.children]) this.drop(c);
    const add = (parent, solids, mat, tex) => { if (!solids.length) return; const m = new THREE.Mesh(mergeSolids(solids, tex), mat); m.receiveShadow = true; parent.add(m); return m; };
    add(this.room, [floorSolid(r)], floorMaterial(r), floorTex(r));
    const paint = new THREE.MeshStandardMaterial({ color: r.wall, roughness: .95 }), wood = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: .45 });
    const glass = new THREE.MeshStandardMaterial({ color: '#bfe0ee', roughness: .05, transparent: true, opacity: .28, depthWrite: false });
    this.ceiling = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f7f6f2', emissive: '#f7f6f2', emissiveIntensity: .35, roughness: 1 })); this.ceiling.position.y = r.h; this.room.add(this.ceiling);
    this.walls = {};
    for (const w of 'nsoe') { const g = this.walls[w] = new THREE.Group(), s = wallSolids(r, w); g.add(this.wallMesh(w, s.holes, paint)); add(g, s.frame, wood); add(g, s.glass, glass); this.room.add(g); }
  }
  /** Muro de una sola pieza con sus huecos: sin juntas a la vista entre tiras. */
  wallMesh(w, holes, mat) {
    const r = this.project.room, L = wallLength(r, w) / 2, e = w === 'n' || w === 's' ? THICK : 0, s = new THREE.Shape().moveTo(-L - e, 0);
    for (const [a, b, z0, z1] of holes) {
      if (z0 === 0) s.lineTo(a, 0).lineTo(a, z1).lineTo(b, z1).lineTo(b, 0); // puerta: muesca en el borde
      else s.holes.push(new THREE.Path().moveTo(a, z0).lineTo(b, z0).lineTo(b, z1).lineTo(a, z1).lineTo(a, z0));
    }
    s.lineTo(L + e, 0).lineTo(L + e, r.h).lineTo(-L - e, r.h);
    const g = new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false });
    if (w === 'n') g.translate(0, 0, -r.d / 2 - THICK); if (w === 's') g.translate(0, 0, r.d / 2);
    if (w === 'e') g.rotateY(Math.PI / 2).translate(r.w / 2, 0, 0); if (w === 'o') g.rotateY(Math.PI / 2).translate(-r.w / 2 - THICK, 0, 0);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
  refresh() {
    const room = this.mode === 'room', it = this.selected(); settle(this.project);
    this.room.visible = room; this.pad.visible = !room;
    for (const [id, g] of this.items) g.visible = room || id === this.sel;
    if (!room && it) { // en el taller la pieza va al centro y de frente
      const g = this.items.get(it.id); g.position.set(0, 0, 0); g.rotation.y = 0; this.pad.scale.setScalar(Math.max(...itemSize(it)) * 1.05 + .3);
    } else this.project.items.forEach(i => this.pose(i));
    const r = this.project.room, S = room ? Math.max(r.w, r.d) * .75 : (it ? Math.max(...itemSize(it)) : 1) * 1.15, k = Math.max(S, 1);
    this.sun.position.set(-k * .9, k * 2, k * 1.15); const sc = this.sun.shadow.camera;
    Object.assign(sc, { left: -k * 1.15, right: k * 1.15, top: k * 1.15, bottom: -k * 1.15, near: .1, far: k * 5 }); sc.updateProjectionMatrix();
    this.bad = room ? collisions(this.project.items) : new Set();
    const lit = room ? this.project.items.filter(i => DEF[i.type].light) : it && DEF[it.type].light ? [{ ...it, x: 0, y: 0, z: 0 }] : [];
    this.lamps.forEach((l, i) => { const q = lit[i]; l.intensity = q ? 1.9 : 0; if (q) l.position.set(q.x, q.z + DEF[q.type].light(q.p), -q.y); });
    this.drawHelpers(); this.invalidate(true); this.on.status(this.bad);
  }
  selected() { return this.project?.items.find(i => i.id === this.sel); }
  select(id) { this.sel = id; this.refresh(); }
  setMode(m) { this.mode = m; if (m === 'item') this.view = '3d'; this.refresh(); this.frameView(true); }

  drawHelpers() {
    this.handle.removeFromParent();
    for (const c of [...this.helpers.children]) this.drop(c);
    this.tags = []; const it = this.selected();
    const line = (pts, color) => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p => new V3(...p))), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })); l.renderOrder = 9; return l; };
    const foot = (i, color) => { const [w, d] = itemSize(i), a = w / 2 + .03, b = d / 2 + .03, y = .02, P = [[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]]; const l = line([P[0], P[1], P[1], P[2], P[2], P[3], P[3], P[0]], color); l.position.set(i.x, i.z, -i.y); l.rotation.y = i.rot * Math.PI / 180; return l; };
    if (this.mode === 'room') {
      for (const i of this.project.items) if (this.bad.has(i.id)) this.helpers.add(foot(i, '#d3222a'));
      if (it) {
        const l = foot(it, this.bad.has(it.id) ? '#d3222a' : '#f0562f'); this.helpers.add(l);
        if (DEF[it.type].mount === 'pared') return this.labels.replaceChildren();
        this.handle.position.set(0, .03, itemSize(it)[1] / 2 + .26); this.handle.rotation.set(0, 0, 0); l.add(this.handle);
      }
    } else if (it) {
      const [w, d, h] = itemSize(it), a = w / 2, b = d / 2, g = .1, t = .03, c = '#0d2f36', cm = v => `${(v * 100).toFixed(v < .1 ? 1 : 0)} cm`;
      this.helpers.add(line([[-a, .01, b + g], [a, .01, b + g], [-a, .01, b + g - t], [-a, .01, b + g + t], [a, .01, b + g - t], [a, .01, b + g + t],
        [a + g, .01, b], [a + g, .01, -b], [a + g - t, .01, b], [a + g + t, .01, b], [a + g - t, .01, -b], [a + g + t, .01, -b],
        [-a - g, 0, b], [-a - g, h, b], [-a - g - t, 0, b], [-a - g + t, 0, b], [-a - g - t, h, b], [-a - g + t, h, b]], c));
      this.tags = [[cm(w), new V3(0, .01, b + g)], [cm(d), new V3(a + g, .01, 0)], [cm(h), new V3(-a - g, h / 2, b)]];
    }
    this.labels.replaceChildren(...this.tags.map(([s]) => Object.assign(document.createElement('span'), { textContent: s })));
  }
  placeLabels() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, q = new V3();
    this.tags?.forEach(([, p], i) => { q.copy(p).project(this.camera); this.labels.children[i].style.transform = `translate(-50%,-50%) translate(${(q.x + 1) / 2 * w}px,${(1 - q.y) / 2 * h}px)`; });
  }
  /** Oculta las paredes que quedan entre la cámara y la habitación. */
  hiddenWalls() {
    const r = this.project.room, p = this.camera.position;
    return ['n', 's', 'o', 'e'].filter(w => { const [x, , z] = OUT[w]; return x * p.x + z * p.z > (x ? r.w : r.d) / 2; });
  }
  cullWalls() { if (this.mode !== 'room' || !this.walls) return; const h = this.hiddenWalls(), top = this.view === 'top'; this.ceiling.visible = !h.length && this.camera.position.y < this.project.room.h; for (const w in this.walls) this.walls[w].visible = top || !h.includes(w); for (const i of this.project.items) if (DEF[i.type].mount === 'pared') { const g = this.items.get(i.id); if (g) g.visible = top || !h.includes(wallOf(i)); } }

  // -------------------------------------------------------------- cámara
  frameView(anim = true, view = this.view) {
    this.view = view; this.controls.maxPolarAngle = view === 'in' ? 2.2 : 1.52; const r = this.project.room;
    if (this.mode === 'room' && view === 'in') return this.go(new V3(r.w / 2 - .25, 1.5, r.d / 2 - .25), new V3(-r.w * .12, 1, -r.d * .22), 62, anim);
    const it = this.mode === 'item' && this.selected(), top = !it && view === 'top';
    const [w, d, h] = it ? itemSize(it).map((v, i) => i < 2 ? v + .3 : v) : [r.w + .3, r.d + .3, r.h];
    const look = new V3(0, top ? 0 : h * (it ? .47 : .3), 0), dir = (it ? new V3(-.62, .5, 1) : top ? new V3(0, 1, .0001) : new V3(.62, .78, 1)).normalize();
    // Distancia mínima a la que caben las ocho esquinas en el encuadre
    const right = new V3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right), t = Math.tan(19 * Math.PI / 180), q = new V3(); let dist = 0;
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) for (const y of [0, h]) {
      q.set(x, y, z).sub(look); dist = Math.max(dist, q.dot(dir) + 1.1 * Math.max(Math.abs(q.dot(up)) / t, Math.abs(q.dot(right)) / (t * this.camera.aspect)));
    }
    this.go(look.clone().addScaledVector(dir, dist), look, 38, anim);
  }
  go(at, look, fov, anim) {
    const cam = this.camera, c = this.controls;
    if (!anim || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(at); c.target.copy(look); cam.fov = fov; cam.updateProjectionMatrix(); this.tween = null; }
    else this.tween = { t: performance.now(), a: cam.position.clone(), b: at, c: c.target.clone(), d: look, f: cam.fov, g: fov };
    this.invalidate();
  }
  stepTween() {
    const w = this.tween, k = Math.min(1, (performance.now() - w.t) / 380), e = 1 - (1 - k) ** 3;
    this.camera.position.lerpVectors(w.a, w.b, e); this.controls.target.lerpVectors(w.c, w.d, e); this.camera.fov = w.f + (w.g - w.f) * e; this.camera.updateProjectionMatrix();
    if (k >= 1) this.tween = null; else this.invalidate();
  }
  /** Cámara en coordenadas de bob, para que el render salga con el mismo encuadre. */
  bobCamera() {
    const p = this.camera.position, t = this.controls.target, r = this.project.room;
    const inside = Math.abs(p.x) < r.w / 2 && Math.abs(p.z) < r.d / 2 && p.y < r.h;
    return { at: [p.x, -p.z, p.y], look: [t.x, -t.z, t.y], fov: this.camera.fov, inside, hide: this.view === 'top' ? [] : this.hiddenWalls() };
  }

  // -------------------------------------------------------------- ratón y táctil
  aim(e) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera); }
  pick(e) {
    this.aim(e);
    if (this.handle.parent && this.mode === 'room' && this.ray.intersectObject(this.handleHit)[0]) return { rotate: true, id: this.sel, point: this.handle.getWorldPosition(new V3()) };
    const objs = [...this.items.values()].filter(g => g.visible).flatMap(g => g.children.filter(c => c.isMesh)), h = this.ray.intersectObjects(objs, false)[0];
    return h && { id: h.object.parent.userData.id, point: h.point };
  }
  bindPointer() {
    const host = this.canvas; let drag = null, down = null; const plane = new THREE.Plane(), hit = new V3();
    host.parentElement.addEventListener('pointerdown', e => {
      if (e.target !== host || e.button) return; this.tween = null;
      if (down) { drag = null; this.controls.enabled = true; return; } // segundo dedo: cámara
      const h = this.pick(e); down = { x: e.clientX, y: e.clientY, id: h?.id ?? null };
      if (!h || this.mode !== 'room') return;
      this.controls.enabled = false; if (h.id !== this.sel) this.on.select(h.id);
      const it = this.selected(); plane.set(new V3(0, 1, 0), -h.point.y);
      const wall = DEF[it.type].mount === 'pared' && wallOf(it);
      drag = { it, wall, gu: wall && alongWall({ x: h.point.x, y: -h.point.z }, wall) - alongWall(it), gz: h.point.y - it.z, riders: riders(it, this.project.items), rotate: h.rotate, dx: h.point.x - it.x, dy: -h.point.z - it.y, moved: false }; host.setPointerCapture(e.pointerId);
    }, true);
    host.addEventListener('pointermove', e => {
      if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) { const h = this.pick(e); host.style.cursor = this.mode === 'room' && h ? 'grab' : ''; } return; }
      if (!drag.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
      this.aim(e); if (drag.wall) return this.slide(drag, e, hit); if (!this.ray.ray.intersectPlane(plane, hit)) return;
      drag.moved = true; host.style.cursor = 'grabbing'; const it = drag.it, free = e.shiftKey || !this.snap;
      if (drag.rotate) { const a = Math.atan2(-hit.z - it.y, hit.x - it.x) * 180 / Math.PI + 90, s = free ? 1 : 15; it.rot = ((Math.round(a / s) * s) % 360 + 360) % 360; clampToRoom(it, this.project.room); }
      else { const g = free ? .001 : .05; it.x = Math.round((hit.x - drag.dx) / g) * g; it.y = Math.round((-hit.z - drag.dy) / g) * g; clampToRoom(it, this.project.room, free ? 0 : .12); }
      carry(it, drag.riders); this.refresh(); this.on.moving(it);
    });
    const end = e => {
      if (!down) return; const click = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4, moved = drag?.moved, id = down.id; drag = down = null; this.controls.enabled = true; host.style.cursor = '';
      if (moved) this.on.commit(); else if (click && this.mode === 'room' && id === null && e.type === 'pointerup') this.on.select(null);
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    host.addEventListener('dblclick', e => { if (this.mode === 'room' && this.pick(e)?.id) this.on.open(); });
  }

  /** Arrastra un objeto colgado por las paredes visibles. */
  slide(drag, e, hit) {
    const r = this.project.room, hidden = this.view === 'top' ? [] : this.hiddenWalls(), it = drag.it; let best = null;
    for (const w of ['n', 's', 'o', 'e']) {
      if (hidden.includes(w)) continue; const [x, , z] = OUT[w], half = (x ? r.w : r.d) / 2;
      if (!this.ray.ray.intersectPlane(new THREE.Plane(new V3(-x, 0, -z), half), hit)) continue;
      const u = x ? -hit.z : hit.x, L = (x ? r.d : r.w) / 2, out = Math.max(0, Math.abs(u) - L) + Math.max(0, -hit.y, hit.y - r.h), t = hit.distanceTo(this.camera.position) + out * 100;
      if (!best || t < best.t) best = { t, w, u, y: hit.y };
    }
    if (!best) return; const g = e.shiftKey || !this.snap ? .001 : .05, q = v => Math.round(v / g) * g;
    drag.moved = true; if (best.w !== wallOf(it)) drag.gu = 0; it.z = q(best.y - drag.gz); hang(it, r, best.w, q(best.u - drag.gu)); this.refresh(); this.on.moving(it);
  }

  // -------------------------------------------------------------- imágenes
  /** Pone sobre el fondo del estudio un render con transparencia. */
  async onStage(blob) {
    const img = await createImageBitmap(blob), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = img.width; c.height = img.height;
    const q = g.createRadialGradient(c.width / 2, c.height * .38, 0, c.width / 2, c.height * .38, Math.max(c.width, c.height) * .6); q.addColorStop(0, '#7fa9aa'); q.addColorStop(1, '#4f7f84');
    g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0); return new Promise(r => c.toBlob(r, 'image/png'));
  }
  async snapshot() {
    const h = this.helpers.visible; this.helpers.visible = false; this.cullWalls(); this.renderer.render(this.scene, this.camera);
    const b = new Promise(r => this.canvas.toBlob(r, 'image/png')); this.helpers.visible = h; this.invalidate(); return this.onStage(await b);
  }
  /** Miniaturas del catálogo con el mismo motor, una sola vez al arrancar. */
  thumbnails(items, size = 176) {
    const old = this.renderer.getPixelRatio(), dim = this.renderer.getSize(new THREE.Vector2()), cam = new THREE.PerspectiveCamera(26, 1, .1, 40), out = [];
    const vis = [this.room, this.stuff, this.helpers, this.pad].map(o => [o, o.visible]); vis.forEach(([o]) => o.visible = false);
    this.renderer.setPixelRatio(1); this.renderer.setSize(size, size, false);
    for (const it of items) {
      const g = new THREE.Group(); g.add(...itemMeshes(buildItem(it), it)); this.scene.add(g);
      const [w, d, h] = itemSize(it), R = Math.hypot(w, d, h) / 2, dist = R / Math.sin(13 * Math.PI / 180) * .93; cam.position.set(-.6, .5, 1).normalize().multiplyScalar(dist).add(new V3(0, h / 2, 0)); cam.lookAt(0, h / 2, 0);
      this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, cam); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(this.canvas, 0, 0); out.push(c); this.drop(g);
    }
    vis.forEach(([o, v]) => o.visible = v); this.renderer.setPixelRatio(old); this.renderer.setSize(dim.x, dim.y, false); return out;
  }
}
