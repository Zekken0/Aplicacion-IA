// Lo que ponen los televisores: un vídeo propio o una página web. Sin three.js ni navegador.
export const TELES = new Set(['televisor', 'televisorpared', 'televisorantiguo', 'ordenador', 'portatil']);
export const esTele = it => TELES.has(it?.type);
const ID = /^v[a-f0-9]{24}$/, limpio = s => String(s).replace(/[\u0000-\u001f"\\<>`{}]/g, '').slice(0, 80);
/** Dirección comprobada, o null. Sin «https://» delante también vale. */
export function direccion(t) {
  t = String(t || '').trim(); if (!t || t.length > 1500 || /\s/.test(t)) return null; if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t;
  try { const u = new URL(t); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password) return null; const y = /^(www\.|m\.)?youtube(-nocookie)?\.com$/.test(u.hostname) && u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,20})/); if (y) return `https://www.youtube.com/watch?v=${y[2]}`; // el reproductor incrustado no se abre suelto
    return u.href.replace(/["\\]/g, encodeURIComponent); } catch { return null; }
}
/** { web } o { video, nombre }, y si se repite. Los proyectos pueden venir de cualquiera. */
export function normalizaTele(raw) {
  if (!raw || typeof raw !== 'object') return null; const o = { ...(raw.bucle === false && { bucle: false }) }; if (typeof raw.video === 'string' && ID.test(raw.video)) return { video: raw.video, nombre: limpio(raw.nombre || 'Vídeo'), ...o };
  const web = typeof raw.web === 'string' && direccion(raw.web); return web ? { web, ...o } : null;
}
export const esArchivo = url => /\.(mp4|m4v|mov|webm|ogv|ogg)$/i.test(new URL(url).pathname);
/** Lo que hay que saber de una dirección antes de usarla; vacío si no hay pega. */
export function pega(url) {
  const u = new URL(url), h = u.hostname; if (/(^|\.)(netflix|primevideo|disneyplus|hbomax|max|hulu|crunchyroll|appletv|tv\.apple)\.com$/.test(h)) return 'Esa plataforma protege sus vídeos: en el juego se verá la página, pero no el vídeo.';
  if (/\.(mp4|m4v|mov)$/i.test(u.pathname)) return 'En el juego, los MP4 desde un enlace no suelen verse. Mejor descárgalo y ponlo con «Poner un vídeo», o usa un enlace a un WebM.'; return '';
}
