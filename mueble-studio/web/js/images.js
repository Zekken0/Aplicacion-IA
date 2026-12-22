// Imágenes importadas. Viven fuera del historial de deshacer (que solo guarda su identificador)
// y se añaden al archivo del proyecto al guardar.
//   { src, ar, outline:[[x,y]...], profile:[radio...], mosaic:{ w, h, palette, cells } }
// outline y profile van normalizados: x en [-.5,.5], y en [0,1] desde abajo.
export const IMAGES = new Map();

const SRC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
export const imageId = src => { let h = 5381, k = 52711; for (let i = 0; i < src.length; i++) { const c = src.charCodeAt(i); h = (h * 33 ^ c) | 0; k = (k * 31 + c) | 0; } return 'i' + (h >>> 0).toString(36) + (k >>> 0).toString(36); };

/** Acepta solo datos con la forma esperada: los proyectos pueden venir de cualquiera. */
export function addImage(raw) {
  if (!raw || typeof raw.src !== 'string' || raw.src.length > 3e6 || !SRC.test(raw.src) || !num(raw.ar, .05, 20)) return null;
  const pts = Array.isArray(raw.outline) && raw.outline.length > 2 && raw.outline.length <= 400 && raw.outline.every(p => Array.isArray(p) && num(p[0], -.51, .51) && num(p[1], -.01, 1.01));
  const prof = Array.isArray(raw.profile) && raw.profile.length > 2 && raw.profile.length <= 80 && raw.profile.every(r => num(r, 0, .51));
  const q = raw.mosaic, mos = q && num(q.w, 1, 96) && num(q.h, 1, 96) && Array.isArray(q.palette) && q.palette.length <= 32 && q.palette.every(c => /^#[0-9a-f]{6}$/.test(c))
    && Array.isArray(q.cells) && q.cells.length === q.w * q.h && q.cells.every(c => Number.isInteger(c) && c >= -1 && c < q.palette.length);
  const id = imageId(raw.src + JSON.stringify(pts ? raw.outline : 0) + JSON.stringify(prof ? raw.profile : 0));
  IMAGES.set(id, { src: raw.src, ar: raw.ar, outline: pts ? raw.outline.map(p => [p[0], p[1]]) : null, profile: prof ? raw.profile.slice() : null, mosaic: mos ? { w: q.w, h: q.h, palette: q.palette, cells: q.cells } : null });
  return id;
}
export const usedImages = items => Object.fromEntries([...new Set(items.map(i => i.img).filter(Boolean))].filter(k => IMAGES.has(k)).map(k => [k, IMAGES.get(k)]));
