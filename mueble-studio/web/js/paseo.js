// Paseo a pie por una casa o un castillo: mirar arrastrando, andar con W A S D o las flechas. Sube escaleras y no atraviesa muros.
import * as THREE from 'three';

const ESPERA = 600, OJOS = 1.62, PASO = .5, CUERPO = .28, V = 2.6, V3 = THREE.Vector3, ABAJO = new V3(0, -1, 0);
const TECLAS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], d: [1, 0], arrowleft: [-1, 0], arrowright: [1, 0] };
export class Paseo {
  /** s: { canvas, camera, meshes(): mallas con las que se choca, draw(), end() }. paso: escalón que se sube; limite: hasta dónde se puede ir, [x, y]. */
  constructor(s) {
    this.s = s; this.on = false; this.keys = new Set(); this.ray = new THREE.Raycaster(); this.ray.layers.enableAll(); this.pie = new V3(); this.yaw = this.pitch = 0; this.vy = 0;
    const c = s.canvas; let last = null, toque = null; const stop = e => { if (this.on) { e.stopImmediatePropagation(); e.preventDefault(); } return this.on; };
    c.parentElement.addEventListener('pointerdown', e => { if (e.target !== c || !stop(e)) return; last = [e.clientX, e.clientY]; toque = [...last]; c.setPointerCapture(e.pointerId); }, true);
    c.addEventListener('pointermove', e => { if (!stop(e) || !last) return; this.yaw -= (e.clientX - last[0]) * .0042; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - (e.clientY - last[1]) * .0042)); last = [e.clientX, e.clientY]; this.look(); }, true);
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (this.on && toque && t === 'pointerup' && Math.hypot(e.clientX - toque[0], e.clientY - toque[1]) < 5) this.toca(); last = toque = null; }); // un toque sin arrastrar también abre
    c.addEventListener('wheel', e => { stop(e); }, { capture: true, passive: false });
    addEventListener('keydown', e => { if (!this.on || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'escape') { e.stopImmediatePropagation(); return this.stop(); } if (k === 'e') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.aprieta(); return; } if (!TECLAS[k]) return; e.preventDefault(); e.stopImmediatePropagation(); this.keys.add(k); this.go(); }, true);
    addEventListener('keyup', e => { const k = e.key.toLowerCase(); this.keys.delete(k); if (k === 'e') this.deja(); }); addEventListener('blur', () => { this.keys.clear(); this.deja(); });
  }
  /** Mantener E llena el círculo; al soltar o dejar de apuntar, se cancela. Las luces van al instante. */
  aprieta() {
    const q = this.s.apunta?.(); if (!q) return; if (q.luz) { q.hacer(); return this.mira(); } this.dando = { clave: q.clave, t: performance.now(), k: 0 };
    const f = now => { if (!this.on || !this.dando) return; const a = this.s.apunta(); if (a?.clave !== this.dando.clave) return this.deja(); const k = this.dando.k = Math.min(1, this.dando.k + Math.min(150, Math.max(0, now - this.dando.t)) / ESPERA); this.dando.t = now; if (k >= 1) { this.dando = null; a.hacer(); return this.mira(); } this.s.avisa?.(a, k); requestAnimationFrame(f); }; requestAnimationFrame(f);
  }
  deja() { if (this.dando) { this.dando = null; this.mira(); } }
  /** Un toque sobre la perilla, sin teclado: también espera. */
  toca() { this.aprieta(); }
  mira() { if (this.on) this.s.avisa?.(this.s.apunta?.() || null, 0); }
  /** Entra en un punto (x, y, altura del suelo) mirando hacia `rumbo`, en radianes desde el norte. */
  start(x, y, z, rumbo = 0, { paso = PASO, limite = null } = {}) { this.on = true; this.paso = paso; this.limite = limite; this.pie.set(x, z, -y); this.yaw = rumbo; this.pitch = -.05; this.vy = 0; this.list = this.s.meshes(); this.fall(9); this.look(); }
  stop() { if (!this.on) return; this.on = false; this.dando = null; this.keys.clear(); cancelAnimationFrame(this.frame); this.frame = 0; this.s.end(); }
  look() { const c = this.s.camera; c.position.copy(this.pie); c.position.y += OJOS; c.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); c.updateMatrixWorld(); if (!this.dando && !this.turno) this.turno = setTimeout(() => { this.turno = 0; if (!this.dando) this.mira(); }, 60); this.s.draw(); }
  hit(from, dir, far, L = this.list) { const r = this.ray; r.set(from, dir); r.near = 0; r.far = far; const q = L.filter(m => { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); const b = this.ball ||= new THREE.Sphere(); b.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld); return b.center.distanceTo(from) < b.radius + far; }); return r.intersectObjects(q, false)[0] || null; }
  /** Altura del suelo bajo los pies: hasta un escalón por encima. */
  suelo(p, far) { const h = this.hit(new V3(p.x, p.y + this.paso, p.z), ABAJO, this.paso + far); return h ? h.point.y : p.y + this.paso - far < 0 ? 0 : null; }
  libre(p, dir) { // tres alturas y tres carriles: ni rodillas, ni hombros, ni cabeza
    const lado = new V3(-dir.z, 0, dir.x); for (const h of [this.paso + .06, 1.1, 1.7]) for (const k of [-1, 0, 1]) if (this.hit(new V3(p.x, p.y + h, p.z).addScaledVector(lado, k * CUERPO * .75), dir, CUERPO + .04)) return false; return true;
  }
  fall(dt) { const y = this.suelo(this.pie, 30); if (y === null) { this.pie.y = Math.max(0, this.pie.y); return false; } if (y >= this.pie.y - .02) { const sube = y - this.pie.y; this.pie.y = y; this.vy = 0; return Math.abs(sube) > .001; } this.vy += 9.8 * dt; this.pie.y = Math.max(y, this.pie.y - Math.max(this.vy * dt, .02)); return this.pie.y > y; }
  /** Avanza un tiempo dt; dice si algo ha cambiado. */
  step(dt) {
    let a = 0, b = 0; for (const k of this.keys) { a += TECLAS[k][0]; b += TECLAS[k][1]; } let moved = false;
    if (a || b) {
      const l = Math.hypot(a, b), s = Math.sin(this.yaw), c = Math.cos(this.yaw), d = new V3((-s * b + c * a) / l, 0, (-c * b - s * a) / l), n = Math.ceil(V * dt / .12);
      for (let i = 0; i < n; i++) for (const q of [d, new V3(d.x, 0, 0), new V3(0, 0, d.z)]) { const m = q.length(); if (m < .15) continue; const u = q.clone().divideScalar(m); if (!this.libre(this.pie, u)) continue; this.pie.addScaledVector(u, V * dt / n * m); moved = true; break; } // resbala junto al muro
      if (this.limite) { const [x, y] = this.limite; this.pie.x = Math.max(-x, Math.min(x, this.pie.x)); this.pie.z = Math.max(-y, Math.min(y, this.pie.z)); }
    }
    return this.fall(dt) || moved;
  }
  go() { if (this.frame) return; let t = performance.now(); const f = now => { this.frame = 0; if (!this.on) return; const dt = Math.min(.06, (now - t) / 1000); t = now; const m = this.step(dt); if (m) this.look(); if (m || this.keys.size) this.frame = requestAnimationFrame(f); }; this.frame = requestAnimationFrame(f); }
}
