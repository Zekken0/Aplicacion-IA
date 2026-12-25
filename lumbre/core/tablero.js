// Tablero de casos: coloca las fichas como un árbol, de izquierda a derecha. tablero.gd repite estas reglas.
export const TARJETAS = { carpeta: [250, 320], nota: [220, 240], foto: [200, 236] };
const PASO_X = 330, PASO_Y = 270, EN_FILA = 4;

export const claseTarjeta = (f, nivel) => (nivel === 0 ? 'carpeta' : f.icono ? 'foto' : 'nota');
/** Giro pequeño y siempre igual para cada ficha, en grados. */
export const giroTarjeta = (id) => ([...id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7) % 9) - 4;

export function tenderTablero(fichas) {
  const ids = new Set(fichas.map((f) => f.id)), puestas = [], vistas = new Set();
  let fila = 0;
  const poner = (f, nivel) => {
    if (vistas.has(f.id)) return null;
    vistas.add(f.id);
    const hijas = fichas.filter((h) => h.enlace === f.id && !vistas.has(h.id)), sueltas = hijas.filter((h) => !fichas.some((x) => x.enlace === h.id));
    const alturas = hijas.filter((h) => !sueltas.includes(h)).map((h) => poner(h, nivel + 1)).filter((y) => y !== null);
    // Las que no tienen nada debajo van en fila, enhebradas una tras otra.
    sueltas.forEach((h, i) => {
      vistas.add(h.id);
      if (i % EN_FILA === 0) alturas.push(fila++ * PASO_Y);
      puestas.push({ ficha: h, clase: claseTarjeta(h, nivel + 1), x: (nivel + 1 + (i % EN_FILA)) * PASO_X, y: alturas.at(-1), desde: i % EN_FILA ? sueltas[i - 1].id : f.id });
    });
    const y = alturas.length ? (Math.min(...alturas) + Math.max(...alturas)) / 2 : fila++ * PASO_Y;
    puestas.push({ ficha: f, clase: claseTarjeta(f, nivel), x: nivel * PASO_X, y, desde: f.enlace });
    return y;
  };
  for (const f of fichas) if (!f.enlace || !ids.has(f.enlace) || f.enlace === f.id) poner(f, 0);
  for (const f of fichas) poner(f, 0); // Enlaces en círculo
  return puestas;
}
