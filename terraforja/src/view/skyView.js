import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const SKY_GLSL = `
uniform sampler2D uCieloA, uCieloB; uniform vec4 uAjusteA, uAjusteB; uniform float uMezcla; uniform vec3 uArriba, uAbajo;
uniform vec4 uCieloTono, uNubes, uNubes2; uniform vec3 uNubeColor, uOjoNubes; // tinte y saturación; cantidad, altura, tamaño, opacidad; avance x, z y sombra
// Los panoramas de Entorno Studio empiezan un cuarto de vuelta después que los de Three.js.
vec3 panorama(sampler2D t, vec4 a, vec3 d) {
  if (a.x <= 0.0) return mix(uAbajo, uArriba, pow(max(d.y, 0.0), 0.55));
  d = normalize(vec3(d.x, max(d.y, 0.004), d.z)); // bajo el horizonte sigue la bruma, no el suelo gris del panorama
  vec2 uv = vec2(fract(atan(d.z, d.x) * 0.15915494 + 0.75 + a.y), asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return min(textureLod(t, uv, 0.0).rgb * a.x, vec3(4.0));
}
float azarNube(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruidoNube(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azarNube(i), azarNube(i + vec2(1.0, 0.0)), f.x), mix(azarNube(i + vec2(0.0, 1.0)), azarNube(i + 1.0), f.x), f.y); }
float nube(vec2 p) {
  p = (p + uNubes2.xy) / (260.0 * uNubes.z); float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * ruidoNube(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  float corte = 0.72 - 0.58 * uNubes.x; return smoothstep(corte, corte + 0.2, v);
}
uniform vec4 uRayo; uniform vec3 uRayoColor; // fuerza, dirección y dibujo del rayo
float rayoAzar(vec2 p) { uvec2 q = uvec2(ivec2(p)); uint x = q.x * 1597334677u ^ q.y * 3812015801u; x = (x ^ (x >> 15u)) * 2246822519u; x = (x ^ (x >> 13u)) * 3266489917u; x = x ^ (x >> 16u); return float(x >> 8u) / 16777216.0; }
float rayoRuido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(rayoAzar(mod(i, 256.0)), rayoAzar(mod(i + vec2(1.0, 0.0), 256.0)), f.x), mix(rayoAzar(mod(i + vec2(0.0, 1.0), 256.0)), rayoAzar(mod(i + vec2(1.0), 256.0)), f.x), f.y); }
float rayoCamino(float h) { return (rayoRuido(vec2(h * 9.0, uRayo.z)) - 0.5) * 0.35 + (rayoRuido(vec2(h * 34.0, uRayo.z + 7.0)) - 0.5) * 0.11 + (rayoRuido(vec2(h * 110.0, uRayo.z + 13.0)) - 0.5) * 0.03; }
// Igual que en Entorno Studio: el resplandor en las nubes, el rayo y una rama.
vec3 relampago(vec3 d) {
  float h = max(d.y, 0.0), da = mod(atan(d.x, d.z) - uRayo.y + 9.42477796, 6.2831853) - 3.14159265, cerca = exp(-da * da * 3.0), linea = 0.0;
  if (d.y > -0.02 && d.y < 0.75) {
    float e = abs(da - rayoCamino(d.y)); linea = 0.0022 / (e + 0.0006) * (1.0 - smoothstep(0.05, 0.3, e)); float inicio = 0.12 + 0.3 * fract(uRayo.z * 0.37);
    if (d.y < inicio) { float baja = inicio - d.y, rama = abs(da - rayoCamino(inicio) - baja * (fract(uRayo.z * 0.71) - 0.5) * 3.0 - rayoCamino(d.y + 3.0) + rayoCamino(inicio + 3.0)); linea += 0.0010 / (rama + 0.0006) * (1.0 - smoothstep(0.03, 0.15, rama)) * smoothstep(0.0, 0.06, d.y); }
    linea *= 1.0 - smoothstep(0.45, 0.75, d.y);
  }
  return uRayoColor * (uRayo.x * (0.05 * cerca * (1.0 - 0.6 * h) + 0.6 * (0.012 + 0.10 * cerca)) * smoothstep(-0.02, 0.02, d.y) + linea * min(uRayo.x, 2.0));
}
vec3 cieloBase(vec3 d) { return uMezcla <= 0.0 ? panorama(uCieloA, uAjusteA, d) : uMezcla >= 1.0 ? panorama(uCieloB, uAjusteB, d) : mix(panorama(uCieloA, uAjusteA, d), panorama(uCieloB, uAjusteB, d), uMezcla); }
vec3 cielo(vec3 d) {
  vec3 c = cieloBase(d); c = max(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, uCieloTono.a), 0.0) * uCieloTono.rgb;
  if (uRayo.x > 0.0) c += relampago(d);
  if (uNubes.x > 0.0 && d.y > 0.015) {
    float h = max(uNubes.y - uOjoNubes.y, 40.0); vec2 p = uOjoNubes.xz + d.xz / d.y * h; float n = nube(p), borde = nube(p + vec2(40.0, 25.0) * uNubes.z);
    c = mix(c, uNubeColor * mix(0.72, 1.12, clamp(0.5 + (n - borde) * 0.6 + 0.3 * (1.0 - n), 0.0, 1.0)), n * uNubes.w * smoothstep(0.015, 0.14, d.y));
  }
  return c;
}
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
    this.uniforms = { uCieloA: { value: blank }, uCieloB: { value: blank }, uAjusteA: { value: new THREE.Vector4() }, uAjusteB: { value: new THREE.Vector4() }, uMezcla: { value: 0 }, uArriba: { value: new THREE.Color('#5c96cf') }, uAbajo: { value: new THREE.Color('#c6d8e2') }, uCieloTono: { value: new THREE.Vector4(1, 1, 1, 1) }, uNubes: { value: new THREE.Vector4() }, uNubes2: { value: new THREE.Vector4() }, uNubeColor: { value: new THREE.Color('#fff') }, uOjoNubes: { value: new THREE.Vector3() }, uRayo: { value: new THREE.Vector4() }, uRayoColor: { value: new THREE.Color('#fff') } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD;${SKY_GLSL}\nvoid main() { gl_FragColor = vec4(cielo(normalize(vD)), 1.0);\n#include <colorspace_fragment>\n}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  // La imagen de un cielo en vivo cambia sola al ir mejorando.
  refresh() { if (this.last) this.set(...this.last); }
  set(a, b, mix) {
    this.last = [a, b, mix];
    const u = this.uniforms, put = (s, t, v) => { t.value = s?.sky ? s.sky.tex : this.blank; v.value.set(s?.sky && !this.plain ? s.sky.gain : 0, (s?.turn || 0) / 360, 0, 0); };
    put(a, u.uCieloA, u.uAjusteA); put(b, u.uCieloB, u.uAjusteB); u.uMezcla.value = b ? mix : 0;
  }
}
