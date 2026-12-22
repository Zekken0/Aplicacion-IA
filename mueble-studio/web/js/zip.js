// Escribe un ZIP con lo que ya trae el navegador.
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
/** files: [[nombre, Blob]] */
export async function zip(files) {
  const body = [], dir = []; let at = 0, size = 0;
  for (const [name, blob] of files) {
    const n = new TextEncoder().encode(name), raw = new Uint8Array(await blob.arrayBuffer()), data = new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const h = new DataView(new ArrayBuffer(26)); [[0, 20], [2, 0x800], [4, 8], [6, 0], [8, 0x5a21]].forEach(([o, v]) => h.setUint16(o, v, true)); h.setUint32(10, crc(raw), true); h.setUint32(14, data.length, true); h.setUint32(18, raw.length, true); h.setUint16(22, n.length, true);
    const head = new Uint8Array(h.buffer), tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, at, true);
    body.push(new Uint8Array([80, 75, 3, 4]), head, n, data); dir.push(new Uint8Array([80, 75, 1, 2, 20, 0]), head, new Uint8Array(tail.buffer), n); at += 30 + n.length + data.length; size += 46 + n.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...body, ...dir, e.buffer], { type: 'application/zip' });
}
