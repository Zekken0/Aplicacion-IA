// Adornos de línea dibujados por Lumbre. Se exportan como imágenes.
export const FIGURAS = { maletin: 'Maletín de cristal', escaneo: 'Líneas de escáner', esquinas: 'Marco técnico', regla: 'Línea con rombo', placa: 'Placa rayada', humo: 'Sombra de bordes', filigrana: 'Filigrana en las esquinas', corona: 'Filigrana de título', pie: 'Filigrana de pie', divisor: 'Línea que se desvanece', rombo: 'Flecha de rombo', fina: 'Marco fino' };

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
export function disenoPestanas(e, secciones, dentro = false) {
  const n = secciones.length, piezas = [], [atras, sigue] = dentro ? ['Z', 'C'] : ['Q', 'E'];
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
