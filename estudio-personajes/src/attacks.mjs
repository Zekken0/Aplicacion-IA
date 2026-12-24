// Ataques. Los de forma humana se describen con posiciones (dónde van las manos, los pies y la punta del arma) y
// aquí se calculan los giros de cada articulación, para que sirvan con cualquier cuerpo, postura y arma.
// Ejes del personaje: x hacia su izquierda, y hacia abajo, z hacia delante.
import { BONES, REST, angles, cameraMatrix, mul3, rotX, rotY, rotZ, transpose, vec3 } from './core.mjs';
import { EFFECTS, PALETTES, cleanFx, effect, layer } from './vfx.mjs';
import { WEAPONS, isShield } from './forge.mjs';
import { BEASTS, HUMAN, WEAPONS as GUARDS, creatureSlots } from './defense.mjs';
import { BEASTS as HURT_BEASTS, HUMAN as HURT, WEAPONS as HURT_WEAPONS, reactionSlots } from './reactions.mjs';

const RAD = Math.PI / 180, I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => add(a.map((v) => v * (1 - t)), b, t), on = (m, v) => vec3(m, ...v);

// Giro más corto que lleva la dirección a hasta b.
export function between(a, b) {
  a = unit(a); b = unit(b); const c = dot(a, b); let v = cross(a, b); if (c < -.9999) { v = unit(cross(a, Math.abs(a[0]) < .8 ? [1, 0, 0] : [0, 1, 0])); return [2 * v[0] ** 2 - 1, 2 * v[0] * v[1], 2 * v[0] * v[2], 2 * v[0] * v[1], 2 * v[1] ** 2 - 1, 2 * v[1] * v[2], 2 * v[0] * v[2], 2 * v[1] * v[2], 2 * v[2] ** 2 - 1]; }
  const k = 1 / (1 + c), [x, y, z] = v; return [x * x * k + c, x * y * k - z, x * z * k + y, x * y * k + z, y * y * k + c, y * z * k - x, x * z * k - y, y * z * k + x, z * z * k + c];
}
export const matrixOf = ([t, s, r]) => mul3(rotY(t), mul3(rotZ(s), rotX(r)));

// ---------- Movimientos con forma humana ----------
// Cada pose: [momento, { R, L: manos desde el pecho (1 = brazo estirado), aim, aim2: hacia dónde apunta el arma, lean: [inclinar, ladear, girar] torso,
//   hip: [x, y, z] cadera, D, I: pasos de cada pie, yaw: giro del cuerpo entero, head: [rot, turn], air: los pies acompañan al cuerpo }]
const GUARD = [.32, .28, .42], BACK = [.62, .42, -.3], step = (z, x = 0, y = 0) => [x, y, z];
const flash = (id, t, o = {}) => ({ id, t, ...o }), hit = (t, o) => flash('impacto', t, { bone: 'manoD', scale: 55, ...o });
const H = {
  // Una mano
  tajo: { name: 'Tajo diagonal', d: .75, trail: [.3, .62], fx: [flash('destello', .47, { bone: 'manoD', scale: 60 })], f: [
    [.28, { R: [-.62, -.62, -.12], L: GUARD, aim: [-.25, -.75, -.6], lean: [-8, 0, -34], hip: [-.03, .04, -.08], D: step(-.1), I: step(.08) }],
    [.4, { R: [-.2, -.35, .82], L: [.45, .35, .1], aim: [-.1, -.3, .95], lean: [14, 0, 2], hip: [0, .08, .16], I: step(.34) }],
    [.5, { R: [.34, .35, .72], L: BACK, aim: [.72, .55, .42], lean: [22, 0, 30], hip: [.02, .1, .2], I: step(.36) }],
    [.66, { R: [.42, .5, .42], L: BACK, aim: [.86, .5, -.1], lean: [22, 0, 36], hip: [.02, .11, .2], I: step(.36) }]] },
  reves: { name: 'Revés', d: .7, trail: [.3, .62], fx: [flash('destello', .47, { bone: 'manoD', scale: 55 })], f: [
    [.28, { R: [.45, -.05, .42], L: [.5, .4, -.05], aim: [.85, -.15, -.45], lean: [6, 0, 38], hip: [.03, .06, 0], I: step(.05) }],
    [.4, { R: [.0, -.02, .9], L: BACK, aim: [.2, 0, .98], lean: [12, 0, 4], hip: [0, .08, .14], D: step(.32) }],
    [.5, { R: [-.72, -.05, .62], L: BACK, aim: [-.85, -.02, .5], lean: [10, 0, -30], hip: [-.02, .08, .18], D: step(.34) }],
    [.66, { R: [-.88, .02, .2], L: BACK, aim: [-.92, .05, -.35], lean: [8, 0, -40], hip: [-.02, .08, .18], D: step(.34) }]] },
  estocada: { name: 'Estocada', d: .65, trail: [.34, .56], fx: [flash('estocada', .4, { bone: 'manoD', scale: 60 })], f: [
    [.3, { R: [-.5, .22, -.12], L: [.3, .1, .6], aim: [.08, -.04, 1], lean: [-4, 0, -42], hip: [-.02, .08, -.14], D: step(-.12) }],
    [.44, { R: [-.02, .02, .99], L: [.55, .3, -.5], aim: [.03, .02, 1], lean: [26, 0, 26], hip: [0, .2, .32], I: step(.62) }],
    [.6, { R: [0, .03, .97], L: [.55, .32, -.5], aim: [.03, .04, 1], lean: [26, 0, 26], hip: [0, .2, .32], I: step(.62) }]] },
  escudo: { name: 'Golpe de escudo', d: .6, fx: [flash('bloqueo', .44, { bone: 'antebrazoI', scale: 75, front: true })], f: [
    [.28, { R: [-.55, .4, .05], L: [.42, .2, .2], lean: [2, 0, 26], hip: [0, .08, -.1], I: step(-.05) }],
    [.44, { R: [-.6, .45, -.25], L: [.12, -.02, .92], lean: [16, 0, -28], hip: [0, .12, .3], I: step(.5) }],
    [.6, { R: [-.6, .45, -.25], L: [.12, 0, .9], lean: [16, 0, -28], hip: [0, .12, .3], I: step(.5) }]] },
  // Dos manos (grip: a qué distancia agarra la izquierda)
  hendir: { name: 'Tajo descendente', d: .95, two: -.16, trail: [.385, .64], fx: [flash('pisoton', .52, { scale: 40, z: .9 })], f: [
    [.32, { R: [-.12, -.92, -.08], aim: [0, -.55, -.85], lean: [-14, 0, -4], hip: [0, -.02, -.06], D: step(-.06) }],
    [.43, { R: [-.06, -.5, .74], aim: [0, -.5, .87], lean: [10, 0, 0], hip: [0, .06, .14], I: step(.36) }],
    [.52, { R: [-.02, .42, .72], aim: [0, .5, .87], lean: [32, 0, 4], hip: [0, .16, .24], I: step(.42) }],
    [.72, { R: [-.02, .46, .68], aim: [0, .55, .83], lean: [33, 0, 4], hip: [0, .17, .24], I: step(.42) }]] },
  barrido: { name: 'Barrido', d: .9, two: -.16, trail: [.32, .66], fx: [flash('destello', .5, { bone: 'manoD', scale: 80 })], f: [
    [.3, { R: [-.62, .05, -.1], aim: [-.6, -.1, -.8], lean: [4, 0, -52], hip: [-.04, .08, -.06], D: step(-.16, -.05) }],
    [.42, { R: [-.34, .06, .68], aim: [-.55, 0, .83], lean: [12, 0, -10], hip: [0, .1, .1], I: step(.3) }],
    [.52, { R: [.32, .08, .72], aim: [.7, .05, .7], lean: [14, 0, 34], hip: [.03, .1, .16], I: step(.34) }],
    [.68, { R: [.55, .12, .3], aim: [.92, .08, -.4], lean: [10, 0, 56], hip: [.03, .1, .16], I: step(.34) }]] },
  giro: { name: 'Giro completo', d: 1.05, two: -.16, trail: [.26, .78], fx: [flash('polvoGiro', .5, { scale: 90, front: false })], f: [
    [.24, { R: [-.6, .05, .1], aim: [-.75, 0, -.66], lean: [6, 0, -44], hip: [0, .08, 0], yaw: 0 }],
    [.4, { R: [-.4, .05, .72], aim: [-.35, .02, .94], lean: [12, 0, -10], hip: [0, .1, .04], yaw: 110 }],
    [.54, { R: [-.4, .05, .72], aim: [-.35, .02, .94], lean: [12, 0, -6], hip: [0, .1, .08], yaw: 235 }],
    [.68, { R: [-.2, .08, .78], aim: [.2, .04, .97], lean: [12, 0, 8], hip: [0, .1, .1], yaw: 345 }],
    [.8, { R: [.2, .14, .7], aim: [.7, .1, .7], lean: [10, 0, 30], hip: [0, .1, .1], yaw: 360 }], [1, { yaw: 360 }]] },
  // Asta
  lanzada: { name: 'Estocada larga', d: .75, two: .34, trail: [.36, .58], fx: [flash('estocada', .42, { bone: 'manoD', scale: 80 })], f: [
    [.3, { R: [-.52, .24, -.3], aim: [.1, -.03, 1], lean: [0, 0, -46], hip: [-.02, .1, -.16], D: step(-.2), I: step(.05) }],
    [.45, { R: [-.18, .14, .62], aim: [.04, .02, 1], lean: [22, 0, -8], hip: [0, .2, .3], I: step(.6) }],
    [.62, { R: [-.2, .15, .58], aim: [.04, .04, 1], lean: [22, 0, -8], hip: [0, .2, .3], I: step(.6) }]] },
  barridoAsta: { name: 'Barrido con el asta', d: .85, two: .3, trail: [.3, .64], fx: [flash('destello', .5, { bone: 'manoD', scale: 80 })], f: [
    [.28, { R: [-.55, .22, -.05], aim: [-.9, .05, .1], lean: [4, 0, -40], hip: [0, .1, -.05], D: step(-.12) }],
    [.42, { R: [-.4, .22, .3], aim: [-.1, .12, 1], lean: [12, 0, -4], hip: [0, .14, .12], I: step(.35) }],
    [.54, { R: [-.2, .24, .42], aim: [.86, .14, .45], lean: [12, 0, 34], hip: [.02, .14, .16], I: step(.38) }],
    [.7, { R: [-.14, .28, .36], aim: [.98, .16, -.1], lean: [10, 0, 46], hip: [.02, .14, .16], I: step(.38) }]] },
  clavar: { name: 'Salto y clavada', d: 1, two: .22, trail: [.42, .64], fx: [flash('pisoton', .6, { scale: 46, z: .7 })], f: [
    [.18, { R: [-.4, .1, .1], aim: [0, -.7, .7], lean: [16, 0, -10], hip: [0, .28, 0] }],
    [.4, { R: [-.22, -.8, -.05], aim: [0, .2, .98], lean: [-10, 0, -14], hip: [0, -.45, .15], air: 1, D: step(-.12, 0, -.1), I: step(.2, 0, -.2) }],
    [.58, { R: [-.12, .14, .62], aim: [0, .72, .7], lean: [30, 0, 4], hip: [0, .24, .34], D: step(.05), I: step(.55) }],
    [.78, { R: [-.12, .18, .6], aim: [0, .74, .68], lean: [30, 0, 4], hip: [0, .25, .34], D: step(.05), I: step(.55) }]] },
  siega: { name: 'Siega', d: 1, two: .26, trail: [.32, .7], fx: [flash('destello', .52, { bone: 'manoD', scale: 90 })], f: [
    [.3, { R: [-.62, .1, -.15], aim: [-.85, -.2, -.5], lean: [8, 0, -56], hip: [0, .12, -.04], D: step(-.16, -.06) }],
    [.44, { R: [-.4, .28, .5], aim: [-.3, .32, .9], lean: [22, 0, -12], hip: [0, .16, .1], I: step(.32) }],
    [.56, { R: [.1, .3, .56], aim: [.8, .3, .55], lean: [22, 0, 36], hip: [.02, .16, .14], I: step(.34) }],
    [.74, { R: [.25, .2, .3], aim: [.95, .05, -.3], lean: [14, 0, 58], hip: [.02, .14, .14], I: step(.34) }]] },
  ascendente: { name: 'Corte ascendente', d: .85, two: .2, trail: [.3, .62], fx: [flash('destello', .5, { bone: 'manoD', scale: 80 })], f: [
    [.28, { R: [-.5, .5, -.1], aim: [-.3, .7, -.65], lean: [26, 0, -40], hip: [0, .2, 0], I: step(.12) }],
    [.4, { R: [-.25, .4, .66], aim: [-.1, .4, .91], lean: [18, 0, -8], hip: [0, .14, .14], I: step(.3) }],
    [.52, { R: [.05, -.62, .55], aim: [.3, -.85, .42], lean: [-8, 0, 20], hip: [0, 0, .18], I: step(.32) }],
    [.68, { R: [.08, -.82, .2], aim: [.35, -.9, -.2], lean: [-14, 0, 24], hip: [0, -.02, .18], I: step(.32) }]] },
  // Contundentes a una mano
  machacar: { name: 'Golpe de arriba', d: .85, trail: [.34, .6], fx: [flash('impacto', .5, { bone: 'manoD', scale: 60 })], f: [
    [.32, { R: [-.4, -.85, -.2], L: GUARD, aim: [-.1, -.45, -.9], lean: [-14, 0, -24], hip: [0, .02, -.08], D: step(-.1) }],
    [.43, { R: [-.25, -.4, .8], L: [.5, .4, -.1], aim: [0, -.35, .94], lean: [14, 0, 4], hip: [0, .08, .16], I: step(.36) }],
    [.51, { R: [-.08, .38, .74], L: BACK, aim: [.06, .5, .86], lean: [32, 0, 18], hip: [0, .15, .22], I: step(.4) }],
    [.68, { R: [-.08, .42, .72], L: BACK, aim: [.06, .54, .84], lean: [33, 0, 18], hip: [0, .16, .22], I: step(.4) }]] },
  // Dagas
  punaladas: { name: 'Puñaladas', d: .7, trail: [.18, .4], fx: [flash('estocada', .24, { bone: 'manoD', scale: 45 }), flash('estocada', .5, { bone: 'manoI', scale: 45 })], f: [
    [.14, { R: [-.45, .1, 0], L: [.35, .1, .4], aim: [.1, 0, 1], aim2: [-.1, 0, 1], lean: [8, 0, -34], hip: [0, .1, 0] }],
    [.27, { R: [0, .02, .97], L: [.45, .15, .05], aim: [.05, 0, 1], aim2: [-.1, 0, 1], lean: [18, 0, 26], hip: [0, .12, .14], I: step(.28) }],
    [.42, { R: [-.42, .12, .1], L: [.4, .1, .1], aim: [.1, 0, 1], aim2: [-.1, 0, 1], lean: [16, 0, 24], hip: [0, .12, .2], I: step(.32) }],
    [.54, { R: [-.45, .15, .05], L: [0, .04, .97], aim: [.1, 0, 1], aim2: [-.05, 0, 1], lean: [22, 0, -28], hip: [0, .14, .32], I: step(.36), D: step(.5) }],
    [.68, { R: [-.45, .15, .05], L: [.02, .05, .94], aim: [.1, 0, 1], aim2: [-.05, 0, 1], lean: [22, 0, -28], hip: [0, .14, .32], I: step(.36), D: step(.5) }]] },
  cruzado: { name: 'Corte cruzado', d: .7, trail: [.32, .6], trail2: [.32, .6], fx: [flash('destello', .46, { bone: 'manoD', scale: 60 })], f: [
    [.3, { R: [-.7, -.5, -.1], L: [.7, -.5, -.1], aim: [-.5, -.8, -.3], aim2: [.5, -.8, -.3], lean: [-10, 0, 0], hip: [0, .06, -.08] }],
    [.42, { R: [-.15, -.1, .86], L: [.15, -.1, .86], aim: [.2, -.1, .97], aim2: [-.2, -.1, .97], lean: [16, 0, 0], hip: [0, .1, .2], I: step(.4) }],
    [.52, { R: [.4, .4, .5], L: [-.4, .4, .5], aim: [.75, .55, .3], aim2: [-.75, .55, .3], lean: [26, 0, 0], hip: [0, .14, .26], I: step(.42) }],
    [.68, { R: [.4, .45, .42], L: [-.4, .45, .42], aim: [.8, .55, .1], aim2: [-.8, .55, .1], lean: [26, 0, 0], hip: [0, .14, .26], I: step(.42) }]] },
  asalto: { name: 'Salto letal', d: .9, trail: [.4, .66], fx: [flash('impacto', .6, { bone: 'manoD', scale: 60 })], f: [
    [.18, { R: [-.4, .4, 0], L: [.4, .4, 0], lean: [26, 0, 0], hip: [0, .3, -.05] }],
    [.4, { R: [-.45, -.75, -.05], L: [.45, -.1, .5], aim: [0, .3, .95], aim2: [0, .3, .95], lean: [-6, 0, -20], hip: [0, -.42, .28], air: 1, D: step(-.2, 0, -.1), I: step(.25, 0, -.25) }],
    [.58, { R: [-.05, .25, .8], L: [.35, .35, .1], aim: [.05, .8, .6], aim2: [-.2, .4, .9], lean: [32, 0, 20], hip: [0, .24, .5], D: step(.2), I: step(.78) }],
    [.74, { R: [-.05, .28, .78], L: [.35, .35, .1], aim: [.05, .82, .57], aim2: [-.2, .4, .9], lean: [32, 0, 20], hip: [0, .25, .5], D: step(.2), I: step(.78) }]] },
  // Magia
  proyectil: { name: 'Proyectil mágico', d: 1, fx: [flash('cargar', .08, { bone: 'manoD', scale: 45, follow: true }), flash('proyectil', .46, { bone: 'manoD', scale: 100 })], f: [
    [.32, { R: [-.55, -.1, -.05], L: [.25, .05, .6], aim: [-.1, -.95, -.3], lean: [-6, 0, -30], hip: [0, .06, -.08] }],
    [.46, { R: [-.18, -.05, .85], L: [.5, .25, -.1], aim: [.02, -.55, .84], lean: [14, 0, 14], hip: [0, .08, .16], I: step(.34) }],
    [.7, { R: [-.18, -.04, .84], L: [.5, .25, -.1], aim: [.02, -.5, .87], lean: [14, 0, 14], hip: [0, .08, .16], I: step(.34) }]] },
  estallido: { name: 'Golpe de bastón', d: 1.15, fx: [flash('ondaMagica', .5, { scale: 100, front: false }), flash('estallidoLuz', .5, { bone: 'manoD', scale: 60 })], f: [
    [.32, { R: [-.35, -.55, .4], L: [.5, -.4, .3], aim: [0, -1, .05], lean: [-10, 0, 0], hip: [0, -.02, 0] }],
    [.46, { R: [-.32, .25, .55], L: [.6, .3, .2], aim: [0, -1, .08], lean: [18, 0, 0], hip: [0, .14, .04] }],
    [.76, { R: [-.32, .25, .55], L: [.65, .1, .3], aim: [0, -1, .08], lean: [16, 0, 0], hip: [0, .14, .04] }]] },
  invocar: { name: 'Hechizo alzado', d: 1.3, fx: [flash('circulo', .05, { scale: 75, front: false, once: 1.1 }), flash('relampago', .52, { scale: 90, z: 1.4 })], f: [
    [.3, { R: [-.4, .1, .4], L: [.4, .1, .4], aim: [0, -.9, .4], lean: [10, 0, 0], hip: [0, .08, 0] }],
    [.5, { R: [-.35, -.9, .15], L: [.45, -.85, .15], aim: [0, -1, 0], lean: [-14, 0, 0], hip: [0, 0, 0], head: [-14, 0] }],
    [.78, { R: [-.35, -.88, .18], L: [.5, -.8, .18], aim: [0, -1, 0], lean: [-14, 0, 0], hip: [0, 0, 0], head: [-14, 0] }]] },
  // Arcos y armas de fuego
  disparo: { name: 'Disparo', d: 1, fx: [flash('flecha', .58, { bone: 'antebrazoD', scale: 100 })], f: [
    [.22, { R: [-.35, .1, .6], L: [-.15, .1, .6], aim: [-.1, -.98, .1], lean: [4, 0, 30], hip: [0, .04, 0], I: step(-.1), D: step(.15), head: [0, 0] }],
    [.45, { R: [-.3, -.1, 1.25], L: [.22, -.1, .12], aim: [-.1, -.99, .02], lean: [-2, 0, 52], hip: [0, .05, 0], I: step(-.16), D: step(.2), head: [0, 0] }],
    [.57, { R: [-.3, -.1, 1.3], L: [.26, -.1, .06], aim: [-.1, -.99, .02], lean: [-3, 0, 54], hip: [0, .05, 0], I: step(-.16), D: step(.2), head: [0, 0] }],
    [.63, { R: [-.3, -.08, 1.3], L: [.6, -.1, -.3], aim: [-.1, -.98, .1], lean: [-3, 0, 50], hip: [0, .05, 0], I: step(-.16), D: step(.2), head: [0, 0] }],
    [.8, { R: [-.3, -.06, 1.2], L: [.6, 0, -.3], aim: [-.1, -.98, .1], lean: [-2, 0, 46], hip: [0, .05, 0], I: step(-.16), D: step(.2), head: [0, 0] }]] },
  lluvia: { name: 'Lluvia de flechas', d: 1.3, fx: [flash('flechaArriba', .42, { bone: 'antebrazoD', scale: 100 }), flash('lluviaFlechas', .58, { scale: 100, z: 1.6 })], f: [
    [.18, { R: [-.35, .1, .6], L: [-.15, .1, .6], aim: [-.1, -.98, .1], lean: [4, 0, 30], hip: [0, .04, 0], D: step(.12) }],
    [.38, { R: [-.3, -.95, .95], L: [.2, .02, .08], aim: [-.1, -.7, -.7], edge: [0, -.7, .7], lean: [-16, 0, 46], hip: [0, .06, -.05], D: step(.18), I: step(-.14), head: [-22, 0] }],
    [.46, { R: [-.3, -.95, .97], L: [.6, .1, -.3], aim: [-.1, -.7, -.7], edge: [0, -.7, .7], lean: [-16, 0, 44], hip: [0, .06, -.05], D: step(.18), I: step(-.14), head: [-22, 0] }],
    [.7, { R: [-.3, -.8, .95], L: [.6, .15, -.25], aim: [-.1, -.8, -.6], edge: [0, -.6, .8], lean: [-12, 0, 40], hip: [0, .06, -.05], D: step(.18), I: step(-.14), head: [-16, 0] }]] },
  apuntar: { name: 'Disparo de pólvora', d: .85, fx: [flash('fogonazo', .4, { bone: 'manoD', scale: 80 })], f: [
    [.28, { R: [-.22, -.12, .9], L: [.02, 0, .8], aim: [.02, -.01, 1], lean: [2, 0, 8], hip: [0, .06, 0], I: step(.16), D: step(-.1) }],
    [.4, { R: [-.22, -.12, .92], L: [.02, 0, .82], aim: [.02, -.01, 1], lean: [2, 0, 8], hip: [0, .06, 0], I: step(.16), D: step(-.1) }],
    [.47, { R: [-.22, -.3, .78], L: [.02, -.12, .7], aim: [.02, -.4, .92], lean: [-8, 0, 4], hip: [0, .05, -.05], I: step(.16), D: step(-.1) }],
    [.7, { R: [-.22, -.12, .9], L: [.02, 0, .8], aim: [.02, -.02, 1], lean: [2, 0, 8], hip: [0, .06, 0], I: step(.16), D: step(-.1) }]] },
  rafaga: { name: 'Ráfaga', d: 1.1, fx: [.3, .46, .62].map((t) => flash('fogonazo', t, { bone: 'manoD', scale: 70 })), f: [
    [.22, { R: [-.22, -.05, .85], L: [.02, .05, .76], aim: [-.25, 0, .97], lean: [6, 0, -4], hip: [0, .1, 0], I: step(.2), D: step(-.14) }],
    [.3, { R: [-.22, -.05, .88], L: [.02, .05, .78], aim: [-.25, 0, .97], lean: [6, 0, -4], hip: [0, .1, 0], I: step(.2), D: step(-.14) }], [.36, { R: [-.22, -.18, .78], L: [.02, -.05, .7], aim: [-.15, -.22, .97], lean: [0, 0, 2], hip: [0, .1, -.03], I: step(.2), D: step(-.14) }],
    [.46, { R: [-.22, -.05, .88], L: [.02, .05, .78], aim: [0, 0, 1], lean: [6, 0, 6], hip: [0, .1, 0], I: step(.2), D: step(-.14) }], [.52, { R: [-.22, -.18, .78], L: [.02, -.05, .7], aim: [.1, -.22, .97], lean: [0, 0, 12], hip: [0, .1, -.03], I: step(.2), D: step(-.14) }],
    [.62, { R: [-.18, -.05, .88], L: [.05, .05, .78], aim: [.25, 0, .97], lean: [6, 0, 18], hip: [0, .1, 0], I: step(.2), D: step(-.14) }], [.69, { R: [-.18, -.2, .76], L: [.05, -.05, .7], aim: [.25, -.26, .93], lean: [-1, 0, 16], hip: [0, .1, -.03], I: step(.2), D: step(-.14) }]] },
  culatazo: { name: 'Culatazo', d: .65, fx: [flash('impacto', .46, { bone: 'manoD', scale: 50 })], f: [
    [.28, { R: [-.55, -.1, 0], L: GUARD, aim: [-.3, -.9, .3], lean: [0, 0, -36], hip: [0, .06, -.05] }],
    [.45, { R: [.12, 0, .82], L: [.5, .4, -.1], aim: [.6, -.7, -.3], lean: [16, 0, 32], hip: [0, .1, .2], D: step(.4) }],
    [.6, { R: [.14, 0, .8], L: [.5, .4, -.1], aim: [.6, -.7, -.3], lean: [16, 0, 32], hip: [0, .1, .2], D: step(.4) }]] },
  lanzarArma: { name: 'Lanzamiento', d: .75, fx: [flash('arrojar', .45, { bone: 'manoD', scale: 90 })], f: [
    [.3, { R: [-.55, -.5, -.35], L: [.25, -.05, .75], aim: [-.2, -.7, -.7], lean: [-10, 0, -44], hip: [0, .06, -.1], D: step(-.1) }],
    [.45, { R: [-.12, -.2, .92], L: [.5, .3, -.1], aim: [.05, -.1, 1], lean: [18, 0, 26], hip: [0, .1, .2], I: step(.4) }],
    [.6, { R: [.25, .3, .68], L: [.55, .3, -.3], aim: [.4, .5, .77], lean: [24, 0, 36], hip: [0, .12, .22], I: step(.4) }]] },
  triple: { name: 'Lanzamiento triple', d: .85, fx: [flash('abanicoProyectiles', .46, { bone: 'manoD', scale: 90 })], f: [
    [.3, { R: [.48, .1, .3], L: [.5, .3, .1], aim: [.8, 0, -.5], lean: [8, 0, 44], hip: [0, .12, -.05], I: step(.1) }],
    [.46, { R: [-.35, 0, .86], L: BACK, aim: [-.2, 0, 1], lean: [14, 0, -10], hip: [0, .12, .16], D: step(.36) }],
    [.62, { R: [-.75, .02, .5], L: BACK, aim: [-.75, 0, .66], lean: [10, 0, -32], hip: [0, .12, .18], D: step(.36) }]] },
  latigazo: { name: 'Latigazo', d: .9, fx: [flash('latigazo', .42, { bone: 'manoD', scale: 95 })], f: [
    [.3, { R: [-.55, -.75, -.25], L: GUARD, aim: [-.3, -.4, -.87], lean: [-12, 0, -34], hip: [0, .04, -.08] }],
    [.44, { R: [-.2, -.25, .88], L: [.5, .35, -.1], aim: [0, .1, 1], lean: [16, 0, 14], hip: [0, .1, .16], I: step(.34) }],
    [.56, { R: [-.05, .25, .82], L: BACK, aim: [.1, .25, .96], lean: [22, 0, 24], hip: [0, .12, .18], I: step(.34) }],
    [.72, { R: [-.02, .32, .74], L: BACK, aim: [.15, .5, .85], lean: [20, 0, 24], hip: [0, .12, .18], I: step(.34) }]] },
  // Sin armas
  punos: { name: 'Uno-dos', d: .7, fx: [flash('punetazo', .24, { bone: 'antebrazoI', scale: 50 }), flash('punetazo', .52, { bone: 'antebrazoD', scale: 70 })], f: [
    [.12, { R: [-.25, -.02, .3], L: [.25, -.02, .35], lean: [8, 0, 8], hip: [0, .08, 0], I: step(.1) }],
    [.25, { R: [-.25, -.04, .3], L: [.06, -.05, .97], lean: [10, 0, -24], hip: [0, .08, .1], I: step(.2) }],
    [.4, { R: [-.42, .02, .1], L: [.25, -.02, .35], lean: [8, 0, -32], hip: [0, .1, .08], I: step(.2) }],
    [.53, { R: [-.02, -.05, .99], L: [.28, .02, .28], lean: [18, 0, 36], hip: [0, .12, .2], I: step(.3) }],
    [.68, { R: [-.04, -.04, .94], L: [.28, .02, .28], lean: [18, 0, 34], hip: [0, .12, .2], I: step(.3) }]] },
  gancho: { name: 'Gancho ascendente', d: .75, fx: [flash('punetazo', .5, { bone: 'antebrazoD', scale: 85 })], f: [
    [.3, { R: [-.4, .6, .05], L: [.3, 0, .35], lean: [28, 0, -34], hip: [0, .26, .04], I: step(.16) }],
    [.49, { R: [-.05, -.62, .62], L: [.4, .2, .1], lean: [-10, 0, 30], hip: [0, -.04, .16], I: step(.2) }],
    [.66, { R: [0, -.72, .5], L: [.4, .25, .05], lean: [-12, 0, 34], hip: [0, -.04, .16], I: step(.2) }]] },
  patada: { name: 'Patada', d: .8, fx: [flash('punetazo', .48, { bone: 'pantorrillaD', scale: 80 })], f: [
    [.28, { R: [-.35, .1, .3], L: [.35, 0, .4], lean: [6, 0, 20], hip: [0, .06, 0], D: step(.25, .05, -.5) }],
    [.46, { R: [-.6, .2, -.2], L: [.45, 0, .4], lean: [-24, 0, -20], hip: [0, .02, .06], D: step(.95, .1, -.95) }],
    [.6, { R: [-.6, .2, -.2], L: [.45, 0, .4], lean: [-24, 0, -20], hip: [0, .02, .06], D: step(.92, .1, -.9) }]] },
  // Monstruos con forma humana
  zarpazo: { name: 'Zarpazo doble', d: .85, claws: [[.2, .46, 'antebrazoD'], [.46, .72, 'antebrazoI']], fx: [flash('garras', .29, { bone: 'torso', scale: 70 }), flash('garras', .54, { bone: 'torso', scale: 70 })], f: [
    [.2, { R: [-.75, -.6, -.05], L: [.5, .3, .2], lean: [4, 0, -40], hip: [0, .1, -.06] }],
    [.36, { R: [.32, .28, .72], L: [.7, 0, -.1], lean: [26, 0, 30], hip: [0, .14, .16], I: step(.34) }],
    [.46, { R: [.35, .4, .5], L: [.78, -.6, -.05], lean: [18, 0, 42], hip: [0, .14, .18], I: step(.34) }],
    [.62, { R: [-.6, .35, 0], L: [-.32, .3, .72], lean: [28, 0, -32], hip: [0, .16, .36], I: step(.34), D: step(.6) }],
    [.76, { R: [-.6, .35, 0], L: [-.35, .4, .5], lean: [26, 0, -36], hip: [0, .16, .36], I: step(.34), D: step(.6) }]] },
  abalanzar: { name: 'Salto con garras', d: 1, claws: [[.44, .68, 'antebrazoD'], [.44, .68, 'antebrazoI']], fx: [flash('garras', .54, { bone: 'torso', scale: 95 }), flash('caida', .58, { scale: 56 })], f: [
    [.2, { R: [-.55, .55, -.2], L: [.55, .55, -.2], lean: [36, 0, 0], hip: [0, .36, -.1] }],
    [.42, { R: [-.6, -.75, .25], L: [.6, -.75, .25], lean: [2, 0, 0], hip: [0, -.48, .4], air: 1, D: step(-.2, 0, -.15), I: step(.1, 0, -.3) }],
    [.58, { R: [-.18, .4, .72], L: [.18, .4, .72], lean: [42, 0, 0], hip: [0, .32, .7], D: step(.45), I: step(.9) }],
    [.76, { R: [-.25, .5, .6], L: [.25, .5, .6], lean: [40, 0, 0], hip: [0, .32, .7], D: step(.45), I: step(.9) }]] },
  morder: { name: 'Mordisco', d: .75, fx: [flash('mordisco', .4, { bone: 'cabeza', scale: 65 })], f: [
    [.28, { R: [-.55, .2, .2], L: [.55, .2, .2], lean: [-10, 0, 0], hip: [0, .08, -.12], head: [-26, 0] }],
    [.45, { R: [-.35, .1, .75], L: [.35, .1, .75], lean: [40, 0, 0], hip: [0, .16, .3], I: step(.44), head: [-6, 0] }],
    [.62, { R: [-.35, .15, .7], L: [.35, .15, .7], lean: [44, 0, 6], hip: [0, .16, .3], I: step(.44), head: [6, 14] }]] },
  cornada: { name: 'Cornada', d: 1, fx: [flash('polvo', .3, { front: false, scale: 90 }), flash('impacto', .52, { bone: 'cabeza', scale: 85 })], f: [
    [.22, { R: [-.55, .55, -.1], L: [.55, .55, -.1], lean: [34, 0, 0], hip: [0, .2, -.22], D: step(-.3), head: [22, 0] }],
    [.38, { R: [-.6, .5, -.4], L: [.6, .5, -.4], lean: [40, 0, 0], hip: [0, .22, .2], I: step(.45), D: step(-.1), head: [16, 0] }],
    [.54, { R: [-.6, .5, -.5], L: [.6, .5, -.5], lean: [42, 0, 0], hip: [0, .22, .65], D: step(.95), I: step(.4), head: [12, 0] }],
    [.68, { R: [-.65, .4, -.2], L: [.65, .4, -.2], lean: [14, 0, 0], hip: [0, .1, .66], D: step(.95), I: step(.4), head: [-34, 0] }]] },
  aplastar: { name: 'Aplastar', d: 1.15, fx: [flash('pisoton', .52, { scale: 74, z: .75 })], f: [
    [.34, { R: [-.25, -.92, -.1], L: [.25, -.92, -.1], lean: [-20, 0, 0], hip: [0, -.02, -.08] }],
    [.44, { R: [-.18, -.35, .85], L: [.18, -.35, .85], lean: [22, 0, 0], hip: [0, .12, .12], I: step(.2) }],
    [.52, { R: [-.2, .85, .5], L: [.2, .85, .5], lean: [46, 0, 0], hip: [0, .34, .16], I: step(.24), D: step(-.05) }],
    [.74, { R: [-.2, .87, .48], L: [.2, .87, .48], lean: [46, 0, 0], hip: [0, .35, .16], I: step(.24), D: step(-.05) }]] },
  demoledor: { name: 'Puñetazo demoledor', d: 1, fx: [flash('punetazo', .48, { bone: 'antebrazoD', scale: 130 }), flash('onda', .48, { bone: 'antebrazoD', scale: 80 })], f: [
    [.34, { R: [-.62, .05, -.55], L: [.35, 0, .55], lean: [0, 0, -62], hip: [0, .1, -.16], D: step(-.16) }],
    [.48, { R: [-.02, .05, .99], L: [.6, .3, -.3], lean: [24, 0, 46], hip: [0, .16, .3], I: step(.5) }],
    [.66, { R: [-.02, .06, .97], L: [.6, .3, -.3], lean: [24, 0, 46], hip: [0, .16, .3], I: step(.5) }]] },
  pisoton: { name: 'Pisotón', d: 1.05, fx: [flash('pisoton', .52, { scale: 81, z: .3 })], f: [
    [.34, { R: [-.75, -.1, .2], L: [.75, -.1, .2], lean: [-12, 6, 0], hip: [.1, .02, 0], D: step(.25, -.05, -.55) }],
    [.5, { R: [-.65, .5, .2], L: [.65, .5, .2], lean: [24, 0, 0], hip: [0, .14, .1], D: step(.3) }],
    [.72, { R: [-.65, .5, .2], L: [.65, .5, .2], lean: [22, 0, 0], hip: [0, .14, .1], D: step(.3) }]] },
  agarrar: { name: 'Agarre', d: 1.05, fx: [flash('garras', .46, { bone: 'torso', scale: 65 })], f: [
    [.3, { R: [-.4, -.2, .5], L: [.4, 0, .4], lean: [-6, 6, -10], hip: [0, .05, -.05], head: [8, 12] }],
    [.48, { R: [-.22, -.12, .96], L: [.22, -.08, .96], lean: [30, 0, 4], hip: [0, .1, .28], I: step(.42), head: [-14, 0] }],
    [.68, { R: [-.05, .1, .62], L: [.05, .1, .62], lean: [30, 0, -8], hip: [0, .12, .28], I: step(.42), head: [4, -10] }]] },
  aliento: { name: 'Aliento', d: 1.3, fx: [flash('aliento', .4, { bone: 'cabeza', scale: 80, follow: true })], f: [
    [.3, { R: [-.7, .1, -.2], L: [.7, .1, -.2], lean: [-20, 0, 0], hip: [0, .02, -.08], head: [-24, 0] }],
    [.42, { R: [-.65, .4, -.2], L: [.65, .4, -.2], lean: [24, 0, -10], hip: [0, .12, .12], I: step(.3), head: [-20, -6] }],
    [.78, { R: [-.65, .4, -.2], L: [.65, .4, -.2], lean: [24, 0, 12], hip: [0, .12, .12], I: step(.3), head: [-20, 6] }]] },
};
for (const [a, b] of [['virote', 'apuntar'], ['virotes', 'rafaga']]) H[a] = { ...H[b], name: a === 'virote' ? 'Disparo de virote' : 'Virotes seguidos', fx: H[b].fx.map((q) => ({ ...q, id: 'flecha', scale: 70 })) };
Object.assign(H, HUMAN, HURT);
// Tipo de arma → sus tres ataques
const CLASS = {
  espada: ['tajo', 'reves', 'estocada'], mandoble: ['hendir', 'barrido', 'giro'], daga: ['punaladas', 'cruzado', 'asalto'], lanza: ['lanzada', 'barridoAsta', 'clavar'], alabarda: ['hendir', 'barridoAsta', 'lanzada'], guadana: ['siega', 'ascendente', 'giro'],
  golpe: ['machacar', 'reves', 'tajo'], pesada: ['hendir', 'barrido', 'giro'], magia: ['proyectil', 'estallido', 'invocar'], conjuro: ['proyectil', 'invocar', 'triple'], arco: ['disparo', 'lluvia', 'culatazo'], fuego: ['apuntar', 'rafaga', 'culatazo'], ballesta: ['virote', 'virotes', 'culatazo'], arrojar: ['lanzarArma', 'triple', 'tajo'], latigo: ['latigazo', 'reves', 'giro'], escudo: ['reves', 'machacar', 'estocada'],
  manos: ['punos', 'gancho', 'patada'], garras: ['zarpazo', 'abalanzar', 'morder'], coloso: ['aplastar', 'demoledor', 'pisoton'], muerto: ['agarrar', 'morder', 'zarpazo'],
};
const ITEM = { espada: 'espada', katana: 'mandoble', mandoble: 'mandoble', espadaMaldita: 'mandoble', daga: 'daga', hacha: 'golpe', maza: 'golpe', martillo: 'golpe', hachaDoble: 'pesada', lanza: 'lanza', horca: 'lanza', tridente: 'lanza', alabarda: 'alabarda', guadana: 'guadana', azada: 'pesada', baston: 'magia', bastonCraneo: 'magia', arco: 'arco' };
const FORGED = { espadaDoble: 'mandoble', espadaGigante: 'mandoble', demoniaca: 'mandoble', kunai: 'arrojar', garras: 'garras', alabardaReal: 'alabarda', guandao: 'alabarda', guadanaSombria: 'guadana', hachaGemela: 'pesada', martilloGuerra: 'pesada', garrote: 'golpe', arcoLargo: 'arco', arcoElfico: 'arco', ballesta: 'ballesta', pistola: 'fuego', latigo: 'latigo', bastonMago: 'magia', bastonNigro: 'magia', pico: 'pesada', azadon: 'pesada', pala: 'lanza', horcaCampo: 'lanza', hoz: 'espada', cana: 'latigo', pocion: 'arrojar', antorcha: 'golpe' };
const GROUP = { espadas: 'espada', dagas: 'daga', asta: 'lanza', golpe: 'golpe', distancia: 'arrojar', magia: 'conjuro', escudos: 'escudo', herramientas: 'golpe' };
const LONG = new Set(['mandoble', 'lanza', 'alabarda', 'guadana', 'pesada']);
export function weaponClass(base) {
  if (base.forged) return FORGED[base.forged.species] ?? GROUP[WEAPONS[base.forged.species].group];
  if (base.item !== 'nada') return ITEM[base.item] ?? 'espada';
  const beast = base.kind === 'monstruo'; if (beast && base.species === 'zombi') return 'muerto';
  if (beast && (base.body === 'gigante' || base.hide === 'piedra' && base.back === 'nada')) return 'coloso'; if (beast) return 'garras'; return 'manos';
}
const shielded = (b) => (b.forgedOff ? isShield(b.forgedOff.species) : b.offhand.startsWith('escudo')), freeHand = (b) => !b.forgedOff && b.offhand === 'nada';
function humanMoves(base) {
  const c = weaponClass(base), l = [...CLASS[c]]; if (shielded(base) && !LONG.has(c)) l[2] = 'escudo';
  if (base.kind === 'monstruo') { if (base.headgear === 'cuernos') l.push('cornada'); if (base.hide === 'lava' || base.species === 'demonio') l.push('aliento'); if ((base.snout !== 'nada' || base.mouth === 'dientes') && !l.includes('morder')) l.push('morder'); if (base.body === 'gigante' && !l.includes('pisoton')) l.push('pisoton'); }
  return [...new Set(l)].slice(0, 5);
}

// ---------- Colores ----------
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join(''), ramp = (c) => [mixHex(c, '#ffffff', .75), c, mixHex(c, '#100818', .6)], of = (k) => PALETTES[k].slice(1);
const ENCH = { fuego: 'fuego', hielo: 'hielo', rayo: 'rayo', veneno: 'veneno', sagrado: 'sagrado', oscuro: 'oscuro', viento: 'qi' }, SPECIES = { dragon: 'fuego', sabueso: 'fuego', cerbero: 'fuego', golemLava: 'fuego', elemental: 'fuego', demonio: 'fuego', hidra: 'veneno', serpiente: 'veneno', arana: 'veneno', escorpion: 'veneno', slime: 'veneno', manticora: 'veneno', reptil: 'veneno', caballeroMuerte: 'oscuro', segador: 'oscuro', gargola: 'tierra', golem: 'tierra' };
// Color de la magia y color del filo
function tones(base) {
  const e = base.forged && ENCH[base.forged.effect], own = SPECIES[base.species], magic = e ? of(e) : own && own !== 'tierra' ? of(own) : ramp(['liche', 'nigromante'].includes(base.species) || base.item === 'bastonCraneo' ? base.eyes : base.item === 'baston' ? base.accent : base.kind === 'monstruo' ? base.eyes : '#8fb8ff');
  return { magic, edge: e ? of(e) : base.item === 'espadaMaldita' ? of('oscuro') : of('acero') };
}
const MAGIC = new Set(['proyectil', 'cargar', 'ondaMagica', 'estallidoLuz', 'circulo', 'relampago', 'aliento', 'escupir', 'arrojar', 'abanicoProyectiles', 'grito', 'rayoOcular', 'explosion', 'ondaOscura', 'remateMagia', 'barrera']), EDGE = new Set(['remateFilo', 'remateGiro', 'destello', 'estocada', 'trail']);
// De qué está hecho quien recibe el golpe: piedra, limo o espectro no saltan igual que la carne.
const MATTER = (b) => (b.kind !== 'monstruo' ? null : b.hide === 'piedra' || b.hide === 'lava' && b.body === 'gigante' ? { id: 'pielPiedra' } : b.species === 'slime' ? { id: 'salpicadura', pal: 'veneno' } : b.species === 'fantasma' ? { id: 'estelaEspectral', magic: 1 } : null);
function attach(base, spec, D, h) {
  if (spec.body) { const m = MATTER(base); if (m) spec = { ...spec, ...m }; } const fx = effect(spec.id), T = tones(base); if (spec.once) { fx.loop = false; const k = spec.once / fx.duration; fx.duration = spec.once; for (const l of fx.layers) { l.life = Math.min(4, l.life * k); l.mode = 'golpe'; } } else if (spec.stay) { fx.duration = spec.stay; for (const l of fx.layers) l.life = spec.stay; }
  if (['impacto', 'remateGolpe'].includes(spec.id) && base.forged && ENCH[base.forged.effect]) fx.colors = T.edge; else if (spec.pal) { fx.colors = of(spec.pal); if (spec.body) for (const l of fx.layers) l.colors = null; } else if (spec.magic || MAGIC.has(spec.id)) fx.colors = T.magic; else if (EDGE.has(spec.id)) fx.colors = T.edge; else if (spec.id === 'pisoton' && base.hide === 'lava') fx.colors = of('fuego'); if ((spec.id === 'garras' || spec.beast) && base.kind === 'monstruo') fx.colors = T.magic === undefined ? fx.colors : ramp(mixHex('#f0e6da', T.magic[1], .35));
  if (h && spec.bone === 'cabeza') for (const l of fx.layers) { l.y = clamp(l.y + 34, -300, 200); l.z = clamp(l.z + 30, -200, 200); }
  if (spec.z) for (const l of fx.layers) l.z = clamp(l.z + spec.z * 100, -200, 200);
  return { name: spec.name ?? NAME[spec.id] ?? spec.id, fx: cleanFx(fx), t: +(spec.t * D).toFixed(3), bone: spec.bone ?? '', scale: Math.round(clamp(spec.scale ?? 100, 20, 300) * (spec.bone ? 1 : 1)), front: spec.front !== false, follow: !!spec.follow };
}
const NAME = Object.fromEntries(Object.entries(EFFECTS).map(([k, v]) => [k, v.name]));
function trail(base, [t0, t1], D, bone, claw) {
  const T = tones(base), d = (t1 - t0) * D + .12;
  return { name: claw ? 'Estela de las garras' : 'Estela del arma', fx: cleanFx({ duration: d, loop: false, anchor: 'cuerpo', style: 'suave', size: 100, amount: 100, glow: 45, tilt: 0, colors: claw ? ramp(mixHex('#f0e6da', T.magic[1], .35)) : T.edge, layers: [layer('estela', { life: d, len: claw ? .1 : .13, w: claw ? 45 : 72, power: claw ? 90 : 120, noise: 0, hebra: claw ? 90 : 55 })] }), t: +(t0 * D).toFixed(3), bone, scale: 100, front: true, follow: false };
}

// ---------- Del dibujo de la pose a los giros ----------
// joints: articulaciones en reposo vistas desde (angle, pitch).
export function restOf(joints, angle, pitch) { const Ct = transpose(cameraMatrix(angle, pitch)), r = {}; for (const id in joints) { const j = joints[id]; r[id] = { p: vec3(Ct, j.x - 256, j.y - 560, j.z), tip: vec3(Ct, ...j.tip), edge: j.edge ? vec3(Ct, ...j.edge) : null, stiff: j.stiff }; } return r; }
function limb(root, target, a, b, pole) { // codo o rodilla
  let v = sub(target, root), d = clamp(len(v), Math.abs(a - b) + 1, (a + b) * .995); v = unit(v); const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), q = unit(sub(pole, v.map((c) => c * dot(pole, v)))); return [add(add(root, v, x), q, y), add(root, v, d)];
}
export function humanAttack(id, base, rest, intensity = 1, seconds) {
  const A0 = typeof id === 'string' ? H[id] : id, cls = weaponClass(base), A = A0.def && LONG.has(cls) ? { ...A0, two: ['lanza', 'alabarda', 'guadana'].includes(cls) ? .28 : -.16 } : A0, k = intensity, heavy = base.body === 'gigante' ? 1.22 : ['duende', 'nino', 'mini'].includes(base.body) ? .85 : 1, D = +(seconds ?? A.d * (A.loop ? 1 : heavy)).toFixed(3), gripOf = (f) => (freeHand(base) ? ('two' in f ? f.two : A.two) || 0 : 0), armed = !!rest.manoD.edge || base.item !== 'nada' || !!base.forged, armed2 = !!rest.manoI.edge;
  const chest0 = mix(rest.brazoD.p, rest.brazoI.p, .5), lens = Object.fromEntries(['D', 'I'].map((s) => [s, [len(sub(rest['antebrazo' + s].p, rest['brazo' + s].p)), len(sub(rest['mano' + s].p, rest['antebrazo' + s].p)), len(sub(rest['pantorrilla' + s].p, rest['muslo' + s].p)), len(rest['pantorrilla' + s].tip)]])), reach = lens.D[0] + lens.D[1], leg = lens.D[2] + lens.D[3], wlen = len(rest.manoD.tip);
  const home = { R: sub(rest.manoD.p, chest0).map((v) => v / reach), L: sub(rest.manoI.p, chest0).map((v) => v / reach), aim: unit(rest.manoD.tip), aim2: unit(rest.manoI.tip), lean: [0, 0, 0], hip: [0, 0, 0], D: [0, 0, 0], I: [0, 0, 0], yaw: 0, roll: 0, fly: 0, head: null, air: 0, edge: null };
  // Poses clave y, donde el arma recorre mucho ángulo, alguna intermedia para que siga un arco.
  const list = [...(A.loop || !A.f[0][0] ? [] : [[0, { ...home, two: A.f[0][1].two ?? A.two, hit: 0, u: 0 }]]), ...A.f.map(([t, f]) => [t, { ...home, two: A.two, hit: 0, u: t, ...f }])]; if (list.at(-1)[0] < 1) list.push([1, { ...home, yaw: A.yaw ?? 0, roll: A.roll ?? 0, two: list.at(-1)[1].two, hit: list.at(-1)[1].hit, u: 1 }]); const S = [];
  const turnTo = (a, b, u) => { const la = len(a), lb = len(b); if (la < .05 || lb < .05) return mix(a, b, u); const c = clamp(dot(unit(a), unit(b)), -1, 1), w = Math.acos(c); if (w < .05 || w > 3.05) return mix(a, b, u); const s = Math.sin(w), l = lerp(la, lb, u); return add(unit(a).map((v) => v * l * Math.sin((1 - u) * w) / s), unit(b), l * Math.sin(u * w) / s); }, lerp = (a, b, u) => a + (b - a) * u;
  list.forEach(([t, f], i) => { S.push([t, f]); const nx = list[i + 1]; if (!nx) return; const [t2, g] = nx, ang = Math.max(Math.acos(clamp(dot(unit(f.aim), unit(g.aim)), -1, 1)), Math.acos(clamp(dot(unit(f.R), unit(g.R)), -1, 1)), Math.abs(g.yaw - f.yaw) * RAD, Math.abs(g.roll - f.roll) * RAD), link = f.hit !== g.hit, n = ang > 1.5 ? 3 : ang > .7 || link ? 2 : 1, lift = (s, u) => { const q = mix(f[s], g[s], u); return link && len(sub(f[s], g[s])) > .1 ? add(q, [0, -.09 * Math.sin(u * Math.PI), 0]) : q; };
    for (let j = 1; j < n; j++) { const u = j / n; S.push([lerp(t, t2, u), { R: turnTo(f.R, g.R, u), L: turnTo(f.L, g.L, u), aim: turnTo(f.aim, g.aim, u), aim2: turnTo(f.aim2, g.aim2, u), lean: mix(f.lean, g.lean, u), hip: mix(f.hip, g.hip, u), D: lift('D', u), I: lift('I', u), two: g.two ?? f.two, hit: g.hit, u: link ? 0 : lerp(f.u, g.u, u), yaw: lerp(f.yaw, g.yaw, u), roll: lerp(f.roll, g.roll, u), fly: lerp(f.fly, g.fly, u), head: f.head && g.head ? [lerp(f.head[0], g.head[0], u), lerp(f.head[1], g.head[1], u)] : f.head ?? g.head, air: lerp(f.air, g.air, u), edge: f.edge && g.edge ? mix(f.edge, g.edge, u) : null }]); } });
  // El filo mira hacia donde se mueve el arma en el golpe más rápido y se conserva en el resto.
  const facing = (f) => matrixOf([f.yaw, 0, f.roll]), world = S.map(([, f]) => { const Y = facing(f); return { aim: on(Y, unit(f.aim)), tip: on(Y, add(f.R.map((v) => v * reach), unit(f.aim), wlen)) }; });   const side = (a, e) => unit(sub(e, a.map((c) => c * dot(e, a)))), edges = [], bow = /^arco/.test(base.forged?.species ?? base.item), flip = /katana|sable|cimitarra/.test(base.forged?.species ?? base.item) ? -1 : 1; 
  for (let from = 0, to; from < S.length; from = to) { // cada golpe de un combo orienta el filo por su cuenta
    to = from + 1; while (to < S.length && S[to][1].hit === S[from][1].hit) to++; let fast = Math.max(1, from), top = 0; for (let i = Math.max(1, from); i < to; i++) { const v = len(sub(world[i].tip, world[i - 1].tip)) / Math.max(.01, S[i][0] - S[i - 1][0]), u = S[i][1].u; if (u < .75 && u > .3 && v > top) { top = v; fast = i; } }
    edges[fast] = side(world[fast].aim, sub(world[fast].tip, world[fast - 1].tip).map((v) => v * flip));
    for (let i = fast + 1; i < to; i++) edges[i] = side(world[i].aim, on(between(world[i - 1].aim, world[i].aim), edges[i - 1])); for (let i = fast - 1; i >= from; i--) edges[i] = side(world[i].aim, on(between(world[i + 1].aim, world[i].aim), edges[i + 1]));
  }
  S.forEach(([, f], i) => { if (bow || (A.guards ? A.guards.has(f.hit) : A.def || A.re)) edges[i] = side(world[i].aim, on(facing(f), f.edge ?? [0, 0, 1])); });
  const tracks = {}, put = (b, t, m, extra) => { const a = angles(m), s = b.endsWith('I') ? -1 : 1; (tracks[b] ??= []).push({ t: +(t * D).toFixed(4), ...REST, turn: +a[0].toFixed(2), side: +(a[1] * s).toFixed(2), rot: +a[2].toFixed(2), ...extra, ease: 'arco' }); }, last = S.length - 1;
  const frame = (a, e) => { const n = cross(a, e); return [a[0], e[0], n[0], a[1], e[1], n[1], a[2], e[2], n[2]]; };
  S.forEach(([t, f], i) => {
    const two = gripOf(f), Y = facing(f), end = (i === 0 || i === last) && f.D === home.D, lean = f.lean.map((v) => v * k), L3 = matrixOf([lean[2], lean[1], lean[0]]), Wt = mul3(Y, L3), base0 = rest.cadera.p;
    let hip = on(Y, f.hip.map((v, j) => v * leg * (j === 1 ? 1 : k))); const feet = {}, hipAt = (s) => add(add(base0, hip), on(Y, sub(rest['muslo' + s].p, base0)));
    if (f.fly) { // dando vueltas: la cadera sube lo justo para que lo más bajo del cuerpo roce el suelo
      const rel = (p) => on(Y, on(L3, sub(p, rest.torso.p)))[1] + on(Y, sub(rest.torso.p, base0))[1], tip = on(matrixOf([0, 0, f.head?.[0] ?? 0]), rest.cabeza.tip), low = Math.max(leg * .17, ...['D', 'I'].flatMap((s) => [rel(rest['brazo' + s].p) + leg * .12, on(Y, sub(add(add(rest['pantorrilla' + s].p, rest['pantorrilla' + s].tip), f[s], leg * k), base0))[1]]), rel(add(rest.cabeza.p, tip, .5)) + len(tip) * .5);
      hip = [hip[0], lerp(hip[1], -low - base0[1] + f.hip[1] * leg, f.fly), hip[2]];
    }
    for (const s of ['D', 'I']) feet[s] = add(add(base0, on(Y, sub(add(add(rest['pantorrilla' + s].p, rest['pantorrilla' + s].tip), f[s], leg * k), base0))), [hip[0] * f.fly, hip[1], hip[2] * f.fly], Math.max(f.air, f.fly));
    if (f.fly) for (const s of ['D', 'I']) feet[s][1] = Math.min(feet[s][1], rest['pantorrilla' + s].p[1] + rest['pantorrilla' + s].tip[1]); // al rodar o levantarse, el pie no pasa del suelo
    if (!f.air) for (let n = 0; n < 6; n++) { let low = 0; for (const s of ['D', 'I']) low = Math.max(low, len(sub(feet[s], hipAt(s))) - (lens[s][2] + lens[s][3]) * .992); if (low <= .3) break; hip = add(hip, [0, low * 1.1, 0]); }
    put('cadera', t, Y, end ? {} : { x: +hip[0].toFixed(1), y: +hip[1].toFixed(1), z: +hip[2].toFixed(1) }); put('torso', t, L3); const hd = f.head ?? [-lean[0] * .55, -lean[2] * .75]; put('cabeza', t, matrixOf([f.head ? hd[1] - lean[2] * .8 : hd[1], 0, hd[0]]), A.re && f.roll && base.body === 'gigante' ? { y: +(-Math.sin(f.roll * RAD) * leg * .3).toFixed(1) } : {}); // los gigantes tienen la cabeza hundida entre los hombros
    const pt = add(add(base0, hip), on(Y, sub(rest.torso.p, base0))), at = (p) => add(pt, on(Wt, sub(p, rest.torso.p))), chest = at(chest0);
    let Hd = add(chest, on(Y, f.R), reach), aim = world[i].aim; const wrist = {};
    for (const s of ['D', 'I']) {
      const m = s === 'D' ? -1 : 1, sh = at(rest['brazo' + s].p), T = s === 'D' ? Hd : two && !end ? add(wrist.D, aim, two * reach) : add(chest, on(Y, f.L), reach), [el, hand] = limb(sh, T, lens[s][0], lens[s][1], on(Y, [m * .62, .75, -.35])); wrist[s] = hand;
      const Wu = mul3(between(on(Wt, sub(rest['antebrazo' + s].p, rest['brazo' + s].p)), sub(el, sh)), Wt), Wf = mul3(between(on(Wu, sub(rest['mano' + s].p, rest['antebrazo' + s].p)), sub(hand, el)), Wu);
      put('brazo' + s, t, end ? I3 : mul3(transpose(Wt), Wu)); put('antebrazo' + s, t, end ? I3 : mul3(transpose(Wu), Wf));
      if (s === 'D' ? armed : armed2) { const r = rest['mano' + s], e0 = r.edge ?? side(unit(r.tip), Math.abs(unit(r.tip)[2]) > .95 ? [1, 0, 0] : cross(unit(r.tip), [0, 0, 1])), a1 = s === 'D' ? aim : on(Y, unit(f.aim2)), e1 = s === 'D' ? edges[i] : side(a1, on(between(on(Y, unit(f.aim)), a1), edges[i])), W = mul3(frame(a1, e1), transpose(frame(unit(r.tip), e0))); put('mano' + s, t, end ? I3 : mul3(transpose(Wf), W)); }
      else if (s === 'I' && (base.offhand !== 'nada' || base.forgedOff)) put('manoI', t, end ? I3 : mul3(transpose(Wf), Wt));
    }
    for (const s of ['D', 'I']) { const h = hipAt(s), m = s === 'D' ? -1 : 1, [kn, an] = limb(h, feet[s], lens[s][2], lens[s][3], on(Y, [m * .28, 0, 1])), Wu = mul3(between(on(Y, sub(rest['pantorrilla' + s].p, rest['muslo' + s].p)), sub(kn, h)), Y), Wl = mul3(between(on(Wu, rest['pantorrilla' + s].tip), sub(an, kn)), Wu); put('muslo' + s, t, end ? I3 : mul3(transpose(Y), Wu)); put('pantorrilla' + s, t, end ? I3 : mul3(transpose(Wu), Wl)); }
  });
  const known = new Set(BONES.map((b) => b.id)); for (const b in tracks) { if (!known.has(b) || tracks[b].every((q) => CHZERO.every((c) => Math.abs(q[c]) < .05))) delete tracks[b]; }
  const fx = A.fx.map((s) => attach(base, s, D, reach)); for (const [q, bone, on] of [[A.trail, 'manoD', armed], [A.trail2, 'manoI', armed2]]) if (q && on) for (const w of Array.isArray(q[0]) ? q : [q]) fx.unshift(trail(base, w, D, bone)); for (const [a, b, bone] of A.claws ?? []) fx.unshift(trail(base, [a, b], D, bone, true));
  return { name: A.name, duration: D, loop: !!A.loop, keys: tracks, fx };
}
const CHZERO = ['rot', 'side', 'turn', 'x', 'y', 'z', 'est'];

// ---------- Criaturas: cada cuerpo ataca con lo que tiene ----------
// P: [momento, pose]. claw: estelas [desde, hasta, hueso].
const legs = (d, f, t) => ({ delanteraD: { rot: f }, delanteraI: { rot: f * .85 }, garraD: { rot: -f * d }, garraI: { rot: -f * .85 * d }, traseraD: { rot: t }, traseraI: { rot: t * .85 }, pieD: { rot: -t * d }, pieI: { rot: -t * .85 * d } }), wings = (s) => ({ alaD: { side: s }, alaI: { side: s } }), rear = (a) => ({ traseraD: { rot: a }, traseraI: { rot: a } });
const up = (a, k) => ({ cuerpo: { rot: -a * k }, ...rear(a * k) });
const C = {
  mordisco: { name: 'Mordisco', d: .8, fx: [flash('mordisco', .46, { bone: 'cabeza', scale: 75 })], P: (k, h, L) => [
    [.3, { cuerpo: { z: -22 * h * k, y: L * .16 * k, rot: -4 * k }, cabeza: { rot: -26 * k }, ...legs(1.8, -26 * k, -24 * k), cola: { rot: 20 * k }, ...wings(20 * k) }],
    [.46, { cuerpo: { z: 48 * h * k, y: -8 * h * k, rot: -5 * k }, cabeza: { rot: 16 * k }, ...legs(.4, -46 * k, 38 * k), cola: { rot: 6 * k }, ...wings(-16 * k) }],
    [.58, { cuerpo: { z: 46 * h * k, y: L * .05 }, cabeza: { rot: 24 * k, turn: 24 * k }, ...legs(.6, -22 * k, 24 * k) }], [.7, { cuerpo: { z: 40 * h * k, y: L * .05 }, cabeza: { rot: 20 * k, turn: -20 * k }, ...legs(.6, -18 * k, 20 * k) }]] },
  triple: { name: 'Triple mordisco', d: 1.1, fx: [[.3, 'Primer mordisco'], [.48, 'Segundo mordisco'], [.66, 'Tercer mordisco']].map(([t, name], i) => flash('mordisco', t, { bone: 'cabeza', scale: 65 + i * 12, name })), P: (k, h, L) => [
    [.18, { cuerpo: { z: -18 * h * k, y: L * .12 }, cabeza: { rot: -22 * k, turn: -26 * k }, ...legs(1.6, -22 * k, -20 * k) }], [.3, { cuerpo: { z: 18 * h * k }, cabeza: { rot: 16 * k, turn: -20 * k }, ...legs(.6, -26 * k, 18 * k) }], [.39, { cuerpo: { z: 14 * h * k }, cabeza: { rot: -14 * k, turn: 22 * k }, ...legs(.6, -20 * k, 16 * k) }], [.48, { cuerpo: { z: 32 * h * k }, cabeza: { rot: 18 * k, turn: 22 * k }, ...legs(.6, -30 * k, 24 * k) }],
    [.57, { cuerpo: { z: 26 * h * k, rot: -8 * k }, cabeza: { rot: -28 * k }, ...legs(.7, -20 * k, 18 * k) }], [.66, { cuerpo: { z: 54 * h * k, y: -6 * h }, cabeza: { rot: 24 * k }, ...legs(.4, -46 * k, 38 * k) }], [.78, { cuerpo: { z: 48 * h * k, y: L * .05 }, cabeza: { rot: 26 * k }, ...legs(.6, -20 * k, 22 * k) }]] },
  zarpazo: { name: 'Zarpazo', d: .85, claw: [[.34, .62, 'garraD']], fx: [flash('garras', .46, { bone: 'cabeza', scale: 80 })], P: (k, h, L) => [
    [.32, { ...up(16, k), cuerpo: { rot: -16 * k, turn: -18 * k, z: -8 * h }, delanteraD: { rot: -80 * k, side: 46 * k }, garraD: { rot: -30 * k }, delanteraI: { rot: 14 * k }, cabeza: { rot: 8 * k, turn: 12 * k }, cola: { turn: 18 * k } }],
    [.47, { ...up(6, k), cuerpo: { rot: -6 * k, turn: 18 * k, z: 26 * h * k }, delanteraD: { rot: -62 * k, side: -34 * k }, garraD: { rot: 8 * k }, delanteraI: { rot: 10 * k }, cabeza: { rot: 4 * k, turn: -12 * k }, cola: { turn: -18 * k } }],
    [.62, { cuerpo: { turn: 20 * k, z: 26 * h * k, y: L * .06 }, delanteraD: { rot: -24 * k, side: -30 * k }, garraD: { rot: 10 * k }, cabeza: { turn: -14 * k }, cola: { turn: -20 * k } }]] },
  salto: { name: 'Salto', d: 1, claw: [[.4, .62, 'garraD'], [.4, .62, 'garraI']], fx: [flash('mordisco', .56, { bone: 'cabeza', scale: 80 }), flash('caida', .62, { scale: 63 })], P: (k, h, L) => [
    [.2, { cuerpo: { z: -20 * h, y: L * .34, rot: -4 }, cabeza: { rot: -14 }, ...legs(1.9, -40, -40), cola: { rot: 20 } }], [.42, { cuerpo: { z: 40 * h * k, y: -72 * h * k, rot: -26 * k }, cabeza: { rot: 14 }, delanteraD: { rot: -78 }, delanteraI: { rot: -70 }, garraD: { rot: 16 }, garraI: { rot: 20 }, traseraD: { rot: 58 }, traseraI: { rot: 50 }, pieD: { rot: 14 }, pieI: { rot: 14 }, cola: { rot: -14 }, ...wings(34) }],
    [.6, { cuerpo: { z: 76 * h * k, y: L * .16, rot: 14 * k }, cabeza: { rot: 10 }, ...legs(1.1, -44, -14), ...wings(-14) }], [.74, { cuerpo: { z: 74 * h * k, y: L * .1 }, cabeza: { rot: 8 }, ...legs(1.3, -22, -18) }]] },
  embestida: { name: 'Embestida', d: 1.05, fx: [flash('polvo', .28, { front: false }), flash('impacto', .6, { bone: 'cabeza', scale: 95 })], P: (k, h, L) => [
    [.16, { cuerpo: { z: -26 * h, y: L * .1, rot: 8 }, cabeza: { rot: 26 }, ...legs(1.4, -14, -26), garraD: { rot: 30 } }], [.26, { cuerpo: { z: -30 * h, y: L * .1, rot: 8 }, cabeza: { rot: 28 }, ...legs(1.4, -20, -26), delanteraD: { rot: 24 } }],
    [.42, { cuerpo: { z: 24 * h * k, rot: 6 }, cabeza: { rot: 30 }, ...legs(.4, -44, 42) }], [.6, { cuerpo: { z: 92 * h * k, y: -4 * h, rot: 4 }, cabeza: { rot: 24 }, ...legs(.8, 34, -34) }], [.7, { cuerpo: { z: 94 * h * k, rot: -10 * k }, cabeza: { rot: -36 * k }, ...legs(.6, -24, 20) }]] },
  cornada: { name: 'Cornada', d: .75, fx: [flash('impacto', .5, { bone: 'cabeza', scale: 80 })], P: (k, h, L) => [
    [.32, { cuerpo: { z: -12 * h, y: L * .12, rot: 10 }, cabeza: { rot: 40 * k, turn: -20 * k }, ...legs(1.6, -22, -20) }], [.5, { cuerpo: { z: 34 * h * k, y: -4 * h, rot: -14 * k }, cabeza: { rot: -40 * k, turn: 20 * k }, ...legs(.5, -34, 28) }], [.66, { cuerpo: { z: 30 * h * k, rot: -8 * k }, cabeza: { rot: -34 * k, turn: 22 * k }, ...legs(.5, -20, 22) }]] },
  erguido: { name: 'Zarpazo erguido', d: 1.15, claw: [[.36, .56, 'garraD'], [.54, .74, 'garraI']], fx: [flash('garras', .46, { bone: 'cabeza', scale: 100 }), flash('garras', .64, { bone: 'cabeza', scale: 100 })], P: (k, h, L) => { const b = (t) => ({ cuerpo: { rot: -56 * k, y: -L * .26, z: -10 * h, turn: t }, traseraD: { rot: 50 * k }, traseraI: { rot: 50 * k }, cabeza: { rot: 44 * k, turn: -t * .7 } }); return [
    [.3, { ...b(-22), delanteraD: { rot: -74, side: 50 }, garraD: { rot: -36 }, delanteraI: { rot: -20 }, garraI: { rot: -30 } }], [.48, { ...b(20), delanteraD: { rot: -22, side: -36 }, garraD: { rot: -14 }, delanteraI: { rot: -74, side: 50 }, garraI: { rot: -36 } }], [.66, { ...b(-20), delanteraD: { rot: -10, side: -10 }, garraD: { rot: -30 }, delanteraI: { rot: -22, side: -36 }, garraI: { rot: -14 } }], [.84, { cuerpo: { rot: -6, y: L * .1, z: 14 * h }, cabeza: { rot: 8 }, ...legs(1.4, -20, -16) }]]; } },
  aplastar: { name: 'Aplastar', d: 1.1, fx: [flash('pisoton', .56, { scale: 74, z: .9 })], P: (k, h, L) => [
    [.36, { cuerpo: { rot: -46 * k, y: -L * .22, z: -8 * h }, traseraD: { rot: 42 * k }, traseraI: { rot: 42 * k }, cabeza: { rot: 30 * k }, delanteraD: { rot: -40 }, garraD: { rot: -40 }, delanteraI: { rot: -34 }, garraI: { rot: -40 }, cola: { rot: 20 }, ...wings(40) }],
    [.55, { cuerpo: { rot: 7 * k, y: L * .16, z: 24 * h * k }, cabeza: { rot: 16 * k }, ...legs(1.3, -26, -20), cola: { rot: -12 }, ...wings(-24) }], [.74, { cuerpo: { rot: 5 * k, y: L * .14, z: 24 * h * k }, cabeza: { rot: 12 * k }, ...legs(1.3, -24, -18) }]] },
  aliento: { name: 'Aliento', d: 1.5, fx: [flash('aliento', .36, { bone: 'cabeza', scale: 110, follow: true })], P: (k, h, L) => [
    [.28, { ...up(20, k), cuerpo: { rot: -20 * k, y: L * .05, z: -20 * h }, cabeza: { rot: -20 * k }, delanteraD: { rot: 18 * k }, delanteraI: { rot: 18 * k }, cola: { rot: 16 }, ...wings(40 * k) }],
    [.38, { cuerpo: { rot: 6 * k, y: L * .1, z: 20 * h * k }, cabeza: { rot: 10 * k, turn: -20 * k }, ...legs(1.4, -26, -20), ...wings(14 * k) }], [.6, { cuerpo: { rot: 6 * k, y: L * .1, z: 20 * h * k }, cabeza: { rot: 12 * k }, ...legs(1.4, -26, -20), ...wings(24 * k) }], [.82, { cuerpo: { rot: 6 * k, y: L * .1, z: 20 * h * k }, cabeza: { rot: 10 * k, turn: 20 * k }, ...legs(1.4, -26, -20), ...wings(14 * k) }]] },
  coletazo: { name: 'Coletazo', d: 1.1, claw: [[.3, .74, 'punta']], fx: [flash('polvoGiro', .5, { scale: 130, front: false })], P: (k, h, L) => [
    [.24, { cuerpo: { turn: -34, y: L * .1 }, cabeza: { turn: 24 }, cola: { turn: 40 }, punta: { turn: 34 }, ...legs(1.4, -18, -18) }], [.42, { cuerpo: { turn: 100, y: L * .06 }, cabeza: { turn: 20 }, cola: { turn: -34, rot: -8 }, punta: { turn: -40 }, ...legs(.8, -20, 20) }], [.58, { cuerpo: { turn: 235, y: L * .06 }, cabeza: { turn: 26 }, cola: { turn: -40, rot: -8 }, punta: { turn: -46 }, ...legs(.8, 20, -20) }],
    [.76, { cuerpo: { turn: 350, y: L * .08 }, cabeza: { turn: -10 }, cola: { turn: 14 }, punta: { turn: 20 }, ...legs(1.2, -16, -16) }], [1, { cuerpo: { turn: 360 } }]] },
  aletazo: { name: 'Vendaval', d: 1.05, fx: [flash('vendaval', .46, { bone: 'cuerpo', scale: 110 })], P: (k, h, L) => [
    [.3, { ...up(24, k), cuerpo: { rot: -24 * k, y: -L * .14 }, cabeza: { rot: 16 * k }, ...wings(58 * k), delanteraD: { rot: -30 }, delanteraI: { rot: -30 }, garraD: { rot: -30 }, garraI: { rot: -30 } }], [.48, { ...up(16, k), cuerpo: { rot: -16 * k, y: -L * .3, z: -10 * h }, cabeza: { rot: 18 * k }, alaD: { side: -46 * k, turn: 30 }, alaI: { side: -46 * k, turn: -30 }, delanteraD: { rot: -40 }, delanteraI: { rot: -40 }, garraD: { rot: -30 }, garraI: { rot: -30 } }], [.66, { cuerpo: { rot: -8 * k, y: L * .04 }, cabeza: { rot: 8 }, ...wings(20) }]] },
  aguijon: { name: 'Aguijón', d: .85, claw: [[.36, .58, 'punta']], fx: [flash('picadura', .5, { bone: 'punta', scale: 70 })], P: (k, h, L) => [
    [.32, { cuerpo: { y: L * .16, z: -12 * h }, cabeza: { rot: 8 }, cola: { rot: -20 * k }, punta: { rot: -26 * k }, ...legs(1.6, -24, -22) }], [.5, { cuerpo: { y: L * .12, z: 34 * h * k, rot: 8 }, cabeza: { rot: 14 }, cola: { rot: 58 * k }, punta: { rot: 50 * k }, ...legs(.9, -34, 22) }], [.64, { cuerpo: { y: L * .12, z: 32 * h * k, rot: 8 }, cabeza: { rot: 14 }, cola: { rot: 56 * k }, punta: { rot: 46 * k }, ...legs(.9, -30, 20) }]] },
  // Voladores
  picado: { name: 'Picado', d: 1, claw: [[.42, .62, 'alaD'], [.42, .62, 'alaI']], fx: [flash('mordisco', .54, { bone: '', scale: 60, z: .9, y: -1.5 })], P: (k, h) => [[.28, { cuerpo: { y: -60 * h * k, z: -36 * h * k, rot: -22 * k }, ...wings(50 * k), pataD: { rot: -20 }, pataI: { rot: -20 } }], [.42, { cuerpo: { y: -10 * h, z: 20 * h * k, rot: 40 * k }, ...wings(64 * k) }], [.56, { cuerpo: { y: 54 * h * k, z: 86 * h * k, rot: 16 * k }, ...wings(-24 * k), pataD: { rot: -70 }, pataI: { rot: -70 }, cola: { rot: 34 } }], [.72, { cuerpo: { y: 8 * h, z: 66 * h * k, rot: -14 * k }, ...wings(42 * k) }]] },
  chillido: { name: 'Chillido sónico', d: 1.1, fx: [flash('grito', .36, { bone: 'cuerpo', scale: 100 })], P: (k, h) => [[.28, { cuerpo: { y: -22 * h, z: -22 * h, rot: -24 * k, est: -8 }, ...wings(52 * k) }], [.4, { cuerpo: { y: 0, z: 20 * h * k, rot: 12 * k, est: 8 }, ...wings(-14 * k), cola: { rot: 20 } }], [.55, { cuerpo: { z: 16 * h * k, rot: 8 * k, est: 3 }, ...wings(16 * k) }], [.72, { cuerpo: { z: 18 * h * k, rot: 12 * k, est: 7 }, ...wings(-10 * k) }]] },
  garrasAire: { name: 'Garras al vuelo', d: .85, fx: [flash('garras', .48, { bone: '', scale: 80, z: .7, y: -1.45 })], P: (k, h) => [[.3, { cuerpo: { y: -40 * h, z: -10 * h, rot: 8 }, ...wings(54 * k), pataD: { rot: 30 }, pataI: { rot: 30 } }], [.48, { cuerpo: { y: 10 * h, z: 56 * h * k, rot: -38 * k }, ...wings(-20 * k), pataD: { rot: -96, side: 10 }, pataI: { rot: -96, side: 10 } }], [.64, { cuerpo: { y: 0, z: 50 * h * k, rot: -26 * k }, ...wings(40 * k), pataD: { rot: -50 }, pataI: { rot: -50 } }]] },
  rayoOjo: { name: 'Rayo ocular', d: 1.4, fx: [flash('cargar', .06, { bone: '', scale: 80, z: .7, y: -1.75, follow: true }), flash('rayoOcular', .4, { bone: '', scale: 110, y: -1.7, z: .5 })], P: (k, h) => [[.34, { cuerpo: { z: -14 * h, est: -10, rot: -8 }, ...wings(40), cola: { rot: -10 } }], [.42, { cuerpo: { z: -26 * h, est: 7, rot: 4 }, ...wings(-10), cola: { rot: 26 } }], [.78, { cuerpo: { z: -24 * h, est: 4, rot: 4 }, ...wings(6), cola: { rot: 20 } }]] },
  embestidaAire: { name: 'Embestida', d: .9, fx: [flash('impacto', .52, { bone: '', scale: 85, z: 1.1, y: -1.75 })], P: (k, h) => [[.3, { cuerpo: { z: -40 * h * k, rot: -18 * k, est: -10 }, ...wings(50) }], [.52, { cuerpo: { z: 84 * h * k, rot: 24 * k, est: 10 }, ...wings(-26), cola: { rot: 46 } }], [.66, { cuerpo: { z: 60 * h * k, rot: -8 * k, est: -6 }, ...wings(30) }]] },
  pulso: { name: 'Pulso oscuro', d: 1.2, fx: [flash('ondaOscura', .44, { pal: 'oscuro', bone: '', scale: 100, y: -1.6 })], P: (k, h) => [[.36, { cuerpo: { est: -22 * k, y: 10 * h }, ...wings(-30), cola: { rot: -16 } }], [.48, { cuerpo: { est: 20 * k, y: -14 * h }, ...wings(56), cola: { rot: 20 } }], [.7, { cuerpo: { est: 4 }, ...wings(30) }]] },
  // Masas y espectros
  aplastarMasa: { name: 'Aplastamiento', d: 1.1, fx: [flash('pisoton', .62, { scale: 68, z: .5, pal: 'veneno' })], P: (k, h) => [[.2, { cuerpo: { est: -40 * k } }], [.42, { cuerpo: { est: 26 * k, y: -120 * h * k, z: 24 * h * k } }], [.54, { cuerpo: { est: 14 * k, y: -90 * h * k, z: 44 * h * k } }], [.62, { cuerpo: { est: -48 * k, z: 50 * h * k } }], [.76, { cuerpo: { est: 10 * k, z: 46 * h * k } }]] },
  escupir: { name: 'Escupitajo', d: .9, fx: [flash('escupir', .46, { bone: 'cabeza', scale: 90 })], P: (k, h) => [[.32, { cuerpo: { est: -24 * k, rot: -14 * k, z: -10 * h }, cabeza: { y: 6 }, cuello: { rot: -26 * k } }], [.46, { cuerpo: { est: 18 * k, rot: 16 * k, z: 14 * h * k }, cuello: { rot: 30 * k } }], [.62, { cuerpo: { est: -8 * k, rot: 6 * k, z: 8 * h }, cuello: { rot: 20 * k } }]] },
  embestidaMasa: { name: 'Embestida', d: .8, fx: [flash('impacto', .52, { bone: 'cabeza', scale: 80 })], P: (k, h) => [[.3, { cuerpo: { est: -36 * k, z: -12 * h * k } }], [.5, { cuerpo: { est: 30 * k, z: 56 * h * k, y: -42 * h * k, rot: 20 * k } }], [.65, { cuerpo: { est: -30 * k, z: 62 * h * k } }]] },
  garraEspectral: { name: 'Garra espectral', d: .95, fx: [flash('garras', .46, { bone: 'cabeza', scale: 105 }), flash('estelaEspectral', .34, { bone: 'cuerpo', scale: 80, front: false, follow: true })], P: (k, h) => [[.3, { cuerpo: { z: -36 * h, y: -20 * h, rot: -18 * k, est: 8 } }], [.48, { cuerpo: { z: 70 * h * k, y: 6 * h, rot: 28 * k, est: 12 }, cabeza: { z: 8 } }], [.66, { cuerpo: { z: 60 * h * k, rot: 12 * k, est: -4 } }]] },
  lamento: { name: 'Lamento', d: 1.3, fx: [flash('grito', .36, { bone: 'cabeza', scale: 115 })], P: (k, h) => [[.3, { cuerpo: { est: -14 * k, rot: -12 * k, z: -12 * h }, cabeza: { y: 4 } }], [.42, { cuerpo: { est: 16 * k, rot: 12 * k, z: 10 * h }, cabeza: { y: -4 } }], [.56, { cuerpo: { est: 9 * k, rot: 8 * k } }], [.72, { cuerpo: { est: 15 * k, rot: 12 * k } }]] },
  orbe: { name: 'Orbe', d: 1.1, fx: [flash('cargar', .06, { bone: 'cabeza', scale: 70, follow: true }), flash('proyectil', .48, { bone: 'cabeza', scale: 100 })], P: (k, h) => [[.36, { cuerpo: { rot: -14 * k, z: -14 * h, est: 6 } }], [.48, { cuerpo: { rot: 18 * k, z: 18 * h * k } }], [.66, { cuerpo: { rot: 12 * k, z: 14 * h * k } }]] },
  estallar: { name: 'Estallido ígneo', d: 1.2, fx: [flash('explosion', .46, { bone: 'cuerpo', scale: 95, y: 0 })], P: (k, h) => [[.36, { cuerpo: { est: -26 * k, y: 0 } }], [.47, { cuerpo: { est: 26 * k, y: -20 * h }, cabeza: { y: -12 } }], [.66, { cuerpo: { est: 6 * k } }]] },
  // Arañas y escorpiones
  picar: { name: 'Mordisco venenoso', d: .8, fx: [flash('picadura', .5, { bone: 'cabeza', scale: 75 })], P: (k, h) => [[.34, { cuerpo: { rot: -24 * k, y: -10 * h * k, z: -18 * h * k }, pata1D: { side: 60 * k }, pata1I: { side: 60 * k } }], [.5, { cuerpo: { rot: 16 * k, y: 8 * h * k, z: 44 * h * k }, cabeza: { rot: 20 * k }, pata1D: { side: -6 * k, turn: 24 * k }, pata1I: { side: -6 * k, turn: -24 * k } }], [.64, { cuerpo: { rot: 12 * k, y: 8 * h, z: 40 * h * k }, cabeza: { rot: 14 * k } }]] },
  telarana: { name: 'Telaraña', d: 1.05, fx: [flash('telarana', .46, { bone: 'cabeza', scale: 100 })], P: (k, h) => [[.34, { cuerpo: { rot: 16 * k, y: 6 * h }, abdomen: { rot: 36 * k }, pata4D: { side: -10 }, pata4I: { side: -10 } }], [.48, { cuerpo: { rot: 20 * k, y: 4 * h, z: 8 * h }, abdomen: { rot: 66 * k }, cabeza: { rot: -14 } }], [.7, { cuerpo: { rot: 16 * k, z: 6 * h }, abdomen: { rot: 54 * k } }]] },
  patas: { name: 'Zarpazo de patas', d: .9, claw: [[.3, .5, 'pata1D'], [.46, .68, 'pata1I']], fx: [flash('garras', .42, { bone: 'cabeza', scale: 65 }), flash('garras', .58, { bone: 'cabeza', scale: 65 })], P: (k, h) => [[.28, { cuerpo: { rot: -26 * k, y: -8 * h, z: 6 * h }, pata1D: { side: 78 * k, turn: -10 }, pata1I: { side: 50 * k } }], [.44, { cuerpo: { rot: -10 * k, z: 28 * h * k }, pata1D: { side: -4, turn: 40 * k }, pata1I: { side: 80 * k, turn: 10 } }], [.6, { cuerpo: { rot: -4 * k, z: 36 * h * k }, pata1D: { side: 0, turn: 20 }, pata1I: { side: -4, turn: -40 * k } }]] },
  aguijonCola: { name: 'Aguijón', d: .85, claw: [[.36, .56, 'abdomen']], fx: [flash('picadura', .5, { bone: 'abdomen', scale: 85 })], P: (k, h) => [[.33, { cuerpo: { rot: 6, y: 6 * h, z: -14 * h }, abdomen: { rot: -26 * k }, cabeza: { rot: -6 } }], [.5, { cuerpo: { rot: -4, y: 4 * h, z: 38 * h * k }, abdomen: { rot: 58 * k, z: 10 * h }, cabeza: { rot: 10 } }], [.64, { cuerpo: { rot: -2, y: 4 * h, z: 36 * h * k }, abdomen: { rot: 52 * k, z: 10 * h }, cabeza: { rot: 8 } }]] },
  pinzas: { name: 'Pinzas', d: .8, fx: [flash('mordisco', .46, { bone: 'cabeza', scale: 70, name: 'Pinza' })], P: (k, h) => [[.3, { cuerpo: { z: -20 * h, rot: -10 }, cabeza: { rot: -16 * k, turn: -22 * k }, abdomen: { rot: 8 } }], [.47, { cuerpo: { z: 46 * h * k, rot: 4 }, cabeza: { rot: 8 * k, turn: 14 * k, z: 8 * h } }], [.62, { cuerpo: { z: 40 * h * k }, cabeza: { turn: -10 * k } }]] },
  // Serpientes
  mordiscoSerpiente: { name: 'Mordisco', d: .7, fx: [flash('mordisco', .44, { bone: 'cabeza', scale: 60 })], P: (k, h) => [[.35, { cuello: { rot: -28 * k }, cabeza: { rot: 16 * k }, cuerpo: { est: -8 * k } }], [.49, { cuello: { rot: 62 * k, z: 14 * h * k }, cabeza: { rot: -44 * k }, cuerpo: { z: 18 * h * k } }], [.62, { cuello: { rot: 58 * k, z: 12 * h * k }, cabeza: { rot: -34 * k }, cuerpo: { z: 14 * h * k } }]] },
  colaSerpiente: { name: 'Coletazo', d: .95, claw: [[.3, .66, 'cola']], fx: [flash('polvoGiro', .5, { scale: 90, front: false })], P: (k, h) => [[.28, { cuerpo: { turn: -40 }, cuello: { turn: 20, rot: -8 }, cola: { turn: 40 } }], [.44, { cuerpo: { turn: 100 }, cuello: { rot: 10 }, cola: { turn: -40 } }], [.6, { cuerpo: { turn: 240 }, cuello: { rot: 10 }, cola: { turn: -50 } }], [.76, { cuerpo: { turn: 350 }, cola: { turn: 20 } }], [1, { cuerpo: { turn: 360 } }]] },
};
const KIND = { lobo: ['mordisco', 'zarpazo', 'salto'], jabali: ['embestida', 'cornada', 'aplastar'], oso: ['erguido', 'mordisco', 'aplastar'], dragon: ['aliento', 'mordisco', 'coletazo', 'zarpazo'], cerbero: ['triple', 'aliento', 'salto'], sabueso: ['mordisco', 'aliento', 'salto'], manticora: ['aguijon', 'zarpazo', 'salto'], grifo: ['zarpazo', 'mordisco', 'salto'], hidra: ['triple', 'aliento', 'coletazo'],
  slime: ['aplastarMasa', 'escupir', 'embestidaMasa'], fantasma: ['garraEspectral', 'lamento', 'orbe'], elemental: ['orbe', 'estallar', 'embestidaMasa'], arana: ['picar', 'telarana', 'patas'], escorpion: ['aguijonCola', 'pinzas', 'escupirVeneno'], murcielago: ['picado', 'chillido', 'garrasAire'], ojo: ['rayoOjo', 'embestidaAire', 'pulso'], serpiente: ['mordiscoSerpiente', 'escupir', 'colaSerpiente'] };
C.escupirVeneno = { ...C.escupir, name: 'Chorro de veneno', P: (k, h) => [[.32, { cuerpo: { rot: -8, z: -14 * h }, abdomen: { rot: -20 * k } }], [.46, { cuerpo: { rot: 4, z: 16 * h * k }, abdomen: { rot: 34 * k } }], [.64, { cuerpo: { rot: 2, z: 12 * h }, abdomen: { rot: 26 * k } }]], fx: [flash('escupir', .46, { bone: 'abdomen', scale: 90 })] };
// Armas sueltas: tajo, estocada y lanzamiento del propio objeto
const W = {
  tajoArma: { name: 'Tajo', d: .7, claw: [[.3, .66, 'hoja']], fx: [], P: (k) => [[.3, { mango: { side: -58 * k, x: -20 * k }, adorno: { side: -14 * k } }], [.5, { mango: { side: 96 * k, x: 26 * k }, hoja: { est: 5 * k }, efecto: { est: 16 * k }, adorno: { side: 40 * k } }], [.68, { mango: { side: 108 * k, x: 26 * k }, adorno: { side: -12 * k } }]] },
  estocadaArma: { name: 'Estocada', d: .6, fx: [flash('destello', .46, { bone: 'hoja', scale: 90 })], P: (k) => [[.32, { mango: { y: 44 * k }, adorno: { side: 10 * k } }], [.5, { mango: { y: -84 * k }, hoja: { est: 6 * k }, efecto: { est: 18 * k } }], [.64, { mango: { y: -78 * k } }]] },
};
Object.assign(C, BEASTS, HURT_BEASTS); Object.assign(W, GUARDS, HURT_WEAPONS);
export function attackIds(base, rig) { if (base.kind === 'efecto') return []; if (rig === 'arma') return ['tajoArma', 'estocadaArma']; if (rig === 'humanoide') return humanMoves(base); const l = [...(KIND[base.species] ?? KIND.lobo)]; if (base.wings && base.wings !== 'nada' && (rig === 'dragon')) l.push('aletazo'); return l; }
// Plantillas de ataque del cuerpo actual: atacar, atacar2, atacar3…
export const attackTypes = (base, rig) => Object.fromEntries(attackIds(base, rig).map((id, i) => [i ? 'atacar' + (i + 1) : 'atacar', { name: (rig === 'humanoide' ? H : { ...C, ...W })[id].name, id }]));
// Defensa y esquiva: defensa, defensa2… con el mismo significado en todos los cuerpos (ver creatureSlots).
function humanSlots(base) {
  const c = weaponClass(base), shield = shielded(base), magic = ['magia', 'conjuro'].includes(c), giant = base.body === 'gigante' || c === 'coloso', bare = ['manos', 'garras', 'coloso', 'muerto'].includes(c), g = shield ? 'Escudo' : magic ? 'Magica' : c === 'coloso' ? 'Coloso' : bare ? 'Brazos' : 'Arma';
  return { 1: 'guardia' + g, 2: 'mantener' + g, 3: shield ? 'paradaEscudo' : 'parada', 4: 'atras', 5: 'izquierda', 6: 'derecha', ...(c === 'coloso' ? {} : { 7: 'agacharse' }), ...(giant || c === 'muerto' ? {} : { 8: 'voltereta' }), ...(!giant && !shield && ['daga', 'garras', 'manos', 'arrojar'].includes(c) ? { 9: 'mortal' } : {}) };
}
export const defenseTypes = (base, rig) => (base.kind === 'efecto' ? {} : Object.fromEntries(Object.entries(rig === 'humanoide' ? humanSlots(base) : creatureSlots(base, rig)).map(([n, id]) => { const A = (rig === 'humanoide' ? H : { ...C, ...W })[id]; return ['defensa' + (n === '1' ? '' : n), { name: A.name, id, loop: !!A.loop }]; })));
// Reacciones a los golpes: reaccion, reaccion2… (ver reactionSlots).
export const reactionTypes = (base, rig) => (base.kind === 'efecto' ? {} : Object.fromEntries(Object.entries(reactionSlots(base, rig)).map(([n, id]) => { const A = (rig === 'humanoide' ? H : { ...C, ...W })[id]; return ['reaccion' + (n === '1' ? '' : n), { name: A.name, id, loop: !!A.loop }]; })));
export const isDefense = (type) => /^defensa\d*$/.test(type ?? ''), isReaction = (type) => /^reaccion\d*$/.test(type ?? ''), isMove = (type) => isAttack(type) || isDefense(type) || isReaction(type);
const moveTypes = (base, rig) => ({ ...attackTypes(base, rig), ...defenseTypes(base, rig), ...reactionTypes(base, rig) });
// Lo que se puede encadenar en un combo: ataques y defensas, salvo las guardias en bucle.
export const chainTypes = (base, rig) => Object.fromEntries(Object.entries({ ...attackTypes(base, rig), ...defenseTypes(base, rig) }).filter(([, t]) => !t.loop));
export const isAttack = (type) => /^atacar\d*$/.test(type ?? '');
export const ATTACK_NAMES = new Set(['Atacar', ...[H, C, W].flatMap((o) => Object.values(o).map((a) => a.name))]);
export function buildAttack(type, base, o) { const { id } = moveTypes(base, o.rig)[type]; return { type, ...compose(o.rig === 'humanoide' ? H[id] : { ...C, ...W }[id], base, o) }; }
function compose(A, base, { rig, bones, joints, angle, pitch, intensity = 1, height = 400, leg = 150 }) {
  if (rig === 'humanoide') return humanAttack(A, base, restOf(joints, angle, pitch), intensity);
  const grip = rig === 'arma' && joints?.mango ? restOf(joints, angle, pitch).mango.p[1] : null; // un arma larga cae más que una corta; un escudo, que es ancho, menos
  const frames = [...A.P(intensity, height / 400, leg, grip === null ? 60 : Math.max(20, -grip - (isShield(base.species) ? 120 : 28)))]; if (A.re && grip !== null && joints.adorno.y - joints.mango.y < 30) for (const f of frames) if (f[1].adorno) { const { adorno, ...pose } = f[1]; f[1] = pose; } // la cuerda de un arco o el emblema de un escudo no cuelgan
  if (frames[0][0]) frames.unshift([0, {}]); if (frames.at(-1)[0] < 1) frames.push([1, {}]); const D = A.d, a = { name: A.name, duration: D, loop: !!A.loop, keys: {} }, ids = new Set(bones.map((b) => b.id));
  for (const b of new Set(frames.flatMap(([, q]) => Object.keys(q)))) if (ids.has(b)) a.keys[b] = frames.map(([t, q]) => ({ t: t * D, ...REST, ...q[b], ease: 'suave' }));
  const ok = (b) => (b && !ids.has(b) ? '' : b); a.fx = [...(A.claw ?? []).map(([t0, t1, b]) => trail(base, [t0, t1], D, b, rig !== 'arma')), ...A.fx.map((s) => { const e = attach(base, { ...s, bone: ok(s.bone) }, D); if (s.y) for (const l of e.fx.layers) l.y = clamp(l.y + s.y * 100 * height / 260 / (e.scale / 100), -300, 200); return e; })]; return a;
}


// ---------- Combos ----------
export const MAX_HITS = 6;
export const isCombo = (a) => a?.type === 'combo' && Array.isArray(a.hits) && a.hits.length > 1;
// Combos listos con los ataques del cuerpo y el arma actuales. En las armas de disparo el golpe de cerca abre el combo.
export function readyCombos(base, rig) {
  const l = Object.keys(attackTypes(base, rig)); if (l.length < 2) return []; const D = defenseTypes(base, rig), more = [{ name: 'Desviar y contraatacar', hits: ['defensa3', 'atacar'] }, ...(D.defensa4 ? [{ name: 'Esquivar y responder', hits: ['defensa4', 'atacar', 'atacar2'] }] : [])]; const far = rig === 'humanoide' && ['arco', 'ballesta', 'fuego'].includes(weaponClass(base)), [a, b, c = a, d] = far ? [l[2], l[0], l[1], l[3]] : l;
  if (l.length === 2) return [{ name: 'Combo doble', hits: [a, b] }, { name: 'Combo triple', hits: [a, a, b] }, ...more];
  return [{ name: 'Combo doble', hits: [a, b] }, { name: 'Combo triple', hits: [a, b, c] }, { name: 'Combo largo', hits: d ? [a, b, c, d] : [a, b, a, c] }, ...more];
}
// Une varios ataques: cada golpe sale del final del anterior, sin volver al reposo hasta el último.
// own: efectos retocados de un ataque, { atacar2: { fx, span } }, para que el combo use los tuyos.
export function buildCombo(hits, base, o, { pace = 100, finish = true, own = {} } = {}) {
  const human = o.rig === 'humanoide', T = chainTypes(base, o.rig), all = Object.keys(attackTypes(base, o.rig)), speed = pace / 100, k = o.intensity ?? 1, list = [], fx = [], trails = [[], []], claws = [], marks = [], mine = [], guards = new Set();
  hits = hits.map((q, i) => (q in T ? q : all[i % all.length])); let t = 0, yaw = 0, roll = 0, tilt = 0, prev = null;
  hits.forEach((type, n) => {
    const { id, name } = T[type], A = human ? H[id] : { ...C, ...W }[id], last = n === hits.length - 1, big = last && finish && !(human ? H[id] : { ...C, ...W }[id]).def, full = human ? A.f : A.P(k, (o.height ?? 400) / 400, o.leg ?? 150), f = full.filter(([q]) => q < 1), D = A.d / speed, wind = f[0][0], end = f.at(-1)[0], before = f.at(-2)?.[0] ?? wind;
    // Al enlazar se acorta la preparación y se recorta la pausa del final, salvo en los ataques sostenidos y en los que giran.
    const lead = wind * D * (n ? big ? .95 : .7 : 1), spin = (human ? f.at(-1)[1].yaw : f.at(-1)[1].cuerpo?.turn) ?? 0, over = (human ? f.at(-1)[1].roll : f.at(-1)[1].cuerpo?.side ?? f.at(-1)[1].mango?.side) ?? 0, whole = A.dodge || Math.abs(spin) > 180 || Math.abs(over) > 180, contact = f.find(([q]) => q >= ((A.fx.find((e) => e.t > wind) ?? { t: .5 }).t))?.[0] ?? end, stop = (big ? .085 : .035) / speed * (HOLD.has(id) || whole || contact >= end ? 0 : 1), keep = last || HOLD.has(id) || whole ? 1 : .35, begin = t, grow = big ? 1.3 : 1 + Math.min(3, n) * .07, at = (q) => (q > contact + 1e-6 ? stop : 0) + begin + (q < wind ? q / wind * lead : lead + (Math.min(q, before) - wind) * D + Math.max(0, Math.min(q, end) - before) * D * keep + Math.max(0, q - end) * D * (last ? 1 : 0)), swing = f.at(-1)[1];
    f.forEach(([q, pose], i) => {
      const p = human ? { ...pose, two: A.two, hit: n, u: q, yaw: (pose.yaw ?? 0) + yaw, roll: (pose.roll ?? 0) + roll } : shift(pose, yaw, tilt);
      if (human && !i && prev) { const z = [0, 0, 0]; p.hip = mix(pose.hip ?? z, prev.hip ?? z, .4); for (const s of ['D', 'I']) p[s] = mix(pose[s] ?? z, prev[s] ?? z, .55); }
      list.push([at(q), p]); if (stop && q === contact) list.push([at(q) + stop, p]); // un instante de pausa al conectar
    });
    prev = swing; yaw += 360 * Math.round(spin / 360); if (Math.abs(over) > 180) { if (human) roll += 360 * Math.round(over / 360); else tilt += 360 * Math.round(over / 360); } if (A.def) guards.add(n); if (last && human && full.at(-1)[0] === 1) list.push([at(1), { yaw, roll, two: A.two, hit: n, u: 1 }]);
    marks.push({ name, from: begin, to: at(1), hit: at((A.fx.find((q) => q.t > wind) ?? { t: .5 }).t) }); t = at(1);
    if (own[type]) { mine.push(...own[type].fx.map((e) => { const q = structuredClone(e); q.t = at(e.t / own[type].span); q.scale = Math.min(300, Math.round(q.scale * grow)); if (q.fx.layers.some((l) => l.type === 'estela')) { q.fx.duration = Math.max(.1, q.fx.duration * A.d / own[type].span / speed); for (const l of q.fx.layers) l.life = q.fx.duration; } return q; })); return; }
    for (const q of A.fx) fx.push({ ...q, t: at(q.t), scale: (q.scale ?? 100) * grow, ...(q.once ? { once: q.once / speed } : {}) });
    const extra = big && finisher(A, at); if (extra) fx.push({ ...extra, bone: extra.bone === BODY ? (human ? 'torso' : 'cuerpo') : extra.bone });
    [A.trail, A.trail2].forEach((q, i) => q && trails[i].push(q.map(at))); for (const [a, b, bone] of [A.claws, A.claw].flat().filter(Boolean)) claws.push([at(a), at(b), bone]);
  });
  const D = t, u = (q) => q / D, M = { name: 'Combo', d: D, fx: fx.map((q) => ({ ...q, t: u(q.t) })), claws: claws.map(([a, b, c]) => [u(a), u(b), c]) }; M.claw = M.claws; const frames = list.map(([q, p]) => [u(q), p]); if (!human && (yaw || tilt)) frames.push([1, shift({}, yaw, tilt, frames)]);
  Object.assign(M, human ? { f: frames, yaw, roll, guards } : { P: () => frames }); trails.forEach((l, i) => { if (l.length) M[i ? 'trail2' : 'trail'] = l.map((q) => q.map(u)); });
  const a = compose(M, base, o), f = a.duration / D; a.fx.push(...mine.map((e) => ({ ...e, t: +(e.t * f).toFixed(3) }))); a.fx.sort((p, q) => p.t - q.t);
  return { type: 'combo', hits, pace, finish, ...a, steps: marks.map((m) => ({ name: m.name, from: +(m.from * f).toFixed(3), hit: +(m.hit * f).toFixed(3), to: +(m.to * f).toFixed(3) })) };
}
// Efecto extra del último golpe, según lo que golpea: el suelo, la magia, el filo o el peso.
function finisher(A, at) {
  const main = [...A.fx].reverse().find((q) => GROUND.has(q.id)) ?? A.fx.findLast((q) => q.id !== 'cargar' && q.id !== 'circulo') ?? { id: 'destello', t: .5, bone: 'hoja' }, sort = GROUND.has(main.id) ? 'remateSuelo' : main.id === 'polvoGiro' ? 'remateGiro' : CUT.has(main.id) ? 'remateFilo' : MAGIC.has(main.id) || main.id === 'relampago' || main.id === 'explosion' ? 'remateMagia' : 'remateGolpe', far = { proyectil: 2, fogonazo: 1.9, arrojar: 1.9, abanicoProyectiles: 1.7, flecha: 1.9 }[main.id] ?? 0;
  if (FULL.has(main.id)) return null; const { z, y, pal } = main, bone = main.id === 'polvoGiro' ? BODY : main.bone; return { id: sort, t: at(main.t) + ({ proyectil: .42, fogonazo: .08, arrojar: .14, abanicoProyectiles: .14, flecha: .12 }[main.id] ?? 0), bone, scale: { remateSuelo: 95, remateGiro: 90, remateFilo: 72 }[sort] ?? (main.id === 'estallidoLuz' ? 42 : 78), beast: main.id === 'garras' || main.id === 'mordisco', front: sort !== 'remateSuelo', ...(z || far ? { z: (z ?? 0) + far } : {}), ...(y ? { y } : {}), ...(pal ? { pal } : main.id === 'bloqueo' ? { pal: 'hielo' } : {}) };
}
const BODY = '*', FULL = new Set(['telarana', 'escupir', 'aliento', 'grito', 'rayoOcular', 'ondaOscura', 'vendaval']), GROUND = new Set(['pisoton', 'caida', 'lluviaFlechas']), CUT = new Set(['destello', 'estocada', 'garras', 'latigazo', 'flecha', 'mordisco', 'polvoGiro', 'arrojar', 'abanicoProyectiles']);
const HOLD = new Set(['aliento', 'rayoOjo', 'chillido', 'lamento', 'agarrar', 'invocar']);
const shift = (pose, turn, side, frames) => { if (!turn && !side) return pose; const b = pose.mango || frames?.some(([, p]) => p.mango) ? 'mango' : 'cuerpo', q = pose[b] ?? {}; return { ...pose, [b]: { ...q, turn: (q.turn ?? 0) + turn, side: (q.side ?? 0) + side } }; };
