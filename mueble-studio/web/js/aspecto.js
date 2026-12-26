// Aspecto visual del proyecto: qué acabado, qué color y qué sombreado lleva cada material. Sin DOM ni three.js.
import { TILE } from './superficies.js';

export const ASPECTOS = ['Ilustrado', 'Realista', 'Estilizado', 'Toon', 'Cartoon'];
export const NOTAS = { Ilustrado: 'El de siempre: limpio y con relieve', Realista: 'Fotos de materiales, cielo real y sombras de contacto', Estilizado: 'Pintado a mano: piezas grandes y colores cálidos', Toon: 'Sombras planas y contorno fino, como un anime', Cartoon: 'Colores vivos, contorno grueso y formas rechonchas' };
/** Cuánto varían color y brillo por zonas en cada aspecto; también para el paquete de Godot. */
export const VARIACION = { Ilustrado: [.16, .12], Realista: [.4, .3], Estilizado: [.24, .12], Toon: [0, 0], Cartoon: [0, 0] };
const VAR = { Realista: 'f_', Estilizado: 'e_', Toon: 'c_', Cartoon: 'c_' };
let actual = 'Ilustrado';
export const ponAspecto = a => { actual = ASPECTOS.includes(a) ? a : ASPECTOS[0]; };
export const aspecto = () => actual;
/** Sombreado plano, por escalones. */
export const plano = () => actual === 'Toon' || actual === 'Cartoon';
/** Versión de un acabado en el aspecto actual. */
export const variante = kind => { const k = (VAR[actual] || '') + kind; return TILE[k] ? k : kind; };

// Las fotos se sustituyen por su acabado dibujado cuando el aspecto no es fotográfico.
const DIBUJADO = { r_sillar: 'sillar', r_caliza: 'sillar', r_lajas: 'piedra', r_mamposteria: 'piedra', r_musgo: 'piedra', r_ladrillo: 'ladrillo', r_teja: 'teja', r_tejavieja: 'teja', r_pizarra: 'pizarra', r_pizarrafina: 'pizarra', r_roca: 'hormigon', r_losas: 'piedra', r_adoquin: 'piedra', r_tablones: 'tablavertical', t_borrego: 'lana', t_pana: 'lana', t_terciopelo: 'terciopelo', t_lino: 'lino', t_arpillera: 'lino', t_espiga: 'lana', t_vaquero: 'lino', t_piel: 'cuero' }; // los cuadros, el brocado, el mimbre y la rejilla son su dibujo: se quedan
const TONO = { Realista: [.92, 0, 0], Estilizado: [1.3, .06, .02], Toon: [1.25, .04, .05], Cartoon: [1.6, .1, .06] }; // saturación ×, +, luz +
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), hex = a => '#' + a.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
/** Color tal como se ve en el aspecto actual. */
export function tono(color) {
  const T = TONO[actual]; if (!T) return color; const c = rgb(color); if (actual !== 'Realista' && c[1] >= c[0] * .98 && c[0] > c[2] * 1.15) c[0] *= actual === 'Estilizado' ? .86 : .74; const a = Math.max(...c), b = Math.min(...c), l = (a + b) / 2, d = a - b; if (actual === 'Realista' && c[1] < a) return color; if (d < .02) return hex(c.map(v => v + (1 - v) * T[2] * .5));
  const s = d / (1 - Math.abs(2 * l - 1)), s2 = Math.min(c[1] === a ? actual === 'Realista' ? .3 : .48 : .9, s * T[0] + (s > .1 ? T[1] : 0)), l2 = clamp(l + (c[1] === a ? actual === 'Realista' ? -.06 : 0 : T[2] * (l < .75 ? 1 : 0))), k = s2 * (1 - Math.abs(2 * l2 - 1)) / d; return hex(c.map(v => (v - l) * k + l2));
}
const por = (a, b) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v * B[i] * 1.15)); };
/** Una elección de material { id, color, t, w }, tal como toca dibujarla. `medio`: color medio de la foto. */
export function vestir(sel, medio) {
  if (!TONO[actual]) return sel; const id = !sel.t && actual !== 'Realista' && DIBUJADO[sel.id]; return id ? { ...sel, id, color: tono(por(sel.color, medio)) } : sel.t ? sel : { ...sel, color: tono(sel.color) };
}
