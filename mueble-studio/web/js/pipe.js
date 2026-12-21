// Traduce muebles y habitaciones al lenguaje de bob (.pipe).
import { buildItem, DEF } from './catalog.js';
import { MATERIAL, FLOOR } from './materials.js';
import { wallSolids, floorSolid, THICK } from './room.js';

const f = v => { const s = (Math.round(v * 1e5) / 1e5).toString(); return s === '-0' ? '0' : s; };
const vec = a => `(${a.map(f).join(',')})`;
const HEAD = `# Generado por Furniture & Home Studio. Metros, Z hacia arriba.
smooth(38)
def q(v, p) = 0 if abs(v) < 0.000000001 else (abs(v) ** p if v > 0 else 0 - abs(v) ** p)
def R(n, x, y, z, w, d, p) = [(x + w * q(cos(radians(360 * i / n)), p), y + d * q(sin(radians(360 * i / n)), p), z) for i in range(n)]
`;

function solid(o) {
  let s = o.t === 'box'
    ? `box(${o.s.map(f).join(',')})` + (o.r > 0 ? ` | bevel(all, ${f(o.r)}, segs=2)` : '')
    : `loft([${o.rings.map(r => `R(${o.n},${r.map(f).join(',')})`).join(', ')}])`;
  if (o.rot?.some(Boolean)) s += ` | rot(${o.rot.map(f).join(',')})`;
  if (o.at.some(Boolean)) s += ` | move(${o.at.map(f).join(',')})`;
  return s;
}
const joined = L => L.length === 1 ? solid(L[0]) : `join([\n    ${L.map(o => `(${solid(o)})`).join(',\n    ')}])`;
// Veta más suave que la de bob por defecto, que marca mucho las piezas verticales.
const darker = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .84).toString(16).padStart(2, '0')).join('');
const matCall = (mat, color) => `mat(${mat.bob}, color="${color}"${mat.tex === 'wood' ? `, color2="${darker(color)}"` : ''}${mat.glow ? `, emissive="${color}"` : ''})`;

function itemParts(it, prefix, { place = false, unit = 1, union = false } = {}) {
  const g = buildItem(it), out = [];
  for (const k in g) {
    // Unión booleana para archivos (un sólido limpio); mallas unidas sin más para el render.
    let body = union && g[k].length > 1 ? `(${solid(g[k][0])})` + g[k].slice(1).map(o => `\n  | add(${solid(o)})`).join('') : joined(g[k]);
    if (place) body += `\n  | rot(0,0,${f(it.rot)}) | move(${f(it.x)},${f(it.y)},0)`;
    if (unit !== 1) body += ` | scale(${unit})`;
    out.push(`${prefix}_${k} = ${body}\n  | ${matCall(MATERIAL[it.m[k].id], it.m[k].color)}`);
  }
  return out.join('\n');
}

/** Un mueble suelto. unit=1000 para STL/OBJ en milímetros. */
export const itemPipe = (it, { unit = 1 } = {}) => HEAD + itemParts(it, DEF[it.type].id, { unit, union: true }) + '\n';

/** Habitación completa. `hide`: paredes que tapan la cámara. */
export function roomParts(project, { hide = [], ceiling = false } = {}) {
  const r = project.room, out = [], fl = FLOOR[r.floor];
  out.push(`suelo = ${solid(floorSolid(r))}\n  | mat(${fl.bob}, color="${r.floorColor}"${fl.tex === 'tiles' ? ', shader="brick", color2="#b8b4ab", scale=2' : ''})`);
  const wall = [], frame = [];
  for (const w of 'nsoe') if (!hide.includes(w)) { const s = wallSolids(r, w); wall.push(...s.wall); frame.push(...s.frame); }
  if (wall.length) out.push(`paredes = ${joined(wall)}\n  | mat("yeso", color="${r.wall}", roughness=0.92)`);
  if (frame.length) out.push(`carpinteria = ${joined(frame)}\n  | mat("lacado", color="#f4f3ef", roughness=0.4)`);
  if (ceiling) out.push(`techo = box(${f(r.w + 2 * THICK)},${f(r.d + 2 * THICK)},0.1,z0=${f(r.h)}) | mat("yeso", color="#f7f6f2", roughness=0.95)`);
  project.items.forEach((it, i) => out.push(itemParts(it, `m${i + 1}_${it.type}`, { place: true })));
  return out.join('\n');
}
export const roomPipe = project => HEAD + roomParts(project) + '\n';

const lamps = items => items.filter(i => i.type === 'lampara').map(i => vec([i.x, i.y, Math.max(.2, i.p.h - .16)]));

/** Escena lista para renderizar con la cámara de la vista. cam = { at, look, fov, inside, hide } */
export function renderPipe(project, cam, { size = [1280, 720], spp = 64, only = null } = {}) {
  const S = `camera(${vec(cam.at)}, ${vec(cam.look)}, fov=${f(cam.fov)})\nrender(size=(${size[0]},${size[1]}), spp=${spp}, bounces=7, tonemap=filmic, exposure=-0.35`;
  if (only) {
    const [w, , h] = DEF[only.type].size(only.p), R = Math.max(w, h, 1);
    return HEAD + itemParts({ ...only, x: 0, y: 0, rot: 0 }, only.type) + `
ground(color="#d9dedc", roughness=0.9)
light("area", at=(${f(-1.6 * R)},${f(-1.8 * R)},${f(2.6 * R)}), look=(0,0,${f(h / 2)}), power=${f(130 * R * R)}, size=${f(1.4 * R)}, color="#fff4e6")
light("area", at=(${f(2.2 * R)},${f(-.6 * R)},${f(1.6 * R)}), look=(0,0,${f(h / 2)}), power=${f(45 * R * R)}, size=${f(1.6 * R)}, color="#e6f0ff")
world(top="#dfe8ee", horizon="#f2f2ee", bottom="#cfcfc8", strength=0.55)
${S}, ground=true)
`;
  }
  const r = project.room, L = lamps(project.items);
  const area = r.w * r.d;
  return HEAD + roomParts(project, { hide: cam.hide, ceiling: cam.inside }) + `
light("area", at=(0,0,${f(r.h - .03)}), look=(0,0,0), power=${f((cam.inside ? 9 : 6) * area)}, size=(${f(r.w * .6)},${f(r.d * .6)}), color="#fff3e4")
${L.map(p => `light("point", at=${p}, power=14, radius=0.08, color="#ffd9a8")`).join('\n')}
world(top="#a9c8e8", horizon="#f4f7f9", bottom="#dcd8cf", strength=${cam.inside ? 1.5 : .8}, sun=(-0.55,0.6,0.62), sun_strength=4, sun_color="#fff0d8", sun_size=1.5)
${S}, ground=false${cam.inside ? '' : ', transparent=true'})
`;
}
