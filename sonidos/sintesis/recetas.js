import {
  ruido, filtro, forma, golpe, campana, norm, normRms, satura, modos, tono, burbuja, suma, granos, deriva, muestras,
} from './dsp.js';

// Cada receta rellena una mezcla `m` con los ajustes `p` (0..1) y el azar `az`.
export const P = (id, nombre, def = 50) => ({ id, nombre, min: 0, max: 100, def });
export const mix = (a, b, x) => a + (b - a) * x;
export const vacio = (seg) => new Float32Array(muestras(seg));

// ---------- capas reutilizables ----------
export const sordo = (az, f, caida) => {
  const k = az.r(0.92, 1.08);
  return norm(tono(caida * 6, (t) => f * k * (1 + 0.8 * Math.exp(-t / 0.012)), golpe(0.002, caida)));
};
export const toque = (az, f, caida, q = 0.8, tipo = 'bp') =>
  norm(forma(filtro(tipo, ruido(caida * 7, az), f * az.r(0.88, 1.14), q), golpe(0.0008, caida)));
export const roce = (az, f, dur, centro = 0.35, q = 0.6) =>
  norm(forma(filtro('bp', ruido(dur, az), f * az.r(0.9, 1.1), q), campana(dur, centro)));
export const cuerpo = (az, seg, lista) =>
  norm(modos(seg, lista.map(([f, a, t]) => [f * az.r(0.97, 1.03), a * az.r(0.5, 1), t * az.r(0.8, 1.2)])));

export function burbujas(seg, az, n, f0, f1, reparto = (x) => x) {
  const b = vacio(seg);
  for (let i = 0; i < n; i++) {
    const f = az.exp(f0, f1);
    suma(b, burbuja(f, az.r(4, 14) / f + 0.003, az.r(0.2, 2)), reparto(az.n()) * seg, az.r(0.15, 1) * Math.sqrt(f0 / f));
  }
  return b;
}
function salpica(az, fuerza, seg = 0.9) {
  const b = vacio(seg);
  const f0 = mix(4500, 2600, fuerza);
  suma(b, norm(forma(filtro('bp', ruido(seg, az), (t) => f0 * Math.exp(-t * 2.5) + 500, 0.6), golpe(0.008, mix(0.06, 0.2, fuerza)))), 0, 0.75);
  suma(b, norm(burbujas(seg, az, Math.round(mix(14, 60, fuerza)), mix(600, 260, fuerza), 2800, (x) => x * x * 0.8)), 0, 0.6);
  suma(b, norm(granos(seg, az, { n: Math.round(mix(25, 110, fuerza)), f: [2500, 9000], dur: [0.001, 0.005], reparto: (x) => 0.04 + x * x * 0.7, amp: (x) => 1 - x })), 0, 0.35);
  return b;
}
export const aire = (az, f, q, curva, color = 'rosa') => (seg) =>
  normRms(forma(filtro('bp', ruido(seg, az, color), (t) => f(curva(t)), q), (t) => 0.25 + 0.75 * curva(t)), 0.1);

function lluvia(m, az, fuerza, g = 1) {
  m.fondo((s) => normRms(filtro('hp', filtro('lp', ruido(s, az), 9500), mix(2200, 700, fuerza)), 0.1), g * mix(0.35, 1, fuerza));
  m.fondo((s) => norm(granos(s, az, { n: Math.round(s * mix(40, 170, fuerza)), f: [1500, 8000], dur: [0.001, 0.006], q: 3 })), g * 0.4);
}
function trueno(az, cerca, seg = 5) {
  const b = vacio(seg);
  const cae = golpe(mix(0.5, 0.01, cerca), 1.3), d = deriva(az, 7);
  suma(b, norm(forma(filtro('lp', ruido(seg, az, 'marron'), (t) => 60 + mix(160, 900, cerca) * Math.exp(-t * 1.3)), (t) => cae(t) * (0.3 + d(t)))), 0, 1);
  if (cerca > 0.3) {
    suma(b, norm(granos(0.7, az, { n: 60, f: [500, 5000], dur: [0.004, 0.03], q: 0.8, reparto: (x) => x * x, amp: (x) => 1 - x })), 0, cerca * 0.8);
  }
  return satura(b, 1.6);
}

// ---------- animales ----------
function silaba(az, base) {
  const d = az.r(0.05, 0.16), f = base * az.r(0.8, 1.35), amp = campana(d, 0.35, 1);
  const tipo = az.ent(0, 3), k = az.r(0.15, 0.5), v = az.r(25, 55);
  const fn = [
    (t) => f * (1 + k * t / d),
    (t) => f * (1 + k * (1 - t / d)),
    (t) => f * (1 + k * Math.sin(Math.PI * t / d)),
    (t) => f * (1 + 0.12 * Math.sin(2 * Math.PI * v * t)),
  ][tipo];
  return tono(d, fn, amp, [1, 0.12, 0.04]);
}
function canto(az, base, n) {
  const b = vacio(n * 0.3 + 0.3);
  let t = 0;
  while (n > 0) {
    const s = silaba(az, base), rep = Math.min(n, az.ent(1, 4));
    for (let i = 0; i < rep; i++) { suma(b, s, t, az.r(0.7, 1)); t += s.length / 44100 + az.r(0.02, 0.06); }
    n -= rep;
    t += az.r(0.02, 0.1);
  }
  return b;
}
function buho(az, f = 370) {
  const b = vacio(2.6);
  for (const [t, d, k] of [[0, 0.22, 0.97], [0.42, 0.2, 1], [0.75, 0.75, 1.04], [1.75, 0.5, 0.96]]) {
    suma(b, tono(d, (x) => f * k * (1 + 0.04 * Math.sin(Math.PI * x / d)), campana(d, 0.4, 1), [1, 0.18, 0.05]), t + az.r(0, 0.03), az.r(0.8, 1));
    suma(b, roce(az, f * 2, d, 0.4, 2), t, 0.05);
  }
  return b;
}
function graznido(az, aspereza) {
  const d = az.r(0.28, 0.42), f = az.r(420, 520), j = deriva(az, 90);
  const voz = tono(d, (t) => f * (1 + 0.15 * Math.sin(Math.PI * t / d)) * (1 + (j(t) - 0.5) * 0.35 * aspereza), () => 1, Array.from({ length: 14 }, (_, h) => 1 / (h + 1)));
  const r = ruido(d, az);
  for (let i = 0; i < voz.length; i++) voz[i] += r[i] * aspereza * 0.8;
  const o = vacio(d);
  for (const [fr, q, g] of [[1150, 4, 1], [1750, 5, 0.9], [2900, 5, 0.4]]) suma(o, filtro('bp', voz, fr, q), 0, g);
  return norm(forma(o, campana(d, 0.35, 0.7)));
}
function gaviota(az) {
  const d = az.r(0.3, 0.55), f = az.r(900, 1150);
  return norm(tono(d, (t) => f * (1 + 0.55 * Math.sin(Math.PI * Math.pow(t / d, 0.6))), campana(d, 0.35, 0.8), [0.7, 1, 0.6, 0.35, 0.2]));
}
function grillo(az, f) {
  const b = vacio(0.16);
  for (let i = 0; i < 3; i++) suma(b, tono(0.028, () => f, campana(0.028, 0.4, 1), [1, 0.15]), i * 0.045, 0.6 + i * 0.2);
  return b;
}
function rana(az) {
  const d = az.r(0.25, 0.45), ritmo = az.r(38, 60), f = az.r(420, 750);
  const pulsos = vacio(d);
  for (let t = 0; t < d; t += 1 / ritmo) suma(pulsos, modos(0.03, [[f, 1, 0.006], [f * 2.3, 0.5, 0.004]]), t, 1);
  return norm(forma(pulsos, campana(d, 0.6, 0.8)));
}
export function repite(m, az, cada, fn) {
  for (let t = az.r(0, cada); t < m.seg; t += cada * az.r(0.5, 1.5)) fn(t);
}
function grillos(m, az, g, n = 4) {
  for (let i = 0; i < n; i++) {
    const s = grillo(az, az.r(3900, 5200)), cada = az.r(0.42, 0.75), pan = az.r(-0.9, 0.9), v = g * az.r(0.3, 1);
    for (let t = az.r(0, cada); t < m.seg; t += cada * az.r(0.97, 1.03)) m.pon(s, t, v, pan);
  }
}
function fuego(m, az, fuerza, g = 1) {
  const d = deriva(az, 3);
  m.fondo((s) => normRms(forma(filtro('lp', ruido(s, az, 'marron'), 420), (t) => 0.5 + d(t)), 0.1), g * fuerza * 1.3);
  m.fondo((s) => normRms(filtro('bp', ruido(s, az), 1800, 0.5), 0.02), g);
  repite(m, az, mix(0.12, 0.04, fuerza), (t) => m.pon(toque(az, az.exp(900, 6000), az.r(0.001, 0.007), 1.5), t, g * 0.6 * az.n() ** 2, az.r(-0.5, 0.5)));
}
export function goteo(m, az, cada, g) {
  repite(m, az, cada, (t) => {
    const f = az.r(700, 1700), pan = az.r(-0.8, 0.8);
    for (let i = 0; i < 4; i++) m.pon(burbuja(f, 0.02, 1.2), t + i * 0.19, g * Math.pow(0.4, i), i % 2 ? -pan : pan);
  });
}
function olas(m, az, fuerza, g = 1) {
  const cada = mix(5, 6.5, fuerza);
  m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'rosa'), 500), 0.05), g);
  for (let t = az.r(-3, -1); t < m.seg; t += cada * az.r(0.85, 1.15)) {
    const v = az.r(0.7, 1), pan = az.r(-0.4, 0.4), env = campana(6, 0.38, 2);
    for (const lado of [-0.6, 0.6]) {
      m.pon(normRms(forma(filtro('lp', ruido(6, az, 'rosa'), (x) => 300 + mix(2500, 6000, fuerza) * env(x)), env), 0.12), t, v * g, Math.max(-1, Math.min(1, pan + lado)));
    }
  }
}

// ---------- pasos ----------
const SUELOS = {
  tierra: ['Tierra', (b, az, w) => {
    suma(b, sordo(az, mix(105, 65, w), 0.03), 0, 0.7 * mix(0.5, 1, w));
    suma(b, toque(az, 420, 0.03, 0.7, 'lp'), 0, 0.7);
    suma(b, norm(granos(0.13, az, { n: 28, f: [700, 2800], dur: [0.001, 0.006], amp: (x) => 1 - x })), 0.004, 0.32);
  }],
  hierba: ['Hierba', (b, az, w) => {
    suma(b, sordo(az, mix(90, 60, w), 0.025), 0.01, 0.35 * mix(0.4, 1, w));
    suma(b, roce(az, 3600, 0.17), 0, 0.55);
    suma(b, norm(granos(0.17, az, { n: 45, f: [2200, 7500], dur: [0.001, 0.007] })), 0, 0.45);
  }],
  cemento: ['Cemento', (b, az, w) => {
    suma(b, sordo(az, mix(150, 95, w), 0.016), 0, 0.6 * mix(0.5, 1, w));
    suma(b, toque(az, 1900, 0.007, 0.9), 0, 0.85);
    suma(b, roce(az, 4200, 0.07, 0.3), 0.012, 0.16);
  }],
  madera: ['Madera', (b, az, w) => {
    const k = mix(1.2, 0.85, w);
    suma(b, cuerpo(az, 0.4, [[118 * k, 1, 0.06], [205 * k, 0.8, 0.05], [342 * k, 0.55, 0.035], [560 * k, 0.35, 0.02], [910 * k, 0.2, 0.012]]), 0, 0.95);
    suma(b, toque(az, 1300, 0.006), 0, 0.4);
  }],
  metal: ['Metal', (b, az, w) => {
    const k = mix(1.25, 0.85, w);
    suma(b, cuerpo(az, 1.3, [[242, 0.8, 0.22], [417, 1, 0.28], [655, 0.8, 0.2], [983, 0.6, 0.18], [1432, 0.5, 0.14], [2117, 0.35, 0.1], [3260, 0.25, 0.06], [4875, 0.15, 0.03]].map(([f, a, t]) => [f * k, a, t])), 0, 0.7);
    suma(b, toque(az, 2600, 0.004), 0, 0.6);
    suma(b, sordo(az, 110, 0.03), 0, 0.4 * w);
  }],
  grava: ['Grava', (b, az, w) => {
    suma(b, norm(granos(0.19, az, { n: Math.round(mix(45, 90, w)), f: [900, 5200], dur: [0.0015, 0.009], q: 3, reparto: (x) => Math.pow(x, 1.4) })), 0, 1);
    suma(b, toque(az, 500, 0.03, 0.7, 'lp'), 0, 0.35);
  }],
  arena: ['Arena', (b, az, w) => {
    suma(b, roce(az, 1700, 0.2, 0.3, 0.5), 0, 0.8);
    suma(b, norm(granos(0.2, az, { n: 90, f: [2500, 8000], dur: [0.0005, 0.002] })), 0, 0.22);
    suma(b, toque(az, 220, 0.04, 0.7, 'lp'), 0, 0.45 * w);
  }],
  nieve: ['Nieve', (b, az, w) => {
    suma(b, norm(granos(0.24, az, { n: 75, f: [450, 2300], dur: [0.002, 0.008], q: 4, amp: (x) => Math.sin(Math.PI * Math.min(1, x + 0.15)) })), 0, 0.9);
    suma(b, roce(az, 800, 0.24, 0.45), 0, 0.45);
    suma(b, toque(az, 180, 0.05, 0.7, 'lp'), 0.02, 0.35 * w);
  }],
  hojas: ['Hojas secas', (b, az, w) => {
    suma(b, norm(granos(0.24, az, { n: Math.round(mix(45, 85, w)), f: [2300, 9500], dur: [0.001, 0.008], q: 1.5, reparto: (x) => Math.pow(x, 1.3) })), 0, 1);
    suma(b, roce(az, 5200, 0.18), 0, 0.3);
    suma(b, sordo(az, 80, 0.025), 0, 0.25 * w);
  }],
  barro: ['Barro', (b, az, w) => {
    suma(b, toque(az, 260, 0.05, 0.8, 'lp'), 0, 0.8);
    suma(b, norm(forma(filtro('bp', ruido(0.2, az), (t) => 350 + 4500 * t, 3), campana(0.2, 0.6))), 0.05, 0.5);
    suma(b, norm(burbujas(0.2, az, 10, 250, 900)), 0.03, 0.45 * mix(0.6, 1, w));
  }],
  charco: ['Charco', (b, az, w) => {
    suma(b, toque(az, 700, 0.02, 0.7, 'lp'), 0, 0.4);
    suma(b, norm(salpica(az, w * 0.5, 0.55)), 0.004, 0.9);
  }],
};
const pasos = Object.entries(SUELOS).map(([id, [nombre, capa]]) => ({
  id: 'paso-' + id, nombre: 'Paso en ' + nombre.toLowerCase(), categoria: 'pasos', duracion: 1.5,
  params: [P('peso', 'Peso'), P('prisa', 'Prisa', 30), P('punta', 'Apoyo de la punta', 50)],
  crea(m, p, az) {
    const talon = vacio(1.4), punta = vacio(1.4);
    capa(talon, az, p.peso);
    capa(punta, az, p.peso * 0.6);
    m.pon(talon, 0, 1);
    m.pon(punta, mix(0.13, 0.045, p.prisa) * az.r(0.85, 1.15), p.punta * az.r(0.8, 1.1));
  },
}));

// Atajos para declarar efectos sueltos y bucles.
export const uno = (categoria, id, nombre, duracion, params, crea) => ({ id, nombre, categoria, duracion, params, crea });
export const bucle = (categoria, id, nombre, params, crea, duracion = 12) => ({ id, nombre, categoria, duracion, bucle: true, params, crea });

export const RECETAS_BASE = [
  ...pasos,

  // ---------- agua ----------
  uno('agua', 'salpicadura', 'Salpicadura', 1.6, [P('fuerza', 'Fuerza')], (m, p, az) => m.pon(salpica(az, p.fuerza, 1.5))),
  uno('agua', 'zambullida', 'Entrar al agua', 2.6, [P('fuerza', 'Fuerza', 70), P('burbujas', 'Burbujas', 60)], (m, p, az) => {
    m.pon(sordo(az, mix(110, 60, p.fuerza), 0.09), 0, 0.7);
    m.pon(norm(salpica(az, mix(0.5, 1, p.fuerza), 1.6)), 0, 1);
    m.pon(norm(burbujas(1.8, az, 70, 180, 900, (x) => x * x)), 0.2, p.burbujas * 0.6);
  }),
  uno('agua', 'salir-agua', 'Salir del agua', 2.2, [P('fuerza', 'Fuerza'), P('goteo', 'Goteo', 60)], (m, p, az) => {
    m.pon(norm(forma(filtro('bp', ruido(0.8, az), (t) => 700 + 3200 * t, 0.7), campana(0.8, 0.45))), 0, mix(0.4, 0.9, p.fuerza));
    m.pon(norm(burbujas(0.9, az, 40, 350, 2000)), 0, 0.5);
    m.pon(norm(burbujas(1.6, az, Math.round(p.goteo * 50) + 1, 900, 3500, Math.sqrt)), 0.4, p.goteo * 0.5);
  }),
  uno('agua', 'brazada', 'Brazada al nadar', 1.3, [P('fuerza', 'Fuerza', 40)], (m, p, az) => {
    m.pon(roce(az, 900, 0.7, 0.4, 0.7), 0, 0.7);
    m.pon(norm(burbujas(0.9, az, 45, 280, 1500)), 0.05, 0.6);
    m.pon(norm(salpica(az, p.fuerza * 0.6, 0.7)), 0.05, mix(0.2, 0.7, p.fuerza));
  }),
  uno('agua', 'gota', 'Gota', 0.8, [P('tamano', 'Tamaño', 40)], (m, p, az) => {
    const f = mix(1700, 480, p.tamano) * az.r(0.9, 1.1);
    m.pon(toque(az, 4000, 0.001), 0, 0.15);
    m.pon(burbuja(f, mix(0.018, 0.045, p.tamano), 1.6), 0.012, 1);
    if (az.n() > 0.4) m.pon(burbuja(f * 1.35, 0.015, 1.2), az.r(0.06, 0.1), 0.35);
  }),
  uno('agua', 'burbujas', 'Burbujas', 1.8, [P('cantidad', 'Cantidad'), P('tamano', 'Tamaño')], (m, p, az) => {
    const f = mix(900, 220, p.tamano);
    m.pon(burbujas(1.5, az, Math.round(mix(6, 60, p.cantidad)), f, f * 3));
  }),
  bucle('agua', 'rio', 'Río o arroyo', [P('caudal', 'Caudal', 40)], (m, p, az) => {
    m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'rosa'), mix(1100, 550, p.caudal), 0.5), 0.1), mix(0.25, 1, p.caudal));
    m.fondo((s) => normRms(burbujas(s, az, Math.round(s * mix(55, 110, p.caudal)), 350, 2600), 0.1), 0.8);
  }),
  bucle('agua', 'cascada', 'Cascada', [P('caudal', 'Caudal', 70)], (m, p, az) => {
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'rosa'), mix(7000, 4500, p.caudal)), 0.12));
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 220), 0.1), p.caudal);
  }),
  bucle('agua', 'olas', 'Olas del mar', [P('fuerza', 'Fuerza')], (m, p, az) => olas(m, az, p.fuerza), 20),
  bucle('agua', 'bajo-agua', 'Bajo el agua', [P('burbujas', 'Burbujas', 40)], (m, p, az) => {
    const d = deriva(az, 0.4);
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), (t) => 140 + 180 * d(t), 1.2), 0.1));
    repite(m, az, mix(4, 0.9, p.burbujas), (t) => m.pon(norm(burbujas(0.7, az, 9, 200, 700)), t, 0.18, az.r(-0.8, 0.8)));
  }),

  // ---------- clima ----------
  bucle('clima', 'brisa', 'Brisa', [P('fuerza', 'Fuerza', 40)], (m, p, az) => {
    const d = deriva(az, 0.35);
    m.fondo(aire(az, (x) => 300 + 600 * x * mix(0.6, 1.4, p.fuerza), 0.6, d));
    m.fondo(aire(az, (x) => 2500 + 2000 * x, 0.5, d), 0.18);
  }, 16),
  bucle('clima', 'viento-fuerte', 'Viento fuerte', [P('fuerza', 'Fuerza', 70), P('silbido', 'Silbido', 30)], (m, p, az) => {
    const d = deriva(az, 0.6), d2 = deriva(az, 1.1);
    m.fondo(aire(az, (x) => 180 + mix(400, 1100, p.fuerza) * x, 0.8, d));
    m.fondo((s) => normRms(forma(filtro('lp', ruido(s, az, 'marron'), 160), (t) => 0.3 + d(t)), 0.1), p.fuerza);
    m.fondo(aire(az, (x) => 550 + 900 * x, 14, d2), p.silbido * 0.8);
  }, 16),
  bucle('clima', 'ventisca', 'Ventisca', [P('silbido', 'Silbido', 65)], (m, p, az) => {
    const d = deriva(az, 0.8), d2 = deriva(az, 0.9);
    m.fondo(aire(az, (x) => 500 + 1500 * x, 0.7, d));
    m.fondo(aire(az, (x) => 4500 + 2500 * x, 0.6, d, 'blanco'), 0.35);
    m.fondo(aire(az, (x) => 700 + 1100 * x, 18, d2), p.silbido);
  }, 16),
  uno('clima', 'rafaga', 'Ráfaga', 3.2, [P('fuerza', 'Fuerza', 60)], (m, p, az) => {
    const d = az.r(2, 3), e = campana(d, az.r(0.35, 0.5), 2);
    m.pon(norm(forma(filtro('bp', ruido(d, az, 'rosa'), (t) => 200 + mix(500, 1500, p.fuerza) * e(t), 0.8), e)));
  }),
  bucle('clima', 'lluvia', 'Lluvia', [P('fuerza', 'Intensidad')], (m, p, az) => lluvia(m, az, p.fuerza)),
  bucle('clima', 'tormenta', 'Tormenta', [P('fuerza', 'Lluvia', 75), P('truenos', 'Truenos', 50)], (m, p, az) => {
    const d = deriva(az, 0.5);
    lluvia(m, az, p.fuerza, 0.8);
    m.fondo(aire(az, (x) => 200 + 600 * x, 0.8, d), 0.6);
    if (p.truenos > 0) repite(m, az, mix(14, 5, p.truenos), (t) => m.pon(norm(trueno(az, az.r(0, 0.6))), t, 0.7, az.r(-0.6, 0.6)));
  }, 24),
  uno('clima', 'trueno', 'Trueno', 5.2, [P('cerca', 'Cercanía', 60)], (m, p, az) => m.pon(trueno(az, p.cerca))),

  // ---------- golpes ----------
  uno('golpes', 'punetazo', 'Puñetazo', 0.6, [P('fuerza', 'Fuerza', 60), P('chasquido', 'Chasquido')], (m, p, az) => {
    const b = vacio(0.5);
    suma(b, sordo(az, mix(120, 65, p.fuerza), mix(0.03, 0.06, p.fuerza)), 0, 1);
    suma(b, toque(az, 900, 0.022, 0.7, 'lp'), 0, 0.7);
    suma(b, toque(az, 2600, 0.007), 0, p.chasquido * 0.9);
    m.pon(satura(b, mix(1.2, 2.5, p.fuerza)));
  }),
  uno('golpes', 'caida-cuerpo', 'Caída de un cuerpo', 1, [P('peso', 'Peso', 60)], (m, p, az) => {
    for (const [t, g] of [[0, 1], [az.r(0.07, 0.12), 0.6], [az.r(0.18, 0.28), 0.35]]) {
      m.pon(sordo(az, mix(95, 50, p.peso), 0.06), t, g);
      m.pon(toque(az, 480, 0.04, 0.7, 'lp'), t, g * 0.8);
      m.pon(roce(az, 1800, 0.14), t, g * 0.2);
    }
  }),
  uno('golpes', 'tajo', 'Tajo al aire', 0.7, [P('rapidez', 'Rapidez', 60), P('filo', 'Filo metálico', 25)], (m, p, az) => {
    const d = mix(0.5, 0.16, p.rapidez) * az.r(0.9, 1.1), e = campana(d, 0.6, 2.5);
    m.pon(norm(forma(filtro('bp', ruido(d, az), (t) => 500 + mix(1500, 3500, p.rapidez) * e(t), 1.4), e)));
    if (p.filo) m.pon(norm(forma(modos(d, [[3150, 1, 1], [4720, 0.7, 1], [6890, 0.5, 1]]), e)), 0, p.filo * 0.25);
  }),
  uno('golpes', 'choque-espadas', 'Choque de espadas', 2.2, [P('fuerza', 'Fuerza', 60), P('resonancia', 'Resonancia')], (m, p, az) => {
    const k = mix(0.4, 1.4, p.resonancia), modosE = [];
    for (let i = 0; i < 16; i++) { const f = az.exp(1100, 11000); modosE.push([f, az.r(0.3, 1), k * 0.6 * Math.pow(1100 / f, 0.5)]); }
    m.pon(norm(modos(2.1, modosE)), 0, 0.7);
    m.pon(toque(az, 5000, 0.006), 0, mix(0.4, 1, p.fuerza));
    m.pon(roce(az, 6500, 0.18, 0.2, 1.5), 0.01, 0.25 * p.fuerza);
  }),
  uno('golpes', 'golpe-metal', 'Golpe en metal', 2.5, [P('tamano', 'Tamaño'), P('resonancia', 'Resonancia')], (m, p, az) => {
    const f = mix(420, 95, p.tamano), k = mix(0.25, 1.4, p.resonancia);
    m.pon(cuerpo(az, 2.4, [1, 1.59, 2.14, 2.65, 3.16, 4.15, 5.41, 6.8, 9.1].map((r, i) => [f * r, 1 / (1 + i * 0.25), k * 0.6 / (1 + i * 0.35)])), 0, 0.8);
    m.pon(toque(az, 2400, 0.006), 0, 0.6);
  }),
  uno('golpes', 'golpe-madera', 'Golpe en madera', 0.7, [P('tamano', 'Tamaño'), P('astillas', 'Astillas', 0)], (m, p, az) => {
    const f = mix(420, 120, p.tamano);
    m.pon(cuerpo(az, 0.6, [1, 1.78, 2.71, 4.1, 6.2].map((r, i) => [f * r, 1 / (1 + i * 0.5), 0.055 / (1 + i * 0.5)])), 0, 1);
    m.pon(toque(az, 1700, 0.006), 0, 0.5);
    if (p.astillas) m.pon(norm(granos(0.35, az, { n: Math.round(p.astillas * 50) + 2, f: [900, 5500], dur: [0.002, 0.012], q: 4, reparto: (x) => x * x })), 0.005, p.astillas);
  }),
  uno('golpes', 'golpe-piedra', 'Golpe en piedra', 1, [P('tamano', 'Tamaño'), P('escombros', 'Escombros', 30)], (m, p, az) => {
    m.pon(sordo(az, mix(170, 70, p.tamano), 0.035), 0, 0.8);
    m.pon(cuerpo(az, 0.3, [[mix(2100, 750, p.tamano), 1, 0.012], [mix(3400, 1300, p.tamano), 0.8, 0.01], [mix(5200, 2300, p.tamano), 0.5, 0.007]]), 0, 0.7);
    m.pon(toque(az, 1500, 0.01), 0, 0.6);
    if (p.escombros) m.pon(norm(granos(0.8, az, { n: Math.round(p.escombros * 60) + 2, f: [600, 4000], dur: [0.002, 0.01], q: 5, reparto: (x) => 0.05 + 0.8 * x * x, amp: (x) => 1 - x })), 0, p.escombros * 0.6);
  }),
  uno('golpes', 'cristal-roto', 'Cristal roto', 1.8, [P('tamano', 'Tamaño'), P('trozos', 'Trozos', 60)], (m, p, az) => {
    m.pon(toque(az, 5500, 0.02, 0.5), 0, 0.8);
    for (let i = 0; i < mix(12, 50, p.trozos); i++) {
      const f = az.exp(mix(3200, 1500, p.tamano), 9500), t = i < 6 ? az.r(0, 0.02) : az.n() ** 1.8 * 1.1;
      m.pon(modos(0.35, [[f, 1, 0.03], [f * 1.52, 0.6, 0.02], [f * 2.31, 0.4, 0.012]]), t, az.r(0.1, 0.45) * (1.1 - t * 0.7));
    }
  }),
  uno('golpes', 'explosion', 'Explosión', 4, [P('tamano', 'Tamaño', 60), P('escombros', 'Escombros', 40)], (m, p, az) => {
    const cae = mix(0.25, 0.8, p.tamano), b = vacio(3.9);
    suma(b, norm(forma(filtro('lp', ruido(3.9, az, 'marron'), (t) => 70 + 5500 * Math.exp(-t * 7 / (1 + p.tamano))), golpe(0.004, cae))), 0, 1);
    suma(b, norm(forma(filtro('lp', ruido(1, az), (t) => 300 + 7000 * Math.exp(-t * 14)), golpe(0.002, 0.09))), 0, 0.8);
    suma(b, norm(tono(1.5, (t) => 32 + 75 * Math.exp(-t * 9), golpe(0.003, cae * 0.6))), 0, 0.9);
    satura(b, 2.2);
    if (p.escombros) suma(b, norm(granos(2.5, az, { n: Math.round(p.escombros * 160) + 2, f: [500, 4500], dur: [0.002, 0.012], q: 3, reparto: (x) => 0.08 + 0.85 * x ** 1.5, amp: (x) => 1 - x })), 0, p.escombros * 0.5);
    m.pon(b);
  }),

  // ---------- animales ----------
  uno('animales', 'pajaro', 'Pájaro cantor', 4.2, [P('agudo', 'Agudo'), P('largo', 'Largo del canto')], (m, p, az) => m.pon(canto(az, mix(2200, 4600, p.agudo), Math.round(mix(3, 13, p.largo))))),
  uno('animales', 'gorrion', 'Gorrión', 1.6, [P('cantidad', 'Piadas', 40)], (m, p, az) => {
    const f = az.r(3600, 4700), n = Math.round(mix(1, 7, p.cantidad));
    for (let i = 0, t = 0; i < n; i++, t += az.r(0.15, 0.22)) {
      const d = az.r(0.045, 0.07);
      m.pon(tono(d, (x) => f * (1.3 - 0.55 * Math.abs(2 * x / d - 0.7)), campana(d, 0.35, 1), [1, 0.2, 0.08]), t, az.r(0.7, 1));
    }
  }),
  uno('animales', 'buho', 'Búho', 2.8, [P('grave', 'Grave')], (m, p, az) => m.pon(buho(az, mix(470, 290, p.grave)))),
  uno('animales', 'cuervo', 'Cuervo', 2, [P('aspereza', 'Aspereza', 60), P('cantidad', 'Graznidos', 50)], (m, p, az) => {
    for (let i = 0, t = 0; i < Math.round(mix(1, 3, p.cantidad)); i++, t += az.r(0.5, 0.62)) m.pon(graznido(az, p.aspereza), t, az.r(0.8, 1));
  }),
  uno('animales', 'gaviota', 'Gaviota', 3.2, [P('cantidad', 'Gritos', 50)], (m, p, az) => {
    for (let i = 0, t = 0; i < Math.round(mix(1, 6, p.cantidad)); i++, t += az.r(0.36, 0.52)) m.pon(gaviota(az), t, az.r(0.7, 1));
  }),
  uno('animales', 'aleteo', 'Aleteo', 1.4, [P('tamano', 'Tamaño', 40), P('cantidad', 'Aleteos', 60)], (m, p, az) => {
    const n = Math.round(mix(2, 10, p.cantidad)), paso = mix(0.07, 0.16, p.tamano);
    for (let i = 0; i < n; i++) m.pon(roce(az, mix(1800, 550, p.tamano), paso * 1.1, 0.35, 0.7), i * paso * az.r(0.97, 1.03), mix(1, 0.4, i / n));
  }),
  uno('animales', 'rana', 'Rana', 0.7, [], (m, p, az) => m.pon(rana(az))),
  uno('animales', 'lobo', 'Aullido de lobo', 4, [P('grave', 'Grave', 40)], (m, p, az) => {
    const f = mix(480, 300, p.grave), d = az.r(2.8, 3.8), v = az.r(4.5, 6);
    const sube = (t) => 0.6 + 0.4 * Math.min(1, t / 0.6) - 0.18 * Math.max(0, (t / d - 0.7) / 0.3);
    m.pon(norm(tono(d, (t) => f * sube(t) * (1 + 0.012 * Math.sin(2 * Math.PI * v * t)), campana(d, 0.4, 0.8), [1, 0.45, 0.2, 0.08])));
    m.pon(roce(az, f * 2, d, 0.4, 2), 0, 0.04);
  }),
  bucle('animales', 'grillos', 'Grillos', [P('cantidad', 'Cantidad')], (m, p, az) => grillos(m, az, 0.5, Math.round(mix(1, 9, p.cantidad)))),

  // ---------- ambientes ----------
  bucle('ambientes', 'bosque-dia', 'Bosque de día', [P('aves', 'Aves'), P('viento', 'Viento', 40)], (m, p, az) => {
    const d = deriva(az, 0.3);
    m.fondo(aire(az, (x) => 1400 + 2200 * x, 0.5, d), mix(0.1, 0.6, p.viento));
    m.fondo(aire(az, (x) => 250 + 300 * x, 0.7, d), p.viento * 0.4);
    if (p.aves) for (let i = 0; i < 4; i++) {
      const f = az.r(2300, 4800), pan = az.r(-0.9, 0.9), g = az.r(0.08, 0.28);
      repite(m, az, mix(12, 4.5, p.aves), (t) => m.pon(canto(az, f, az.ent(2, 7)), t, g, pan));
    }
  }, 24),
  bucle('ambientes', 'bosque-noche', 'Bosque de noche', [P('grillos', 'Grillos'), P('buho', 'Búho', 40)], (m, p, az) => {
    const d = deriva(az, 0.25);
    m.fondo(aire(az, (x) => 300 + 500 * x, 0.6, d), 0.35);
    grillos(m, az, p.grillos * 0.25, 5);
    if (p.buho) repite(m, az, mix(22, 8, p.buho), (t) => m.pon(buho(az), t, 0.25, az.r(-0.8, 0.8)));
  }, 24),
  bucle('ambientes', 'playa', 'Playa', [P('olas', 'Olas'), P('gaviotas', 'Gaviotas', 40)], (m, p, az) => {
    olas(m, az, p.olas);
    if (p.gaviotas) repite(m, az, mix(14, 5, p.gaviotas), (t) => {
      const pan = az.r(-0.8, 0.8), g = az.r(0.04, 0.12);
      for (let i = 0; i < az.ent(1, 4); i++) m.pon(gaviota(az), t + i * 0.45, g, pan);
    });
  }, 24),
  bucle('ambientes', 'cueva', 'Cueva', [P('goteo', 'Goteo'), P('profundidad', 'Profundidad', 60)], (m, p, az) => {
    const d = deriva(az, 0.3);
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), (t) => mix(260, 110, p.profundidad) * (0.8 + 0.5 * d(t)), 1.5), 0.1), 0.7);
    if (p.goteo) goteo(m, az, mix(4, 0.8, p.goteo), 0.4);
  }, 20),
  bucle('ambientes', 'pantano', 'Pantano', [P('ranas', 'Ranas'), P('insectos', 'Insectos')], (m, p, az) => {
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'rosa'), 500), 0.03));
    grillos(m, az, p.insectos * 0.18, 5);
    if (p.ranas) for (let i = 0; i < 3; i++) {
      const s = rana(az), pan = az.r(-0.9, 0.9), g = az.r(0.1, 0.3);
      repite(m, az, mix(6, 1.6, p.ranas), (t) => m.pon(s, t, g, pan));
    }
    repite(m, az, 3, (t) => m.pon(norm(burbujas(0.5, az, 6, 250, 700)), t, 0.12, az.r(-0.7, 0.7)));
  }, 20),
  bucle('ambientes', 'fogata', 'Fogata', [P('fuerza', 'Fuerza')], (m, p, az) => fuego(m, az, mix(0.2, 1, p.fuerza))),
  bucle('ambientes', 'mazmorra', 'Mazmorra', [P('tension', 'Tensión'), P('goteo', 'Goteo', 30)], (m, p, az) => {
    const f = az.r(48, 62);
    for (const [r, g] of [[1, 1], [1.498, 0.5], [2.01, 0.4], [mix(3, 2.12, p.tension), p.tension * 0.4]]) {
      const d = deriva(az, 0.3);
      m.fondo((s) => tono(s, () => f * r * az.r(0.9999, 1.0001), (t) => 0.3 + 0.7 * d(t), [1, 0.4, 0.2]), 0.12 * g);
    }
    m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'marron'), 300, 0.8), 0.05));
    if (p.goteo) goteo(m, az, mix(8, 1.5, p.goteo), 0.15);
  }, 24),
  bucle('ambientes', 'nave', 'Sala de máquinas', [P('potencia', 'Potencia')], (m, p, az) => {
    const f = mix(45, 85, p.potencia);
    m.fondo((s) => tono(s, () => f, (t) => 0.85 + 0.15 * Math.sin(2 * Math.PI * 2 * t), [1, 0.6, 0.35, 0.25, 0.12, 0.08]), 0.25);
    m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'rosa'), 700, 0.6), 0.05), mix(0.5, 1.2, p.potencia));
  }),

  // ---------- objetos ----------
  uno('objetos', 'puerta-madera', 'Puerta que cruje', 2, [P('crujido', 'Crujido', 60), P('portazo', 'Portazo', 40)], (m, p, az) => {
    const d = 1.2, v = deriva(az, 5), b = vacio(d);
    for (let t = 0; t < d; t += 1 / (45 + 90 * v(t))) suma(b, modos(0.03, [[620, 1, 0.006], [1180, 0.8, 0.005], [2150, 0.6, 0.003]]), t, az.r(0.6, 1));
    m.pon(norm(forma(b, campana(d, 0.5, 0.7))), 0, mix(0.1, 0.7, p.crujido));
    if (p.portazo) {
      m.pon(cuerpo(az, 0.6, [[85, 1, 0.09], [160, 0.8, 0.07], [290, 0.5, 0.05], [510, 0.3, 0.03]]), d + 0.05, p.portazo * 1.3);
      m.pon(toque(az, 1400, 0.01), d + 0.05, p.portazo * 0.7);
    }
  }),
  uno('objetos', 'cofre', 'Cerradura', 0.7, [P('tamano', 'Tamaño')], (m, p, az) => {
    const k = mix(1.4, 0.75, p.tamano);
    for (const [t, g] of [[0, 0.5], [az.r(0.09, 0.13), 0.7], [az.r(0.24, 0.3), 1]]) {
      m.pon(cuerpo(az, 0.2, [[1250 * k, 1, 0.016], [2340 * k, 0.8, 0.012], [3910 * k, 0.6, 0.009], [5800 * k, 0.3, 0.006]]), t, g);
      m.pon(toque(az, 700 * k, 0.012), t, g * 0.5);
    }
  }),
  uno('objetos', 'moneda', 'Moneda', 1.2, [P('brillante', 'Brillante')], (m, p, az) => {
    const f = mix(2400, 3900, p.brillante) * az.r(0.95, 1.05), s = modos(0.9, [[f, 1, 0.16], [f * 1.47, 0.7, 0.13], [f * 2.09, 0.5, 0.09], [f * 2.56, 0.3, 0.06]]);
    m.pon(s, 0, 0.7); m.pon(s, az.r(0.06, 0.09), 1);
  }),
  uno('golpes', 'laser', 'Láser', 0.6, [P('energia', 'Energía')], (m, p, az) => {
    const f = mix(1400, 2900, p.energia) * az.r(0.9, 1.1);
    m.pon(tono(0.5, (t) => 120 + f * Math.exp(-t * 13), golpe(0.002, 0.1), [1, 0.5, 0.33, 0.25, 0.2]));
    m.pon(toque(az, 3500, 0.02), 0, 0.3);
  }),
  uno('magia', 'hechizo', 'Hechizo', 2.4, [P('destellos', 'Destellos', 60), P('poder', 'Poder')], (m, p, az) => {
    const d = 1.3, e = campana(d, 0.6);
    m.pon(norm(forma(filtro('bp', ruido(d, az, 'rosa'), (t) => 400 + 3500 * e(t), 1.5), e)), 0, 0.5);
    m.pon(tono(d, (t) => mix(300, 140, p.poder) * (1 + t), e, [1, 0.5, 0.3]), 0, p.poder * 0.6);
    const escala = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
    for (let i = 0; i < p.destellos * 26; i++) m.pon(modos(0.7, [[1050 * az.de(escala), 1, 0.13], [2100 * az.de(escala), 0.4, 0.08]]), 0.2 + az.n() * 1.4, az.r(0.08, 0.3));
  }),
  uno('magia', 'curacion', 'Curación', 2.2, [P('brillante', 'Brillante')], (m, p, az) => {
    const k = 523 * az.r(0.9, 1.12);
    [1, 5 / 4, 3 / 2, 2, 5 / 2].forEach((r, i) => m.pon(tono(1.5, () => k * r, golpe(0.03, 0.35), [1, 0.3 * p.brillante, 0.25 * p.brillante, 0.1]), i * 0.09, 0.5));
  }),

  // ---------- interfaz ----------
  uno('interfaz', 'clic', 'Clic', 0.2, [P('dureza', 'Dureza')], (m, p, az) => {
    m.pon(modos(0.15, [[mix(700, 1900, p.dureza), 1, 0.009], [mix(1500, 4200, p.dureza), 0.5, 0.005]]));
    m.pon(toque(az, 4000, 0.0015), 0, p.dureza * 0.5);
  }),
  uno('interfaz', 'confirmar', 'Confirmar', 0.8, [], (m, p, az) => {
    const k = az.r(0.88, 1.14);
    m.pon(tono(0.3, () => 659 * k, golpe(0.004, 0.08), [1, 0.25, 0.1])); m.pon(tono(0.6, () => 988 * k, golpe(0.004, 0.13), [1, 0.25, 0.1]), 0.09);
  }),
  uno('interfaz', 'error', 'Error', 0.7, [], (m, p, az) => {
    const f = az.r(145, 190);
    for (const t of [0, 0.15]) m.pon(tono(0.12, () => f, campana(0.12, 0.3, 0.5), [1, 0.6, 0.5, 0.35, 0.3, 0.2]), t);
  }),
  uno('movimiento', 'salto', 'Salto', 0.5, [P('altura', 'Altura')], (m, p, az) => {
    const f = az.r(210, 250);
    m.pon(tono(0.3, (t) => f * (1 + mix(2, 6, p.altura) * t / 0.3), campana(0.3, 0.3, 0.8), [1, 0, 0.33, 0, 0.2]));
  }),
  uno('interfaz', 'subir-nivel', 'Subir de nivel', 2, [], (m, p, az) => {
    const k = az.r(0.88, 1.14);
    [523, 659, 784, 1047, 1319].forEach((f, i) => m.pon(tono(i === 4 ? 1.4 : 0.4, () => f * k, golpe(0.004, i === 4 ? 0.35 : 0.12), [1, 0.4, 0.25, 0.12]), i * 0.1, 0.7));
  }),
];
