// Interruptores de pared: encienden y apagan las lámparas de su habitación. Sin three.js.
import { DEF, normalizeItem, itemSize } from './catalog.js';
import { encendido, vaConInterruptor } from './luces.js';
import { hang, wallLength, halfExtent, collisions } from './room.js';
import { viewRoom, buildHouse } from './house.js';

export const esInterruptor = it => it?.type === 'interruptor';
/** Lámparas que maneja un interruptor: las de su habitación; fuera de una casa, las que tiene cerca. */
export function lamparasDe(p, it) {
  const r = p.rooms.find(r => r.items.includes(it)); if (r) return r.items.filter(vaConInterruptor);
  const L = [p.castle.items, p.kit.items, p.yard].find(L => L.includes(it)) || []; return L.filter(i => vaConInterruptor(i) && Math.hypot(i.x - it.x, i.y - it.y) < 6 && Math.abs(i.z - it.z) < 3);
}
export const algunaEncendida = L => L.some(encendido);

const PUERTA = .16, DIR = { n: [0, 1], s: [0, -1], e: [1, 0], o: [-1, 0] };
/** Busca sitio junto a una puerta, a la altura de la mano y del lado por el que se abre. Devuelve el objeto o null. */
function junto(p, r, crudo, bisagras) {
  const v = viewRoom(p, r), nombre = o => { const [x, y] = DIR[o.wall], q = [r.x + (x ? x * (r.room.w / 2 + .4) : o.pos), r.y + (y ? y * (r.room.d / 2 + .4) : o.pos)], u = p.rooms.find(k => k !== r && k.level === r.level && Math.abs(q[0] - k.x) < k.room.w / 2 && Math.abs(q[1] - k.y) < k.room.d / 2); return !u ? 1 : /Vest|Distr|Recib|Pasillo/.test(u.name) ? 0 : 2; };
  for (const o of v.openings.filter(o => o.kind === 'puerta' && o.style !== 'Garaje').sort((a, b) => nombre(a) - nombre(b))) {
    const [x, y] = DIR[o.wall], px = r.x + (x ? x * r.room.w / 2 : o.pos), py = r.y + (y ? y * r.room.d / 2 : o.pos), b = bisagras.filter(q => Math.abs(q[0] - px) < o.w / 2 + .15 && Math.abs(q[1] - py) < o.w / 2 + .15).map(q => x ? q[1] - py : q[0] - px), lado = b.length === 1 && Math.abs(b[0]) > .1 ? -Math.sign(b[0]) : 1;
    for (const s of [lado, -lado]) for (const mas of [0, .12, .26]) {
      const it = normalizeItem(crudo, 0), u = o.pos + s * (o.w / 2 + PUERTA + mas), [w, , h] = itemSize(it); if (Math.abs(u) > wallLength(r.room, o.wall) / 2 - w / 2 - .06) continue; if (v.openings.some(q => q !== o && q.wall === o.wall && Math.abs(q.pos - u) < q.w / 2 + w / 2 + (q.kind === 'ventana' ? .28 : .08))) continue;
      it.z = 1.1; hang(it, r.room, o.wall, u); const ancho = x ? 'y' : 'x', hondo = x ? 'x' : 'y'; // que se llegue con la mano: nada alto delante ni colgado encima
      if (r.items.some(i => { const d = DEF[i.type]; if (d.mount === 'techo' || d.flat) return false; const [ex, ey] = halfExtent(i), [ea, eh] = x ? [ey, ex] : [ex, ey], alto = i.z + itemSize(i)[2]; return Math.abs(i[ancho] - it[ancho]) < ea + w / 2 + .03 && Math.abs(i[hondo] - it[hondo]) < eh + .3 && alto > it.z - .08 && i.z < it.z + h + .05; })) continue;
      return it;
    }
  }
  return null;
}
/** Pone un interruptor en cada habitación con lámparas que aún no lo tenga. Devuelve cuántos ha puesto. */
export function ponInterruptores(p, nuevo, crudo = {}) {
  const S = p.rooms.filter(r => r.items.some(vaConInterruptor) && !r.items.some(esInterruptor)); if (!S.length) return 0;
  const B = buildHouse(p).flatMap(q => q.solids).filter(s => s.mv?.paso && s.mv.e && Math.abs(s.mv.e[2]) > .5).map(s => s.mv.p); let n = 0;
  for (const r of S) { const it = junto(p, r, { type: 'interruptor', ...crudo }, B); if (!it) continue; it.id = nuevo(); r.items.push(it); if (collisions(r.items).has(it.id)) { r.items.pop(); continue; } n++; } return n;
}
