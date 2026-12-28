const round = (v) => Math.round(v * 1e6) / 1e6 || 0;
// Giro de la luz para un sol a esa altura y dirección, en grados.
export function sunBasis(el, az) {
  const e = (el * Math.PI) / 180, a = (az * Math.PI) / 180, z = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)], h = Math.hypot(z[0], z[2]) || 1e-6, x = [z[2] / h, 0, -z[0] / h], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]].map(round);
}
