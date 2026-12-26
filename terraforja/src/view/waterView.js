import * as THREE from 'three';
import WATER from './agua.glsl?raw';
import { SKY_GLSL } from './skyView.js';

const COMMON = `
uniform float uT, uTam, uRes, uNivel; uniform highp sampler2D uAlturas; uniform vec3 uOjo;
varying vec3 v_rest; varying vec3 v_world;
${WATER}`;

const VERT = `${COMMON}
uniform vec3 uCentro;
void main() {
  #ifdef USE_INSTANCING
    v_rest = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
  #else
    v_rest = vec3(position.x + uCentro.x, uNivel, position.z + uCentro.z);
  #endif
  // Las olas que no caben en la malla se apagan con la distancia.
  v_world = v_rest + water_waves(v_rest.xz, uT, (0.5 + distance(uOjo, v_rest) / 22.0) * (1.0 - 0.9 * low_poly));
  gl_Position = projectionMatrix * viewMatrix * vec4(v_world, 1.0);
}`;

const FRAG = `${COMMON}
${SKY_GLSL}
uniform vec3 uNiebla; uniform float uDensidad;
float punto(ivec2 p) { return texelFetch(uAlturas, clamp(p, ivec2(0), ivec2(int(uRes) - 1)), 0).r; }
float suelo(vec2 p) {
  vec2 g = clamp((p / uTam + 0.5) * (uRes - 1.0), vec2(0.0), vec2(uRes - 1.001)); ivec2 i = ivec2(g); vec2 f = fract(g);
  return mix(mix(punto(i), punto(i + ivec2(1, 0)), f.x), mix(punto(i + ivec2(0, 1)), punto(i + ivec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = water_pixel(v_rest.xz), flow = water_flow_dir() * flow_speed;
  vec3 v = normalize(uOjo - v_world); float dist = distance(uOjo, v_world);
  vec4 wave = water_wave(p, uT, dist); vec3 wn = wave.xyz;
  if (low_poly > 0.001) { vec3 f = normalize(cross(dFdx(v_world), dFdy(v_world))); wn = normalize(mix(wn, f.y < 0.0 ? -f : f, low_poly)); }
  wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.85 * smoothstep(40.0, 260.0, dist)));
  vec3 n = water_normal(p, wn, flow, uT, dist);
  if (dot(n, v) < 0.0) n = reflect(n, v);
  float crest = wave.w / max(wave_height * 0.5, 0.05), hondo = max(v_world.y - suelo(v_rest.xz), 0.0);
  // El fondo sale del mapa de alturas: así no hace falta dibujar la escena dos veces.
  vec3 baja = refract(-v, n, 0.75); baja.y = min(baja.y, -0.25);
  vec3 toca = v_world + baja * (hondo / -baja.y);
  float depth = max(v_world.y - suelo(toca.xz), 0.0) * 0.6 + hondo * 0.4, path = min(depth / -baja.y, 200.0);
  vec3 trans = water_transmit(path);
  float foam = water_foam(p, flow, hondo, crest, uT, dist), fr = clamp(water_fresnel(dot(n, v)) * reflection, 0.0, 1.0);
  vec3 caus = water_caustics(toca, sol_dir, depth, uT, (1.0 - water_far(dist)) * luma(trans));
  vec3 albedo = mix(water_body(depth) * (1.0 - luma(trans)) * 0.95, foam_color * 0.9, foam);
  vec3 c = albedo * (sol_luz * (0.35 + 0.65 * max(dot(n, sol_dir), 0.0)) + ambiente);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  c += min(cielo(r), vec3(0.95)) * min(fr, 0.72) * (1.0 - foam) * (1.0 - 0.7 * water_stylize);
  c += min(water_glint(n, sol_dir, v), 2.0) * sol_luz * (1.0 - 0.8 * smoothstep(60.0, 400.0, dist)) * (1.0 - foam);
  c += shallow_color * sol_luz * water_backlight(sol_dir, v, crest) * 0.5;
  c += glow_color * glow_strength * (foam * 0.7 + luma(caus) * 0.35 * luma(trans) + glow_base);
  c += caus * trans * 0.18 * (1.0 - foam);
  float ve = luma(trans) * (1.0 - foam) * (1.0 - fr), nf = 1.0 - exp(-uDensidad * uDensidad * dist * dist);
  gl_FragColor = vec4(mix(c, uNiebla, nf), 1.0);
  #include <colorspace_fragment>
  gl_FragColor.a = ve * (1.0 - nf); // cuánto se ve de lo que hay debajo
}`;

// Rejilla de anillos alrededor de la cámara: fina de cerca y abierta a lo lejos.
function grid(rings = 90, sides = 128, r0 = 0.6, r1 = 9000) {
  const pos = [0, 0, 0], idx = [];
  for (let k = 0; k < rings; k++) { const r = r0 * (r1 / r0) ** (k / (rings - 1)); for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < sides; i++) idx.push(0, 1 + ((i + 1) % sides), 1 + i);
  for (let k = 0; k < rings - 1; k++) for (let i = 0; i < sides; i++) { const a = 1 + k * sides + i, b = 1 + k * sides + ((i + 1) % sides); idx.push(a, b, a + sides, b, b + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

export class WaterView {
  constructor(sky) {
    this.uniforms = { ...sky.uniforms, uT: { value: 0 }, uTam: { value: 512 }, uRes: { value: 2 }, uNivel: { value: 0 }, uAlturas: { value: null }, uOjo: { value: new THREE.Vector3() }, uCentro: { value: new THREE.Vector3() }, uNiebla: { value: new THREE.Color() }, uDensidad: { value: 0 }, sol_dir: { value: new THREE.Vector3(0, 1, 0) }, sol_luz: { value: new THREE.Vector3(1, 1, 1) }, ambiente: { value: new THREE.Vector3(0.4, 0.4, 0.4) } };
    for (const [, t, n] of WATER.matchAll(/^uniform (float|vec3) (\w+);/gm)) this.uniforms[n] ||= { value: t === 'float' ? 0 : new THREE.Vector3() };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.material.isWater = true;
    this.mesh = new THREE.Mesh(grid(), this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  setTerrain(t) {
    this.uniforms.uAlturas.value?.dispose();
    const x = new THREE.DataTexture(t.heights, t.res, t.res, THREE.RedFormat, THREE.FloatType); x.needsUpdate = true;
    this.uniforms.uAlturas.value = x; this.uniforms.uTam.value = t.size; this.uniforms.uRes.value = t.res;
  }
  heightsChanged() { if (this.uniforms.uAlturas.value) this.uniforms.uAlturas.value.needsUpdate = true; }
  // Valores de un estilo de Entorno Studio.
  setStyle(p, detail) {
    const c = new THREE.Color();
    for (const [k, v] of Object.entries(p)) { const u = this.uniforms[k]; if (!u) continue; if (Array.isArray(v)) { c.setRGB(v[1], v[2], v[3], THREE.SRGBColorSpace); u.value.set(c.r, c.g, c.b); } else u.value = v; }
    this.uniforms.lod_distance.value = detail;
  }
  update(camera) { const u = this.uniforms; u.uOjo.value.copy(camera); u.uCentro.value.set(Math.round(camera.x / 4) * 4, 0, Math.round(camera.z / 4) * 4); }
}
export const lakeGeometry = () => { const g = new THREE.RingGeometry(0.01, 5, 48, 14).rotateX(-Math.PI / 2); return g; };
