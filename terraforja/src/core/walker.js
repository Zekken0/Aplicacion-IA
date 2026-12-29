import { clamp } from './noise.js';

const EYES = 1.7, DEEP = 1.3; // a partir de esa profundidad se nada
// Movimiento a pie, nadando o sobre el agua. `world`: { ground(x, z), water(x, z) -> altura o null, limit }.
export class Walker {
  constructor(world) { this.world = world; this.p = [0, 0, 0]; this.vy = 0; this.onWater = false; this.state = 'pie'; this.time = 0; }
  // Coloca al jugador dentro del mapa, de pie o a flote.
  place(x, z) {
    const m = this.world.limit - 1; x = clamp(x, -m, m); z = clamp(z, -m, m);
    const g = this.world.ground(x, z), w = this.world.water(x, z); this.vy = 0;
    this.p = [x, w !== null && (this.onWater || w - g > DEEP) ? Math.max(g + EYES, w + (this.onWater ? EYES : 0.25)) : g + EYES, z]; return this.p;
  }
  // Devuelve { moving, splash }: splash es la fuerza del golpe en el agua, si lo hay.
  step(dt, { forward = 0, side = 0, up = false, down = false, fast = false, yaw = 0, pitch = 0 }) {
    const p = this.p, m = this.world.limit - 1, before = [...p]; this.time += dt;
    let g = this.world.ground(p[0], p[2]), w = this.world.water(p[0], p[2]);
    const swim = !this.onWater && w !== null && w - g > DEEP && p[1] - EYES < w - 1, l = Math.hypot(forward, side) || 1, sin = Math.sin(yaw), cos = Math.cos(yaw), under = swim && p[1] < w - 0.2;
    const speed = (swim ? 3 : 5) * (fast ? 1.9 : 1) * dt, dive = swim && (under || Math.abs(pitch) > 0.45) ? Math.cos(pitch) : 1;
    p[0] = clamp(p[0] + ((-sin * forward * dive + cos * side) / l) * speed, -m, m); p[2] = clamp(p[2] + ((-cos * forward * dive - sin * side) / l) * speed, -m, m);
    if (this.world.solid) { const q = this.world.solid(p[0], p[2], p[1] - EYES); p[0] = clamp(q[0], -m, m); p[2] = clamp(q[1], -m, m); }
    const wasAbove = w !== null && before[1] - EYES >= w - 0.3; g = this.world.ground(p[0], p[2]); w = this.world.water(p[0], p[2]);
    let splash = 0;
    if (swim && w !== null) {
      this.state = 'nadando'; let v = dive < 1 || under ? Math.sin(pitch) * (forward / l) * speed : 0;
      if (up) v += 2.6 * dt; if (down) v -= 2.6 * dt;
      // Sin hacer nada se flota en la superficie; ya sumergido, se queda donde está.
      if (!v && !under) v = (w + 0.25 - p[1]) * Math.min(1, dt * 5);
      this.vy *= Math.exp(-dt * 3); p[1] = clamp(p[1] + v + this.vy * dt, Math.min(g + 0.4, w), Math.max(w + 0.35, g + 0.4));
      if (w - g <= DEEP) p[1] = Math.max(p[1], g + EYES);
      if (!under && (forward || side) && this.time > 0.4) { splash = 0.045; this.time = 0; }
    } else {
      const floor = (this.onWater && w !== null ? Math.max(g, w + 0.03) : g) + EYES; this.state = this.onWater && w !== null && w > g ? 'sobre el agua' : 'pie';
      this.vy -= 20 * dt; p[1] += this.vy * dt;
      if (!this.onWater && w !== null && w - g > DEEP && p[1] - EYES < w - 0.6 && wasAbove && this.vy < -1) splash = clamp(-this.vy * 0.05, 0.12, 0.8);
      // Al salir del agua o subir un escalón, la cámara acompaña sin saltar.
      if (p[1] <= floor + 0.02) { p[1] = floor - p[1] > 0.3 ? p[1] + (floor - p[1]) * Math.min(1, dt * 12) : floor; this.vy = up ? 7 : 0; }
      if (this.state === 'sobre el agua' && (forward || side) && this.time > 0.45) { splash = 0.05; this.time = 0; }
    }
    return { moving: before.some((v, i) => Math.abs(v - p[i]) > 1e-4) || w !== null, splash };
  }
}
