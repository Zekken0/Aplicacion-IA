import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { TerrainView } from './terrainView.js';
import { GrassView } from './grassView.js';
import { ObjectsView, objMatrix } from './objectsView.js';
import { CameraRig } from './cameraRig.js';

export const QUALITY = {
  baja: { name: 'Baja', ratio: 0.75, shadow: 0, grass: 45, veg: 150, lod: 0.6 },
  media: { name: 'Media', ratio: 1, shadow: 1024, grass: 80, veg: 300, lod: 1 },
  alta: { name: 'Alta', ratio: 1.5, shadow: 2048, grass: 130, veg: 700, lod: 1.8 },
};

const SKY_FRAG = `varying vec3 vD; uniform vec3 uTop, uLow, uSun; uniform float uGlow;
void main() { vec3 d = normalize(vD); float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uLow, uTop, pow(h, 0.55)); c += vec3(1.0, 0.85, 0.6) * (pow(s, 900.0) * 1.5 + pow(s, 12.0) * 0.18) * uGlow;
  gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
}`;

export class Viewport {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 9000);
    this.terrainView = new TerrainView(); this.grass = new GrassView(); this.objects = new ObjectsView();
    this.sun = new THREE.DirectionalLight('#fff', 2); this.hemi = new THREE.HemisphereLight('#fff', '#666', 1);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.6;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ transparent: true, shininess: 90, specular: '#8899aa', depthWrite: false }));
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uGlow: { value: 1 } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY_FRAG.replace('gl_FragColor = vec4(c, 1.0); #include', 'gl_FragColor = vec4(c, 1.0);\n#include') }));
    this.sky.frustumCulled = false;
    this.ghost = new THREE.Group(); this.overlay = new THREE.Group();
    // Número fijo de luces: cambiarlo obligaría a recompilar los materiales.
    this.lamps = Array.from({ length: 6 }, () => new THREE.PointLight('#ffd9a0', 0, 18));
    this.scene.add(this.sky, this.terrainView.group, this.grass.mesh, this.objects.group, this.water, this.sun, this.sun.target, this.hemi, this.ghost, this.overlay, ...this.lamps);
    this.rig = new CameraRig(this.camera, canvas, { ground: (x, z) => (this.t ? Math.max(this.t.heightAt(x, z), -1e4) : 0), changed: () => { this.moved = true; this.invalidate(); } });
    this.gizmo = new TransformControls(this.camera, canvas); this.pivot = new THREE.Object3D();
    this.scene.add(this.pivot, this.gizmo.getHelper()); this.gizmo.addEventListener('change', () => this.invalidate());
    this.gizmo.size = 0.9;
    this.ray = new THREE.Raycaster(); this.shadowAt = new THREE.Vector3(1e9, 0, 0);
    this.setQuality('media'); this.frames = 0; this.slow = 0; this.onFrame = () => false;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    const loop = (now) => { requestAnimationFrame(loop); this.step(now); };
    requestAnimationFrame(loop);
  }

  // Sin cambios no se dibuja nada: en reposo la GPU queda libre.
  invalidate() { this.need = true; }
  invalidateShadows() { this.renderer.shadowMap.needsUpdate = true; this.need = true; }

  step(now) {
    const gap = now - (this.lastStep || now), dt = Math.min(gap / 1000, 0.1); this.lastStep = now;
    const a = this.rig.tick(dt), b = this.onFrame(dt);
    if (!this.need && !a && !b) { this.streak = 0; return; }
    this.need = false; this.streak = (this.streak || 0) + 1;
    this.adapt(gap, now); this.render();
  }

  // Si el equipo no llega a ~30 fps baja la resolución interna; si sobra, la recupera.
  adapt(gap, now) {
    if (this.streak < 6) return;
    this.avg = (this.avg || gap) * 0.9 + gap * 0.1;
    if (now - (this.lastAdapt || 0) < 700) return;
    const max = this.baseRatio, cur = this.ratio;
    const next = this.avg > 32 ? Math.max(0.5, cur - 0.15) : this.avg < 18 ? Math.min(max, cur + 0.1) : cur;
    if (next !== cur) { this.ratio = next; this.renderer.setPixelRatio(next); this.lastAdapt = now; }
  }

  render() {
    const c = this.camera.position;
    this.sky.position.copy(c);
    this.terrainView.updateLod(c); this.grass.update(c);
    if (this.objects.update(this.rig.active ? c : this.rig.target, this.rig.active ? 0 : this.rig.dist * 1.2)) this.renderer.shadowMap.needsUpdate = true;
    if (this.q.shadow) {
      const f = this.rig.active ? c : this.rig.target, span = THREE.MathUtils.clamp(this.rig.active ? 120 : this.rig.dist * 0.9, 40, 400);
      if (f.distanceTo(this.shadowAt) > span * 0.2 || Math.abs(span / (this.span || 1) - 1) > 0.25) {
        this.shadowAt.copy(f); this.span = span;
        const s = this.sun.shadow.camera; s.left = s.bottom = -span; s.right = s.top = span; s.near = 1; s.far = 2400; s.updateProjectionMatrix();
        this.placeSun(); this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera); this.frames++;
  }
  placeSun() {
    const p = this.shadowAt.x > 1e8 ? this.rig.target : this.shadowAt;
    this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(this.sunDir, 1200); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
  }

  resize() {
    const p = this.canvas.parentElement, w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.need = true;
  }
  setQuality(id) {
    const q = (this.q = QUALITY[id] || QUALITY.media);
    this.baseRatio = this.ratio = q.ratio === 0.75 ? 0.75 : Math.min(devicePixelRatio, q.ratio);
    this.renderer.setPixelRatio(this.ratio);
    this.terrainView.lodScale = q.lod; this.grass.far = q.grass; this.objects.vegFar = q.veg; this.objects.cam.x = 1e9;
    this.renderer.shadowMap.enabled = this.sun.castShadow = q.shadow > 0;
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.shadowAt.set(1e9, 0, 0); this.resize();
  }

  setTerrain(t, grassCfg) { this.t = t; this.terrainView.setTerrain(t); this.grass.t = t; this.grass.setConfig(grassCfg); this.invalidateShadows(); }

  // Panorama HDR de Entorno Studio como fondo; con null vuelve el cielo sencillo.
  async setSky(s) {
    this.scene.background?.dispose?.(); this.scene.background = null; this.skyInfo = null;
    if (s) {
      const url = URL.createObjectURL(new Blob([s.hdr]));
      try {
        const t = await new HDRLoader().setDataType(THREE.FloatType).loadAsync(url), d = t.image.data, w = t.image.width, hz = Math.floor(t.image.height * 0.49), sum = [0, 0, 0]; let mean = 0, n = 0;
        for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) sum[k] += d[(hz * w + i) * 4 + k] / w;
        for (let i = 0; i < (d.length / 2) - 4; i += 52) { mean += Math.min(4, (d[i] + d[i + 1] + d[i + 2]) / 3); n++; }
        t.mapping = THREE.EquirectangularReflectionMapping; this.scene.background = t;
        const k = Math.min(1.5, 0.55 / Math.max(mean / n, 0.02)); this.scene.backgroundIntensity = Math.max(k, 0.35); this.skyInfo = { ...s, horizon: new THREE.Color(...sum.map((v) => Math.min(1, v * this.scene.backgroundIntensity))) };
      } finally { URL.revokeObjectURL(url); }
    }
    this.sky.visible = !this.skyInfo; this.invalidate();
  }

  setEnv(e) {
    const el = THREE.MathUtils.degToRad(e.sunElevation), az = THREE.MathUtils.degToRad(e.sunAzimuth);
    this.sunDir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const day = THREE.MathUtils.smoothstep(e.sunElevation, -4, 28), warm = 1 - THREE.MathUtils.smoothstep(e.sunElevation, 4, 35);
    this.sun.color.set(e.sunColor).lerp(new THREE.Color('#ff9a55'), warm * 0.6); this.sun.intensity = e.sunIntensity * (0.15 + 0.85 * day);
    const top = new THREE.Color(e.skyColor).multiplyScalar(0.08 + 0.92 * day), low = new THREE.Color(e.fogColor).lerp(new THREE.Color('#f0a878'), warm * day * 0.6).multiplyScalar(0.08 + 0.92 * day);
    const u = this.sky.material.uniforms; u.uTop.value.copy(top); u.uLow.value.copy(low); u.uSun.value.copy(this.sunDir); u.uGlow.value = day;
    this.hemi.color.copy(top).lerp(new THREE.Color('#fff').multiplyScalar(0.1 + 0.9 * day), 0.5); this.hemi.groundColor.set('#8a8272'); this.hemi.intensity = e.ambient;
    this.scene.fog = e.fog > 0 ? new THREE.FogExp2(low, e.fog * 0.0001) : null;
    if (this.skyInfo) { // el sol y el horizonte los manda el panorama
      const { dir, color, energy, horizon } = this.skyInfo, k = Math.min(1.2, energy / 2.2);
      this.sunDir.fromArray(dir).normalize(); this.sun.color.setRGB(...color, THREE.SRGBColorSpace); this.sun.intensity = e.sunIntensity * k; this.hemi.color.copy(horizon).lerp(new THREE.Color('#fff'), 0.4); this.hemi.intensity = e.ambient * (0.35 + 0.65 * Math.min(1, k));
      if (this.scene.fog) this.scene.fog.color.copy(horizon);
    }
    this.water.visible = e.water; this.water.position.y = e.waterLevel; this.water.material.color.set(e.waterColor); this.water.material.opacity = e.waterOpacity;
    if (this.t) this.water.scale.set(this.t.size * 10, 1, this.t.size * 10);
    this.placeSun(); this.invalidateShadows();
  }

  updateLamps(objects, assets) {
    const c = this.rig.target, on = [];
    for (const [id, a] of assets) if (a.kind === 'light') for (const o of this.objects.byAsset.get(id) || []) if (!objects.get(o).hidden) on.push(objects.get(o));
    on.sort((a, b) => c.distanceToSquared(new THREE.Vector3(...a.p)) - c.distanceToSquared(new THREE.Vector3(...b.p)));
    this.lamps.forEach((l, i) => { const o = on[i]; l.intensity = o ? 120 * o.s[1] : 0; if (o) { l.position.fromArray(o.p); l.distance = 18 * o.s[1]; } });
  }

  setGhost(parts) {
    this.ghost.clear();
    for (const p of parts || []) this.ghost.add(new THREE.Mesh(p.geometry, p.material));
    this.ghost.visible = false; this.invalidate();
  }

  // Marcos de selección.
  showSelection(ids, objects, assets) {
    this.overlay.children.filter((c) => c.userData.sel).forEach((c) => { this.overlay.remove(c); c.geometry.dispose(); });
    for (const id of [...ids].slice(0, 200)) {
      const o = objects.get(id), b = assets.get(o.asset).box, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x || 0.05, s.y || 0.05, s.z || 0.05).translate(c.x, c.y, c.z)), l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#f0b429', fog: false, depthTest: false }));
      l.userData.sel = id; l.matrixAutoUpdate = false; objMatrix(o, l.matrix); this.overlay.add(l);
    }
    this.invalidate();
  }
  moveSelection(objects) { for (const l of this.overlay.children) if (l.userData.sel) objMatrix(objects.get(l.userData.sel), l.matrix); }

  showPath(curve, points, t) {
    this.overlay.children.filter((c) => c.userData.path).forEach((c) => { this.overlay.remove(c); c.geometry.dispose(); });
    const v = (p, up) => new THREE.Vector3(p[0], t.heightAt(p[0], p[1]) + up, p[1]);
    if (curve.length > 1) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.map((p) => v(p, 0.5))), new THREE.LineBasicMaterial({ color: '#f0b429', depthTest: false, fog: false })); l.userData.path = 1; this.overlay.add(l); }
    if (points.length) { const d = new THREE.Points(new THREE.BufferGeometry().setFromPoints(points.map((p) => v(p, 0.5))), new THREE.PointsMaterial({ color: '#fff', size: 9, sizeAttenuation: false, depthTest: false, fog: false })); d.userData.path = 1; this.overlay.add(d); }
    this.invalidate();
  }

  setBrush(p, radius, soft, color = '#ffffff') {
    const u = this.terrainView.uniforms;
    if (!p) { if (u.uBrush.value.w) { u.uBrush.value.w = 0; this.invalidate(); } return; }
    u.uBrush.value.set(p[0], p[2], radius, 1); u.uSoft.value = Math.max(soft, 0.02); u.uBrushColor.value.set(color); this.invalidate();
  }

  aim(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    return this.ray;
  }
  hitTerrain(e) { const { origin: o, direction: d } = this.aim(e).ray; return this.t.raycast(o.toArray(), d.toArray(), this.terrainView.bounds); }
  hitObject(e) { this.aim(e); return this.objects.pick(this.ray); }

  screenshot() { this.render(); return this.canvas.toDataURL('image/jpeg', 0.9); }
}

// Miniaturas: un segundo renderizador pequeño que se reutiliza.
let small;
export function thumbnail(object, { size = 128, dir = [1, 0.75, 1.2], bg = null } = {}) {
  small ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  small.setPixelRatio(1); small.setSize(size, size, false);
  const s = new THREE.Scene(); s.background = bg && new THREE.Color(bg); s.add(object, new THREE.HemisphereLight('#ffffff', '#77715f', 2));
  const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(2, 3, 1.5); s.add(l);
  const b = new THREE.Box3().setFromObject(object), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 || 1;
  const cam = new THREE.PerspectiveCamera(30, 1, r * 0.05, r * 20); cam.position.copy(c).addScaledVector(new THREE.Vector3(...dir).normalize(), r * 3.9); cam.lookAt(c);
  small.render(s, cam);
  s.remove(object);
  return small.domElement.toDataURL('image/webp', 0.85);
}
export const partsGroup = (parts) => { const g = new THREE.Group(); parts.forEach((p) => g.add(new THREE.Mesh(p.geometry, p.material))); return g; };
