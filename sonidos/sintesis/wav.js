/** WAV PCM de 16 bits. Si es bucle añade el bloque «smpl», que leen varios motores. */
export function codificaWav(canales, sr, bucle = false) {
  const nc = canales.length, n = canales[0].length, datos = n * nc * 2, extra = bucle ? 68 : 0;
  const v = new DataView(new ArrayBuffer(44 + datos + extra));
  const txt = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + datos + extra, true); txt(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true);
  v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true);
  txt(36, 'data'); v.setUint32(40, datos, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++, o += 2) {
    v.setInt16(o, Math.round(Math.max(-1, Math.min(1, canales[c][i])) * 32767), true);
  }
  if (bucle) {
    txt(o, 'smpl'); v.setUint32(o + 4, 60, true);
    v.setUint32(o + 16, Math.round(1e9 / sr), true);
    v.setUint32(o + 20, 60, true);
    v.setUint32(o + 36, 1, true);      // un bucle
    v.setUint32(o + 56, n - 1, true);  // última muestra
  }
  return v.buffer;
}
