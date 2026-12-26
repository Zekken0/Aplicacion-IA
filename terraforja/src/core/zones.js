// Environment Volumes: cajas invisibles con su propio ambiente. Un efecto puede quedar como fuera,
// encendido con otros valores o apagado. Al cruzar el borde se mezcla poco a poco.
import { effect } from './effects.js';

export const LOCAL = ['directional', 'ambient', 'fog', 'volfog', 'aerial', 'exposure', 'grading', 'bloom', 'vignette', 'dof', 'particles'];
// Valores con los que un efecto no se nota: sirven para apagarlo sin saltos.
const NEUTRAL = { fog: { cantidad: 0 }, volfog: { densidad: 0 }, aerial: { fuerza: 0 }, exposure: { valor: 0 }, grading: { contraste: 1, saturacion: 1, brillo: 1, temperatura: 0, matiz: 0 }, bloom: { intensidad: 0 }, vignette: { fuerza: 0 }, dof: { desenfoque: 0 }, particles: { cantidad: 0 } };
const BLENDED = Object.keys(NEUTRAL);
const zone = (name, note, x) => ({ name, note, transicion: 3, clima: false, ...x });
const on = (x) => ({ on: true, ...x }), off = { on: false };
export const ZONES = {
  casa: zone('Interior de casa', 'Cálida, sin niebla y con poca luz de fuera', { size: [8, 4, 8], transicion: 2, efectos: { directional: on({ fuerza: 0.35 }), ambient: on({ fuerza: 0.45, color: '#ffd9ae', suelo: '#6b4a30' }), fog: off, volfog: off, aerial: off, exposure: on({ valor: 0.7 }), grading: on({ contraste: 1.05, saturacion: 1.05, brillo: 1, temperatura: 0.3, matiz: 0 }), vignette: on({ fuerza: 0.3, tamano: 0.5, suavidad: 0.6, color: '#1a0c04' }) } }),
  taberna: zone('Taberna', 'Luz de velas y tonos dorados', { size: [14, 5, 12], transicion: 2.5, efectos: { directional: on({ fuerza: 0.1 }), ambient: on({ fuerza: 0.32, color: '#ffb873', suelo: '#5c3418' }), fog: off, volfog: on({ densidad: 0.12, altura: 40, caida: 40, variacion: 0.6, rayos: 0.2, color: '#ffcf9a' }), aerial: off, exposure: on({ valor: 0.5 }), grading: on({ contraste: 1.08, saturacion: 1.15, brillo: 1, temperatura: 0.5, matiz: 0 }), bloom: on({ intensidad: 0.7, umbral: 0.6, radio: 0.7 }), vignette: on({ fuerza: 0.45, tamano: 0.45, suavidad: 0.6, color: '#1a0a02' }) } }),
  cueva: zone('Cueva', 'Oscura, fría y con niebla propia', { size: [20, 9, 20], transicion: 6, efectos: { directional: off, ambient: on({ fuerza: 0.22, color: '#7fb4ff', suelo: '#1c3a5c' }), fog: on({ cantidad: 120, color: '#0b2036' }), volfog: on({ densidad: 0.4, altura: 40, caida: 40, variacion: 0.8, rayos: 0, color: '#4f8fd0' }), aerial: off, exposure: on({ valor: 1 }), grading: on({ contraste: 1.1, saturacion: 1.05, brillo: 1, temperatura: -0.45, matiz: 0 }), bloom: on({ intensidad: 0.8, umbral: 0.5, radio: 0.8 }), vignette: on({ fuerza: 0.55, tamano: 0.4, suavidad: 0.6, color: '#000814' }), particles: on({ tipo: 'polvo', cantidad: 0.25, tamano: 1, velocidad: 0.5, color: '#9fd0ff' }) } }),
  bosque: zone('Bosque', 'Niebla ambiental con luz natural', { size: [60, 20, 60], transicion: 18, clima: true, efectos: { directional: on({ fuerza: 0.7 }), fog: on({ cantidad: 55, color: '#8fb5b0' }), volfog: on({ densidad: 0.45, altura: 40, caida: 30, variacion: 0.8, rayos: 0.9, color: '#a9d2cf' }), grading: on({ contraste: 1.05, saturacion: 0.95, brillo: 1.05, temperatura: -0.12, matiz: -0.05 }), particles: on({ tipo: 'polen', cantidad: 0.35, tamano: 1, velocidad: 0.7, color: '#e8ffd9' }) } }),
  mazmorra: zone('Mazmorra', 'Casi a oscuras, solo con tus antorchas', { size: [18, 6, 18], transicion: 4, efectos: { directional: off, ambient: on({ fuerza: 0.15, color: '#a6b38f', suelo: '#2b2a22' }), fog: on({ cantidad: 90, color: '#10120d' }), volfog: on({ densidad: 0.2, altura: 40, caida: 40, variacion: 0.7, rayos: 0, color: '#7c8468' }), aerial: off, exposure: on({ valor: 1 }), grading: on({ contraste: 1.15, saturacion: 0.8, brillo: 1, temperatura: 0.08, matiz: -0.08 }), bloom: on({ intensidad: 0.6, umbral: 0.6, radio: 0.7 }), vignette: on({ fuerza: 0.65, tamano: 0.35, suavidad: 0.6, color: '#000000' }) } }),
  propia: zone('Zona vacía', 'Empieza igual que fuera y cambias lo que quieras', { size: [12, 6, 12], clima: true, efectos: {} }),
};
export const newZone = (id) => { const z = structuredClone(ZONES[id]); return { tipo: id, transicion: z.transicion, clima: z.clima, efectos: z.efectos }; };
// Valores completos de un efecto dentro de la zona, o null si es como fuera.
export const localEffect = (amb, id) => { const e = amb.efectos[id]; if (!e) return null; const base = Object.fromEntries(effect(id).fields.map((f) => [f.k, f.v])); if (id === 'volfog') base.altura = 40; return { ...base, ...e }; };

// Metros desde un punto hasta la caja (0 dentro). `o` es el objeto: posición en la base, giro y tamaño.
export function outside(o, x, y, z) {
  const [qx, qy, qz, qw] = o.q, v = [x - o.p[0], y - o.p[1], z - o.p[2]], u = [-qx, -qy, -qz], t = [2 * (u[1] * v[2] - u[2] * v[1]), 2 * (u[2] * v[0] - u[0] * v[2]), 2 * (u[0] * v[1] - u[1] * v[0])];
  const l = [v[0] + qw * t[0] + u[1] * t[2] - u[2] * t[1], v[1] + qw * t[1] + u[2] * t[0] - u[0] * t[2] - o.s[1] / 2, v[2] + qw * t[2] + u[0] * t[1] - u[1] * t[0]], h = o.s.map((s) => Math.abs(s) / 2);
  return Math.hypot(...l.map((a, i) => Math.max(0, Math.abs(a) - h[i])));
}
export function weightAt(o, x, y, z) { const d = outside(o, x, y, z), k = d <= 0 ? 1 : Math.max(0, 1 - d / Math.max(o.amb.transicion, 0.01)); return k * k * (3 - 2 * k); }

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mixHex = (a, b, k) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
function mixOne(id, a, b, k) {
  if (!a.on && !b.on) return a; const A = a.on ? a : { ...b, ...NEUTRAL[id] }, B = b.on ? b : { ...a, ...NEUTRAL[id] }, out = { on: true };
  for (const key of Object.keys(A)) { const x = A[key], y = B[key] ?? x; out[key] = key === 'on' ? true : key === 'auto' ? (k < 0.5 ? x : y) : typeof x === 'number' && typeof y === 'number' ? x + (y - x) * k : /^#/.test(x) && /^#/.test(y) ? mixHex(x, y, k) : k < 0.5 ? x : y; }
  return out;
}
// Mezcla el ambiente general con cada zona según su peso. `fx.fog` ha de llevar cantidad y color.
export function blendZones(fx, list) {
  let out = fx; for (const { amb, k } of list) { if (k <= 0) continue; out = { ...out }; for (const id of BLENDED) { const l = localEffect(amb, id); if (l) out[id] = mixOne(id, out[id], l, k); } } return out;
}
export const zonesNeedPost = (list) => list.some((o) => ['volfog', 'aerial', 'exposure', 'grading', 'bloom', 'vignette', 'dof'].some((id) => o.amb.efectos[id]?.on));

// ---------- Object Environment ----------
export const FLAMES = { nada: 'Ninguno', fuego: 'Fuego', humo: 'Humo', chispas: 'Chispas', magia: 'Brillo mágico' };
export const LIGHT = { on: true, color: '#ffd9a0', fuerza: 1, alcance: 18, altura: 0, parpadeo: 0 };
export const LIGHTS = { bombilla: ['Lámpara', { color: '#ffd9a0', fuerza: 1, alcance: 18, parpadeo: 0 }], vela: ['Vela', { color: '#ffb066', fuerza: 0.35, alcance: 8, parpadeo: 0.35 }], antorcha: ['Antorcha', { color: '#ff9a45', fuerza: 0.7, alcance: 16, parpadeo: 0.5 }], chimenea: ['Chimenea', { color: '#ff7f32', fuerza: 1, alcance: 20, parpadeo: 0.6 }], cristal: ['Cristal mágico', { color: '#5fd0ff', fuerza: 0.9, alcance: 14, parpadeo: 0.1 }] };
export const SURFACE = { tinte: '#ffffff', rugosidad: -1, metal: -1, reflejos: 0, emision: 0, colorEmision: '#ffb060' };
export const flicker = (time, seed, k) => (k <= 0 ? 1 : 1 - k * (0.32 + 0.3 * Math.sin(time * 11 + seed) * Math.sin(time * 7.3 + seed * 2.1) + 0.2 * Math.sin(time * 23 + seed * 3.7)));
