import * as THREE from 'three';

// Fuego, humo, chispas y brillo mágico pegados a objetos. Todos se dibujan de una vez.
const PER = { fuego: 26, humo: 18, chispas: 16, magia: 22 }, KIND = { fuego: 0, humo: 1, chispas: 2, magia: 3 }, MAX = 4000;
const VERT = `
uniform float uT; uniform vec2 uAire; attribute vec4 sitio, semilla; attribute vec4 tono; varying vec2 vQ; varying vec4 vC; varying float vTipo;
void main() {
  float tipo = tono.a, r = sitio.w, vida = fract(uT * (tipo < 0.5 ? 0.9 : tipo < 1.5 ? 0.22 : tipo < 2.5 ? 0.7 : 0.3) * (0.7 + 0.6 * semilla.w) + semilla.x), a = semilla.y * 6.2832; vec3 p = sitio.xyz; vec2 giro = vec2(cos(a), sin(a)); float s, o; vec3 c = tono.rgb;
  if (tipo < 0.5) { p.xz += giro * r * 0.34 * semilla.z * (1.0 - vida * 0.75); p.y += vida * r * 1.5; s = r * 0.42 * (1.0 - vida * 0.8); o = smoothstep(0.0, 0.12, vida) * (1.0 - vida); c = mix(vec3(1.0, 0.75, 0.3), c * vec3(1.0, 0.35, 0.12), smoothstep(0.0, 0.7, vida)) * 1.5; }
  else if (tipo < 1.5) { p.xz += giro * r * (0.15 + vida * 0.7) * semilla.z; p.y += vida * r * 4.0; s = r * (0.3 + vida * 1.1); o = 0.3 * smoothstep(0.0, 0.15, vida) * (1.0 - vida); }
  else if (tipo < 2.5) { p.xz += giro * r * (0.1 + vida * (0.4 + semilla.z)); p.y += r * (vida * 3.2 - vida * vida * 1.4); s = r * 0.035; o = 1.0 - vida; c *= 3.0; }
  else { a += uT * (0.4 + semilla.w); p.xz += vec2(cos(a), sin(a)) * r * (0.35 + 0.55 * semilla.z); p.y += r * (vida * 1.8 - 0.2) ; s = r * 0.07 * (0.5 + semilla.w); o = sin(vida * 3.1416); c *= 2.2; }
  p.xz += uAire * vida * r * (tipo < 0.5 ? 0.35 : 1.4);
  vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position.xy * s; vQ = position.xy; vC = vec4(c, o); vTipo = tipo; gl_Position = projectionMatrix * v;
}`;
const FRAG = `
varying vec2 vQ; varying vec4 vC; varying float vTipo;
void main() { float d = length(vQ), a = exp(-d * d * 3.5) * vC.a; if (d > 1.0 || a < 0.004) discard; a *= 1.0 - smoothstep(0.7, 1.0, d); gl_FragColor = vec4(vC.rgb, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, vTipo > 0.5 && vTipo < 1.5 ? a : 0.0); }`;
export class EmittersView {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['sitio', 'semilla', 'tono']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.instanceCount = 0;
    this.uniforms = { uT: { value: 0 }, uAire: { value: new THREE.Vector2() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  // `list`: [{ p, tipo, tamano, color }]
  set(list) {
    const g = this.mesh.geometry, A = g.attributes, c = new THREE.Color(); let n = 0;
    for (const e of list) { c.set(e.color); for (let i = 0; i < PER[e.tipo] && n < MAX; i++, n++) { A.sitio.setXYZW(n, ...e.p, e.tamano); A.semilla.setXYZW(n, Math.random(), Math.random(), Math.random(), Math.random()); A.tono.setXYZW(n, c.r, c.g, c.b, KIND[e.tipo]); } }
    for (const k of ['sitio', 'semilla', 'tono']) A[k].needsUpdate = true; g.instanceCount = n; this.mesh.visible = n > 0;
  }
}
