import * as THREE from 'three';
import { hookWith } from './surfaceFx.js';
import { LAYERS } from '../core/terrain.js';

const Q = 64, V = Q + 1, STEPS = [1, 2, 4, 8, 16];
export const LAYER_RES = 512;

// Índices compartidos por todos los bloques, uno por nivel de detalle. Cada
// bloque lleva una falda vertical que tapa las grietas entre niveles.
function buildIndex(step) {
  const idx = [], at = (i, j) => j * V + i;
  for (let j = 0; j < Q; j += step) for (let i = 0; i < Q; i += step) {
    const a = at(i, j), b = at(i + step, j), c = at(i, j + step), d = at(i + step, j + step);
    idx.push(a, c, b, b, c, d);
  }
  const S = V * V, edges = [(k) => at(k, 0), (k) => at(k, Q), (k) => at(0, k), (k) => at(Q, k)];
  edges.forEach((e, s) => {
    for (let k = 0; k < Q; k += step) {
      const a = e(k), b = e(k + step), c = S + s * V + k, d = S + s * V + k + step;
      if (s === 0 || s === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  });
  return new THREE.BufferAttribute(new Uint16Array(idx), 1);
}
const INDEX = STEPS.map(buildIndex);

export class TerrainView {
  constructor() {
    this.group = new THREE.Group();
    this.lodScale = 1;
    this.layers = new THREE.DataArrayTexture(new Uint8Array(LAYER_RES * LAYER_RES * 4 * LAYERS).fill(128), LAYER_RES, LAYER_RES, LAYERS);
    Object.assign(this.layers, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 });
    this.uniforms = {
      uLayers: { value: this.layers }, uSplat0: { value: null }, uSplat1: { value: null },
      uTile: { value: new Array(LAYERS).fill(8) }, uSize: { value: 512 }, uRes: { value: 513 },
      uBrush: { value: new THREE.Vector4(0, 0, 0, 0) }, uBrushColor: { value: new THREE.Color('#fff') }, uSoft: { value: 0.8 },
      uContour: { value: 0 },
    };
    this.material = new THREE.MeshLambertMaterial();
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms); hookWith(s, 'suelo');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          precision highp sampler2DArray;
          varying vec3 vT;
          uniform sampler2DArray uLayers; uniform sampler2D uSplat0, uSplat1;
          uniform float uTile[${LAYERS}], uSize, uRes, uSoft, uContour; uniform vec4 uBrush; uniform vec3 uBrushColor;
          vec3 capa(int i, float w, vec2 dx, vec2 dy) {
            if (w < 0.004) return vec3(0.0);
            float t = uTile[i];
            vec3 near = textureGrad(uLayers, vec3(vT.xz / t, float(i)), dx / t, dy / t).rgb;
            // Segunda muestra más grande para que no se note la repetición a lo lejos.
            vec2 q = vT.zx * 0.21 / t;
            vec3 far = textureGrad(uLayers, vec3(q, float(i)), dx.yx * 0.21 / t, dy.yx * 0.21 / t).rgb;
            return mix(near, far, 0.35) * w;
          }`)
        .replace('#include <map_fragment>', `
          vec2 suv = (vT.xz / uSize + 0.5) * (uRes - 1.0) / uRes + 0.5 / uRes;
          vec4 w0 = texture2D(uSplat0, suv), w1 = texture2D(uSplat1, suv);
          vec2 gx = dFdx(vT.xz), gy = dFdy(vT.xz);
          vec3 suelo = capa(0, w0.r, gx, gy) + capa(1, w0.g, gx, gy) + capa(2, w0.b, gx, gy) + capa(3, w0.a, gx, gy)
            + capa(4, w1.r, gx, gy) + capa(5, w1.g, gx, gy) + capa(6, w1.b, gx, gy) + capa(7, w1.a, gx, gy);
          diffuseColor.rgb = suelo / max(dot(w0, vec4(1.0)) + dot(w1, vec4(1.0)), 0.01);
          if (uContour > 0.0) {
            float c = vT.y / uContour, l = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), 1e-4);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), (1.0 - smoothstep(0.6, 1.6, l)) * 0.55);
          }`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          if (uBrush.w > 0.0) {
            float d = distance(vT.xz, uBrush.xy), px = max(fwidth(d), 1e-4);
            float anillo = 1.0 - smoothstep(px * 0.8, px * 2.0, abs(d - uBrush.z));
            float nucleo = 1.0 - smoothstep(uBrush.z * (1.0 - uSoft), uBrush.z, d);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uBrushColor, max(anillo * 0.95, nucleo * 0.13));
          }`);
    };
  }

  setTerrain(t) {
    this.group.children.forEach((m) => m.geometry.dispose());
    this.group.clear();
    this.t = t;
    const chunks = (t.res - 1) / Q;
    for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) {
      const g = new THREE.BufferGeometry(), n = V * V + 4 * V;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setIndex(INDEX[0]);
      g.boundingSphere = new THREE.Sphere();
      const m = new THREE.Mesh(g, this.material);
      m.receiveShadow = m.castShadow = true;
      m.matrixAutoUpdate = false;
      m.userData = { cx, cz, lod: 0 };
      this.group.add(m);
      this.fillChunk(m);
    }
    const old = [this.uniforms.uSplat0.value, this.uniforms.uSplat1.value];
    [0, 1].forEach((i) => {
      const x = new THREE.DataTexture(t.splat[i], t.res, t.res, THREE.RGBAFormat);
      x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true;
      this.uniforms[`uSplat${i}`].value = x;
    });
    old.forEach((o) => o?.dispose());
    this.uniforms.uSize.value = t.size; this.uniforms.uRes.value = t.res;
    this.bounds = t.bounds();
  }

  fillChunk(m) {
    const { cx, cz } = m.userData, t = this.t, n = t.res, h = t.heights, c = t.cell, half = t.size / 2;
    const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, p = P.array, q = N.array;
    let lo = Infinity, hi = -Infinity, o = 0;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++, o += 3) {
      const gx = cx * Q + i, gz = cz * Q + j, k = gz * n + gx, y = h[k];
      p[o] = gx * c - half; p[o + 1] = y; p[o + 2] = gz * c - half;
      const nx = h[gx ? k - 1 : k] - h[gx < n - 1 ? k + 1 : k], nz = h[gz ? k - n : k] - h[gz < n - 1 ? k + n : k], l = 1 / Math.sqrt(nx * nx + 4 * c * c + nz * nz);
      q[o] = nx * l; q[o + 1] = 2 * c * l; q[o + 2] = nz * l;
      if (y < lo) lo = y; if (y > hi) hi = y;
    }
    const drop = Math.max(c * 6, (hi - lo) * 0.08);
    for (let s = 0; s < 4; s++) for (let k = 0; k < V; k++, o += 3) {
      const a = (s === 0 ? k : s === 1 ? Q * V + k : s === 2 ? k * V : k * V + Q) * 3;
      p[o] = p[a]; p[o + 1] = p[a + 1] - drop; p[o + 2] = p[a + 2];
      q[o] = q[a]; q[o + 1] = q[a + 1]; q[o + 2] = q[a + 2];
    }
    P.needsUpdate = N.needsUpdate = true;
    const w = Q * c;
    m.geometry.boundingSphere.center.set((cx + 0.5) * w - half, (lo + hi) / 2, (cz + 0.5) * w - half);
    m.geometry.boundingSphere.radius = Math.hypot(w * 0.71, (hi - lo) / 2 + drop);
  }

  // Solo se reconstruyen los bloques tocados.
  updateRect(r, { heights = true, splat = true } = {}) {
    if (heights) {
      for (const m of this.group.children) {
        const { cx, cz } = m.userData;
        if (cx * Q > r.x1 + 1 || (cx + 1) * Q < r.x0 - 1 || cz * Q > r.z1 + 1 || (cz + 1) * Q < r.z0 - 1) continue;
        this.fillChunk(m);
      }
    }
    if (splat) this.uniforms.uSplat0.value.needsUpdate = this.uniforms.uSplat1.value.needsUpdate = true;
  }

  updateLod(cam) {
    const w = Q * this.t.cell;
    for (const m of this.group.children) {
      const s = m.geometry.boundingSphere, d = Math.max(0, cam.distanceTo(s.center) - s.radius) / (Math.max(w, 48) * this.lodScale);
      const l = d < 1.6 ? 0 : d < 3.5 ? 1 : d < 7 ? 2 : d < 14 ? 3 : 4;
      if (l !== m.userData.lod) { m.userData.lod = l; m.geometry.setIndex(INDEX[l]); }
    }
  }

  setLayerPixels(i, rgba) { this.layers.image.data.set(rgba, i * LAYER_RES * LAYER_RES * 4); this.layers.needsUpdate = true; }
  layerPixels(i) { const s = LAYER_RES * LAYER_RES * 4; return this.layers.image.data.subarray(i * s, (i + 1) * s); }
}
