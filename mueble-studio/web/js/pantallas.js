// Las pantallas encendidas en la app. Reproduce una sola a la vez, la más cercana; las demás se quedan quietas.
import * as THREE from 'three';
import { direccion, esArchivo } from './tele.js';
import { abreVideo, TRABAJO, urlVideo } from './videos.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = 'uniform sampler2D imagen; uniform vec2 encaje; varying vec2 vUv; void main() { vec2 p = (vUv - .5) / encaje + .5; bool d = all(greaterThanEqual(p, vec2(0.))) && all(lessThanEqual(p, vec2(1.))); gl_FragColor = vec4(d ? texture2D(imagen, p).rgb : vec3(0.), 1.);\n#include <colorspace_fragment>\n}';
/** Dónde va la imagen: el frente de la pantalla, en metros del objeto. */
export function frente(mallas) { const b = new THREE.Box3(), q = new THREE.Box3(); for (const m of mallas) { m.geometry.computeBoundingBox(); b.union(q.copy(m.geometry.boundingBox).translate(m.position)); } return b; }

/** Tarjeta para lo que solo se ve en el juego. */
function tarjeta(titulo, pie, w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: 960, height: Math.round(960 * h / w) }), g = c.getContext('2d'), H = c.height; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#17343c'); q.addColorStop(1, '#0b181d'); g.fillStyle = q; g.fillRect(0, 0, 960, H);
  g.fillStyle = '#e2562f'; g.beginPath(); g.arc(480, H * .36, 62, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(462, H * .36 - 32); g.lineTo(462, H * .36 + 32); g.lineTo(516, H * .36); g.fill(); g.textAlign = 'center'; g.font = '600 54px system-ui, sans-serif'; g.fillText(titulo.length > 30 ? titulo.slice(0, 29) + '…' : titulo, 480, H * .7, 900); g.fillStyle = '#a9c3c8'; g.font = '34px system-ui, sans-serif'; g.fillText(pie, 480, H * .82, 900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Pantallas {
  /** ui: { camara, escena, sonido(), pinta() } */
  constructor(ui) { this.ui = ui; this.L = new Set(); this.reloj = null; }
  /** Pone la imagen delante de la pantalla de un objeto encendido. */
  pon(g, it, mallas) {
    if (!mallas.length) return; const b = frente(mallas), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { imagen: { value: null }, encaje: { value: new THREE.Vector2(1, 1) } }, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.x, s.y), mat); m.position.set(c.x, c.y, b.max.z + .0015); m.name = 'imagen de la tele'; m.userData.tele = true; const q = { g, m, tv: it.tv, ar: s.x / s.y, video: null, fallo: false }; g.add(m); this.L.add(q); this.carga(q, s); this.reloj ||= setInterval(() => this.reparte(), 400);
  }
  enseña(q, t, ar) { q.m.material.uniforms.imagen.value?.dispose(); q.m.material.uniforms.imagen.value = t; q.m.material.uniforms.encaje.value.set(ar < q.ar ? ar / q.ar : 1, ar > q.ar ? q.ar / ar : 1); this.ui.pinta(); }
  async carga(q, s) {
    const web = q.tv.web && direccion(q.tv.web), nombre = web ? new URL(web).hostname.replace(/^www\./, '') : q.tv.nombre; this.enseña(q, tarjeta(nombre, web ? 'Se verá en el juego' : 'Cargando…', s.x, s.y), q.ar);
    try { if (web && !esArchivo(web)) return; const v = await abreVideo(web || await urlVideo(q.tv.video), !!web); if (!this.L.has(q)) return; q.video = v; v.loop = q.tv.bucle !== false; const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; this.enseña(q, t, v.videoWidth / v.videoHeight); const cada = () => { if (!this.L.has(q)) return; this.ui.pinta(); v.requestVideoFrameCallback?.(cada); }; v.requestVideoFrameCallback?.(cada); this.reparte(); }
    catch { if (!web && this.L.has(q)) this.enseña(q, tarjeta(nombre, 'Falta el vídeo en este equipo', s.x, s.y), q.ar); }
  }
  quita(q) { this.L.delete(q); if (q.video) { q.video.pause(); q.video.removeAttribute('src'); q.video.load(); } q.m.material.uniforms.imagen.value?.dispose(); q.m.material.dispose(); }
  /** Suelta las que ya no están y deja en marcha solo la más cercana. */
  reparte() {
    const escena = this.ui.escena(), ojo = this.ui.camara().position, p = new THREE.Vector3(); let mejor = null, cerca = 1e9;
    for (const q of [...this.L]) { let o = q.m, ve = true; while (o && o !== escena) { ve &&= o.visible; o = o.parent; } if (!o) { this.quita(q); continue; } q.lejos = q.m.getWorldPosition(p).distanceTo(ojo); if (q.video && ve && q.lejos < cerca) { cerca = q.lejos; mejor = q; } }
    for (const q of this.L) if (q.video) { if (q !== mejor || document.hidden || TRABAJO.ocupado) { if (!q.video.paused) q.video.pause(); continue; } const son = this.ui.sonido(); q.video.muted = !son; q.video.volume = Math.min(1, Math.max(.2, 2.2 / Math.max(2.2, q.lejos))); if (q.video.paused && !(q.video.ended && !q.video.loop)) q.video.play().catch(() => { q.video.muted = true; q.video.play().catch(() => {}); }); }
    if (!this.L.size) { clearInterval(this.reloj); this.reloj = null; }
  }
}
