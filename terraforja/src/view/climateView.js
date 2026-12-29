import * as THREE from 'three';
import CLIMA from './clima.glsl?raw';
import { surface, ZONES_GLSL } from './surfaceFx.js';

// Partículas del clima de Entorno Studio, con el mismo dibujo que llevan al juego.
// En el editor no chocan con los techos ni salpican.
const VERT = `${ZONES_GLSL}
float altura_en(vec2 xz) { return -1000000.0; }
${CLIMA}
uniform vec3 uOjo; uniform float uPixel; varying vec4 vC; varying vec2 vE; flat varying int vId;
void main() {
  vec3 der = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), arr = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec4 c;
  vec3 m = particula_vertice(gl_InstanceID, position.xy, uOjo, der, arr, uPixel, c); vC = c; vE = position.xy; vId = gl_InstanceID; gl_Position = projectionMatrix * viewMatrix * vec4(m, 1.0);
  for (int i = 0; i < 8; i++) { if (i >= uFxNum) break; if (uFxZP[i].z < 0.5 && fxDentro(i, m) > 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); break; } }
}`;
const FRAG = `float altura_en(vec2 xz) { return -1000000.0; }
${CLIMA}
varying vec4 vC; varying vec2 vE; flat varying int vId;
void main() { vec4 c = particula_color(vC, vE, vId); if (c.a < 0.004) discard; gl_FragColor = c;
#include <colorspace_fragment>
}`;
const lin = (v) => new THREE.Color().setRGB(v[1], v[2], v[3], THREE.SRGBColorSpace);
const wrap = (v, m) => ((v % m) + m) % m;
export class ClimateView {
  constructor() { this.group = new THREE.Group(); this.layers = []; this.gust = 0; }
  make() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const uniforms = Object.fromEntries(['uFxNum', 'uFxZM', 'uFxZS', 'uFxZP', 'uFxZC', 'uFxZG'].map((k) => [k, surface[k]])); for (const m of CLIMA.matchAll(/^uniform (\w+) (\w+);/gm)) uniforms[m[2]] = { value: m[1] === 'vec3' ? new THREE.Vector3() : 0 };
    Object.assign(uniforms, { uOjo: { value: new THREE.Vector3() }, uPixel: { value: 0.002 } }); uniforms.color_a.value = new THREE.Color(); uniforms.color_b.value = new THREE.Color();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 8; this.group.add(m); return { mesh: m, move: new THREE.Vector3(), phase: [0, 0, 0] };
  }
  // `gain` iguala la luz del clima con la del editor.
  set(eff, sun, gain) {
    this.clima = eff?.clima || null; const list = this.clima ? eff.capas : []; while (this.layers.length < list.length) this.layers.push(this.make());
    this.layers.forEach((l, i) => {
      const c = (l.c = list[i]); l.mesh.visible = !!c && !!c.activa && c.densidad > 0 && this.clima.intensidad > 0; if (!l.mesh.visible) return; const u = l.mesh.material.uniforms, w = this.clima;
      l.mesh.geometry.instanceCount = Math.round(c.densidad * w.intensidad); u.caja.value.set(c.area, c.altura, c.area); for (const k of ['variacion_velocidad', 'vaiven', 'volteo', 'tamano', 'variacion_tamano', 'estiramiento', 'forma', 'suavidad', 'opacidad', 'brillo', 'parpadeo']) u[k].value = c[k];
      u.color_a.value.copy(lin(c.color_a)); u.color_b.value.copy(lin(c.color_b)); const k = [1, 2, 3].map((n) => ((w.luz_arriba[n] + w.luz_horizonte[n]) * 0.6 + sun[n - 1] * 0.2) * gain); u.luz.value.set(...k); u.brillo.value *= gain; l.mesh.material.blending = c.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending;
    });
  }
  get on() { return this.layers.some((l) => l.mesh.visible); }
  update(dt, eye, pixel) {
    const w = this.clima; if (!w) return; this.gust = wrap(this.gust + w.rafagas_frecuencia * dt, Math.PI * 20); const gust = 0.6 * Math.sin(this.gust) + 0.4 * Math.sin(this.gust * 2.7 + 1.3), a = (w.viento_direccion * Math.PI) / 180, k = w.viento_fuerza * Math.max(0, 1 + w.rafagas * gust);
    for (const l of this.layers) if (l.mesh.visible) {
      const c = l.c, u = l.mesh.material.uniforms, v = u.velocidad_total.value.set(Math.sin(a) * k * c.influencia_viento, -c.velocidad, -Math.cos(a) * k * c.influencia_viento), box = u.caja.value; l.move.addScaledVector(v, dt); for (const x of ['x', 'y', 'z']) l.move[x] = wrap(l.move[x], box[x] * 32); u.desplazamiento.value.copy(l.move);
      ['vaiven_frecuencia', 'giro', 'parpadeo_frecuencia'].forEach((n, i) => { l.phase[i] = wrap(l.phase[i] + c[n] * dt, Math.PI * 2); }); [u.fase_vaiven.value, u.fase_giro.value, u.fase_parpadeo.value] = l.phase; u.uOjo.value.copy(eye); u.uPixel.value = pixel;
    }
  }
  // Racha de este momento, para el sonido: 1 = el viento medio.
  breeze(t) { const w = this.clima; if (!w) return 1; const g = this.on ? this.gust : t * w.rafagas_frecuencia; return Math.max(0, 1 + w.rafagas * (0.6 * Math.sin(g) + 0.4 * Math.sin(g * 2.7 + 1.3))); }
  place(eye, pixel) { for (const l of this.layers) if (l.mesh.visible) { l.mesh.material.uniforms.uOjo.value.copy(eye); l.mesh.material.uniforms.uPixel.value = pixel; } }
}
