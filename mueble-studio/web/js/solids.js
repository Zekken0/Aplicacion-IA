// Descripción neutra de la geometría. Cada mueble es una lista de sólidos agrupados por material;
// meshes.js los convierte en mallas para la vista y pipe.js en un script de bob.
// Metros, Z hacia arriba, el frente mira a -Y, origen en el centro de la huella y a ras de suelo.
//
//   { t:'box',  s:[x,y,z], r, at:[x,y,z], rot:[rx,ry,rz] }         caja centrada en `at`, canto r
//   { t:'loft', rings:[[x,y,z,semiAncho,semiFondo,p],...], n, at, rot }  piel entre secciones
// p es el exponente de la superelipse: 1 = elipse, 0.2 = casi un rectángulo.
// Las rotaciones van en grados sobre ejes fijos, en orden X, Y, Z.

/** Caja con la base en z0. */
export const box = (sx, sy, sz, x = 0, y = 0, z0 = 0, r = 0, rot = null) =>
  ({ t: 'box', s: [sx, sy, sz], r, at: [x, y, z0 + sz / 2], rot });

export const loft = (rings, n = 24, at = [0, 0, 0], rot = null) => ({ t: 'loft', rings, n, at, rot });

/** Cilindro o cono vertical. */
export const cyl = (r0, r1, h, x = 0, y = 0, z0 = 0, n = 24) =>
  loft([[x, y, z0, r0, r0, 1], [x, y, z0 + h, r1, r1, 1]], n);

/** Pata inclinada: los extremos quedan horizontales, así que apoya plana en el suelo. */
export const leg = (top, foot, rTop, rFoot, p = 1) =>
  loft([[...foot, rFoot, rFoot, p], [...top, rTop, rTop, p]], p < 1 ? 16 : 20);

/** Barra horizontal de sección redonda a lo largo de X. */
export const rodX = (len, r, x, y, z) =>
  loft([[0, 0, -len / 2, r, r, 1], [0, 0, len / 2, r, r, 1]], 16, [x, y, z], [0, 90, 0]);

export const rodZ = (len, r, x, y, z) => cyl(r, r, len, x, y, z - len / 2, 16);

/** Cojín: bordes redondeados y centro abombado. */
export function cushion(w, d, h, x = 0, y = 0, z0 = 0, crown = 0.25, rot = null) {
  const e = Math.min(h / 2, w / 3, d / 3), rings = [];
  const p = 0.32;
  rings.push([0, 0, -h / 2, w / 2 - e, d / 2 - e, p]);
  for (const a of [-60, -30, 0, 30, 60]) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    rings.push([0, 0, (h / 2) * s, w / 2 - e * (1 - c), d / 2 - e * (1 - c), p]);
  }
  rings.push([0, 0, h / 2, w / 2 - e, d / 2 - e, p]);
  if (crown > 0) {
    rings.push([0, 0, h / 2 + h * crown * 0.6, (w / 2 - e) * 0.66, (d / 2 - e) * 0.66, 0.45]);
    rings.push([0, 0, h / 2 + h * crown, (w / 2 - e) * 0.25, (d / 2 - e) * 0.25, 0.7]);
  }
  return loft(rings, 48, [x, y, z0 + h / 2], rot);
}

/** Tablero de contorno curvo con el canto suavizado. */
export function disc(w, d, h, z0, p = 1, x = 0, y = 0, r = 0.006) {
  const e = Math.min(r, h / 3);
  return loft([
    [x, y, z0, w / 2 - e, d / 2 - e, p], [x, y, z0 + e, w / 2, d / 2, p],
    [x, y, z0 + h - e, w / 2, d / 2, p], [x, y, z0 + h, w / 2 - e, d / 2 - e, p]], 64);
}

/** Gira y traslada sólidos alrededor del eje vertical (puertas, módulos). */
export function placed(solids, deg, x, y) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return solids.map(o => {
    const [ax, ay, az] = o.at, rot = o.rot || [0, 0, 0];
    return { ...o, at: [x + ax * c - ay * s, y + ax * s + ay * c, az], rot: [rot[0], rot[1], rot[2] + deg] };
  });
}

/** Barra a lo largo de Y (hacia el frente). */
export const rodY = (len, r, x, y, z) =>
  loft([[0, 0, -len / 2, r, r, 1], [0, 0, len / 2, r, r, 1]], 28, [x, y, z], [90, 0, 0]);

/** Pieza torneada a partir de pares [radio, altura]; `s` la aplasta en Y. Si el perfil vuelve a bajar, queda hueca. */
export const lathe = (pts, x = 0, y = 0, s = 1, n = 36) => loft(pts.map(([r, z]) => [x, y, z, r, r * s, 1]), n);

/** Cuenco de planta superelíptica con pared de grosor t. */
export const basin = (w, d, h, t, floor, x = 0, y = 0, z = 0, p = .5, foot = .8) => loft([
  [x, y, z, w / 2 * foot, d / 2 * foot, p], [x, y, z + h * .5, w / 2 * (foot + 1) / 2 * 1.04, d / 2 * (foot + 1) / 2 * 1.04, p], [x, y, z + h, w / 2, d / 2, p],
  [x, y, z + h, w / 2 - t, d / 2 - t, p], [x, y, z + floor + (h - floor) * .4, (w / 2 - t) * .93, (d / 2 - t) * .93, p], [x, y, z + floor, (w / 2 - t) * .78, (d / 2 - t) * .78, p]], 48);

/** Contorno [x, z] extruido en Y con el frente en y0. */
export const poly = (pts, depth, y0) => ({ t: 'poly', pts, depth, at: [0, y0 + depth, 0], rot: [90, 0, 0] });

/** Contorno [x, y] levantado en vertical. */
export const prism = (pts, h, at = [0, 0, 0]) => ({ t: 'poly', pts, depth: h, at, rot: null });

/** Marca un sólido para que lleve la imagen ajustada a su cara; ejes locales [u, v]. */
export const fit = (solid, axes = [0, 2]) => ({ ...solid, fit: axes });

/** Piel cerrada entre anillos de puntos explícitos [x, y, z], todos con la misma cantidad. */
export const skin = rings => ({ t: 'loft', skin: rings, rings: [], at: [0, 0, 0], rot: null });

export function ringPoints([x, y, z, w, d, p], n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n, c = Math.cos(a), s = Math.sin(a);
    const q = (v, k) => Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** k;
    out.push([x + w * q(c, p), y + d * q(s, p), z]);
  }
  return out;
}
