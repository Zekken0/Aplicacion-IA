// Altura de la ola en un punto: la misma suma de olas que water_waves() en agua.glsl.
export function waveHeight(p, x, z, time) {
  let y = 0, size = 1;
  for (let n = 0; n < 6; n++) {
    const a = ((p.wave_direction + p.wave_spread * 90 * Math.sin(n * 2.4)) * Math.PI) / 180, k = (Math.PI * 2) / (p.wave_length * size);
    y += p.wave_height * 0.27 * size * Math.sin((Math.sin(a) * x - Math.cos(a) * z) * k - Math.sqrt(9.81 * k) * p.wave_speed * time + n * 1.7);
    size *= 0.64;
  }
  return y;
}
// Distancia de un punto a una línea quebrada [[x, y, z], ...] y altura en el punto más cercano.
export function nearLine(points, x, z) {
  let best = Infinity, y = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
    if (d < best) { best = d; y = a[1] + (b[1] - a[1]) * t; }
  }
  return { distance: best, y };
}
