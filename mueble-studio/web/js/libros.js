// Formato de la biblioteca propia, sin nada de pantalla.
//   { v: 1, items: [{ id, name, thumb, item, images }] }
import { normalizeItem, itemName } from './catalog.js';
import { IMAGES, addImage } from './images.js';
import { itemImages } from './textures.js';

export const MAX_LIBROS = 200;
/** Lee una biblioteca, propia o ajena, y descarta lo que no se entienda. */
export function normalizeLibrary(raw) {
  const seen = new Set();
  return (Array.isArray(raw?.items) ? raw.items : []).slice(0, MAX_LIBROS).map(q => {
    const ids = {}; if (q?.images && typeof q.images === 'object') for (const [k, v] of Object.entries(q.images).slice(0, 40)) { const id = addImage(v); if (id) ids[k] = id; }
    const item = q?.item && normalizeItem(q.item, 0, ids); if (!item) return null; item.x = item.y = 0;
    let id = String(q.id || '').replace(/[^\w-]/g, '').slice(0, 40); while (!id || seen.has(id)) id = Math.random().toString(36).slice(2, 12); seen.add(id);
    return { id, name: String(q.name || itemName(item)).slice(0, 40), thumb: /^data:image\/(webp|png);base64,[\w+/=]{1,200000}$/.test(q.thumb) ? q.thumb : '', item };
  }).filter(Boolean);
}
export const libraryText = L => JSON.stringify({ v: 1, items: L.map(q => ({ ...q, images: Object.fromEntries([...itemImages([q.item])].filter(k => IMAGES.has(k)).map(k => [k, IMAGES.get(k)])) })) });
