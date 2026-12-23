// Luz según la hora: posición y color del sol, cielo y ambiente, para la vista y para bob.
export const HORA = 15; // la de siempre
export const MOMENTOS = { Amanecer: 6.75, Día: HORA, Atardecer: 19.5, Noche: 22.5 };
export const normalizeHour = v => Number.isFinite(v) ? Math.min(23.75, Math.max(0, Math.round(v * 4) / 4)) : HORA;
export const clock = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const blend = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => mix(v, B[i], t))); };
// hora, sol (fuerza, color), relleno, entorno, cielo arriba / horizonte / suelo
const K = [
  [0, 0, '#ffb070', .16, .1, '#0b1428', '#1d2b46', '#141c22'], [5, 0, '#ffb070', .16, .1, '#101b34', '#2b3a58', '#171f25'], [6.25, .35, '#ff9a5a', .35, .24, '#4a6796', '#f0a878', '#5d5a55'], [7.5, 1.6, '#ffc890', .55, .42, '#7fb0da', '#f6d9b8', '#9fae9a'],
  [10, 2.5, '#fff1dd', .7, .55, '#8fbfdd', '#dcebec', '#b7c9b4'], [17, 2.5, '#fff1dd', .7, .55, '#8fbfdd', '#dcebec', '#b7c9b4'], [18.5, 1.9, '#ffc486', .55, .42, '#7ba3cf', '#f8cf9f', '#a2a58c'], [19.75, .8, '#ff8a4a', .36, .26, '#4d5f95', '#f39a66', '#5e5650'], [20.75, 0, '#ff7a40', .2, .14, '#1f2b52', '#6b5168', '#23262e'], [22, 0, '#ff7a40', .16, .1, '#0b1428', '#1d2b46', '#141c22'], [24, 0, '#ff7a40', .16, .1, '#0b1428', '#1d2b46', '#141c22'],
];
/** { dir: hacia el sol [x, y, z arriba], fuerza, color, relleno, entorno, cielo: [arriba, horizonte, suelo], noche: 0–1 } */
export function light(h = HORA) {
  const i = Math.max(0, K.findIndex((k, j) => j + 1 < K.length && h < K[j + 1][0])), a = K[i], b = K[i + 1], t = (h - a[0]) / (b[0] - a[0]), v = j => typeof a[j] === 'string' ? blend(a[j], b[j], t) : mix(a[j], b[j], t);
  const noche = Math.min(1, Math.max(0, h < 12 ? (7 - h) / 1.25 : (h - 19) / 1.75)), dia = h > 5.6 && h < 20.75;
  if (!dia) return { dir: [.45, -.55, .7], fuerza: .42 * noche, color: '#a9c0ff', relleno: v(3), entorno: v(4), cielo: [v(5), v(6), v(7)], noche }; // luna
  const el = Math.max(4, 56.8 * Math.sin(Math.PI * Math.min(1, Math.max(0, (h - 6) / 14.5)))) * RAD, az = -(h - 12.6) * 14.8 * RAD;
  return { dir: [Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)], fuerza: v(1) * 1.04, color: v(2), relleno: v(3), entorno: v(4), cielo: [v(5), v(6), v(7)], noche };
}
export const skyStops = L => [[0, L.cielo[0]], [.62, L.cielo[1]], [1, L.cielo[2]]];
/** Cielo de bob a la misma hora. */
export function bobWorld(h = HORA) {
  if (h === HORA) return 'world(top="#6f9fd0", horizon="#dfe9ee", bottom="#8f9a80", strength=0.6, sun=(-0.55,-0.62,0.75), sun_strength=3.6, sun_color="#fff0d8", sun_size=1.2)';
  const L = light(h), f = v => String(Math.round(v * 1000) / 1000); return `world(top="${L.cielo[0]}", horizon="${L.cielo[1]}", bottom="${L.cielo[2]}", strength=${f(mix(.6, 1.1, L.noche))}, sun=(${L.dir.map(f).join(',')}), sun_strength=${f(Math.max(.15, L.fuerza * mix(1.4, 2.6, L.noche)))}, sun_color="${L.color}", sun_size=1.2)`;
}
