// Godot: saca las texturas de los GLB a una carpeta común, para que todos los modelos usen la misma copia, y las deja comprimidas para la tarjeta gráfica.
const huella = b => { let a = 0x811c9dc5, c = 5381; for (const v of b) { a = Math.imul(a ^ v, 0x01000193); c = Math.imul(c, 33) ^ v; } return (a >>> 0).toString(16).padStart(8, '0') + (c >>> 0).toString(16).padStart(8, '0'); };
/** Lado mayor de un PNG o un JPEG. */
export function lado(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b[0] === 0x89) return Math.max(v.getUint32(16), v.getUint32(20));
  for (let i = 2; i + 9 < b.length;) { const m = b[i + 1], L = v.getUint16(i + 2); if (m >= 0xc0 && m <= 0xc3) return Math.max(v.getUint16(i + 5), v.getUint16(i + 7)); i += 2 + L; } return 0;
}
/** Cómo la importa Godot: con copias pequeñas para lejos y, salvo las diminutas, comprimida. */
export const importa = (grande, normal) => `[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[deps]\n\n\n[params]\n\ncompress/mode=${grande ? 2 : 0}\ncompress/high_quality=${grande && !normal}\ncompress/normal_map=${normal ? 1 : 2}\nmipmaps/generate=true\nmipmaps/limit=-1\nroughness/mode=0\nprocess/fix_alpha_border=true\ndetect_3d/compress_to=0\n`;
/** El mismo GLB sin imágenes dentro. donde: carpeta de las texturas vista desde el GLB. pon(nombre, contenido): se llama una vez por archivo. */
export async function compartir(blob, donde, pon) {
  const B = new Uint8Array(await blob.arrayBuffer()), D = new DataView(B.buffer), n = D.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(B.subarray(20, 20 + n))), bin = B.subarray(28 + n); if (!J.images?.length) return blob;
  const normales = new Set((J.materials || []).filter(m => m.normalTexture).map(m => J.textures[m.normalTexture.index].source)), fuera = new Set();
  J.images.forEach((im, i) => {
    if (im.bufferView === undefined) return; const v = J.bufferViews[im.bufferView], b = bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), f = `${normales.has(i) ? 'relieve_' : 't_'}${huella(b)}.${im.mimeType === 'image/jpeg' ? 'jpg' : 'png'}`;
    pon(f, new Blob([b], { type: im.mimeType })); pon(`${f}.import`, new Blob([importa(lado(b) > 128, normales.has(i))])); fuera.add(im.bufferView); delete im.bufferView; delete im.mimeType; im.uri = donde + f;
  });
  const nuevo = new Map(), L = [], T = []; let w = 0; J.bufferViews.forEach((v, i) => { if (fuera.has(i)) return; const s = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); nuevo.set(i, L.length); L.push({ ...v, byteOffset: w }); T.push(s); w += s.length; const p = -w & 3; if (p) { T.push(new Uint8Array(p)); w += p; } });
  J.bufferViews = L; for (const a of J.accessors || []) if (a.bufferView !== undefined) a.bufferView = nuevo.get(a.bufferView); J.buffers = [{ byteLength: w }];
  let j = new TextEncoder().encode(JSON.stringify(J)); j = new Uint8Array([...j, ...new Array(-j.length & 3).fill(32)]); const h = new Uint32Array([0x46546c67, 2, 28 + j.length + w, j.length, 0x4e4f534a]), h2 = new Uint32Array([w, 0x004e4942]);
  return new Blob([h, j, h2, ...T], { type: blob.type });
}
