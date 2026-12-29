import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { TerrainView } from './terrainView.js';
import { GrassView } from './grassView.js';
import { ObjectsView, objMatrix } from './objectsView.js';
import { SkyView } from './skyView.js';
import { LiveSky } from './liveSky.js';
import { ClimateView } from './climateView.js';
import { WaterView } from './waterView.js';
import { UnderwaterView } from './underwaterView.js';
import { waveHeight } from '../core/waves.js';
import { HorizonView } from './horizonView.js';
import { SurroundView } from './surroundView.js';
import { PostView } from './postView.js';
import { WeatherView } from './weatherView.js';
import { EmittersView } from './emittersView.js';
import { blendZones, weightAt, zonesNeedPost, localEffect, flicker, LIGHT } from '../core/zones.js';
import { surface, connect } from './surfaceFx.js';
import { hits, moves, needsPost, windVector } from '../core/effects.js';
import { CameraRig } from './cameraRig.js';

export const QUALITY = {
  baja: { name: 'Baja', ratio: 0.75, shadow: 0, grass: 32, veg: 220, detail: 0.7, lod: 0.6, water: 14, still: true },
  media: { name: 'Media', ratio: 1, shadow: 1024, grass: 56, veg: 500, detail: 1, lod: 1, water: 40 },
  alta: { name: 'Alta', ratio: 1.5, shadow: 2048, grass: 96, veg: 1100, detail: 1.6, lod: 1.8, water: 70 },
};

export class Viewport {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 9000);
    this.terrainView = new TerrainView(); this.objects = new ObjectsView();
    this.sun = new THREE.DirectionalLight('#fff', 2); this.hemi = new THREE.HemisphereLight('#fff', '#666', 1);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.6;
    this.sky = new SkyView(); this.water = new WaterView(this.sky); connect(this.sky.uniforms, { sol_dir: this.water.uniforms.sol_dir, sol_luz: this.water.uniforms.sol_luz }); this.weather = new WeatherView(); this.live = new LiveSky(this.renderer); this.climate = new ClimateView(); this.ground = [0, 0, 0]; this.fire = new EmittersView(); this.fx = null; this.zones = []; this.weights = new Map(); this.lights = []; this.grass = new GrassView(this.water.uniforms); this.under = new UnderwaterView(this.water); this.waterAt = () => null; /* agua en un punto: { level, values } */ this.horizon = new HorizonView(); this.around = new SurroundView(this.terrainView); this.sunDir = new THREE.Vector3(0, 1, 0);
    this.ghost = new THREE.Group(); this.overlay = new THREE.Group();
    // Número fijo de luces: cambiarlo obligaría a recompilar los materiales.
    this.lamps = Array.from({ length: 8 }, () => new THREE.PointLight('#ffd9a0', 0, 18));
    this.scene.add(this.sky.mesh, this.horizon.group, this.around.group, this.terrainView.group, this.grass.mesh, this.objects.group, this.water.mesh, this.water.drops, this.weather.group, this.climate.group, this.fire.mesh, this.sun, this.sun.target, this.hemi, this.ghost, this.overlay, ...this.lamps);
    const self = this;
    this.rig = new CameraRig(this.camera, canvas, { world: { ground: (x, z) => (this.t ? this.t.heightAt(x, z) : 0), water: (x, z) => this.waterSurface(x, z), solid: (x, z, feet) => (this.solids ? this.solids.push(x, z, feet) : [x, z]), get limit() { return self.t ? self.t.size / 2 : 100; } }, changed: () => { this.moved = true; this.invalidate(); } });
    this.gizmo = new TransformControls(this.camera, canvas); this.pivot = new THREE.Object3D();
    this.helper = this.gizmo.getHelper(); this.scene.add(this.pivot, this.helper); this.gizmo.addEventListener('change', () => this.invalidate());
    this.gizmo.size = 0.9;
    this.ray = new THREE.Raycaster(); this.shadowAt = new THREE.Vector3(1e9, 0, 0);
    this.setQuality('media'); this.frames = 0; this.slow = 0; this.onFrame = () => false;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.lastInput = performance.now();
    for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(e, () => { this.lastInput = performance.now(); }, { passive: true, capture: true });
    const loop = (now) => { requestAnimationFrame(loop); this.step(now); };
    requestAnimationFrame(loop);
  }

  // Sin cambios no se dibuja nada: en reposo la GPU queda libre.
  invalidate() { this.need = true; }
  invalidateShadows() { this.renderer.shadowMap.needsUpdate = true; this.need = true; }

  step(now) {
    const gap = now - (this.lastStep || now), dt = Math.min(gap / 1000, 0.1); this.lastStep = now;
    // El agua se mueve a 20 imágenes por segundo y se para si nadie toca la app: así no gasta GPU.
    this.water.uniforms.uT.value += dt;
    // En equipos justos, si el agua sola no baja de 60 ms por imagen, se queda quieta en reposo.
    if (this.onlyWater) this.heavy = gap > 60 ? (this.heavy || 0) + 1 : Math.max(0, (this.heavy || 0) - 1);
    this.onlyWater = false;
    if (this.rig.walking || this.wet) this.lastInput = now;
    if (this.hasWater && (this.heavy || 0) < 4 && (!this.q.still || this.wet) && document.hasFocus() && now - this.lastInput < 8000 && now - (this.lastWater || 0) > 48) { this.lastWater = now; this.onlyWater = !this.need; this.need = true; }
    // Lluvia, viento o nubes: hasta 30 imágenes por segundo, y se paran igual que el agua.
    if (this.fxMoves && (this.heavy || 0) < 4 && document.hasFocus() && now - this.lastInput < 8000 && now - (this.lastFx || 0) > 32) { this.lastFx = now; this.onlyWater = !this.need; this.need = true; }
    this.fxTime = (this.fxTime || 0) + dt;
    if (this.live.step(now, dt, document.hasFocus() && now - this.lastInput < 60000)) { this.sky.refresh(); this.need = true; }
    if (this.storm(dt, document.hasFocus() && now - this.lastInput < 60000)) this.need = true;
    const a = this.rig.tick(dt), b = this.onFrame(dt);
    if (!this.need && !a && !b) { this.streak = 0; return; }
    if (this.fxMoves) this.advance(Math.min((now - (this.lastDraw || now)) / 1000, 0.1)); this.lastDraw = now;
    if (this.zones.length && (this.need || a)) { if (this.blend(dt)) this.settling = true; else this.settling = false; }
    this.need = !!this.settling; this.streak = (this.streak || 0) + 1;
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
    this.sky.mesh.position.copy(c); this.sky.uniforms.uOjoNubes.value.copy(c); for (const m of this.weather.group.children) m.material.uniforms.uOjo.value.copy(c); this.climate.place(c, this.pixel); this.water.update(c);
    this.terrainView.updateLod(c); this.grass.update(c);
    if (this.objects.update(c, this.rig.active ? c : this.rig.target, this.rig.active ? 0 : this.rig.dist * 1.2)) this.renderer.shadowMap.needsUpdate = true;
    if (this.q.shadow) {
      const f = this.rig.active ? c : this.rig.target, span = THREE.MathUtils.clamp(this.rig.active ? 120 : this.rig.dist * 0.9, 40, 400) * (this.fx?.shadows.distancia ?? 1);
      if (f.distanceTo(this.shadowAt) > span * 0.2 || Math.abs(span / (this.span || 1) - 1) > 0.25) {
        this.shadowAt.copy(f); this.span = span;
        const s = this.sun.shadow.camera; s.left = s.bottom = -span; s.right = s.top = span; s.near = 1; s.far = 2400; s.updateProjectionMatrix();
        this.placeSun(); this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.placeLamps(); for (const m of this.objects.group.children) if (m.userData.volume) m.visible = m.count > 0 && !this.rig.walking;
    const level = this.waterSurface(c.x, c.z);
    this.wet = level !== null && c.y < level + 0.2;
    this.weather.group.visible = this.climate.group.visible = !this.wet; // bajo el agua no llueve
    const R = this.renderer, draw = (out) => { if (this.wet) { const w = this.waterAt(c.x, c.z); return this.under.render(R, this.scene, this.camera, w.level, w.values, out); } R.setRenderTarget(out); R.render(this.scene, this.camera); return null; };
    if (!this.post) draw(null);
    else {
      // Los marcos y flechas de edición van encima, sin efectos.
      this.overlay.visible = this.helper.visible = false; const again = this.post.render(R, this.camera, this.fx, this.look, this.fxTime || 0, this.q.ratio > 1 ? 4 : this.q.ratio === 1 ? 2 : 0, draw); this.overlay.visible = this.helper.visible = true;
      R.setRenderTarget(null); R.autoClear = false; R.render(this.overlay, this.camera); if (this.gizmo.object) R.render(this.helper, this.camera); R.autoClear = true; if (again) this.need = true;
    }
    this.frames++;
  }
  // ---------- zonas de ambiente ----------
  setZones(list) {
    this.zones = [...list].sort((a, b) => b.s[0] * b.s[1] * b.s[2] - a.s[0] * a.s[1] * a.s[2]); surface.uFxNum.value = Math.min(8, this.zones.length); const c = new THREE.Color(), M = new THREE.Matrix4(); // la más pequeña manda
    this.zones.slice(-8).forEach((o, i) => {
      const sun = localEffect(o.amb, 'directional'), amb = localEffect(o.amb, 'ambient'), k = amb ? (amb.on ? 1.6 * amb.fuerza : 0) : 0, up = new THREE.Vector3(0, o.s[1] / 2, 0).applyQuaternion(new THREE.Quaternion(...o.q)).add(new THREE.Vector3(...o.p));
      surface.uFxZM.value[i].copy(M.compose(up, new THREE.Quaternion(...o.q), new THREE.Vector3(1, 1, 1)).invert()); surface.uFxZS.value[i].set(...o.s.map((v) => Math.abs(v) / 2)); surface.uFxZP.value[i].set(sun ? (sun.on ? sun.fuerza : 0) : 1, amb ? 1 : 0, o.amb.clima ? 1 : 0, THREE.MathUtils.clamp(o.amb.transicion * 0.4, 0.15, 8));
      if (amb) { c.set(amb.color); surface.uFxZC.value[i].set(c.r * k, c.g * k, c.b * k); c.set(amb.suelo); surface.uFxZG.value[i].set(c.r * k, c.g * k, c.b * k); }
    });
    for (const id of [...this.weights.keys()]) if (!this.zones.some((o) => o.id === id)) this.weights.delete(id);
    this.blend(0, true); this.invalidate();
  }
  // Peso de cada zona según dónde está la cámara. Sigue al jugador con un poco de retraso, como el ojo.
  blend(dt, force = false) {
    const c = this.camera.position; let change = force, moving = false;
    const list = this.zones.map((o) => { const goal = weightAt(o, c.x, c.y, c.z), old = this.weights.get(o.id) ?? goal, k = force || Math.abs(goal - old) < 0.004 ? goal : old + (goal - old) * (1 - Math.exp(-dt * 3)); if (k !== old) change = true; if (k !== goal) moving = true; this.weights.set(o.id, k); return { amb: o.amb, k }; });
    if (change && this.fxBase && this.look) this.mix(list); return moving;
  }
  mix(list = this.zones.map((o) => ({ amb: o.amb, k: this.weights.get(o.id) || 0 }))) {
    const L = this.look, f = blendZones({ ...this.fxBase, fog: { on: true, cantidad: L.fog * 1e4, color: `#${L.haze.getHexString()}` } }, list), u = this.water.uniforms; this.fx = f; const d = f.fog.on ? f.fog.cantidad * 1e-4 : 0;
    if (d > 0) { this.scene.fog ||= new THREE.FogExp2(); this.scene.fog.color.set(f.fog.color); this.scene.fog.density = d; } else this.scene.fog = null; u.uNiebla.value.set(f.fog.color); u.uDensidad.value = d;
    if (needsPost(this.fxBase) || zonesNeedPost(this.zones)) this.post ||= new PostView(); else { this.post?.free(); this.post = null; }
    this.weather.set(f, windVector(f), Math.min(1, 0.35 + L.power * 0.25)); this.fire.uniforms.uAire.value.set(...windVector(f)); this.fxMoves = moves(f) || this.climate.on || this.fire.mesh.visible || this.lights.some((l) => l.parpadeo > 0);
  }
  // Luces y efectos pegados a los objetos, además de las zonas.
  updateExtras(objects, assets) {
    const fire = []; this.lights = []; const zones = [], M = new THREE.Matrix4();
    for (const [id, a] of assets) for (const oid of this.objects.byAsset.get(id) || []) {
      const o = objects.get(oid); if (!o || o.hidden) continue; if (a.kind === 'volume' && o.amb) { zones.push(o); continue; } const light = a.kind === 'light' ? { ...LIGHT, ...o.luz } : o.luz && { ...LIGHT, ...o.luz };
      if (light?.on) { const p = new THREE.Vector3(0, light.altura, 0).applyMatrix4(M.compose(new THREE.Vector3(...o.p), new THREE.Quaternion(...o.q), new THREE.Vector3(1, 1, 1))), k = a.kind === 'light' ? o.s[1] : 1; this.lights.push({ p, color: light.color, fuerza: 120 * light.fuerza * k, alcance: light.alcance * k, parpadeo: light.parpadeo, seed: this.lights.length * 7.3 }); }
      if (o.efecto && o.efecto.tipo !== 'nada') fire.push({ p: [o.p[0], o.p[1] + o.efecto.altura, o.p[2]], tipo: o.efecto.tipo, tamano: o.efecto.tamano, color: o.efecto.color });
    }
    this.fire.set(fire); this.lampAt = null; this.setZones(zones); this.placeLamps(); if (this.fxBase && this.look) this.mix();
  }
  // Se encienden las ocho luces más cercanas a donde se mira.
  placeLamps() {
    const c = this.rig.active ? this.camera.position : this.rig.target; if (this.lampAt && this.lampAt.distanceToSquared(c) < 9) return; this.lampAt = c.clone();
    const near = [...this.lights].sort((a, b) => c.distanceToSquared(a.p) - c.distanceToSquared(b.p)); this.lamps.forEach((l, i) => { const o = near[i]; l.userData.o = o; l.intensity = o ? o.fuerza : 0; if (o) { l.position.copy(o.p); l.distance = o.alcance; l.color.set(o.color); } });
  }
  advance(dt) {
    this.fire.uniforms.uT.value += dt; for (const l of this.lamps) { const o = l.userData.o; if (o?.parpadeo > 0) l.intensity = o.fuerza * flicker(this.fxTime || 0, o.seed, o.parpadeo); }
    const f = this.fx, u = this.sky.uniforms.uNubes2.value, [x, z] = windVector(f), k = f.clouds.velocidad * dt * 6; surface.uFxT.value += dt;
    u.x -= (f.wind.on ? x * 3 + 0.4 : 1) * k; u.y -= (f.wind.on ? z * 3 : 0.5) * k; this.weather.update(dt, this.camera.position); this.climate.update(dt, this.camera.position, this.pixel);
  }
  // Reparte los valores de Environment Settings por la escena.
  setEffects(f) {
    this.fxBase = this.fx = f; const [x, z] = windVector(f), c = new THREE.Color(), U = this.sky.uniforms;
    this.wetGround(); surface.uFxViento.value.set(x, z, 0, f.wind.rachas); surface.uFxLuz.value.set(f.pbr.on ? f.pbr.brillo : 0, Math.max(f.reflections.on ? f.reflections.fuerza : 0, (f.rain.on && f.rain.mojado + f.rain.charcos > 0) || this.ground[0] + this.ground[2] > 0 ? 0.6 : 0), 0, 0);
    for (const [k, v] of [['suelo', surface.uFxSuelo], ['objetos', surface.uFxObjeto]]) v.value.set(hits(f.roughness, k) ? f.roughness.valor : -1, hits(f.metallic, k) ? f.metallic.valor : -1, hits(f.normal, k) ? f.normal.fuerza : 0, 0);
    c.set(f.sky.tinte); U.uCieloTono.value.set(c.r * f.sky.brillo, c.g * f.sky.brillo, c.b * f.sky.brillo, f.sky.saturacion); this.sky.plain = !f.sky.on;
    U.uNubes.value.set(f.clouds.on ? f.clouds.cantidad : 0, f.clouds.altura, f.clouds.tamano, f.clouds.opacidad); U.uNubes2.value.z = f.clouds.sombra;
    if (this.look) this.mix();
    this.setShadows(); this.shadowAt.set(1e9, 0, 0); this.invalidateShadows();
  }
  // Rayos del clima: caen solos, iluminan la escena un instante y avisan para que suene el trueno.
  storm(dt, awake) {
    const c = this.climate.clima, B = (this.bolt ||= { t: 1e9, next: 2 }), u = this.sky.uniforms.uRayo.value; B.t += dt; if (!c) { if (u.x) { u.x = 0; this.hemi.intensity = this.look?.ambient ?? 1; return true; } return false; }
    if (awake && c.rayos_activos && c.intensidad > 0 && (B.next -= dt * c.intensidad) <= 0) { this.strike(); B.next = (60 / c.rayos_por_minuto) * (0.4 + Math.random() * 1.2); }
    const long = c.rayos_duracion, t = B.t / long, k = t > 2 ? 0 : Math.max(Math.exp(-t * 5), t > 0.45 ? 0.7 * Math.exp(-(t - 0.45) * 5) : 0) * c.rayos_energia; if (!k && !u.x) return false; // dos pulsos: el rayo y su réplica
    u.x = k * (this.skyGain || 1); this.hemi.intensity = (this.look?.ambient ?? 1) + k * 0.28; return true;
  }
  strike(az = Math.random() * 6.2832, seed = Math.floor(Math.random() * 200)) { const c = this.climate.clima, u = this.sky.uniforms; if (!c) return; (this.bolt ||= { next: 2 }).t = 0; u.uRayo.value.set(0, az, seed, 0); u.uRayoColor.value.setRGB(...c.rayos_color.slice(1), THREE.SRGBColorSpace); this.onThunder?.(); this.invalidate(); }
  get pixel() { return (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / Math.max(1, this.canvas.height); } // lo que mide un píxel a un metro
  // Suelo mojado, nieve y charcos: lo que pidan el clima del cielo o los efectos, lo mayor de los dos.
  wetGround() { const f = this.fxBase, g = this.ground; if (f) surface.uFxClima.value.set(Math.max(g[0], f.rain.on ? f.rain.mojado : 0), Math.max(g[1], f.snow.on ? f.snow.cuajada : 0), Math.max(g[2], f.rain.on ? f.rain.charcos : 0), 0); }
  setClimate(eff, look, gain) {
    this.skyGain = gain; const c = eff?.clima, k = c?.intensidad || 0; this.climate.set(eff, [look.sun.r, look.sun.g, look.sun.b].map((x) => (x * look.power) / Math.PI), gain); this.ground = c ? [c.humedad * k, c.nieve_suelo * k, c.charcos * k] : [0, 0, 0];
    if (this.fxBase) this.setEffects(this.fxBase); if (c) this.climate.update(0, this.camera.position, this.pixel); this.invalidate();
  }
  setShadows() { const f = this.fx?.shadows, s = this.sun.shadow; this.renderer.shadowMap.enabled = this.sun.castShadow = this.q.shadow > 0 && f?.on !== false; s.intensity = f?.fuerza ?? 1; s.radius = f?.suavidad ?? 1; }
  // Altura del agua con su ola en un punto, o null si ahí no hay.
  waterSurface(x, z) { const w = this.waterAt(x, z); return w && w.values ? w.level + waveHeight(w.values, x, z, this.water.uniforms.uT.value) : null; }
  placeSun() {
    const p = this.shadowAt.x > 1e8 ? this.rig.target : this.shadowAt;
    this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(this.sunDir, 1200); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
  }

  resize() {
    const p = this.canvas.parentElement, w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.need = true;
  }
  setQuality(id) {
    const q = (this.q = QUALITY[id] || QUALITY.media); this.live.setQuality(QUALITY[id] ? id : 'media');
    this.baseRatio = this.ratio = q.ratio === 0.75 ? 0.75 : Math.min(devicePixelRatio, q.ratio);
    this.renderer.setPixelRatio(this.ratio);
    this.terrainView.lodScale = q.lod; this.grass.far = q.grass; this.grass.reset(); this.objects.vegFar = q.veg; this.objects.detail = q.detail; this.objects.cam.x = 1e9; this.water.uniforms.lod_distance.value = q.water;
    this.setShadows();
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.shadowAt.set(1e9, 0, 0); this.resize();
  }

  setTerrain(t, grassCfg) { this.t = t; this.terrainView.setTerrain(t); this.grass.setTerrain(t, grassCfg); this.water.setTerrain(t); this.invalidateShadows(); }

  // `look` es el aspecto ya calculado de un momento del día, o la mezcla de dos.
  setLook(look, a, b = null, mix = 0) {
    this.look = look; this.sunDir.copy(look.dir); this.sun.color.copy(look.sun); this.sun.intensity = look.power;
    this.hemi.color.copy(look.up); this.hemi.groundColor.copy(look.down); this.hemi.intensity = look.ambient;
    if (look.fog > 0) { this.scene.fog ||= new THREE.FogExp2(); this.scene.fog.color.copy(look.haze); this.scene.fog.density = look.fog; } else this.scene.fog = null;
    this.sky.uniforms.uAbajo.value.copy(look.haze); this.sky.set(a, b, mix);
    const u = this.water.uniforms, l = (c, k, out) => out.set(c.r * k, c.g * k, c.b * k);
    u.sol_dir.value.copy(look.dir); l(look.sun, look.power / Math.PI, u.sol_luz.value); l(look.up, look.ambient / Math.PI, u.ambiente.value); u.uNiebla.value.copy(look.haze); u.uDensidad.value = look.fog;
    if (this.fxBase) { const f = this.fxBase, day = Math.min(1, look.power / Math.PI * 0.75 + 0.25); this.sky.uniforms.uNubeColor.value.set(f.clouds.color).multiply(look.sun.clone().lerp(new THREE.Color('#fff'), 0.4)).multiplyScalar(day); }
    if (this.fxBase) this.mix();
    this.placeSun(); this.invalidate();
  }
  setWater(on, level, style) { this.water.mesh.visible = on; this.water.uniforms.uNivel.value = level; if (style) this.water.setStyle(style, this.q.water); this.invalidate(); }
  get hasWater() { return this.water.mesh.visible || this.objects.group.children.some((m) => m.material.isWater && m.visible); }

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
