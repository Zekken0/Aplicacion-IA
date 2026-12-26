// Un proyecto es una casa: habitaciones repartidas en plantas, más el exterior. Cada habitación tiene sus muebles
// en coordenadas propias. `room` e `items` son atajos a la habitación activa y no se guardan.
import { asienta } from './salas.js';
import { clamp, normalizeItem, DEF } from './catalog.js';
import { ASPECTOS } from './aspecto.js';
import { addImage } from './images.js';
import { normalizeKit, settleKit, MAX_PIEZAS } from './kit.js';
import { normalizeCastle, MAX_CASTILLO } from './castillos.js';
import { normalizeRoom, settle } from './room.js';
import { normalizeHouse, settleYard, MAX_LEVELS } from './house.js';

const n = (v, d) => Number.isFinite(v) ? v : d, arr = v => Array.isArray(v) ? v : [];

export function normalizeProject(raw) {
  const ids = {}; let next = 1;
  if (raw?.images && typeof raw.images === 'object') for (const [k, v] of Object.entries(raw.images).slice(0, 120)) { const id = addImage(v); if (id) ids[k] = id; }
  // Un archivo o deshacer trae todos los identificadores: se conservan si no se repiten.
  const seen = new Set(), items = (L, ok, max = 300) => arr(L).slice(0, max).map(it => { let id = Number.isInteger(it?.id) && it.id > 0 && !seen.has(it.id) ? it.id : 0; if (!id) { while (seen.has(next)) next++; id = next; } const q = normalizeItem(it, id, ids); if (q && ok(DEF[q.type])) { seen.add(id); return q; } return null; }).filter(Boolean);
  const list = Array.isArray(raw?.rooms) && raw.rooms.length ? raw.rooms.slice(0, 40) : [{ name: raw?.name, room: raw?.room, items: raw?.items }];
  const rooms = list.map((r, i) => ({ id: i + 1, name: String(r?.name ?? `Habitación ${i + 1}`).slice(0, 40), level: clamp(Math.round(n(r?.level, 0)), 0, MAX_LEVELS - 1), x: clamp(n(r?.x, 0), -40, 40), y: clamp(n(r?.y, 0), -40, 40), room: normalizeRoom(r?.room, ids), items: items(r?.items, d => d.mount !== 'tejado' && !d.modulo) }));
  const used = [...new Set(rooms.map(r => r.level))].sort(); for (const r of rooms) r.level = used.indexOf(r.level); // sin plantas vacías por medio
  for (let l = 0; l < MAX_LEVELS; l++) { const L = rooms.filter(r => r.level === l), h = Math.max(...L.map(r => r.room.h)); for (const r of L) r.room.h = h; } // techos a la misma altura en cada planta
  const p = { v: 3, aspecto: ASPECTOS.includes(raw?.aspecto) ? raw.aspecto : ASPECTOS[0], name: String(raw?.name ?? 'Mi casa').slice(0, 60), active: clamp(Math.round(n(raw?.active, 1)), 1, rooms.length), rooms, house: normalizeHouse(raw?.house, ids), yard: items(raw?.yard, d => !['pared', 'techo'].includes(d.mount) && !d.modulo), kit: normalizeKit(raw?.kit, ids), castle: normalizeCastle(raw?.castle, ids) };
  p.kit.items = items(raw?.kit?.items, d => d.modulo, MAX_PIEZAS); p.castle.items = items(raw?.castle?.items, d => ['suelo', 'pared', 'techo', 'encima'].includes(d.mount) && !d.modulo, MAX_CASTILLO); for (const i of p.castle.items) { i.x = clamp(i.x, -100, 100); i.y = clamp(i.y, -100, 100); i.z = clamp(i.z, 0, 60); } asienta(p.castle.items);
  Object.defineProperties(p, {
    entry: { get() { return this.rooms[this.active - 1]; } },
    room: { get() { return this.entry.room; }, set(v) { this.entry.room = v; } },
    items: { get() { return this.entry.items; }, set(v) { this.entry.items = v; } },
  });
  settleAll(p); return p;
}
export function settleAll(p) { for (const r of p.rooms) settle(r); settleYard(p); settleKit(p.kit); }
/** Todos los objetos del proyecto. */
export const allItems = p => [...p.rooms.flatMap(r => r.items), ...p.yard, ...p.kit.items, ...p.castle.items];
