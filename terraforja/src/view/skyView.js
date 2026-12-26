import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const SKY_GLSL = `
uniform sampler2D uCieloA, uCieloB; uniform vec4 uAjusteA, uAjusteB; uniform float uMezcla; uniform vec3 uArriba, uAbajo;
// Los panoramas de Entorno Studio empiezan un cuarto de vuelta después que los de Three.js.
vec3 panorama(sampler2D t, vec4 a, vec3 d) {
  if (a.x <= 0.0) return mix(uAbajo, uArriba, pow(max(d.y, 0.0), 0.55));
  d = normalize(vec3(d.x, max(d.y, 0.004), d.z)); // bajo el horizonte sigue la bruma, no el suelo gris del panorama
  vec2 uv = vec2(fract(atan(d.z, d.x) * 0.15915494 + 0.75 + a.y), asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return min(textureLod(t, uv, 0.0).rgb * a.x, vec3(4.0));
}
vec3 cielo(vec3 d) { return uMezcla <= 0.0 ? panorama(uCieloA, uAjusteA, d) : uMezcla >= 1.0 ? panorama(uCieloB, uAjusteB, d) : mix(panorama(uCieloA, uAjusteA, d), panorama(uCieloB, uAjusteB, d), uMezcla); }
`;

// Decodifica un panorama y mide lo que hace falta para iluminar la escena con él.
export async function loadSky(bytes) {
  const url = URL.createObjectURL(new Blob([bytes]));
  try {
    const tex = await new HDRLoader().loadAsync(url), { data, width: w, height: h } = tex.image, f = THREE.DataUtils.fromHalfFloat, H = [0, 0, 0]; let mean = 0, n = 0;
    // Franja justo encima del horizonte: da el color de la niebla.
    for (let i = 0; i < w; i += 4) { const o = (Math.floor(h * 0.485) * w + i) * 4; for (let k = 0; k < 3; k++) H[k] += Math.min(4, f(data[o + k])); }
    for (let j = 0; j < h / 2; j += 8) for (let i = 0; i < w; i += 8) { const o = (j * w + i) * 4; mean += Math.min(3, (f(data[o]) + f(data[o + 1]) + f(data[o + 2])) / 3); n++; }
    mean /= n; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
    const gain = THREE.MathUtils.clamp(0.5 / Math.max(mean, 0.05), 0.6, 1.7);
    return { tex, gain, mean, horizon: new THREE.Color(...H.map((v) => Math.min(1, (v / (w / 4)) * gain))) };
  } finally { URL.revokeObjectURL(url); }
}

export class SkyView {
  constructor() {
    const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
    this.blank = blank;
    this.uniforms = { uCieloA: { value: blank }, uCieloB: { value: blank }, uAjusteA: { value: new THREE.Vector4() }, uAjusteB: { value: new THREE.Vector4() }, uMezcla: { value: 0 }, uArriba: { value: new THREE.Color('#5c96cf') }, uAbajo: { value: new THREE.Color('#c6d8e2') } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD;${SKY_GLSL}\nvoid main() { gl_FragColor = vec4(cielo(normalize(vD)), 1.0);\n#include <colorspace_fragment>\n}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  set(a, b, mix) {
    const u = this.uniforms, put = (s, t, v) => { t.value = s?.sky ? s.sky.tex : this.blank; v.value.set(s?.sky ? s.sky.gain : 0, (s?.turn || 0) / 360, 0, 0); };
    put(a, u.uCieloA, u.uAjusteA); put(b, u.uCieloB, u.uAjusteB); u.uMezcla.value = b ? mix : 0;
  }
}
