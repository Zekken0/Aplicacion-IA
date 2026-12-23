// Lo que cambia según dónde corra la app: ventana de Windows (con API local) o página web.
const H = { 'X-Studio': '1', 'Content-Type': 'application/json' };
export const backend = { app: false, bob: false, saved: null };

export async function connect() {
  if (window.claude?.use) return backend;
  try {
    const r = await fetch('api/status', { headers: H });
    if (r.ok && r.headers.get('content-type')?.includes('json')) Object.assign(backend, await r.json(), { app: true });
  } catch { /* página web sin servidor */ }
  return backend;
}
const KEY = 'fhs-proyecto';
export async function loadProject() {
  try {
    if (backend.app) { const r = await fetch('api/project', { headers: H }); return r.status === 200 ? await r.json() : null; }
    return JSON.parse(localStorage.getItem(KEY));
  } catch { return null; }
}
/** Biblioteca propia: se guarda aparte del proyecto, así que vale para todos. */
export async function loadLibrary() { try { if (backend.app) { const r = await fetch('api/library', { headers: H }); return r.status === 200 ? await r.json() : null; } return JSON.parse(localStorage.getItem('fhs-biblioteca')); } catch { return null; } }
export async function saveLibrary(text) { if (backend.app) { const r = await fetch('api/library', { method: 'PUT', headers: H, body: text }); if (!r.ok) throw new Error((await r.text()).trim()); } else localStorage.setItem('fhs-biblioteca', text); }
let timer, pending = null;
/** `make` crea el texto del proyecto solo cuando toca escribirlo. */
export function autosave(make) { pending = make; clearTimeout(timer); timer = setTimeout(flush, 400); }
export function flush() {
  if (pending === null) return; const body = pending(); pending = null; clearTimeout(timer);
  if (backend.app) fetch('api/project', { method: 'PUT', headers: H, body, keepalive: body.length < 60000 }).catch(() => {});
  else try { localStorage.setItem(KEY, body); } catch { backend.full?.(); }
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

export async function bob(kind, body, signal) {
  const r = await fetch(`api/${kind}`, { method: 'POST', headers: H, body: JSON.stringify(body), signal });
  if (!r.ok) throw new Error((await r.text()).slice(0, 300) || `Error ${r.status}`);
  const rep = r.headers.get('X-Bob-Report');
  return { blob: await r.blob(), report: rep ? JSON.parse(rep) : null };
}
/** Blender del equipo. `find` devuelve { version, aviso }; `use` guarda la ruta que escribe la persona. */
export const blender = {
  async find() { try { const r = await fetch('api/blender', { headers: H }); return r.ok ? await r.json() : {}; } catch { return {}; } },
  async use(ruta) { const r = await fetch('api/blender', { method: 'PUT', headers: H, body: JSON.stringify({ ruta }) }); if (!r.ok) throw new Error((await r.text()).trim()); return r.json(); },
  async run(path, body, signal, tell) {
    const ask = setInterval(async () => { try { const t = (await (await fetch('api/blender/progreso', { headers: H, signal })).json()).texto; if (t) tell(t); } catch { /* ya terminó */ } }, 700);
    try { const r = await fetch('api/blender' + path, { method: 'POST', headers: { ...H, 'Content-Type': 'application/zip' }, body, signal }); if (!r.ok) throw new Error((await r.text()).trim().slice(0, 300)); return r; } finally { clearInterval(ask); }
  },
};
/** Abre una página en el navegador del equipo; si no se puede, en una ventana nueva. */
export async function openPage(url) {
  if (backend.app) try { if ((await fetch('api/open', { method: 'POST', headers: H, body: JSON.stringify({ url }) })).ok) return; } catch { /* sin servidor */ }
  window.open(url, '_blank', 'noopener');
}
/** Guarda un archivo; devuelve false si el visor no lo permite o la persona cancela. */
export async function saveFile(filename, data) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads'); if (!d) return false;
    try { await d.save({ filename, data }); return true; } catch { return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
