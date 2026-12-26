import * as THREE from 'three';
import { hookWith } from './surfaceFx.js';

// Dibuja el terreno lejano con las mismas texturas del mapa, mezcladas por vértice.
export class SurroundView {
  constructor(terrainView) {
    this.group = new THREE.Group(); this.uniforms = { uLayers: terrainView.uniforms.uLayers, uTile: terrainView.uniforms.uTile, uCapas: { value: new THREE.Vector4() } };
    this.material = new THREE.MeshLambertMaterial();
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms); hookWith(s, 'suelo');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pesos; varying vec4 vPesos; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = position; vPesos = pesos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray; varying vec4 vPesos; varying vec3 vT; uniform sampler2DArray uLayers; uniform float uTile[8]; uniform vec4 uCapas;
        vec3 capa(float i, float w, vec2 dx, vec2 dy) { if (w < 0.004) return vec3(0.0); float t = uTile[int(i)]; return mix(textureGrad(uLayers, vec3(vT.xz / t, i), dx / t, dy / t).rgb, textureGrad(uLayers, vec3(vT.zx * 0.21 / t, i), dx.yx * 0.21 / t, dy.yx * 0.21 / t).rgb, 0.35) * w; }`)
        .replace('#include <map_fragment>', 'vec2 gx = dFdx(vT.xz), gy = dFdy(vT.xz); diffuseColor.rgb = (capa(uCapas.x, vPesos.x, gx, gy) + capa(uCapas.y, vPesos.y, gx, gy) + capa(uCapas.z, vPesos.z, gx, gy) + capa(uCapas.w, vPesos.w, gx, gy)) / max(dot(vPesos, vec4(1.0)), 0.01);');
    };
  }
  // `trees`: [{ parts, matrices }]
  build(mesh, trees = []) {
    this.group.children.forEach((m) => { if (m.userData.own) m.geometry.dispose(); m.dispose?.(); }); this.group.clear();
    if (!mesh) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(mesh.position, 3)); g.setAttribute('pesos', new THREE.BufferAttribute(mesh.weight, 4)); g.setIndex(new THREE.BufferAttribute(mesh.index, 1)); g.computeVertexNormals();
    this.uniforms.uCapas.value.set(...mesh.layers); const m = new THREE.Mesh(g, this.material); m.userData.own = true; m.frustumCulled = false; m.receiveShadow = true; this.group.add(m);
    for (const t of trees) for (const p of t.parts) { const i = new THREE.InstancedMesh(p.geometry, p.material, t.matrices.length); t.matrices.forEach((x, k) => i.setMatrixAt(k, x)); i.computeBoundingSphere(); this.group.add(i); }
  }
}

// El mismo terreno como malla con una sola textura, para exportarlo.
export function bakeSurround(mesh, layers, per = 320, W = 2048, H = 512) {
  const rings = mesh.position.length / 3 / per, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  const px = mesh.layers.map((l) => { const { pixels, size, tile } = layers[l], mean = [0, 0, 0]; let n = 0; for (let i = 0; i < pixels.length; i += 404) { for (let k = 0; k < 3; k++) mean[k] += pixels[i + k]; n++; } return { pixels, size, tile, mean: mean.map((v) => v / n) }; });
  for (let v = 0, o = 0; v < H; v++) for (let u = 0; u < W; u++, o += 4) {
    const a = (u / W) * per, b = (v / (H - 1)) * (rings - 1), i = Math.floor(a), j = Math.min(rings - 2, Math.floor(b)), f = a - i, g = b - j, q = [[j * per + i, (1 - f) * (1 - g)], [j * per + ((i + 1) % per), f * (1 - g)], [(j + 1) * per + i, (1 - f) * g], [(j + 1) * per + ((i + 1) % per), f * g]];
    let X = 0, Z = 0; for (const [k, w] of q) { X += mesh.position[k * 3] * w; Z += mesh.position[k * 3 + 2] * w; }
    const fine = Math.max(0, 1 - b / (rings * 0.35)); let R = 0, G = 0, B = 0;
    for (let l = 0; l < 4; l++) { let w = 0; for (const [k, z] of q) w += mesh.weight[k * 4 + l] * z; if (w < 0.004) continue; const t = px[l], at = (n) => ((Math.floor((n / t.tile) * t.size) % t.size) + t.size) % t.size, p = (at(Z) * t.size + at(X)) * 4, m = t.mean; R += (m[0] + (t.pixels[p] - m[0]) * fine) * w; G += (m[1] + (t.pixels[p + 1] - m[1]) * fine) * w; B += (m[2] + (t.pixels[p + 2] - m[2]) * fine) * w; }
    d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  // Una columna más para cerrar la vuelta sin costura en la textura.
  const n = per + 1, pos = new Float32Array(n * rings * 3), uv = new Float32Array(n * rings * 2), idx = [];
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const k = (j * per + (i % per)) * 3, o = j * n + i; pos.set(mesh.position.subarray(k, k + 3), o * 3); uv.set([i / per, j / (rings - 1)], o * 2); if (j && i < per) { const p = o - n; idx.push(p, p + 1, o, p + 1, o + 1, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.wrapT = THREE.ClampToEdgeWrapping; map.wrapS = THREE.RepeatWrapping;
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }));
}
