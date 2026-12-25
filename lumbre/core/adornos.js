// Adornos de línea dibujados por Lumbre. Se exportan como imágenes.
export const FIGURAS = { maletin: 'Maletín de cristal', escaneo: 'Líneas de escáner', esquinas: 'Marco técnico', regla: 'Línea con rombo', placa: 'Placa rayada', humo: 'Sombra de bordes' };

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
export function disenoPestanas(e, secciones) {
  const n = secciones.length, piezas = [];
  if (e.aspecto === 'carrusel') {
    const lado = e.alto * 0.62;
    piezas.push({ tipo: 'paso', paso: -1, texto: '‹', x: 0, y: 0, ancho: lado, alto: lado }, { tipo: 'titulo', x: lado, y: 0, ancho: e.ancho - lado * 2, alto: lado }, { tipo: 'paso', paso: 1, texto: '›', x: e.ancho - lado, y: 0, ancho: lado, alto: lado });
    secciones.forEach((s, i) => piezas.push({ tipo: 'punto', seccion: s, x: e.ancho / 2 - (n * 22 - 12) / 2 + i * 22, y: e.alto * 0.8, ancho: 10, alto: 10 }));
  } else {
    const lado = Math.min(e.alto * 0.62, (e.ancho / (n + 2)) * 0.7), paso = lado * 1.4, tecla = lado * 0.5, x0 = e.ancho / 2 - (n * paso - (paso - lado)) / 2;
    piezas.push({ tipo: 'paso', paso: -1, texto: 'Q', tecla: true, x: 0, y: (lado - tecla) / 2, ancho: tecla, alto: tecla }, { tipo: 'paso', paso: 1, texto: 'E', tecla: true, x: e.ancho - tecla, y: (lado - tecla) / 2, ancho: tecla, alto: tecla });
    secciones.forEach((s, i) => piezas.push({ tipo: 'icono', seccion: s, x: x0 + i * paso, y: 0, ancho: lado, alto: lado }));
    piezas.push({ tipo: 'titulo', sigue: true, x: x0 + lado / 2 - 150, y: lado + 2, ancho: 300, alto: e.alto - lado - 2 });
  }
  return piezas;
}
