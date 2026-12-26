// Pasa un vídeo a algo que Godot sabe reproducir sin complementos: fotogramas WebP y sonido PCM en un recurso.
import { abreVideo, TRABAJO, urlVideo } from './videos.js';

export const CINTA = { ancho: 480, fps: 15, minutos: 5, hz: 22050 };
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
/** Sonido en mono de 16 bits, o null si no tiene. */
async function sonido(src, dura) {
  try {
    const datos = await (await fetch(src)).arrayBuffer(), c = new OfflineAudioContext(1, Math.ceil(dura * CINTA.hz), CINTA.hz), a = await c.decodeAudioData(datos), q = c.createBufferSource(); q.buffer = a; q.connect(c.destination); q.start(); const f = (await c.startRendering()).getChannelData(0), o = new Int16Array(f.length); let pico = 0; for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); pico = Math.max(pico, Math.abs(v)); o[i] = v * 32767; } return pico > .001 ? new Uint8Array(o.buffer) : null;
  } catch { return null; }
}
/** Reproduce el vídeo acelerado y guarda n fotogramas en WebP. Si el equipo no da abasto, espera o va más despacio. */
async function fotogramas(v, w, h, n, tell) {
  const T = Array(n).fill(null), H = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) }, () => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return { c, g, cola: Promise.resolve() }; });
  let cola = 0, turno = 0, ultimo = -1, mal = null; const pinta = i => { const q = H[turno++ % H.length]; cola++; const im = createImageBitmap(v, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); q.cola = q.cola.then(async () => { const b = await im; q.g.drawImage(b, 0, 0); b.close(); T[i] = new Uint8Array(await (await q.c.convertToBlob({ type: 'image/webp', quality: .62 })).arrayBuffer()); }).catch(e => { mal = e; }).finally(() => { cola--; }); };
  v.muted = true; v.loop = false; v.playbackRate = 4; v.currentTime = 0;
  await new Promise((ok, no) => {
    const fin = () => { clearInterval(vela); v.onended = null; v.pause(); ok(); }; let visto = performance.now(); const vela = setInterval(() => { if (mal) { clearInterval(vela); v.pause(); return no(mal); } if (v.paused && !v.ended && cola < 6) v.play().catch(() => {}); if (performance.now() - visto > 20000 && cola === 0) fin(); }, 60);
    const cada = (_, { mediaTime }) => { visto = performance.now(); const i = Math.floor(mediaTime * CINTA.fps + .01); if (i >= n) return fin(); if (i > ultimo) { if (i > ultimo + 2 && v.playbackRate > 1) v.playbackRate = Math.max(1, v.playbackRate * .75); ultimo = i; pinta(i); tell(i / n); if (cola > 24) v.pause(); } v.requestVideoFrameCallback(cada); };
    v.onended = fin; v.requestVideoFrameCallback(cada); v.play().catch(no);
  });
  await Promise.all(H.map(q => q.cola)); if (mal) throw mal; const primero = T.find(Boolean); if (!primero) throw new Error('No se han podido leer los fotogramas del vídeo'); let b = primero; return T.map(q => b = q || b); // lo que falte repite el anterior
}
/** El recurso de Godot (.tres) con todo el vídeo dentro. `guion`: dónde está cinta.gd. */
export async function cinta(tv, guion, tell) { TRABAJO.ocupado = true; try { return await prepara(tv, guion, tell); } finally { TRABAJO.ocupado = false; } }
async function prepara(tv, guion, tell = () => {}) {
  const src = await urlVideo(tv.video), v = await abreVideo(src).catch(() => { throw new Error(`Falta el vídeo «${tv.nombre}» en este equipo. Vuelve a ponerlo en el televisor`); }); let dura = v.duration;
  if (!Number.isFinite(dura)) { v.currentTime = 1e7; await new Promise(k => { v.ontimeupdate = k; }); v.ontimeupdate = null; dura = v.duration; } dura = Math.min(dura, CINTA.minutos * 60);
  const w = Math.min(CINTA.ancho, v.videoWidth) & ~1, h = Math.max(2, Math.round(w * v.videoHeight / v.videoWidth) & ~1), n = Math.max(1, Math.floor(dura * CINTA.fps)), T = await fotogramas(v, w, h, n, k => tell(`Preparando el vídeo «${tv.nombre}»… ${Math.round(100 * k)} %`)), sitios = [0]; let total = 0; for (const b of T) sitios.push(total += b.length);
  v.removeAttribute('src'); v.load(); const todo = new Uint8Array(total); T.forEach((b, i) => todo.set(b, sitios[i])); const s = await sonido(src, dura);
  return new Blob([`[gd_resource type="Resource" script_class="" load_steps=2 format=4]\n\n[ext_resource type="Script" path="${guion}" id="1"]\n\n[resource]\nscript = ExtResource("1")\nfps = ${CINTA.fps}.0\nancho = ${w}\nalto = ${h}\nhercios = ${CINTA.hz}\nsitios = PackedInt32Array(${sitios.join(', ')})\nfotos = PackedByteArray("${b64(todo)}")\nsonido = PackedByteArray("${s ? b64(s) : ''}")\n`]);
}
