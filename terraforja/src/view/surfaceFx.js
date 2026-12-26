import * as THREE from 'three';
import { SKY_GLSL } from './skyView.js';

// Lo que Environment Settings añade a todos los materiales de la escena: viento, relieve,
// brillo, reflejos, lluvia, nieve y sombra de nubes. Apagado, solo cuesta unas comparaciones.
export const surface = {
  uFxT: { value: 0 }, uFxViento: { value: new THREE.Vector4() }, uFxClima: { value: new THREE.Vector4() },
  uFxSuelo: { value: new THREE.Vector4(-1, -1, 0, 0) }, uFxObjeto: { value: new THREE.Vector4(-1, -1, 0, 0) }, // rugosidad, metal, relieve
  uFxLuz: { value: new THREE.Vector4() }, // brillo PBR, reflejos
};
const VERT = `
uniform float uFxT; uniform vec4 uFxViento; varying vec3 vFx;
vec3 fxViento(vec3 p, float alto) {
  float f = length(uFxViento.xy); if (f < 0.001) return vec3(0.0); vec2 d = uFxViento.xy / f; float q = dot(p.xz, d);
  float racha = mix(1.0, 0.35 + 1.3 * smoothstep(-0.4, 0.9, sin(uFxT * 0.55 - q * 0.035) + 0.4 * sin(uFxT * 0.9 + q * 0.021)), uFxViento.w);
  float s = 0.55 + 0.45 * sin(uFxT * 1.7 - q * 0.35 + p.y * 0.2) + 0.18 * sin(uFxT * 5.3 + p.x * 1.7 + p.z * 1.3);
  return vec3(d.x, -0.12 * f, d.y) * f * racha * s * alto;
}`;
const FRAG = `
uniform vec4 uFxClima, uFxSuelo, uFxObjeto, uFxLuz; varying vec3 vFx; uniform vec3 sol_dir, sol_luz;
${SKY_GLSL}
float fxLuma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }`;
export function hook(s, kind, sky, light) {
  Object.assign(s.uniforms, surface, sky, light); const mat = kind === 'objeto' ? 'uFxObjeto' : 'uFxSuelo', std = '#ifdef STANDARD';
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <project_vertex>', `
    vec4 fxMundo = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      fxMundo = instanceMatrix * fxMundo;
    #endif
    ${kind === 'objeto' ? '#ifdef FX_PLANTA\n fxMundo.xyz += fxViento(fxMundo.xyz, min(0.02 * transformed.y * transformed.y + 0.05 * max(transformed.y, 0.0), 1.6));\n #endif' : ''}
    fxMundo = modelMatrix * fxMundo; vFx = fxMundo.xyz;
    vec4 mvPosition = viewMatrix * fxMundo; gl_Position = projectionMatrix * mvPosition;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float fxRug = ${mat}.x, fxMet = max(${mat}.y, 0.0);
    ${std}
      if (fxRug < 0.0) fxRug = roughnessFactor; if (${mat}.y < 0.0) fxMet = metalnessFactor;
    #else
      if (fxRug < 0.0) fxRug = 0.85;
    #endif
    if (${mat}.z > 0.0) {
      float fxH = fxLuma(diffuseColor.rgb); vec3 px = dFdx(vFx), py = dFdy(vFx); float cerca = 1.0 - smoothstep(20.0, 90.0, length(vViewPosition));
      vec3 vx = (viewMatrix * vec4(px, 0.0)).xyz, vy = (viewMatrix * vec4(py, 0.0)).xyz, r1 = cross(vy, normal), r2 = cross(normal, vx); float det = dot(vx, r1);
      vec3 g = sign(det) * (dFdx(fxH) * r1 + dFdy(fxH) * r2) * 0.25 * ${mat}.z * cerca; normal = normalize(abs(det) * normal - g + normal * 1e-9);
    }
    vec3 fxN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    if (uFxClima.x > 0.0) { float m = uFxClima.x * smoothstep(0.0, 0.7, fxN.y); diffuseColor.rgb *= 1.0 - 0.45 * m; 
      #ifdef FX_PLANTA
        fxRug = mix(fxRug, 0.6, m);
      #else
        fxRug = mix(fxRug, 0.22, m * 0.8);
      #endif
    }
    #ifndef FX_PLANTA
    if (uFxClima.z > 0.0) { // charcos en lo llano
      float r = ruidoNube(vFx.xz * 0.38) * 0.65 + ruidoNube(vFx.xz * 1.3 + 5.0) * 0.35, m = smoothstep(0.0, 0.05, r - (0.86 - 0.34 * uFxClima.z)) * smoothstep(0.955, 0.985, fxN.y);
      diffuseColor.rgb *= 1.0 - 0.6 * m; fxRug = mix(fxRug, 0.04, m); fxN = normalize(mix(fxN, vec3(0.0, 1.0, 0.0), m)); normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), m));
    }
    #endif
    if (uFxClima.y > 0.0) { float m = smoothstep(1.0 - uFxClima.y, 1.35 - uFxClima.y, fxN.y * 0.85 + 0.15 * sin(vFx.x * 0.7 + sin(vFx.z * 0.9) * 2.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), m); fxRug = mix(fxRug, 0.7, m); fxMet *= 1.0 - m; }
    ${std}
      roughnessFactor = fxRug; metalnessFactor = fxMet;
    #endif
    vec3 fxBase = diffuseColor.rgb;
    #ifndef STANDARD
      diffuseColor.rgb *= 1.0 - fxMet;
    #endif`)
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
    if (uNubes.x > 0.0 && uNubes2.z > 0.0) { float s = 1.0 - uNubes2.z * nube(vFx.xz + sol_dir.xz / max(sol_dir.y, 0.15) * max(uNubes.y - vFx.y, 0.0)); reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; }`)
    .replace('#include <opaque_fragment>', `
    if (uFxLuz.x + uFxLuz.y > 0.0) {
      vec3 fxV = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz), f0 = mix(vec3(0.04), fxBase, fxMet), h = normalize(fxV + sol_dir); float nv = max(dot(fxN, fxV), 0.03), nl = max(dot(fxN, sol_dir), 0.0), a = max(fxRug * fxRug, 0.012);
      #ifndef STANDARD
        if (uFxLuz.x > 0.0 && nl > 0.0) {
          float vis = clamp(fxLuma(reflectedLight.directDiffuse) / (fxLuma(diffuseColor.rgb * sol_luz) * nl + 1e-4), 0.0, 1.0), nh = max(dot(fxN, h), 0.0), d = nh * nh * (a * a - 1.0) + 1.0;
          vec3 fr = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, fxV), 0.0), 5.0); outgoingLight += min(fr * (a * a / (3.1416 * d * d)) / (4.0 * mix(nv, 1.0, a) * mix(nl, 1.0, a) + 0.05), vec3(8.0)) * sol_luz * 3.1416 * nl * vis * uFxLuz.x;
        }
      #endif
      if (uFxLuz.y > 0.0) { vec3 r = reflect(-fxV, fxN); r = normalize(mix(r, fxN, a)); vec3 fr = f0 + (max(vec3(1.0 - fxRug), f0) - f0) * pow(1.0 - nv, 5.0); outgoingLight += mix(cielo(r), mix(uAbajo, uArriba, 0.4), fxRug) * fr * (1.0 - fxRug * 0.6) * uFxLuz.y; }
    }
    #include <opaque_fragment>`);
}
// Prepara los materiales de un modelo. `plant` hace que el viento lo mueva.
let shared = null;
export const connect = (sky, light) => { shared = [sky, light]; };
export const hookWith = (s, kind) => hook(s, kind, ...shared);
const forObjects = (s) => hookWith(s, 'objeto');
export function dress(material, plant) {
  if (!material || material.isWater || !(material.isMeshStandardMaterial || material.isMeshLambertMaterial) || material.onBeforeCompile === forObjects) return;
  material.onBeforeCompile = forObjects; if (plant) material.defines = { ...material.defines, FX_PLANTA: '' }; material.needsUpdate = true;
}
