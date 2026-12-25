// Texturas importadas: qué se acepta, dónde buscarlas y cómo se preparan para bob.
import { IMAGES } from './images.js';
import { TILE, surface, prepara } from './superficies.js';

const n = (v, d, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
/** { img, size: ancho de una repetición en metros, rot, rough, relief, soft: refleja las repeticiones } */
export function normalizeTex(t, ids = {}) {
  if (!t || typeof t !== 'object') return null;
  const img = Object.hasOwn(ids, t.img) ? ids[t.img] : t.img; if (!IMAGES.has(img)) return null;
  return { img, size: n(t.size, .6, .02, 5), rot: Math.round(n(t.rot, 0, 0, 345)), rough: n(t.rough, .6, 0, 1), relief: n(t.relief, 0, 0, 1), soft: t.soft !== false };
}
/** Imágenes de una lista de objetos, también las de dentro de los conjuntos. */
export function itemImages(items, ids = new Set()) { for (const i of items) { ids.add(i.img); for (const k in i.m) ids.add(i.m[k].t?.img); if (i.parts) itemImages(i.parts, ids); } return ids; }
/** Todas las imágenes que usa un proyecto, como foto o como textura. */
export function usedImages(p) {
  const ids = new Set([...p.rooms.flatMap(r => [r.room.floorT?.img, r.room.wallT?.img]), ...Object.values(p.house.m).map(m => m.t?.img), ...Object.values(p.kit?.m || {}).map(m => m.t?.img), ...Object.values(p.castle?.m || {}).map(m => m.t?.img)]);
  itemImages([...p.rooms.flatMap(r => r.items), ...p.yard, ...(p.kit?.items || []), ...(p.castle?.items || [])], ids);
  return Object.fromEntries([...ids].filter(k => IMAGES.has(k)).map(k => [k, IMAGES.get(k)]));
}
/** Color medio de la imagen, multiplicado por el tinte. */
const mezcla = (a, b) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * parseInt(b.slice(i, i + 2), 16) / 255).toString(16).padStart(2, '0')).join('');
export function meanColor(t, tint) {
  if (t.medio) return mezcla(t.medio, tint); const q = IMAGES.get(t.img)?.mosaic; if (!q) return tint;
  const s = [0, 0, 0]; let c = 0; const P = q.palette.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  for (const k of q.cells) if (k >= 0) { P[k].forEach((v, i) => s[i] += v); c++; }
  return '#' + s.map((v, i) => Math.round(v / (c || 1) * parseInt(tint.slice(1 + i * 2, 3 + i * 2), 16) / 255).toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------ páginas de texturas
export const SITES = [
  { name: 'Poly Haven', note: 'CC0: uso libre', url: { madera: 'wood', tela: 'fabric', cuero: 'leather', piedra: 'stone', metal: 'metal', azulejo: 'tiles', suelo: 'floor', pared: 'wall', planta: 'models/plants' }, at: q => `https://polyhaven.com/${q.includes('/') ? q : `textures/${q}`}` },
  { name: 'ambientCG', note: 'CC0: uso libre', url: { madera: 'wood', tela: 'fabric', cuero: 'leather', piedra: 'marble', metal: 'metal', azulejo: 'tiles', suelo: 'floor', pared: 'wallpaper', planta: 'leaf' }, at: q => `https://ambientcg.com/list?q=${q}` },
  { name: '3D Textures', note: 'CC0: uso libre', url: { madera: 'wood', tela: 'fabric', cuero: 'leather', piedra: 'marble', metal: 'metal', azulejo: 'tiles', suelo: 'floor', pared: 'wall', planta: 'leaf' }, at: q => `https://3dtextures.me/tag/${q}/` },
  { name: 'ShareTextures', note: 'Gratis, con sus propias condiciones', url: { madera: 'wood', tela: 'fabric', cuero: 'fabric', piedra: 'concrete', metal: 'metal', azulejo: 'floor', suelo: 'floor', pared: 'wall' }, at: q => `https://www.sharetextures.com/textures/${q}` },
];
export const KINDS = { madera: 'Madera', tela: 'Tela', cuero: 'Cuero', piedra: 'Mármol y piedra', metal: 'Metal', azulejo: 'Azulejo', suelo: 'Suelos', pared: 'Paredes', planta: 'Plantas y hojas' };

// ------------------------------------------------------------ ZIP descargado de esas páginas
const COLOR = /(^|[_\-. ])(base[_ ]?colou?r|colou?r|diff(use)?|albedo|col)([_\-. \d]|$)/i, OTHER = /(normal|nor_|rough|disp|height|bump|metal(ness|lic)|opacity|occlusion|[_\-]ao[_\-.]|arm|spec|gloss|mask|preview|thumb)/i;
/** Elige el mapa de color entre los archivos de un paquete. */
export function pickColor(names) {
  const L = names.filter(s => /\.(jpe?g|png|webp)$/i.test(s) && !/(^|\/)(__MACOSX|\.)/.test(s)), base = s => s.split('/').pop();
  return L.find(s => COLOR.test(base(s)) && !/normal|rough/i.test(base(s))) || L.find(s => !OTHER.test(base(s))) || null;
}
/** Extrae de un ZIP la imagen de color. */
export async function fromZip(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), files = new Map(); let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('No se pudo leer el ZIP.');
  try {
    for (let i = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i-- > 0;) {
      if (v.getUint32(p, true) !== 0x02014b50) break; const l = v.getUint16(p + 28, true);
      files.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + l)), { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), full: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true) });
      p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
  } catch { throw new Error('El ZIP está dañado.'); }
  const name = pickColor([...files.keys()]); if (!name) throw new Error('El ZIP no trae ninguna imagen JPG o PNG de color.');
  const f = files.get(name); if (f.full > 15e7) throw new Error('La imagen del ZIP es demasiado grande: descarga la versión de 1K o 2K.');
  if (f.how !== 0 && f.how !== 8) throw new Error('No se pudo descomprimir el ZIP.');
  const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true); let blob = new Blob([b.subarray(from, from + f.size)]);
  if (f.how === 8) try { blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); } catch { throw new Error('El ZIP está dañado.'); }
  return new File([blob], name, { type: /png$/i.test(name) ? 'image/png' : /webp$/i.test(name) ? 'image/webp' : 'image/jpeg' });
}

// ------------------------------------------------------------ paso a bob
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
/** Lado del parche cuadrado que se repite, múltiplo del ancho de la textura. */
const patch = t => t.size * Math.min(8, Math.max(1, Math.ceil(1.2 / t.size / 2) * 2));
/** Material de bob con la textura. `files` reúne los archivos que hay que enviar con el script. */
export function bobTexture(t, tint, metal, files, turn = 0) {
  const q = { ...t, rot: (t.rot + turn) % 360 }, name = `t${t.img || t.nombre}${hash(JSON.stringify([q.size, q.rot, q.soft]))}.hdr`; files.set(name, q);
  return `mat("foto", texture="${name}", tscale=${patch(t).toFixed(4)}, color="${tint}", roughness=${t.rough.toFixed(2)}, metallic=${metal}${t.relief ? `, bump_tex="${name}", bump=${(t.relief * 4).toFixed(2)}` : ''})`;
}
/** Una de las fotos de la app, como textura para bob. */
export const fotoTexture = d => ({ nombre: d.id.replace('_', ''), medio: d.foto.medio, src: new URL(`../img/realista/${d.foto.archivo}.webp`, import.meta.url).href, size: d.foto.size, ar: 1, rot: 0, rough: d.rough, relief: .3, soft: false });
/** Igual, con una superficie calculada y su desgaste. */
export function bobSurface(s, files, turn = 0) {
  const [size, h] = TILE[s.kind], q = { gen: s, size, ar: size / h, rot: turn }, name = `t${hash(JSON.stringify(q))}.hdr`; if (!files.has(name) && files.size >= 52) return null; files.set(name, q); // el motor admite 60: el resto queda para las imágenes propias
  return `mat("foto", texture="${name}", tscale=${patch(q).toFixed(4)}, color="#ffffff", roughness=${Math.max(s.rough, .3 + .2 * Math.max(s.e, s.m)).toFixed(2)}, metallic=${(s.metal * [1, .8, .5, .3][s.e]).toFixed(2)}, bump_tex="${name}", bump=1.2)`;
}
/** Dibuja una superficie en un lienzo, con el tinte si va aparte. */
function drawn(s) {
  const r = surface(s, 512), S = r.S, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), px = new ImageData(S, S), tint = r.tint ? [1, 3, 5].map(i => parseInt(s.color.slice(i, i + 2), 16) / 255) : [1, 1, 1];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (y * S + x) * 4, b = ((S - 1 - y) * S + x) * 4; for (let q = 0; q < 3; q++) px.data[a + q] = r.color[b + q] * tint[q]; px.data[a + 3] = 255; }
  c.getContext('2d').putImageData(px, 0, 0); return c;
}
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
/** Dibuja la textura repetida y girada en un cuadrado y la codifica como Radiance .hdr. */
async function hdr(t, S = 768) {
  if (t.hojas) t = { src: new URL('../img/hojas.jpg', import.meta.url).href, ar: 1, size: 1, rot: 0 };
  let im; const ar = t.ar || IMAGES.get(t.img).ar; if (t.gen) { await prepara(t.gen.kind); im = drawn(t.gen); } else { im = new Image(); im.src = t.src || IMAGES.get(t.img).src; await im.decode(); }
  const c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d', { willReadFrequently: true }), P = t.nombre ? patch(t) : t.src ? 1 : patch(t);
  const w = t.size / P * S, h0 = w / ar, step = t.soft ? 2 : 1, h = t.rot % 90 ? h0 : S / (step * Math.max(1, Math.round(S / h0 / step))), N = Math.ceil(S / w) + 1, M = Math.ceil(S / h) + 1;
  g.imageSmoothingQuality = 'high'; g.translate(S / 2, S / 2); g.rotate(-t.rot * Math.PI / 180); if (t.rot % 90 === 0) g.translate(-S / 2, -S / 2);
  const a = t.rot % 90 ? -N : 0, b = t.rot % 90 ? -M : 0;
  for (let i = a; i < N; i++) for (let j = b; j < M; j++) { g.save(); g.translate(i * w, j * h); if (t.soft) { if (i & 1) { g.translate(w, 0); g.scale(-1, 1); } if (j & 1) { g.translate(0, h); g.scale(1, -1); } } g.drawImage(im, -.3, -.3, w + .6, h + .6); g.restore(); }
  const px = g.getImageData(0, 0, S, S).data, head = new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${S} +X ${S}\n`), out = new Uint8Array(head.length + S * (4 + 4 * (S + Math.ceil(S / 128)))), row = new Uint8Array(S * 4);
  out.set(head); let k = head.length;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, r = LINEAR[px[i]], G = LINEAR[px[i + 1]], B = LINEAR[px[i + 2]], m = Math.max(r, G, B); if (m < 1e-6) { row[x] = row[S + x] = row[2 * S + x] = row[3 * S + x] = 0; continue; }
      const e = Math.floor(Math.log2(m)) + 1, s = 256 / 2 ** e; row[x] = r * s; row[S + x] = G * s; row[2 * S + x] = B * s; row[3 * S + x] = e + 128;
    }
    out[k++] = 2; out[k++] = 2; out[k++] = S >> 8; out[k++] = S & 255;
    for (let ch = 0; ch < 4; ch++) for (let x = 0; x < S; x += 128) { const l = Math.min(128, S - x); out[k++] = l; out.set(row.subarray(ch * S + x, ch * S + x + l), k); k += l; }
  }
  return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(new Blob([out.subarray(0, k)])); });
}
/** Archivos en base64 para enviar junto al script. Con muchas texturas baja la resolución. */
export async function bakeTextures(files) { const out = {}, S = [...files.values()].filter(t => !t.obj).length > 12 ? 384 : 768; for (const [name, t] of files) out[name] = t.obj ? btoa(t.obj) : await hdr(t, t.hojas ? 1024 : S); return out; }
