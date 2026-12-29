import * as THREE from 'three';
import { hookWith } from './surfaceFx.js';

// Un árbol visto de lejos: su foto desde ocho lados sobre un cuadro que mira a la cámara. Son dos triángulos en vez
// de miles, y como guarda también hacia dónde mira cada hoja, le siguen dando el sol, la niebla y la nieve.
const TILE = 256, COLS = 4, ROWS = 2, N = COLS * ROWS, PAD = 0.03;
const VERTEX = `
  vec3 ojoL = (inverse(modelMatrix
  #ifdef USE_INSTANCING
    * instanceMatrix
  #endif
  ) * vec4(cameraPosition, 1.0)).xyz; vec3 haciaL = normalize(ojoL - vec3(uCarta.x, uAlto.x + uAlto.y * 0.5, uCarta.y));
  vec2 lado = normalize(haciaL.xz + vec2(0.0, 1e-5)); vec3 der = vec3(lado.y, 0.0, -lado.x), arr = normalize(mix(vec3(0.0, 1.0, 0.0), cross(haciaL, der), 0.65));
  float cara = mod(floor(atan(lado.x, lado.y) / 0.78539816 + 0.5), 8.0); vec2 cartaUv = (vec2(mod(cara, 4.0), floor(cara / 4.0)) + vec2(position.x + 0.5, position.y)) / vec2(4.0, 2.0);
  vec3 cartaP = vec3(uCarta.x, uAlto.x, uCarta.y) + der * position.x * uCarta.z + arr * position.y * uAlto.y;`;
const place = (s, uniforms) => {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uCarta; uniform vec2 uAlto;').replace('#include <uv_vertex>', `#include <uv_vertex>\n${VERTEX}\n#ifdef USE_MAP\n vMapUv = cartaUv;\n#endif`).replace('#include <begin_vertex>', 'vec3 transformed = cartaP;');
};

const quad = (box, w) => {
  const g = new THREE.BufferGeometry(), c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y; g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(c.x - w / 2, box.min.y, c.z - w / 2), new THREE.Vector3(c.x + w / 2, box.max.y, c.z + w / 2)); g.boundingSphere = new THREE.Sphere(c.clone(), Math.hypot(w, h) / 2); return g;
};
const shoot = (renderer, parts, box, w, make, clear) => {
  const rt = new THREE.WebGLRenderTarget(COLS * TILE, ROWS * TILE, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: make.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, anisotropy: 4 }), scene = new THREE.Scene(), own = [], c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y, far = Math.hypot(w, h) * 2;
  for (const p of parts) { const m = make(p.material); own.push(m); const o = new THREE.Mesh(p.geometry, m); o.frustumCulled = false; scene.add(o); }
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.01, far * 2), old = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, shadow = renderer.shadowMap.needsUpdate;
  renderer.setClearColor(clear, 0); renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.clear();
  for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; cam.position.set(c.x + Math.sin(a) * far, c.y, c.z + Math.cos(a) * far); cam.lookAt(c); cam.updateMatrixWorld(); rt.viewport.set((k % COLS) * TILE, Math.floor(k / COLS) * TILE, TILE, TILE); renderer.setRenderTarget(rt); renderer.render(scene, cam); }
  rt.viewport.set(0, 0, COLS * TILE, ROWS * TILE); renderer.setRenderTarget(old); renderer.setClearColor(color, alpha); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = shadow; own.forEach((m) => m.dispose()); return rt;
};
const flat = (m) => new THREE.MeshBasicMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, alphaTest: m.alphaTest, side: m.side, fog: false }); flat.srgb = true;
const facing = (m) => new THREE.ShaderMaterial({ uniforms: { map: { value: m.map }, corte: { value: m.map ? m.alphaTest || 0 : -1 } }, side: m.side, vertexShader: 'varying vec2 vU; varying vec3 vN; void main() { vU = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform float corte; varying vec2 vU; varying vec3 vN; void main() { if (corte >= 0.0 && texture2D(map, vU).a < corte) discard; vec3 n = normalize(vN)${m.side === THREE.DoubleSide ? ' * (gl_FrontFacing ? 1.0 : -1.0)' : ''}; gl_FragColor = vec4(n * 0.5 + 0.5, 1.0); }` });

// Devuelve lo que se dibuja de lejos y cómo sacar de ahí dos planos cruzados para otros motores.
export function bakeImpostor(renderer, parts, box, tint) {
  const c = box.getCenter(new THREE.Vector3()); let r = 0; const v = new THREE.Vector3(); for (const p of parts) { const P = p.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i); r = Math.max(r, Math.hypot(v.x - c.x, v.z - c.z)); } }
  const b = box.clone(), h = b.max.y - b.min.y; b.min.y -= h * PAD; b.max.y += h * PAD; const w = r * 2 * (1 + PAD * 2), color = shoot(renderer, parts, b, w, flat, tint), normal = shoot(renderer, parts, b, w, facing, new THREE.Color().setRGB(0.5, 0.85, 0.5));
  const uniforms = { uCarta: { value: new THREE.Vector4(c.x, c.z, w, 0) }, uAlto: { value: new THREE.Vector2(b.min.y, b.max.y - b.min.y) }, uGiros: { value: normal.texture } }, geometry = quad(b, w), leaf = parts.find((p) => /hoja/i.test(p.material.name || ''))?.material || parts[0].material, material = new THREE.MeshStandardMaterial({ map: color.texture, alphaTest: 0.35, side: THREE.DoubleSide, roughness: leaf.roughness ?? 0.9, metalness: leaf.metalness ?? 0 }); material.defines = { ...material.defines, FX_PLANTA: '' };
  material.onBeforeCompile = (s) => {
    hookWith(s, 'objeto'); place(s, uniforms);
    s.vertexShader = s.vertexShader.replace('uniform vec4 uCarta;', 'uniform vec4 uCarta; varying mat3 vCarta;').replace('vec3 transformed = cartaP;', `vec3 transformed = cartaP; vCarta = normalMatrix;
      #ifdef USE_INSTANCING
        vCarta = normalMatrix * mat3(instanceMatrix);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGiros; varying mat3 vCarta;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vCarta * (texture2D(uGiros, vMapUv).xyz * 2.0 - 1.0));');
  };
  const depth = new THREE.MeshDepthMaterial({ map: color.texture, alphaTest: 0.35, side: THREE.DoubleSide }); depth.onBeforeCompile = (s) => place(s, uniforms);
  const part = { geometry, material, depth, card: true };
  return {
    parts: [part], dispose() { color.dispose(); normal.dispose(); geometry.dispose(); material.dispose(); depth.dispose(); },
    // Dos planos en cruz con la misma foto, para Unity y Unreal.
    cross() {
      const W = COLS * TILE, H = ROWS * TILE, px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(color, 0, 0, W, H, px); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H);
      for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0);
      const pos = [], nor = [], uv = [], y0 = b.min.y, y1 = b.max.y; for (const k of [0, 2]) { const a = (k / N) * Math.PI * 2, R = [Math.cos(a) * w / 2, -Math.sin(a) * w / 2], q = [[-1, y0, 0, 0], [1, y0, 1, 0], [1, y1, 1, 1], [-1, y0, 0, 0], [1, y1, 1, 1], [-1, y1, 0, 1]]; for (const [s, y, u, t] of q) { pos.push(c.x + R[0] * s, y, c.z + R[1] * s); nor.push(0, 1, 0); uv.push(((k % COLS) + u) / COLS, 1 - (Math.floor(k / COLS) + t) / ROWS); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const map = new THREE.CanvasTexture(cv); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; return [{ geometry: g, material: new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }) }];
    },
  };
}
// Elegir con el ratón un árbol que está dibujado como cuadro: cuenta la caja entera.
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), RAY = new THREE.Ray(), HIT = new THREE.Vector3();
export function raycastCard(rc, hits) {
  for (let i = 0; i < this.count; i++) { this.getMatrixAt(i, M); I.copy(M).invert(); RAY.copy(rc.ray).applyMatrix4(I); if (!RAY.intersectBox(this.geometry.boundingBox, HIT)) continue; const point = HIT.clone().applyMatrix4(M); hits.push({ distance: rc.ray.origin.distanceTo(point), point, object: this, instanceId: i }); }
}
