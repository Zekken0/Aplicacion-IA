import { SURROUND_DEFAULT } from './surround.js';

// Momentos del día: cada uno guarda su propia configuración de sol, cielo y niebla.
export const VALUES = { cielo: 'Día despejado', clima: null, sunElevation: null, sunAzimuth: null, sunIntensity: 1, sunColor: null, ambient: 1, fog: 5, fogColor: null, mezcla: 1, ajustes: null, titulo: null }; // mezcla: cuánto cambia el clima tu cielo; ajustes: valores propios del cielo y del clima; titulo: nombre del cielo listo
export const defaultMoments = () => [
  { id: 'amanecer', name: 'Amanecer', values: { ...VALUES, cielo: 'Amanecer de ensueño', fog: 9 } },
  { id: 'dia', name: 'Día', values: { ...VALUES } },
  { id: 'tarde', name: 'Tarde', values: { ...VALUES, cielo: 'Atardecer', fog: 8 } },
  { id: 'niebla', name: 'Niebla', values: { ...VALUES, clima: 'Niebla densa', fog: 45 } },
];
export const ENV_DEFAULT = () => ({ water: false, waterLevel: 4, waterStyle: 'Lago', momentos: defaultMoments(), momento: 'dia', ciclo: { on: false, segundos: 60, cambio: 0.3 }, horizonte: null, alrededores: { ...SURROUND_DEFAULT }, aguaPropia: {}, inicio: null, efectos: {} }); // aguaPropia: estilo -> valores cambiados; inicio: dónde empieza Probar
export const skyKey = (v) => `${v.cielo}|${v.clima || ''}${v.clima && (v.mezcla ?? 1) < 1 ? `|${v.mezcla}` : ''}`;

// Entornos de versiones anteriores: un solo ambiente con los valores sueltos.
export function upgradeEnv(old = {}) {
  const env = ENV_DEFAULT();
  if (old.momentos?.length) return { ...env, ...old, ciclo: { ...env.ciclo, ...old.ciclo }, alrededores: { ...env.alrededores, ...old.alrededores }, momentos: old.momentos.map((m) => ({ ...m, values: { ...VALUES, ...m.values } })) };
  const day = env.momentos[1].values;
  if (old.sunElevation !== undefined) Object.assign(day, { sunElevation: old.sunElevation, sunAzimuth: old.sunAzimuth, fog: old.fog ?? 5 });
  if (old.entorno) Object.assign(day, { cielo: old.entorno.cielo || day.cielo, clima: old.entorno.clima || null, sunElevation: null, sunAzimuth: null });
  return { ...env, water: !!old.water, waterLevel: old.waterLevel ?? 4, waterStyle: old.entorno?.agua || 'Lago' };
}

// En qué momento va el ciclo: índice actual, siguiente y mezcla de 0 a 1.
export function cycleAt(ciclo, count, time) {
  const t = (time / ciclo.segundos) % count, i = Math.floor(t), f = t - i, start = 1 - ciclo.cambio;
  const k = Math.min(1, Math.max(0, (f - start) / ciclo.cambio));
  return { from: i, to: (i + 1) % count, k: k * k * (3 - 2 * k) };
}
