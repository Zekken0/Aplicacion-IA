import { ruido, filtro, forma, golpe, campana, norm, normRms, satura, modos, tono, suma, granos, deriva } from './dsp.js';
import { P, mix, vacio, sordo, toque, roce, cuerpo, burbujas, aire, repite, goteo, uno, bucle } from './recetas.js';

// Recetas pensadas para completar las listas de cada tipo de juego (ver generos.js).
const nota = (f, dur, arm = [1, 0.35, 0.2, 0.1]) => tono(dur * 5, () => f, golpe(0.004, dur), arm);
const melodia = (m, notas, paso, dur, arm) => notas.forEach((f, i) => f && m.pon(nota(f, i === notas.length - 1 ? dur * 2 : dur, arm), i * paso, 0.6));
const barrido = (az, d, f, q, centro = 0.5, k = 2) => norm(forma(filtro('bp', ruido(d, az), f, q), campana(d, centro, k)));

/** Garganta: pulsos irregulares y ruido que pasan por resonancias de boca. */
function garganta(az, d, f, { aspereza = 0.6, formantes = [[420, 3, 1], [950, 4, 0.7], [2200, 4, 0.3]], abre = () => 1, env = campana(d, 0.35, 0.8) }) {
  const j = deriva(az, 45), j2 = deriva(az, 6);
  const voz = tono(d, (t) => f(t) * (1 + (j(t) - 0.5) * 0.5 * aspereza + (j2(t) - 0.5) * 0.15), () => 1, Array.from({ length: 18 }, (_, h) => 1 / (h + 1)));
  const r = ruido(d, az, 'rosa'), o = vacio(d);
  for (let i = 0; i < voz.length; i++) voz[i] = voz[i] * (1 - aspereza * 0.4) + r[i] * aspereza * 1.4;
  for (const [fr, q, g] of formantes) suma(o, filtro('bp', voz, (t) => fr * abre(t), q), 0, g);
  return norm(forma(satura(norm(o), 1 + aspereza * 2), env));
}
function casco(az, g = 1) {
  const b = vacio(0.25);
  suma(b, cuerpo(az, 0.2, [[210, 1, 0.022], [480, 0.7, 0.014], [900, 0.4, 0.008]]), 0, g);
  suma(b, toque(az, 380, 0.02, 0.7, 'lp'), 0, g * 0.6);
  return b;
}
const chispa = (az, n, seg, f0 = 2500, f1 = 9000) => norm(granos(seg, az, { n, f: [f0, f1], dur: [0.0005, 0.004], q: 2, reparto: (x) => x * x, amp: (x) => 1 - x }));
function motor(m, az, f, g = 1, aspero = 0.5) {
  const d = deriva(az, 1.5);
  m.fondo((s) => normRms(satura(tono(s, (t) => f * (0.98 + 0.04 * d(t)), (t) => 0.8 + 0.2 * Math.sin(2 * Math.PI * f / 4 * t), [1, 0.8, 0.5, 0.6, 0.3, 0.35, 0.15, 0.2]), 1.5), 0.12), g);
  m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'rosa'), f * 8, 0.6), 0.04), g * aspero * 2);
}

export const RECETAS_EXTRA = [
  // ---------- movimiento ----------
  uno('movimiento', 'aterrizar', 'Aterrizar tras un salto', 0.7, [P('peso', 'Peso')], (m, p, az) => {
    m.pon(sordo(az, mix(120, 58, p.peso), 0.05), 0, 0.9);
    m.pon(toque(az, 600, 0.03, 0.7, 'lp'), 0, 0.7); m.pon(toque(az, 520, 0.025, 0.7, 'lp'), az.r(0.03, 0.05), 0.5);
    m.pon(roce(az, 2600, 0.16), 0.01, 0.2);
  }),
  uno('movimiento', 'rodar', 'Rodar por el suelo', 1.1, [P('peso', 'Peso')], (m, p, az) => {
    m.pon(roce(az, 1300, 0.8, 0.4, 0.5), 0, 0.5);
    for (let i = 0; i < 5; i++) { m.pon(sordo(az, mix(130, 75, p.peso), 0.03), i * 0.13 + az.r(0, 0.04), mix(0.8, 0.35, i / 4)); m.pon(toque(az, 700, 0.02, 0.7, 'lp'), i * 0.13, 0.35); }
  }),
  uno('movimiento', 'deslizarse', 'Deslizarse', 1.3, [P('largo', 'Duración'), P('aspereza', 'Aspereza')], (m, p, az) => {
    const d = mix(0.5, 1.2, p.largo);
    m.pon(barrido(az, d, (t) => mix(2600, 1400, t / d), 0.6, 0.25, 1.2), 0, 0.8);
    m.pon(norm(granos(d, az, { n: Math.round(20 + p.aspereza * 120), f: [900, 5000], dur: [0.001, 0.005], amp: (x) => 1 - x })), 0, p.aspereza * 0.6);
  }),
  uno('movimiento', 'trepar', 'Agarre al trepar', 0.7, [P('fuerza', 'Fuerza')], (m, p, az) => {
    m.pon(toque(az, 800, 0.02, 0.7, 'lp'), 0, 0.8); m.pon(sordo(az, 140, 0.02), 0, 0.5 * p.fuerza);
    m.pon(roce(az, 2300, 0.3, 0.3), 0.04, 0.35); m.pon(norm(granos(0.4, az, { n: 18, f: [900, 4000], dur: [0.001, 0.005], reparto: (x) => 0.1 + 0.9 * x * x })), 0.02, 0.3);
  }),
  uno('movimiento', 'ropa', 'Roce de ropa', 0.7, [P('rapidez', 'Rapidez')], (m, p, az) => {
    const d = mix(0.5, 0.2, p.rapidez);
    m.pon(roce(az, 2800, d, 0.4, 0.5)); m.pon(roce(az, 1500, d * 0.7, 0.5, 0.6), d * 0.4, 0.6);
  }),
  uno('movimiento', 'armadura', 'Movimiento de armadura', 0.9, [P('peso', 'Peso')], (m, p, az) => {
    for (let i = 0; i < 7; i++) {
      const f = az.exp(mix(1500, 700, p.peso), 5200);
      m.pon(modos(0.25, [[f, 1, 0.025], [f * 1.63, 0.7, 0.018], [f * 2.4, 0.5, 0.01]]), az.n() * 0.32, az.r(0.2, 0.7));
    }
    m.pon(roce(az, 1600, 0.35), 0, 0.3);
  }),
  // ---------- armas ----------
  uno('golpes', 'arco', 'Disparo de arco', 0.8, [P('potencia', 'Potencia')], (m, p, az) => {
    const f = mix(190, 110, p.potencia) * az.r(0.95, 1.05);
    m.pon(modos(0.5, [[f, 1, 0.05], [f * 2.02, 0.7, 0.035], [f * 3.05, 0.5, 0.02], [f * 5.1, 0.25, 0.012]]), 0, 0.8);
    m.pon(toque(az, 1800, 0.005), 0, 0.5); m.pon(barrido(az, 0.4, (t) => 3800 - 5000 * t, 1.6, 0.25), 0.02, 0.45);
  }),
  uno('golpes', 'flecha-impacto', 'Impacto de flecha', 0.7, [P('dureza', 'Dureza')], (m, p, az) => {
    m.pon(cuerpo(az, 0.3, [[mix(180, 420, p.dureza), 1, 0.03], [mix(420, 1100, p.dureza), 0.7, 0.018]]), 0, 0.9); m.pon(toque(az, 2400, 0.006), 0, 0.6);
    const v = az.r(26, 34);
    m.pon(tono(0.4, () => 310, (t) => Math.exp(-t / 0.09) * (0.5 + 0.5 * Math.sin(2 * Math.PI * v * t)), [1, 0.4, 0.2]), 0.01, 0.35);
  }),
  uno('golpes', 'escudo', 'Bloqueo con escudo', 1.1, [P('metal', 'Metal', 60)], (m, p, az) => {
    m.pon(sordo(az, 105, 0.05), 0, 0.8);
    m.pon(cuerpo(az, 0.9, [[310, 1, 0.12], [523, 0.8, 0.1], [887, 0.7, 0.08], [1490, 0.5, 0.05], [2630, 0.4, 0.03]]), 0, p.metal * 0.9);
    m.pon(cuerpo(az, 0.4, [[170, 1, 0.05], [290, 0.7, 0.035]]), 0, 1 - p.metal); m.pon(toque(az, 2000, 0.007), 0, 0.6);
  }),
  uno('golpes', 'disparo', 'Disparo', 1.7, [P('calibre', 'Calibre'), P('distancia', 'Distancia', 15)], (m, p, az) => {
    const b = vacio(1.6);
    suma(b, toque(az, 3200, 0.006, 0.5), 0, 1);
    suma(b, norm(forma(filtro('lp', ruido(1.5, az), (t) => 350 + mix(7000, 1500, p.distancia) * Math.exp(-t * 22)), golpe(0.001, mix(0.04, 0.11, p.calibre)))), 0, 0.9);
    suma(b, sordo(az, mix(140, 62, p.calibre), mix(0.03, 0.08, p.calibre)), 0, 0.9);
    satura(b, 2.4);
    suma(b, norm(forma(filtro('lp', ruido(1.5, az, 'rosa'), 900), golpe(0.05, 0.3))), 0.03, mix(0.08, 0.35, p.distancia));
    m.pon(b);
  }),
  uno('golpes', 'recarga', 'Recarga de arma', 1.3, [P('lentitud', 'Lentitud', 40)], (m, p, az) => {
    const k = mix(0.6, 1.5, p.lentitud);
    for (const [t, f, g] of [[0, 1500, 0.6], [0.06, 900, 0.5], [0.32, 700, 0.9], [0.55, 2100, 0.7], [0.63, 1300, 1]]) {
      m.pon(cuerpo(az, 0.12, [[f, 1, 0.012], [f * 1.9, 0.8, 0.009], [f * 3.1, 0.5, 0.006]]), t * k, g); m.pon(toque(az, 3500, 0.003), t * k, g * 0.5);
    }
    m.pon(roce(az, 3000, 0.12), 0.42 * k, 0.25);
  }),
  // ---------- personajes y criaturas ----------
  uno('personajes', 'respiracion', 'Respiración agitada', 2.6, [P('miedo', 'Agitación')], (m, p, az) => {
    const d = mix(0.8, 0.32, p.miedo);
    for (let i = 0; i < 2; i++) {
      m.pon(barrido(az, d, (t) => 1500 + 900 * t / d, 1.2, 0.6, 1.4), i * d * 2, 0.55); m.pon(barrido(az, d, (t) => 1100 - 350 * t / d, 1, 0.3, 1.3), (i * 2 + 1) * d * 0.98, 0.8);
    }
  }),
  bucle('personajes', 'latido', 'Latido del corazón', [P('prisa', 'Ritmo', 40)], (m, p, az) => {
    const cada = 1 / Math.round(mix(1, 2.5, p.prisa) * 2) * 2;
    for (let t = 0.05; t < m.seg; t += cada) { m.pon(norm(tono(0.4, (x) => 48 + 25 * Math.exp(-x * 30), golpe(0.006, 0.05), [1, 0.5, 0.25])), t, 0.8); m.pon(norm(tono(0.35, (x) => 58 + 30 * Math.exp(-x * 30), golpe(0.005, 0.035), [1, 0.5, 0.25])), t + Math.min(0.28, cada * 0.35), 0.55); }
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 90), 0.01));
  }, 8),
  uno('criaturas', 'grunido', 'Gruñido', 2, [P('tamano', 'Tamaño'), P('aspereza', 'Aspereza', 65)], (m, p, az) => {
    const f = mix(95, 38, p.tamano), d = az.r(0.9, 1.6), k = mix(1.25, 0.65, p.tamano);
    m.pon(garganta(az, d, () => f, { aspereza: p.aspereza, formantes: [[330 * k, 3, 1], [760 * k, 4, 0.6], [1700 * k, 4, 0.2]] }));
  }),
  uno('criaturas', 'rugido', 'Rugido de monstruo', 2.8, [P('tamano', 'Tamaño', 65), P('furia', 'Furia', 60)], (m, p, az) => {
    const d = az.r(1.6, 2.4), f = mix(150, 55, p.tamano), k = mix(1.3, 0.7, p.tamano), e = campana(d, 0.3, 0.8);
    m.pon(garganta(az, d, (t) => f * (0.7 + 0.8 * e(t)), { aspereza: mix(0.5, 1, p.furia), abre: (t) => 0.6 + 0.8 * e(t), formantes: [[480 * k, 2.5, 1], [1150 * k, 3, 0.9], [2500 * k, 3, 0.5]], env: e }));
    m.pon(norm(forma(filtro('lp', ruido(d, az, 'marron'), 130), e)), 0, p.tamano * 0.4);
  }),
  uno('criaturas', 'zombi', 'Gemido de zombi', 2.4, [P('grave', 'Grave')], (m, p, az) => {
    const d = az.r(1.2, 2.1), f = mix(150, 80, p.grave), e = campana(d, 0.4, 0.7), a = az.r(0.6, 1), b = az.r(1, 1.5);
    m.pon(garganta(az, d, (t) => f * (1 + 0.25 * Math.sin(Math.PI * t / d)), { aspereza: 0.45, abre: (t) => mix(a, b, t / d), formantes: [[500, 5, 1], [980, 6, 0.8], [2400, 5, 0.25]], env: e }));
  }),
  uno('criaturas', 'fantasma', 'Fantasma', 3.4, [P('agudo', 'Agudo')], (m, p, az) => {
    const d = az.r(2.4, 3.2), f = mix(260, 620, p.agudo), v = deriva(az, 2.5), e = campana(d, 0.5, 1.2);
    for (const [r, g] of [[1, 1], [1.012, 0.8], [1.5, 0.25]]) m.pon(tono(d, (t) => f * r * (0.85 + 0.35 * v(t)), e, [1, 0.2]), 0, g * 0.4);
    m.pon(norm(forma(filtro('bp', ruido(d, az), (t) => f * 2.5 * (0.8 + 0.5 * v(t)), 6), e)), 0, 0.5);
  }),
  uno('criaturas', 'insecto', 'Insecto gigante', 1.6, [P('tamano', 'Tamaño')], (m, p, az) => {
    const d = az.r(0.7, 1.3), r = mix(45, 18, p.tamano);
    for (let t = 0; t < d; t += 1 / (r * az.r(0.8, 1.25))) m.pon(cuerpo(az, 0.05, [[mix(2600, 1100, p.tamano), 1, 0.004], [mix(4800, 2300, p.tamano), 0.7, 0.003]]), t, az.r(0.3, 1) * Math.sin(Math.PI * t / d + 0.15));
  }),
  uno('animales', 'galope', 'Galope de caballo', 2.2, [P('rapidez', 'Rapidez')], (m, p, az) => {
    const c = mix(0.62, 0.4, p.rapidez);
    for (let i = 0; i < 3; i++) for (const [t, g] of [[0, 0.7], [0.2, 0.8], [0.4, 1]]) m.pon(casco(az, g), (i + t) * c + az.r(0, 0.012), 1);
  }),
  // ---------- terror ----------
  uno('tension', 'susto', 'Golpe de susto', 3.4, [P('violencia', 'Violencia', 70)], (m, p, az) => {
    const f = az.r(400, 520), b = vacio(3.2);
    for (const r of [1, 1.06, 1.414, 1.5, 2.12, 2.83]) suma(b, tono(3, (t) => f * r * (1 + 0.01 * Math.sin(2 * Math.PI * (5 + r) * t)), golpe(0.006, 0.55), [1, 0.7, 0.5, 0.35, 0.25]), az.r(0, 0.012), 0.16);
    suma(b, sordo(az, 55, 0.25), 0, 0.9); suma(b, toque(az, 1800, 0.05, 0.4), 0, 0.5);
    m.pon(satura(b, mix(1, 3, p.violencia)));
  }),
  uno('tension', 'subida', 'Subida de tensión', 5.2, [P('largo', 'Duración')], (m, p, az) => {
    const d = mix(2, 5, p.largo), e = (t) => (t < d ? (t / d) ** 2.2 : 0);
    for (const r of [1, 1.06, 1.5, 1.59]) m.pon(tono(d, (t) => 130 * r * 2 ** (1.6 * t / d), e, [1, 0.6, 0.4, 0.3]), 0, 0.2);
    m.pon(norm(forma(filtro('bp', ruido(d, az), (t) => 400 + 5000 * e(t), 1), e)), 0, 0.5);
  }),
  bucle('tension', 'ambiente-terror', 'Ambiente de terror', [P('disonancia', 'Disonancia', 60), P('ruidos', 'Ruidos lejanos', 40)], (m, p, az) => {
    const f = az.r(41, 52);
    for (const [r, g] of [[1, 1], [1.5, 0.4], [mix(2, 2.12, p.disonancia), 0.5], [mix(4, 4.24, p.disonancia), 0.25 * p.disonancia], [mix(6, 6.7, p.disonancia), 0.15 * p.disonancia]]) { const d = deriva(az, 0.25); m.fondo((s) => tono(s, () => f * r * az.r(0.9995, 1.0005), (t) => 0.15 + 0.85 * d(t), [1, 0.5, 0.25]), 0.13 * g); }
    const d = deriva(az, 0.3); m.fondo(aire(az, (x) => 250 + 500 * x, 4, d), 0.4);
    if (p.ruidos) repite(m, az, mix(12, 4, p.ruidos), (t) => m.pon(norm(forma(filtro('bp', ruido(1.5, az, 'rosa'), az.r(300, 1200), 9), campana(1.5, 0.3))), t, 0.1, az.r(-1, 1)));
  }, 24),
  bucle('tension', 'susurros', 'Susurros', [P('cantidad', 'Cantidad')], (m, p, az) => {
    const n = Math.round(mix(1, 5, p.cantidad));
    for (let k = 0; k < n; k++) {
      const pan = az.r(-1, 1);
      for (let t = az.r(0, 1); t < m.seg; t += az.r(0.09, 0.24) + (az.n() > 0.86 ? az.r(0.5, 1.6) : 0)) {
        const d = az.r(0.07, 0.2), s = vacio(d), r = ruido(d, az), sis = az.n() > 0.7;
        for (const [f, q, g] of sis ? [[az.r(4500, 7500), 1.5, 1]] : [[az.r(400, 850), 5, 0.6], [az.r(1000, 2300), 6, 1], [az.r(2500, 3300), 6, 0.5]]) suma(s, filtro('bp', r, f, q), 0, g);
        m.pon(norm(forma(s, campana(d, 0.35, 1))), t, az.r(0.04, 0.16), pan);
      }
    }
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 200), 0.012));
  }, 14),
  uno('tension', 'tabla-cruje', 'Tabla que cruje', 1.5, [P('lentitud', 'Lentitud')], (m, p, az) => {
    const d = mix(0.4, 1.3, p.lentitud), v = deriva(az, 6), b = vacio(d), f = az.r(420, 700);
    for (let t = 0; t < d; t += 1 / (30 + 100 * v(t))) suma(b, modos(0.04, [[f, 1, 0.007], [f * 1.9, 0.7, 0.005], [f * 3.3, 0.4, 0.003]]), t, az.r(0.4, 1));
    m.pon(norm(forma(b, campana(d, 0.4, 0.8))));
  }),
  uno('tension', 'caja-musica', 'Caja de música rota', 5.5, [P('desafinada', 'Desafinada')], (m, p, az) => {
    const esc = [1, 1.189, 1.335, 1.498, 1.587, 2, 2.378];
    for (let i = 0, t = 0; i < 11; i++, t += az.r(0.3, mix(0.34, 0.6, p.desafinada))) { const f = 880 * az.de(esc) * (1 + (az.n() - 0.5) * 0.06 * p.desafinada); m.pon(modos(1.6, [[f, 1, 0.3], [f * 3.01, 0.3, 0.12], [f * 5.4, 0.15, 0.05]]), t, az.r(0.35, 0.6)); m.pon(toque(az, 4500, 0.002), t, 0.08); }
  }),
  bucle('tension', 'estatica', 'Radio con estática', [P('interferencia', 'Interferencia')], (m, p, az) => {
    const d = deriva(az, 3), d2 = deriva(az, 0.7);
    m.fondo((s) => normRms(forma(filtro('bp', ruido(s, az), 2200, 0.5), (t) => 0.4 + 0.6 * d(t)), 0.1));
    m.fondo((s) => tono(s, (t) => 500 + 1900 * d2(t), (t) => Math.max(0, d(t) - 0.5), [1, 0.3]), 0.12 * p.interferencia);
    repite(m, az, 0.35, (t) => m.pon(toque(az, 3500, 0.003), t, 0.4 * p.interferencia, az.r(-0.4, 0.4)));
  }),
  // ---------- magia ----------
  uno('magia', 'bola-fuego', 'Bola de fuego', 2, [P('poder', 'Poder')], (m, p, az) => {
    const d = mix(0.9, 1.7, p.poder), e = campana(d, 0.2, 1.3), j = deriva(az, 18);
    m.pon(norm(forma(filtro('lp', ruido(d, az, 'marron'), (t) => 250 + 2600 * e(t)), (t) => e(t) * (0.6 + 0.6 * j(t)))), 0, 1); m.pon(barrido(az, d * 0.6, (t) => 900 + 1200 * t, 0.7, 0.3), 0, 0.4); m.pon(chispa(az, 40, d, 1200, 6000), 0.05, 0.25);
  }),
  uno('magia', 'hielo', 'Hechizo de hielo', 1.9, [P('poder', 'Poder')], (m, p, az) => {
    for (let i = 0; i < mix(12, 34, p.poder); i++) { const f = az.exp(2400, 8500); m.pon(modos(0.5, [[f, 1, 0.06], [f * 1.41, 0.6, 0.04]]), az.n() ** 1.4 * 0.9, az.r(0.08, 0.35)); }
    m.pon(norm(granos(1, az, { n: 60, f: [1800, 7000], dur: [0.001, 0.006], q: 5 })), 0, 0.5); m.pon(barrido(az, 1.1, (t) => 6000 - 2500 * t, 1, 0.2), 0, 0.3);
  }),
  uno('magia', 'rayo', 'Rayo eléctrico', 1.2, [P('poder', 'Poder')], (m, p, az) => {
    const d = mix(0.4, 1, p.poder), j = deriva(az, 70), b = tono(d, (t) => 95 + 60 * j(t), (t) => (j(t) > 0.35 ? 1 : 0.15) * Math.exp(-t * 2), Array.from({ length: 24 }, () => 0.2));
    m.pon(norm(filtro('hp', satura(b, 3), 500)), 0, 0.7); m.pon(chispa(az, 130, d, 2000, 10000), 0, 0.8); m.pon(toque(az, 3000, 0.02, 0.4), 0, 0.8);
  }),
  uno('magia', 'veneno', 'Veneno', 1.8, [P('poder', 'Poder')], (m, p, az) => {
    m.pon(norm(burbujas(1.5, az, Math.round(mix(15, 50, p.poder)), 180, 800)), 0, 0.8); m.pon(barrido(az, 1.5, (t) => 5000 - 1500 * t, 0.8, 0.25, 1.2), 0, 0.3); m.pon(tono(1.3, (t) => 210 - 70 * t + 9 * Math.sin(40 * t), campana(1.3, 0.3), [1, 0.4, 0.3]), 0, 0.2);
  }),
  uno('magia', 'escudo-magico', 'Escudo de energía', 1.8, [P('poder', 'Poder')], (m, p, az) => {
    const e = campana(1.6, 0.2, 1.2), f = mix(330, 180, p.poder);
    for (const r of [1, 1.005, 1.5, 2.01, 3]) m.pon(tono(1.6, (t) => f * r * (1 + 0.3 * Math.exp(-t * 9)), (t) => e(t) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 9 * t)), [1, 0.3, 0.15]), 0, 0.22); m.pon(barrido(az, 0.7, (t) => 1500 + 3000 * t, 2, 0.3), 0, 0.25);
  }),
  uno('magia', 'teletransporte', 'Teletransporte', 1.5, [P('rapidez', 'Rapidez')], (m, p, az) => {
    const d = mix(1.3, 0.5, p.rapidez);
    m.pon(tono(d, (t) => 180 * 2 ** (4 * t / d) * (1 + 0.05 * Math.sin(2 * Math.PI * 28 * t)), campana(d, 0.7, 1), [1, 0.4, 0.2]), 0, 0.5); m.pon(barrido(az, d, (t) => 400 + 6000 * (t / d) ** 2, 2, 0.75), 0, 0.5); m.pon(sordo(az, 90, 0.04), d * 0.88, 0.6);
  }),
  // ---------- objetos ----------
  uno('objetos', 'abrir-cofre', 'Abrir un cofre', 1.7, [P('tamano', 'Tamaño')], (m, p, az) => {
    const k = mix(1.3, 0.75, p.tamano), b = vacio(0.8), v = deriva(az, 5);
    m.pon(cuerpo(az, 0.15, [[1300 * k, 1, 0.014], [2500 * k, 0.8, 0.01]]), 0, 0.7);
    for (let t = 0; t < 0.75; t += 1 / (40 + 60 * v(t))) suma(b, modos(0.03, [[520 * k, 1, 0.006], [1050 * k, 0.7, 0.005]]), t, az.r(0.5, 1));
    m.pon(norm(forma(b, campana(0.8, 0.4, 0.8))), 0.15, 0.35); m.pon(cuerpo(az, 0.4, [[110 * k, 1, 0.06], [230 * k, 0.7, 0.04], [420 * k, 0.4, 0.025]]), 0.98, 1);
  }),
  uno('objetos', 'palanca', 'Palanca', 0.9, [P('tamano', 'Tamaño')], (m, p, az) => {
    const k = mix(1.4, 0.7, p.tamano);
    for (let i = 0; i < 4; i++) m.pon(cuerpo(az, 0.1, [[900 * k, 1, 0.01], [1750 * k, 0.6, 0.007]]), i * 0.06, 0.35); m.pon(cuerpo(az, 0.4, [[230 * k, 1, 0.05], [610 * k, 0.8, 0.035], [1320 * k, 0.5, 0.02]]), 0.27, 1); m.pon(toque(az, 1500, 0.008), 0.27, 0.5);
  }),
  uno('objetos', 'beber', 'Beber una poción', 1.7, [P('tragos', 'Tragos')], (m, p, az) => {
    m.pon(toque(az, 1100, 0.008), 0, 0.4); m.pon(tono(0.06, (t) => 380 + 3500 * t, campana(0.06, 0.3)), 0, 0.5);
    for (let i = 0, n = Math.round(mix(1, 4, p.tragos)); i < n; i++) { const t = 0.3 + i * az.r(0.28, 0.32), f = az.r(210, 280); m.pon(tono(0.11, (x) => f * (1 + 4 * x), campana(0.11, 0.35), [1, 0.4]), t, 0.9); m.pon(norm(burbujas(0.15, az, 5, 400, 1100)), t + 0.05, 0.35); }
  }),
  uno('objetos', 'comer', 'Comer', 1.4, [P('crujiente', 'Crujiente')], (m, p, az) => {
    for (let i = 0; i < 3; i++) { const t = i * az.r(0.3, 0.36); m.pon(norm(granos(0.16, az, { n: Math.round(mix(12, 45, p.crujiente)), f: [500, mix(1800, 5500, p.crujiente)], dur: [0.002, 0.01], q: 2 })), t, mix(1, 0.5, i / 2)); m.pon(toque(az, 500, 0.03, 0.7, 'lp'), t, 0.4); }
  }),
  uno('objetos', 'recoger', 'Recoger objeto', 0.6, [P('peso', 'Peso', 30)], (m, p, az) => { m.pon(roce(az, 2400, 0.16), 0, 0.5); m.pon(cuerpo(az, 0.2, [[mix(620, 230, p.peso), 1, 0.02], [mix(1300, 520, p.peso), 0.6, 0.014]]), 0.09, 0.8); m.pon(toque(az, 1800, 0.004), 0.09, 0.4); }),
  uno('objetos', 'papel', 'Papel o página', 0.8, [P('rapidez', 'Rapidez')], (m, p, az) => { const d = mix(0.65, 0.25, p.rapidez); m.pon(barrido(az, d, (t) => 3000 + 3500 * t / d, 0.8, 0.55), 0, 0.7); m.pon(norm(granos(d, az, { n: 45, f: [2500, 9000], dur: [0.0005, 0.004] })), 0, 0.5); }),
  uno('objetos', 'pelota', 'Bote de pelota', 0.5, [P('tamano', 'Tamaño')], (m, p, az) => { const f = mix(420, 110, p.tamano) * az.r(0.95, 1.05); m.pon(tono(0.35, (t) => f * (1 + 0.5 * Math.exp(-t * 60)), golpe(0.001, mix(0.025, 0.06, p.tamano)), [1, 0.4, 0.2])); m.pon(toque(az, 1600, 0.006), 0, 0.5); }),
  uno('objetos', 'silbato', 'Silbato de árbitro', 1.2, [P('largo', 'Duración', 40)], (m, p, az) => { const d = mix(0.2, 1, p.largo), f = az.r(2750, 2950); m.pon(tono(d, (t) => f * (1 + 0.025 * Math.sin(2 * Math.PI * 38 * t)), (t) => campana(d, 0.4, 0.25)(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 38 * t)), [1, 0.12])); m.pon(roce(az, 3200, d, 0.4, 1), 0, 0.12); }),
  uno('objetos', 'puerta-espacial', 'Puerta espacial', 1.2, [P('tamano', 'Tamaño')], (m, p, az) => { const d = mix(0.35, 0.8, p.tamano); m.pon(barrido(az, d, (t) => 3500 - 2000 * t / d, 0.8, 0.2, 1), 0, 0.6); m.pon(tono(d, (t) => mix(260, 110, p.tamano) * (1 + 0.6 * t / d), campana(d, 0.5, 0.8), [1, 0.5, 0.3, 0.2]), 0, 0.35); m.pon(sordo(az, 95, 0.05), d, 0.8); m.pon(toque(az, 1400, 0.01), d, 0.4); }),
  // ---------- trabajo ----------
  uno('oficios', 'talar', 'Hachazo en un árbol', 0.7, [P('fuerza', 'Fuerza')], (m, p, az) => { m.pon(cuerpo(az, 0.4, [[150, 1, 0.045], [265, 0.8, 0.035], [540, 0.5, 0.02], [1100, 0.3, 0.012]]), 0, 1); m.pon(toque(az, 2300, 0.008), 0, 0.8); m.pon(norm(granos(0.35, az, { n: Math.round(8 + p.fuerza * 25), f: [1200, 5500], dur: [0.001, 0.007], q: 4, reparto: (x) => x * x })), 0.01, 0.4); }),
  uno('oficios', 'minar', 'Picar piedra', 1, [P('fuerza', 'Fuerza')], (m, p, az) => { const f = az.r(2300, 2900); m.pon(modos(0.6, [[f, 1, 0.06], [f * 1.52, 0.6, 0.04], [f * 2.3, 0.4, 0.025]]), 0, 0.5); m.pon(toque(az, 1700, 0.009), 0, 0.9); m.pon(sordo(az, 130, 0.025), 0, 0.5); m.pon(norm(granos(0.7, az, { n: Math.round(10 + p.fuerza * 35), f: [700, 4200], dur: [0.002, 0.008], q: 5, reparto: (x) => 0.05 + 0.9 * x * x, amp: (x) => 1 - x })), 0, 0.45); }),
  uno('oficios', 'cavar', 'Cavar con pala', 1.1, [P('piedras', 'Piedras', 30)], (m, p, az) => { m.pon(roce(az, 1700, 0.28, 0.3, 0.7), 0, 0.8); m.pon(modos(0.3, [[1850, 1, 0.03], [3100, 0.5, 0.02]]), 0.01, 0.15); m.pon(norm(granos(0.3, az, { n: Math.round(20 + 50 * p.piedras), f: [900, 4500], dur: [0.001, 0.007], q: 3 })), 0, 0.5); m.pon(norm(granos(0.35, az, { n: 60, f: [400, 2500], dur: [0.002, 0.008], amp: (x) => 1 - x })), 0.55, 0.6); m.pon(toque(az, 300, 0.05, 0.7, 'lp'), 0.55, 0.5); }),
  uno('oficios', 'yunque', 'Golpe en yunque', 2, [P('resonancia', 'Resonancia')], (m, p, az) => { const k = mix(0.4, 1.4, p.resonancia); m.pon(cuerpo(az, 1.9, [[1180, 0.6, 0.35 * k], [2350, 1, 0.4 * k], [3890, 0.7, 0.25 * k], [5620, 0.4, 0.15 * k], [7900, 0.2, 0.08 * k]]), 0, 0.8); m.pon(toque(az, 3500, 0.004), 0, 0.8); m.pon(sordo(az, 180, 0.02), 0, 0.5); }),
  uno('oficios', 'serrar', 'Serrar madera', 1.3, [P('rapidez', 'Rapidez')], (m, p, az) => { const d = mix(0.5, 0.25, p.rapidez); for (let i = 0; i < 2; i++) { const b = filtro('bp', ruido(d, az), i ? 1900 : 2500, 1.2), v = az.r(75, 95); m.pon(norm(forma(b, (t) => campana(d, 0.45, 0.9)(t) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * v * t))))), i * d * 1.08, i ? 0.7 : 1); } }),
  bucle('oficios', 'cocinar', 'Cocinar: fritura', [P('fuerza', 'Fuego')], (m, p, az) => { m.fondo((s) => normRms(filtro('hp', ruido(s, az), 3000), 0.05), mix(0.5, 1.2, p.fuerza)); m.fondo((s) => norm(granos(s, az, { n: Math.round(s * mix(25, 90, p.fuerza)), f: [1500, 8000], dur: [0.001, 0.005], q: 2 })), 0.4); repite(m, az, 0.6, (t) => m.pon(norm(burbujas(0.2, az, 4, 500, 1500)), t, 0.1, az.r(-0.5, 0.5))); }),
  // ---------- ambientes ----------
  bucle('ambientes', 'ciudad', 'Ciudad con tráfico', [P('trafico', 'Tráfico')], (m, p, az) => {
    m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 350), 0.08)); m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'rosa'), 900, 0.5), 0.025));
    repite(m, az, mix(7, 2, p.trafico), (t) => { const d = az.r(3, 5), e = campana(d, 0.5, 3), s = az.de([-1, 1]), a = barrido(az, d, (x) => 350 + 1100 * e(x), 0.6, 0.45, 2.5), b = barrido(az, d, (x) => 350 + 1100 * e(x), 0.6, 0.55, 2.5); m.pon(a, t, 0.2, -0.8 * s); m.pon(b, t, 0.2, 0.8 * s); });
    repite(m, az, mix(25, 9, p.trafico), (t) => m.pon(tono(az.r(0.15, 0.4), () => 420, campana(0.4, 0.4, 0.3), [1, 0.6, 0.6, 0.4, 0.3]), t, 0.025, az.r(-0.8, 0.8)));
  }, 24),
  bucle('ambientes', 'desierto', 'Desierto', [P('viento', 'Viento')], (m, p, az) => { const d = deriva(az, 0.3); m.fondo(aire(az, (x) => 220 + 600 * x, 1, d), mix(0.4, 1, p.viento)); m.fondo(aire(az, (x) => 4500 + 2500 * x, 0.7, d, 'blanco'), 0.15 + 0.2 * p.viento); m.fondo(aire(az, (x) => 600 + 500 * x, 12, d), 0.2 * p.viento); }, 20),
  bucle('ambientes', 'casa', 'Casa vacía con reloj', [P('reloj', 'Reloj')], (m, p, az) => { m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 180), 0.03)); m.fondo((s) => tono(s, () => 50, () => 1, [0.5, 1, 0.3, 0.3]), 0.008); for (let i = 0; i * 0.5 < m.seg; i++) m.pon(cuerpo(az, 0.08, [[i % 2 ? 1700 : 2100, 1, 0.006], [i % 2 ? 3300 : 4100, 0.6, 0.004]]), i * 0.5, p.reloj * 0.3, 0.3); }, 16),
  bucle('ambientes', 'publico', 'Público en la grada', [P('animo', 'Ánimo')], (m, p, az) => {
    const d = deriva(az, 0.5); for (const [f, q, g] of [[480, 2, 1], [900, 2, 0.8], [1700, 2, 0.35]]) m.fondo((s) => normRms(forma(filtro('bp', ruido(s, az, 'rosa'), f, q), (t) => 0.5 + 0.5 * p.animo * d(t)), 0.08), g);
    for (let i = 0; i < m.seg * mix(3, 16, p.animo); i++) { const l = az.r(0.25, 0.9), f = az.r(220, 520); m.pon(tono(l, (t) => f * (1 + 0.25 * Math.sin(Math.PI * t / l)), campana(l, 0.35, 1), [0.5, 1, 0.7, 0.4, 0.2]), az.n() * m.seg, az.r(0.004, 0.02), az.r(-1, 1)); }
    m.fondo((s) => norm(granos(s, az, { n: Math.round(s * 60 * p.animo) + 1, f: [900, 2600], dur: [0.003, 0.009], q: 1.5 })), 0.12 * p.animo);
  }, 16),
  bucle('ambientes', 'espacio', 'Nave espacial', [P('misterio', 'Misterio')], (m, p, az) => { for (const [r, g] of [[1, 1], [1.5, 0.6], [2.005, 0.5], [mix(3, 2.83, p.misterio), 0.3], [5.02, 0.12]]) { const d = deriva(az, 0.2); m.fondo((s) => tono(s, () => 55 * r * az.r(0.999, 1.001), (t) => 0.2 + 0.8 * d(t), [1, 0.25, 0.1]), 0.14 * g); } m.fondo((s) => normRms(filtro('bp', ruido(s, az, 'rosa'), 420, 0.8), 0.025)); repite(m, az, 6, (t) => m.pon(nota(az.de([880, 1320, 1760]), 0.08, [1]), t, 0.03, az.r(-0.8, 0.8))); }, 24),
  bucle('agua', 'fuente-goteo', 'Goteo en interior', [P('goteo', 'Goteo')], (m, p, az) => { m.fondo((s) => normRms(filtro('lp', ruido(s, az, 'marron'), 150), 0.01)); goteo(m, az, mix(3, 0.6, p.goteo), 0.5); }),
  // ---------- vehículos ----------
  bucle('vehiculos', 'motor', 'Motor en marcha', [P('revoluciones', 'Revoluciones', 35), P('aspereza', 'Aspereza')], (m, p, az) => motor(m, az, mix(32, 190, p.revoluciones), 1, p.aspereza), 6),
  uno('vehiculos', 'frenazo', 'Derrape o frenazo', 1.9, [P('largo', 'Duración')], (m, p, az) => { const d = mix(0.5, 1.7, p.largo), j = deriva(az, 14), f = az.r(850, 1050); m.pon(norm(forma(filtro('bp', ruido(d, az), (t) => f * (1.1 - 0.25 * t / d + 0.12 * j(t)), 14), campana(d, 0.3, 0.6))), 0, 0.9); m.pon(tono(d, (t) => f * (1.1 - 0.25 * t / d + 0.12 * j(t)), (t) => campana(d, 0.3, 0.6)(t) * j(t), [1, 0.5, 0.3]), 0, 0.35); m.pon(roce(az, 2500, d, 0.3), 0, 0.3); }),
  uno('vehiculos', 'claxon', 'Claxon', 1, [P('largo', 'Duración', 40)], (m, p, az) => { const d = mix(0.15, 0.8, p.largo), k = az.r(0.93, 1.07); for (const f of [415, 523]) m.pon(tono(d, () => f * k, campana(d, 0.4, 0.2), [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2]), 0, 0.3); }),
  uno('vehiculos', 'turbo', 'Turbo', 2, [P('potencia', 'Potencia')], (m, p, az) => { const d = 1.7, e = campana(d, 0.25, 1); m.pon(norm(forma(filtro('bp', ruido(d, az, 'rosa'), (t) => 500 + mix(1500, 4000, p.potencia) * e(t), 0.8), e)), 0, 0.9); m.pon(tono(d, (t) => 140 + 420 * e(t), e, [1, 0.6, 0.4, 0.3]), 0, 0.25); m.pon(sordo(az, 70, 0.1), 0, 0.5); }),
  bucle('vehiculos', 'motor-nave', 'Motor de nave', [P('potencia', 'Potencia')], (m, p, az) => { motor(m, az, mix(40, 90, p.potencia), 0.6, 1); const d = deriva(az, 1); m.fondo(aire(az, (x) => mix(300, 900, p.potencia) * (0.8 + 0.4 * x), 0.7, d), 0.8); }, 8),
  // ---------- interfaz ----------
  uno('interfaz', 'abrir-menu', 'Abrir menú', 0.5, [P('tono2', 'Agudo')], (m, p, az) => { const f = mix(380, 720, p.tono2) * az.r(0.95, 1.05); m.pon(tono(0.2, (t) => f * (1 + 3 * t), campana(0.2, 0.35), [1, 0.25]), 0, 0.7); m.pon(roce(az, 3500, 0.18), 0, 0.2); }),
  uno('interfaz', 'cerrar-menu', 'Cerrar menú', 0.5, [P('tono2', 'Agudo')], (m, p, az) => { const f = mix(380, 720, p.tono2) * az.r(0.95, 1.05); m.pon(tono(0.2, (t) => f * (1.6 - 3 * t), campana(0.2, 0.35), [1, 0.25]), 0, 0.7); m.pon(roce(az, 2600, 0.18), 0, 0.2); }),
  uno('interfaz', 'notificacion', 'Notificación', 1.2, [P('brillante', 'Brillante')], (m, p, az) => { const k = az.r(0.9, 1.12), a = [1, 0.4 * p.brillante, 0.3 * p.brillante, 0.15]; m.pon(nota(784 * k, 0.12, a), 0, 0.6); m.pon(nota(1175 * k, 0.18, a), 0.12, 0.6); }),
  uno('interfaz', 'gema', 'Gema recogida', 0.9, [P('brillante', 'Brillante', 70)], (m, p, az) => { const f = az.de([1047, 1175, 1319, 1568]) * az.r(0.97, 1.03); [1, 1.26, 1.5, 2].forEach((r, i) => m.pon(modos(0.6, [[f * r, 1, 0.09], [f * r * 2.76, 0.4 * p.brillante, 0.05]]), i * 0.045, 0.5)); }),
  uno('interfaz', 'encajar', 'Pieza que encaja', 0.4, [P('dureza', 'Dureza')], (m, p, az) => { m.pon(cuerpo(az, 0.25, [[mix(420, 900, p.dureza), 1, 0.022], [mix(950, 2100, p.dureza), 0.6, 0.014]]), 0, 0.9); m.pon(toque(az, 2500, 0.003), 0, 0.4); }),
  uno('interfaz', 'cuenta-atras', 'Cuenta atrás', 3.8, [], (m, p, az) => { const k = az.r(0.92, 1.1); for (let i = 0; i < 3; i++) m.pon(nota(440 * k, 0.09, [1, 0, 0.3, 0, 0.15]), i * 0.8, 0.6); m.pon(nota(880 * k, 0.28, [1, 0, 0.3, 0, 0.15]), 2.4, 0.7); }),
  uno('interfaz', 'mision', 'Misión completada', 2.4, [], (m, p, az) => { const k = az.r(0.9, 1.12); melodia(m, [392, 523, 659, 784, 0, 659, 784].map((f) => f * k), 0.13, 0.2); m.pon(nota(261 * k, 0.4), 0.78, 0.4); }),
  uno('interfaz', 'victoria', 'Victoria', 3.2, [], (m, p, az) => { const k = az.r(0.9, 1.1), a = [1, 0.7, 0.5, 0.35, 0.2]; melodia(m, [523, 523, 523, 698, 0, 659, 784, 1047].map((f) => f * k), 0.14, 0.17, a); for (const f of [349, 440, 523]) m.pon(nota(f * k, 0.4, a), 0.98, 0.25); }),
  uno('interfaz', 'derrota', 'Derrota', 3, [], (m, p, az) => { const k = az.r(0.9, 1.1); [392, 370, 349, 262].forEach((f, i) => m.pon(tono(i === 3 ? 1.5 : 0.4, (t) => f * k * (1 - (i === 3 ? 0.06 * t : 0)), golpe(0.01, i === 3 ? 0.4 : 0.15), [1, 0.5, 0.35, 0.2]), i * 0.28, 0.6)); }),
  bucle('interfaz', 'alarma', 'Alarma', [P('urgencia', 'Urgencia')], (m, p, az) => { const k = az.r(0.85, 1.15), cada = 1 / Math.round(mix(1, 4, p.urgencia)); for (let t = 0; t < m.seg; t += cada) m.pon(tono(cada * 0.55, (x) => k * (620 + 300 * x / cada), campana(cada * 0.55, 0.4, 0.3), [1, 0.3, 0.5, 0.1, 0.25]), t, 0.5); }, 4),
  uno('interfaz', 'computadora', 'Ordenador procesando', 1.3, [P('cantidad', 'Pitidos')], (m, p, az) => { for (let i = 0; i < Math.round(mix(4, 16, p.cantidad)); i++) { const f = az.exp(700, 3200); m.pon(tono(0.045, () => f, campana(0.045, 0.3, 0.4), [1, 0, 0.3]), i * 0.07, az.r(0.3, 0.7)); } }),
  bucle('interfaz', 'reloj', 'Tictac', [P('prisa', 'Ritmo', 0)], (m, p, az) => { const cada = [0.5, 0.25, 0.125][Math.min(2, Math.floor(p.prisa * 3))]; for (let i = 0; i * cada < m.seg; i++) m.pon(cuerpo(az, 0.08, [[i % 2 ? 1500 : 2000, 1, 0.007], [i % 2 ? 3100 : 3900, 0.6, 0.004]]), i * cada, 0.7); }, 4),
];
