// Adornos de línea dibujados por Lumbre. Se exportan como imágenes.
export const FIGURAS = { maletin: 'Maletín de cristal', escaneo: 'Líneas de escáner', esquinas: 'Marco técnico', regla: 'Línea con rombo', placa: 'Placa rayada', humo: 'Sombra de bordes', filigrana: 'Filigrana en las esquinas', corona: 'Filigrana de título', pie: 'Filigrana de pie', divisor: 'Línea que se desvanece', rombo: 'Flecha de rombo', fina: 'Marco fino', pincelada: 'Pincelada', enso: 'Círculo de tinta', tablon: 'Tablón de madera', mesa: 'Mesa con lámpara', papel: 'Papel antiguo', cinta: 'Cinta de olas', carpeta: 'Carpeta', nota: 'Nota de papel', foto: 'Foto instantánea', imagen: 'Una imagen mía' };
/** Dibujos con mucha textura: mejor como imagen que como SVG vivo. */
export const PESADAS = new Set(['tablon', 'mesa', 'papel', 'cinta', 'carpeta', 'nota', 'foto']);
export const TEXTURAS = { ninguna: 'Lisa', pincelada: 'Pincelada', tinta: 'Mancha de tinta' };

/** Azar repetible, para que el mismo dibujo salga siempre igual. */
const azar = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const cuerpo = (w, h, d, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" ${extra}>${d}</svg>`;

/** Pelos de un pincel ancho que arrastra tinta de izquierda a derecha. */
function trazoPincel(w, h, c) {
  const a = azar(Math.round(w * 7 + h * 13) + 3), n = Math.max(14, Math.round(h / 2.2));
  let d = `<path fill="${c}" d="M${w * 0.05} ${h * 0.34}Q${w * 0.3} ${h * 0.12} ${w * 0.86} ${h * 0.2}L${w * 0.9} ${h * 0.72}Q${w * 0.4} ${h * 0.92} ${w * 0.08} ${h * 0.78}Z"/>`;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = h * (0.1 + 0.8 * t), borde = Math.abs(t - 0.5) * 2, x0 = w * (0.01 + 0.07 * borde * a() + 0.02 * a()), x1 = w * (0.99 - 0.16 * a() - 0.1 * borde * a()), cae = h * (0.1 - 0.14 * t);
    d += `<path d="M${x0.toFixed(1)} ${(y + cae).toFixed(1)}Q${(w * 0.4).toFixed(1)} ${(y - h * 0.07).toFixed(1)} ${x1.toFixed(1)} ${(y - cae * 0.6).toFixed(1)}" fill="none" stroke="${c}" stroke-width="${((h / n) * (0.7 + a() * 1.1)).toFixed(1)}" stroke-linecap="round" opacity="${(0.55 + a() * 0.45).toFixed(2)}"/>`;
  }
  return d;
}
function manchaTinta(w, h, c) {
  const a = azar(Math.round(w * 3 + h * 5) + 11), p = [], n = 56;
  for (let i = 0; i < n; i++) {
    const g = (i / n) * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), k = 1 / Math.max(Math.abs(x), Math.abs(y)) ** 0.82, q = 0.46 * k * (0.9 + a() * 0.12);
    p.push(`${(w * (0.5 + Math.max(-0.49, Math.min(0.49, x * q)))).toFixed(1)} ${(h * (0.5 + Math.max(-0.49, Math.min(0.49, y * q)))).toFixed(1)}`);
  }
  return `<path fill="${c}" d="M${p.join('L')}Z"/>`;
}
/** Textura que sustituye al fondo liso de un botón, pestaña o casilla. */
export const texturaSVG = (t, w, h, c) => { const o = c.length > 7 ? parseInt(c.slice(7), 16) / 255 : 1; return cuerpo(w, h, t === 'tinta' ? manchaTinta(w, h, c.slice(0, 7)) : trazoPincel(w, h, c.slice(0, 7)), `opacity="${o}"`); };
function circuloTinta(w, h, c) {
  const a = azar(77), l = Math.min(w, h), n = 13;
  let d = '';
  for (let i = 0; i < n; i++) {
    const r = l * (0.36 + (i / n) * 0.11), desde = -2.3 + a() * 0.12 + i * 0.012, hasta = desde + 5.35 + a() * 0.5, pt = (g, q) => `${(w / 2 + Math.cos(g) * q).toFixed(1)} ${(h / 2 + Math.sin(g) * q).toFixed(1)}`;
    const p = Array.from({ length: 40 }, (_, k) => pt(desde + ((hasta - desde) * k) / 39, r * (1 + 0.05 * (k / 39))));
    d += `<path d="M${p.join('L')}" fill="none" stroke="${c}" stroke-width="${(l * 0.011 * (0.7 + a())).toFixed(1)}" stroke-linecap="round" opacity="${(0.55 + a() * 0.45).toFixed(2)}"/>`;
  }
  return d;
}
/** Tablas con veta. */
function tablas(w, h, [claro, oscuro, veta], n, vertical) {
  const a = azar(41), f = vertical ? '.09 .004' : '.004 .09';
  let d = `<defs><filter id="o" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 ${veta[0]} 0 0 0 0 ${veta[1]} 0 0 0 0 ${veta[2]} 1.9 0 0 0 -.72"/></filter></defs><rect width="${w}" height="${h}" fill="${claro}"/>`;
  const t = (vertical ? w : h) / n;
  for (let i = 0; i < n; i++) { const q = a() * 0.28; d += vertical ? `<rect x="${i * t}" width="${t}" height="${h}" fill="${oscuro}" opacity="${q}"/>` : `<rect y="${i * t}" width="${w}" height="${t}" fill="${oscuro}" opacity="${q}"/>`; }
  d += `<rect width="${w}" height="${h}" filter="url(#o)"/>`;
  for (let i = 1; i < n; i++) d += vertical ? `<path stroke="#000" stroke-opacity=".5" stroke-width="2" d="M${i * t} 0V${h}"/>` : `<path stroke="#000" stroke-opacity=".5" stroke-width="2.5" d="M0 ${i * t}H${w}"/>`;
  return d;
}
/** Hoja con borde irregular y manchas. */
function hoja(w, h, color, m, seed = 5) {
  const a = azar(seed * 97 + w), p = [], lado = (x0, y0, x1, y1) => { const n = Math.max(8, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14)); for (let i = 0; i < n; i++) { const t = i / n; p.push(`${(x0 + (x1 - x0) * t + (a() - 0.5) * m).toFixed(1)} ${(y0 + (y1 - y0) * t + (a() - 0.5) * m).toFixed(1)}`); } };
  const q = m + 1; lado(q, q, w - q, q); lado(w - q, q, w - q, h - q); lado(w - q, h - q, q, h - q); lado(q, h - q, q, q);
  return `<defs><clipPath id="k"><path d="M${p.join('L')}Z"/></clipPath><filter id="m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="5" seed="${seed}"/><feColorMatrix values="0 0 0 0 .28 0 0 0 0 .2 0 0 0 0 .1 1.5 0 0 0 -.62"/></filter><radialGradient id="b" r=".75"><stop offset=".55" stop-color="#3a2712" stop-opacity="0"/><stop offset="1" stop-color="#3a2712" stop-opacity=".5"/></radialGradient></defs><g clip-path="url(#k)"><rect width="${w}" height="${h}" fill="${color}"/><rect width="${w}" height="${h}" filter="url(#m)" opacity=".55"/><rect width="${w}" height="${h}" fill="url(#b)"/></g>`;
}

/** Trazo de pluma: grueso en el centro y afilado en las puntas. */
function pluma(puntos, grosor) {
  const n = puntos.length, a = [], b = [];
  puntos.forEach(([x, y], i) => {
    const [x0, y0] = puntos[Math.max(0, i - 1)], [x1, y1] = puntos[Math.min(n - 1, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const g = grosor * (0.18 + 0.82 * Math.sin((Math.PI * (i + 0.5)) / n) ** 0.7) * 0.5, nx = (-(y1 - y0) / l) * g, ny = ((x1 - x0) / l) * g;
    a.push(`${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`); b.unshift(`${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}`);
  });
  return `M${[...a, ...b].join('L')}Z`;
}
const rizo = (cx, cy, r, vueltas, desde, sentido = 1) => Array.from({ length: 40 }, (_, i) => { const t = i / 39, g = desde + sentido * vueltas * Math.PI * 2 * t, q = r * (1 - t) ** 0.8 + 1.5; return [cx + Math.cos(g) * q, cy + Math.sin(g) * q]; });
const curva = (a, b, c, d, n = 30) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), u = 1 - t; return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]); });
/** Una esquina arriba a la izquierda, en un cuadro de lado 100. */
const ESQUINA = [[curva([14, 92], [2, 60], [8, 18], [40, 14]), 5], [curva([40, 14], [62, 11], [78, 22], [100, 12]), 4.5], [rizo(17, 80, 9, 1.1, 1.9, -1), 3.5], [curva([12, 58], [14, 34], [30, 26], [52, 26]), 3.5], [rizo(52, 34, 8, 1.2, -1.57, 1), 3], [rizo(27, 45, 7, 1.2, 3.4, 1), 3], [curva([30, 22], [44, 30], [58, 24], [74, 20]), 2.5], [rizo(86, 22, 5, 1, -1.8, 1), 2.4]];
/** Mitad derecha de un remate, desde el centro. */
const REMATE = [[curva([0, 26], [26, 30], [50, 4], [92, 14]), 4.5], [curva([92, 14], [126, 22], [150, 2], [200, 8]), 4], [rizo(66, 22, 8, 1.2, -1.3, 1), 3], [curva([30, 24], [54, 40], [84, 30], [112, 22]), 3], [rizo(118, 28, 7, 1.15, -1.9, 1), 2.8], [rizo(150, 16, 6, 1.1, -1.5, 1), 2.4]];
const dibujo = (trazos, k) => trazos.map(([p, g]) => `<path d="${pluma(p.map(([x, y]) => [x * k, y * k]), g * k)}"/>`).join('');

const mezclar = (c, otro, q) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - q) + parseInt(otro.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('');
const madera = (c) => [c, mezclar(c, '#000000', 0.6), [1, 3, 5].map((i) => (parseInt(mezclar(c, '#000000', 0.82).slice(i, i + 2), 16) / 255).toFixed(3))];

export function adornoSVG(e) {
  const w = Math.round(e.ancho), h = Math.round(e.alto), c = e.color.slice(0, 7), a = e.color.length > 7 ? parseInt(e.color.slice(7), 16) / 255 : 1;
  const linea = (d, g = 2, o = 1, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${g}" opacity="${o}" ${extra}/>`;
  const caja = (x, y, an, al, r, g, o, relleno = 'none') => `<rect x="${x}" y="${y}" width="${an}" height="${al}" rx="${r}" fill="${relleno}" stroke="${c}" stroke-width="${g}" opacity="${o}"/>`;
  let d = '';
  if (e.figura === 'maletin') {
    const t = Math.min(110, h * 0.15), m = w / 2, r = 34, asa = Math.min(150, w * 0.16);
    d = `<defs><linearGradient id="v" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".16"/><stop offset=".3" stop-color="${c}" stop-opacity=".03"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient><mask id="k"><rect width="${w}" height="${h}" fill="url(#b)"/></mask></defs>
    <g mask="url(#k)">${caja(4, t, w - 8, h - t - 4, r, 3, 0.75, 'url(#v)')}${caja(18, t + 14, w - 36, h - t - 32, r - 10, 1.5, 0.45)}
    ${linea(`M${m - asa} ${t - 4}V${t * 0.5}Q${m - asa} ${t * 0.32} ${m - asa + 34} ${t * 0.28}Q${m} ${t * 0.02} ${m + asa - 34} ${t * 0.28}Q${m + asa} ${t * 0.32} ${m + asa} ${t * 0.5}V${t - 4}`, 3, 0.7)}${linea(`M${m - asa + 16} ${t - 4}V${t * 0.58}Q${m - asa + 18} ${t * 0.46} ${m - asa + 44} ${t * 0.42}Q${m} ${t * 0.2} ${m + asa - 44} ${t * 0.42}Q${m + asa - 18} ${t * 0.46} ${m + asa - 16} ${t * 0.58}V${t - 4}`, 1.5, 0.45)}
    ${[m - asa, m + asa].map((x) => caja(x - 44, t - 10, 88, 10, 2, 1.5, 0.8, `${c}33`)).join('')}${[w * 0.18, w * 0.82].map((x) => caja(x - 50, t - 8, 100, 8, 2, 1.5, 0.7, `${c}33`) + caja(x - 18, t - 16, 36, 34, 3, 1.5, 0.6)).join('')}
    ${linea(`M4 ${t + 120}h14M4 ${t + 150}h14M${w - 18} ${t + 120}h14M${w - 18} ${t + 150}h14`, 2, 0.6)}</g>`;
  } else if (e.figura === 'escaneo') {
    const x = [0.028, 0.09, 0.105, 0.185, 0.812, 0.91, 0.966].map((f) => Math.round(w * f));
    d = `<defs><pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${c}" opacity=".3"/></pattern><radialGradient id="q"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="n"><rect x="${w * 0.12}" y="${-h * 0.1}" width="${w * 0.76}" height="${h * 1.2}" fill="url(#q)"/></mask></defs><rect width="${w}" height="${h}" fill="url(#p)" mask="url(#n)"/>
    ${x.map((v, i) => linea(`M${v} 0V${h}`, i % 3 ? 1 : 1.5, i % 2 ? 0.16 : 0.3, i % 2 ? 'stroke-dasharray="3 9"' : `stroke-dasharray="${h * 0.32} 26 ${h * 0.12} 14"`)).join('')}`;
  } else if (e.figura === 'esquinas') {
    const l = Math.min(26, w / 5, h / 3);
    d = `${linea(`M0 1H${w}M0 ${h - 1}H${w}`, 1, 0.35)}${linea(`M1 ${l}V1H${l}M${w - l} 1H${w - 1}V${l}M${w - 1} ${h - l}V${h - 1}H${w - l}M${l} ${h - 1}H1V${h - l}`, 2, 0.95)}`;
  } else if (e.figura === 'regla') {
    const y = h / 2, r = Math.min(9, h / 2 - 1);
    d = `<defs><linearGradient id="g"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><rect x="${r * 2 + 8}" y="${y - 1}" width="${Math.max(0, w - r * 2 - 8)}" height="2" fill="url(#g)"/>${linea(`M${r + 1} ${y - r}L${r * 2 + 1} ${y}L${r + 1} ${y + r}L1 ${y}Z`, 2)}<rect x="${r - 2}" y="${y - 3}" width="6" height="6" transform="rotate(45 ${r + 1} ${y})" fill="${c}"/>`;
  } else if (e.figura === 'filigrana') {
    const k = Math.min(w * 0.16, h * 0.3) / 100, q = dibujo(ESQUINA, k);
    d = `<g fill="${c}">${[[1, 1, 0, 0], [-1, 1, w, 0], [1, -1, 0, h], [-1, -1, w, h]].map(([sx, sy, x, y]) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${q}</g>`).join('')}</g>`;
  } else if (e.figura === 'corona' || e.figura === 'pie') {
    const k = Math.min(w / 408, h / 46), q = dibujo(REMATE, k), y = e.figura === 'pie' ? h : 0, s = e.figura === 'pie' ? -1 : 1;
    d = `<g fill="${c}" transform="translate(${w / 2} ${y}) scale(1 ${s})"><g>${q}</g><g transform="scale(-1 1)">${q}</g><path d="M0 ${18 * k}L${6 * k} ${29 * k}L0 ${44 * k}L${-6 * k} ${29 * k}Z"/></g>`;
  } else if (e.figura === 'divisor') {
    const v = h > w;
    d = `<defs><linearGradient id="d" ${v ? 'x2="0" y2="1"' : ''}><stop stop-color="${c}" stop-opacity="0"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#d)"/>`;
  } else if (e.figura === 'rombo') {
    const m = h / 2, k = w / 40, q = dibujo([[curva([12, -8], [20, -30], [34, -34], [22, -58]), 4], [rizo(24, -30, 5, 1, 0, 1), 2.4]], k);
    d = `<g transform="translate(0 ${m})"><g fill="${c}">${q}<g transform="scale(1 -1)">${q}</g></g><path d="M0 0L${15 * k} ${-13 * k}L${30 * k} 0L${15 * k} ${13 * k}Z" fill="none" stroke="${c}" stroke-width="${2.6 * k}"/><path d="M${9 * k} 0L${15 * k} ${-5 * k}L${21 * k} 0L${15 * k} ${5 * k}Z" fill="${c}"/></g>`;
  } else if (e.figura === 'fina') {
    const l = Math.min(22, w / 6, h / 4);
    d = `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${c}" stroke-width="1.5" opacity=".45"/>${[[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].map(([x, y, i, j]) => `<path transform="translate(${x} ${y}) scale(${i} ${j})" d="M0 0H${l}L0 ${l}Z" fill="${c}" opacity=".55"/>`).join('')}`;
  } else if (e.figura === 'pincelada') d = trazoPincel(w, h, c);
  else if (e.figura === 'enso') d = circuloTinta(w, h, c);
  else if (e.figura === 'tablon') {
    const g = Math.max(14, Math.min(w, h) * 0.026), pico = g * 1.6;
    d = tablas(w, h, madera(c), Math.max(4, Math.round(w / 230)), true) + `<radialGradient id="z" r=".8"><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".6"/></radialGradient><rect width="${w}" height="${h}" fill="url(#z)"/><rect x="${g / 2}" y="${g / 2}" width="${w - g}" height="${h - g}" fill="none" stroke="#35271a" stroke-width="${g}"/><rect x="${g}" y="${g}" width="${w - g * 2}" height="${h - g * 2}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="3"/><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="#7a5f38" stroke-width="3"/>`;
    const laton = (x, y, i, j) => `<path transform="translate(${x} ${y}) scale(${i} ${j})" d="M0 0H${pico * 2}L${pico * 1.5} ${g}H${g}V${pico * 1.5}L0 ${pico * 2}Z" fill="#a98a52" stroke="#3c2d16" stroke-width="2"/>`;
    d += laton(0, 0, 1, 1) + laton(w, 0, -1, 1) + laton(0, h, 1, -1) + laton(w, h, -1, -1);
    for (let i = 1; i < 4; i++) for (const [y, j] of [[0, 1], [h, -1]]) d += `<path transform="translate(${(w * i) / 4} ${y}) scale(1 ${j})" d="M${-pico} 0H${pico}L0 ${g * 1.15}Z" fill="#a98a52" stroke="#3c2d16" stroke-width="2"/>`;
  } else if (e.figura === 'mesa') {
    d = tablas(w, h, madera(c), Math.max(4, Math.round(h / 150)), false) + `<radialGradient id="z" cx=".3" cy=".12" r=".95"><stop stop-color="#ffcf8a" stop-opacity=".42"/><stop offset=".35" stop-color="#7a4a20" stop-opacity=".05"/><stop offset="1" stop-color="#050302" stop-opacity=".9"/></radialGradient><rect width="${w}" height="${h}" fill="url(#z)"/>`;
  } else if (e.figura === 'papel') {
    d = hoja(w, h, c, 6);
    for (let y = h * 0.45; y < h * 0.95; y += Math.max(30, h * 0.075)) d += `<path stroke="#3a2c18" stroke-opacity=".28" stroke-width="1.5" d="M${w * 0.05} ${y}H${w * 0.95}"/>`;
  } else if (e.figura === 'cinta') {
    const k = Math.max(10, h * 0.34);
    d = `<defs><pattern id="r" width="${k * 2}" height="${k}" patternUnits="userSpaceOnUse">${[[k, -k / 2], [0, 0], [k * 2, 0], [k, k / 2], [0, k], [k * 2, k], [k, k * 1.5]].map(([x, y]) => [0.97, 0.68, 0.38].map((q) => `<circle cx="${x}" cy="${y}" r="${k * q}" fill="${c}" stroke="${mezclar(c, '#ffffff', 0.55)}" stroke-width="${k * 0.07}"/>`).join('')).join('')}</pattern></defs><rect width="${w}" height="${h}" fill="${c}"/><rect width="${w}" height="${h}" fill="url(#r)" opacity=".75"/><path stroke="#c3a566" stroke-width="4" d="M0 2H${w}M0 ${h - 2}H${w}"/>`;
  } else if (e.figura === 'carpeta') {
    d = `<path fill="#000" opacity=".35" d="M10 ${h * 0.09}H${w - 2}V${h}H12Z"/><path fill="${mezclar(c, '#000000', 0.16)}" d="M2 ${h * 0.05}H${w * 0.4}L${w * 0.47} 2H${w * 0.86}L${w * 0.92} ${h * 0.05}H${w - 8}V${h - 10}H2Z"/><path fill="${c}" d="M2 ${h * 0.09}H${w - 8}V${h - 10}H2Z"/><path fill="none" stroke="${mezclar(c, '#000000', 0.5)}" stroke-width="2" d="M14 ${h * 0.13}H${w - 20}V${h - 22}H14Z" opacity=".5"/>`;
  } else if (e.figura === 'nota') {
    d = `<path fill="#000" opacity=".35" d="M8 8H${w}V${h}H8Z"/>` + hoja(w - 6, h - 6, c, 1.5, 9) + `<rect x="3" y="3" width="${w - 12}" height="${h * 0.25}" fill="${mezclar(c, '#2f7a4c', 0.45)}" opacity=".85"/>`;
    for (let y = h * 0.4; y < h * 0.93; y += h * 0.095) d += `<path stroke="#6e7f8c" stroke-opacity=".35" d="M12 ${y}H${w - 18}"/>`;
  } else if (e.figura === 'foto') {
    d = `<defs><linearGradient id="i" x2=".4" y2="1"><stop stop-color="#5a6a6c"/><stop offset="1" stop-color="#1b2224"/></linearGradient></defs><path fill="#000" opacity=".35" d="M8 8H${w}V${h}H8Z"/>` + hoja(w - 6, h - 6, c, 1, 3) + `<rect x="${w * 0.065}" y="${w * 0.065}" width="${w * 0.84}" height="${h * 0.66}" fill="url(#i)"/>`;
  } else if (e.figura === 'placa') {
    d = `<defs><pattern id="r" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="14" fill="${c}"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#r)" opacity=".55"/>`;
  } else {
    d = `<defs><radialGradient id="s" cx=".5" cy=".5" r=".72"><stop offset=".35" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/>`;
  }
  // Los degradados necesitan nombres únicos cuando hay varios adornos en la misma página.
  const n = `${e.figura}${w}x${h}${c.slice(1)}`;
  d = d.replace(/id="(\w)"/g, `id="$1${n}"`).replace(/url\(#(\w)\)/g, `url(#$1${n})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" opacity="${a}">${d}</svg>`;
}

/** Piezas de una barra de secciones con iconos (tipo «expediente») o en carrusel. */
export const teclasSeccion = (e, dentro) => [e.teclaAntes || (dentro ? 'Z' : 'Q'), e.teclaDespues || (dentro ? 'C' : 'E')];
export function disenoPestanas(e, secciones, dentro = false) {
  const n = secciones.length, piezas = [], [atras, sigue] = teclasSeccion(e, dentro);
  if (e.aspecto === 'vecinas') {
    // Nombre de la sección en el centro y, a los lados, a cuál llevas con cada tecla.
    const tecla = e.tamano * 0.95, titulo = { tipo: 'titulo', x: e.ancho * 0.3, y: 0, ancho: e.ancho * 0.4, alto: e.alto * 0.72 };
    if (e.centrado) {
      const an = e.ancho * 0.28;
      for (const [paso, t, x] of [[-1, atras, 0], [1, sigue, e.ancho - an]]) piezas.push({ tipo: 'paso', paso, texto: t, tecla: true, x: x + an / 2 - tecla / 2, y: 2, ancho: tecla, alto: tecla }, { tipo: 'vecina', paso, x, y: tecla + 4, ancho: an, alto: e.tamano * 1.1, alinea: 1 });
    } else {
      const an = e.ancho * 0.26;
      piezas.push({ tipo: 'paso', paso: -1, texto: atras, tecla: true, x: 0, y: 0, ancho: tecla, alto: tecla }, { tipo: 'vecina', paso: -1, x: tecla + 14, y: 0, ancho: an, alto: tecla, alinea: 0 },
        { tipo: 'paso', paso: 1, texto: sigue, tecla: true, x: e.ancho - tecla, y: 0, ancho: tecla, alto: tecla }, { tipo: 'vecina', paso: 1, x: e.ancho - tecla - 14 - an, y: 0, ancho: an, alto: tecla, alinea: 2 });
    }
    piezas.push(titulo);
    secciones.forEach((s, i) => piezas.push({ tipo: 'punto', seccion: s, x: e.ancho / 2 - (n * 18 - 11) / 2 + i * 18, y: e.alto * 0.84, ancho: 7, alto: 7 }));
    return piezas;
  }
  if (e.aspecto === 'carrusel') {
    const lado = e.alto * 0.62;
    piezas.push({ tipo: 'paso', paso: -1, texto: '‹', x: 0, y: 0, ancho: lado, alto: lado }, { tipo: 'titulo', x: lado, y: 0, ancho: e.ancho - lado * 2, alto: lado }, { tipo: 'paso', paso: 1, texto: '›', x: e.ancho - lado, y: 0, ancho: lado, alto: lado });
    secciones.forEach((s, i) => piezas.push({ tipo: 'punto', seccion: s, x: e.ancho / 2 - (n * 22 - 12) / 2 + i * 22, y: e.alto * 0.8, ancho: 10, alto: 10 }));
  } else {
    const lado = Math.min(e.alto * 0.62, (e.ancho / (n + 2)) * 0.7), paso = lado * 1.4, tecla = lado * 0.5, x0 = e.ancho / 2 - (n * paso - (paso - lado)) / 2;
    piezas.push({ tipo: 'paso', paso: -1, texto: atras, tecla: true, x: 0, y: (lado - tecla) / 2, ancho: tecla, alto: tecla }, { tipo: 'paso', paso: 1, texto: sigue, tecla: true, x: e.ancho - tecla, y: (lado - tecla) / 2, ancho: tecla, alto: tecla });
    secciones.forEach((s, i) => piezas.push({ tipo: 'icono', seccion: s, x: x0 + i * paso, y: 0, ancho: lado, alto: lado }));
    piezas.push({ tipo: 'titulo', sigue: true, x: x0 + lado / 2 - 150, y: lado + 2, ancho: 300, alto: e.alto - lado - 2 });
  }
  return piezas;
}
