import { SR, Azar, Mezcla, filtro, muestras, pico, remuestrea, reverb } from './dsp.js';
import { RECETAS_BASE } from './recetas.js';
import { RECETAS_EXTRA } from './recetas-extra.js';
export { SR };
export const RECETAS = [...RECETAS_BASE, ...RECETAS_EXTRA];
export { CATEGORIAS } from './categorias.js';

/** Ajustes que tienen todas las recetas. */
export const COMUNES = [
  { id: 'tono', nombre: 'Tono', min: -12, max: 12, def: 0 },
  { id: 'brillo', nombre: 'Brillo', min: -100, max: 100, def: 0 },
  { id: 'eco', nombre: 'Eco del lugar', min: 0, max: 100, def: 0 },
];
const FUNDIDO = 1; // segundos que se cruzan para cerrar un bucle

export const receta = (id) => RECETAS.find((r) => r.id === id);

/** Genera un sonido. Devuelve { canales, sr, bucle }. */
export function genera(id, valores = {}, semilla = 1) {
  const r = receta(id);
  if (!r) throw new Error('No existe la receta ' + id);
  const p = {};
  for (const d of r.params) p[d.id] = (valores[d.id] ?? d.def) / 100;
  const val = (k) => valores[k] ?? COMUNES.find((c) => c.id === k).def;
  const razon = Math.pow(2, val('tono') / 12), eco = val('eco') / 100;
  const dur = valores.duracion ?? r.duracion;

  const m = new Mezcla((r.bucle ? dur + FUNDIDO : r.duracion) * razon + 0.01, r.bucle ? 2 : 1);
  r.crea(m, p, new Azar(semilla));

  let canales = m.ch.map((b, i) => {
    b = filtro('hp', remuestrea(b, razon), 25);
    if (val('brillo')) b = filtro('agudos', b, 2500, 0.707, val('brillo') * 0.15);
    if (eco && !r.bucle) { const largo = new Float32Array(b.length + muestras(1.5)); largo.set(b); b = largo; }
    return reverb(b, eco, i);
  });
  canales = r.bucle ? canales.map((b) => cierraBucle(b, muestras(dur))) : recorta(canales);

  const g = (r.bucle ? 0.7 : 0.89) / (pico(canales) || 1);
  for (const b of canales) for (let i = 0; i < b.length; i++) b[i] *= g;
  return { canales, sr: SR, bucle: r.bucle };
}

/** Cruza lo que sobra al final con el principio: el salto deja de oírse. */
function cierraBucle(b, n) {
  const out = b.slice(0, n), f = Math.min(b.length - n, n);
  for (let i = 0; i < f; i++) {
    const x = (i / f) * Math.PI / 2;
    out[i] = b[i] * Math.sin(x) + b[n + i] * Math.cos(x);
  }
  return out;
}

/** Quita el silencio final y suaviza los bordes para que no haya chasquidos. */
function recorta(canales) {
  const umbral = pico(canales) * 0.002;
  let fin = 0;
  for (const b of canales) for (let i = b.length - 1; i > fin; i--) if (Math.abs(b[i]) > umbral) { fin = i; break; }
  return canales.map((b) => {
    const o = b.slice(0, Math.min(b.length, fin + muestras(0.02)));
    const f = Math.min(muestras(0.02), o.length), e = Math.min(32, o.length);
    for (let i = 0; i < f; i++) o[o.length - 1 - i] *= i / f;
    for (let i = 0; i < e; i++) o[i] *= i / e;
    return o;
  });
}
