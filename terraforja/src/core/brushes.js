import { clamp, lerp, smoothstep } from './noise.js';
import { RELIEFS, reliefAt } from './relief.js';

export const SCULPT_TOOLS = [
  { id: 'raise', name: 'Elevar', hint: 'Sube el terreno. Con Mayús lo baja.' },
  { id: 'dig', name: 'Hundir', hint: 'Excava huecos, cauces y zanjas. Con Mayús eleva.' },
  { id: 'lake', name: 'Lago', hint: 'Un clic excava un lago con su orilla y lo llena de agua.' },
  { id: 'smooth', name: 'Suavizar', hint: 'Quita picos y escalones.' },
  { id: 'flatten', name: 'Aplanar', hint: 'Iguala todo a la altura donde empiezas el trazo.' },
  { id: 'level', name: 'Altura fija', hint: 'Lleva el terreno a la altura exacta que indiques.' },
  { id: 'noise', name: 'Rugosidad', hint: 'Añade irregularidad natural.' },
  { id: 'terrace', name: 'Terrazas', hint: 'Crea escalones, como cultivos o estratos.' },
  { id: 'cliff', name: 'Acantilado', hint: 'Exagera los desniveles hasta volverlos pared.' },
  { id: 'erode', name: 'Desgaste', hint: 'Derrumba las pendientes fuertes hacia abajo.' },
  { id: 'stamp', name: 'Sello', hint: 'Un clic estampa una forma completa.' },
];

export const STAMPS = [
  { id: 'mountain', name: 'Montaña' }, { id: 'volcano', name: 'Volcán' }, { id: 'crater', name: 'Cráter' },
  { id: 'mesa', name: 'Meseta' }, { id: 'dune', name: 'Duna' }, { id: 'pit', name: 'Hoyo' },
  { id: 'montana_cascadas', name: 'Muralla' }, { id: 'montana_nevada', name: 'Muralla alta' },
];

// Perfil de cada sello en [-1, 1]; (u, v) va de -1 a 1 y n es ruido.
export function stampShape(id, u, v, noise) {
  const d = Math.hypot(u, v);
  if (d >= 1) return 0;
  const own = RELIEFS.get(id);
  if (own) return Math.max(0, reliefAt(own, u, v)) / own.max;
  const edge = 1 - smoothstep(0.75, 1, d);
  switch (id) {
    case 'mountain': return Math.pow(1 - d, 1.4) * (0.75 + 0.6 * noise.ridged(u * 1.8 + 5, v * 1.8, 4)) * edge;
    case 'volcano': return (d < 0.22 ? lerp(0.55, 0.92, smoothstep(0.05, 0.22, d)) : 0.92 * Math.pow((1 - d) / 0.78, 1.7)) * (0.95 + 0.1 * noise.fbm(u * 4, v * 4, 3));
    case 'crater': return d < 0.62 ? lerp(-0.55, 0.35, smoothstep(0.25, 0.62, d)) : 0.35 * (1 - smoothstep(0.62, 1, d));
    case 'mesa': return (1 - smoothstep(0.62 + 0.08 * noise.fbm(u * 3, v * 3, 3), 0.85, d)) * (1 + 0.04 * noise.fbm(u * 6, v * 6, 3));
    case 'dune': { const s = u + 0.35 * v * v; return (s < 0.15 ? smoothstep(-0.95, 0.15, s) : 1 - smoothstep(0.15, 0.5, s)) * (1 - smoothstep(0.45, 1, Math.abs(v))) * edge; }
    case 'pit': return -(1 - smoothstep(0.35, 0.95, d));
    default: return 0;
  }
}

// Excava un lago con orilla y devuelve la altura del agua y el rectángulo tocado.
export function carveLake(t, { x, z, radius, depth, noise }) {
  let level = Infinity;
  for (let a = 0; a < 64; a++) level = Math.min(level, t.heightAt(x + Math.cos((a / 64) * Math.PI * 2) * radius * 0.8, z + Math.sin((a / 64) * Math.PI * 2) * radius * 0.8));
  level -= 0.3;
  const r = brushRect(t, x, z, radius);
  if (r.x1 < r.x0 || r.z1 < r.z0) return null;
  for (let j = r.z0; j <= r.z1; j++) for (let i = r.x0; i <= r.x1; i++) {
    const dx = t.toWorld(i) - x, dz = t.toWorld(j) - z, d = Math.hypot(dx, dz) / radius, k = j * t.res + i;
    if (d >= 1) continue;
    const e = d + noise.fbm((dx / radius) * 2, (dz / radius) * 2, 3) * 0.12, bed = level + 0.4 - (depth + 0.4) * (1 - smoothstep(0.25, 0.72, e));
    t.heights[k] = lerp(bed, t.heights[k], smoothstep(0.76, 1, d));
    t.paint(k, 3, (1 - smoothstep(0.76, 0.86, d)) * 0.95);
    if (d < 0.8) t.grass[k] = 0;
  }
  return { rect: r, level };
}

function brushRect(t, x, z, radius) {
  const n = t.res - 1; // si el pincel cae fuera, el rectángulo sale vacío (x1 < x0)
  return {
    x0: Math.max(0, Math.ceil(t.toGrid(x - radius))), x1: Math.min(n, Math.floor(t.toGrid(x + radius))),
    z0: Math.max(0, Math.ceil(t.toGrid(z - radius))), z1: Math.min(n, Math.floor(t.toGrid(z + radius))),
  };
}

export function falloff(d, softness) {
  const hard = 1 - clamp(softness, 0.02, 1);
  return 1 - smoothstep(hard, 1, d);
}

// Aplica un paso de pincel. Devuelve el rectángulo modificado o null.
export function applyBrush(t, b, dt) {
  const { x, z, radius, strength, softness = 0.8, tool, invert } = b;
  const r = brushRect(t, x, z, radius);
  if (r.x1 < r.x0 || r.z1 < r.z0) return null;
  const n = t.res, h = t.heights, sign = invert ? -1 : 1;
  const speed = strength * (2 + radius * 0.6) * dt;
  const blend = clamp(strength * dt * 8, 0, 1);

  // Los filtros leen de una copia para no arrastrar cambios dentro del mismo paso.
  let src = null;
  const pad = { x0: Math.max(0, r.x0 - 1), z0: Math.max(0, r.z0 - 1), x1: Math.min(n - 1, r.x1 + 1), z1: Math.min(n - 1, r.z1 + 1) };
  const pw = pad.x1 - pad.x0 + 1;
  if (tool === 'smooth' || tool === 'cliff' || tool === 'erode') {
    src = new Float32Array(pw * (pad.z1 - pad.z0 + 1));
    for (let j = pad.z0; j <= pad.z1; j++) src.set(h.subarray(j * n + pad.x0, j * n + pad.x1 + 1), (j - pad.z0) * pw);
  }
  const S = (i, j) => src[(clamp(j, pad.z0, pad.z1) - pad.z0) * pw + clamp(i, pad.x0, pad.x1) - pad.x0];

  let mean = 0;
  if (tool === 'cliff') {
    let c = 0;
    for (let j = r.z0; j <= r.z1; j++) for (let i = r.x0; i <= r.x1; i++) { mean += h[j * n + i]; c++; }
    mean /= c;
  }

  for (let j = r.z0; j <= r.z1; j++) {
    const dz = t.toWorld(j) - z;
    for (let i = r.x0; i <= r.x1; i++) {
      const dx = t.toWorld(i) - x, d = Math.hypot(dx, dz) / radius;
      if (d >= 1) continue;
      const k = j * n + i;
      if (tool === 'stamp') { h[k] += stampShape(b.stamp, rot(dx, dz, b.angle, 0) / radius, rot(dx, dz, b.angle, 1) / radius, b.noise) * b.stampHeight * sign; continue; }
      const f = falloff(d, softness);
      if (f <= 0) continue;
      switch (tool) {
        case 'raise': h[k] += speed * f * sign; break;
        case 'dig': h[k] -= speed * f * sign; break;
        case 'flatten': case 'level': h[k] = lerp(h[k], b.target, f * blend); break;
        case 'smooth': {
          const avg = (S(i - 1, j) + S(i + 1, j) + S(i, j - 1) + S(i, j + 1) + (S(i - 1, j - 1) + S(i + 1, j - 1) + S(i - 1, j + 1) + S(i + 1, j + 1)) * 0.5) / 6;
          h[k] = lerp(h[k], avg, f * clamp(blend * 3, 0, 1)); break;
        }
        case 'noise': { const s = 5 / Math.max(4, radius * 0.6); h[k] += b.noise.fbm(t.toWorld(i) * s, t.toWorld(j) * s, 4) * speed * 1.2 * f * sign; break; }
        case 'terrace': { const s = b.step || 4, q = h[k] / s, fl = Math.floor(q), e = smoothstep(0.35, 0.65, q - fl); h[k] = lerp(h[k], (fl + e) * s, f * blend); break; }
        case 'cliff': { const v = S(i, j) - mean; h[k] += clamp(v, -1, 1) * speed * f * sign; break; }
        case 'erode': {
          const c = S(i, j); let sum = 0; const talus = t.cell * 0.55;
          for (const [a, q] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const e = S(i + a, j + q) - c; if (Math.abs(e) > talus) sum += (Math.abs(e) - talus) * Math.sign(e); }
          h[k] += sum * 0.2 * f * clamp(blend * 3, 0, 1); break;
        }
        case 'grass': { const c = t.grass[k], a = clamp(f * 1.6, 0, 1), g = invert ? 0 : 255 * b.density; // se llena entero al pasar una vez
          t.grass[k] = invert ? Math.floor(Math.min(c, 255 * (1 - a))) : Math.max(c, Math.min(255, Math.ceil(g * a))); break; }
        case 'paint': t.paint(k, b.layer, f * clamp(strength * dt * 10, 0, 1)); break;
      }
    }
  }
  return r;
}

function rot(dx, dz, a = 0, axis) { return axis ? dx * Math.sin(a) + dz * Math.cos(a) : dx * Math.cos(a) - dz * Math.sin(a); }
