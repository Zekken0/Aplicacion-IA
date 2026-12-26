import * as THREE from 'three';
import WATER from './agua.glsl?raw';
import { styleUniforms, applyStyle } from './waterView.js';

// Vista desde dentro del agua: se dibuja la escena en una imagen y se le aplica lo que
// hace bajo_el_agua.gdshader. Solo cuesta mientras la cámara está sumergida.
const FRAG = `
uniform highp float uT; uniform float uNivel; uniform vec3 uOjo; uniform sampler2D uEscena; uniform highp sampler2D uFondo; uniform mat4 uInvProy, uInvVista; varying vec2 vUv;
${WATER}
vec3 mundo(vec2 uv, float z) { vec4 p = uInvProy * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return (uInvVista * vec4(p.xyz / p.w, 1.0)).xyz; }
void main() {
  vec3 lente = uOjo + normalize(mundo(vUv, 0.5) - uOjo) * 0.35;
  float level = uNivel + water_displace(lente.xz, uT).y, line = lente.y - level;
  if (line > 0.0) { gl_FragColor = vec4(texture2D(uEscena, vUv).rgb, 1.0); }
  else {
    vec2 q = clamp(vUv + vec2(sin(vUv.y * 14.0 + uT * 1.6), cos(vUv.x * 12.0 + uT * 1.3)) * 0.004 * under_distort, 0.001, 0.999);
    vec3 hit = mundo(q, texture2D(uFondo, q).r), dir = normalize(hit - uOjo);
    float dist = min(length(hit - uOjo), 300.0), arriba = dir.y > 0.001 ? max(level - uOjo.y, 0.0) / dir.y : 10000.0;
    bool superficie = arriba < dist; dist = min(dist, arriba);
    vec3 fog = under_color * (sol_luz * max(sol_dir.y, 0.0) * 0.42 + ambiente * 0.6) * mix(0.35, 1.25, smoothstep(-0.8, 0.9, dir.y)) * exp(-max(level - uOjo.y, 0.0) * 0.6 / under_visibility) * 1.5;
    vec3 tr = under_transmit(dist), c = fog * (vec3(1.0) - tr), escena = texture2D(uEscena, q).rgb;
    c += (under_color * 0.6 + vec3(0.4)) * sol_luz * under_rays(uOjo, dir, dist, level, sol_dir, uT, dither_at(gl_FragCoord.xy)) * 0.35;
    c += glow_color * glow_strength * 0.03;
    if (superficie) c += escena * tr;
    else { float depth = max(level - hit.y, 0.0); c += escena * (vec3(1.0) + water_caustics(hit, sol_dir, depth, uT, 1.0) * 1.5) * under_transmit(depth * 0.35) * tr; }
    float borde = smoothstep(-0.02, 0.0, line);
    gl_FragColor = vec4(c * (1.0 - 0.65 * borde), 1.0);
  }
  #include <colorspace_fragment>
}`;

export class UnderwaterView {
  constructor(water) {
    this.uniforms = { ...water.uniforms, ...styleUniforms(), uNivel: { value: 0 }, uEscena: { value: null }, uFondo: { value: null }, uInvProy: { value: new THREE.Matrix4() }, uInvVista: { value: new THREE.Matrix4() } };
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG }));
    quad.frustumCulled = false; this.scene.add(quad);
  }
  render(renderer, scene, camera, level, values, out = null) {
    if (values !== this.values) { this.values = values; applyStyle(this.uniforms, values, 300); }
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!this.target) { this.target = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(s.x, s.y, THREE.FloatType) }); this.uniforms.uEscena.value = this.target.texture; this.uniforms.uFondo.value = this.target.depthTexture; }
    else if (this.target.width !== s.x || this.target.height !== s.y) this.target.setSize(s.x, s.y);
    this.uniforms.uNivel.value = level; this.uniforms.uInvProy.value.copy(camera.projectionMatrixInverse); this.uniforms.uInvVista.value.copy(camera.matrixWorld);
    renderer.setRenderTarget(this.target); renderer.render(scene, camera); renderer.setRenderTarget(out); renderer.render(this.scene, this.camera); return this.target.depthTexture;
  }
}
