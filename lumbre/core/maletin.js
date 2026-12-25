// Colocación de objetos de varias casillas. juego.gd repite estas mismas reglas dentro de Godot.
export const medidas = (o, girado) => (girado ? [o.celdasAlto, o.celdasAncho] : [o.celdasAncho, o.celdasAlto]);

/** Coloca los objetos por orden en el primer hueco, girándolos si hace falta. Los que no caben se omiten. */
export function acomodar(objetos, columnas, filas) {
  const ocupada = Array.from({ length: filas }, () => Array(columnas).fill(false)), puestos = [];
  const cabe = (x, y, w, h) => { if (x + w > columnas || y + h > filas) return false; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (ocupada[j][i]) return false; return true; };
  const poner = (o) => {
    for (const girado of [false, true]) {
      const [w, h] = medidas(o, girado);
      for (let y = 0; y < filas; y++) for (let x = 0; x < columnas; x++) {
        if (!cabe(x, y, w, h)) continue;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) ocupada[j][i] = true;
        puestos.push({ objeto: o, x, y, ancho: w, alto: h, girado });
        return;
      }
    }
  };
  objetos.forEach(poner);
  return puestos;
}
