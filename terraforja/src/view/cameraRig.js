import * as THREE from 'three';

// Botón derecho: mirar (con WASD se vuela). Central: desplazar. Rueda: acercar.
// Alt + izquierdo: orbitar. En modo prueba se camina en primera persona.
export class CameraRig {
  constructor(camera, dom, opts) {
    Object.assign(this, { camera, dom, ...opts });
    this.yaw = 0.7; this.pitch = -0.5; this.dist = 250; this.target = new THREE.Vector3();
    this.keys = new Set(); this.drag = null; this.speed = 40; this.walking = false; this.vy = 0;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('pointerdown', (e) => this.down(e));
    dom.addEventListener('pointermove', (e) => this.move(e));
    dom.addEventListener('pointerup', (e) => this.up(e));
    dom.addEventListener('pointercancel', (e) => this.up(e));
    dom.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    addEventListener('keydown', (e) => { if (!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !e.ctrlKey) { this.keys.add(e.code); if (this.active) this.changed(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.drag = null; });
    document.addEventListener('mousemove', (e) => { if (this.walking) { this.look(e.movementX, e.movementY); } });
    document.addEventListener('pointerlockchange', () => { if (this.walking && !document.pointerLockElement) this.stopWalk(); });
    this.apply();
  }
  get active() { return this.walking || this.drag === 'look'; }
  dir(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  apply() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (!this.active) this.camera.position.copy(this.target).addScaledVector(this.dir(), -this.dist);
    this.camera.updateMatrixWorld(); this.changed?.();
  }
  look(dx, dy) { this.yaw -= dx * 0.0035; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0035, -1.55, 1.55); this.apply(); }
  down(e) {
    if (this.walking) return;
    const kind = e.button === 2 ? 'look' : e.button === 1 ? 'pan' : e.button === 0 && e.altKey ? 'orbit' : null;
    if (!kind) return;
    e.preventDefault(); this.drag = kind; this.moved = 0; this.dom.setPointerCapture(e.pointerId);
  }
  move(e) {
    if (!this.drag) return;
    this.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (this.drag === 'pan') {
      const k = (this.dist * 1.2) / this.dom.clientHeight, r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.target.addScaledVector(r, -e.movementX * k).addScaledVector(u, e.movementY * k); this.apply();
    } else this.look(e.movementX, e.movementY);
  }
  up() { if (this.drag === 'look') { this.target.copy(this.camera.position).addScaledVector(this.dir(), this.dist); } this.drag = null; }
  wheel(e) {
    e.preventDefault();
    if (this.walking) return;
    if (this.drag === 'look') { this.speed = THREE.MathUtils.clamp(this.speed * (e.deltaY < 0 ? 1.2 : 0.83), 2, 400); return; }
    this.dist = THREE.MathUtils.clamp(this.dist * (e.deltaY < 0 ? 0.88 : 1.14), 1.5, 5000); this.apply();
  }
  focus(p, d) { this.target.copy(p); if (d) this.dist = d; this.apply(); }
  startWalk() {
    this.saved = { yaw: this.yaw, pitch: this.pitch }; this.walking = true; this.vy = 0; this.keys.clear();
    const g = this.ground(this.target.x, this.target.z);
    this.camera.position.set(this.target.x, g + 1.7, this.target.z); this.pitch = 0; this.apply();
    this.dom.requestPointerLock?.()?.catch?.(() => {});
  }
  stopWalk() { if (!this.walking) return; this.walking = false; Object.assign(this, this.saved); if (document.pointerLockElement) document.exitPointerLock(); this.apply(); this.onStopWalk?.(); }

  // Devuelve true mientras haya movimiento, para seguir dibujando.
  tick(dt) {
    if (!this.active) return false;
    const k = this.keys, f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), fast = k.has('ShiftLeft') ? 3 : 1, p = this.camera.position;
    if (this.walking) {
      const v = 5 * (fast > 1 ? 1.9 : 1) * dt, l = Math.hypot(f, r) || 1;
      const nx = p.x + ((-Math.sin(this.yaw) * f + Math.cos(this.yaw) * r) / l) * v, nz = p.z + ((-Math.cos(this.yaw) * f - Math.sin(this.yaw) * r) / l) * v;
      const g = this.ground(nx, nz) + 1.7;
      p.x = nx; p.z = nz; this.vy -= 20 * dt; p.y += this.vy * dt;
      if (p.y <= g + 0.02) { p.y = g; this.vy = k.has('Space') ? 7 : 0; }
      const moving = f || r || p.y > g;
      if (moving) this.apply();
      return moving;
    }
    const u = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
    if (!f && !r && !u) return false;
    p.addScaledVector(this.dir(), f * this.speed * fast * dt).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), r * this.speed * fast * dt); p.y += u * this.speed * fast * dt;
    this.apply(); return true;
  }
}
