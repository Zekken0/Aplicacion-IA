import * as THREE from 'three';
import SKY from './cielo.glsl?raw';

// El cielo de Entorno Studio dibujado aquí mismo sobre un panorama, para ver al momento lo que se cambia.
// Se pinta por franjas, una por imagen, y solo cuando hace falta: en reposo no gasta nada.
const FRAG = `precision highp float; precision highp int; precision highp sampler2D;
${SKY}
uniform vec3 uSol; uniform float uTiempo; uniform int uPasos; uniform vec2 uMedida; uniform vec4 uVista; out vec4 color;
void main() {
  vec2 uv = uVista.xy + gl_FragCoord.xy / uMedida * uVista.zw; float lon = (uv.x - 0.75) * 6.28318531, lat = (uv.y - 0.5) * 3.14159265;
  vec3 dir = sky_pixel_dir(vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)));
  vec4 nubes = sky_clouds(dir, uSol, uTiempo, sky_pixel > 0.5 ? 0.5 : dither_at(gl_FragCoord.xy), uPasos);
  vec3 c = sky_back(dir, uSol, uTiempo) + clima_detras(dir) + sky_discs(dir, uSol);
  c = sky_finish(clima_delante(c * (1.0 - nubes.a) + nubes.rgb, dir, uSol, nubes.a));
  color = vec4(clamp(c, 0.0, 60000.0), 1.0);
}`;
const SIZE = { baja: [1024, 22], media: [1536, 32], alta: [2048, 40] };
const target = (w, type = THREE.HalfFloatType) => { const t = new THREE.WebGLRenderTarget(w, w / 2, { type, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: type === THREE.FloatType ? THREE.NearestFilter : THREE.LinearFilter, magFilter: type === THREE.FloatType ? THREE.NearestFilter : THREE.LinearFilter, generateMipmaps: false }); t.scissorTest = true; return t; };
export const dirOf = (el, az) => { const e = THREE.MathUtils.degToRad(el), a = THREE.MathUtils.degToRad(az); return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); };

export class LiveSky {
  constructor(renderer) { this.renderer = renderer; this.entries = new Map(); this.quality = 'media'; this.time = 0; this.moving = false; this.active = []; }
  // Compila sin parar la app. Mientras tanto se ve el panorama de siempre.
  load() {
    return (this.loading ||= (async () => {
      const noise = await new THREE.TextureLoader().loadAsync('entorno/ruido_nubes.png'); noise.generateMipmaps = false; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.flipY = false; noise.colorSpace = THREE.NoColorSpace;
      this.uniforms = { ruido_nubes: { value: noise }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uTiempo: { value: 0 }, uPasos: { value: 24 }, uMedida: { value: new THREE.Vector2() }, uVista: { value: new THREE.Vector4(0, 0, 1, 1) } };
      for (const m of SKY.matchAll(/^uniform (float|vec3) (\w+);/gm)) this.uniforms[m[2]] = { value: m[1] === 'float' ? 0 : new THREE.Vector3() };
      this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uniforms, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG }));
      this.quad.frustumCulled = false; this.scene.add(this.quad); await this.renderer.compileAsync(this.scene, this.camera);
      const gl = this.renderer.getContext(), p = this.renderer.properties.get(this.quad.material).currentProgram?.program; if (p && !gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      this.small = target(64, THREE.FloatType); this.ready = true;
    })());
  }
  // Valores del cielo y del clima a los del dibujo.
  values(eff, sun) {
    const out = { uSol: sun }, c = eff.clima, lin = (v) => { const k = new THREE.Color().setRGB(v[1], v[2], v[3], THREE.SRGBColorSpace); return new THREE.Vector3(k.r, k.g, k.b); };
    for (const [k, v] of Object.entries(eff.cielo)) if (this.uniforms[k]) out[k] = Array.isArray(v) ? lin(v) : Number(v);
    const on = c ? c.intensidad : 0; for (const k of ['aurora', 'arcoiris', 'tornado']) out[k] = (c?.[k] || 0) * on;
    if (c) { for (const k of ['aurora_color_a', 'aurora_color_b', 'rayos_color']) out[k] = lin(c[k]); out.tornado_azimut = c.tornado_azimut; for (const k of ['tornado_claro', 'tornado_oscuro']) out[k] = new THREE.Vector3(...c[k].slice(1)); out.niebla_color = lin(c.niebla_color).multiplyScalar(c.claridad); }
    out.niebla_cielo = c?.niebla_activa ? c.niebla_cielo * on : 0; out.destello = 0; out.rayo_azimut = 0; out.rayo_semilla = 0; return out;
  }
  use(values, steps, size, time) {
    for (const [k, v] of Object.entries(values)) { const u = this.uniforms[k]; if (v?.isVector3) u.value.copy(v); else u.value = v; }
    this.uniforms.uPasos.value = steps; this.uniforms.uMedida.value.set(size, size / 2); this.uniforms.uTiempo.value = time; this.uniforms.fase_cielo.value = (time * 0.1) % 256;
  }
  // Pinta las filas de a hasta b (0 abajo, 1 arriba).
  paint(rt, a, b) {
    const R = this.renderer, old = R.getRenderTarget(), auto = R.autoClear, h = rt.height, y = Math.floor(a * h); rt.scissor.set(0, y, rt.width, Math.ceil(b * h) - y);
    R.autoClear = false; R.setRenderTarget(rt); R.render(this.scene, this.camera); R.setRenderTarget(old); R.autoClear = auto;
  }
  // Prepara un cielo: una versión rápida ya, y la buena después, poco a poco.
  prepare(id, eff, sun) {
    let e = this.entries.get(id); if (!e) this.entries.set(id, (e = { quick: target(512) }));
    const values = this.values(eff, sun), key = JSON.stringify(values); if (e.key === key) return e;
    e.key = key; e.values = values; e.tex = e.quick.texture; e.row = null; e.stale = performance.now(); e.dark = sun.y < 0; e.mobile = eff.cielo.cloud_speed > 0 || eff.cielo.cloud_evolve > 0;
    this.use(values, 14, 512, this.time); this.paint(e.quick, 0.49, 1); this.measure(e); return e;
  }
  measure(e) {
    this.use(e.values, 10, 64, this.time); this.paint(this.small, 0, 1); const px = new Float32Array(64 * 16 * 4), H = [0, 0, 0]; this.renderer.readRenderTargetPixels(this.small, 0, 16, 64, 16, px); let mean = 0;
    for (let i = 0; i < px.length; i += 4) { mean += Math.min(3, (px[i] + px[i + 1] + px[i + 2]) / 3); if (i < 256) for (let k = 0; k < 3; k++) H[k] += Math.min(4, px[i + k]) / 64; } e.mean = mean / (64 * 16); e.low = H;
  }
  // Una franja más. Devuelve true cuando hay una imagen nueva que enseñar.
  step(now, dt, awake) {
    if (!this.ready) return false; const move = this.moving && awake; if (move) this.time += dt;
    const e = this.active.find((x) => x.row !== undefined && x.row !== false && now - x.stale > 160) || (move ? this.active.filter((x) => x.mobile).sort((a, b) => (a.drawn || 0) - (b.drawn || 0))[0] : null); if (!e) return false;
    const [wide, steps] = SIZE[this.quality], full = e.dark ? Math.min(3072, wide * 1.5) : wide, size = move ? wide / 2 : full, bands = move ? 5 : 16;
    if (!e.row || e.size !== size) { e.row = 0; e.size = size; e.at = this.time; const k = move ? 'spare' : 'back'; if (this[k]?.width !== size) { this[k]?.dispose(); this[k] = target(size); } e.into = k; }
    const from = 0.49 + (0.51 * e.row) / bands; this.use(e.values, move ? 18 : steps, size, e.at); this.paint(this[e.into], from, Math.min(1, 0.49 + (0.51 * (e.row + 1)) / bands)); e.row++;
    if (e.row < bands) return false;
    const old = e.front; e.front = this[e.into]; this[e.into] = old?.width === size ? old : null; if (old && old.width !== size) old.dispose(); e.tex = e.front.texture; e.drawn = now; e.row = move ? null : false; e.still = !move; return true;
  }
  setMoving(on) { this.moving = on; for (const e of this.entries.values()) { e.row = null; e.stale = 0; } }
  setQuality(q) { if (q !== this.quality) { this.quality = q; for (const e of this.entries.values()) e.row = null; } }
  forget(ids) { for (const [k, e] of this.entries) if (!ids.has(k)) { e.quick.dispose(); e.front?.dispose(); this.entries.delete(k); } }
  // Vista pequeña de un cielo, mirando un poco al lado del sol o de la luna.
  thumb(eff, sun, look, gain, canvas) {
    const w = 208, h = 132, rt = (this.view ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false })), px = new Float32Array(w * h * 4), lon = Math.atan2(look.z, look.x) / 6.28318531 + 0.75; rt.scissorTest = true;
    const v = this.values(eff, sun); if (eff.clima?.rayos_activos) Object.assign(v, { destello: 0.8, rayo_azimut: Math.atan2(look.x, look.z) - 0.55, rayo_semilla: 5 }); // en la miniatura, un rayo
    this.use(v, 22, w, 0); this.uniforms.uMedida.value.set(w, h); this.uniforms.uVista.value.set(lon - 0.1, 0.5, 0.3, 0.38); this.paint(rt, 0, 1); this.uniforms.uVista.value.set(0, 0, 1, 1);
    this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); let mean = 0; for (let i = 0; i < px.length; i += 4) mean += Math.min(3, (px[i] + px[i + 1] + px[i + 2]) / 3); mean /= w * h; const k = gain(mean), im = new ImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; for (let c = 0; c < 3; c++) { const v = Math.min(1, px[a + c] * k); im.data[b + c] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); } im.data[b + 3] = 255; }
    canvas.width = w; canvas.height = h; canvas.getContext('2d').putImageData(im, 0, 0);
  }
  // Panorama completo en formato HDR (RGBE), para Unity y Unreal.
  bake(eff, sun, w = 2048) {
    const rt = target(w, THREE.FloatType), h = w / 2, px = new Float32Array(w * h * 4); this.use(this.values(eff, sun), 40, w, 0); for (let i = 0; i < 16; i++) this.paint(rt, i / 16, (i + 1) / 16);
    this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose(); return toHdr(px, w, h);
  }
}
// El programa empieza sus panoramas donde este: la primera columna es la misma.
export function toHdr(px, w, h) {
  const head = new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`), out = new Uint8Array(head.length + w * h * 4); out.set(head); let o = head.length;
  for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++, o += 4) { const i = (y * w + x) * 4, m = Math.max(px[i], px[i + 1], px[i + 2]); if (m < 1e-32) continue; const e = Math.ceil(Math.log2(m) + 1e-9), k = 256 / 2 ** e; for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, px[i + c] * k); out[o + 3] = e + 128; }
  return out;
}
