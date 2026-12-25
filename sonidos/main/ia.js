const URL_API = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128';

/** Pide un efecto de sonido a ElevenLabs y devuelve el MP3. */
export async function generaIA({ clave, descripcion, duracion, bucle, fidelidad }, pide = fetch) {
  const text = String(descripcion ?? '').trim();
  if (!clave) throw new Error('Falta la clave de ElevenLabs. Añádela en Ajustes.');
  if (!text) throw new Error('Describe el sonido que quieres.');
  const cuerpo = { text, loop: !!bucle, prompt_influence: Math.min(1, Math.max(0, Number(fidelidad ?? 0.3))), model_id: 'eleven_text_to_sound_v2' };
  if (duracion) cuerpo.duration_seconds = Math.min(30, Math.max(0.5, Number(duracion)));

  let r;
  try {
    r = await pide(URL_API, {
      method: 'POST',
      headers: { 'xi-api-key': clave, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? 'ElevenLabs tardó demasiado en responder. Inténtalo otra vez.' : 'No se pudo conectar con ElevenLabs. Revisa tu conexión a internet.');
  }
  if (r.ok) return r.arrayBuffer();

  let d = {};
  try { d = (await r.json()).detail ?? {}; } catch { /* la respuesta no era JSON */ }
  const estado = d.status ?? d.code ?? '';
  const detalle = typeof d === 'string' ? d : d.message ?? (Array.isArray(d) ? d.map((x) => x.msg).join('; ') : '');
  if (r.status === 402 || /quota|credit/i.test(estado)) throw new Error('Tu cuenta de ElevenLabs no tiene créditos suficientes.');
  if (/permission/i.test(estado)) throw new Error('La clave no tiene permiso para crear efectos de sonido. Actívalo en ElevenLabs.');
  if (r.status === 401) throw new Error('ElevenLabs rechazó la clave. Revísala en Ajustes.');
  if (r.status === 429) throw new Error('Demasiadas peticiones seguidas. Espera un momento y vuelve a intentarlo.');
  throw new Error(`ElevenLabs devolvió un error (${r.status}). ${detalle}`.trim());
}
