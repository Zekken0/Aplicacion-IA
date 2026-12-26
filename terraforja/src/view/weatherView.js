import * as THREE from 'three';
import { surface, ZONES_GLSL } from './surfaceFx.js';

// Lluvia, nieve y partículas: cuadros que dan vueltas dentro de una caja alrededor de la cámara.
// Todo el movimiento lo calcula la tarjeta gráfica; aquí solo se cambian valores.
const VERT = `
${ZONES_GLSL}
uniform float uT, uTam, uModo, uCorrer, uCubre; uniform vec3 uCaja, uVel, uOjo; attribute vec4 semilla; varying vec2 vQ; varying float vA;
void main() {
  vec3 v = uVel * (0.8 + 0.4 * semilla.w), p = semilla.xyz * uCaja + v * uT;
  if (uModo > 0.5) p += vec3(sin(uT * (0.6 + semilla.x) + semilla.y * 40.0), 0.5 * sin(uT * (0.5 + semilla.z) + semilla.x * 30.0), cos(uT * (0.7 + semilla.y) + semilla.z * 40.0)) * (0.4 + uCorrer);
  p = mod(p - uOjo, uCaja) - 0.5 * uCaja; float lejos = length(p / uCaja); vec3 m = p + uOjo;
  vec3 der, arr; vec3 mira = normalize(-p);
  if (uModo < 0.5) { arr = normalize(uVel); der = normalize(cross(arr, mira)) * 0.011 * uTam; arr *= 0.42 * uTam * min(length(uVel) / 16.0, 2.0); }
  else { der = normalize(cross(vec3(0.0, 1.0, 0.0), mira)); arr = cross(mira, der); float s = 0.035 * uTam * (0.6 + 0.8 * semilla.w); if (uModo > 2.5) { float g = uT * (1.0 + semilla.x * 2.0) + semilla.y * 6.28; der = normalize(der * cos(g) + mira * sin(g)); s *= 2.4; } der *= s; arr *= s; }
  vA = smoothstep(0.52, 0.36, lejos) * smoothstep(uModo < 0.5 ? 2.0 : 0.6, uModo < 0.5 ? 6.0 : 2.0, length(p)); if (uModo > 1.5 && uModo < 2.5) vA *= pow(0.5 + 0.5 * sin(uT * (1.0 + semilla.x) + semilla.z * 40.0), 3.0);
  vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(m + der * position.x + arr * position.y, 1.0);
  if (uCubre > 0.5) for (int i = 0; i < 8; i++) { if (i >= uFxNum) break; if (uFxZP[i].z < 0.5 && fxDentro(i, m) > 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); break; } } // bajo techo no llueve
}`;
const FRAG = `
uniform vec3 uColor; uniform float uModo, uOpaco; varying vec2 vQ; varying float vA;
void main() {
  float d = length(vQ), a = uModo < 0.5 ? (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y) : uModo > 2.5 ? step(abs(vQ.x), 0.75 * (1.0 - vQ.y * vQ.y)) : uModo > 1.5 ? exp(-d * d * 5.0) * 1.6 : 1.0 - smoothstep(0.5, 1.0, d);
  a *= vA * uOpaco; if (a < 0.004) discard; gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;
export class WeatherView {
  constructor() { this.group = new THREE.Group(); this.sets = {}; for (const [id, max] of [['rain', 14000], ['snow', 14000], ['particles', 3000]]) { this.sets[id] = this.make(max); this.sets[id].material.uniforms.uCubre.value = id === 'particles' ? 0 : 1; } }
  make(max) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('semilla', new THREE.InstancedBufferAttribute(Float32Array.from({ length: max * 4 }, () => Math.random()), 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...Object.fromEntries(['uFxNum', 'uFxZM', 'uFxZS', 'uFxZP', 'uFxZC', 'uFxZG'].map((k) => [k, surface[k]])), uCubre: { value: 0 }, uT: { value: 0 }, uTam: { value: 1 }, uModo: { value: 0 }, uCorrer: { value: 0 }, uCaja: { value: new THREE.Vector3(60, 34, 60) }, uVel: { value: new THREE.Vector3() }, uOjo: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uOpaco: { value: 1 } } }));
    m.frustumCulled = false; m.renderOrder = 8; m.visible = false; m.userData.max = max; this.group.add(m); return m;
  }
  set(f, wind, light) {
    const put = (id, on, share, o) => { const m = this.sets[id], u = m.material.uniforms; m.visible = on && share > 0; m.geometry.instanceCount = Math.round(m.userData.max * share); u.uModo.value = o.mode; u.uTam.value = o.size; u.uVel.value.set(...o.vel); u.uColor.value.set(o.color).multiplyScalar(o.glow ? 1 : light); u.uOpaco.value = o.alpha; u.uCaja.value.set(...o.box); u.uCorrer.value = o.run || 0; m.material.blending = o.glow ? THREE.AdditiveBlending : THREE.NormalBlending; };
    const [x, z] = wind, r = f.rain, s = f.snow, p = f.particles;
    put('rain', r.on, r.cantidad, { mode: 0, size: r.tamano, vel: [x * 7, -17 * r.velocidad, z * 7], color: '#cfdde8', alpha: 0.5, box: [60, 34, 60] });
    put('snow', s.on, s.cantidad, { mode: 1, size: s.tamano, vel: [x * 3, -1.7 * s.velocidad, z * 3], color: '#ffffff', alpha: 0.95, box: [44, 26, 44] });
    const kind = { polvo: [1, 0.55, -0.05, 0.4], polen: [1, 0.8, 0.05, 0.6], luciernagas: [2, 1.8, 0, 1], hojas: [3, 1.6, -0.9, 0.9], ceniza: [1, 0.8, -0.45, 0.8] }[p.tipo];
    put('particles', p.on, p.cantidad, { mode: kind[0], size: p.tamano * kind[1], vel: [(x * 2.5 + 0.15) * p.velocidad, kind[2] * p.velocidad, (z * 2.5 + 0.1) * p.velocidad], color: p.color, alpha: kind[3], box: p.tipo === 'luciernagas' ? [50, 10, 50] : [40, 18, 40], run: p.velocidad * 0.6, glow: p.tipo === 'luciernagas' });
  }
  update(dt, eye) { for (const m of this.group.children) if (m.visible) { m.material.uniforms.uT.value += dt; m.material.uniforms.uOjo.value.copy(eye); } }
}
