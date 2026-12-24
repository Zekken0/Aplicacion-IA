// Movimientos listos de cada esqueleto. Cada pose se escribe una vez y sirve para las 8 direcciones.
import { REST } from './core.mjs';
const TAU = Math.PI * 2, cos = (p) => Math.cos(p * TAU), hump = (p, c, w) => { const d = Math.abs(((p - c + 1.5) % 1) - .5); return d < w ? .5 + .5 * Math.cos((d / w) * Math.PI) : 0; };

function gait(p, k, h, run) {
  const A = run ? 46 : 27, arm = run ? 48 : 24, pose = {};
  // Ángulo negativo = hacia delante (el personaje mira a la derecha).
  for (const [s, q] of [['D', p], ['I', p + .5]]) {
    const c = cos(q);
    pose['muslo' + s] = { rot: (-A * c - (run ? 12 : 2)) * k };
    pose['pantorrilla' + s] = { rot: ((run ? 18 : 6) + (run ? 85 : 48) * hump(q, .74, .34)) * k };
    pose['brazo' + s] = { rot: arm * c * k };
    pose['antebrazo' + s] = { rot: (run ? -75 : -14) * k - 8 * (1 - c) * k };
  }
  pose.cadera = { y: (run ? 9 : 4) * h * cos(2 * p) * k };
  pose.torso = { rot: ((run ? 12 : 2) + 1.5 * cos(2 * p)) * k };
  pose.cabeza = { rot: (run ? -7 : -1) * k };
  return pose;
}
const breathe = (p, k, h) => ({
  cadera: { y: 2 * h * (1 - cos(p)) * .5 * k }, torso: { y: -1.6 * h * (1 - cos(p)) * .5 * k },
  cabeza: { rot: 1.5 * Math.sin(p * TAU) * k },
  brazoD: { rot: (3 + 2.5 * cos(p)) * k }, antebrazoD: { rot: (-10 - 3 * cos(p)) * k },
  brazoI: { rot: (-3 - 2.5 * cos(p)) * k }, antebrazoI: { rot: (-10 + 3 * cos(p)) * k },
});
const crouch = (d, h, L) => ({
  cadera: { y: d * L }, musloD: { rot: -62 * d }, pantorrillaD: { rot: 108 * d }, musloI: { rot: -52 * d }, pantorrillaI: { rot: 104 * d },
  torso: { rot: 16 * d }, cabeza: { rot: -10 * d } });

// Poses sueltas: [momento 0..1, pose]
const POSES = {
  saltar: (k, h, L) => [
    [0, {}], [.18, { ...crouch(.6 * k, h, L * .62), brazoD: { rot: 45 * k }, brazoI: { rot: 40 * k }, antebrazoD: { rot: -20 }, antebrazoI: { rot: -20 } }],
    [.32, { cadera: { y: -55 * h * k }, musloD: { rot: -8 * k }, pantorrillaD: { rot: 14 * k }, musloI: { rot: 14 * k }, pantorrillaI: { rot: 22 * k }, torso: { rot: 4 * k }, brazoD: { rot: -130 * k }, brazoI: { rot: -115 * k }, antebrazoD: { rot: -15 }, antebrazoI: { rot: -15 } }],
    [.52, { cadera: { y: -115 * h * k }, musloD: { rot: -55 * k }, pantorrillaD: { rot: 75 * k }, musloI: { rot: -18 * k }, pantorrillaI: { rot: 60 * k }, torso: { rot: 7 * k }, brazoD: { rot: -105 * k }, brazoI: { rot: -90 * k }, antebrazoD: { rot: -20 }, antebrazoI: { rot: -20 } }],
    [.74, { cadera: { y: -8 * h * k }, musloD: { rot: -14 * k }, pantorrillaD: { rot: 16 * k }, musloI: { rot: -4 * k }, pantorrillaI: { rot: 12 * k }, brazoD: { rot: -60 * k }, brazoI: { rot: -50 * k } }],
    [.84, { ...crouch(.5 * k, h, L * .55), brazoD: { rot: -15 * k }, brazoI: { rot: -10 * k } }], [1, {}]],
  atacar: (k, h) => [
    [0, {}], [.3, { torso: { rot: -13 * k }, cabeza: { rot: 8 * k }, brazoD: { rot: -165 * k }, antebrazoD: { rot: -55 * k }, brazoI: { rot: -25 * k }, antebrazoI: { rot: -35 * k }, musloD: { rot: -8 * k }, musloI: { rot: 12 * k }, cadera: { z: -7 * h * k, y: 2 * h } }],
    [.42, { torso: { rot: 19 * k }, cabeza: { rot: -12 * k }, brazoD: { rot: -62 * k }, antebrazoD: { rot: -4 * k }, brazoI: { rot: 38 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -34 * k }, pantorrillaD: { rot: 32 * k }, musloI: { rot: 26 * k }, pantorrillaI: { rot: 4 * k }, cadera: { z: 16 * h * k, y: 11 * h * k } }],
    [.6, { torso: { rot: 21 * k }, cabeza: { rot: -13 * k }, brazoD: { rot: -34 * k }, antebrazoD: { rot: 0 }, brazoI: { rot: 40 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -34 * k }, pantorrillaD: { rot: 32 * k }, musloI: { rot: 26 * k }, pantorrillaI: { rot: 4 * k }, cadera: { z: 16 * h * k, y: 11 * h * k } }], [1, {}]],
  saludar: (k) => {
    const up = (r) => ({ brazoD: { side: 125 * k }, antebrazoD: { side: (40 + r) * k }, torso: { side: 3 * k }, cabeza: { side: -5 * k } });
    return [[0, {}], [.2, up(-15)], [.35, up(-50)], [.5, up(-5)], [.65, up(-50)], [.8, up(-15)], [1, {}]];
  },
  lanzar: (k, h) => [
    [0, {}], [.35, { torso: { rot: -6 * k }, brazoD: { rot: -55 * k, side: 18 * k }, antebrazoD: { rot: -85 * k }, brazoI: { rot: -45 * k }, antebrazoI: { rot: -80 * k }, cabeza: { rot: 6 * k } }],
    [.5, { torso: { rot: 10 * k }, brazoD: { rot: -95 * k }, antebrazoD: { rot: -8 * k }, brazoI: { rot: -88 * k }, antebrazoI: { rot: -8 * k }, musloD: { rot: -22 * k }, pantorrillaD: { rot: 22 * k }, musloI: { rot: 18 * k }, cadera: { y: 5 * h * k } }],
    [.75, { torso: { rot: 11 * k }, brazoD: { rot: -97 * k }, antebrazoD: { rot: -5 * k }, brazoI: { rot: -91 * k }, antebrazoI: { rot: -5 * k }, musloD: { rot: -22 * k }, pantorrillaD: { rot: 22 * k }, musloI: { rot: 18 * k }, cadera: { y: 5 * h * k } }], [1, {}]],
  trabajar: (k, h) => [
    [0, { torso: { rot: 12 * k }, brazoD: { rot: -45 * k }, brazoI: { rot: -45 * k }, antebrazoD: { rot: -30 * k }, antebrazoI: { rot: -30 * k } }],
    [.45, { torso: { rot: -6 * k }, brazoD: { rot: -150 * k }, brazoI: { rot: -140 * k }, antebrazoD: { rot: -40 * k }, antebrazoI: { rot: -40 * k }, musloD: { rot: -10 * k }, musloI: { rot: 8 * k } }],
    [.65, { torso: { rot: 34 * k }, cabeza: { rot: -12 * k }, brazoD: { rot: -62 * k }, brazoI: { rot: -62 * k }, antebrazoD: { rot: -8 * k }, antebrazoI: { rot: -8 * k }, musloD: { rot: -26 * k }, pantorrillaD: { rot: 30 * k }, musloI: { rot: 14 * k }, pantorrillaI: { rot: 14 * k }, cadera: { y: 7 * h * k } }]],
  morir: (k, h, L) => [
    [0, {}], [.25, { torso: { rot: -16 }, cabeza: { rot: -18 }, brazoD: { rot: -40, side: 20 }, brazoI: { rot: -40, side: 20 }, musloD: { rot: -20 }, pantorrillaD: { rot: 40 }, musloI: { rot: -14 }, pantorrillaI: { rot: 34 }, cadera: { y: L * .08 } }],
    [.65, { cadera: { rot: -84, y: L * .93, z: -L * .3 }, torso: { rot: -4 }, cabeza: { rot: -6 }, brazoD: { rot: -30, side: 45 }, brazoI: { rot: -30, side: 50 }, musloD: { rot: -14 }, pantorrillaD: { rot: 18 }, musloI: { rot: 2 }, pantorrillaI: { rot: 4 } }],
    [1, { cadera: { rot: -88, y: L * .95, z: -L * .3 }, brazoD: { rot: 4, side: 50 }, brazoI: { rot: 4, side: 58 }, musloD: { rot: -6 }, pantorrillaD: { rot: 8 } }]],
  herido: (k, h) => [
    [0, {}], [.2, { cadera: { z: -16 * h * k, y: 5 * h * k }, torso: { rot: -20 * k }, cabeza: { rot: -16 * k }, brazoD: { rot: -48 * k }, brazoI: { rot: -58 * k }, antebrazoD: { rot: -30 * k }, antebrazoI: { rot: -30 * k }, musloD: { rot: -16 * k }, pantorrillaD: { rot: 18 * k }, musloI: { rot: 10 * k }, pantorrillaI: { rot: 8 * k } }],
    [.45, { cadera: { z: -12 * h * k, y: 3 * h * k }, torso: { rot: 9 * k }, cabeza: { rot: 10 * k }, brazoD: { rot: -12 * k }, brazoI: { rot: -15 * k } }], [1, {}]],
};
const HUMAN = {
  reposo: { name: 'Reposo', duration: 2, loop: true, steps: 4, fn: breathe },
  caminar: { name: 'Caminar', duration: 1, loop: true, steps: 12, fn: gait },
  correr: { name: 'Correr', duration: .625, loop: true, steps: 12, fn: (p, k, h) => gait(p, k, h, true) },
  saltar: { name: 'Saltar', duration: 1, loop: false },
  atacar: { name: 'Atacar', duration: .75, loop: false },
  lanzar: { name: 'Lanzar hechizo', duration: 1, loop: false },
  trabajar: { name: 'Trabajar', duration: 1.1, loop: true },
  saludar: { name: 'Saludar', duration: 1.75, loop: false },
  herido: { name: 'Recibir golpe', duration: .6, loop: false },
  morir: { name: 'Morir', duration: 1.1, loop: false },
};

// ---- Animales y dragones: el paso cruza patas en diagonal; la carrera es un galope ----
function quadGait(p, k, h, run) {
  const A = run ? 42 : 24, o = {}, sw = Math.sin(p * TAU);
  for (const [up, low, q] of run ? [['delanteraD', 'garraD', p], ['delanteraI', 'garraI', p + .1], ['traseraD', 'pieD', p + .52], ['traseraI', 'pieI', p + .62]] : [['delanteraD', 'garraD', p], ['traseraI', 'pieI', p + .04], ['delanteraI', 'garraI', p + .5], ['traseraD', 'pieD', p + .54]]) {
    o[up] = { rot: -A * cos(q) * k }; o[low] = { rot: ((run ? 12 : 4) + (run ? 70 : 42) * hump(q, .74, .32)) * k };
  }
  return { ...o, cuerpo: { y: (run ? 12 : 3) * h * (run ? cos(p + .1) : cos(2 * p)) * k, rot: (run ? 7 * sw : 0) * k }, cabeza: { rot: (run ? -7 * sw : 3 * cos(2 * p)) * k },
    cola: { turn: (run ? 6 : 14) * sw * k, rot: (run ? 14 : 0) * k }, punta: { turn: (run ? 8 : 16) * Math.sin((p - .15) * TAU) * k }, alaD: { side: 7 * cos(p) * k }, alaI: { side: 7 * cos(p) * k } };
}
const legs = (d, f, t) => ({ delanteraD: { rot: f }, delanteraI: { rot: f * .85 }, garraD: { rot: -f * d }, garraI: { rot: -f * .85 * d }, traseraD: { rot: t }, traseraI: { rot: t * .85 }, pieD: { rot: -t * d }, pieI: { rot: -t * .85 * d } });
const wings = (s) => ({ alaD: { side: s }, alaI: { side: s } });
const BEAST = {
  reposo: { name: 'Reposo', duration: 2, loop: true, steps: 4, fn: (p, k, h) => ({ cuerpo: { y: 1.8 * h * (1 - cos(p)) * k }, cabeza: { rot: 4 * Math.sin(p * TAU) * k }, cola: { turn: 16 * Math.sin(p * TAU) * k }, punta: { turn: 18 * cos(p) * k }, ...wings(5 * cos(p) * k) }) },
  caminar: { name: 'Caminar', duration: 1, loop: true, steps: 12, fn: quadGait },
  correr: { name: 'Correr', duration: .55, loop: true, steps: 12, fn: (p, k, h) => quadGait(p, k, h, true) },
  atacar: { name: 'Atacar', duration: .8, loop: false, poses: (k, h, L) => [[0, {}],
    [.32, { cuerpo: { z: -20 * h * k, y: L * .14 * k, rot: -5 * k }, cabeza: { rot: -18 * k }, ...legs(1.8, -26 * k, -22 * k), cola: { rot: 22 * k }, ...wings(24 * k) }],
    [.5, { cuerpo: { z: 44 * h * k, y: -12 * h * k, rot: -8 * k }, cabeza: { rot: 20 * k }, ...legs(.4, -48 * k, 38 * k), cola: { rot: 8 * k }, ...wings(-22 * k) }],
    [.66, { cuerpo: { z: 40 * h * k, y: L * .05, rot: 4 * k }, cabeza: { rot: 28 * k }, ...legs(.6, -20 * k, 22 * k), ...wings(-10 * k) }], [1, {}]] },
  herido: { name: 'Recibir golpe', duration: .6, loop: false, poses: (k, h, L) => [[0, {}], [.22, { cuerpo: { z: -22 * h * k, y: L * .08, rot: -7 * k }, cabeza: { rot: -26 * k, turn: 18 * k }, ...legs(1.2, -20 * k, -16 * k), cola: { rot: -20 * k }, ...wings(20 * k) }], [.5, { cuerpo: { z: -14 * h * k }, cabeza: { rot: 12 * k } }], [1, {}]] },
  morir: { name: 'Morir', duration: 1.1, loop: false, poses: (k, h, L) => [[0, {}], [.3, { cuerpo: { y: L * .15, rot: 6 }, cabeza: { rot: -22 }, ...legs(1.6, -26, 14) }],
    [.7, { cuerpo: { y: L * .84, rot: 2 }, cabeza: { rot: 34 }, ...legs(.12, -80, 78), cola: { rot: -24 }, punta: { rot: 10 }, ...wings(-30) }], [1, { cuerpo: { y: L * .88 }, cabeza: { rot: 40 }, ...legs(.05, -84, 82), cola: { rot: -28 }, punta: { rot: 14 }, ...wings(-38) }]] },
};
// ---- Voladores ----
const flap = (p, a) => wings(a * cos(p) + 4);
const FLYER = {
  reposo: { name: 'Flotar', duration: .9, loop: true, steps: 8, fn: (p, k, h) => ({ cuerpo: { y: 9 * h * Math.sin(p * TAU) * k }, ...flap(p, 30 * k), cola: { rot: 8 * cos(p) * k }, pataD: { rot: 10 * cos(p) * k }, pataI: { rot: 10 * cos(p) * k } }) },
  caminar: { name: 'Volar', duration: .5, loop: true, steps: 8, fn: (p, k, h) => ({ cuerpo: { y: 12 * h * Math.sin(p * TAU) * k, rot: 14 * k }, ...flap(p, 44 * k), cola: { rot: (18 + 10 * cos(p)) * k }, pataD: { rot: 34 * k }, pataI: { rot: 34 * k } }) },
  atacar: { name: 'Atacar', duration: .8, loop: false, poses: (k, h) => [[0, {}], [.3, { cuerpo: { y: -34 * h * k, z: -24 * h * k, rot: -16 * k }, ...wings(46 * k), pataD: { rot: -20 * k }, pataI: { rot: -20 * k } }], [.52, { cuerpo: { y: 44 * h * k, z: 52 * h * k, rot: 28 * k }, ...wings(-28 * k), pataD: { rot: -70 * k }, pataI: { rot: -70 * k }, cola: { rot: 34 * k } }], [.7, { cuerpo: { y: 30 * h * k, z: 42 * h * k, rot: 10 * k }, ...wings(34 * k) }], [1, {}]] },
  herido: { name: 'Recibir golpe', duration: .5, loop: false, poses: (k, h) => [[0, {}], [.25, { cuerpo: { z: -30 * h * k, y: 10 * h * k, rot: -26 * k }, ...wings(48 * k), cola: { rot: -20 * k } }], [.6, { cuerpo: { z: -14 * h * k, rot: 8 * k }, ...wings(-20 * k) }], [1, {}]] },
  morir: { name: 'Morir', duration: 1, loop: false, poses: (k, h, L) => [[0, {}], [.2, { cuerpo: { y: -14 * h, rot: -20 }, ...wings(50) }], [.65, { cuerpo: { y: L, rot: 20 }, ...wings(56) }], [.75, { cuerpo: { y: L * .95, rot: 6 }, ...wings(-10) }], [1, { cuerpo: { y: L, est: -14 }, ...wings(-24) }]] },
};
// ---- Masas: todo el movimiento es estirar y aplastar ----
const BLOB = {
  reposo: { name: 'Reposo', duration: 1.6, loop: true, steps: 4, fn: (p, k) => ({ cuerpo: { est: 6 * Math.sin(p * TAU) * k }, cabeza: { y: 2 * cos(p) * k } }) },
  caminar: { name: 'Avanzar', duration: .8, loop: true, poses: (k, h) => [[0, { cuerpo: { est: -20 * k } }], [.2, { cuerpo: { est: 20 * k, y: -8 * h * k }, cabeza: { y: -4 * k } }], [.45, { cuerpo: { est: 5 * k, y: -46 * h * k } }], [.7, { cuerpo: { est: 14 * k, y: -6 * h * k }, cabeza: { y: 4 * k } }], [.82, { cuerpo: { est: -28 * k }, cabeza: { y: 6 * k } }]] },
  atacar: { name: 'Atacar', duration: .8, loop: false, poses: (k, h) => [[0, {}], [.3, { cuerpo: { est: -36 * k, z: -12 * h * k } }], [.5, { cuerpo: { est: 30 * k, z: 56 * h * k, y: -42 * h * k, rot: 20 * k } }], [.65, { cuerpo: { est: -30 * k, z: 62 * h * k } }], [1, {}]] },
  herido: { name: 'Recibir golpe', duration: .5, loop: false, poses: (k, h) => [[0, {}], [.2, { cuerpo: { est: -26 * k, z: -18 * h * k, rot: -10 * k } }], [.5, { cuerpo: { est: 16 * k, z: -10 * h * k } }], [.75, { cuerpo: { est: -8 * k } }], [1, {}]] },
  morir: { name: 'Morir', duration: .9, loop: false, poses: () => [[0, {}], [.25, { cuerpo: { est: 24 } }], [.7, { cuerpo: { est: -74 } }], [1, { cuerpo: { est: -80 } }]] },
};
// ---- Arañas: las patas alternan en dos grupos ----
const eight = (fn) => Object.fromEntries([1, 2, 3, 4].flatMap((i) => [['D', 1], ['I', -1]].map(([s, m]) => [`pata${i}${s}`, fn(i, m)])));
const spiderGait = (p, k, h, run) => ({ cuerpo: { y: 3 * h * cos(2 * p) * k }, abdomen: { rot: 3 * cos(2 * p) * k }, ...eight((i, m) => { const q = p + ((i % 2 === 0) === (m > 0) ? .5 : 0); return { turn: m * (run ? 24 : 16) * cos(q) * k, side: 20 * hump(q, .75, .27) * k }; }) });
const SPIDER = {
  reposo: { name: 'Reposo', duration: 1.8, loop: true, steps: 4, fn: (p, k, h) => ({ cuerpo: { y: 3 * h * cos(p) * k }, abdomen: { rot: 5 * Math.sin(p * TAU) * k }, cabeza: { rot: 4 * cos(p) * k } }) },
  caminar: { name: 'Caminar', duration: .8, loop: true, steps: 12, fn: spiderGait },
  correr: { name: 'Correr', duration: .4, loop: true, steps: 8, fn: (p, k, h) => spiderGait(p, k, h, true) },
  atacar: { name: 'Atacar', duration: .8, loop: false, poses: (k, h) => [[0, {}], [.35, { cuerpo: { rot: -22 * k, y: -10 * h * k, z: -16 * h * k }, pata1D: { side: 60 * k }, pata1I: { side: 60 * k } }], [.52, { cuerpo: { rot: 14 * k, y: 8 * h * k, z: 36 * h * k }, cabeza: { rot: 18 * k }, pata1D: { side: -6 * k, turn: 24 * k }, pata1I: { side: -6 * k, turn: -24 * k } }], [1, {}]] },
  herido: { name: 'Recibir golpe', duration: .5, loop: false, poses: (k, h) => [[0, {}], [.25, { cuerpo: { z: -24 * h * k, y: 12 * h * k, rot: -10 * k }, abdomen: { rot: 14 * k }, ...eight(() => ({ side: 12 * k })) }], [1, {}]] },
  morir: { name: 'Morir', duration: 1, loop: false, poses: (k, h, L) => [[0, {}], [.3, { cuerpo: { y: -12 * h }, ...eight(() => ({ side: 30 })) }], [.7, { cuerpo: { y: L * .75 }, cabeza: { rot: 20 }, abdomen: { rot: -10 }, ...eight(() => ({ side: 52 })) }], [1, { cuerpo: { y: L * .75 }, cabeza: { rot: 26 }, abdomen: { rot: -12 }, ...eight((i) => ({ side: 60 + i * 4 })) }]] },
};
// ---- Serpientes ----
const SNAKE = {
  reposo: { name: 'Reposo', duration: 2, loop: true, steps: 8, fn: (p, k) => ({ cuello: { side: 6 * Math.sin(p * TAU) * k, rot: 4 * cos(p) * k }, cabeza: { side: -6 * Math.sin(p * TAU) * k, rot: -4 * cos(p) * k }, cola: { turn: 14 * Math.sin(p * TAU) * k } }) },
  caminar: { name: 'Reptar', duration: 1, loop: true, steps: 8, fn: (p, k, h) => ({ cuerpo: { x: 7 * h * Math.sin(p * TAU) * k, est: 5 * cos(2 * p) * k }, cuello: { side: 15 * Math.sin((p + .15) * TAU) * k, rot: 12 * k }, cabeza: { side: -13 * Math.sin((p + .15) * TAU) * k, rot: -10 * k }, cola: { turn: 32 * Math.sin((p + .5) * TAU) * k } }) },
  atacar: { name: 'Atacar', duration: .7, loop: false, poses: (k, h) => [[0, {}], [.35, { cuello: { rot: -26 * k }, cabeza: { rot: 14 * k }, cuerpo: { est: -8 * k } }], [.5, { cuello: { rot: 62 * k, z: 14 * h * k }, cabeza: { rot: -44 * k }, cuerpo: { z: 14 * h * k } }], [.62, { cuello: { rot: 58 * k, z: 12 * h * k }, cabeza: { rot: -34 * k }, cuerpo: { z: 12 * h * k } }], [1, {}]] },
  herido: { name: 'Recibir golpe', duration: .5, loop: false, poses: (k) => [[0, {}], [.25, { cuello: { rot: -32 * k, side: 12 * k }, cabeza: { rot: -20 * k } }], [.6, { cuello: { rot: 10 * k } }], [1, {}]] },
  morir: { name: 'Morir', duration: 1.1, loop: false, poses: () => [[0, {}], [.3, { cuello: { rot: -20 }, cabeza: { rot: -20 } }], [.75, { cuerpo: { est: -30 }, cuello: { rot: 84 }, cabeza: { rot: 2 }, cola: { turn: 20 } }], [1, { cuerpo: { est: -34 }, cuello: { rot: 90 }, cabeza: { rot: 0 }, cola: { turn: 24 } }]] },
};
// ---- Armas: el conjunto gira por el mango y las piezas pueden separarse ----
const WEAPON = {
  reposo: { name: 'Flotar', duration: 1.6, loop: true, steps: 8, fn: (p, k) => ({ mango: { y: -9 - 9 * Math.sin(p * TAU) * k, side: 2 * cos(p) * k }, adorno: { side: 8 * Math.sin((p - .15) * TAU) * k }, efecto: { est: 7 * Math.sin((p + .2) * TAU) * k } }) },
  girar: { name: 'Girar como objeto', duration: 1.6, loop: true, steps: 16, fn: (p, k) => ({ mango: { turn: 82 * Math.sin(p * TAU) * k, y: -6 * cos(2 * p) } }) },
  brillo: { name: 'Pulso mágico', duration: .9, loop: true, steps: 8, fn: (p, k) => ({ efecto: { est: 20 * Math.sin(p * TAU) * k, y: -5 * cos(p) * k }, hoja: { est: 2.5 * Math.sin(p * TAU) * k }, guarda: { est: 6 * Math.sin(p * TAU) * k } }) },
  atacar: { name: 'Tajo', duration: .7, loop: false, poses: (k) => [[0, {}], [.3, { mango: { side: -58 * k, x: -20 * k }, adorno: { side: -14 * k } }], [.5, { mango: { side: 96 * k, x: 26 * k }, hoja: { est: 5 * k }, efecto: { est: 16 * k }, adorno: { side: 40 * k } }], [.68, { mango: { side: 108 * k, x: 26 * k }, adorno: { side: -12 * k } }], [1, {}]] },
  estocada: { name: 'Estocada', duration: .6, loop: false, poses: (k) => [[0, {}], [.32, { mango: { y: 44 * k }, adorno: { side: 10 * k } }], [.5, { mango: { y: -84 * k }, hoja: { est: 6 * k }, efecto: { est: 18 * k } }], [.64, { mango: { y: -78 * k } }], [1, {}]] },
  lanzar: { name: 'Lanzar girando', duration: .5, loop: true, poses: () => Array.from({ length: 9 }, (_, i) => [i / 8, { mango: { side: 360 * i / 8 } }]) },
  herido: { name: 'Bloquear', duration: .45, loop: false, poses: (k) => [[0, {}], [.2, { mango: { z: 24 * k, x: 10 * k, side: 12 * k }, guarda: { est: -6 * k } }], [.4, { mango: { z: -10 * k, x: -10 * k, side: -9 * k } }], [.65, { mango: { x: 5 * k, side: 4 * k } }], [1, {}]] },
  morir: { name: 'Romperse', duration: 1, loop: false, poses: () => [[0, {}], [.18, { mango: { side: 8 }, efecto: { est: 30 } }], [.5, { mango: { y: 24, side: -12 }, hoja: { x: 70, y: -60, side: 70 }, guarda: { x: -64, y: -40, side: -90 }, adorno: { x: 50, y: 10, side: 80 }, efecto: { est: -85 } }], [1, { mango: { y: 60, side: -84 }, hoja: { x: 90, y: 60, side: 96 }, guarda: { x: -90, y: 70, side: -170 }, adorno: { x: 70, y: 50, side: 150 }, efecto: { est: -90 } }]] },
};
export const TEMPLATES = { arma: WEAPON,  humanoide: HUMAN, cuadrupedo: BEAST, dragon: BEAST, volador: FLYER, masa: BLOB, aracnido: SPIDER, serpiente: SNAKE };

export function makeAnimation(type, { rig = 'humanoide', bones, intensity = 1, height = 400, leg = 150 } = {}) {
  const T = TEMPLATES[rig][type], anim = { type, name: T.name, duration: T.duration, loop: T.loop, keys: {} }, h = height / 400;
  const frames = T.fn ? Array.from({ length: T.steps }, (_, i) => [i / T.steps, T.fn(i / T.steps, intensity, h)]) : (T.poses ?? POSES[type])(intensity, h, leg);
  const ids = new Set(bones.map((b) => b.id));
  for (const id of new Set(frames.flatMap(([, p]) => Object.keys(p)))) if (ids.has(id)) anim.keys[id] = frames.map(([p, pose]) => ({ t: p * T.duration, ...REST, ...pose[id], ease: 'suave' }));
  return anim;
}
