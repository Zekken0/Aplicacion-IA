import * as THREE from 'three';

// Paso final de imagen. La escena se dibuja en memoria con su profundidad y aquí se le
// aplican los efectos encendidos. Con todos apagados no interviene.
const quad = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COMMON = `
varying vec2 vUv; uniform sampler2D uImagen; uniform highp sampler2D uFondo; uniform mat4 uInvProy, uInvVista; uniform vec2 uPaso; uniform vec3 uOjo;
vec3 vista(vec2 uv, float z) { vec4 p = uInvProy * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const GI = `${COMMON}
uniform float uRadio, uProyY;
void main() {
  float z = texture2D(uFondo, vUv).r; if (z >= 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 p = vista(vUv, z), px = vista(vUv + vec2(uPaso.x, 0.0), texture2D(uFondo, vUv + vec2(uPaso.x, 0.0)).r) - p, mx = p - vista(vUv - vec2(uPaso.x, 0.0), texture2D(uFondo, vUv - vec2(uPaso.x, 0.0)).r), py = vista(vUv + vec2(0.0, uPaso.y), texture2D(uFondo, vUv + vec2(0.0, uPaso.y)).r) - p, my = p - vista(vUv - vec2(0.0, uPaso.y), texture2D(uFondo, vUv - vec2(0.0, uPaso.y)).r);
  vec3 n = normalize(cross(abs(px.z) < abs(mx.z) ? px : mx, abs(py.z) < abs(my.z) ? py : my)); float giro = hash(gl_FragCoord.xy) * 6.2832, r = clamp(uRadio * uProyY / -p.z * 0.5, 0.004, 0.25), oc = 0.0; vec3 luz = vec3(0.0);
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5) / 14.0, a = giro + float(i) * 2.39996; vec2 q = vUv + vec2(cos(a) * uPaso.x / uPaso.y, sin(a)) * r * sqrt(k); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue;
    float zq = texture2D(uFondo, q).r; if (zq >= 1.0) continue; vec3 d = vista(q, zq) - p; float l = length(d), c = max(dot(n, d / max(l, 1e-4)) - 0.08, 0.0) * smoothstep(uRadio * 2.0, uRadio * 0.4, l);
    oc += c; luz += min(texture2D(uImagen, q).rgb, vec3(2.0)) * c;
  }
  gl_FragColor = vec4(luz / 7.0, 1.0 - clamp(oc / 7.0, 0.0, 1.0));
}`;
const AIR = `${COMMON}
uniform sampler2D uRebote; uniform vec2 uGi, uPasoGi; uniform vec4 uBruma, uAire; uniform float uRayos, uT; uniform vec3 uColorBruma, uColorAire, uSolDir, uSolLuz, uAmbiente; uniform vec3 uSolPantalla;
float ruido(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453), g = fract(sin(vec4(113.0, 114.0, 170.0, 171.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453); vec4 m = mix(h, g, f.z); return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y); }
void main() {
  vec3 c = texture2D(uImagen, vUv).rgb; float z = texture2D(uFondo, vUv).r; vec3 v = vista(vUv, z); float dist = length(v); vec3 dir = normalize((uInvVista * vec4(v, 0.0)).xyz); bool cielo = z >= 1.0; if (cielo) dist = 3000.0;
  if (uGi.x + uGi.y > 0.0 && !cielo) { vec4 g = vec4(0.0); float w = 0.0; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 q = vUv + (vec2(float(x), float(y)) + 0.5) * uPasoGi; float s = exp(-abs(vista(q, texture2D(uFondo, q).r).z - v.z) * 6.0 / (1.0 - v.z * 0.05)) + 1e-4; g += texture2D(uRebote, q) * s; w += s; } g /= w; c = c * pow(max(g.a, 0.0), 1.6 * uGi.y) + c * g.rgb * uGi.x * 1.6; }
  if (uAire.x > 0.0 && !cielo) { vec3 k = 1.0 - exp(-vec3(0.7, 1.0, 1.5) * dist / uAire.y); c = c * (1.0 - k * uAire.x) + uColorAire * (uAmbiente + uSolLuz * max(uSolDir.y, 0.0) * 0.3) * k * uAire.x * 0.8; }
  if (uBruma.x > 0.0) {
    float fin = min(dist, 700.0), tr = 1.0, paso, s = 0.0, j = hash(gl_FragCoord.xy); vec3 luz = uColorBruma * (uAmbiente * 0.9 + uSolLuz * (0.12 + 0.5 * uRayos * pow(max(dot(dir, uSolDir), 0.0), 8.0))), suma = vec3(0.0);
    for (int i = 0; i < 14; i++) { float a = pow((float(i) + j) / 14.0, 1.8) * fin, b = pow((float(i) + 1.0 + j) / 14.0, 1.8) * fin; b = min(b, fin); paso = max(b - a, 0.0); vec3 p = uOjo + dir * (a + b) * 0.5; float d = uBruma.x * 0.045 * exp(-max(p.y - uBruma.y, 0.0) / uBruma.z); if (uBruma.w > 0.0) d *= mix(1.0, smoothstep(0.25, 0.75, ruido(p * 0.045 + vec3(uT * 0.25, 0.0, uT * 0.1)) * 0.65 + ruido(p * 0.12 - uT * 0.1) * 0.35) * 2.0, uBruma.w); float t = exp(-d * paso); suma += luz * tr * (1.0 - t); tr *= t; }
    c = c * tr + suma;
    if (uRayos > 0.0 && uSolPantalla.z > 0.0) { vec2 h = (uSolPantalla.xy - vUv) / 20.0, q = vUv + h * j; float r = 0.0, w = 1.0; for (int i = 0; i < 20; i++) { if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) r += step(1.0, texture2D(uFondo, q).r) * w; w *= 0.94; q += h; } float cerca = smoothstep(1.1, 0.0, length((uSolPantalla.xy - vUv) * vec2(uPaso.y / uPaso.x, 1.0))); c += uSolLuz * r / 14.0 * cerca * cerca * uRayos * 0.35 * min(uBruma.x * 2.0, 1.0) * uSolPantalla.z; }
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const LENS = `${COMMON}
uniform mat4 uAntes; uniform vec4 uFoco; uniform float uEstela;
float coc(vec2 uv, float f) { float d = -vista(uv, texture2D(uFondo, uv).r).z; return clamp((abs(d - f) - uFoco.y) / max(uFoco.y + f * 0.5, 1.0), 0.0, 1.0); }
void main() {
  vec3 c = texture2D(uImagen, vUv).rgb;
  if (uFoco.z > 0.0) {
    float f = uFoco.x; if (uFoco.w > 0.5) { f = 1e4; for (int i = 0; i < 5; i++) { vec2 q = vec2(0.5) + 0.04 * vec2(i == 1 ? 1.0 : i == 2 ? -1.0 : 0.0, i == 3 ? 1.0 : i == 4 ? -1.0 : 0.0); f = min(f, -vista(q, texture2D(uFondo, q).r).z); } }
    float m = coc(vUv, f), w = 1.0; vec3 s = c; for (int i = 0; i < 36; i++) { float k = sqrt((float(i) + 0.5) / 36.0), a = float(i) * 2.39996; vec2 q = vUv + vec2(cos(a), sin(a)) * vec2(uPaso.x / uPaso.y, 1.0) * k * 0.014 * uFoco.z; float b = coc(q, f), p = smoothstep(k - 0.25, k, max(min(b, m + 0.15), 0.0)); s += texture2D(uImagen, q).rgb * p; w += p; } c = s / w;
  }
  if (uEstela > 0.0) { vec4 p = uInvVista * vec4(vista(vUv, texture2D(uFondo, vUv).r), 1.0), a = uAntes * p; vec2 v = clamp((vUv - (a.xy / a.w * 0.5 + 0.5)) * uEstela, -0.06, 0.06); if (a.w > 0.0 && length(v / uPaso) > 0.7) { vec3 s = c; for (int i = 1; i < 10; i++) s += texture2D(uImagen, clamp(vUv + v * (float(i) / 9.0 - 0.5), 0.0, 1.0)).rgb; c = s / 10.0; } }
  gl_FragColor = vec4(c, 1.0);
}`;
const DOWN = `varying vec2 vUv; uniform sampler2D uImagen; uniform vec2 uPaso; uniform float uUmbral;
vec3 t(vec2 o) { vec3 c = min(texture2D(uImagen, vUv + o * uPaso).rgb, vec3(12.0)); if (uUmbral >= 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uUmbral, uUmbral + 0.35, l) * max(l - uUmbral * 0.6, 0.0) / max(l, 1e-4); } return c; }
void main() { gl_FragColor = vec4(t(vec2(0.0)) * 0.5 + (t(vec2(1.0)) + t(vec2(-1.0)) + t(vec2(1.0, -1.0)) + t(vec2(-1.0, 1.0))) * 0.125, 1.0); }`;
const UP = `varying vec2 vUv; uniform sampler2D uImagen, uGrande; uniform vec2 uPaso; uniform float uMezcla;
vec3 t(vec2 o) { return texture2D(uImagen, vUv + o * uPaso).rgb; }
void main() { vec3 c = (t(vec2(2.0, 0.0)) + t(vec2(-2.0, 0.0)) + t(vec2(0.0, 2.0)) + t(vec2(0.0, -2.0)) + 2.0 * (t(vec2(1.0)) + t(vec2(-1.0)) + t(vec2(1.0, -1.0)) + t(vec2(-1.0, 1.0)))) / 12.0; gl_FragColor = vec4(mix(texture2D(uGrande, vUv).rgb, c, uMezcla), 1.0); }`;
const LAST = `varying vec2 vUv; uniform sampler2D uImagen, uResplandor; uniform float uBloom, uExpo; uniform vec4 uTono, uVineta; uniform float uMatiz; uniform vec3 uColorV; uniform vec2 uPaso;
void main() {
  vec3 c = texture2D(uImagen, vUv).rgb; if (uBloom > 0.0) c += texture2D(uResplandor, vUv).rgb * uBloom;
  c *= uExpo * uTono.z; c *= vec3(1.0 + 0.22 * uTono.w + 0.1 * uMatiz, 1.0 - 0.14 * uMatiz, 1.0 - 0.22 * uTono.w + 0.1 * uMatiz);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uTono.y), 0.0); c = 0.18 * pow(c / 0.18, vec3(uTono.x));
  // Lo que pasa de blanco se comprime en vez de cortarse: el fuego conserva su tono.
  float m = max(c.r, max(c.g, c.b)); if (m > 0.75) { float t = 0.75 + 0.25 * (1.0 - exp(-(m - 0.75) / 0.6)); c = mix(c * t / m, vec3(t), 0.35 * (1.0 - exp(-(m - 0.75) * 0.25))); }
  if (uVineta.x > 0.0) { vec2 q = (vUv - 0.5) * 2.0; float d = length(q) / 1.4142; c = mix(c, uColorV, smoothstep(uVineta.y, uVineta.y + uVineta.z, d) * uVineta.x); }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`;

export class PostView {
  constructor() {
    const v = (x) => ({ value: x }), V2 = () => v(new THREE.Vector2()), V3 = () => v(new THREE.Vector3()), V4 = () => v(new THREE.Vector4()), cam = { uImagen: v(null), uFondo: v(null), uInvProy: v(new THREE.Matrix4()), uInvVista: v(new THREE.Matrix4()), uPaso: V2(), uOjo: V3() }; this.cam = cam;
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false }), of = (o) => ({ ...cam, uImagen: v(null), ...o });
    this.gi = mat(GI, of({ uRadio: v(2), uProyY: v(1) }));
    this.air = mat(AIR, of({ uRebote: v(null), uGi: V2(), uPasoGi: V2(), uBruma: V4(), uAire: V4(), uRayos: v(0), uT: v(0), uColorBruma: v(new THREE.Color()), uColorAire: v(new THREE.Color()), uSolDir: V3(), uSolLuz: V3(), uAmbiente: V3(), uSolPantalla: V3() }));
    this.lens = mat(LENS, of({ uAntes: v(new THREE.Matrix4()), uFoco: V4(), uEstela: v(0) }));
    this.down = mat(DOWN, { uImagen: v(null), uPaso: V2(), uUmbral: v(-1) }); this.up = mat(UP, { uImagen: v(null), uGrande: v(null), uPaso: V2(), uMezcla: v(0.5) });
    this.last = mat(LAST, { uImagen: v(null), uResplandor: v(null), uBloom: v(0), uExpo: v(1), uTono: v(new THREE.Vector4(1, 1, 1, 0)), uMatiz: v(0), uVineta: V4(), uColorV: v(new THREE.Color()), uPaso: V2() });
    this.scene = new THREE.Scene(); this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.last); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.targets = new Map(); this.before = new THREE.Matrix4(); this.size = new THREE.Vector2();
  }
  target(name, w, h, depth = false, samples = 0) {
    w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h)); let t = this.targets.get(name);
    if (t && t.samples !== samples) { t.dispose(); t = null; }
    if (!t) { t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: depth, ...(depth ? { depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) } : {}) }); this.targets.set(name, t); } else if (t.width !== w || t.height !== h) t.setSize(w, h);
    return t;
  }
  free() { this.targets.forEach((t) => { t.depthTexture?.dispose(); t.dispose(); }); this.targets.clear(); }
  pass(r, material, out) { this.quad.material = material; r.setRenderTarget(out); r.render(this.scene, this.ortho); }
  // `draw(target)` dibuja la escena en esa imagen y devuelve la textura de profundidad.
  render(r, camera, f, look, time, samples, draw) {
    const { x: w, y: h } = r.getDrawingBufferSize(this.size), c = this.cam, main = this.target('escena', w, h, true, samples), depth = draw(main) || main.depthTexture;
    c.uFondo.value = depth; c.uInvProy.value.copy(camera.projectionMatrixInverse); c.uInvVista.value.copy(camera.matrixWorld); c.uPaso.value.set(1 / w, 1 / h); c.uOjo.value.copy(camera.position); let img = main.texture;
    const now = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (f.gi.on || f.volfog.on || f.aerial.on) {
      const u = this.air.uniforms, power = look.power / Math.PI;
      if (f.gi.on) { const k = this.target('gi', w / 2, h / 2); this.gi.uniforms.uImagen.value = img; this.gi.uniforms.uRadio.value = f.gi.radio; this.gi.uniforms.uProyY.value = camera.projectionMatrix.elements[5]; this.pass(r, this.gi, k); u.uRebote.value = k.texture; u.uPasoGi.value.set(1 / k.width, 1 / k.height); }
      u.uGi.value.set(f.gi.on ? f.gi.rebote : 0, f.gi.on ? f.gi.oclusion : 0); u.uImagen.value = img; u.uT.value = time;
      u.uBruma.value.set(f.volfog.on ? f.volfog.densidad : 0, f.volfog.altura, f.volfog.caida, f.volfog.variacion); u.uRayos.value = f.volfog.rayos; u.uColorBruma.value.set(f.volfog.color); u.uAire.value.set(f.aerial.on ? f.aerial.fuerza : 0, f.aerial.distancia, 0, 0); u.uColorAire.value.set(f.aerial.color);
      u.uSolDir.value.copy(look.dir); u.uSolLuz.value.set(look.sun.r * power, look.sun.g * power, look.sun.b * power); const a = look.ambient / Math.PI; u.uAmbiente.value.set(look.up.r * a, look.up.g * a, look.up.b * a);
      const p = new THREE.Vector4(look.dir.x, look.dir.y, look.dir.z, 0).applyMatrix4(now); u.uSolPantalla.value.set((p.x / p.w) * 0.5 + 0.5, (p.y / p.w) * 0.5 + 0.5, p.w > 0 ? THREE.MathUtils.smoothstep(look.dir.y, -0.05, 0.05) : 0);
      const o = this.target('aire', w, h); this.pass(r, this.air, o); img = o.texture;
    }
    const moving = f.motion.on && f.motion.fuerza > 0 && this.ready && !this.before.equals(now);
    if (f.dof.on || moving) { const u = this.lens.uniforms, o = this.target('lente', w, h); u.uImagen.value = img; u.uFoco.value.set(f.dof.enfoque, f.dof.rango / 2, f.dof.on ? f.dof.desenfoque : 0, f.dof.auto); u.uAntes.value.copy(this.before); u.uEstela.value = moving ? f.motion.fuerza : 0; this.pass(r, this.lens, o); img = o.texture; }
    this.before.copy(now); this.ready = true;
    const u = this.last.uniforms; u.uBloom.value = 0;
    if (f.bloom.on && f.bloom.intensidad > 0) {
      const chain = []; let src = img, sw = w, sh = h; const n = Math.max(2, Math.min(6, Math.floor(Math.log2(Math.min(w, h))) - 3));
      for (let i = 0; i < n; i++) { const t = this.target(`b${i}`, sw / 2, sh / 2); this.down.uniforms.uImagen.value = src; this.down.uniforms.uPaso.value.set(1 / sw, 1 / sh); this.down.uniforms.uUmbral.value = i ? -1 : f.bloom.umbral; this.pass(r, this.down, t); chain.push(t); src = t.texture; sw = t.width; sh = t.height; }
      for (let i = n - 2; i >= 0; i--) { const t = this.target(`s${i}`, chain[i].width, chain[i].height); this.up.uniforms.uImagen.value = src; this.up.uniforms.uGrande.value = chain[i].texture; this.up.uniforms.uPaso.value.set(0.5 / t.width, 0.5 / t.height); this.up.uniforms.uMezcla.value = 0.35 + 0.5 * f.bloom.radio; this.pass(r, this.up, t); src = t.texture; }
      u.uResplandor.value = src; u.uBloom.value = f.bloom.intensidad * 1.6;
    }
    const g = f.grading, k = f.vignette; u.uImagen.value = img; u.uExpo.value = f.exposure.on ? 2 ** f.exposure.valor : 1; if (g.on) u.uTono.value.set(g.contraste, g.saturacion, g.brillo, g.temperatura); else u.uTono.value.set(1, 1, 1, 0); u.uMatiz.value = g.on ? g.matiz : 0;
    u.uVineta.value.set(k.on ? k.fuerza : 0, k.tamano * 0.9, k.suavidad, 0); u.uColorV.value.set(k.color); this.pass(r, this.last, null); return moving;
  }
}
