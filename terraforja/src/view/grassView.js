import * as THREE from 'three';
import { blades, grassCell, pitchOf } from '../core/grass.js';
import { hookWith } from './surfaceFx.js';
import { mulberry32 } from '../core/noise.js';

const MAX = 40000;
// Más lejos, menos briznas y más anchas: se ve igual de lleno y pesa mucho menos.
const LEVELS = [{ until: 10, part: 1, wide: 1 }, { until: 24, part: 0.35, wide: 1.7 }, { until: Infinity, part: 0.1, wide: 3.2 }];

export class GrassView {
  // `ground`: uniformes del agua con las alturas del terreno, que aquí también hacen falta.
  constructor(ground) {
    this.uniforms = { uFar: { value: 60 }, uCam: { value: new THREE.Vector3() }, uHierba: { value: null }, uAlturas: ground.uAlturas, uTam: ground.uTam, uRes: ground.uRes };
    this.material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms); hookWith(s, 'suelo');
      // Cada brizna mira si su sitio está pintado y se apoya en el suelo que tiene debajo.
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 iPos; attribute vec2 iRot; attribute vec2 raiz; uniform float uFar, uTam, uRes; uniform vec3 uCam; uniform sampler2D uHierba; uniform highp sampler2D uAlturas;
          float alto(ivec2 p) { return texelFetch(uAlturas, clamp(p, ivec2(0), ivec2(int(uRes) - 1)), 0).r; }
          float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
        .replace('#include <beginnormal_vertex>', `
          float cs = cos(iRot.x), sn = sin(iRot.x); mat2 giro = mat2(cs, -sn, sn, cs);
          vec2 pie = iPos.xz + giro * raiz * iPos.w, gr = clamp((pie / uTam + 0.5) * (uRes - 1.0), vec2(0.0), vec2(uRes - 1.001)); ivec2 ip = ivec2(gr); vec2 fp = fract(gr);
          float h00 = alto(ip), h10 = alto(ip + ivec2(1, 0)), h01 = alto(ip + ivec2(0, 1)), h11 = alto(ip + ivec2(1, 1)), paso = uTam / (uRes - 1.0);
          vec3 objectNormal = normalize(vec3(mix(h00 - h10, h01 - h11, fp.y), paso, mix(h00 - h01, h10 - h11, fp.x)));`)
        .replace('#include <begin_vertex>', `
          vec2 uvp = pie / uTam + 0.5; float hay = texture2D(uHierba, (uvp * (uRes - 1.0) + 0.5) / uRes).r;
          float queda = (1.0 - smoothstep(uFar * 0.8, uFar, distance(uCam.xz, pie))) * step(azar(floor(pie * 9.0)) * 0.99 + 0.005, hay) * step(abs(uvp.x - 0.5), 0.5) * step(abs(uvp.y - 0.5), 0.5);
          vec2 g = giro * ((position.xz - raiz) * iRot.y) * iPos.w * queda; vec3 up = objectNormal;
          vec3 transformed = vec3(pie.x + g.x, mix(mix(h00, h10, fp.x), mix(h01, h11, fp.x), fp.y), pie.y + g.y) + vec3(up.x * 0.4, 1.0, up.z * 0.4) * position.y * iPos.w * queda; transformed += fxViento(transformed, position.y * iPos.w * queda * (0.5 + position.y * iPos.w));`);
      // Las hojas se iluminan como el suelo por las dos caras; si no, la de atrás sale negra.
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.mesh = new THREE.Group(); this.far = 60; this.last = '';
    this.levels = LEVELS.map(({ until, part, wide }) => {
      const m = new THREE.Mesh(new THREE.InstancedBufferGeometry(), this.material), attr = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; this.mesh.add(m);
      return { mesh: m, wide, until, part, pos: attr(4), rot: attr(2) };
    });
  }
  // `part`: geometría y material de una pieza de césped del generador.
  setPlant(part) {
    const s = part.geometry, P = s.attributes.position, b = blades(P.array, s.index?.array), rnd = mulberry32(3), order = b.list.map((x) => [rnd(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); this.extent = b.extent; this.many = order.length > 40; // las plantas sueltas se dibujan enteras
    const color = s.attributes.color || new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3), root = new THREE.BufferAttribute(b.root, 2);
    this.levels.forEach((l) => {
      const g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint32Array(order.slice(0, this.many ? Math.ceil(order.length * l.part) : order.length).flatMap((x) => x.tri)), 1));
      g.setAttribute('position', P); g.setAttribute('uv', s.attributes.uv); g.setAttribute('normal', s.attributes.normal); g.setAttribute('color', color); g.setAttribute('raiz', root); g.setAttribute('iPos', l.pos); g.setAttribute('iRot', l.rot); g.instanceCount = 0;
      l.mesh.geometry.dispose(); l.mesh.geometry = g;
    });
    const m = part.material; this.material.map = m.map; this.material.color.copy(m.color); this.material.alphaTest = m.alphaTest; this.material.needsUpdate = true; this.reset(); return b;
  }
  setTerrain(t, cfg) {
    if (this.t !== t) { this.uniforms.uHierba.value?.dispose(); const x = new THREE.DataTexture(t.grass, t.res, t.res, THREE.RedFormat); x.minFilter = x.magFilter = THREE.LinearFilter; x.unpackAlignment = 1; x.needsUpdate = true; this.uniforms.uHierba.value = x; }
    this.t = t; this.cfg = cfg; this.reset();
  }
  reset() { this.last = ''; }
  invalidateRect() { if (this.uniforms.uHierba.value) this.uniforms.uHierba.value.needsUpdate = true; this.last = ''; }

  update(cam) {
    this.uniforms.uCam.value.copy(cam); this.uniforms.uFar.value = this.far;
    if (!this.far || !this.extent || !this.t) { this.levels.forEach((l) => (l.mesh.visible = false)); return; }
    const t = this.t, pitch = pitchOf(this.cfg), half = t.size / 2, ci = Math.floor((cam.x + half) / pitch), cj = Math.floor((cam.z + half) / pitch), step = Math.max(1, Math.round(4 / pitch)), key = `${Math.floor(ci / step)},${Math.floor(cj / step)},${this.far}`;
    if (key === this.last) return;
    this.last = key; const n = t.res, R = Math.ceil(this.far / pitch) + step, N = Math.ceil(t.size / pitch), g = (v) => Math.min(n - 1, Math.max(0, Math.floor(((v + half) / t.size) * (n - 1)))), reach = pitch * 0.75, count = [0, 0, 0], F2 = (this.far + pitch + 4) ** 2;
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
      const x = (i + 0.5) * pitch - half, z = (j + 0.5) * pitch - half, d = (x - cam.x) ** 2 + (z - cam.z) ** 2; if (d > F2) continue;
      let any = false; const i1 = g(x + reach) + 1, j1 = g(z + reach) + 1; for (let b = g(z - reach); b <= j1 && !any; b++) for (let a = g(x - reach); a <= i1; a++) if (t.grass[b * n + a]) { any = true; break; }
      if (!any) continue;
      const k = this.many ? this.levels.findIndex((v) => d < v.until ** 2) : 0, l = this.levels[k], q = count[k]; if (q >= MAX) continue; const c = grassCell(t, this.cfg, pitch, i, j);
      l.pos.array.set([c.x, 0, c.z, c.s], q * 4); l.rot.array.set([(c.turn * Math.PI) / 2, l.wide], q * 2); count[k]++;
    }
    this.levels.forEach((l, k) => { const m = count[k]; for (const a of [l.pos, l.rot]) { a.clearUpdateRanges(); a.addUpdateRange(0, m * a.itemSize); a.needsUpdate = true; } l.mesh.geometry.instanceCount = m; l.mesh.visible = m > 0; });
  }
}
