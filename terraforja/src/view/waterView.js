import * as THREE from 'three';
import WATER from './agua.glsl?raw';
import { SKY_GLSL } from './skyView.js';

const COMMON = `
uniform float uT, uTam, uRes, uNivel; uniform highp sampler2D uAlturas; uniform vec3 uOjo;
varying vec3 v_rest; varying vec3 v_world; varying vec2 v_sitio, v_rumbo;
${WATER}`;

const VERT = `${COMMON}
uniform vec3 uCentro; attribute vec2 sitio, rumbo;
void main() {
  v_sitio = sitio; v_rumbo = rumbo;
  #ifdef USE_INSTANCING
    v_rest = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
  #else
    v_rest = vec3(position.x + uCentro.x, uNivel, position.z + uCentro.z);
  #endif
  // Las olas que no caben en la malla se apagan con la distancia.
  v_world = v_rest + water_waves(v_rest.xz, uT, (0.5 + distance(uOjo, v_rest) / 22.0) * (1.0 - 0.9 * low_poly));
  if (uGolpes > 0) v_world.y += water_drops(v_rest.xz, uT);
  gl_Position = projectionMatrix * viewMatrix * vec4(v_world, 1.0);
}`;

const FRAG = `${COMMON}
${SKY_GLSL}
uniform vec3 uNiebla; uniform float uDensidad, uModoZona; uniform sampler2D uZonas;
// Reparto entre aguas que se tocan: 1 = el mar, que deja sitio; 2 = una zona, que entra poco a poco.
float reparto() {
  if (uModoZona < 0.5) return 1.0;
  vec2 q = v_rest.xz / uTam + 0.5; float m = any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0))) ? 0.0 : smoothstep(0.1, 0.9, texture2D(uZonas, q).r);
  return uModoZona < 1.5 ? 1.0 - m : m;
}
float punto(ivec2 p) { return texelFetch(uAlturas, clamp(p, ivec2(0), ivec2(int(uRes) - 1)), 0).r; }
float suelo(vec2 p) {
  vec2 g = clamp((p / uTam + 0.5) * (uRes - 1.0), vec2(0.0), vec2(uRes - 1.001)); ivec2 i = ivec2(g); vec2 f = fract(g);
  float h = mix(mix(punto(i), punto(i + ivec2(1, 0)), f.x), mix(punto(i + ivec2(0, 1)), punto(i + ivec2(1, 1)), f.x), f.y);
  // Fuera del mapa no hay alturas: se hunde poco a poco en vez de estirar el borde.
  return mix(h, min(h, uNivel - 30.0), smoothstep(0.0, uTam * 0.8 + 40.0, length(max(abs(p) - uTam * 0.5, vec2(0.0)))));
}
void main() {
  float parte = reparto(); if (parte < 0.004) discard;
  // En un río el dibujo sigue el cauce: x = a lo ancho, y = metros recorridos.
  bool rio = dot(v_rumbo, v_rumbo) > 0.01; vec2 rum = rio ? normalize(v_rumbo) : vec2(0.0, 1.0), lado = vec2(-rum.y, rum.x);
  vec2 p = water_pixel(rio ? v_sitio : v_rest.xz), flow = rio ? vec2(0.0, flow_speed) : water_flow_dir() * flow_speed;
  vec3 v = normalize(uOjo - v_world); float dist = distance(uOjo, v_world);
  vec4 wave = water_wave(p, uT, dist); vec3 wn = wave.xyz;
  if (low_poly > 0.001) { vec3 f = normalize(cross(dFdx(v_world), dFdy(v_world))); f = f.y < 0.0 ? -f : f; if (rio) f = vec3(dot(f.xz, lado), f.y, dot(f.xz, rum)); wn = normalize(mix(wn, f, low_poly)); }
  wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.85 * smoothstep(40.0, 260.0, dist)));
  vec3 n = water_normal(p, wn, flow, uT, dist); if (rio) n = vec3(lado.x * n.x + rum.x * n.z, n.y, lado.y * n.x + rum.y * n.z);
  if (uOjo.y < v_world.y - 0.02 && dot(n, v) < 0.0) { // vista desde abajo: espejo fuera de la ventana de Snell
    float tir = water_mirror_below(n, v); vec3 hondo = under_color * (sol_luz * max(sol_dir.y, 0.0) * 0.35 + ambiente * 0.6);
    gl_FragColor = vec4(hondo * (0.8 + 0.5 * n.x) * tir, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * parte, mix(1.0, 1.0 - tir, parte)); return;
  }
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
  gl_FragColor = vec4(gl_FragColor.rgb * parte, mix(1.0, ve * (1.0 - nf), parte)); // el alfa es cuánto se ve de lo que hay debajo
}`;

// Rejilla de anillos alrededor de la cámara: fina de cerca y abierta a lo lejos.
function grid(rings = 90, sides = 128, r0 = 0.6, r1 = 9000) {
  const pos = [0, 0, 0], idx = [];
  for (let k = 0; k < rings; k++) { const r = r0 * (r1 / r0) ** (k / (rings - 1)); for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < sides; i++) idx.push(0, 1 + ((i + 1) % sides), 1 + i);
  for (let k = 0; k < rings - 1; k++) for (let i = 0; i < sides; i++) { const a = 1 + k * sides + i, b = 1 + k * sides + ((i + 1) % sides); idx.push(a, b, a + sides, b, b + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// Gotas de las salpicaduras: 48 cuadrados por golpe que miran a la cámara.
function splashGeometry() {
  const pos = [], idx = [];
  for (let i = 0; i < 16 * 48; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(x, y, i); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const DROP_VERT = `${COMMON}\nvarying vec2 esquina;\nvoid main() { esquina = position.xy; vec3 ojo = uOjo - vec3(0.0, uNivel, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(splash_corner(position, ojo, uT) + vec3(0.0, uNivel, 0.0), 1.0); }`;
const DROP_FRAG = `${COMMON}\nvarying vec2 esquina;\nvoid main() {
  vec2 s = splash_shape(esquina); if (s.x < 0.01) discard;
  gl_FragColor = vec4(foam_color * (sol_luz * 0.45 * (0.6 + 0.4 * esquina.y) + ambiente) + sol_luz * s.y + glow_color * glow_strength * 0.5, s.x);
  #include <colorspace_fragment>
}`;

// Uniformes con los ajustes de un agua. Cada zona tiene los suyos; el resto se comparte.
export const styleUniforms = () => Object.fromEntries([...WATER.matchAll(/^uniform (float|vec3) (\w+);/gm)].filter(([, , n]) => !['sol_dir', 'sol_luz', 'ambiente'].includes(n)).map(([, t, n]) => [n, { value: t === 'float' ? 0 : new THREE.Vector3() }]));
export function applyStyle(uniforms, p, detail) {
  const c = new THREE.Color();
  for (const [k, v] of Object.entries(p)) { const u = uniforms[k]; if (!u) continue; if (Array.isArray(v)) { c.setRGB(v[1], v[2], v[3], THREE.SRGBColorSpace); u.value.set(c.r, c.g, c.b); } else u.value = v; }
  uniforms.lod_distance.value = Math.min(p.lod_distance ?? detail, detail);
}

export class WaterView {
  constructor(sky) {
    this.uniforms = { ...sky.uniforms, uT: { value: 0 }, uTam: { value: 512 }, uRes: { value: 2 }, uNivel: { value: 0 }, uAlturas: { value: null }, uOjo: { value: new THREE.Vector3() }, uCentro: { value: new THREE.Vector3() }, uNiebla: { value: new THREE.Color() }, uDensidad: { value: 0 }, sol_dir: { value: new THREE.Vector3(0, 1, 0) }, sol_luz: { value: new THREE.Vector3(1, 1, 1) }, ambiente: { value: new THREE.Vector3(0.4, 0.4, 0.4) } };
    const blank = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); blank.needsUpdate = true;
    Object.assign(this.uniforms, styleUniforms(), { uZonas: { value: blank }, uModoZona: { value: 0 } }); this.bodies = new Map();
    this.uniforms.drops = { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }; this.uniforms.uGolpes = { value: 0 };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.material.isWater = true; this.next = 0;
    this.drops = new THREE.Mesh(splashGeometry(), new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, ...styleUniforms(), uNivel: { value: 0 } }, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.drops.frustumCulled = false; this.drops.renderOrder = 6; this.drops.visible = false;
    this.mesh = new THREE.Mesh(grid(), this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  setTerrain(t) {
    this.uniforms.uAlturas.value?.dispose();
    const x = new THREE.DataTexture(t.heights, t.res, t.res, THREE.RedFormat, THREE.FloatType); x.needsUpdate = true;
    this.uniforms.uAlturas.value = x; this.uniforms.uTam.value = t.size; this.uniforms.uRes.value = t.res;
  }
  heightsChanged() { if (this.uniforms.uAlturas.value) this.uniforms.uAlturas.value.needsUpdate = true; }
  // Golpe en el agua: ondas, espuma y gotas durante unos segundos.
  hit(x, z, force, level, values) {
    if (values) applyStyle(this.drops.material.uniforms, values, 40);
    const u = this.uniforms; u.drops.value[this.next].set(x, z, u.uT.value, force); this.next = (this.next + 1) % 16; this.last = u.uT.value; u.uGolpes.value = 16; this.drops.visible = this.drops.material.uniforms.splash_drops.value > 0; this.drops.material.uniforms.uNivel.value = level;
  }
  setStyle(p, detail) { applyStyle(this.uniforms, p, detail); }
  // Material propio de una zona, lago o río.
  body(id) {
    if (!this.bodies.has(id)) { const m = this.material.clone(); m.uniforms = { ...this.uniforms, ...styleUniforms(), uModoZona: { value: 0 } }; m.isWater = true; this.bodies.set(id, m); }
    return this.bodies.get(id);
  }
  // Dónde hay zonas propias, para que el mar les deje sitio.
  clearBodies() { this.bodies.forEach((m) => m.dispose()); this.bodies.clear(); }
  setMask(data, n) {
    const u = this.uniforms.uZonas; if (u.value.image.width !== n) { u.value.dispose(); u.value = new THREE.DataTexture(data, n, n, THREE.RedFormat); u.value.minFilter = u.value.magFilter = THREE.LinearFilter; u.value.unpackAlignment = 1; } else u.value.image.data = data; u.value.needsUpdate = true;
  }
  update(camera) { const u = this.uniforms; if (u.uGolpes.value && u.uT.value - this.last > 6.5) { u.uGolpes.value = 0; this.drops.visible = false; } u.uOjo.value.copy(camera); u.uCentro.value.set(Math.round(camera.x / 4) * 4, 0, Math.round(camera.z / 4) * 4); }
}
export const lakeGeometry = (radius) => new THREE.RingGeometry(0.01, radius, 64, Math.min(40, Math.max(10, Math.round(radius / 1.5)))).rotateX(-Math.PI / 2);
