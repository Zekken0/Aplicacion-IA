// Conexión con Gemini. Vive en el proceso principal: la interfaz nunca recibe la clave.
const { app, net, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODELS = ['gemini-helium', 'gemini-3.5-flash-lite']; // el segundo entra si el primero está saturado o no está disponible
const file = () => path.join(app.getPath('userData'), 'gemini.bin');
let key = null, saved = false, loaded = false, current = null;

// En Linux sin llavero el cifrado es simbólico: en ese caso la clave solo se recuerda hasta cerrar.
const canSave = () => safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text';
async function load() {
  if (loaded) return; loaded = true;
  try { if (canSave()) { key = safeStorage.decryptString(await fs.readFile(file())); saved = true; } } catch { key = null; }
}
async function status() { await load(); return { hasKey: !!key, saved }; }
async function setKey(value) {
  await load(); key = String(value ?? '').trim() || null; saved = false;
  if (key && /[^\x21-\x7e]/.test(key)) { key = null; throw new Error('la clave contiene espacios o caracteres no válidos.'); }
  await fs.rm(file(), { force: true });
  if (key && canSave()) { await fs.writeFile(file(), safeStorage.encryptString(key), { mode: 0o600 }); saved = true; }
  return { hasKey: !!key, saved };
}
function explain(status, detail) {
  if (status === 401 || (status === 400 && /api.?key/i.test(detail))) return 'Gemini no reconoce la clave. Revísala o crea otra.';
  if (status === 403) return 'Google no permite usar esta clave o este proyecto. Revísalo en Google AI Studio.';
  if (status === 402) return 'tu cuenta de Gemini no tiene saldo.';
  if (status === 429) return 'has llegado al límite de uso de Gemini. Espera un poco y vuelve a probar.';
  if (status >= 500) return 'Gemini está saturado ahora mismo. Prueba dentro de un rato.';
  return `Gemini ha rechazado la petición (${status}). ${detail}`.trim();
}
async function call(model, { image, prompt, schema }, signal) {
  const r = await net.fetch(URL, {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20', 'x-goog-api-key': key },
    body: JSON.stringify({ model, store: false, generation_config: { thinking_level: 'low' }, input: [{ type: 'text', text: prompt }, { type: 'image', data: image, mime_type: 'image/jpeg' }], response_format: { type: 'text', mime_type: 'application/json', schema } }),
  });
  const raw = await r.json().catch(() => null), body = Array.isArray(raw) ? raw[0] : raw; // los errores llegan dentro de una lista
  if (!r.ok) return { status: r.status, detail: String(body?.error?.message ?? '').slice(0, 200) };
  const text = (body?.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  try { return { value: JSON.parse(text) }; } catch { throw new Error('Gemini no ha podido describir esta imagen. Prueba con otra donde se vea bien el personaje.'); }
}
async function look(request) {
  await load(); if (!key) throw new Error('falta la clave de Gemini.');
  current?.abort(); const ctl = (current = new AbortController()), timer = setTimeout(() => ctl.abort('tiempo'), 90000);
  try {
    let last;
    for (const model of MODELS) { last = await call(model, request, ctl.signal); if (last.value) return last.value; if (![404, 429, 500, 503].includes(last.status)) break; }
    throw new Error(explain(last.status, last.detail));
  } catch (e) {
    if (ctl.signal.aborted) { if (ctl.signal.reason === 'tiempo') throw new Error('Gemini ha tardado demasiado. Vuelve a probar.'); return null; }
    if (/^net::|fetch failed/i.test(e.message)) throw new Error('no hay conexión con Gemini. Comprueba tu internet.');
    throw e;
  } finally { clearTimeout(timer); if (current === ctl) current = null; }
}
module.exports = { status, setKey, look, cancel: () => current?.abort() };
